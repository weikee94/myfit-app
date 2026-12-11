import { ComposedChart, Line, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer } from "recharts";
import { CHART } from "@/lib/chartTheme";
import { SPORT_STYLE } from "@/lib/utils";

interface DataPoint {
  date:         string;
  weight_kg:    number;
  total_volume: number;
}

interface Props {
  data:         DataPoint[];
  exerciseName: string;
}

export default function OverloadHistoryChart({ data, exerciseName }: Props) {
  if (data.length === 0) {
    return (
      <div className="flex h-40 items-center justify-center rounded-card border border-dashed">
        <p className="text-sm text-muted-foreground">No data yet. Log sets to see your progress.</p>
      </div>
    );
  }

  const color = SPORT_STYLE.strength.cssVar;
  return (
    <div>
      <p className="mb-3 text-sm font-medium">{exerciseName} — Progress</p>
      <ResponsiveContainer width="100%" height={220}>
        <ComposedChart data={data} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
          <CartesianGrid {...CHART.grid} />
          <XAxis {...CHART.axis} dataKey="date" />
          <YAxis {...CHART.axis} yAxisId="left" />
          <YAxis {...CHART.axis} yAxisId="right" orientation="right" />
          <Tooltip {...CHART.tooltip} />
          <Legend {...CHART.legend} />
          <Bar  yAxisId="right" dataKey="total_volume" name="Volume (kg)" fill={color} opacity={0.4} radius={[4, 4, 0, 0]} />
          <Line yAxisId="left"  dataKey="weight_kg"   name="Weight (kg)" stroke={color} strokeWidth={2} dot={{ r: 3 }} />
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}
