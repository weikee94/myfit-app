import { Link } from "react-router-dom";
import { format } from "date-fns";
import { Check, ChevronRight } from "lucide-react";
import { RUN_TYPES, durationRange, type PlanSession } from "@/lib/runnaPlan";
import { cn } from "@/lib/utils";

// Fixed height (h-40) on purpose: <TodaySkeleton> has the same height, so the page does not move
// when the data that decides "done / not done" arrives.
export const HERO_HEIGHT = "h-40";

// The Today screen's headline tile: the session's gradient edge to edge, the distance as one bold
// uppercase lockup, and a white pill bottom-left. The whole tile is the link; the pill says where it goes.
// `loading` keeps the pill's slot but shows no state yet (we don't know if the session is done).
export default function SessionHero({ s, loading }: { s: PlanSession; loading?: boolean }) {
  const meta = RUN_TYPES[s.type];
  const duration = durationRange(s);
  // "Easy Run" would repeat the eyebrow, so the title line only appears when it adds something.
  const subtitle = s.title !== meta.label ? s.title : null;

  return (
    <Link
      to={`/plan/session/${s.id}`}
      className={cn("press relative flex flex-col justify-between overflow-hidden rounded-hero p-card text-hero-foreground", HERO_HEIGHT, meta.gradient)}
    >
      {/* A soft dark foot keeps the white lockup readable on the light gradients (lime, yellow). */}
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-overlay/30 via-transparent to-transparent" />

      <p className="eyebrow relative text-hero-foreground/90">{meta.label} · {format(s.date, "EEE, MMM d")}</p>

      <div className="relative flex flex-col gap-1">
        {s.km !== undefined ? (
          <>
            <p className="flex items-baseline gap-1 uppercase">
              <span className="text-display-sm leading-none tabular-nums">{s.km}</span>
              <span className="text-button">km</span>
            </p>
            {subtitle && <p className="truncate text-heading uppercase">{subtitle}</p>}
          </>
        ) : (
          <p className="line-clamp-2 text-title uppercase">{s.title}</p>
        )}
      </div>

      <div className="relative flex items-end justify-between gap-3">
        {loading ? (
          <span aria-hidden className="h-9 w-36 animate-pulse rounded-full bg-hero-foreground/25 motion-reduce:animate-none" />
        ) : s.done ? (
          <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-hero-foreground/25 px-4 text-button">
            <Check className="h-4 w-4" strokeWidth={3} /> Completed
          </span>
        ) : (
          <span className="inline-flex h-9 items-center gap-0.5 rounded-full bg-hero-action pl-4 pr-3 text-button text-hero-action-foreground">
            View workout <ChevronRight className="h-4 w-4" />
          </span>
        )}
        {duration && <span className="pb-2 text-sm tabular-nums text-hero-foreground/90">{duration}</span>}
      </div>
    </Link>
  );
}
