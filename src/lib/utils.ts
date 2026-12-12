import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";
import { format, formatDistanceToNow } from "date-fns";
import type { ActivitySource, WorkoutType } from "@/types/workout";

// tailwind-merge needs to know our token names (tailwind.config.js) to resolve conflicts
// such as `p-card` vs `p-0` or `text-title` vs `text-muted-foreground`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text:    ["button", "field", "subheading", "heading", "title", "metric", "metric-lg", "display-sm", "display"],
      radius:  ["card", "hero"],
      shadow:  ["raised", "float", "overlay"],
      spacing: ["gutter", "section", "stack", "band", "card", "card-sm", "page-y", "topbar", "topbar-clear", "nav", "nav-clear", "fab", "card-safe", "safe-top", "safe-bottom"],
      container: ["page", "dialog", "figure"],
    },
    classGroups: {
      z: [{ z: ["floating", "topbar", "nav", "fullscreen", "overlay"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatDate(date: string | Date) {
  return format(new Date(date), "MMM d, yyyy");
}

export function formatRelative(date: string | Date) {
  return formatDistanceToNow(new Date(date), { addSuffix: true });
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}min`;
  return m === 0 ? `${h}h` : `${h}h ${m}min`;
}

export function formatPace(secPerKm: number): string {
  const min = Math.floor(secPerKm / 60);
  const sec = secPerKm % 60;
  return `${min}:${String(sec).padStart(2, "0")}/km`;
}

// Sport identity lives in the --swim/--bike/--run/--strength tokens. Styles are full literal
// class names so Tailwind can see them; `cssVar` is for SVG / chart props that need a colour value.
export const SPORT_STYLE: Record<WorkoutType, { text: string; bar: string; cssVar: string }> = {
  swim:     { text: "text-swim",     bar: "bg-swim",     cssVar: "hsl(var(--swim))" },
  bike:     { text: "text-bike",     bar: "bg-bike",     cssVar: "hsl(var(--bike))" },
  run:      { text: "text-run",      bar: "bg-run",      cssVar: "hsl(var(--run))" },
  strength: { text: "text-strength", bar: "bg-strength", cssVar: "hsl(var(--strength))" },
  other:    { text: "text-other",    bar: "bg-other",    cssVar: "hsl(var(--other))" },
};

/** Where an activity came from, for the small caption on cards; hand-logged ones get none. */
export const SOURCE_LABEL: Record<ActivitySource, string | null> = {
  manual: null, strava: "Strava", garmin: "Garmin", fit_file: "File import",
};

const SPORT_LABEL: Record<WorkoutType, string> = {
  swim: "Swim", bike: "Bike", run: "Run", strength: "Strength", other: "Other",
};

export function sportLabel(type: WorkoutType): string {
  return SPORT_LABEL[type] ?? type;
}
