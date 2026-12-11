# Strava integration — setup and operations

MyFit imports activities from Strava (Garmin activities arrive through Garmin → Strava auto-sync).
Everything that needs a secret runs in one Supabase Edge Function, `supabase/functions/strava`; the browser
never sees Strava tokens or the client secret.

```
browser ── authorize-url / connect / sync / enrich / disconnect ──▶ Edge Function `strava` ──▶ Strava API
Strava  ── webhook events (create / update / delete / deauthorize) ─▶        │
                                                                              └─▶ Postgres (service role)
```

## One-time setup

1. **Database.** In the Supabase SQL editor run, in order, `supabase/migrations/011_activity_data_foundation.sql`
   (skip if already applied) and `supabase/migrations/012_strava_integration.sql`.
2. **Strava app** (strava.com/settings/api): *Authorization Callback Domain* = the domain the app is served from,
   e.g. `myfit-app-blue.vercel.app` (domain only). Keep the Client ID and Client Secret handy.
3. **Function secrets** — Supabase dashboard → Edge Functions → Secrets (do it there, not in a shell, so the secret
   never lands in your shell history or in chat):

   | Secret | Value |
   |---|---|
   | `STRAVA_CLIENT_ID` | from the Strava app page |
   | `STRAVA_CLIENT_SECRET` | from the Strava app page |
   | `STRAVA_VERIFY_TOKEN` | any long random string you make up (Strava echoes it when it validates the webhook) |
   | `ALLOWED_HOSTS` *(optional)* | comma-separated hosts the app is served from; default `myfit-app-blue.vercel.app,localhost` |

   `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are provided to functions automatically.
4. **Deploy the function.** Pick one:

   **A. From the Supabase dashboard — no terminal needed** (use this from a cloud / browser-only setup):
   1. Open `supabase/bundles/strava.ts` on GitHub and copy the whole file (it is the function and its helpers
      bundled into one file).
   2. Supabase dashboard → **Edge Functions** → **Deploy a new function** → **Via Editor**.
   3. Name it exactly `strava`, replace the editor's contents with the pasted file, click **Deploy**.
   4. Open the function's **Settings** and switch **Verify JWT** (a.k.a. "Enforce JWT verification") **off**, then save.
      Strava's webhook calls carry no Supabase session, so with it on they would be rejected; the function checks the
      signed-in user's JWT itself for everything the app calls.

   **B. Supabase CLI** (a machine with a terminal; `<project-ref>` is the subdomain of `VITE_SUPABASE_URL`):
   ```bash
   npx supabase login
   npx supabase link --project-ref <project-ref>
   npx supabase functions deploy strava --no-verify-jwt
   ```
   If the CLI complains about Docker, add `--use-api`.

   Either way, after changing anything under `supabase/functions/strava/` run `npm run bundle:strava` (A) or deploy
   again (B). `npm run check` fails if the bundle is out of date.
5. In the app: **Profile → Strava → Connect Strava**. Approve on Strava (keep "View data about your activities"
   ticked). The first import runs while the page is open; the webhook is registered automatically on first connect.

Re-deploy after any change under `supabase/functions/strava/`; no other setup repeats. Secrets are kept across deploys.

## What the sync does
- **History**: pages of 200 activities, newest first, 3 pages per request; the app keeps asking until done. Progress is
  stored (`integrations.backfill_page`), so a closed tab or a rate-limit pause resumes where it stopped.
- **Live**: the webhook delivers create / update / delete. Events are never trusted — each one makes the function ask
  Strava for the activity, so a forged event cannot add, change or delete anything.
- **Safety net**: the app also runs an incremental sync when it opens if the last one is older than 6 hours.
- **Details**: the list endpoint gives summaries. Laps, per-km splits, streams, calories and device are fetched the first
  time an activity is opened (and on webhook events), 2 API calls each, then cached (`workouts.detail_synced_at`).
- **Limits**: Strava allows 100 requests / 15 min and 1,000 / day. Hitting it pauses the sync with a message and resumes
  automatically; nothing is lost. New Strava apps are limited to the developer's own account until Strava approves
  more athletes — fine for personal use.
- **Idempotent**: rows are upserted on `(user_id, source, external_id)`, so re-syncing never duplicates.
- **Disconnect**: revokes access at Strava and deletes the stored tokens. Strava's API terms ask apps to delete a user's
  Strava data after they revoke access, so the app offers to remove the imported activities (recommended). If the user
  revokes access from Strava's side, the webhook removes the tokens and the imported activities too. Hand-logged
  activities are never touched.
- **Tokens**: stored in `integration_secrets`, which has no RLS policy and no grants for the browser roles — only the
  function (service role) can read it. Access tokens are refreshed automatically; Strava rotates refresh tokens and the
  new one is saved each time.

## Field mapping (Strava → `workouts`)
| Strava | MyFit |
|---|---|
| `sport_type` Run / TrailRun / VirtualRun · Ride / VirtualRide / GravelRide / MountainBikeRide / EBikeRide · Swim · WeightTraining / Crossfit · anything else | `run` · `bike` · `swim` · `strength` · `other` (original label kept in `sport_type`) |
| `start_date_local` / `start_date` | `date` (local day) / `started_at` (UTC); `completed_at` = start + elapsed |
| `moving_time`, `elapsed_time` | `moving_seconds`, `elapsed_seconds`, `duration_minutes` (rounded) |
| `distance` (m) | `distance_km` (2 dp; null when 0) |
| run: moving_time ÷ distance | `avg_pace_sec_per_km` |
| `average_heartrate`, `max_heartrate` | `avg_heart_rate`, `max_heart_rate` |
| `average_watts`, `max_watts`, `weighted_average_watts` — only when measured (`device_watts` ≠ false) | `avg_power_watts`, `max_power_watts`, `normalized_power_watts` |
| `average_cadence` — ×2 for Run / TrailRun / VirtualRun / Walk / Hike (Strava reports per foot) | `avg_cadence` (steps/min or rpm) |
| `total_elevation_gain`, `map.summary_polyline` | `elevation_gain_m`, `route_polyline` |
| detail: `calories`, `device_name`, `description` | `calories`, `device_name`, `notes` |
| detail: `laps` (dropped when there is only one), `splits_metric` | `workout_laps` (`lap` / `split`) |
| streams: time, distance, velocity_smooth, altitude, heartrate, cadence, watts, temp, latlng | `workout_streams` arrays |

## Troubleshooting
| Symptom | Cause / fix |
|---|---|
| Strava shows "redirect_uri invalid" | The app's *Authorization Callback Domain* must equal the host in the address bar (domain only). |
| New activities never arrive but "Sync now" works | "Verify JWT" is still on for the function — switch it off (step 4). |
| "Strava request failed" right after clicking Connect | Function not deployed, or a secret is missing — see the function logs (dashboard → Edge Functions → strava → Logs); a missing secret is named in the error. |
| Browser console shows a CORS error | The host is not in `ALLOWED_HOSTS` (preview deployments use other hostnames). |
| "Reconnect" button on the Strava card | Strava revoked or expired the authorization. Tap Reconnect. |
| New activities don't appear within a minute | Webhook not registered (check the function logs for "webhook registration failed") — "Sync now" still works; redeploy and reconnect to retry the registration. |
| "Already connected to another MyFit user" | A Strava account can be linked to one MyFit user; disconnect it from the other one first. |

## Checks
`npm run check` runs everything below. `node scripts/check-strava-bundle.mjs` runs the committed single-file bundle the way
Deno would (stubbed `Deno` global): startup, missing-secret error, webhook validation, CORS, `waitUntil`.
`node scripts/check-strava-sync.mjs` runs the real handler against an in-memory store and a fake Strava (31 checks: OAuth
state, import and resume, refresh and revocation, rate limits, webhook events including forged ones, enrichment,
disconnect, user isolation). `npx tsc -p supabase/functions/tsconfig.json` type-checks the function.
