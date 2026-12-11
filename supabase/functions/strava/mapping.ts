import type {
  Row, StravaDetail, StravaLap, StravaSplit, StravaStreams, StravaSummary, WorkoutType,
} from './types.ts';

// Strava → MyFit. Keep in sync with the table in docs/activity-data.md.
const RUN   = new Set(['Run', 'TrailRun', 'VirtualRun']);
const BIKE  = new Set(['Ride', 'VirtualRide', 'GravelRide', 'MountainBikeRide', 'EBikeRide', 'EMountainBikeRide', 'Handcycle', 'Velomobile']);
const SWIM  = new Set(['Swim']);
const GYM   = new Set(['WeightTraining', 'Crossfit']);
/** Sports where Strava reports cadence per foot; MyFit stores steps per minute (both feet). */
const FOOT  = new Set(['Run', 'TrailRun', 'VirtualRun', 'Walk', 'Hike']);

export function sportOf(a: Pick<StravaSummary, 'sport_type' | 'type'>): string {
  return a.sport_type ?? a.type ?? 'Workout';
}

export function mapSportType(sport: string): WorkoutType {
  if (RUN.has(sport)) return 'run';
  if (BIKE.has(sport)) return 'bike';
  if (SWIM.has(sport)) return 'swim';
  if (GYM.has(sport)) return 'strength';
  return 'other';
}

const round = (n: number | null | undefined, digits = 0): number | null =>
  n === null || n === undefined || Number.isNaN(n) ? null : Number(n.toFixed(digits));

const cadence = (sport: string, value: number | undefined): number | null =>
  value === undefined ? null : round(FOOT.has(sport) ? value * 2 : value, 1);

/**
 * One row of `workouts` from a Strava activity summary (list endpoint). Every row has the SAME keys,
 * and none of the detail-only columns (calories, device, notes, has_streams, detail_synced_at) are
 * included, so re-importing a summary never wipes what an earlier detail fetch stored.
 */
export function activityToRow(userId: string, a: StravaSummary, syncedAt: string): Row {
  const sport    = sportOf(a);
  const type     = mapSportType(sport);
  const moving   = a.moving_time ?? null;
  const elapsed  = a.elapsed_time ?? moving;
  const meters   = a.distance ?? 0;
  const startMs  = Date.parse(a.start_date);

  return {
    user_id:      userId,
    source:       'strava',
    external_id:  String(a.id),
    type,
    sport_type:   sport,
    name:         a.name ?? null,
    date:         a.start_date_local.slice(0, 10),          // local calendar day of the start
    started_at:   a.start_date,
    completed_at: elapsed !== null ? new Date(startMs + elapsed * 1000).toISOString() : null,
    completed:    true,
    duration_minutes: moving !== null ? Math.round(moving / 60) : null,
    moving_seconds:   moving,
    elapsed_seconds:  elapsed,
    distance_km:  meters > 0 ? round(meters / 1000, 2) : null,
    avg_pace_sec_per_km: type === 'run' && meters > 0 && moving ? Math.round(moving / (meters / 1000)) : null,
    avg_heart_rate:  round(a.average_heartrate),
    max_heart_rate:  round(a.max_heartrate),
    // Strava also *estimates* power for rides without a meter; only keep measured power.
    avg_power_watts:        a.device_watts === false ? null : round(a.average_watts),
    max_power_watts:        a.device_watts === false ? null : round(a.max_watts),
    normalized_power_watts: a.device_watts === false ? null : round(a.weighted_average_watts),
    avg_cadence:     cadence(sport, a.average_cadence),
    elevation_gain_m: round(a.total_elevation_gain, 1),
    route_polyline:  a.map?.summary_polyline || null,
    synced_at:       syncedAt,
  };
}

/** Columns that only the detailed activity carries. */
export function detailPatch(d: StravaDetail, detailSyncedAt: string, hasStreams: boolean): Row {
  const patch: Row = {
    calories:         d.calories ? Math.round(d.calories) : null,
    device_name:      d.device_name || null,
    has_streams:      hasStreams,
    detail_synced_at: detailSyncedAt,
  };
  if (d.description && d.description.trim()) patch.notes = d.description.trim();
  return patch;
}

function lapRow(workoutId: string, userId: string, kind: 'lap' | 'split', index: number, l: StravaLap & StravaSplit, sport: string): Row {
  return {
    workout_id: workoutId,
    user_id:    userId,
    kind,
    lap_index:  index,
    name:       'name' in l ? l.name ?? null : null,
    start_offset_s:  null,
    elapsed_seconds: l.elapsed_time ?? null,
    moving_seconds:  l.moving_time ?? null,
    distance_m:      l.distance ?? null,
    avg_speed_ms:    l.average_speed ?? null,
    avg_heart_rate:  round(l.average_heartrate),
    max_heart_rate:  'max_heartrate' in l ? round(l.max_heartrate) : null,
    avg_cadence:     'average_cadence' in l ? cadence(sport, l.average_cadence) : null,
    avg_power_watts: 'average_watts' in l ? round(l.average_watts) : null,
    elevation_gain_m: 'total_elevation_gain' in l ? round(l.total_elevation_gain, 1) : null,
  };
}

/**
 * Device laps plus automatic per-km splits. A single lap is just the whole activity (the device never
 * had a lap button pressed), so it is dropped — the app shows splits instead of one meaningless row.
 */
export function lapRows(workoutId: string, userId: string, d: StravaDetail): Row[] {
  const sport = sportOf(d);
  const laps  = d.laps ?? [];
  const rows: Row[] = [];
  if (laps.length > 1) laps.forEach((l, i) => rows.push(lapRow(workoutId, userId, 'lap', l.lap_index ?? i + 1, l, sport)));
  (d.splits_metric ?? []).forEach((s, i) => rows.push(lapRow(workoutId, userId, 'split', s.split ?? i + 1, s, sport)));
  return rows;
}

/** A `workout_streams` row, or null when Strava returned nothing usable. */
export function streamsRow(workoutId: string, userId: string, sport: string, s: StravaStreams | null): Row | null {
  if (!s) return null;
  const arr = (key: keyof StravaStreams): number[] | null => {
    const data = (s[key] as { data: number[] } | undefined)?.data;
    return data && data.length ? data : null;
  };
  const time  = arr('time');
  const cad   = arr('cadence');
  const latlng = s.latlng?.data?.length ? s.latlng.data : null;
  const row: Row = {
    workout_id:  workoutId,
    user_id:     userId,
    time_s:      time,
    distance_m:  arr('distance'),
    speed_ms:    arr('velocity_smooth'),
    altitude_m:  arr('altitude'),
    heart_rate:  arr('heartrate'),
    cadence:     cad ? cad.map((c) => (FOOT.has(sport) ? c * 2 : c)) : null,
    power_watts: arr('watts'),
    temperature_c: arr('temp'),
    lat:         latlng ? latlng.map((p) => p[0]) : null,
    lng:         latlng ? latlng.map((p) => p[1]) : null,
  };
  const lengths = ['time_s', 'distance_m', 'speed_ms', 'altitude_m', 'heart_rate', 'cadence', 'power_watts', 'temperature_c', 'lat']
    .map((k) => (row[k] as unknown[] | null)?.length ?? 0);
  const count = Math.max(...lengths);
  if (count === 0) return null;
  row.sample_count = count;
  return row;
}
