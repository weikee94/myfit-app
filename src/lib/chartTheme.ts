// Shared recharts props. Every colour is a design token (CSS variable), so charts follow light / dark
// and the palette in src/index.css. Spread them: <XAxis {...CHART.axis} dataKey="week" />.
export const CHART = {
  grid: {
    stroke: "hsl(var(--border))",
    strokeDasharray: "3 3",
  },
  axis: {
    stroke: "hsl(var(--muted-foreground))",
    tick: { fontSize: 10, fill: "hsl(var(--muted-foreground))" },
  },
  tooltip: {
    contentStyle: {
      background: "hsl(var(--card))",
      border: "1px solid hsl(var(--border))",
      borderRadius: "var(--radius)",
      fontSize: 12,
    },
  },
  legend: { wrapperStyle: { fontSize: 12 } },
  /** Marker fill that sits on top of a line (dots, active dots). */
  surface: "hsl(var(--background))",
} as const;
