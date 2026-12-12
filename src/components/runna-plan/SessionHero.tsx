import { Link } from "react-router-dom";
import { format } from "date-fns";
import { Check, ChevronRight } from "lucide-react";
import { RUN_TYPES, durationRange, type PlanSession } from "@/lib/runnaPlan";
import { cn } from "@/lib/utils";

// The Today screen's campaign tile (Nike pattern): the session's gradient bleeds edge to edge, the
// distance is set as one heavy uppercase lockup, and the only control is a white pill bottom-left.
// The whole tile is the link; the pill just says where it goes.
export default function SessionHero({ s }: { s: PlanSession }) {
  const meta = RUN_TYPES[s.type];
  const duration = durationRange(s);
  // "Easy Run" would repeat the eyebrow, so the title line only appears when it adds something.
  const subtitle = s.title !== meta.label ? s.title : null;

  return (
    <Link
      to={`/plan/session/${s.id}`}
      className={cn("press relative flex min-h-48 flex-col justify-between gap-6 overflow-hidden rounded-hero p-card text-hero-foreground", meta.gradient)}
    >
      {/* Burn-in: a soft dark foot keeps the white lockup readable on the light gradients (lime, yellow). */}
      <span aria-hidden className="pointer-events-none absolute inset-0 bg-gradient-to-t from-overlay/35 via-transparent to-transparent" />

      <p className="eyebrow relative text-hero-foreground/90">{meta.label} · {format(s.date, "EEE, MMM d")}</p>

      <div className="relative flex flex-col gap-1.5">
        {s.km !== undefined ? (
          <p className="flex items-baseline gap-1.5 uppercase">
            <span className="text-display tabular-nums">{s.km}</span>
            <span className="text-heading">km</span>
          </p>
        ) : (
          <p className="text-display-sm uppercase leading-none">{s.title}</p>
        )}
        {s.km !== undefined && subtitle && <p className="text-title uppercase leading-none">{subtitle}</p>}
      </div>

      <div className="relative flex items-end justify-between gap-3">
        {s.done ? (
          <span className="inline-flex h-11 items-center gap-1.5 rounded-full bg-hero-foreground/25 px-5 text-subheading">
            <Check className="h-5 w-5" strokeWidth={3} /> Completed
          </span>
        ) : (
          <span className="inline-flex h-11 items-center gap-1 rounded-full bg-hero-action pl-5 pr-4 text-subheading text-hero-action-foreground">
            View workout <ChevronRight className="h-5 w-5" />
          </span>
        )}
        {duration && <span className="pb-3 text-sm font-medium tabular-nums text-hero-foreground/90">{duration}</span>}
      </div>
    </Link>
  );
}
