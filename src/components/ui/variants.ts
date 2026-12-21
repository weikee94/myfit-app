import { cva } from "class-variance-authority";

// Visual variants of the shared primitives, kept in one place (and out of the component files so
// React fast-refresh keeps working). Everything uses design tokens — see docs/design-system.md.

// Sizes: default/sm/icon are for forms and toolbars; lg is the pill call-to-action at the bottom of
// a screen; xl is the thumb-sized control of the live run tracker.
export const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-button transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50",
  {
    variants: {
      variant: {
        default:     "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:     "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        secondary:   "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:       "hover:bg-accent hover:text-accent-foreground",
        link:        "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-11 px-4 py-2 md:h-9",
        sm:      "h-11 px-3.5 text-sm font-semibold md:h-8 md:px-3 md:text-xs",
        lg:      "h-11 rounded-full px-6 md:px-8",
        xl:      "h-14 rounded-full px-8 text-heading",
        icon:    "h-11 w-11 md:h-9 md:w-9",
      },
    },
    defaultVariants: { variant: "default", size: "default" },
  }
);

export const badgeVariants = cva(
  "inline-flex items-center rounded-md border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:     "border-transparent bg-primary text-primary-foreground",
        secondary:   "border-transparent bg-secondary text-secondary-foreground",
        destructive: "border-transparent bg-destructive text-destructive-foreground",
        outline:     "text-foreground",
        swim:        "border-transparent bg-swim/15 text-swim",
        bike:        "border-transparent bg-bike/15 text-bike",
        run:         "border-transparent bg-run/15 text-run",
        strength:    "border-transparent bg-strength/15 text-strength",
        other:       "border-transparent bg-other/15 text-other",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

// The one surface of the app: flat, bordered, rounded-card. Use the variants instead of
// re-spelling the classes on a Link / <details> / etc.
//   interactive – tappable row/card (hover + press feedback)
//   selected    – the "current" item, emphasised with a heavier border
//   accent      – lays out [AccentBar | content]; pair with <AccentBar className="bg-run" />
export const cardVariants = cva("rounded-card border bg-card text-card-foreground", {
  variants: {
    interactive: { true: "cursor-pointer transition-colors hover:bg-accent/50 active:bg-accent/50" },
    // In dark mode the card is told apart from the page by being a step lighter, not by an outline.
    selected:    { true: "border-2 border-foreground", false: "dark:border-transparent" },
    accent:      { true: "flex overflow-hidden" },
  },
  defaultVariants: { selected: false },
});

// Pill used for filters and option pickers (category filter, race distance, month / year select).
export const chipVariants = cva(
  "inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-2 text-sm font-semibold transition-colors md:min-h-0 md:px-4 md:py-1.5",
  {
    variants: {
      active: {
        true:  "border-foreground bg-foreground text-background",
        false: "border-border bg-card text-muted-foreground hover:border-foreground hover:text-foreground",
      },
    },
    defaultVariants: { active: false },
  }
);
