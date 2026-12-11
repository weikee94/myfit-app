-- Strava integration (stage 2): connection status the app may read, OAuth tokens it may never read,
-- and a marker for activities whose laps / splits / streams have been fetched.
--
--  * integrations        – one row per (user, provider): who is connected, when it last synced, what
--                          state the sync is in. Owner can SELECT; only the service role writes.
--  * integration_secrets – access / refresh tokens. RLS is on with NO policy and every privilege is
--                          revoked from the client roles, so tokens are unreachable from the browser
--                          even with a valid session. Only the Edge Function (service role) touches them.
--  * workouts.detail_synced_at – set once an activity's laps, splits and streams were fetched, so the
--                          sync never re-requests them (Strava allows 100 requests / 15 min).

ALTER TABLE workouts ADD COLUMN detail_synced_at TIMESTAMPTZ;

CREATE TABLE integrations (
  id               UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id          UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider         TEXT NOT NULL CHECK (provider IN ('strava')),
  external_user_id TEXT NOT NULL,                         -- the provider's athlete id
  display_name     TEXT,
  scope            TEXT,
  connected_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_synced_at   TIMESTAMPTZ,                           -- newest activity time covered by a sync
  sync_state       TEXT NOT NULL DEFAULT 'idle'
                   CHECK (sync_state IN ('idle', 'syncing', 'paused', 'error')),
  sync_message     TEXT,                                  -- last error / "rate limited until …"
  backfill_page    INTEGER NOT NULL DEFAULT 1,            -- next page of the history import
  backfill_complete BOOLEAN NOT NULL DEFAULT false,
  activities_count INTEGER NOT NULL DEFAULT 0,
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, provider),
  UNIQUE (provider, external_user_id)
);

CREATE TABLE integration_secrets (
  user_id       UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  provider      TEXT NOT NULL CHECK (provider IN ('strava')),
  access_token  TEXT NOT NULL,
  refresh_token TEXT NOT NULL,
  expires_at    TIMESTAMPTZ NOT NULL,
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, provider)
);

ALTER TABLE integrations        ENABLE ROW LEVEL SECURITY;
ALTER TABLE integration_secrets ENABLE ROW LEVEL SECURITY;

CREATE POLICY "integrations: owner can read" ON integrations
  FOR SELECT USING (auth.uid() = user_id);
-- No INSERT / UPDATE / DELETE policy on integrations and no policy at all on integration_secrets:
-- only the service role (which bypasses RLS) can write them.

-- Defence in depth on top of RLS: Supabase grants new tables to the client roles by default.
REVOKE ALL ON integration_secrets FROM anon, authenticated;
REVOKE ALL ON integrations FROM anon;
REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON integrations FROM authenticated;
