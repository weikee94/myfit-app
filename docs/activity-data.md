# Activity data model (stage 1 of the Strava / Garmin integration)

Every activity — hand-logged, Strava, Garmin, or an imported `.fit` / `.gpx` file — is one row in
`workouts`. Progress, the plan matcher, the dashboard and the Activities page already read that
table, so synced data appears everywhere without a second code path. Migration:
`supabase/migrations/011_activity_data_foundation.sql`.

## Applying the migration
Run the file once in the Supabase SQL editor (it is safe inside a transaction). Until it is applied the
app keeps working exactly as before: the new columns are optional in `WorkoutRow`, and laps / streams are
only queried for rows whose `source` is not `manual`. Running it twice fails loudly (`type "activity_source"
already exists`) instead of corrupting anything.

## Tables
| Table | Holds |
|---|---|
| `workouts` (extended) | one row per activity. New: `source` (`manual` \| `strava` \| `garmin` \| `fit_file`), `external_id`, `sport_type` (provider's own label), `device_name`, `moving_seconds`, `elapsed_seconds`, `elevation_gain_m`, `max_heart_rate`, `avg_cadence`, `max_power_watts`, `normalized_power_watts`, `calories`, `route_polyline`, `has_streams`, `synced_at`. `type` gains `other` (walks, hikes, yoga …). |
| `workout_streams` | one row per activity, parallel arrays per sample: `time_s`, `distance_m`, `speed_ms`, `altitude_m`, `heart_rate`, `cadence`, `power_watts`, `temperature_c`, `lat`, `lng`. Any array may be null. |
| `workout_laps` | device laps (`kind = 'lap'`) and automatic per-km splits (`kind = 'split'`), 1-based `lap_index` within its kind. |

Streams and laps cascade-delete with their workout and are visible only to their owner; a row can only be
attached to a workout the same user owns (checked in the RLS `WITH CHECK`). Server-side sync uses the
service role, which bypasses RLS.

## Rules a sync must follow
- **Idempotent upsert.** `(user_id, source, external_id)` is UNIQUE, so write with
  `upsert(rows, { onConflict: 'user_id,source,external_id' })`. Re-running a sync, a webhook retry or a re-upload
  updates the row in place. `external_id` is required for every non-manual source (CHECK); for file uploads use
  the file's SHA-256 so the same file is never imported twice.
- **Same activity from two sources is not merged here.** Garmin → Strava auto-sync means one run can arrive
  as `strava` and as `garmin`; stage 4 (plan matching) decides which to keep. Do not silently drop either.
- `date` is the *local* calendar date of the start (Strava `start_date_local`), `started_at` is UTC.
- Keep `duration_minutes` (rounded `moving_seconds / 60`) filled for older code; new code prefers
  `moving_seconds`. Set `has_streams = true` only after the streams row is written.
- Set `completed = true` for synced activities and `synced_at = now()`.
- Fill `avg_pace_sec_per_km` for runs when the provider gives a pace; otherwise it is derived from time ÷ distance.

## Sport mapping (implemented in `supabase/functions/strava/mapping.ts`; full field table in `docs/strava-setup.md`)
| Provider sport | `type` |
|---|---|
| Run, TrailRun, VirtualRun | `run` |
| Ride, VirtualRide, GravelRide, MountainBikeRide, EBikeRide | `bike` |
| Swim | `swim` |
| WeightTraining, Crossfit | `strength` |
| everything else (Walk, Hike, Yoga, Rowing …) | `other` — the original label stays in `sport_type` |

## Reading it in the app
- `fetchWorkoutLaps` / `fetchWorkoutStreams` (`src/api/workouts.ts`) and the `useWorkoutLaps` / `useWorkoutStreams`
  hooks; `src/lib/polyline.ts` decodes `route_polyline`.
- `workoutSeconds()` / `workoutMinutes()` (`src/lib/progressStats.ts`) give exact time for synced activities and
  whole minutes for hand-logged ones.
- `node scripts/check-activity-data.mjs` checks the polyline decoder and the duration helpers.
