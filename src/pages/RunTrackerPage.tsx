import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { format } from "date-fns";
import { ChevronDown, Pause, Play, Square } from "lucide-react";
import RouteTrace from "@/components/run/RouteTrace";
import { useAuth } from "@/hooks/useAuth";
import { useAllCompletedWorkouts, useCreateWorkout } from "@/hooks/useWorkouts";
import { buildPlanWeeks, findSession, targetPace } from "@/lib/runnaPlan";
import { formatElapsed, formatPacePerKm } from "@/lib/geo";
import { cn } from "@/lib/utils";
import { useLiveRun } from "@/store/liveRunStore";

const HOLD_MS = 1200;

function sessionTitle(title: string, km?: number, type?: string) {
  return km && type !== "easy" ? `${km}km ${title}` : title;
}

export default function RunTrackerPage() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const { user } = useAuth();
  const run = useLiveRun();
  const create = useCreateWorkout();
  const { data: workouts = [] } = useAllCompletedWorkouts();
  const weeks = useMemo(() => buildPlanWeeks(workouts), [workouts]);

  const sessionId = run.status === "idle" ? params.get("session") : run.sessionId;
  const session = sessionId ? findSession(weeks, sessionId) : undefined;
  const title = run.status === "idle" ? (session ? sessionTitle(session.title, session.km, session.type) : "Free Run") : run.title;
  const pace = session && session.type !== "strength" ? targetPace(session.type) : null;

  // Tick the clock.
  const [, setTick] = useState(0);
  useEffect(() => {
    if (run.status !== "running") return;
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, [run.status]);

  // Keep the screen on while running, where supported.
  useEffect(() => {
    if (run.status !== "running" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    navigator.wakeLock.request("screen").then((l) => { lock = l; }).catch(() => {});
    return () => { lock?.release().catch(() => {}); };
  }, [run.status]);

  // Warn before closing the tab mid-run.
  useEffect(() => {
    if (run.status === "idle") return;
    const warn = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [run.status]);

  const elapsed = run.elapsedSec();
  const km = run.distanceM / 1000;

  // Hold to Finish.
  const [hold, setHold] = useState(0);
  const holdStart = useRef<number | null>(null);
  const raf = useRef<number>(0);
  const [error, setError] = useState<string | null>(null);

  const finish = async () => {
    if (!user || !run.startedAt) return;
    setError(null);
    const sec = run.elapsedSec();
    const distanceKm = Math.round(km * 100) / 100;
    try {
      const saved = await create.mutateAsync({
        user_id: user.id,
        type: "run",
        name: run.title,
        date: format(new Date(run.startedAt), "yyyy-MM-dd"),
        duration_minutes: Math.max(1, Math.round(sec / 60)),
        distance_km: distanceKm > 0 ? distanceKm : null,
        avg_pace_sec_per_km: distanceKm >= 0.05 ? Math.round(sec / distanceKm) : null,
        started_at: new Date(run.startedAt).toISOString(),
        completed_at: new Date().toISOString(),
        completed: true,
      });
      run.reset();
      navigate(`/workouts/${saved.id}`, { replace: true });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save the run.");
    }
  };

  const tickHold = () => {
    if (holdStart.current === null) return;
    const p = Math.min(1, (performance.now() - holdStart.current) / HOLD_MS);
    setHold(p);
    if (p >= 1) { holdStart.current = null; void finish(); return; }
    raf.current = requestAnimationFrame(tickHold);
  };
  const beginHold = () => { holdStart.current = performance.now(); raf.current = requestAnimationFrame(tickHold); };
  const endHold = () => { holdStart.current = null; cancelAnimationFrame(raf.current); if (!create.isPending) setHold(0); };
  useEffect(() => () => cancelAnimationFrame(raf.current), []);

  const discard = () => { if (confirm("Discard this run?")) { run.reset(); navigate(-1); } };

  return (
    <div className="fixed inset-0 z-fullscreen flex flex-col bg-background pb-safe-bottom pt-safe-top">
      <div className="flex items-center justify-between px-gutter py-3">
        <button onClick={() => navigate(-1)} aria-label="Minimise" className="rounded-full p-2 hover:bg-accent">
          <ChevronDown className="h-6 w-6" />
        </button>
        <span className={cn("rounded-full px-3 py-1 text-xs font-medium",
          run.accuracyM === null ? "bg-muted text-muted-foreground" : run.accuracyM <= 30 ? "bg-success/15 text-success" : "bg-warning/15 text-warning")}>
          {run.accuracyM === null ? (run.status === "idle" ? "GPS starts with the run" : "Searching for GPS…") : `GPS ±${Math.round(run.accuracyM)}m`}
        </span>
      </div>

      <div className="mx-auto flex w-full max-w-page flex-1 flex-col gap-section overflow-hidden px-gutter">
        <div>
          <p className="eyebrow">Current</p>
          <p className="text-display-sm uppercase leading-none text-live">{title}</p>
          {pace && <p className="mt-2 text-sm text-muted-foreground">Target {pace.label}: {pace.pace}</p>}
        </div>

        <div>
          <p className="text-display tabular-nums">{km.toFixed(2)}</p>
          <p className="eyebrow mt-1">Km · Distance</p>
        </div>
        <div className="grid grid-cols-2 gap-stack">
          <div>
            <p className="text-display-sm tabular-nums">{formatElapsed(elapsed)}</p>
            <p className="eyebrow">Time</p>
          </div>
          <div>
            <p className="text-display-sm tabular-nums">{formatPacePerKm(elapsed, run.distanceM)}<span className="text-subheading">/km</span></p>
            <p className="eyebrow">Avg pace</p>
          </div>
        </div>

        {run.status === "paused" && (
          <div className="-mx-gutter bg-paused py-2 text-center text-subheading uppercase tracking-widest text-paused-foreground">Paused</div>
        )}
        {run.gpsError && <p className="text-sm text-destructive">{run.gpsError}</p>}

        <div className="min-h-32 flex-1 overflow-hidden rounded-card border bg-map-grid">
          <RouteTrace segments={run.segments} />
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-page flex-col gap-stack px-gutter py-section">
        {error && <p className="text-center text-sm text-destructive">{error}</p>}
        {run.status === "idle" && (
          <Button size="xl" onClick={() => run.start({ sessionId, title })}>
            <Play className="h-6 w-6 fill-current" /> Start
          </Button>
        )}
        {run.status === "running" && (
          <Button size="xl" onClick={run.pause}>
            <Pause className="h-6 w-6 fill-current" /> Pause
          </Button>
        )}
        {run.status === "paused" && (
          <>
            <Button size="xl" onClick={run.resume}>
              <Play className="h-6 w-6 fill-current" /> Resume
            </Button>
            <Button
              size="xl"
              onPointerDown={beginHold} onPointerUp={endHold} onPointerLeave={endHold} onPointerCancel={endHold}
              onContextMenu={(e) => e.preventDefault()}
              disabled={create.isPending}
              className="relative touch-none select-none overflow-hidden bg-finish text-finish-foreground hover:bg-finish"
            >
              <span className="absolute inset-y-0 left-0 bg-finish-fill" style={{ width: `${hold * 100}%` }} />
              <span className="relative flex items-center gap-2">
                <Square className="h-5 w-5 fill-current" /> {create.isPending ? "Saving…" : "Hold to Finish"}
              </span>
            </Button>
            <button onClick={discard} className="text-sm text-muted-foreground underline-offset-2 hover:underline">Discard run</button>
          </>
        )}
      </div>
    </div>
  );
}
