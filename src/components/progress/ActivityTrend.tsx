import { useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Chip } from "@/components/ui/chip";
import { Select } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CHART } from "@/lib/chartTheme";
import { SPORT_STYLE, formatDate } from "@/lib/utils";
import {
  allTimeStart, filterBySport, formatHoursMinutes, formatKm, inPeriod, niceMax, periodOptions, totals,
  trendBuckets, workoutDate, type RangeKind, type SportFilter,
} from "@/lib/progressStats";
import type { Workout } from "@/types/workout";

const RANGES: { value: RangeKind; label: string }[] = [
  { value: "week",  label: "W"   },
  { value: "month", label: "M"   },
  { value: "year",  label: "Y"   },
  { value: "all",   label: "All" },
];

const SPORTS: { value: SportFilter; label: string }[] = [
  { value: "run",      label: "Run"      },
  { value: "bike",     label: "Bike"     },
  { value: "swim",     label: "Swim"     },
  { value: "strength", label: "Strength" },
  { value: "all",      label: "All"      },
];

interface Props { workouts: Workout[] }

export default function ActivityTrend({ workouts }: Props) {
  const [sport, setSport]   = useState<SportFilter>("run");
  const [range, setRange]   = useState<RangeKind>("week");
  const [offset, setOffset] = useState(0);

  const sportWorkouts = useMemo(() => filterBySport(workouts, sport), [workouts, sport]);
  const first = useMemo(() => {
    const dates = sportWorkouts.map(workoutDate);
    return dates.length ? new Date(Math.min(...dates.map(Number))) : null;
  }, [sportWorkouts]);

  const options = range === "all" ? [] : periodOptions(range, first);
  const period  = range === "all"
    ? { start: allTimeStart(first), end: new Date(), label: `${first ? formatDate(first) : "Today"} – Today` }
    : options[Math.min(offset, options.length - 1)];

  const selected = inPeriod(sportWorkouts, period.start, period.end);
  const sum      = totals(selected);

  // Distance sports chart km; strength (no distance) charts minutes.
  const useDistance = sport !== "strength" && sportWorkouts.some((w) => (w.distance_km ?? 0) > 0);
  const points  = trendBuckets(selected, range, period.start, period.end, (w) => (useDistance ? w.distance_km ?? 0 : w.duration_minutes ?? 0));
  const maxY    = niceMax(Math.max(...points.map((p) => p.value), 0));
  const fmtY    = (v: number) => (useDistance ? (v === 0 ? "0m" : formatKm(v)) : formatHoursMinutes(v));
  const color   = SPORT_STYLE[sport === "all" ? "run" : sport].cssVar;
  const showDots = points.length <= 31;

  const changeRange = (r: RangeKind) => { setRange(r); setOffset(0); };

  return (
    <section className="flex flex-col gap-4">
      <div className="-mx-gutter flex gap-2 overflow-x-auto px-gutter pb-1">
        {SPORTS.map(({ value, label }) => (
          <Chip key={value} active={sport === value} onClick={() => { setSport(value); setOffset(0); }}>
            {label}
          </Chip>
        ))}
      </div>

      {range === "all" ? (
        <p className="text-subheading">{period.label}</p>
      ) : (
        <Select
          aria-label="Period"
          className="w-auto self-start"
          value={Math.min(offset, options.length - 1)}
          onChange={(e) => setOffset(Number(e.target.value))}
        >
          {options.map((p, i) => <option key={p.label} value={i}>{p.label}</option>)}
        </Select>
      )}

      <div className="flex gap-8">
        {useDistance && <Stat value={formatKm(sum.distanceKm)} label="Distance" />}
        <Stat value={formatHoursMinutes(sum.minutes)} label="Time" />
        <Stat value={String(sum.count)} label={sum.count === 1 ? "Activity" : "Activities"} />
      </div>

      <div className="h-56">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart data={points} margin={{ top: 8, right: 0, bottom: 0, left: 8 }}>
            <defs>
              <linearGradient id="progress-trend-fill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0"   stopColor={color} stopOpacity={0.25} />
                <stop offset="1"   stopColor={color} stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid {...CHART.grid} vertical={false} stroke={CHART.axis.stroke} strokeOpacity={0.35} />
            <XAxis
              dataKey="label"
              tickLine={false}
              axisLine={false}
              tick={{ ...CHART.axis.tick, fontSize: 13 }}
              interval={range === "month" ? 6 : "preserveStartEnd"}
              minTickGap={range === "all" ? 24 : 4}
              tickMargin={10}
            />
            <YAxis
              orientation="right"
              domain={[0, maxY]}
              ticks={[0, maxY / 2, maxY]}
              tickFormatter={fmtY}
              tickLine={false}
              axisLine={false}
              tick={{ ...CHART.axis.tick, fontSize: 13 }}
              width={58}
            />
            <Tooltip
              cursor={{ stroke: CHART.axis.stroke, strokeOpacity: 0.3 }}
              formatter={(v) => [fmtY(Number(v)), useDistance ? "Distance" : "Time"]}
              labelFormatter={(_, payload) => payload?.[0]?.payload?.tooltip ?? ""}
              {...CHART.tooltip}
            />
            <Area
              type="linear"
              dataKey="value"
              stroke={color}
              strokeWidth={2.5}
              fill="url(#progress-trend-fill)"
              dot={showDots ? { r: 4, strokeWidth: 2, stroke: color, fill: "hsl(var(--background))" } : false}
              activeDot={{ r: 5, strokeWidth: 2, stroke: color, fill: "hsl(var(--background))" }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      <Tabs value={range} onValueChange={(v) => changeRange(v as RangeKind)}>
        <TabsList className="grid w-full grid-cols-4">
          {RANGES.map(({ value, label }) => <TabsTrigger key={value} value={value}>{label}</TabsTrigger>)}
        </TabsList>
      </Tabs>
    </section>
  );
}

function Stat({ value, label }: { value: string; label: string }) {
  return (
    <div>
      <p className="text-metric-lg tabular-nums">{value}</p>
      <p className="text-sm text-muted-foreground">{label}</p>
    </div>
  );
}
