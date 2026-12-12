import { Link } from "react-router-dom";
import { format, isToday, isYesterday, parseISO } from "date-fns";
import { Activity, Bike, Dumbbell, Footprints, Waves } from "lucide-react";
import { cardVariants } from "@/components/ui/variants";
import { SOURCE_LABEL, SPORT_STYLE, cn, sportLabel } from "@/lib/utils";
import { avgPace, formatClock, formatPaceShort, workoutMinutes } from "@/lib/progressStats";
import type { Workout, WorkoutType } from "@/types/workout";

const SPORT_ICON: Record<WorkoutType, typeof Bike> = { strength: Dumbbell, run: Footprints, bike: Bike, swim: Waves, other: Activity };

function when(w: Workout) {
  const d   = parseISO(w.date);
  const day = isToday(d) ? "Today" : isYesterday(d) ? "Yesterday" : format(d, "EEE, MMM d");
  const at  = w.started_at ?? w.completed_at;
  return at ? `${day} · ${format(new Date(at), "h:mm a")}` : day;
}

// Activity as a compact row (Spotify track-row pattern): sport-coloured cover square with the sport icon,
// name over "when · source", and the numbers on one grey line.
export default function ActivityCard({ workout }: { workout: Workout }) {
  const Icon = SPORT_ICON[workout.type];
  const pace = workout.type === "run" ? avgPace(workout) : null;
  const minutes = workoutMinutes(workout);
  const source = SOURCE_LABEL[workout.source ?? "manual"];
  const numbers = [
    workout.distance_km ? `${workout.distance_km.toFixed(2)} km` : null,
    minutes ? formatClock(minutes) : null,
    pace ? formatPaceShort(pace) : null,
  ].filter(Boolean);

  return (
    <Link to={`/workouts/${workout.id}`} className={cn(cardVariants({ interactive: true }), "press flex items-center gap-3 p-card-sm")}>
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-hero-foreground", SPORT_STYLE[workout.type].bar)}>
        <Icon className="h-5 w-5" strokeWidth={2.25} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-subheading">{workout.name ?? sportLabel(workout.type)}</p>
        <p className="truncate text-sm text-muted-foreground">
          {when(workout)}{source && ` · ${source}`}{!workout.completed && " · In progress"}
        </p>
        {numbers.length > 0 && <p className="truncate text-sm tabular-nums">{numbers.join(" · ")}</p>}
      </div>
    </Link>
  );
}
