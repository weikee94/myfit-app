-- Activity data foundation: lets `workouts` hold activities that arrive from Strava, Garmin or a
-- .fit/.gpx file as well as hand-logged ones, with per-second streams and laps stored beside them.
--
-- Design notes
--  * One table for every activity. Progress, the plan matcher and the Activities page already read
--    `workouts`, so synced data shows up everywhere without a second code path.
--  * Existing rows become source = 'manual'; nothing is rewritten and the app works before and
--    after this migration (new columns are only read, never required).
--  * (user_id, source, external_id) is UNIQUE, so a sync can upsert (`on_conflict=user_id,source,external_id`)
--    and re-running it never duplicates an activity. NULL external ids (manual rows) never collide.
--  * Streams and laps cascade-delete with their workout and are readable only by their owner.
--    Server-side sync jobs use the service role, which bypasses RLS.

-- ── Sport: walks, hikes, yoga … that are not one of the four tracked sports ─────────────────────
ALTER TYPE workout_type ADD VALUE IF NOT EXISTS 'other';

-- ── Where an activity came from ───────────────────────────────────────────────────────────────
CREATE TYPE activity_source AS ENUM ('manual', 'strava', 'garmin', 'fit_file');

ALTER TABLE workouts
  ADD COLUMN source            activity_source NOT NULL DEFAULT 'manual',
  ADD COLUMN external_id       TEXT,             -- provider activity id, or the file's sha-256 for uploads
  ADD COLUMN sport_type        TEXT,             -- provider's own label: 'TrailRun', 'VirtualRide', 'Yoga' …
  ADD COLUMN device_name       TEXT,
  ADD COLUMN moving_seconds    INTEGER CHECK (moving_seconds  IS NULL OR moving_seconds  >= 0),
  ADD COLUMN elapsed_seconds   INTEGER CHECK (elapsed_seconds IS NULL OR elapsed_seconds >= 0),
  ADD COLUMN elevation_gain_m  NUMERIC(7,1),
  ADD COLUMN max_heart_rate    INTEGER,
  ADD COLUMN avg_cadence       NUMERIC(5,1),     -- steps/min (run) or rpm (bike)
  ADD COLUMN max_power_watts   INTEGER,
  ADD COLUMN normalized_power_watts INTEGER,
  ADD COLUMN calories          INTEGER,
  ADD COLUMN route_polyline    TEXT,             -- Google-encoded summary route, for the map preview
  ADD COLUMN has_streams       BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN synced_at         TIMESTAMPTZ;

ALTER TABLE workouts
  ADD CONSTRAINT workouts_external_id_required
    CHECK (source = 'manual' OR external_id IS NOT NULL),
  ADD CONSTRAINT workouts_source_external_unique
    UNIQUE (user_id, source, external_id);

CREATE INDEX idx_workouts_user_date ON workouts (user_id, date DESC, created_at DESC);

-- ── Per-sample streams: one row per activity, parallel arrays indexed by sample ───────────────
CREATE TABLE workout_streams (
  workout_id   UUID PRIMARY KEY REFERENCES workouts(id) ON DELETE CASCADE,
  user_id      UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  sample_count INTEGER NOT NULL DEFAULT 0,
  time_s       INTEGER[],            -- seconds since start
  distance_m   REAL[],
  speed_ms     REAL[],
  altitude_m   REAL[],
  heart_rate   SMALLINT[],
  cadence      SMALLINT[],
  power_watts  INTEGER[],
  temperature_c SMALLINT[],
  lat          DOUBLE PRECISION[],
  lng          DOUBLE PRECISION[],
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_workout_streams_user ON workout_streams (user_id);

-- ── Laps (device laps) and auto-splits (per km) ───────────────────────────────────────────────
CREATE TABLE workout_laps (
  id              UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  workout_id      UUID NOT NULL REFERENCES workouts(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  kind            TEXT NOT NULL DEFAULT 'lap' CHECK (kind IN ('lap', 'split')),
  lap_index       INTEGER NOT NULL,                    -- 1-based within its kind
  name            TEXT,
  start_offset_s  INTEGER,
  elapsed_seconds INTEGER,
  moving_seconds  INTEGER,
  distance_m      NUMERIC(9,2),
  avg_speed_ms    REAL,
  avg_heart_rate  INTEGER,
  max_heart_rate  INTEGER,
  avg_cadence     NUMERIC(5,1),
  avg_power_watts INTEGER,
  elevation_gain_m NUMERIC(7,1),
  UNIQUE (workout_id, kind, lap_index)
);

CREATE INDEX idx_workout_laps_workout ON workout_laps (workout_id, kind, lap_index);
CREATE INDEX idx_workout_laps_user    ON workout_laps (user_id);

-- ── RLS: owner only, and a stream / lap can only attach to the owner's own workout ────────────
ALTER TABLE workout_streams ENABLE ROW LEVEL SECURITY;
ALTER TABLE workout_laps    ENABLE ROW LEVEL SECURITY;

CREATE POLICY "workout_streams: own rows" ON workout_streams
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM workouts w WHERE w.id = workout_id AND w.user_id = auth.uid())
  );

CREATE POLICY "workout_laps: own rows" ON workout_laps
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM workouts w WHERE w.id = workout_id AND w.user_id = auth.uid())
  );
