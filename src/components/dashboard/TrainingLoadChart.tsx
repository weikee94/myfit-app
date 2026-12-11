import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { CHART } from "@/lib/chartTheme";
import { workoutMinutes } from "@/lib/progressStats";
import { SPORT_STYLE } from "@/lib/utils";
import type { Workout } from "@/types/workout";
import { format, subWeeks, startOfWeek } from "date-fns";

interface Props { workouts: Workout[] }

function buildWeeklyData(workouts: Workout[]) {
  const weeks: Record<string, { week: string; swim: number; bike: number; run: number; strength: number }> = {};
  for (let i = 7; i >= 0; i--) {
    const d = startOfWeek(subWeeks(new Date(), i));
    const key = format(d, "MMM d");
    weeks[key] = { week: key, swim: 0, bike: 0, run: 0, strength: 0 };
  }
  for (const w of workouts) {
    const key = format(startOfWeek(new Date(w.date)), "MMM d");
    if (weeks[key]) {
      if (w.type === "strength") weeks[key].strength += 1;
      else if (w.type !== "other") weeks[key][w.type] += workoutMinutes(w);
    }
  }
  return Object.values(weeks);
}

export default function TrainingLoadChart({ workouts }: Props) {
  const data = buildWeeklyData(workouts);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Training Load (8 weeks)</CardTitle>
      </CardHeader>
      <CardContent>
        <ResponsiveContainer width="100%" height={180}>
          <BarChart data={data} margin={{ top: 0, right: 0, bottom: 0, left: -28 }}>
            <CartesianGrid {...CHART.grid} />
            <XAxis {...CHART.axis} dataKey="week" />
            <YAxis {...CHART.axis} />
            <Tooltip {...CHART.tooltip} />
            <Bar dataKey="swim"     name="Swim (min)"   stackId="a" fill={SPORT_STYLE.swim.cssVar} />
            <Bar dataKey="bike"     name="Bike (min)"   stackId="a" fill={SPORT_STYLE.bike.cssVar} />
            <Bar dataKey="run"      name="Run (min)"    stackId="a" fill={SPORT_STYLE.run.cssVar} />
            <Bar dataKey="strength" name="Strength (x)" stackId="a" fill={SPORT_STYLE.strength.cssVar} radius={[4, 4, 0, 0]} />
          </BarChart>
        </ResponsiveContainer>
      </CardContent>
    </Card>
  );
}
