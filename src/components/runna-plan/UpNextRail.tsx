import { Link } from "react-router-dom";
import { format } from "date-fns";
import { Skeleton } from "@/components/ui/skeleton";
import { RUN_TYPES, type PlanSession } from "@/lib/runnaPlan";
import { cn } from "@/lib/utils";

// Card width: two and a bit fit on a phone, so the next one always peeks in from the right.
const TILE = "w-2/5 shrink-0 snap-start";
// The caption is two text lines (20 + 18px) in a fixed box so a skeleton tile can match it.
const CAPTION = "h-10 min-w-0";

// "Up next": the coming sessions as a shelf of square tiles (Spotify album-shelf pattern).
export default function UpNextRail({ sessions }: { sessions: PlanSession[] }) {
  return (
    <div className="rail">
      {sessions.map((s) => {
        const meta = RUN_TYPES[s.type];
        return (
          <Link key={s.id} to={`/plan/session/${s.id}`} className={cn("press flex flex-col gap-2", TILE)}>
            <div className={cn("flex aspect-square items-end rounded-card p-card-sm text-hero-foreground", meta.gradient)}>
              {s.km !== undefined ? (
                <p className="flex items-baseline gap-0.5 uppercase">
                  <span className="text-metric-lg leading-none tabular-nums">{s.km}</span>
                  <span className="text-xs font-semibold">km</span>
                </p>
              ) : (
                <p className="line-clamp-3 text-button uppercase leading-tight">{s.title}</p>
              )}
            </div>
            <div className={CAPTION}>
              <p className="truncate text-button">{meta.label}</p>
              <p className="truncate text-sm text-muted-foreground">
                {format(s.date, "EEE, MMM d")}
              </p>
            </div>
          </Link>
        );
      })}
    </div>
  );
}

/** Same tile sizes as the real shelf, shown until the data that decides what is "next" has arrived. */
export function UpNextSkeleton() {
  return (
    <div className="rail" aria-hidden>
      {[0, 1, 2].map((i) => (
        <div key={i} className={cn("flex flex-col gap-2", TILE)}>
          <Skeleton className="aspect-square" />
          <Skeleton className={CAPTION} />
        </div>
      ))}
    </div>
  );
}
