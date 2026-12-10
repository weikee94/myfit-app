import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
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
    <div className="fixed inset-0 z-50 flex flex-col bg-background pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)]">
      <div className="flex items-center justify-between px-4 py-3">
        <button onClick={() => navigate(-1)} aria-label="Minimise" className="rounded-full p-2 hover:bg-accent">
          <ChevronDown className="h-6 w-6" />
        </button>
        <span className={cn("rounded-full px-3 py-1 text-xs font-medium",
          run.accuracyM === null ? "bg-muted text-muted-foreground" : run.accuracyM <= 30 ? "bg-lime-100 text-lime-800 dark:bg-lime-900/40 dark:text-lime-300" : "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300")}>
          {run.accuracyM === null ? (run.status === "idle" ? "GPS starts with the run" : "Searching for GPS…") : `GPS ±${Math.round(run.accuracyM)}m`}
        </span>
      </div>

      <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 overflow-hidden px-6">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-muted-foreground">Current</p>
          <p className="text-4xl font-black uppercase leading-none text-lime-600 dark:text-lime-400">{title}</p>
          {pace && <p className="mt-2 text-sm text-muted-foreground">Target {pace.label}: {pace.pace}</p>}
        </div>

        <div>
          <p className="text-7xl font-black tabular-nums leading-none">{km.toFixed(2)}</p>
          <p className="mt-1 text-sm font-semibold uppercase text-muted-foreground">Km · Distance</p>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div>
            <p className="text-4xl font-bold tabular-nums">{formatElapsed(elapsed)}</p>
            <p className="text-sm font-semibold uppercase text-muted-foreground">Time</p>
          </div>
          <div>
            <p className="text-4xl font-bold tabular-nums">{formatPacePerKm(elapsed, run.distanceM)}<span className="text-lg font-semibold">/km</span></p>
            <p className="text-sm font-semibold uppercase text-muted-foreground">Avg pace</p>
          </div>
        </div>

        {run.status === "paused" && (
          <div className="-mx-6 bg-yellow-300 py-2 text-center text-lg font-black uppercase tracking-widest text-black">Paused</div>
        )}
        {run.gpsError && <p className="text-sm text-destructive">{run.gpsError}</p>}

        <div className="min-h-32 flex-1 overflow-hidden rounded-2xl border bg-[linear-gradient(hsl(var(--border))_1px,transparent_1px),linear-gradient(90deg,hsl(var(--border))_1px,transparent_1px)] bg-[size:32px_32px]">
          <RouteTrace segments={run.segments} />
        </div>
      </div>

      <div className="mx-auto flex w-full max-w-2xl flex-col gap-3 px-6 py-5">
        {error && <p className="text-center text-sm text-destructive">{error}</p>}
        {run.status === "idle" && (
          <button
            onClick={() => run.start({ sessionId, title })}
            className="flex h-16 items-center justify-center gap-2 rounded-full bg-foreground text-xl font-bold text-background"
          >
            <Play className="h-6 w-6 fill-current" /> Start
          </button>
        )}
        {run.status === "running" && (
          <button onClick={run.pause} className="flex h-16 items-center justify-center gap-2 rounded-full bg-foreground text-xl font-bold text-background">
            <Pause className="h-6 w-6 fill-current" /> Pause
          </button>
        )}
        {run.status === "paused" && (
          <>
            <button onClick={run.resume} className="flex h-16 items-center justify-center gap-2 rounded-full bg-foreground text-xl font-bold text-background">
              <Play className="h-6 w-6 fill-current" /> Resume
            </button>
            <button
              onPointerDown={beginHold} onPointerUp={endHold} onPointerLeave={endHold} onPointerCancel={endHold}
              onContextMenu={(e) => e.preventDefault()}
              disabled={create.isPending}
              className="relative flex h-16 touch-none select-none items-center justify-center gap-2 overflow-hidden rounded-full bg-[#f6b29b] text-xl font-bold text-black"
            >
              <span className="absolute inset-y-0 left-0 bg-[#ef7d5a]" style={{ width: `${hold * 100}%` }} />
              <span className="relative flex items-center gap-2">
                <Square className="h-5 w-5 fill-current" /> {create.isPending ? "Saving…" : "Hold to Finish"}
              </span>
            </button>
            <button onClick={discard} className="text-sm text-muted-foreground underline-offset-2 hover:underline">Discard run</button>
          </>
        )}
      </div>
    </div>
  );
}
