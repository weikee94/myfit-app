import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { OUT, bundleSource } from './bundle-strava-function.mjs';

// 1. The committed single-file bundle (what gets pasted into the Supabase dashboard) matches the source.
// 2. That exact file starts up and answers correctly when run the way Deno would run it — with a stubbed
//    `Deno` global — which exercises the entry point (index.ts) the handler tests never touch.
let passed = 0;
const check = async (name, fn) => {
  try { await fn(); passed++; console.log(`  ok  ${name}`); }
  catch (e) { console.error(`FAIL  ${name}\n      ${e.stack?.split('\n').slice(0, 4).join('\n      ')}`); process.exitCode = 1; }
};

await check('supabase/bundles/strava.ts is up to date with supabase/functions/strava', async () => {
  assert.equal(readFileSync(OUT, 'utf8'), await bundleSource(), 'run: npm run bundle:strava');
});

// Run the committed bundle in Node: the only thing Node cannot resolve is the `npm:` specifier.
const supabaseJs = pathToFileURL(resolve('node_modules/@supabase/supabase-js/dist/index.mjs')).href;
const source = readFileSync(OUT, 'utf8').replace('"npm:@supabase/supabase-js@2"', JSON.stringify(supabaseJs));
assert.notEqual(source, readFileSync(OUT, 'utf8'), 'the npm: import was not found in the bundle');
const dir = mkdtempSync(join(tmpdir(), 'strava-bundle-'));
let n = 0;

const SECRETS = {
  STRAVA_CLIENT_ID: '1', STRAVA_CLIENT_SECRET: 's', STRAVA_VERIFY_TOKEN: 'verify-me',
  SUPABASE_URL: 'http://127.0.0.1:1', SUPABASE_SERVICE_ROLE_KEY: 'service-key',
};

/** Loads a fresh copy of the bundle with the given secrets; returns the request handler Deno.serve received. */
async function start(env, waitUntilCalls) {
  let served;
  globalThis.Deno = { env: { get: (k) => env[k] }, serve: (h) => { served = h; } };
  globalThis.EdgeRuntime = waitUntilCalls ? { waitUntil: (p) => { waitUntilCalls.push(p); p.catch(() => {}); } } : undefined;
  const file = join(dir, `strava-${++n}.mjs`);
  writeFileSync(file, source);
  await import(pathToFileURL(file).href);
  assert.equal(typeof served, 'function', 'Deno.serve was not called with a handler');
  return served;
}

await check('refuses to start when a secret is missing, and names it', async () => {
  const { STRAVA_CLIENT_SECRET, ...without } = SECRETS;
  await assert.rejects(() => start(without), /Missing function secret: STRAVA_CLIENT_SECRET/);
  void STRAVA_CLIENT_SECRET;
});

await check('answers Strava\'s webhook validation and rejects a wrong token', async () => {
  const serve = await start(SECRETS);
  const ok = await serve(new Request('https://x/functions/v1/strava?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=abc'));
  assert.equal(ok.status, 200); assert.deepEqual(await ok.json(), { 'hub.challenge': 'abc' });
  assert.equal((await serve(new Request('https://x/?hub.mode=subscribe&hub.verify_token=nope&hub.challenge=abc'))).status, 403);
});

await check('secrets pasted with spaces, newlines or wrapping quotes are cleaned', async () => {
  const messy = { ...SECRETS, STRAVA_VERIFY_TOKEN: ' "verify-me"\n', STRAVA_CLIENT_ID: "  '1'  ", ALLOWED_HOSTS: ' my.example.com \n' };
  const serve = await start(messy);
  const ok = await serve(new Request('https://x/?hub.mode=subscribe&hub.verify_token=verify-me&hub.challenge=abc'));
  assert.equal(ok.status, 200, 'the quoted, padded verify token still matches');
  const pre = await serve(new Request('https://x/', { method: 'OPTIONS', headers: { Origin: 'https://my.example.com' } }));
  assert.equal(pre.headers.get('access-control-allow-origin'), 'https://my.example.com');
});

await check('app calls need a session; CORS allows the default hosts only', async () => {
  const serve = await start(SECRETS);
  const noJwt = await serve(new Request('https://x/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{"action":"sync"}' }));
  assert.equal(noJwt.status, 401);
  const pre = await serve(new Request('https://x/', { method: 'OPTIONS', headers: { Origin: 'https://myfit-app-blue.vercel.app' } }));
  assert.equal(pre.status, 204); assert.equal(pre.headers.get('access-control-allow-origin'), 'https://myfit-app-blue.vercel.app');
  assert.equal((await serve(new Request('https://x/', { method: 'OPTIONS', headers: { Origin: 'https://evil.example' } }))).headers.get('access-control-allow-origin'), null);
});

await check('ALLOWED_HOSTS secret replaces the default host list', async () => {
  const serve = await start({ ...SECRETS, ALLOWED_HOSTS: 'my.example.com' });
  const mine = await serve(new Request('https://x/', { method: 'OPTIONS', headers: { Origin: 'https://my.example.com' } }));
  assert.equal(mine.headers.get('access-control-allow-origin'), 'https://my.example.com');
  const old = await serve(new Request('https://x/', { method: 'OPTIONS', headers: { Origin: 'https://myfit-app-blue.vercel.app' } }));
  assert.equal(old.headers.get('access-control-allow-origin'), null);
});

await check('webhook events are acknowledged at once and handed to EdgeRuntime.waitUntil', async () => {
  const pending = [];
  const serve = await start(SECRETS, pending);
  const res = await serve(new Request('https://x/', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ object_type: 'activity', aspect_type: 'create', object_id: 1, owner_id: 2 }) }));
  assert.equal(res.status, 200); assert.deepEqual(await res.json(), { ok: true });
  assert.equal(pending.length, 1, 'background work was not registered with waitUntil');
  await Promise.allSettled(pending);
});

console.log(process.exitCode ? '\nSOME CHECKS FAILED' : `\nPASS: ${passed} bundle checks`);
