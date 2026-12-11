import { createClient } from 'npm:@supabase/supabase-js@2';
import type { Integration, IntegrationPatch, Row, Secrets, Store, WorkoutRef } from './types.ts';

// Supabase-backed Store. Uses the service-role key (bypasses RLS) — it only ever runs inside the
// Edge Function, never in the browser.
export function createStore(url: string, serviceKey: string): Store {
  const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });

  const must = <T>(res: { data: T | null; error: { message: string } | null }, what: string): T | null => {
    if (res.error) throw new Error(`${what}: ${res.error.message}`);
    return res.data;
  };
  const ok = (res: { error: { message: string } | null }, what: string) => {
    if (res.error) throw new Error(`${what}: ${res.error.message}`);
  };

  return {
    async getUserId(jwt) {
      const { data, error } = await db.auth.getUser(jwt);
      return error || !data.user ? null : data.user.id;
    },

    async getIntegration(userId) {
      return must(await db.from('integrations').select('*').eq('user_id', userId).eq('provider', 'strava').maybeSingle(), 'getIntegration') as Integration | null;
    },
    async findIntegrationByAthlete(athleteId) {
      return must(await db.from('integrations').select('*').eq('provider', 'strava').eq('external_user_id', athleteId).maybeSingle(), 'findIntegrationByAthlete') as Integration | null;
    },
    async upsertIntegration(row: Row) {
      return must(await db.from('integrations').upsert(row, { onConflict: 'user_id,provider' }).select().single(), 'upsertIntegration') as Integration;
    },
    async patchIntegration(userId: string, patch: IntegrationPatch) {
      ok(await db.from('integrations').update(patch).eq('user_id', userId).eq('provider', 'strava'), 'patchIntegration');
    },
    async deleteIntegration(userId) {
      ok(await db.from('integration_secrets').delete().eq('user_id', userId).eq('provider', 'strava'), 'deleteSecrets');
      ok(await db.from('integrations').delete().eq('user_id', userId).eq('provider', 'strava'), 'deleteIntegration');
    },

    async getSecrets(userId) {
      return must(await db.from('integration_secrets').select('access_token, refresh_token, expires_at').eq('user_id', userId).eq('provider', 'strava').maybeSingle(), 'getSecrets') as Secrets | null;
    },
    async saveSecrets(userId, s) {
      ok(await db.from('integration_secrets').upsert({ user_id: userId, provider: 'strava', ...s, updated_at: new Date().toISOString() }, { onConflict: 'user_id,provider' }), 'saveSecrets');
    },

    async upsertWorkouts(rows) {
      // 200 rows per request keeps each PostgREST call small.
      for (let i = 0; i < rows.length; i += 200) {
        ok(await db.from('workouts').upsert(rows.slice(i, i + 200), { onConflict: 'user_id,source,external_id' }), 'upsertWorkouts');
      }
    },
    async findWorkout(userId, externalId) {
      return must(await db.from('workouts').select('id, user_id, source, external_id, type').eq('user_id', userId).eq('source', 'strava').eq('external_id', externalId).maybeSingle(), 'findWorkout') as WorkoutRef | null;
    },
    async getWorkout(workoutId) {
      return must(await db.from('workouts').select('id, user_id, source, external_id, type').eq('id', workoutId).maybeSingle(), 'getWorkout') as WorkoutRef | null;
    },
    async patchWorkout(workoutId, patch) {
      ok(await db.from('workouts').update(patch).eq('id', workoutId), 'patchWorkout');
    },
    async deleteWorkout(userId, externalId) {
      ok(await db.from('workouts').delete().eq('user_id', userId).eq('source', 'strava').eq('external_id', externalId), 'deleteWorkout');
    },
    async deleteSourceWorkouts(userId, source) {
      ok(await db.from('workouts').delete().eq('user_id', userId).eq('source', source), 'deleteSourceWorkouts');
    },
    async countSourceWorkouts(userId, source) {
      const { count, error } = await db.from('workouts').select('id', { count: 'exact', head: true }).eq('user_id', userId).eq('source', source);
      if (error) throw new Error(`countSourceWorkouts: ${error.message}`);
      return count ?? 0;
    },

    async replaceLaps(workoutId, userId, rows) {
      ok(await db.from('workout_laps').delete().eq('workout_id', workoutId), 'clearLaps');
      if (rows.length) ok(await db.from('workout_laps').insert(rows), 'insertLaps');
    },
    async saveStreams(row) {
      ok(await db.from('workout_streams').upsert(row, { onConflict: 'workout_id' }), 'saveStreams');
    },
  };
}
