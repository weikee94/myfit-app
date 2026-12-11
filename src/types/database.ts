export type Json = string | number | boolean | null | { [key: string]: Json } | Json[];

// ── Row types ────────────────────────────────────────────────────────────────

export interface ProfileRow {
  id: string;
  email: string;
  full_name: string | null;
  avatar_url: string | null;
  weight_kg: number | null;
  height_cm: number | null;
  ftp_watts: number | null;
  css_sec_100m: number | null;
  lthr: number | null;
  created_at: string;
  updated_at: string;
}

export interface ExerciseRow {
  id: string;
  name: string;
  category: "swim" | "bike" | "run" | "strength";
  muscle_groups: string[];
  equipment: string | null;
  triathlon_benefit: string | null;
  instructions: string | null;
  demo_url: string | null;
  demo_type: "youtube" | "gif" | "image" | null;
  is_public: boolean;
  created_by: string | null;
  created_at: string;
}

/** The four sports MyFit tracks; anything else a provider sends is "other". */
export type SportType      = "swim" | "bike" | "run" | "strength";
export type WorkoutType    = SportType | "other";
export type ActivitySource = "manual" | "strava" | "garmin" | "fit_file";

export interface WorkoutRow {
  id: string;
  user_id: string;
  type: WorkoutType;
  name: string | null;
  date: string;
  duration_minutes: number | null;
  distance_km: number | null;
  avg_heart_rate: number | null;
  avg_pace_sec_per_km: number | null;
  avg_power_watts: number | null;
  session_rpe: number | null;
  notes: string | null;
  completed: boolean;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
  // ── Synced / imported activities (migration 011). Optional: absent until it has been applied. ──
  source?: ActivitySource;
  external_id?: string | null;
  sport_type?: string | null;
  device_name?: string | null;
  moving_seconds?: number | null;
  elapsed_seconds?: number | null;
  elevation_gain_m?: number | null;
  max_heart_rate?: number | null;
  avg_cadence?: number | null;
  max_power_watts?: number | null;
  normalized_power_watts?: number | null;
  calories?: number | null;
  route_polyline?: string | null;
  has_streams?: boolean;
  synced_at?: string | null;
  detail_synced_at?: string | null;   // migration 012: laps / splits / streams were fetched
}

/** A connected provider account. Tokens live in a table the browser cannot read. */
export interface IntegrationRow {
  id: string;
  user_id: string;
  provider: "strava";
  external_user_id: string;
  display_name: string | null;
  scope: string | null;
  connected_at: string;
  last_synced_at: string | null;
  sync_state: "idle" | "syncing" | "paused" | "error";
  sync_message: string | null;
  backfill_page: number;
  backfill_complete: boolean;
  activities_count: number;
  updated_at: string;
}

/** Per-sample streams: parallel arrays indexed by sample. Any array can be null (no HR strap, indoor …). */
export interface WorkoutStreamRow {
  workout_id: string;
  user_id: string;
  sample_count: number;
  time_s: number[] | null;
  distance_m: number[] | null;
  speed_ms: number[] | null;
  altitude_m: number[] | null;
  heart_rate: number[] | null;
  cadence: number[] | null;
  power_watts: number[] | null;
  temperature_c: number[] | null;
  lat: number[] | null;
  lng: number[] | null;
}

/** A device lap ("lap") or an automatic per-km split ("split"). */
export interface WorkoutLapRow {
  id: string;
  workout_id: string;
  user_id: string;
  kind: "lap" | "split";
  lap_index: number;
  name: string | null;
  start_offset_s: number | null;
  elapsed_seconds: number | null;
  moving_seconds: number | null;
  distance_m: number | null;
  avg_speed_ms: number | null;
  avg_heart_rate: number | null;
  max_heart_rate: number | null;
  avg_cadence: number | null;
  avg_power_watts: number | null;
  elevation_gain_m: number | null;
}

export interface WorkoutExerciseRow {
  id: string;
  workout_id: string;
  exercise_id: string;
  order_index: number;
  notes: string | null;
  created_at: string;
}

export interface WorkoutSetRow {
  id: string;
  workout_exercise_id: string;
  set_number: number;
  target_reps: number | null;
  actual_reps: number | null;
  weight_kg: number | null;
  rpe: number | null;
  rir: number | null;
  completed: boolean;
  rest_seconds: number | null;
  created_at: string;
}

export interface ProgressionRuleRow {
  id: string;
  user_id: string;
  exercise_id: string;
  strategy: "double_progression" | "linear" | "wave_loading" | "custom";
  rep_range_min: number;
  rep_range_max: number;
  target_sets: number;
  rpe_threshold: number;
  weight_increment_kg: number;
  sessions_between_incr: number;
  current_weight_kg: number | null;
  last_incremented_at: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

// ── Insert types (nullable = optional) ───────────────────────────────────────

export interface ProfileInsert {
  id: string;
  email: string;
  full_name?: string | null;
  avatar_url?: string | null;
  weight_kg?: number | null;
  height_cm?: number | null;
  ftp_watts?: number | null;
  css_sec_100m?: number | null;
  lthr?: number | null;
}

export interface ExerciseInsert {
  name: string;
  category: "swim" | "bike" | "run" | "strength";
  muscle_groups?: string[];
  equipment?: string | null;
  triathlon_benefit?: string | null;
  instructions?: string | null;
  demo_url?: string | null;
  demo_type?: "youtube" | "gif" | "image" | null;
  is_public?: boolean;
  created_by?: string | null;
}

export interface WorkoutInsert {
  user_id: string;
  type: WorkoutType;
  date: string;
  name?: string | null;
  duration_minutes?: number | null;
  distance_km?: number | null;
  avg_heart_rate?: number | null;
  avg_pace_sec_per_km?: number | null;
  avg_power_watts?: number | null;
  session_rpe?: number | null;
  notes?: string | null;
  completed?: boolean;
  started_at?: string | null;
  completed_at?: string | null;
  source?: ActivitySource;
  external_id?: string | null;
  sport_type?: string | null;
  device_name?: string | null;
  moving_seconds?: number | null;
  elapsed_seconds?: number | null;
  elevation_gain_m?: number | null;
  max_heart_rate?: number | null;
  avg_cadence?: number | null;
  max_power_watts?: number | null;
  normalized_power_watts?: number | null;
  calories?: number | null;
  route_polyline?: string | null;
  has_streams?: boolean;
  synced_at?: string | null;
}

export interface WorkoutExerciseInsert {
  workout_id: string;
  exercise_id: string;
  order_index?: number;
  notes?: string | null;
}

export interface WorkoutSetInsert {
  workout_exercise_id: string;
  set_number: number;
  target_reps?: number | null;
  actual_reps?: number | null;
  weight_kg?: number | null;
  rpe?: number | null;
  rir?: number | null;
  completed?: boolean;
  rest_seconds?: number | null;
}

export interface ProgressionRuleInsert {
  user_id: string;
  exercise_id: string;
  strategy?: "double_progression" | "linear" | "wave_loading" | "custom";
  rep_range_min?: number;
  rep_range_max?: number;
  target_sets?: number;
  rpe_threshold?: number;
  weight_increment_kg?: number;
  sessions_between_incr?: number;
  current_weight_kg?: number | null;
  last_incremented_at?: string | null;
  active?: boolean;
}

// ── Supabase Database type ────────────────────────────────────────────────────

export interface Database {
  public: {
    Tables: {
      profiles: {
        Row: ProfileRow;
        Insert: ProfileInsert;
        Update: Partial<ProfileInsert>;
      };
      exercises: {
        Row: ExerciseRow;
        Insert: ExerciseInsert;
        Update: Partial<ExerciseInsert>;
      };
      workouts: {
        Row: WorkoutRow;
        Insert: WorkoutInsert;
        Update: Partial<WorkoutInsert>;
      };
      workout_exercises: {
        Row: WorkoutExerciseRow;
        Insert: WorkoutExerciseInsert;
        Update: Partial<WorkoutExerciseInsert>;
      };
      workout_sets: {
        Row: WorkoutSetRow;
        Insert: WorkoutSetInsert;
        Update: Partial<WorkoutSetInsert>;
      };
      progression_rules: {
        Row: ProgressionRuleRow;
        Insert: ProgressionRuleInsert;
        Update: Partial<ProgressionRuleInsert>;
      };
    };
  };
}
