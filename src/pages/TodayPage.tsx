import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { addDays, format, isSameDay, parseISO } from "date-fns";
import { CalendarDays, ChevronDown, LayoutDashboard, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import ActivityCard from "@/components/activity/ActivityCard";
import PlanWorkoutCard from "@/components/runna-plan/WorkoutCard";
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
  const navigate = useNavigate();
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

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <label className="relative flex items-center gap-1">
          <span className="sr-only">Week</span>
          <select
            value={week}
            onChange={(e) => pickWeek(Number(e.target.value))}
            className="appearance-none bg-transparent pr-7 text-2xl font-bold focus:outline-none"
          >
            {weeks.map((w) => <option key={w.week} value={w.week}>Week {w.week}/{TOTAL_WEEKS}</option>)}
          </select>
          <ChevronDown className="pointer-events-none absolute right-0 h-5 w-5" />
        </label>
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
              <span className="text-xs font-medium text-muted-foreground">{format(d, "EEE").toUpperCase()}</span>
              <span className={cn(
                "flex h-10 w-10 items-center justify-center rounded-full text-lg font-semibold tabular-nums",
                selected ? "bg-foreground text-background" : today ? "ring-2 ring-foreground" : "",
              )}>
                {format(d, "d")}
              </span>
              <span className="flex h-2 gap-0.5">
                {on.map((s) => (
                  <span
                    key={s.id}
                    className={cn("h-2 w-2 rounded-full", s.done && "ring-1 ring-foreground ring-offset-1 ring-offset-background")}
                    style={{ background: RUN_TYPES[s.type].color }}
                  />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      {liveStatus !== "idle" && (
        <Link to="/run" className="flex items-center justify-between rounded-2xl bg-lime-400 px-5 py-4 font-semibold text-black">
          Run in progress — tap to return <Play className="h-5 w-5" />
        </Link>
      )}

      <section className="flex flex-col gap-3">
        <h2 className="text-lg font-bold">{isSameDay(day, now) ? "Today" : format(day, "EEEE, MMM d")}</h2>
        {sessions.length === 0 && (
          <div className="rounded-3xl border border-dashed p-6 text-center text-muted-foreground">
            {weeks[week - 1]?.hasSchedule === false && weeks[week - 1].sessions.length === 0
              ? "No day-by-day schedule for this week."
              : "Rest day. Nothing planned."}
          </div>
        )}
        {sessions.map((s) => <PlanWorkoutCard key={s.id} s={s} />)}
      </section>

      {logged.length > 0 && (
        <section className="flex flex-col gap-3">
          <h2 className="text-lg font-bold">Completed</h2>
          {logged.map((w) => <ActivityCard key={w.id} workout={w} />)}
        </section>
      )}

      <Button variant="outline" className="h-14 rounded-full text-lg" onClick={() => navigate("/run")}>
        <Play className="mr-2 h-5 w-5" /> Start a free run
      </Button>
    </div>
  );
}
