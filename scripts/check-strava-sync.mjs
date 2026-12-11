import assert from 'node:assert/strict';
import path from 'node:path';
import { createServer as createHttpServer } from 'node:http';
import { createServer } from 'vite';

// Exercises the Strava Edge Function (supabase/functions/strava) end to end against an in-memory
// store and a fake Strava: OAuth, history import, token refresh, rate limits, revocation, webhook
// events, enrichment and disconnect. Run with: node scripts/check-strava-sync.mjs
const middlewareServer = createHttpServer();
const server = await createServer({
  configFile: false,
  resolve: { alias: { '@': path.resolve('src') } },
  server: { middlewareMode: true, hmr: { server: middlewareServer }, preTransformRequests: false },
  optimizeDeps: { noDiscovery: true, include: [] },
  appType: 'custom',
});

let passed = 0;
const check = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok  ${name}`); }
  catch (e) { console.error(`FAIL  ${name}\n      ${e.stack?.split('\n').slice(0, 4).join('\n      ')}`); process.exitCode = 1; }
};

try {
  const { createHandler } = await server.ssrLoadModule('/supabase/functions/strava/handler.ts');
  const { createStravaClient, retryAfterSeconds } = await server.ssrLoadModule('/supabase/functions/strava/strava-api.ts');
  const map = await server.ssrLoadModule('/supabase/functions/strava/mapping.ts');
  const stateMod = await server.ssrLoadModule('/supabase/functions/strava/state.ts');

  const SECRET = 'a1b2c3d4e5'.repeat(4);   // 40 hex characters, like a real Strava client secret
  const NOW = Date.parse('2026-12-11T10:07:30Z');
  const ENV = {
    STRAVA_CLIENT_ID: '12345', STRAVA_CLIENT_SECRET: SECRET, STRAVA_VERIFY_TOKEN: 'verify-me',
    SUPABASE_URL: 'https://proj.supabase.co', ALLOWED_HOSTS: 'myfit-app-blue.vercel.app,localhost',
  };
  const REDIRECT = 'https://myfit-app-blue.vercel.app/integrations/strava/callback';

  // ───────────────────────── fake Strava ─────────────────────────
  function fakeStrava() {
    const s = {
      activities: [],            // newest first
      details: new Map(),        // id -> detail (missing = 404)
      streams: new Map(),
      validTokens: new Set(),
      refreshCount: 0, calls: [], subscriptions: [], deauthorized: 0,
      rateLimitAtListCall: null, listCalls: 0, revokeRefresh: false, tokenSeq: 0, tokenFailure: null,
      athletes: { 'code-A': { id: 9001, firstname: 'Ann', lastname: 'Runner' }, 'code-B': { id: 9002, firstname: 'Bob' } },
    };
    const json = (body, status = 200, headers = {}) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', ...headers } });
    s.fetch = async (input, init = {}) => {
      const url = new URL(typeof input === 'string' ? input : input.url);
      const auth = init.headers?.Authorization?.replace('Bearer ', '');
      s.calls.push(`${init.method ?? 'GET'} ${url.pathname}`);
      if (url.pathname === '/oauth/token') {
        const p = new URLSearchParams(init.body);
        assert.equal(p.get('client_id'), '12345'); assert.equal(p.get('client_secret'), SECRET);
        if (p.get('grant_type') === 'authorization_code') {
          if (s.tokenFailure) return json(s.tokenFailure.body, s.tokenFailure.status);
          const athlete = s.athletes[p.get('code')];
          if (!athlete) return json({ message: 'Bad Request' }, 400);
          const access = `access-${++s.tokenSeq}`; s.validTokens.add(access);
          return json({ access_token: access, refresh_token: `refresh-${s.tokenSeq}`, expires_at: Math.floor(NOW / 1000) + 21600, athlete });
        }
        if (s.revokeRefresh) return json({ message: 'Authorization Error' }, 401);
        s.refreshCount++;
        const access = `access-${++s.tokenSeq}`; s.validTokens.add(access);
        return json({ access_token: access, refresh_token: `refresh-${s.tokenSeq}`, expires_at: Math.floor(NOW / 1000) + 21600 });
      }
      if (url.pathname === '/oauth/deauthorize') { s.deauthorized++; return json({}); }
      if (url.pathname === '/api/v3/push_subscriptions') {
        if (init.method === 'POST') { s.subscriptions.push({ id: 1, callback_url: new URLSearchParams(init.body).get('callback_url') }); return json({ id: 1 }, 201); }
        return json(s.subscriptions);
      }
      if (!s.validTokens.has(auth)) return json({ message: 'Authorization Error' }, 401);
      if (url.pathname === '/api/v3/athlete') return json({ id: 9001 });
      if (url.pathname === '/api/v3/athlete/activities') {
        s.listCalls++;
        if (s.rateLimitAtListCall === s.listCalls) return json({ message: 'Rate Limit Exceeded' }, 429, { 'x-ratelimit-limit': '100,1000', 'x-ratelimit-usage': '101,300' });
        const page = Number(url.searchParams.get('page')), per = Number(url.searchParams.get('per_page'));
        const after = url.searchParams.get('after');
        const list = s.activities.filter((a) => !after || Date.parse(a.start_date) / 1000 > Number(after));
        return json(list.slice((page - 1) * per, page * per));
      }
      const m = url.pathname.match(/^\/api\/v3\/activities\/(\d+)(\/streams)?$/);
      if (m) {
        if (m[2]) return s.streams.has(m[1]) ? json(s.streams.get(m[1])) : json({ message: 'Record Not Found' }, 404);
        return s.details.has(m[1]) ? json(s.details.get(m[1])) : json({ message: 'Record Not Found' }, 404);
      }
      return json({ message: 'not found' }, 404);
    };
    return s;
  }

  const makeActivity = (id, daysAgo, extra = {}) => {
    const start = new Date(NOW - daysAgo * 86400000);
    return { id, name: `Activity ${id}`, type: 'Run', sport_type: 'Run', start_date: start.toISOString(),
      start_date_local: new Date(start.getTime() + 8 * 3600000).toISOString().replace('Z', ''), distance: 10040, moving_time: 3125, elapsed_time: 3290,
      total_elevation_gain: 84.46, average_heartrate: 152.4, max_heartrate: 178, average_cadence: 86.2, map: { summary_polyline: 'abc' }, ...extra };
  };

  // ───────────────────────── fake store ─────────────────────────
  function fakeStore() {
    const st = { users: new Map(), integrations: new Map(), secrets: new Map(), workouts: [], laps: [], streams: new Map(), seq: 0 };
    const key = (r) => `${r.user_id}|${r.source}|${r.external_id}`;
    st.api = {
      getUserId: async (jwt) => st.users.get(jwt) ?? null,
      getIntegration: async (u) => st.integrations.get(u) ?? null,
      findIntegrationByAthlete: async (a) => [...st.integrations.values()].find((i) => i.external_user_id === a) ?? null,
      upsertIntegration: async (row) => {
        const prev = st.integrations.get(row.user_id);
        const next = { id: prev?.id ?? `int-${++st.seq}`, connected_at: prev?.connected_at ?? new Date(NOW).toISOString(), last_synced_at: prev?.last_synced_at ?? null, activities_count: prev?.activities_count ?? 0, ...prev, ...row };
        st.integrations.set(row.user_id, next); return next;
      },
      patchIntegration: async (u, patch) => { const i = st.integrations.get(u); if (i) Object.assign(i, patch); },
      deleteIntegration: async (u) => { st.integrations.delete(u); st.secrets.delete(u); },
      getSecrets: async (u) => st.secrets.get(u) ?? null,
      saveSecrets: async (u, s) => { st.secrets.set(u, { ...s }); },
      upsertWorkouts: async (rows) => {
        for (const r of rows) {
          const i = st.workouts.findIndex((w) => key(w) === key(r));
          if (i >= 0) st.workouts[i] = { ...st.workouts[i], ...r }; else st.workouts.push({ id: `w-${++st.seq}`, ...r });
        }
      },
      findWorkout: async (u, ext) => st.workouts.find((w) => w.user_id === u && w.source === 'strava' && w.external_id === ext) ?? null,
      getWorkout: async (id) => st.workouts.find((w) => w.id === id) ?? null,
      patchWorkout: async (id, patch) => Object.assign(st.workouts.find((w) => w.id === id), patch),
      deleteWorkout: async (u, ext) => { st.workouts = st.workouts.filter((w) => !(w.user_id === u && w.source === 'strava' && w.external_id === ext)); },
      deleteSourceWorkouts: async (u, src) => { st.workouts = st.workouts.filter((w) => !(w.user_id === u && w.source === src)); },
      countSourceWorkouts: async (u, src) => st.workouts.filter((w) => w.user_id === u && w.source === src).length,
      replaceLaps: async (wid, u, rows) => { st.laps = st.laps.filter((l) => l.workout_id !== wid).concat(rows); },
      saveStreams: async (row) => { st.streams.set(row.workout_id, row); },
    };
    return st;
  }

  // ───────────────────────── harness ─────────────────────────
  function setup({ now = NOW } = {}) {
    const strava = fakeStrava();
    const store = fakeStore();
    store.users.set('jwt-ann', 'user-ann'); store.users.set('jwt-bob', 'user-bob');
    const clock = { t: now };
    const pending = [];
    const handler = createHandler({
      store: store.api, env: ENV, now: () => clock.t, waitUntil: (p) => pending.push(p),
      strava: createStravaClient({ fetch: strava.fetch, clientId: ENV.STRAVA_CLIENT_ID, clientSecret: SECRET, now: () => clock.t }),
    });
    const call = async (body, { jwt = 'jwt-ann', origin = 'https://myfit-app-blue.vercel.app', method = 'POST' } = {}) => {
      const headers = { 'Content-Type': 'application/json' };
      if (jwt) headers.Authorization = `Bearer ${jwt}`;
      if (origin) headers.Origin = origin;
      const res = await handler(new Request('https://proj.supabase.co/functions/v1/strava', { method, headers, body: method === 'POST' ? JSON.stringify(body) : undefined }));
      const text = await res.text();
      return { status: res.status, body: text ? JSON.parse(text) : null, headers: res.headers };
    };
    const flush = async () => { await Promise.all(pending.splice(0)); };
    const connect = async (user = { jwt: 'jwt-ann', code: 'code-A' }) => {
      const { body } = await call({ action: 'authorize-url', redirectUri: REDIRECT }, { jwt: user.jwt });
      const state = new URL(body.url).searchParams.get('state');
      const r = await call({ action: 'connect', code: user.code, state, scope: 'read,activity:read_all' }, { jwt: user.jwt });
      await flush();
      return r;
    };
    return { strava, store, clock, call, flush, connect, handler };
  }

  console.log('mapping');
  await check('sport types map to the four sports, everything else is other', () => {
    for (const [s, t] of [['Run', 'run'], ['TrailRun', 'run'], ['VirtualRun', 'run'], ['Ride', 'bike'], ['GravelRide', 'bike'], ['VirtualRide', 'bike'], ['EBikeRide', 'bike'], ['Swim', 'swim'], ['WeightTraining', 'strength'], ['Crossfit', 'strength'], ['Yoga', 'other'], ['Walk', 'other'], ['Hike', 'other'], ['Workout', 'other'], ['Surfing', 'other']]) assert.equal(map.mapSportType(s), t, s);
    assert.equal(map.sportOf({ type: 'Ride' }), 'Ride'); assert.equal(map.sportOf({}), 'Workout');
  });
  await check('summary → row: units, local date, pace, cadence per foot, rounding', () => {
    const a = makeActivity(1, 1, { start_date: '2026-12-10T16:30:00Z', start_date_local: '2026-12-11T00:30:00' });
    const r = map.activityToRow('u1', a, 'NOW');
    assert.equal(r.source, 'strava'); assert.equal(r.external_id, '1'); assert.equal(r.type, 'run'); assert.equal(r.sport_type, 'Run');
    assert.equal(r.date, '2026-12-11', 'date is the LOCAL day even though UTC is the day before');
    assert.equal(r.started_at, '2026-12-10T16:30:00Z');
    assert.equal(r.completed_at, '2026-12-10T17:24:50.000Z', 'start + elapsed');
    assert.equal(r.moving_seconds, 3125); assert.equal(r.elapsed_seconds, 3290); assert.equal(r.duration_minutes, 52);
    assert.equal(r.distance_km, 10.04); assert.equal(r.avg_pace_sec_per_km, Math.round(3125 / 10.04));
    assert.equal(r.avg_heart_rate, 152); assert.equal(r.max_heart_rate, 178);
    assert.equal(r.avg_cadence, 172.4, 'run cadence is reported per foot by Strava: stored as steps/min');
    assert.equal(r.elevation_gain_m, 84.5); assert.equal(r.route_polyline, 'abc'); assert.equal(r.completed, true);
  });
  await check('rides keep rpm; estimated power is dropped, measured power kept', () => {
    const ride = map.activityToRow('u', makeActivity(2, 1, { type: 'Ride', sport_type: 'Ride', average_cadence: 88, average_watts: 200, device_watts: false, max_watts: 500 }), 'N');
    assert.equal(ride.type, 'bike'); assert.equal(ride.avg_cadence, 88); assert.equal(ride.avg_power_watts, null); assert.equal(ride.avg_pace_sec_per_km, null);
    const meter = map.activityToRow('u', makeActivity(3, 1, { type: 'Ride', sport_type: 'Ride', average_watts: 204.6, device_watts: true, weighted_average_watts: 215.2, max_watts: 640 }), 'N');
    assert.equal(meter.avg_power_watts, 205); assert.equal(meter.normalized_power_watts, 215); assert.equal(meter.max_power_watts, 640);
  });
  await check('gym session without distance → null distance, type strength; missing fields are null not undefined', () => {
    const r = map.activityToRow('u', { id: 5, start_date: '2026-12-01T00:00:00Z', start_date_local: '2026-12-01T08:00:00', sport_type: 'WeightTraining', distance: 0, moving_time: 2400 }, 'N');
    assert.equal(r.type, 'strength'); assert.equal(r.distance_km, null); assert.equal(r.avg_heart_rate, null); assert.equal(r.route_polyline, null); assert.equal(r.name, null);
    assert.ok(Object.values(r).every((v) => v !== undefined));
  });
  await check('every summary row has identical keys and never touches detail-only columns', () => {
    const k1 = Object.keys(map.activityToRow('u', makeActivity(1, 1), 'N')).sort();
    const k2 = Object.keys(map.activityToRow('u', { id: 9, start_date: '2026-12-01T00:00:00Z', start_date_local: '2026-12-01T08:00:00' }, 'N')).sort();
    assert.deepEqual(k1, k2);
    for (const c of ['calories', 'device_name', 'notes', 'has_streams', 'detail_synced_at']) assert.ok(!k1.includes(c), c);
  });
  await check('laps: a lone lap is dropped, real laps and splits are kept in order', () => {
    const single = map.lapRows('w', 'u', { ...makeActivity(1, 1), laps: [{ lap_index: 1, distance: 10040 }], splits_metric: [{ split: 1, distance: 1000, moving_time: 300, average_speed: 3.33 }, { split: 2, distance: 1000, moving_time: 310 }] });
    assert.deepEqual(single.map((r) => `${r.kind}${r.lap_index}`), ['split1', 'split2']);
    const real = map.lapRows('w', 'u', { ...makeActivity(1, 1), laps: [{ lap_index: 1, distance: 1000, average_cadence: 85, average_heartrate: 150.4 }, { lap_index: 2, distance: 1000 }], splits_metric: [{ split: 1, distance: 1000 }] });
    assert.deepEqual(real.map((r) => `${r.kind}${r.lap_index}`), ['lap1', 'lap2', 'split1']);
    assert.equal(real[0].avg_cadence, 170); assert.equal(real[0].avg_heart_rate, 150); assert.equal(real[0].user_id, 'u');
  });
  await check('streams: arrays mapped, latlng split, run cadence doubled, empty → null', () => {
    const row = map.streamsRow('w', 'u', 'Run', { time: { data: [0, 1, 2] }, heartrate: { data: [120, 125, 130] }, cadence: { data: [80, 81, 82] }, latlng: { data: [[1.3, 103.8], [1.31, 103.81], [1.32, 103.82]] }, velocity_smooth: { data: [3, 3.1, 3.2] } });
    assert.deepEqual(row.time_s, [0, 1, 2]); assert.deepEqual(row.cadence, [160, 162, 164]); assert.deepEqual(row.lat, [1.3, 1.31, 1.32]); assert.deepEqual(row.lng, [103.8, 103.81, 103.82]);
    assert.equal(row.sample_count, 3); assert.equal(row.power_watts, null); assert.deepEqual(row.speed_ms, [3, 3.1, 3.2]);
    assert.equal(map.streamsRow('w', 'u', 'Run', null), null); assert.equal(map.streamsRow('w', 'u', 'Run', { time: { data: [] } }), null);
    assert.deepEqual(map.streamsRow('w', 'u', 'Ride', { time: { data: [0] }, cadence: { data: [90] } }).cadence, [90]);
  });

  console.log('oauth state');
  await check('state verifies only for the same user, untampered and unexpired', async () => {
    const s = await stateMod.signState(SECRET, 'u1', NOW);
    assert.equal(await stateMod.verifyState(SECRET, s, 'u1', NOW + 1000), true);
    assert.equal(await stateMod.verifyState(SECRET, s, 'u2', NOW + 1000), false, 'another user');
    assert.equal(await stateMod.verifyState(SECRET, s, 'u1', NOW + 11 * 60000), false, 'expired');
    assert.equal(await stateMod.verifyState('other-secret', s, 'u1', NOW), false, 'wrong key');
    const parts = s.split('.'); parts[1] = String(Number(parts[1]) + 99999999);
    assert.equal(await stateMod.verifyState(SECRET, parts.join('.'), 'u1', NOW), false, 'tampered expiry');
    for (const bad of [undefined, '', 'x', 'a.b.c', 'a.b.c.d.e']) assert.equal(await stateMod.verifyState(SECRET, bad, 'u1', NOW), false);
  });
  await check('rate-limit retry window: next quarter hour, or midnight when the daily cap is hit', () => {
    const h = (l, u) => new Headers({ 'x-ratelimit-limit': l, 'x-ratelimit-usage': u });
    assert.equal(retryAfterSeconds(h('100,1000', '101,300'), Date.parse('2026-12-11T10:07:30Z')), 450);
    assert.equal(retryAfterSeconds(h('100,1000', '20,1001'), Date.parse('2026-12-11T23:00:00Z')), 3600);
    assert.ok(retryAfterSeconds(new Headers(), NOW) >= 60);
  });

  console.log('http surface');
  await check('rejects calls without a valid session; handles CORS and bad input', async () => {
    const t = setup();
    assert.equal((await t.call({ action: 'sync' }, { jwt: null })).status, 401);
    assert.equal((await t.call({ action: 'sync' }, { jwt: 'nope' })).status, 401);
    assert.equal((await t.call({ action: 'wat' })).status, 400);
    const bad = await t.handler(new Request('https://x/', { method: 'POST', headers: { Authorization: 'Bearer jwt-ann' }, body: 'not json' }));
    assert.equal(bad.status, 400);
    assert.equal((await t.handler(new Request('https://x/', { method: 'PUT' }))).status, 405);
    const pre = await t.handler(new Request('https://x/', { method: 'OPTIONS', headers: { Origin: 'https://myfit-app-blue.vercel.app' } }));
    assert.equal(pre.status, 204); assert.equal(pre.headers.get('access-control-allow-origin'), 'https://myfit-app-blue.vercel.app');
    const evil = await t.handler(new Request('https://x/', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } }));
    assert.equal(evil.headers.get('access-control-allow-origin'), null);
    const r = await t.call({ action: 'wat' }, { origin: 'http://localhost:5173' });
    assert.equal(r.headers.get('access-control-allow-origin'), 'http://localhost:5173');
  });
  await check('webhook validation echoes the challenge only for the right verify token', async () => {
    const t = setup();
    const ok = await t.handler(new Request('https://x/?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=abc123'));
    assert.equal(ok.status, 200); assert.deepEqual(await ok.json(), { 'hub.challenge': 'abc123' });
    assert.equal((await t.handler(new Request('https://x/?hub.mode=subscribe&hub.verify_token=wrong&hub.challenge=abc123'))).status, 403);
    assert.equal((await t.handler(new Request('https://x/'))).status, 403);
  });
  await check('authorize-url only for our own pages', async () => {
    const t = setup();
    const ok = await t.call({ action: 'authorize-url', redirectUri: REDIRECT });
    const u = new URL(ok.body.url);
    assert.equal(u.origin + u.pathname, 'https://www.strava.com/oauth/authorize');
    assert.equal(u.searchParams.get('client_id'), '12345'); assert.equal(u.searchParams.get('redirect_uri'), REDIRECT);
    assert.equal(u.searchParams.get('scope'), 'read,activity:read_all'); assert.ok(u.searchParams.get('state'));
    assert.equal((await t.call({ action: 'authorize-url', redirectUri: 'http://localhost:5173/integrations/strava/callback' })).status, 200);
    for (const bad of ['https://evil.example/integrations/strava/callback', 'http://myfit-app-blue.vercel.app/integrations/strava/callback', 'https://myfit-app-blue.vercel.app/other', 'not a url', undefined]) {
      assert.equal((await t.call({ action: 'authorize-url', redirectUri: bad })).status, 400, String(bad));
    }
  });

  console.log('connect + history import');
  await check('first connect imports a short history in one call, stores tokens, registers the webhook once', async () => {
    const t = setup();
    t.strava.activities = Array.from({ length: 450 }, (_, i) => makeActivity(1000 + i, i + 1));
    const r = await t.connect();
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.equal(r.body.done, true); assert.equal(r.body.imported, 450);
    assert.equal(r.body.connection.sync_state, 'idle'); assert.equal(r.body.connection.backfill_complete, true);
    assert.equal(r.body.connection.activities_count, 450); assert.equal(r.body.connection.display_name, 'Ann Runner'); assert.equal(r.body.connection.external_user_id, '9001');
    assert.equal(t.store.workouts.length, 450);
    assert.ok(t.store.workouts.every((w) => w.user_id === 'user-ann' && w.source === 'strava'));
    assert.equal(t.store.secrets.get('user-ann').access_token, 'access-1');
    assert.equal(new Date(r.body.connection.last_synced_at).getTime(), new Date(t.strava.activities[0].start_date).getTime(), 'newest activity time');
    assert.deepEqual(t.strava.subscriptions, [{ id: 1, callback_url: 'https://proj.supabase.co/functions/v1/strava' }]);
  });
  await check('a long history continues across calls without gaps or duplicates', async () => {
    const t = setup();
    t.strava.activities = Array.from({ length: 700 }, (_, i) => makeActivity(2000 + i, i + 1));
    const first = await t.connect();
    assert.equal(first.body.done, false); assert.equal(first.body.imported, 600);
    assert.equal(first.body.connection.backfill_page, 4); assert.equal(first.body.connection.backfill_complete, false); assert.equal(t.store.workouts.length, 600);
    const second = await t.call({ action: 'sync' });
    assert.equal(second.body.done, true); assert.equal(second.body.imported, 100);
    assert.equal(t.store.workouts.length, 700); assert.equal(new Set(t.store.workouts.map((w) => w.external_id)).size, 700);
    assert.equal(second.body.connection.backfill_complete, true); assert.equal(second.body.connection.activities_count, 700);
  });
  await check('syncing again is idempotent and only asks for recent activities', async () => {
    const t = setup();
    t.strava.activities = Array.from({ length: 30 }, (_, i) => makeActivity(3000 + i, i + 1));
    await t.connect();
    t.strava.activities.unshift(makeActivity(3999, 0));            // a new activity appears
    t.strava.activities[1] = { ...t.strava.activities[1], name: 'Renamed on Strava' };
    const r = await t.call({ action: 'sync' });
    assert.equal(r.body.done, true); assert.equal(t.store.workouts.length, 31);
    assert.ok(r.body.imported < 31, 'incremental run, not a full re-import');
    assert.equal(t.store.workouts.find((w) => w.external_id === String(t.strava.activities[1].id)).name, 'Renamed on Strava');
    await t.call({ action: 'sync' }); assert.equal(t.store.workouts.length, 31);
  });
  await check('detail columns written by an earlier enrichment survive a later summary sync', async () => {
    const t = setup();
    t.strava.activities = [makeActivity(4001, 1)];
    t.strava.details.set('4001', { ...makeActivity(4001, 1), calories: 640, device_name: 'Garmin Forerunner 265', description: 'Felt good', laps: [], splits_metric: [] });
    await t.connect();
    const w = t.store.workouts[0];
    assert.equal((await t.call({ action: 'enrich', workoutId: w.id })).status, 200);
    await t.call({ action: 'sync' });
    const after = t.store.workouts[0];
    assert.equal(after.calories, 640); assert.equal(after.device_name, 'Garmin Forerunner 265'); assert.equal(after.notes, 'Felt good'); assert.ok(after.detail_synced_at);
  });
  await check('connect refuses a bad state, missing activity permission, a bad code and an athlete owned by someone else', async () => {
    const t = setup();
    const good = new URL((await t.call({ action: 'authorize-url', redirectUri: REDIRECT })).body.url).searchParams.get('state');
    assert.equal((await t.call({ action: 'connect', code: 'code-A', state: 'forged', scope: 'read,activity:read_all' })).status, 400);
    assert.equal((await t.call({ action: 'connect', code: 'code-A', state: good, scope: 'read' })).status, 400, 'activities not granted');
    assert.equal((await t.call({ action: 'connect', code: 'bad-code', state: good, scope: 'read,activity:read_all' })).status, 400);
    assert.equal((await t.call({ action: 'connect', state: good, scope: 'read,activity:read_all' })).status, 400, 'no code');
    assert.equal(t.store.secrets.size, 0, 'nothing stored after refusals');
    const bobState = new URL((await t.call({ action: 'authorize-url', redirectUri: REDIRECT }, { jwt: 'jwt-bob' })).body.url).searchParams.get('state');
    assert.equal((await t.call({ action: 'connect', code: 'code-A', state: bobState, scope: 'read,activity:read_all' }, { jwt: 'jwt-ann' })).status, 400, "someone else's state");
    await t.connect();                                              // Ann connects athlete 9001
    const bob = await t.connect({ jwt: 'jwt-bob', code: 'code-A' }); // Bob tries the same athlete
    assert.equal(bob.status, 409);
  });

  await check('connect explains WHY Strava refused: wrong app credentials vs a used / expired code', async () => {
    const t = setup();
    const state = async () => new URL((await t.call({ action: 'authorize-url', redirectUri: REDIRECT })).body.url).searchParams.get('state');
    const go = async (failure) => { t.strava.tokenFailure = failure; return t.call({ action: 'connect', code: 'code-A', state: await state(), scope: 'read,activity:read_all' }); };
    const creds = await go({ status: 401, body: { message: 'Authorization Error', errors: [{ resource: 'Application', field: '', code: 'invalid' }] } });
    assert.equal(creds.status, 500); assert.match(creds.body.error, /STRAVA_CLIENT_SECRET/); assert.match(creds.body.error, /credentials/);
    assert.match(creds.body.error, /Access Token.*Refresh Token/, 'well-formed secrets: suspect the wrong value copied');
    const spent = await go({ status: 400, body: { message: 'Bad Request', errors: [{ resource: 'AuthorizationCode', field: 'code', code: 'invalid' }] } });
    assert.equal(spent.status, 400); assert.match(spent.body.error, /already used or has expired/);
    const other = await go({ status: 400, body: { message: 'Bad Request' } });
    assert.equal(other.status, 400); assert.match(other.body.error, /did not accept/);
    assert.equal(t.store.secrets.size, 0, 'nothing stored after any refusal');
    const { credentialsAdvice } = await server.ssrLoadModule('/supabase/functions/strava/handler.ts');
    const good = { STRAVA_CLIENT_ID: '123456', STRAVA_CLIENT_SECRET: 'a'.repeat(40) };
    assert.match(credentialsAdvice({ ...good, STRAVA_CLIENT_SECRET: 'a'.repeat(38) }), /STRAVA_CLIENT_SECRET should be 40 letters and digits \(yours has 38\)/);
    assert.match(credentialsAdvice({ ...good, STRAVA_CLIENT_ID: 'abc123' }), /STRAVA_CLIENT_ID should be digits only/);
    assert.match(credentialsAdvice({ ...good, STRAVA_CLIENT_SECRET: `"${'a'.repeat(40)}"` }), /yours has 42/, 'quotes make it the wrong length');
    assert.doesNotMatch(credentialsAdvice(good), /aaaa|123456/, 'values are never echoed');
    const { classifyRefusal } = await server.ssrLoadModule('/supabase/functions/strava/strava-api.ts');
    assert.equal(classifyRefusal('not json'), 'unknown'); assert.equal(classifyRefusal('{}'), 'unknown');
    assert.equal(classifyRefusal(JSON.stringify({ errors: [{ resource: 'RefreshToken' }] })), 'refresh');
  });

  console.log('tokens, limits, revocation');
  await check('an expired access token is refreshed and the rotated refresh token is kept', async () => {
    const t = setup();
    t.strava.activities = Array.from({ length: 5 }, (_, i) => makeActivity(5000 + i, i + 1));
    await t.connect();
    t.store.secrets.get('user-ann').expires_at = new Date(NOW - 1000).toISOString();
    const r = await t.call({ action: 'sync' });
    assert.equal(r.status, 200); assert.equal(t.strava.refreshCount, 1);
    const s = t.store.secrets.get('user-ann');
    assert.equal(s.access_token, 'access-2'); assert.equal(s.refresh_token, 'refresh-2'); assert.ok(Date.parse(s.expires_at) > NOW);
  });
  await check('concurrent calls share one refresh', async () => {
    const t = setup();
    t.strava.activities = [makeActivity(5100, 1)];
    await t.connect();
    t.store.secrets.get('user-ann').expires_at = new Date(NOW - 1000).toISOString();
    t.strava.refreshCount = 0;
    await Promise.all([t.call({ action: 'sync' }), t.call({ action: 'sync' }), t.call({ action: 'sync' })]);
    assert.equal(t.strava.refreshCount, 1);
  });
  await check('a revoked refresh token marks the connection as needing a reconnect', async () => {
    const t = setup();
    t.strava.activities = [makeActivity(5200, 1)];
    await t.connect();
    t.store.secrets.get('user-ann').expires_at = new Date(NOW - 1000).toISOString();
    t.strava.revokeRefresh = true;
    const r = await t.call({ action: 'sync' });
    assert.equal(r.status, 401); assert.match(r.body.error, /Reconnect/i);
    const c = t.store.integrations.get('user-ann'); assert.equal(c.sync_state, 'error'); assert.match(c.sync_message, /Reconnect/i);
  });
  await check('a token revoked on Strava (401 from the API) is reported the same way', async () => {
    const t = setup();
    t.strava.activities = [makeActivity(5300, 1)];
    await t.connect();
    t.strava.validTokens.clear();
    const r = await t.call({ action: 'sync' });
    assert.equal(r.status, 401); assert.equal(t.store.integrations.get('user-ann').sync_state, 'error');
  });
  await check('hitting the rate limit pauses the import and resumes where it stopped', async () => {
    const t = setup();
    t.strava.activities = Array.from({ length: 700 }, (_, i) => makeActivity(6000 + i, i + 1));
    t.strava.rateLimitAtListCall = 3;                               // pages 1–2 succeed, page 3 is refused
    const r = await t.connect();
    assert.equal(r.status, 200); assert.equal(r.body.paused, true); assert.equal(r.body.done, false);
    assert.equal(r.body.connection.sync_state, 'paused'); assert.match(r.body.connection.sync_message, /rate limit.*after 10:15 UTC/i);
    assert.equal(t.store.workouts.length, 400); assert.equal(r.body.connection.backfill_page, 3);
    t.strava.rateLimitAtListCall = null;
    const resumed = await t.call({ action: 'sync' });
    assert.equal(resumed.body.done, true); assert.equal(t.store.workouts.length, 700); assert.equal(resumed.body.connection.sync_state, 'idle');
  });

  console.log('enrichment');
  await check('enrich stores laps, splits, streams, calories and device for the owner only', async () => {
    const t = setup();
    t.strava.activities = [makeActivity(7001, 1)];
    t.strava.details.set('7001', { ...makeActivity(7001, 1), calories: 612.4, device_name: 'Garmin Forerunner 265', description: ' Tempo day ', laps: [{ lap_index: 1, distance: 5000, moving_time: 1500 }, { lap_index: 2, distance: 5040, moving_time: 1625 }], splits_metric: [{ split: 1, distance: 1000, moving_time: 300 }] });
    t.strava.streams.set('7001', { time: { data: [0, 1, 2] }, heartrate: { data: [140, 141, 142] }, latlng: { data: [[1, 2], [1, 2.1], [1, 2.2]] } });
    await t.connect();
    const w = t.store.workouts[0];
    const r = await t.call({ action: 'enrich', workoutId: w.id });
    assert.equal(r.status, 200);
    assert.equal(w.calories, 612); assert.equal(w.device_name, 'Garmin Forerunner 265'); assert.equal(w.notes, 'Tempo day'); assert.equal(w.has_streams, true); assert.ok(w.detail_synced_at);
    assert.deepEqual(t.store.laps.map((l) => `${l.kind}${l.lap_index}`), ['lap1', 'lap2', 'split1']);
    const stream = t.store.streams.get(w.id); assert.equal(stream.sample_count, 3); assert.deepEqual(stream.lat, [1, 1, 1]);
    await t.call({ action: 'enrich', workoutId: w.id });            // re-running replaces, not duplicates
    assert.equal(t.store.laps.length, 3);
    assert.equal((await t.call({ action: 'enrich', workoutId: w.id }, { jwt: 'jwt-bob' })).status, 404, "someone else's activity");
    t.store.workouts.push({ id: 'manual-1', user_id: 'user-ann', source: 'manual', external_id: null });
    assert.equal((await t.call({ action: 'enrich', workoutId: 'manual-1' })).status, 404, 'hand-logged activity');
    assert.equal((await t.call({ action: 'enrich', workoutId: 'missing' })).status, 404);
  });
  await check('an activity without streams still gets its laps and is marked done', async () => {
    const t = setup();
    t.strava.activities = [makeActivity(7100, 1, { sport_type: 'WeightTraining', type: 'WeightTraining', distance: 0 })];
    t.strava.details.set('7100', { ...makeActivity(7100, 1, { sport_type: 'WeightTraining', type: 'WeightTraining' }), laps: [], splits_metric: [] });
    await t.connect();
    const w = t.store.workouts[0];
    assert.equal((await t.call({ action: 'enrich', workoutId: w.id })).status, 200);
    assert.equal(w.has_streams, false); assert.ok(w.detail_synced_at); assert.equal(t.store.streams.size, 0);
  });

  console.log('webhook events');
  const event = (o) => ({ object_type: 'activity', aspect_type: 'create', object_id: 8001, owner_id: 9001, subscription_id: 1, ...o });
  await check('create: answers immediately, then imports and enriches the activity', async () => {
    const t = setup();
    await t.connect();
    t.strava.details.set('8001', { ...makeActivity(8001, 0), calories: 500, laps: [], splits_metric: [{ split: 1, distance: 1000 }] });
    t.strava.streams.set('8001', { time: { data: [0, 1] } });
    const r = await t.call(event({}), { jwt: null, origin: null });
    assert.equal(r.status, 200); assert.deepEqual(r.body, { ok: true });
    await t.flush();
    const w = t.store.workouts.find((x) => x.external_id === '8001');
    assert.ok(w); assert.equal(w.user_id, 'user-ann'); assert.equal(w.calories, 500); assert.equal(w.has_streams, true);
    assert.equal(t.store.integrations.get('user-ann').activities_count, 1);
  });
  await check('update: picks up the change from Strava', async () => {
    const t = setup();
    t.strava.activities = [makeActivity(8002, 1)];
    t.strava.details.set('8002', { ...makeActivity(8002, 1), laps: [], splits_metric: [] });
    await t.connect();
    t.strava.details.set('8002', { ...makeActivity(8002, 1, { name: 'Evening shake-out' }), laps: [], splits_metric: [] });
    await t.call(event({ aspect_type: 'update', object_id: 8002 }), { jwt: null, origin: null }); await t.flush();
    assert.equal(t.store.workouts.length, 1); assert.equal(t.store.workouts[0].name, 'Evening shake-out');
  });
  await check('delete: removed only when Strava confirms it is gone; a forged delete does nothing', async () => {
    const t = setup();
    t.strava.activities = [makeActivity(8003, 1), makeActivity(8004, 2)];
    t.strava.details.set('8003', makeActivity(8003, 1));            // 8004 is gone on Strava
    await t.connect();
    await t.call(event({ aspect_type: 'delete', object_id: 8003 }), { jwt: null, origin: null }); await t.flush();
    assert.ok(t.store.workouts.find((w) => w.external_id === '8003'), 'forged delete ignored');
    await t.call(event({ aspect_type: 'delete', object_id: 8004 }), { jwt: null, origin: null }); await t.flush();
    assert.equal(t.store.workouts.find((w) => w.external_id === '8004'), undefined);
  });
  await check('events for unknown athletes or junk bodies change nothing', async () => {
    const t = setup();
    t.strava.activities = [makeActivity(8005, 1)];
    await t.connect();
    const before = JSON.stringify(t.store.workouts);
    await t.call(event({ owner_id: 424242 }), { jwt: null, origin: null }); await t.flush();
    assert.equal(JSON.stringify(t.store.workouts), before);
    assert.equal((await t.call({ hello: 'world' }, { jwt: null, origin: null })).status, 401, 'not an event, not an action');
  });
  await check('deauthorization event removes the data only if the token really is revoked', async () => {
    const t = setup();
    t.strava.activities = [makeActivity(8006, 1)];
    await t.connect();
    await t.call(event({ object_type: 'athlete', aspect_type: 'update', object_id: 9001, updates: { authorized: 'false' } }), { jwt: null, origin: null }); await t.flush();
    assert.equal(t.store.workouts.length, 1, 'token still valid → forged event ignored'); assert.ok(t.store.integrations.get('user-ann'));
    t.strava.validTokens.clear();
    await t.call(event({ object_type: 'athlete', aspect_type: 'update', object_id: 9001, updates: { authorized: 'false' } }), { jwt: null, origin: null }); await t.flush();
    assert.equal(t.store.workouts.length, 0); assert.equal(t.store.integrations.size, 0); assert.equal(t.store.secrets.size, 0);
  });

  console.log('disconnect');
  await check('disconnect revokes at Strava and clears tokens; activities removed only when asked', async () => {
    const keep = setup();
    keep.strava.activities = [makeActivity(9001, 1), makeActivity(9002, 2)];
    await keep.connect();
    keep.store.workouts.push({ id: 'manual-1', user_id: 'user-ann', source: 'manual', external_id: null });
    assert.equal((await keep.call({ action: 'disconnect', deleteActivities: false })).status, 200);
    assert.equal(keep.strava.deauthorized, 1); assert.equal(keep.store.integrations.size, 0); assert.equal(keep.store.secrets.size, 0);
    assert.equal(keep.store.workouts.length, 3);

    const wipe = setup();
    wipe.strava.activities = [makeActivity(9003, 1), makeActivity(9004, 2)];
    await wipe.connect();
    wipe.store.workouts.push({ id: 'manual-1', user_id: 'user-ann', source: 'manual', external_id: null });
    await wipe.call({ action: 'disconnect', deleteActivities: true });
    assert.deepEqual(wipe.store.workouts.map((w) => w.source), ['manual'], 'hand-logged rows are never touched');
    assert.equal((await wipe.call({ action: 'disconnect' })).status, 200, 'disconnecting twice is harmless');
  });
  await check("one user's data and tokens are untouched by another's actions", async () => {
    const t = setup();
    t.strava.activities = [makeActivity(9100, 1)];
    await t.connect();
    t.store.users.set('jwt-bob', 'user-bob');
    assert.equal((await t.call({ action: 'sync' }, { jwt: 'jwt-bob' })).status, 404, 'Bob is not connected');
    await t.call({ action: 'disconnect', deleteActivities: true }, { jwt: 'jwt-bob' });
    assert.equal(t.store.workouts.length, 1); assert.ok(t.store.secrets.get('user-ann'));
  });

  console.log(`\n${process.exitCode ? 'SOME CHECKS FAILED' : `PASS: ${passed} Strava sync checks`}`);
} finally {
  await server.close();
  middlewareServer.close();
}
