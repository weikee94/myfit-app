import { activityToRow, detailPatch, lapRows, sportOf, streamsRow } from './mapping.ts';
import { signState, verifyState } from './state.ts';
import { StravaRateLimited, StravaUnauthorized, type StravaClient } from './strava-api.ts';
import type { Env, Integration, StravaDetail, StravaWebhookEvent, Store } from './types.ts';

// One endpoint, three kinds of caller:
//   • the web app (POST {action}, signed in)  → authorize-url · connect · sync · enrich · disconnect
//   • Strava validating the webhook (GET ?hub.*)
//   • Strava delivering events (POST {object_type, …}, no auth — so events are only ever treated as a
//     hint to go and ask Strava, never as trusted data)

export interface Deps {
  store: Store;
  strava: StravaClient;
  env: Env;
  now: () => number;
  /** Keeps the runtime alive for background work after the response is sent (EdgeRuntime.waitUntil). */
  waitUntil: (work: Promise<unknown>) => void;
}

const PER_PAGE = 200;
const BACKFILL_PAGES_PER_CALL = 3;      // 600 activities per request, then the app asks again
const INCREMENTAL_MAX_PAGES = 10;
const TIME_BUDGET_MS = 20_000;
const OVERLAP_SECONDS = 2 * 86_400;     // re-read the last two days so late-uploaded activities are not missed
const TOKEN_SKEW_MS = 5 * 60_000;
const CALLBACK_PATH = '/integrations/strava/callback';

/**
 * Strava rejected our client id / secret. Say which one looks wrong from its shape alone — lengths and
 * character classes, never the values — because the commonest slip is pasting "Your Access Token" or
 * "Your Refresh Token" (also 40 hex characters) from the same Strava page instead of the Client Secret.
 */
export function credentialsAdvice(env: Pick<Env, 'STRAVA_CLIENT_ID' | 'STRAVA_CLIENT_SECRET'>): string {
  const id = env.STRAVA_CLIENT_ID;
  const secret = env.STRAVA_CLIENT_SECRET;
  const problems: string[] = [];
  if (!/^\d+$/.test(id)) problems.push(`STRAVA_CLIENT_ID should be digits only (yours has ${id.length} characters, not all digits)`);
  if (!/^[0-9a-f]{40}$/i.test(secret)) problems.push(`STRAVA_CLIENT_SECRET should be 40 letters and digits (yours has ${secret.length})`);
  const advice = problems.length
    ? `${problems.join('; ')}. Copy them again from strava.com/settings/api.`
    : 'Both secrets are well-formed, so one is probably the wrong value: STRAVA_CLIENT_SECRET must be the "Client Secret" (not "Your Access Token" or "Your Refresh Token" lower on that page) of the same app as STRAVA_CLIENT_ID.';
  return `Strava rejected this app's credentials. ${advice}`;
}

class ApiError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

export function createHandler(deps: Deps) {
  const { store, strava, env, now, waitUntil } = deps;
  const hosts = env.ALLOWED_HOSTS.split(',').map((h) => h.trim()).filter(Boolean);
  const iso = (ms = now()) => new Date(ms).toISOString();
  const refreshing = new Map<string, Promise<string>>();

  // ── HTTP helpers ──────────────────────────────────────────────────────────────────────────────
  function cors(req: Request): Record<string, string> {
    const origin = req.headers.get('origin');
    if (!origin) return {};
    let host = '';
    try { host = new URL(origin).hostname; } catch { return {}; }
    if (!hosts.includes(host)) return {};
    return {
      'Access-Control-Allow-Origin': origin,
      'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      Vary: 'Origin',
    };
  }

  const reply = (req: Request, status: number, body: unknown): Response =>
    new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...cors(req) } });

  function allowedRedirect(uri: unknown): string {
    if (typeof uri !== 'string') throw new ApiError(400, 'redirectUri is required');
    let u: URL;
    try { u = new URL(uri); } catch { throw new ApiError(400, 'redirectUri is not a valid URL'); }
    const secure = u.protocol === 'https:' || (u.protocol === 'http:' && u.hostname === 'localhost');
    if (!secure || !hosts.includes(u.hostname) || u.pathname !== CALLBACK_PATH) throw new ApiError(400, 'redirectUri is not allowed');
    return `${u.origin}${u.pathname}`;
  }

  // ── Tokens ────────────────────────────────────────────────────────────────────────────────────
  async function accessToken(userId: string): Promise<string> {
    const secrets = await store.getSecrets(userId);
    if (!secrets) throw new ApiError(401, 'Strava is not connected');
    if (Date.parse(secrets.expires_at) - now() > TOKEN_SKEW_MS) return secrets.access_token;

    const inFlight = refreshing.get(userId);
    if (inFlight) return inFlight;
    const refresh = (async () => {
      const t = await strava.refresh(secrets.refresh_token);     // Strava rotates the refresh token: keep the new one
      await store.saveSecrets(userId, { access_token: t.access_token, refresh_token: t.refresh_token, expires_at: iso(t.expires_at * 1000) });
      return t.access_token;
    })().finally(() => refreshing.delete(userId));
    refreshing.set(userId, refresh);
    return refresh;
  }

  async function markError(userId: string, message: string) {
    await store.patchIntegration(userId, { sync_state: 'error', sync_message: message, updated_at: iso() });
  }

  const REVOKED = 'Strava access was revoked or expired. Reconnect to resume syncing.';

  // ── Detail enrichment: laps, splits, streams, calories, device ────────────────────────────────
  async function enrich(userId: string, workoutId: string, externalId: string, token: string, known?: StravaDetail): Promise<void> {
    const detail = known ?? await strava.getActivity(token, externalId);
    if (!detail) throw new ApiError(404, 'Strava no longer has this activity');
    const streams = await strava.getStreams(token, externalId);
    const stream  = streamsRow(workoutId, userId, sportOf(detail), streams);
    if (stream) await store.saveStreams(stream);
    await store.replaceLaps(workoutId, userId, lapRows(workoutId, userId, detail));
    await store.patchWorkout(workoutId, detailPatch(detail, iso(), stream !== null));
  }

  // ── History import / incremental sync ─────────────────────────────────────────────────────────
  interface SyncResult { imported: number; done: boolean; paused: boolean }

  async function sync(userId: string): Promise<SyncResult> {
    const integ = await store.getIntegration(userId);
    if (!integ) throw new ApiError(404, 'Strava is not connected');
    const started = now();
    const incremental = integ.backfill_complete;
    let page = incremental ? 1 : integ.backfill_page;
    const after = incremental && integ.last_synced_at ? Math.floor(Date.parse(integ.last_synced_at) / 1000) - OVERLAP_SECONDS : undefined;
    let newest = integ.last_synced_at ? Date.parse(integ.last_synced_at) : 0;
    let imported = 0;
    let done = false;

    await store.patchIntegration(userId, { sync_state: 'syncing', sync_message: null, updated_at: iso() });
    try {
      const token = await accessToken(userId);
      const maxPages = incremental ? INCREMENTAL_MAX_PAGES : BACKFILL_PAGES_PER_CALL;
      for (let i = 0; i < maxPages && now() - started < TIME_BUDGET_MS; i++) {
        const activities = await strava.listActivities(token, { page, perPage: PER_PAGE, after });
        if (activities.length) await store.upsertWorkouts(activities.map((a) => activityToRow(userId, a, iso())));
        imported += activities.length;
        for (const a of activities) newest = Math.max(newest, Date.parse(a.start_date));
        page += 1;
        if (activities.length < PER_PAGE) { done = true; break; }
        if (!incremental) await store.patchIntegration(userId, { backfill_page: page, updated_at: iso() });
      }
      if (incremental) done = true;   // an incremental run always covers everything after `after`

      await store.patchIntegration(userId, {
        sync_state: 'idle',
        sync_message: null,
        last_synced_at: newest ? iso(newest) : integ.last_synced_at,
        backfill_page: done ? 1 : page,
        backfill_complete: incremental || done,
        activities_count: await store.countSourceWorkouts(userId, 'strava'),
        updated_at: iso(),
      });
      return { imported, done, paused: false };
    } catch (e) {
      if (e instanceof StravaRateLimited) {
        const resume = new Date(now() + e.retryAfterSec * 1000).toISOString().slice(11, 16);
        await store.patchIntegration(userId, {
          sync_state: 'paused',
          sync_message: `Strava rate limit reached — syncing resumes after ${resume} UTC.`,
          backfill_page: incremental ? 1 : page,
          updated_at: iso(),
        });
        return { imported, done: false, paused: true };
      }
      if (e instanceof StravaUnauthorized) {
        await markError(userId, REVOKED);
        throw new ApiError(401, REVOKED);
      }
      if (e instanceof ApiError) throw e;
      await markError(userId, `Sync failed: ${(e as Error).message}`);
      throw new ApiError(502, 'Syncing with Strava failed. Try again in a minute.');
    }
  }

  async function ensureWebhook(): Promise<void> {
    try {
      const callback = `${env.SUPABASE_URL}/functions/v1/strava`;
      const existing = await strava.listSubscriptions();
      if (existing.length === 0) await strava.createSubscription(callback, env.STRAVA_VERIFY_TOKEN);
    } catch (e) {
      console.error('strava webhook registration failed:', (e as Error).message);
    }
  }

  async function purge(userId: string) {
    await store.deleteSourceWorkouts(userId, 'strava');   // Strava's API terms: no data after the athlete revokes access
    await store.deleteIntegration(userId);
  }

  // ── App actions (signed-in user) ──────────────────────────────────────────────────────────────
  async function action(userId: string, body: Record<string, unknown>): Promise<unknown> {
    switch (body.action) {
      case 'authorize-url': {
        const redirectUri = allowedRedirect(body.redirectUri);
        const state = await signState(env.STRAVA_CLIENT_SECRET, userId, now());
        return { url: strava.authorizeUrl(redirectUri, state) };
      }

      case 'connect': {
        const { code, state, scope } = body as { code?: string; state?: string; scope?: string };
        if (!code) throw new ApiError(400, 'Missing authorization code');
        if (!(await verifyState(env.STRAVA_CLIENT_SECRET, state, userId, now()))) {
          throw new ApiError(400, 'This sign-in link expired or was not started from this account. Try connecting again.');
        }
        if (!scope || !scope.split(',').some((s) => s.startsWith('activity:read'))) {
          throw new ApiError(400, 'Strava was connected without permission to read activities. Connect again and keep "View data about your activities" ticked.');
        }
        let exchanged;
        try { exchanged = await strava.exchangeCode(code); }
        catch (e) {
          if (!(e instanceof StravaUnauthorized)) throw e;
          if (e.reason === 'credentials') throw new ApiError(500, credentialsAdvice(env));
          if (e.reason === 'code') {
            throw new ApiError(400, "That Strava authorization was already used or has expired. Go back to Profile and tap Connect Strava again — don't refresh this page.");
          }
          throw new ApiError(400, 'Strava did not accept that authorization. Try connecting again.');
        }
        const athlete = exchanged.athlete;
        if (!athlete) throw new ApiError(502, 'Strava did not return the athlete');
        const owner = await store.findIntegrationByAthlete(String(athlete.id));
        if (owner && owner.user_id !== userId) throw new ApiError(409, 'This Strava account is already connected to another MyFit user.');

        await store.saveSecrets(userId, {
          access_token: exchanged.tokens.access_token,
          refresh_token: exchanged.tokens.refresh_token,
          expires_at: iso(exchanged.tokens.expires_at * 1000),
        });
        await store.upsertIntegration({
          user_id: userId, provider: 'strava', external_user_id: String(athlete.id),
          display_name: [athlete.firstname, athlete.lastname].filter(Boolean).join(' ') || null,
          scope, sync_state: 'syncing', sync_message: null, backfill_page: 1, backfill_complete: false, updated_at: iso(),
        });
        waitUntil(ensureWebhook());
        const result = await sync(userId);
        return { connection: await store.getIntegration(userId), ...result };
      }

      case 'sync': {
        const result = await sync(userId);
        return { connection: await store.getIntegration(userId), ...result };
      }

      case 'enrich': {
        const workoutId = String(body.workoutId ?? '');
        const workout = await store.getWorkout(workoutId);
        if (!workout || workout.user_id !== userId || workout.source !== 'strava' || !workout.external_id) {
          throw new ApiError(404, 'Activity not found');
        }
        try {
          await enrich(userId, workout.id, workout.external_id, await accessToken(userId));
        } catch (e) {
          if (e instanceof StravaRateLimited) throw new ApiError(429, 'Strava rate limit reached. Details will load later.');
          if (e instanceof StravaUnauthorized) { await markError(userId, REVOKED); throw new ApiError(401, REVOKED); }
          throw e;
        }
        return { ok: true };
      }

      case 'disconnect': {
        const integ = await store.getIntegration(userId);
        if (integ) {
          try { await strava.deauthorize(await accessToken(userId)); } catch { /* already revoked on Strava's side */ }
          if (body.deleteActivities) await store.deleteSourceWorkouts(userId, 'strava');
          await store.deleteIntegration(userId);
        }
        return { ok: true };
      }

      default:
        throw new ApiError(400, 'Unknown action');
    }
  }

  // ── Webhook events (unauthenticated: every event is verified by asking Strava) ───────────────
  async function processEvent(event: StravaWebhookEvent): Promise<void> {
    const integ: Integration | null = await store.findIntegrationByAthlete(String(event.owner_id));
    if (!integ) return;
    const userId = integ.user_id;

    try {
      if (event.object_type === 'athlete') {
        if (event.updates?.authorized !== 'false') return;
        try { await strava.getAthlete(await accessToken(userId)); }       // still valid → the event was not real
        catch (e) { if (e instanceof StravaUnauthorized) await purge(userId); }
        return;
      }

      const externalId = String(event.object_id);
      const token  = await accessToken(userId);
      const detail = await strava.getActivity(token, externalId);

      if (event.aspect_type === 'delete') {
        if (detail === null) await store.deleteWorkout(userId, externalId);   // only if Strava confirms it is gone
        return;
      }
      if (!detail) return;
      await store.upsertWorkouts([activityToRow(userId, detail, iso())]);
      const row = await store.findWorkout(userId, externalId);
      if (row) await enrich(userId, row.id, externalId, token, detail);
      await store.patchIntegration(userId, { activities_count: await store.countSourceWorkouts(userId, 'strava'), updated_at: iso() });
    } catch (e) {
      if (e instanceof StravaRateLimited) return;      // the next sync catches it up
      if (e instanceof StravaUnauthorized) { await markError(userId, REVOKED); return; }
      console.error('strava event failed:', (e as Error).message);
    }
  }

  // ── Entry point ───────────────────────────────────────────────────────────────────────────────
  return async function handle(req: Request): Promise<Response> {
    try {
      if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });

      if (req.method === 'GET') {                                  // Strava validating the subscription
        const q = new URL(req.url).searchParams;
        if (q.get('hub.mode') === 'subscribe' && q.get('hub.verify_token') === env.STRAVA_VERIFY_TOKEN) {
          return reply(req, 200, { 'hub.challenge': q.get('hub.challenge') });
        }
        return reply(req, 403, { error: 'Forbidden' });
      }
      if (req.method !== 'POST') return reply(req, 405, { error: 'Method not allowed' });

      let body: Record<string, unknown>;
      try { body = await req.json(); } catch { throw new ApiError(400, 'Body must be JSON'); }

      if (typeof body.object_type === 'string' && body.action === undefined) {
        waitUntil(processEvent(body as unknown as StravaWebhookEvent));
        return reply(req, 200, { ok: true });                       // answer within Strava's 2 seconds
      }

      const jwt = req.headers.get('authorization')?.replace(/^Bearer\s+/i, '');
      const userId = jwt ? await store.getUserId(jwt) : null;
      if (!userId) throw new ApiError(401, 'Sign in to continue');
      return reply(req, 200, await action(userId, body));
    } catch (e) {
      if (e instanceof ApiError) return reply(req, e.status, { error: e.message });
      console.error('strava function error:', e);
      return reply(req, 500, { error: 'Something went wrong. Try again.' });
    }
  };
}
