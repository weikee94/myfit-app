import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** A label over a number: Distance / 42.20 km. */
export function Stat({ label, children, size = "md", className }: { label: string; children: ReactNode; size?: "md" | "sm"; className?: string }) {
  return (
    <div className={cn("min-w-0", className)}>
      <p className="text-sm text-muted-foreground">{label}</p>
      <p className={cn("tabular-nums", size === "sm" ? "text-subheading" : "text-metric")}>{children}</p>
    </div>
  );
}

/** Compact tinted tile for a pace / reference value inside a card. */
export function StatTile({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="rounded-lg bg-muted/60 px-2.5 py-2">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="text-sm font-semibold tabular-nums">{children}</p>
    </div>
  );
}
