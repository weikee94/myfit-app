import { createHandler } from './handler.ts';
import { createStore } from './store.ts';
import { createStravaClient } from './strava-api.ts';
import type { Env } from './types.ts';

// Deno entry point. Deploy with:  supabase functions deploy strava --no-verify-jwt
// (JWT checking is done inside the handler: the Strava webhook has no Supabase session.)
// Secrets: see docs/strava-setup.md.

declare const Deno: { env: { get(name: string): string | undefined }; serve(handler: (req: Request) => Response | Promise<Response>): void };
declare const EdgeRuntime: { waitUntil(promise: Promise<unknown>): void } | undefined;

// Secrets pasted into a dashboard often carry a trailing newline, spaces or wrapping quotes; strip them.
export const clean = (raw: string | undefined): string | undefined =>
  raw?.trim().replace(/^(["'`])(.*)\1$/s, '$2').trim();

const get = (name: string): string => {
  const value = clean(Deno.env.get(name));
  if (!value) throw new Error(`Missing function secret: ${name}`);
  return value;
};

const env: Env = {
  STRAVA_CLIENT_ID: get('STRAVA_CLIENT_ID'),
  STRAVA_CLIENT_SECRET: get('STRAVA_CLIENT_SECRET'),
  STRAVA_VERIFY_TOKEN: get('STRAVA_VERIFY_TOKEN'),
  SUPABASE_URL: get('SUPABASE_URL'),
  ALLOWED_HOSTS: clean(Deno.env.get('ALLOWED_HOSTS')) || 'myfit-app-blue.vercel.app,localhost',
};

Deno.serve(createHandler({
  store: createStore(env.SUPABASE_URL, get('SUPABASE_SERVICE_ROLE_KEY')),
  strava: createStravaClient({ fetch, clientId: env.STRAVA_CLIENT_ID, clientSecret: env.STRAVA_CLIENT_SECRET, now: () => Date.now() }),
  env,
  now: () => Date.now(),
  waitUntil: (work) => {
    if (typeof EdgeRuntime !== 'undefined') EdgeRuntime.waitUntil(work);
    else work.catch(() => {});
  },
}));
