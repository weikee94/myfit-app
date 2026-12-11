// Shapes shared by the Strava Edge Function modules. Nothing here depends on Deno, so the handler can
// be exercised from Node (scripts/check-strava-sync.mjs) with a fake store and a fake Strava.

export type WorkoutType = 'swim' | 'bike' | 'run' | 'strength' | 'other';

export interface Env {
  STRAVA_CLIENT_ID: string;
  STRAVA_CLIENT_SECRET: string;
  /** Shared secret Strava echoes back when it validates the webhook subscription. */
  STRAVA_VERIFY_TOKEN: string;
  /** e.g. https://abcd.supabase.co — the webhook callback is `${SUPABASE_URL}/functions/v1/strava`. */
  SUPABASE_URL: string;
  /** Comma-separated hosts the app is served from (OAuth redirect + CORS). */
  ALLOWED_HOSTS: string;
}

// ── Strava API payloads (only the fields we read) ─────────────────────────────────────────────
export interface StravaTokens {
  access_token: string;
  refresh_token: string;
  /** Unix seconds. */
  expires_at: number;
}

export interface StravaAthlete {
  id: number;
  firstname?: string;
  lastname?: string;
}

export interface StravaSummary {
  id: number;
  name?: string;
  type?: string;
  sport_type?: string;
  start_date: string;
  start_date_local: string;
  distance?: number;
  moving_time?: number;
  elapsed_time?: number;
  total_elevation_gain?: number;
  average_heartrate?: number;
  max_heartrate?: number;
  average_cadence?: number;
  average_watts?: number;
  max_watts?: number;
  weighted_average_watts?: number;
  device_watts?: boolean;
  map?: { summary_polyline?: string | null };
}

export interface StravaLap {
  lap_index?: number;
  name?: string;
  elapsed_time?: number;
  moving_time?: number;
  distance?: number;
  average_speed?: number;
  average_heartrate?: number;
  max_heartrate?: number;
  average_cadence?: number;
  average_watts?: number;
  total_elevation_gain?: number;
}

export interface StravaSplit {
  split?: number;
  elapsed_time?: number;
  moving_time?: number;
  distance?: number;
  average_speed?: number;
  average_heartrate?: number;
}

export interface StravaDetail extends StravaSummary {
  calories?: number;
  description?: string | null;
  device_name?: string | null;
  laps?: StravaLap[];
  splits_metric?: StravaSplit[];
}

/** `key_by_type=true` response: each requested stream under its own key. */
export type StravaStreams = Partial<Record<
  'time' | 'distance' | 'velocity_smooth' | 'altitude' | 'heartrate' | 'cadence' | 'watts' | 'temp',
  { data: number[] }
>> & { latlng?: { data: [number, number][] } };

export interface StravaWebhookEvent {
  object_type: 'activity' | 'athlete';
  object_id: number;
  aspect_type: 'create' | 'update' | 'delete';
  owner_id: number;
  subscription_id?: number;
  event_time?: number;
  updates?: Record<string, string>;
}

// ── Persistence (implemented by store.ts against Supabase; faked in tests) ────────────────────
export interface Integration {
  id: string;
  user_id: string;
  provider: 'strava';
  external_user_id: string;
  display_name: string | null;
  scope: string | null;
  connected_at: string;
  last_synced_at: string | null;
  sync_state: 'idle' | 'syncing' | 'paused' | 'error';
  sync_message: string | null;
  backfill_page: number;
  backfill_complete: boolean;
  activities_count: number;
  updated_at: string;
}

export type IntegrationPatch = Partial<Omit<Integration, 'id' | 'user_id' | 'provider'>>;

export interface Secrets {
  access_token: string;
  refresh_token: string;
  /** ISO timestamp. */
  expires_at: string;
}

export interface WorkoutRef {
  id: string;
  user_id: string;
  source: string;
  external_id: string | null;
  type: WorkoutType;
}

export type Row = Record<string, unknown>;

export interface Store {
  /** Resolves a Supabase access token to a user id, or null if it is not valid. */
  getUserId(jwt: string): Promise<string | null>;
  getIntegration(userId: string): Promise<Integration | null>;
  findIntegrationByAthlete(athleteId: string): Promise<Integration | null>;
  upsertIntegration(row: Row): Promise<Integration>;
  patchIntegration(userId: string, patch: IntegrationPatch): Promise<void>;
  /** Removes the integration row and the user's tokens. */
  deleteIntegration(userId: string): Promise<void>;
  getSecrets(userId: string): Promise<Secrets | null>;
  saveSecrets(userId: string, secrets: Secrets): Promise<void>;
  /** Idempotent: on (user_id, source, external_id) conflict the row is updated in place. */
  upsertWorkouts(rows: Row[]): Promise<void>;
  findWorkout(userId: string, externalId: string): Promise<WorkoutRef | null>;
  getWorkout(workoutId: string): Promise<WorkoutRef | null>;
  patchWorkout(workoutId: string, patch: Row): Promise<void>;
  deleteWorkout(userId: string, externalId: string): Promise<void>;
  deleteSourceWorkouts(userId: string, source: string): Promise<void>;
  countSourceWorkouts(userId: string, source: string): Promise<number>;
  replaceLaps(workoutId: string, userId: string, rows: Row[]): Promise<void>;
  saveStreams(row: Row): Promise<void>;
}
