import { Fragment, useMemo } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { ChevronDown, Play, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import ActivityCard from "@/components/activity/ActivityCard";
import ActivityTrend from "@/components/progress/ActivityTrend";
import PersonalRecords from "@/components/progress/PersonalRecords";
import AllTimeStats from "@/components/progress/AllTimeStats";
import { useAllCompletedWorkouts, useWorkouts } from "@/hooks/useWorkouts";
import { cn, sportLabel } from "@/lib/utils";
import { personalRecords, totals } from "@/lib/progressStats";
import type { Workout, WorkoutType } from "@/types/workout";

const TYPES: WorkoutType[] = ["run", "strength", "bike", "swim"];
const MONTHS = Array.from({ length: 12 }, (_, i) => format(new Date(2000, i, 1), "MMMM"));

function FilterPill({ label, value, options, onChange }: {
  label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void;
}) {
  const active = value !== "";
  return (
    <label className={cn(
      "relative flex shrink-0 items-center rounded-full border px-4 py-2 text-sm font-medium",
      active ? "border-foreground bg-foreground text-background" : "bg-card",
    )}>
      <span className="pointer-events-none pr-5">{active ? options.find((o) => o.value === value)?.label : label}</span>
      <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4" />
      <select aria-label={label} value={value} onChange={(e) => onChange(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0">
        <option value="">All</option>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
    </label>
  );
}

export default function WorkoutLogPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const tab   = params.get("tab") === "performance" ? "performance" : "workouts";
  const type  = params.get("type") ?? "";
  const year  = params.get("year") ?? "";
  const month = params.get("month") ?? "";

  const { data: completed = [], isLoading } = useAllCompletedWorkouts();
  const { data: recent = [] } = useWorkouts();

  // Every completed workout, plus anything still in progress from the recent list.
  const all = useMemo(() => {
    const open = recent.filter((w) => !w.completed);
    return [...open, ...completed].sort((a, b) =>
      b.date.localeCompare(a.date) || (b.started_at ?? b.completed_at ?? "").localeCompare(a.started_at ?? a.completed_at ?? ""));
  }, [completed, recent]);

  const years = useMemo(() => [...new Set(all.map((w) => w.date.slice(0, 4)))].sort().reverse(), [all]);
  const shown = all.filter((w) =>
    (!type || w.type === type) && (!year || w.date.startsWith(year)) && (!month || w.date.slice(5, 7) === month));

  const groups = useMemo(() => {
    const out: { key: string; label: string; items: Workout[] }[] = [];
    for (const w of shown) {
      const key = w.date.slice(0, 7);
      if (out[out.length - 1]?.key !== key) out.push({ key, label: format(parseISO(w.date), "MMMM yyyy"), items: [] });
      out[out.length - 1].items.push(w);
    }
    return out;
  }, [shown]);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  const runs = useMemo(() => completed.filter((w) => w.type === "run"), [completed]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between">
        <h2 className="text-3xl font-bold">Activities</h2>
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="icon" onClick={() => navigate("/run")} aria-label="Start a run"><Play className="h-5 w-5" /></Button>
          <Button variant="ghost" size="icon" onClick={() => navigate("/workouts/new")} aria-label="Log a workout"><Plus className="h-6 w-6" /></Button>
        </div>
      </div>

      <div className="grid grid-cols-2 border-b">
        {(["workouts", "performance"] as const).map((t) => (
          <button
            key={t}
            onClick={() => set("tab", t === "workouts" ? "" : t)}
            className={cn("-mb-px border-b-2 py-3 text-base font-semibold capitalize",
              tab === t ? "border-foreground" : "border-transparent text-muted-foreground")}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "performance" ? (
        <div className="flex flex-col">
          <ActivityTrend workouts={completed} />
          <div className="-mx-4 my-8 h-2 bg-muted" aria-hidden />
          <PersonalRecords records={personalRecords(runs)} />
          <div className="-mx-4 my-8 h-2 bg-muted" aria-hidden />
          <AllTimeStats totals={totals(completed)} />
          <Link to="/progress" className="mt-8 text-center font-medium underline-offset-2 hover:underline">See all progress →</Link>
        </div>
      ) : (
        <>
          <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1">
            <FilterPill label="Workout Type" value={type} onChange={(v) => set("type", v)} options={TYPES.map((t) => ({ value: t, label: sportLabel(t) }))} />
            <FilterPill label="Year" value={year} onChange={(v) => set("year", v)} options={years.map((y) => ({ value: y, label: y }))} />
            <FilterPill label="Month" value={month} onChange={(v) => set("month", v)} options={MONTHS.map((m, i) => ({ value: String(i + 1).padStart(2, "0"), label: m }))} />
          </div>

          {isLoading && (
            <div className="flex justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary border-t-transparent" />
            </div>
          )}

          {!isLoading && all.length === 0 && (
            <div className="flex flex-col items-center gap-3 py-16 text-center">
              <p className="text-muted-foreground">No activities yet.</p>
              <Button onClick={() => navigate("/run")}>Start your first run</Button>
            </div>
          )}
          {!isLoading && all.length > 0 && shown.length === 0 && (
            <p className="py-12 text-center text-muted-foreground">No activities match these filters.</p>
          )}

          {groups.map((g) => (
            <Fragment key={g.key}>
              <h3 className="pt-2 text-lg font-bold">{g.label}</h3>
              {g.items.map((w) => <ActivityCard key={w.id} workout={w} />)}
            </Fragment>
          ))}
        </>
      )}
    </div>
  );
}
