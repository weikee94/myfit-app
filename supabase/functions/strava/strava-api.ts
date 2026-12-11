import type {
  StravaAthlete, StravaDetail, StravaStreams, StravaSummary, StravaTokens,
} from './types.ts';

const API   = 'https://www.strava.com/api/v3';
const OAUTH = 'https://www.strava.com/oauth';

/** Any non-2xx answer from Strava. */
export class StravaError extends Error {
  constructor(public status: number, message: string) { super(message); }
}
/** Why Strava refused a token request, read from its error body. */
export type RefusalReason = 'credentials' | 'code' | 'refresh' | 'unknown';

/** 401 / 400 on a token: revoked or invalid — the user has to reconnect (or the app's own credentials are wrong). */
export class StravaUnauthorized extends StravaError {
  constructor(status: number, message: string, public reason: RefusalReason = 'unknown') { super(status, message); }
}

/** Strava's error bodies look like {"message":"Bad Request","errors":[{"resource":"AuthorizationCode","field":"code","code":"invalid"}]}. */
export function classifyRefusal(body: string): RefusalReason {
  try {
    const resources = ((JSON.parse(body) as { errors?: { resource?: string }[] }).errors ?? []).map((e) => e.resource);
    if (resources.includes('Application')) return 'credentials';
    if (resources.includes('AuthorizationCode')) return 'code';
    if (resources.includes('RefreshToken')) return 'refresh';
  } catch { /* not JSON */ }
  return 'unknown';
}
/** 429: 100 requests / 15 min or 1000 / day exhausted. `retryAfterSec` is when the window reopens. */
export class StravaRateLimited extends StravaError {
  constructor(message: string, public retryAfterSec: number) { super(429, message); }
}

/** Strava's short-term limit resets on the quarter hour (UTC), the daily one at midnight UTC. */
export function retryAfterSeconds(headers: Headers, nowMs: number): number {
  const limit = (headers.get('x-ratelimit-limit') ?? '').split(',').map(Number);
  const usage = (headers.get('x-ratelimit-usage') ?? '').split(',').map(Number);
  const now = new Date(nowMs);
  const toQuarter = 900 - ((now.getUTCMinutes() % 15) * 60 + now.getUTCSeconds());
  const toMidnight = 86400 - (now.getUTCHours() * 3600 + now.getUTCMinutes() * 60 + now.getUTCSeconds());
  const dailyExhausted = limit[1] > 0 && usage[1] >= limit[1];
  return Math.max(60, dailyExhausted ? toMidnight : toQuarter);
}

export interface StravaConfig {
  fetch: typeof fetch;
  clientId: string;
  clientSecret: string;
  now: () => number;
}

export type StravaClient = ReturnType<typeof createStravaClient>;

export function createStravaClient(cfg: StravaConfig) {
  const { fetch: http, clientId, clientSecret, now } = cfg;

  async function request(url: string, init: RequestInit = {}): Promise<Response> {
    const res = await http(url, init);
    if (res.status === 429) throw new StravaRateLimited('Strava rate limit reached', retryAfterSeconds(res.headers, now()));
    if (res.status === 401) throw new StravaUnauthorized(401, 'Strava rejected the access token');
    return res;
  }

  async function json<T>(res: Response): Promise<T> {
    if (!res.ok) {
      const body = await res.text().catch(() => '');
      throw new StravaError(res.status, `Strava answered ${res.status}${body ? `: ${body.slice(0, 200)}` : ''}`);
    }
    return await res.json() as T;
  }

  const bearer = (token: string): RequestInit => ({ headers: { Authorization: `Bearer ${token}` } });

  async function token(params: Record<string, string>): Promise<{ tokens: StravaTokens; athlete?: StravaAthlete }> {
    const res = await http(`${OAUTH}/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, ...params }),
    });
    if (res.status === 429) throw new StravaRateLimited('Strava rate limit reached', retryAfterSeconds(res.headers, now()));
    // A bad / used code, wrong app credentials or a revoked refresh token all come back as 400 or 401.
    if (res.status === 400 || res.status === 401) {
      const body = await res.text().catch(() => '');
      // Strava's error body never contains our secret; log it so the function logs say why.
      console.error(`strava refused the ${params.grant_type} request (${res.status}): ${body.slice(0, 300)}`);
      throw new StravaUnauthorized(res.status, 'Strava refused the authorization code or refresh token', classifyRefusal(body));
    }
    const body = await json<StravaTokens & { athlete?: StravaAthlete }>(res);
    return {
      tokens: { access_token: body.access_token, refresh_token: body.refresh_token, expires_at: body.expires_at },
      athlete: body.athlete,
    };
  }

  return {
    authorizeUrl(redirectUri: string, state: string): string {
      const q = new URLSearchParams({
        client_id: clientId, redirect_uri: redirectUri, response_type: 'code',
        approval_prompt: 'auto', scope: 'read,activity:read_all', state,
      });
      return `${OAUTH}/authorize?${q}`;
    },

    exchangeCode: (code: string) => token({ code, grant_type: 'authorization_code' }),
    refresh: async (refreshToken: string) => (await token({ refresh_token: refreshToken, grant_type: 'refresh_token' })).tokens,

    async deauthorize(accessToken: string): Promise<void> {
      await http(`${OAUTH}/deauthorize`, { method: 'POST', ...bearer(accessToken) });
    },

    /** Newest first. `after` is a Unix timestamp in seconds. */
    async listActivities(accessToken: string, o: { page: number; perPage: number; after?: number }): Promise<StravaSummary[]> {
      const q = new URLSearchParams({ page: String(o.page), per_page: String(o.perPage) });
      if (o.after !== undefined) q.set('after', String(o.after));
      return json<StravaSummary[]>(await request(`${API}/athlete/activities?${q}`, bearer(accessToken)));
    },

    /** null when the activity no longer exists (deleted, or not visible to this token). */
    async getActivity(accessToken: string, id: string): Promise<StravaDetail | null> {
      const res = await request(`${API}/activities/${id}`, bearer(accessToken));
      if (res.status === 404) return null;
      return json<StravaDetail>(res);
    },

    /** null when the activity has no streams (manual entry, or none recorded). */
    async getStreams(accessToken: string, id: string): Promise<StravaStreams | null> {
      const keys = 'time,distance,latlng,altitude,velocity_smooth,heartrate,cadence,watts,temp';
      const res = await request(`${API}/activities/${id}/streams?keys=${keys}&key_by_type=true`, bearer(accessToken));
      if (res.status === 404) return null;
      return json<StravaStreams>(res);
    },

    async getAthlete(accessToken: string): Promise<StravaAthlete> {
      return json<StravaAthlete>(await request(`${API}/athlete`, bearer(accessToken)));
    },

    async listSubscriptions(): Promise<{ id: number; callback_url: string }[]> {
      const q = new URLSearchParams({ client_id: clientId, client_secret: clientSecret });
      return json(await http(`${API}/push_subscriptions?${q}`));
    },

    async createSubscription(callbackUrl: string, verifyToken: string): Promise<void> {
      const res = await http(`${API}/push_subscriptions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({ client_id: clientId, client_secret: clientSecret, callback_url: callbackUrl, verify_token: verifyToken }),
      });
      if (!res.ok) throw new StravaError(res.status, `Could not create the Strava webhook (${res.status}): ${(await res.text()).slice(0, 200)}`);
    },
  };
}
