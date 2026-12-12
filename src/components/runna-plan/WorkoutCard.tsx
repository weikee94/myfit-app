import { Link } from "react-router-dom";
import { format } from "date-fns";
import { Check, ChevronRight, Dumbbell, Footprints } from "lucide-react";
import { cardVariants } from "@/components/ui/variants";
import { RUN_TYPES, type PlanSession } from "@/lib/runnaPlan";
import { cn } from "@/lib/utils";

// Fixed row height: <TodaySkeleton> uses the same one.
export const ROW_HEIGHT = "h-16";

// A session as a compact row (Spotify track-row pattern): the session's gradient as the "cover" square,
// title over a grey line, and the status at the right.
export default function PlanWorkoutCard({ s }: { s: PlanSession }) {
  const meta = RUN_TYPES[s.type];
  const Icon = s.type === "strength" ? Dumbbell : Footprints;
  return (
    <Link to={`/plan/session/${s.id}`} className={cn(cardVariants({ interactive: true }), "press flex items-center gap-3 px-card-sm", ROW_HEIGHT)}>
      <span className={cn("flex h-11 w-11 shrink-0 items-center justify-center rounded-md text-hero-foreground", meta.gradient)}>
        <Icon className="h-5 w-5" />
      </span>
      <div className="min-w-0 flex-1">
        <p className="truncate text-subheading">{s.km && s.type !== "easy" ? `${s.km}km ` : ""}{s.title}</p>
        <p className="truncate text-sm text-muted-foreground">
          {meta.label}{s.km !== undefined && ` · ${s.km}km`} · {format(s.date, "EEE, MMM d")}
        </p>
      </div>
      {s.done ? (
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md bg-foreground text-background" aria-label="Done">
          <Check className="h-4 w-4" strokeWidth={3} />
        </span>
      ) : (
        <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" />
      )}
    </Link>
  );
}
