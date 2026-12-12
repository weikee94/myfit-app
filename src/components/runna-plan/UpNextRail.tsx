import { Link } from "react-router-dom";
import { format } from "date-fns";
import { RUN_TYPES, type PlanSession } from "@/lib/runnaPlan";
import { cn } from "@/lib/utils";

// "Up next": the coming sessions as a horizontal rail (Nike product-card pattern). Cards are two
// thirds wide, so the next one always peeks in from the right and says "keep scrolling".
export default function UpNextRail({ sessions }: { sessions: PlanSession[] }) {
  return (
    <div className="rail">
      {sessions.map((s) => {
        const meta = RUN_TYPES[s.type];
        return (
          <Link key={s.id} to={`/plan/session/${s.id}`} className="press flex w-2/3 shrink-0 snap-start flex-col gap-2">
            <div className={cn("flex aspect-photo items-end rounded-card p-card-sm text-hero-foreground", meta.gradient)}>
              {s.km !== undefined ? (
                <p className="flex items-baseline gap-1 uppercase leading-none">
                  <span className="text-display-sm tabular-nums">{s.km}</span>
                  <span className="text-sm font-semibold">km</span>
                </p>
              ) : (
                <p className="text-heading uppercase leading-none">{s.title}</p>
              )}
            </div>
            <div className="min-w-0">
              <p className="truncate font-semibold">{meta.label}</p>
              <p className="truncate text-sm text-muted-foreground">
                {format(s.date, "EEE, MMM d")}{s.km !== undefined && s.title !== meta.label && ` · ${s.title}`}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}
