import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatClock } from "@/lib/progressStats";
import type { WorkoutLapRow, WorkoutType } from "@/types/workout";

// Pace per km for runs, speed for rides, pace per 100 m for swims.
function paceCell(lap: WorkoutLapRow, sport: WorkoutType): string {
  const meters  = lap.distance_m ?? 0;
  const seconds = lap.moving_seconds ?? lap.elapsed_seconds ?? 0;
  const speed   = lap.avg_speed_ms ?? (seconds ? meters / seconds : 0);
  if (!speed) return "—";
  if (sport === "bike") return `${(speed * 3.6).toFixed(1)} km/h`;
  const perUnit = sport === "swim" ? 100 / speed : 1000 / speed;
  const s = Math.round(perUnit);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

/** Laps (or per-km splits) of a synced activity. Heart-rate and power columns appear only when recorded. */
export default function LapsTable({ laps, sport }: { laps: WorkoutLapRow[]; sport: WorkoutType }) {
  // Prefer the device's own laps; fall back to the automatic splits.
  const kind  = laps.some((l) => l.kind === "lap") ? "lap" : "split";
  const rows  = laps.filter((l) => l.kind === kind);
  if (rows.length === 0) return null;

  const showHr    = rows.some((l) => l.avg_heart_rate);
  const showPower = rows.some((l) => l.avg_power_watts);
  const paceHead  = sport === "bike" ? "Speed" : sport === "swim" ? "/100m" : "Pace";

  return (
    <Card>
      <CardHeader><CardTitle>{kind === "lap" ? "Laps" : "Splits"}</CardTitle></CardHeader>
      <CardContent>
        <table className="w-full text-sm tabular-nums">
          <thead>
            <tr className="text-left text-xs font-medium text-muted-foreground">
              <th className="pb-1 font-medium">#</th>
              <th className="pb-1 font-medium">Dist</th>
              <th className="pb-1 font-medium">Time</th>
              <th className="pb-1 font-medium">{paceHead}</th>
              {showHr && <th className="pb-1 font-medium">HR</th>}
              {showPower && <th className="pb-1 font-medium">W</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((l) => (
              <tr key={l.id} className="border-t">
                <td className="py-1.5 text-muted-foreground">{l.lap_index}</td>
                <td className="py-1.5">{l.distance_m ? `${(l.distance_m / 1000).toFixed(2)} km` : "—"}</td>
                <td className="py-1.5">{l.moving_seconds ?? l.elapsed_seconds ? formatClock((l.moving_seconds ?? l.elapsed_seconds!) / 60) : "—"}</td>
                <td className="py-1.5">{paceCell(l, sport)}</td>
                {showHr && <td className="py-1.5">{l.avg_heart_rate ?? "—"}</td>}
                {showPower && <td className="py-1.5">{l.avg_power_watts ?? "—"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
