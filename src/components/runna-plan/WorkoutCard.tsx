import { Link } from "react-router-dom";
import { format } from "date-fns";
import { Check, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { RUN_TYPES, durationRange, type PlanSession } from "@/lib/runnaPlan";

// The Today-screen workout card: gradient bar, "Saturday, Jan 3 · 15m - 25m", title, "Long Run · 5km".
export default function PlanWorkoutCard({ s }: { s: PlanSession }) {
  const meta = RUN_TYPES[s.type];
  const duration = durationRange(s);
  return (
    <Link to={`/plan/session/${s.id}`} className="flex overflow-hidden rounded-3xl border bg-card shadow-sm transition-colors hover:bg-accent/40">
      <span className="w-2.5 shrink-0" style={{ background: meta.gradient }} />
      <div className="flex min-w-0 flex-1 items-center gap-3 p-5">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <p className="text-sm text-muted-foreground">{format(s.date, "EEEE, MMM d")}{duration && ` · ${duration}`}</p>
          <p className="text-2xl font-bold leading-tight">{s.km && s.type !== "easy" ? `${s.km}km ` : ""}{s.title}</p>
          <p className="font-medium">{meta.label}{s.km !== undefined && ` · ${s.km}km`}</p>
        </div>
        {s.done ? (
          <span className={cn("flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-foreground text-background")} aria-label="Done">
            <Check className="h-5 w-5" strokeWidth={3} />
          </span>
        ) : (
          <ChevronRight className="h-6 w-6 shrink-0 text-muted-foreground" />
        )}
      </div>
    </Link>
  );
}
