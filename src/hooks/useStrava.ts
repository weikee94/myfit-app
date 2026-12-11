import { useEffect } from "react";
import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { connectStrava, disconnectStrava, enrichStravaActivity, fetchStravaConnection, syncStrava, type SyncResponse } from "@/api/strava";
import type { IntegrationRow } from "@/types/database";

const CONNECTION_KEY = ["integration", "strava"] as const;
const MAX_ROUNDS = 30;                       // 30 × 600 activities — far more than any history
const STALE_AFTER_MS = 6 * 60 * 60 * 1000;   // webhooks keep things fresh; this is the safety net
const RETRY_PAUSED_AFTER_MS = 15 * 60 * 1000;

export function useStravaConnection() {
  return useQuery({
    queryKey: CONNECTION_KEY,
    queryFn: fetchStravaConnection,
    // Watch an import progress while it runs.
    refetchInterval: (q) => (q.state.data?.sync_state === "syncing" ? 3000 : false),
  });
}

let inFlight: Promise<void> | null = null;

/** Repeats `sync` until the whole history is in (or Strava's rate limit pauses it). One at a time. */
function syncAll(qc: QueryClient, first?: SyncResponse): Promise<void> {
  if (inFlight) return inFlight;
  inFlight = (async () => {
    let res = first;
    for (let i = 0; i < MAX_ROUNDS; i++) {
      if (!res) res = await syncStrava();
      qc.setQueryData(CONNECTION_KEY, res.connection);
      await qc.invalidateQueries({ queryKey: ["workouts"] });
      if (res.done || res.paused) return;
      res = undefined;
    }
  })().finally(() => { inFlight = null; qc.invalidateQueries({ queryKey: CONNECTION_KEY }); });
  return inFlight;
}

export function useSyncStrava() {
  const qc = useQueryClient();
  return useMutation({ mutationFn: () => syncAll(qc) });
}

export function useConnectStrava() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (p: { code: string; state: string; scope: string }) => {
      const first = await connectStrava(p);
      await syncAll(qc, first);              // keep importing the rest of the history
    },
  });
}

export function useDisconnectStrava() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (deleteActivities: boolean) => disconnectStrava(deleteActivities),
    onSuccess: () => {
      qc.setQueryData(CONNECTION_KEY, null);
      qc.invalidateQueries({ queryKey: ["workouts"] });
    },
  });
}

/** Loads laps, splits and streams for one Strava activity (once; the function marks it as done). */
export function useEnrichStravaActivity() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (workoutId: string) => enrichStravaActivity(workoutId),
    onSuccess: (_, workoutId) => {
      qc.invalidateQueries({ queryKey: ["workouts", workoutId] });
      qc.invalidateQueries({ queryKey: ["workout-laps", workoutId] });
      qc.invalidateQueries({ queryKey: ["workout-streams", workoutId] });
    },
  });
}

function needsSync(c: IntegrationRow, now: number): boolean {
  const age = now - Date.parse(c.updated_at);
  if (c.sync_state === "syncing") return age > 5 * 60 * 1000;               // a run that died mid-way
  if (c.sync_state === "error") return false;                               // needs a reconnect, not a retry
  if (c.sync_state === "paused") return age > RETRY_PAUSED_AFTER_MS;
  return !c.backfill_complete || age > STALE_AFTER_MS;
}

/** Mounted once in the app shell: finishes an interrupted import and catches up if the app was closed for a while. */
export function useAutoSyncStrava() {
  const qc = useQueryClient();
  const { data } = useStravaConnection();
  useEffect(() => {
    if (data && needsSync(data, Date.now())) void syncAll(qc).catch(() => {});
  }, [data, qc]);
}
