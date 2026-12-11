import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import type { IntegrationRow } from "@/types/database";

// The browser never sees Strava tokens or the client secret: it asks the `strava` Edge Function
// (supabase/functions/strava), which holds them. See docs/strava-setup.md.

export interface SyncResponse {
  connection: IntegrationRow | null;
  imported: number;
  /** false → more history is left; call again. */
  done: boolean;
  /** true → Strava's rate limit stopped the import; it resumes later. */
  paused: boolean;
}

async function call<T>(body: Record<string, unknown>): Promise<T> {
  const { data, error } = await supabase.functions.invoke("strava", { body });
  if (error) {
    if (error instanceof FunctionsHttpError) {
      const detail = await error.context.json().catch(() => null) as { error?: string } | null;
      throw new Error(detail?.error ?? "Strava request failed");
    }
    throw error;
  }
  return data as T;
}

export const stravaRedirectUri = () => `${window.location.origin}/integrations/strava/callback`;

export async function fetchStravaConnection(): Promise<IntegrationRow | null> {
  const { data, error } = await supabase.from("integrations").select("*").eq("provider", "strava").maybeSingle();
  if (error) {
    // Table missing = migration 012 not applied yet: behave as "not connected".
    if (error.code === "42P01" || error.code === "PGRST205") return null;
    throw error;
  }
  return data as IntegrationRow | null;
}

/** Sends the browser to Strava's consent screen. */
export async function startStravaAuth(): Promise<void> {
  const { url } = await call<{ url: string }>({ action: "authorize-url", redirectUri: stravaRedirectUri() });
  window.location.assign(url);
}

export const connectStrava = (p: { code: string; state: string; scope: string }) => call<SyncResponse>({ action: "connect", ...p });
export const syncStrava = () => call<SyncResponse>({ action: "sync" });
export const enrichStravaActivity = (workoutId: string) => call<{ ok: true }>({ action: "enrich", workoutId });
export const disconnectStrava = (deleteActivities: boolean) => call<{ ok: true }>({ action: "disconnect", deleteActivities });
