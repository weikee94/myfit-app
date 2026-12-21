/** @type {import('tailwindcss').Config} */

// Every value here points at a CSS variable in src/index.css, so a token is changed in one place.
// Radius, font size and shadow scales are *replaced* (not extended): only the tokenised steps exist,
// so a stray `rounded-3xl` / `text-2xl` / `shadow-lg` does nothing and ESLint flags it.

const hslVar = (name) => `hsl(var(--${name}) / <alpha-value>)`;
const withForeground = (name) => ({ DEFAULT: hslVar(name), foreground: hslVar(`${name}-foreground`) });

const PLAN_TYPES = ["easy", "intervals", "tempo", "hills", "long", "race", "strength"];

export default {
  darkMode: ["class"],
  // Touch screens don't keep a stuck hover highlight after a tap.
  future: { hoverOnlyWhenSupported: true },
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    borderRadius: {
      none: "0",
      sm:   "calc(var(--radius) - 4px)",
      md:   "calc(var(--radius) - 2px)",
      lg:   "var(--radius)",
      card: "var(--radius-card)",
      hero: "var(--radius-hero)",
      full: "9999px",
    },
    fontSize: {
      // Tokenised scale backed by CSS variables in src/index.css (mobile-first, desktop >=768px restored there).
      // Weights are binary (400 / 700) like Spotify's: roles below carry 700, body text stays 400.
      button: ["var(--text-button)", { lineHeight: "var(--leading-button)", fontWeight: "700" }],
      xs:   ["var(--text-xs)",   { lineHeight: "var(--leading-xs)" }],
      sm:   ["var(--text-sm)",   { lineHeight: "var(--leading-sm)" }],
      base: ["var(--text-base)", { lineHeight: "var(--leading-base)" }],
      // Form fields stay 16px on phones: smaller makes iOS zoom the page when one is focused.
      field: ["var(--text-field)", { lineHeight: "var(--leading-field)" }],
      // Roles (weight is part of the token)
      subheading:   ["var(--text-subheading)",  { lineHeight: "var(--leading-subheading)", fontWeight: "700" }],
      heading:      ["var(--text-heading)",     { lineHeight: "var(--leading-heading)",    fontWeight: "700", letterSpacing: "var(--tracking-heading)" }],
      title:        ["var(--text-title)",       { lineHeight: "var(--leading-title)",      fontWeight: "700", letterSpacing: "var(--tracking-title)" }],
      metric:       ["var(--text-metric)",      { lineHeight: "var(--leading-metric)",     fontWeight: "700" }],
      "metric-lg":  ["var(--text-metric-lg)",   { lineHeight: "var(--leading-metric-lg)",  fontWeight: "700" }],
      "display-sm": ["var(--text-display-sm)",  { lineHeight: "var(--leading-display-sm)", fontWeight: "700" }],
      display:      ["var(--text-display)",     { lineHeight: "var(--leading-display)",    fontWeight: "900" }],
    },
    boxShadow: {
      none:    "none",
      raised:  "0 1px 2px hsl(var(--foreground) / 0.08)",                 // active segmented tab
      float:   "0 8px 24px -8px hsl(var(--foreground) / 0.25)",           // floating action buttons
      overlay: "0 16px 48px -12px hsl(var(--foreground) / 0.35)",         // dialogs, sheets
    },
    extend: {
      fontFamily: {
        sans: ["Geist", "system-ui", "sans-serif"],
        mono: ["Geist Mono", "ui-monospace", "monospace"],
      },
      colors: {
        border:     hslVar("border"),
        input:      hslVar("input"),
        ring:       hslVar("ring"),
        background: hslVar("background"),
        foreground: hslVar("foreground"),
        overlay:    hslVar("overlay"),
        primary:     withForeground("primary"),
        secondary:   withForeground("secondary"),
        destructive: withForeground("destructive"),
        muted:       withForeground("muted"),
        accent:      withForeground("accent"),
        card:        withForeground("card"),
        hero:        { foreground: hslVar("hero-foreground"), action: withForeground("hero-action") },
        photo:       hslVar("photo"),
        success: hslVar("success"),
        warning: hslVar("warning"),
        info:    hslVar("info"),
        swim:     hslVar("swim"),
        bike:     hslVar("bike"),
        run:      hslVar("run"),
        strength: hslVar("strength"),
        other:    hslVar("other"),
        plan: Object.fromEntries(PLAN_TYPES.map((t) => [t, hslVar(`plan-${t}`)])),
        live:   withForeground("live"),
        paused: withForeground("paused"),
        finish: { DEFAULT: hslVar("finish"), fill: hslVar("finish-fill"), foreground: hslVar("finish-foreground") },
        route:  hslVar("route"),
        medal:  { gold: hslVar("medal-gold") },
        athlete: { stage: hslVar("athlete-stage"), muscle: hslVar("athlete-muscle") },
      },
      // bg-plan-easy-gradient … : the session-type gradients used on bars, squares and heroes.
      backgroundImage: Object.fromEntries(
        PLAN_TYPES.map((t) => [
          `plan-${t}-gradient`,
          `linear-gradient(135deg, hsl(var(--plan-${t}-from)), hsl(var(--plan-${t}-to)))`,
        ]),
      ),
      spacing: {
        gutter:  "var(--page-gutter)",
        section: "var(--section-gap)",
        stack:   "var(--stack-gap)",
        band:    "var(--band-gap)",
        card:    "var(--card-pad)",
        "card-sm": "var(--card-pad-sm)",
        "page-y": "var(--page-pad-y)",
        topbar:  "var(--topbar-height)",
        nav:     "var(--nav-height)",
        // Room reserved under the page / above a floating button for the tab bar + home indicator.
        "nav-clear": "calc(var(--nav-height) + env(safe-area-inset-bottom))",
        fab:        "calc(var(--nav-height) + 1.5rem + env(safe-area-inset-bottom))",
        // Anchor links (#session) scroll to just below the sticky top bar.
        "topbar-clear": "calc(var(--topbar-height) + env(safe-area-inset-top) + 1rem)",
        // Bottom padding of a sheet: card padding + home indicator.
        "card-safe": "calc(var(--card-pad) + env(safe-area-inset-bottom))",
        "safe-top":    "env(safe-area-inset-top)",
        "safe-bottom": "env(safe-area-inset-bottom)",
      },
      maxWidth: {
        page:   "var(--page-max)",
        dialog: "var(--dialog-max)",
        figure: "var(--figure-max)",
      },
      maxHeight: { sheet: "90dvh" },
      width:    { medal: "31%" },
      minWidth: { medal: "6.5rem" },
      aspectRatio: { medal: "100 / 110", photo: "4 / 3" },
      zIndex: {
        floating:   "20",
        topbar:     "30",
        nav:        "40",
        fullscreen: "50",
        overlay:    "60",
      },
    },
  },
  plugins: [],
};
