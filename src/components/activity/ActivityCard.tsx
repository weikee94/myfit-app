import { Link } from "react-router-dom";
import { format, isToday, isYesterday, parseISO } from "date-fns";
import { Activity, Bike, Dumbbell, Footprints, Waves } from "lucide-react";
import { AccentBar } from "@/components/ui/card";
import { cardVariants } from "@/components/ui/variants";
import { Stat } from "@/components/ui/stat";
import { SOURCE_LABEL, SPORT_STYLE, sportLabel } from "@/lib/utils";
import { avgPace, formatClock, formatPaceShort, workoutMinutes } from "@/lib/progressStats";
import type { Workout, WorkoutType } from "@/types/workout";

const SPORT_ICON: Record<WorkoutType, typeof Bike> = { strength: Dumbbell, run: Footprints, bike: Bike, swim: Waves, other: Activity };

function when(w: Workout) {
  const d   = parseISO(w.date);
  const day = isToday(d) ? "Today" : isYesterday(d) ? "Yesterday" : format(d, "EEE, MMM d");
  const at  = w.started_at ?? w.completed_at;
  return at ? `${day} · ${format(new Date(at), "h:mm a")}` : day;
}

// Runna activity card: sport-coloured bar, icon, name, when, and Distance / Time / Avg pace.
export default function ActivityCard({ workout }: { workout: Workout }) {
  const Icon = SPORT_ICON[workout.type];
  const pace = workout.type === "run" ? avgPace(workout) : null;
  const minutes = workoutMinutes(workout);
  const source = SOURCE_LABEL[workout.source ?? "manual"];
  const hasMetrics = Boolean(workout.distance_km || minutes || pace);

  return (
    <Link to={`/workouts/${workout.id}`} className={cardVariants({ interactive: true, accent: true })}>
      <AccentBar className={SPORT_STYLE[workout.type].bar} />
      <div className="flex min-w-0 flex-1 flex-col gap-4 p-card">
        <div className="flex items-center gap-4">
          <Icon className="h-8 w-8 shrink-0" strokeWidth={2.25} />
          <div className="min-w-0">
            <p className="truncate text-heading">{workout.name ?? sportLabel(workout.type)}</p>
            <p className="text-muted-foreground">
              {when(workout)}{source && ` · ${source}`}{!workout.completed && " · In progress"}
            </p>
          </div>
        </div>
        {hasMetrics && (
          <div className="grid grid-cols-3 gap-stack">
            {workout.distance_km ? <Stat label="Distance">{workout.distance_km.toFixed(2)} km</Stat> : null}
            {minutes ? <Stat label="Time">{formatClock(minutes)}</Stat> : null}
            {pace ? <Stat label="Avg pace">{formatPaceShort(pace)}</Stat> : null}
          </div>
        )}
      </div>
    </Link>
  );
}
