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
`rounded-card` — cards, panels, list rows · `rounded-hero` — hero banners and bottom sheets · `rounded-full` — pills, avatars.
Other radius steps do not exist.

### Type (mobile-first; phone is the primary target, desktop reuses the same compact scale)
Body: `text-xs` 12px (caption) · `text-sm` 13px (secondary / default UI) · `text-base` 15px (primary body) ·
`text-field` 16px — form fields only (smaller makes iOS zoom the page on focus).
Roles (weight included): `text-subheading` 16 · `text-heading` 18 section / card title · `text-title` 24 page title ·
`text-metric` 18 stat value · `text-metric-lg` 22 big stat · `text-display-sm` 32 / `text-display` 60 live-run numbers.
`.eyebrow` = small uppercase label. Use `font-medium` / `font-semibold` for emphasis inside body text; no `font-bold`.

### Spacing
| Token | Value | Use |
|---|---|---|
| `gutter` | 1rem | horizontal page padding (`px-gutter`, `-mx-gutter` for bleeds) |
| `section` | 1.25rem | between sections on a page (`<Page>` does this) |
| `stack` | 0.75rem | between sibling cards / rows / form fields |
| `band` | 1.5rem | around a full-bleed divider (`<SectionStack>`) |
| `card` / `card-sm` | 1rem / 0.75rem | padding inside a card / compact row |
| `nav-clear`, `fab`, `topbar-clear`, `safe-*` | derived | space for the tab bar, floating buttons, sticky header, notches |

Inside a component the plain Tailwind scale (`gap-1.5`, `px-3` …) is fine for micro-spacing (icon ↔ label).

### Elevation & layers
Cards are flat (border only). `shadow-raised` (active segment), `shadow-float` (floating buttons), `shadow-overlay` (dialogs).
`z-floating` < `z-topbar` < `z-nav` < `z-fullscreen` < `z-overlay`.

## Building blocks
| Need | Use |
|---|---|
| Page root | `<Page>` + `<PageHeader title onBack actions />` (`components/layout/Page.tsx`) — the top bar only carries brand + nav |
| Titled block | `<Section title description to action>` · divided by grey bands: `<SectionStack>` |
| Surface | `<Card>` (`interactive`, `selected`, `asChild`) · `cardVariants()` for Link / `<details>` · `<AccentBar>` for the coloured edge |
| Buttons | `<Button variant size>` — `lg` (48px) pill CTA, `xl` (56px) run-tracker size · pinned CTAs in `<FloatingActions>` |
| Filters / options | `<Chip active>` · native pickers `<Select>` |
| Tabs | `<Tabs>` + `<TabsList variant="underline" | "pill">` (underline: ≤3 page-level tabs) |
| Dialog / bottom sheet | `<Dialog>` + `<DialogContent variant="center" | "sheet">` |
| Numbers | `<Stat>` · `<StatTile>` |
| Today hero / "Up next" rail | `<SessionHero>` (campaign tile: gradient, big km lockup, white pill) · `<UpNextRail>` (`.rail`, cards `w-2/3`) |
| Live run bar | `<LiveRunBar>` — pinned pill with the run's clock, distance and a pause / resume button |
| Press feedback / rail | `.press` (shrinks while pressed) · `.rail` (horizontal snap scroller that bleeds to the screen edge) |
| Loading / empty | `<LoadingState>` `<Spinner>` `<EmptyState>` |
| Sport / plan-type colour | `SPORT_STYLE`, `RUN_TYPES` (class names, not hex) |

Visual variants of primitives are defined in `components/ui/variants.ts`.
