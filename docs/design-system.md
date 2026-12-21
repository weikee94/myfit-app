# MyFit design system

One visual language for the whole app. Every visual value is a **token** defined once in
`src/index.css` (CSS variables) and mapped to Tailwind utilities in `tailwind.config.js`.
Components use the utilities; they never contain a hex colour, a palette colour (`bg-red-500`), a
raw radius / font size / shadow / z-index, or an arbitrary px value. `npm run lint` enforces this
(`design/no-hardcoded-style` in `eslint.config.js`).

## Tokens

### Colour (light + dark values live in `index.css`)
| Role | Utilities |
|---|---|
| Surfaces & text | `bg-background` `bg-card` `bg-muted` `bg-accent` `text-foreground` `text-muted-foreground` `border-border` |
| Action | `bg-primary text-primary-foreground`, `bg-destructive` |
| Status | `text-success` `text-warning` `text-info` `text-destructive` (tint with `/10`, `/15`, `/30`) |
| Sports | `text-run` `bg-run` … for `swim` `bike` `run` `strength`; for SVG/chart props use `SPORT_STYLE[type].cssVar` |
| Plan session types | `bg-plan-easy` `text-plan-long` `bg-plan-tempo-gradient` … (`easy intervals tempo hills long race strength`); see `RUN_TYPES` |
| Live run | `text-live` `bg-live` `bg-paused` `bg-finish` `bg-finish-fill` `bg-route`/`hsl(var(--route))` |
| On a gradient / hero | `text-hero-foreground`; the white call-to-action pill on a hero: `bg-hero-action text-hero-action-foreground` |
| Scrim | `bg-overlay/80` |
| Medals, exercise figures, photo backdrop | `--medal-*`, `--athlete-*`, `bg-photo` |

Adding a colour: add the HSL triplet (light + dark) to `index.css`, expose it in `tailwind.config.js`, then use the utility.
Charts and SVG take colours as `hsl(var(--token))`; shared recharts props are in `src/lib/chartTheme.ts`.

### Shape
`rounded-sm` / `md` / `lg` — controls (badges, buttons, inputs, nested tiles) ·
`rounded-card` (12px) — cards, panels, list rows · `rounded-hero` (16px) — hero tiles and bottom sheets · `rounded-full` — pills, avatars.
Other radius steps do not exist.

### Type (mobile-first CSS variables in `src/index.css`; `<768px` uses the tuned mobile scale, `>=768px` preserves the original values)
Body (`<768px`): `text-xs` 12/18px (caption) · `text-sm` 13/19px (secondary / default UI) · `text-base` 14/21px (primary body, also applied to `body` on mobile) ·
`text-field` 16/24px — form fields only (smaller makes iOS zoom the page on focus).
Roles (`<768px`, weight included, all 700 except `display` 900): `text-button` 14/20 buttons and small bold labels · `text-subheading` 15/20 row titles · `text-heading` 18/22 section / card title ·
`text-title` 22/26 page title · `text-metric` 18/22 stat value · `text-metric-lg` 22/26 big stat · `text-display-sm` 32/35 · `text-display` 60 (live-run numbers only).
`.eyebrow` = small uppercase label. Weights are binary like Spotify's: body 400, roles 700 (the weight is part of the token). `font-semibold` (600) only for chips, tabs, badges and small labels; avoid `font-medium`; no `font-bold`.

### Spacing
| Token | Mobile (`<768px`) | Desktop (`>=768px`) | Use |
|---|---|---|---|
| `gutter` | 1rem (16px) | 1rem (16px) | horizontal page padding (`px-gutter`, `-mx-gutter` for bleeds) |
| `page-y` | 1rem (16px) | 1.25rem (20px) | vertical page padding |
| `section` | 1.25rem (20px) | 1rem (16px) | between sections on a page (`<Page>` does this) |
| `stack` | 0.625rem (10px) | 0.75rem (12px) | between sibling cards / rows / form fields |
| `band` | 1.25rem (20px) | 1.5rem (24px) | around a full-bleed divider (`<SectionStack>`) |
| `card` / `card-sm` | 0.875rem / 0.75rem | 0.75rem / 0.625rem | padding inside a card / compact row |
| `nav-clear`, `fab`, `topbar-clear`, `safe-*` | derived | derived | space for the tab bar, floating buttons, sticky header, notches |

Inside a component the plain Tailwind scale (`gap-1.5`, `px-3` …) is fine for micro-spacing (icon ↔ label).

### Elevation & layers
Cards are flat: a hairline border in light mode; in dark mode no outline — the card is one step lighter than the page. `shadow-raised` (active segment), `shadow-float` (floating buttons), `shadow-overlay` (dialogs).
`z-floating` < `z-topbar` < `z-nav` < `z-fullscreen` < `z-overlay`.

## Building blocks
| Need | Use |
|---|---|
| Page root | `<Page>` + `<PageHeader title onBack actions />` (`components/layout/Page.tsx`) — the top bar only carries brand + nav |
| Titled block | `<Section title description to action>` · divided by grey bands: `<SectionStack>` |
| Surface | `<Card>` (`interactive`, `selected`, `asChild`) · `cardVariants()` for Link / `<details>` · `<AccentBar>` for the coloured edge |
| Buttons | `<Button variant size>` — `lg` (44px) pill CTA, `xl` (56px) run-tracker size · pinned CTAs in `<FloatingActions>` |
| Filters / options | `<Chip active>` · native pickers `<Select>` |
| Tabs | `<Tabs>` + `<TabsList variant="underline" | "pill">` (underline: ≤3 page-level tabs) |
| Dialog / bottom sheet | `<Dialog>` + `<DialogContent variant="center" | "sheet">` |
| Numbers | `<Stat>` · `<StatTile>` |
| Today hero / rows / shelf | `<SessionHero>` (fixed-height tile: gradient, km lockup, white pill) · `PlanWorkoutCard` / `ActivityCard` (compact rows: cover square + title + grey line) · `<UpNextRail>` (`.rail`, square tiles `w-2/5` so the next one peeks) |
| Live run bar | `<LiveRunBar>` — pinned pill with the run's clock, distance and a pause / resume button |
| Loading placeholder | `<Skeleton>` — give it the exact size of what replaces it so nothing moves when data arrives (see Today) |
| Press feedback / rail | `.press` (2% shrink: cards, tiles, bars) · `.press-sm` (5%: chips, round buttons) · `.rail` (horizontal snap scroller that bleeds to the screen edge) |
| Loading / empty | `<LoadingState>` `<Spinner>` `<EmptyState>` |
| Sport / plan-type colour | `SPORT_STYLE`, `RUN_TYPES` (class names, not hex) |

Visual variants of primitives are defined in `components/ui/variants.ts`.
