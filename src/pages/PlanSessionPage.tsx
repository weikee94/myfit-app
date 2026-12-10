import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { format } from "date-fns";
import { ArrowLeft, Check, Gauge, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ChangeLine, DayExtras, MarkBadges } from "@/components/plan/RunnaDayDetail";
import { useAuth } from "@/hooks/useAuth";
import { useAllCompletedWorkouts, useCreateWorkout } from "@/hooks/useWorkouts";
import { RUNNA_MARATHON_PLAN } from "@/data/plans/runnaMarathon";
import { RUN_TYPES, buildPlanWeeks, durationRange, findSession, targetPace } from "@/lib/runnaPlan";
import { useLiveRun } from "@/store/liveRunStore";

// Runna's workout screen: type hero, target pace, the session notes, Start run / Mark as done.
export default function PlanSessionPage() {
  const { id = "" } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { data: workouts = [], isLoading } = useAllCompletedWorkouts();
  const weeks = useMemo(() => buildPlanWeeks(workouts), [workouts]);
  const s = findSession(weeks, id);
  const create = useCreateWorkout();
  const liveStatus = useLiveRun((st) => st.status);
  const [error, setError] = useState<string | null>(null);

  if (!s) {
    return (
      <div className="flex flex-col items-center gap-3 py-16 text-center">
        <p className="text-muted-foreground">{isLoading ? "Loading…" : "Workout not found."}</p>
        <Button variant="outline" onClick={() => navigate("/today")}>Back to Today</Button>
      </div>
    );
  }

  const meta = RUN_TYPES[s.type];
  const duration = durationRange(s);
  const pace = s.type !== "strength" ? targetPace(s.type) : null;
  const title = `${s.km && s.type !== "easy" ? `${s.km}km ` : ""}${s.title}`;
  const isRun = s.type !== "strength";
  const strengthFix = !isRun && RUNNA_MARATHON_PLAN.weeks.some((w) => w.week === s.week);

  const markDone = async () => {
    if (!user) return;
    setError(null);
    try {
      await create.mutateAsync({
        user_id: user.id,
        type: isRun ? "run" : "strength",
        name: title,
        date: format(s.date, "yyyy-MM-dd"),
        distance_km: isRun && s.km ? s.km : null,
        completed: true,
        completed_at: new Date().toISOString(),
        notes: "Marked as done from the plan",
      });
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't save.");
    }
  };

  return (
    <div className="flex flex-col gap-5 pb-40">
      <div>
        <Button variant="ghost" size="icon" onClick={() => navigate(-1)} aria-label="Back"><ArrowLeft className="h-5 w-5" /></Button>
      </div>

      <div className="overflow-hidden rounded-3xl p-6 text-white shadow-sm" style={{ background: meta.gradient }}>
        <p className="text-sm font-semibold uppercase tracking-wide opacity-90">Week {s.week} · {meta.label}</p>
        <p className="mt-1 text-3xl font-black leading-tight">{title}</p>
        <p className="mt-2 opacity-90">{format(s.date, "EEEE, MMM d")}{duration && ` · ${duration}`}</p>
        {s.done && (
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-white/25 px-3 py-1 text-sm font-semibold">
            <Check className="h-4 w-4" strokeWidth={3} /> Completed
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3">
        {s.km !== undefined && (
          <div className="rounded-2xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">Distance</p>
            <p className="text-2xl font-bold tabular-nums">{s.km} km</p>
          </div>
        )}
        {duration && (
          <div className="rounded-2xl border bg-card p-4">
            <p className="text-sm text-muted-foreground">Estimated time</p>
            <p className="text-xl font-bold tabular-nums leading-8">{duration}</p>
          </div>
        )}
      </div>

      {pace && (
        <div className="flex items-center gap-4 rounded-2xl border bg-card p-4">
          <Gauge className="h-8 w-8 shrink-0" style={{ color: meta.color }} />
          <div>
            <p className="text-sm text-muted-foreground">Target pace · {pace.label}</p>
            <p className="text-2xl font-bold tabular-nums">{pace.pace}</p>
          </div>
        </div>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">About this workout</h2>
        <p className="text-muted-foreground">{meta.about}</p>
        {isRun && <MarkBadges marks={s.day.marks} />}
        {isRun && <ChangeLine day={s.day} />}
        {isRun && <DayExtras day={s.day} />}
        {strengthFix && (
          <Link to={`/plan/${s.week}`} className="font-medium text-strength underline-offset-2 hover:underline">
            See this week's strength changes →
          </Link>
        )}
        <Link to={`/plan/week/${s.week}#${s.id}`} className="text-sm font-medium text-muted-foreground underline-offset-2 hover:underline">
          View week {s.week} →
        </Link>
      </section>

      <div className="fixed inset-x-0 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-20 mx-auto flex max-w-2xl flex-col gap-2 px-4 md:bottom-6">
        {error && <p className="text-center text-sm text-destructive">{error}</p>}
        {isRun && (
          <Button className="h-14 rounded-full text-lg" onClick={() => navigate(liveStatus === "idle" ? `/run?session=${s.id}` : "/run")}>
            <Play className="mr-2 h-5 w-5 fill-current" /> {liveStatus === "idle" ? "Start run" : "Return to run"}
          </Button>
        )}
        {!s.done && (
          <Button variant={isRun ? "outline" : "default"} className={isRun ? "h-12 rounded-full bg-background text-base" : "h-14 rounded-full text-lg"} disabled={create.isPending} onClick={markDone}>
            <Check className="mr-2 h-5 w-5" /> {create.isPending ? "Saving…" : "Mark as done"}
          </Button>
        )}
      </div>
    </div>
  );
}
