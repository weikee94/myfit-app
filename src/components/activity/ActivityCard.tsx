import { Link } from "react-router-dom";
import { format, isToday, isYesterday, parseISO } from "date-fns";
import { Bike, Dumbbell, Footprints, Waves } from "lucide-react";
import { sportColor, sportLabel } from "@/lib/utils";
import { avgPace, formatClock, formatPaceShort } from "@/lib/progressStats";
import type { Workout, WorkoutType } from "@/types/workout";

const SPORT_ICON: Record<WorkoutType, typeof Bike> = { strength: Dumbbell, run: Footprints, bike: Bike, swim: Waves };

function activityWhen(w: Workout) {
  const d   = parseISO(w.date);
  const day = isToday(d) ? "Today" : isYesterday(d) ? "Yesterday" : format(d, "EEE, MMM d");
  const at  = w.started_at ?? w.completed_at;
  return at ? `${day} · ${format(new Date(at), "h:mm a")}` : day;
}

// Runna activity card: sport-coloured bar, icon, name, when, and Distance / Time / Avg pace.
export default function ActivityCard({ workout }: { workout: Workout }) {
  const Icon = SPORT_ICON[workout.type];
  const pace = workout.type === "run" ? avgPace(workout) : null;

  return (
    <Link
      to={`/workouts/${workout.id}`}
      className="flex overflow-hidden rounded-2xl border-2 border-border transition-colors hover:bg-accent/40"
    >
      <div className="w-2.5 shrink-0" style={{ background: sportColor(workout.type) }} />
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-5">
        <div className="flex items-center gap-4">
          <Icon className="h-8 w-8 shrink-0" strokeWidth={2.25} />
          <div className="min-w-0">
            <p className="truncate text-xl font-bold">{workout.name ?? sportLabel(workout.type)}</p>
            <p className="text-muted-foreground">
              {activityWhen(workout)}{!workout.completed && " · In progress"}
            </p>
          </div>
        </div>
        {(workout.distance_km || workout.duration_minutes || pace) ? (
          <div className="grid grid-cols-3 gap-3">
            {workout.distance_km ? <Metric label="Distance" value={`${workout.distance_km.toFixed(2)} km`} /> : null}
            {workout.duration_minutes ? <Metric label="Time" value={formatClock(workout.duration_minutes)} /> : null}
            {pace ? <Metric label="Avg pace" value={formatPaceShort(pace)} /> : null}
          </div>
        ) : null}
      </div>
    </Link>
  );
}

function Metric({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className="text-xl font-medium tabular-nums">{value}</p>
    </div>
  );
}
