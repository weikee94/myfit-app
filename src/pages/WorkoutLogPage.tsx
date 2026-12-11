import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { format, parseISO } from "date-fns";
import { ChevronDown, Play, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { chipVariants } from "@/components/ui/variants";
import { EmptyState, LoadingState } from "@/components/ui/state";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import ActivityCard from "@/components/activity/ActivityCard";
import { Page, PageHeader } from "@/components/layout/Page";
import { Section, SectionStack } from "@/components/layout/Section";
import ActivityTrend from "@/components/progress/ActivityTrend";
import PersonalRecords from "@/components/progress/PersonalRecords";
import AllTimeStats from "@/components/progress/AllTimeStats";
import { useAllCompletedWorkouts, useWorkouts } from "@/hooks/useWorkouts";
import { cn, sportLabel } from "@/lib/utils";
import { personalRecords, totals } from "@/lib/progressStats";
import type { Workout, WorkoutType } from "@/types/workout";

const PAGE_SIZE = 40;
const TYPES: WorkoutType[] = ["run", "strength", "bike", "swim", "other"];
const MONTHS = Array.from({ length: 12 }, (_, i) => format(new Date(2000, i, 1), "MMMM"));

// A chip that opens a native select (so phones get their own picker).
function FilterChip({ label, value, options, onChange }: {
  label: string; value: string; options: { value: string; label: string }[]; onChange: (v: string) => void;
}) {
  const active = value !== "";
  return (
    <label className={cn(chipVariants({ active }), "relative")}>
      <span className="pointer-events-none">{active ? options.find((o) => o.value === value)?.label : label}</span>
      <ChevronDown className="pointer-events-none h-4 w-4" />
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

  // Thousands of imported activities: show them a page at a time. Any filter change starts over.
  const filterKey = `${type}|${year}|${month}`;
  const [limits, setLimits] = useState<{ key: string; n: number }>({ key: filterKey, n: PAGE_SIZE });
  const limit = limits.key === filterKey ? limits.n : PAGE_SIZE;
  const visible = useMemo(() => shown.slice(0, limit), [shown, limit]);

  const groups = useMemo(() => {
    const out: { key: string; label: string; items: Workout[] }[] = [];
    for (const w of visible) {
      const key = w.date.slice(0, 7);
      if (out[out.length - 1]?.key !== key) out.push({ key, label: format(parseISO(w.date), "MMMM yyyy"), items: [] });
      out[out.length - 1].items.push(w);
    }
    return out;
  }, [visible]);

  const set = (key: string, value: string) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value); else next.delete(key);
    setParams(next, { replace: true });
  };

  const runs = useMemo(() => completed.filter((w) => w.type === "run"), [completed]);

  return (
    <Page>
      <PageHeader
        title="Activities"
        actions={
          <>
            <Button variant="ghost" size="icon" onClick={() => navigate("/run")} aria-label="Start a run"><Play className="h-5 w-5" /></Button>
            <Button variant="ghost" size="icon" onClick={() => navigate("/workouts/new")} aria-label="Log a workout"><Plus className="h-6 w-6" /></Button>
          </>
        }
      />

      <Tabs value={tab} onValueChange={(t) => set("tab", t === "workouts" ? "" : t)}>
        <TabsList variant="underline">
          <TabsTrigger value="workouts">Workouts</TabsTrigger>
          <TabsTrigger value="performance">Performance</TabsTrigger>
        </TabsList>
      </Tabs>

      {tab === "performance" ? (
        <SectionStack>
          <ActivityTrend workouts={completed} />
          <PersonalRecords records={personalRecords(runs)} />
          <AllTimeStats totals={totals(completed)} />
          <Link to="/progress" className="text-center font-medium underline-offset-2 hover:underline">See all progress →</Link>
        </SectionStack>
      ) : (
        <>
          <div className="-mx-gutter flex gap-2 overflow-x-auto px-gutter pb-1">
            <FilterChip label="Workout Type" value={type} onChange={(v) => set("type", v)} options={TYPES.map((t) => ({ value: t, label: sportLabel(t) }))} />
            <FilterChip label="Year" value={year} onChange={(v) => set("year", v)} options={years.map((y) => ({ value: y, label: y }))} />
            <FilterChip label="Month" value={month} onChange={(v) => set("month", v)} options={MONTHS.map((m, i) => ({ value: String(i + 1).padStart(2, "0"), label: m }))} />
          </div>

          {isLoading && <LoadingState />}

          {!isLoading && all.length === 0 && (
            <EmptyState action={<Button onClick={() => navigate("/run")}>Start your first run</Button>}>
              No activities yet.
            </EmptyState>
          )}
          {!isLoading && all.length > 0 && shown.length === 0 && (
            <EmptyState>No activities match these filters.</EmptyState>
          )}

          {groups.map((g) => (
            <Section key={g.key} title={g.label}>
              {g.items.map((w) => <ActivityCard key={w.id} workout={w} />)}
            </Section>
          ))}
          {shown.length > limit && (
            <Button variant="outline" onClick={() => setLimits({ key: filterKey, n: limit + PAGE_SIZE })}>
              Show more ({shown.length - limit} left)
            </Button>
          )}
        </>
      )}
    </Page>
  );
}
