import { create } from "zustand";
import { haversineM, type GeoPoint } from "@/lib/geo";

// A GPS run in progress. Lives in memory (not persisted) so it survives route changes
// within the app; the geolocation watch is owned here rather than by a component.

const MAX_ACCURACY_M = 30;   // ignore fixes worse than this
const MAX_SPEED_MS   = 8;    // ignore jumps faster than ~2:05/km

export type LiveRunStatus = "idle" | "running" | "paused";

interface LiveRunState {
  status:     LiveRunStatus;
  sessionId:  string | null;
  title:      string;
  startedAt:  number | null;    // epoch ms of the first start
  activeMs:   number;           // moving time banked before the current running stretch
  resumedAt:  number | null;    // epoch ms the current running stretch began
  distanceM:  number;
  segments:   GeoPoint[][];     // one per running stretch, so pauses don't draw a line
  gpsError:   string | null;
  accuracyM:  number | null;
  start:  (opts: { sessionId?: string | null; title: string }) => void;
  pause:  () => void;
  resume: () => void;
  reset:  () => void;
  elapsedSec: (now?: number) => number;
}

let watchId: number | null = null;

function stopWatch() {
  if (watchId !== null && "geolocation" in navigator) navigator.geolocation.clearWatch(watchId);
  watchId = null;
}

export const useLiveRun = create<LiveRunState>()((set, get) => {
  const onPosition = (pos: GeolocationPosition) => {
    const { status, segments, distanceM } = get();
    set({ accuracyM: pos.coords.accuracy, gpsError: null });
    if (status !== "running" || pos.coords.accuracy > MAX_ACCURACY_M) return;
    const p: GeoPoint = { lat: pos.coords.latitude, lng: pos.coords.longitude, t: pos.timestamp };
    const current = segments[segments.length - 1] ?? [];
    const last = current[current.length - 1];
    let added = 0;
    if (last) {
      added = haversineM(last, p);
      const dt = (p.t - last.t) / 1000;
      if (dt <= 0 || added / dt > MAX_SPEED_MS) return;
      if (added < 2) return;   // jitter while standing still
    }
    set({ distanceM: distanceM + added, segments: [...segments.slice(0, -1), [...current, p]] });
  };

  const onError = (err: GeolocationPositionError) =>
    set({ gpsError: err.code === err.PERMISSION_DENIED ? "Location permission denied. Allow location access to track distance." : "Waiting for GPS…" });

  const startWatch = () => {
    if (!("geolocation" in navigator)) { set({ gpsError: "GPS isn't available in this browser." }); return; }
    stopWatch();
    watchId = navigator.geolocation.watchPosition(onPosition, onError, { enableHighAccuracy: true, maximumAge: 0, timeout: 20_000 });
  };

  return {
    status: "idle", sessionId: null, title: "Free Run", startedAt: null, activeMs: 0, resumedAt: null,
    distanceM: 0, segments: [], gpsError: null, accuracyM: null,

    start: ({ sessionId = null, title }) => {
      const now = Date.now();
      set({ status: "running", sessionId, title, startedAt: now, activeMs: 0, resumedAt: now, distanceM: 0, segments: [[]], gpsError: null });
      startWatch();
    },
    pause: () => {
      const { status, activeMs, resumedAt } = get();
      if (status !== "running") return;
      set({ status: "paused", activeMs: activeMs + (resumedAt ? Date.now() - resumedAt : 0), resumedAt: null });
      stopWatch();
    },
    resume: () => {
      if (get().status !== "paused") return;
      set((s) => ({ status: "running", resumedAt: Date.now(), segments: [...s.segments, []] }));
      startWatch();
    },
    reset: () => {
      stopWatch();
      set({ status: "idle", sessionId: null, title: "Free Run", startedAt: null, activeMs: 0, resumedAt: null, distanceM: 0, segments: [], gpsError: null, accuracyM: null });
    },
    elapsedSec: (now = Date.now()) => {
      const { activeMs, resumedAt } = get();
      return (activeMs + (resumedAt ? now - resumedAt : 0)) / 1000;
    },
  };
});
