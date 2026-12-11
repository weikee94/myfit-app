import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { addDays, format, isSameDay, parseISO } from "date-fns";
import { CalendarDays, LayoutDashboard, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/state";
import ActivityCard from "@/components/activity/ActivityCard";
import { Page } from "@/components/layout/Page";
import { Section } from "@/components/layout/Section";
import PlanWorkoutCard from "@/components/runna-plan/WorkoutCard";
import WeekPicker from "@/components/runna-plan/WeekPicker";
import { useAllCompletedWorkouts, useWorkouts } from "@/hooks/useWorkouts";
import { runnaDayDate } from "@/data/plans/runnaMain";
import { cn } from "@/lib/utils";
import { RUN_TYPES, TOTAL_WEEKS, buildPlanWeeks, currentWeekNumber, sessionsOn } from "@/lib/runnaPlan";
import { useLiveRun } from "@/store/liveRunStore";

function defaultDay(week: number, now: Date, weeks: ReturnType<typeof buildPlanWeeks>): Date {
  const monday = runnaDayDate(week, "mon");
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  return days.find((d) => isSameDay(d, now))
    ?? weeks[week - 1]?.sessions.find((s) => !s.done)?.date
    ?? weeks[week - 1]?.sessions[0]?.date
    ?? monday;
}

export default function TodayPage() {
  const now = new Date();
  const { data: completed = [] } = useAllCompletedWorkouts();
  const { data: recent = [] } = useWorkouts();
  const weeks = useMemo(() => buildPlanWeeks(completed), [completed]);
  const liveStatus = useLiveRun((s) => s.status);

  const [week, setWeek] = useState(currentWeekNumber());
  const [day, setDay] = useState(() => defaultDay(week, now, weeks));

  const pickWeek = (n: number) => { setWeek(n); setDay(defaultDay(n, now, weeks)); };

  const monday = runnaDayDate(week, "mon");
  const days = Array.from({ length: 7 }, (_, i) => addDays(monday, i));
  const sessions = sessionsOn(weeks, day);
  const logged = recent.filter((w) => isSameDay(parseISO(w.date), day));
  const noSchedule = weeks[week - 1]?.hasSchedule === false && weeks[week - 1].sessions.length === 0;

  return (
    <Page>
      <div className="flex min-h-11 items-center justify-between">
        <WeekPicker value={week} total={TOTAL_WEEKS} onChange={pickWeek} showTotal />
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" asChild aria-label="Plan">
            <Link to={`/plan/week/${week}`}><CalendarDays className="h-5 w-5" /></Link>
          </Button>
          <Button variant="ghost" size="icon" asChild aria-label="Dashboard">
            <Link to="/dashboard"><LayoutDashboard className="h-5 w-5" /></Link>
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1">
        {days.map((d) => {
          const on = sessionsOn(weeks, d);
          const selected = isSameDay(d, day);
          const today = isSameDay(d, now);
          return (
            <button key={d.toISOString()} onClick={() => setDay(d)} className="flex flex-col items-center gap-1.5 py-1">
              <span className="text-xs font-medium uppercase text-muted-foreground">{format(d, "EEE")}</span>
              <span className={cn(
                "flex h-10 w-10 items-center justify-center rounded-full text-subheading tabular-nums",
                selected ? "bg-foreground text-background" : today && "ring-2 ring-foreground",
              )}>
                {format(d, "d")}
              </span>
              <span className="flex h-2 gap-0.5">
                {on.map((s) => (
                  <span
                    key={s.id}
                    className={cn("h-2 w-2 rounded-full", RUN_TYPES[s.type].solid, s.done && "ring-1 ring-foreground ring-offset-1 ring-offset-background")}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      {liveStatus !== "idle" && (
        <Link to="/run" className="flex items-center justify-between rounded-card bg-live px-card py-4 font-semibold text-live-foreground">
          Run in progress — tap to return <Play className="h-5 w-5" />
        </Link>
      )}

      <Section title={isSameDay(day, now) ? "Today" : format(day, "EEEE, MMM d")}>
        {sessions.length === 0 && (
          <EmptyState className="rounded-card border border-dashed">
            {noSchedule ? "No day-by-day schedule for this week." : "Rest day. Nothing planned."}
          </EmptyState>
        )}
        {sessions.map((s) => <PlanWorkoutCard key={s.id} s={s} />)}
      </Section>

      {logged.length > 0 && (
        <Section title="Completed">
          {logged.map((w) => <ActivityCard key={w.id} workout={w} />)}
        </Section>
      )}

      <Button variant="outline" size="lg" asChild>
        <Link to="/run"><Play className="h-5 w-5" /> Start a free run</Link>
      </Button>
    </Page>
  );
}
