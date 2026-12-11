import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { format } from "date-fns";
import { Check, Gauge, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/state";
import { Stat } from "@/components/ui/stat";
import FloatingActions from "@/components/layout/FloatingActions";
import { Page, PageHeader } from "@/components/layout/Page";
import { Section } from "@/components/layout/Section";
import { ChangeLine, DayExtras, MarkBadges } from "@/components/plan/RunnaDayDetail";
import { useAuth } from "@/hooks/useAuth";
import { useAllCompletedWorkouts, useCreateWorkout } from "@/hooks/useWorkouts";
import { RUNNA_MARATHON_PLAN } from "@/data/plans/runnaMarathon";
import { cn } from "@/lib/utils";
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
      <Page>
        <PageHeader onBack={() => navigate(-1)} />
        <EmptyState action={<Button variant="outline" onClick={() => navigate("/today")}>Back to Today</Button>}>
          {isLoading ? "Loading…" : "Workout not found."}
        </EmptyState>
      </Page>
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
    <Page>
      <PageHeader onBack={() => navigate(-1)} />

      <div className={cn("rounded-hero p-card text-hero-foreground", meta.gradient)}>
        <p className="eyebrow text-hero-foreground/90">Week {s.week} · {meta.label}</p>
        <p className="mt-1 text-title">{title}</p>
        <p className="mt-2 text-hero-foreground/90">{format(s.date, "EEEE, MMM d")}{duration && ` · ${duration}`}</p>
        {s.done && (
          <span className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-hero-foreground/25 px-3 py-1 text-sm font-semibold">
            <Check className="h-4 w-4" strokeWidth={3} /> Completed
          </span>
        )}
      </div>

      <div className="grid grid-cols-2 gap-stack">
        {s.km !== undefined && (
          <Card><CardContent><Stat label="Distance">{s.km} km</Stat></CardContent></Card>
        )}
        {duration && (
          <Card><CardContent><Stat label="Estimated time" size="sm">{duration}</Stat></CardContent></Card>
        )}
      </div>

      {pace && (
        <Card>
          <CardContent className="flex items-center gap-4">
            <Gauge className={cn("h-8 w-8 shrink-0", meta.text)} />
            <Stat label={`Target pace · ${pace.label}`}>{pace.pace}</Stat>
          </CardContent>
        </Card>
      )}

      <Section title="About this workout">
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
      </Section>

      <FloatingActions>
        {error && <p className="text-center text-sm text-destructive">{error}</p>}
        {isRun && (
          <Button size="lg" className="shadow-float" onClick={() => navigate(liveStatus === "idle" ? `/run?session=${s.id}` : "/run")}>
            <Play className="h-5 w-5 fill-current" /> {liveStatus === "idle" ? "Start run" : "Return to run"}
          </Button>
        )}
        {!s.done && (
          <Button size="lg" variant={isRun ? "outline" : "default"} className="shadow-float" disabled={create.isPending} onClick={markDone}>
            <Check className="h-5 w-5" /> {create.isPending ? "Saving…" : "Mark as done"}
          </Button>
        )}
      </FloatingActions>
    </Page>
  );
}
