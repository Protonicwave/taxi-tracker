# Accent Themes: Implementation Plan

A focused plan to let the driver choose the app's **accent colour** — five hand-tuned presets
(Taxi Amber, Ocean, Violet, Rose, Graphite) plus a **Custom** hue slider — an exact replica of
the approved mockup, relative to the codebase. The control lives in **Settings → Colour**,
directly under Appearance. An accent is not one colour but a **family of tokens** (accent,
bright, soft wash, five heat-ramp steps, heat ink, glows, hero surfaces), tuned separately for
light and dark; Custom derives the same family from a single hue via OKLCH formulas. Each phase
is designed to be executed in a **separate chat session**. This document is the single source
of truth for progress and hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`) and its follow-ups — most
relevantly `DARK_MODE_PLAN.md` (PR #17: the theme engine, token override architecture and the
Settings Appearance section this sits beside), `TODAY_REDESIGN_PLAN.md` (the token set),
`CALENDAR_STATS_PLAN.md` (the heat ramp) and `QUICK_FARES_PLAN.md` (the Settings sheet). Read
those for background if you are new.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase:
   **Design intent & non-negotiables**, **Visual source of truth**, and **What changes, by zone
   (no code here)**. Also read the parent `IMPLEMENTATION_PLAN.md` sections **Engineering
   Standards** and **Visual Source of Truth** — the same bar applies here.
4. Open the approved mockup, `docs/accent-themes-mockup.html`, in a browser. That is the exact
   target. Match it, relative to the codebase. It is live: tap swatches, flip Appearance, drag
   the Custom hue slider — every accent × theme combination is inspectable.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with
   anything the next session needs (decisions, deviations, gotchas, final file names), and save
   this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **The defaults must not change.** With no accent stored (or Taxi Amber chosen), both themes
  stay pixel-identical to today. Amber is expressed as the **absence** of the accent attribute,
  exactly as light is the absence of `data-theme`. If matching the mockup for another accent
  would force a visible change to default amber, stop and record it instead.
- **Behaviour does not change.** No data-layer, auth, routing or interaction changes. Amounts
  stay in pounds. The only new interactive elements in the whole feature are the Colour swatch
  row and the Custom hue slider in the Settings sheet.
- Everything re-tints through **tokens** — accent blocks override token values; components keep
  referencing semantic tokens. Any accent-coloured literal still hard-coded in a component
  class becomes a token or a `color-mix`/`oklch` derivation first. **No raw hex in
  components.**
- **Meaning never re-colours.** Surfaces, ink, lines, elevation shadows, delete-red,
  success-green, School Run's teal, the `--color-meter-*` family (the toast) and the PWA
  manifest colours are identical in every accent. Only the accent family moves.
- Every accent × theme combination must pass the same bar: legible contrast (especially day
  numbers on heat-4/5 calendar cells and ink on lit quick-fare pills), visible focus rings,
  working loading/dimmed states, reduced motion respected.
- Do not touch the lifted subscription, the Today one-screen frame, the count-up reveal, the
  Stats calendar's selection logic, or the theme engine's existing Light/Dark/Auto behaviour.
- No new dependency. Keep the app fully working and all checks green at every phase boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on this machine).

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Accent groundwork: literals to derivations + the four preset blocks (Today) | DONE |
| 2 | Presets across Stats, sheets and pre-auth; every preset faithful app-wide | DONE |
| 3 | Custom: the OKLCH formula block + engine (hue storage, boot, live vars) | DONE |
| 4 | The Colour control: Settings UI, swatches, hue slider, persistence, tests | DONE |
| 5 | Verify and deploy | DONE |
| 6 | Commit and PR | DONE |

**Last updated:** 2026-07-23 (Phase 6 complete: committed on `feat/accent-themes` off the
freshly merged `main` (#17 and #18 both merged), PR #19 open —
https://github.com/Protonicwave/taxi-tracker/pull/19. **All phases done.** Outstanding for
the user: merge #19 + the on-device pass on the driver's phone).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 6 (2026-07-23):**

- **PR #19:** https://github.com/Protonicwave/taxi-tracker/pull/19 — "Add a choice of
  accent colours", targeting `main`, description verbatim from this plan.
- Both blocking PRs (#17 dark mode, #18 stats hero) were already **merged**, so
  `feat/accent-themes` branches directly off the fetched `origin/main` (`7f12f68`) — the
  prior working branch `feat/stats-hero` was fully contained in it, so the uncommitted
  working tree was the exact feature delta. Clean diff: only the 8 in-scope files
  (`app/index.html`, `SettingsSheet.tsx`, `SettingsGear.test.tsx`, `theme.ts`,
  `theme.test.ts`, `index.css`, `docs/accent-themes-mockup.html`, this plan).
- Secrets verified ignored (`git check-ignore` on `app/.env` and
  `migration/serviceAccountKey.json`); the staged diff grepped clean of secret markers.
  The unrelated working-tree files (CSVs, `migration/` scripts, `run*.bat`, loose
  PNGs/JPEG) were left untouched and uncommitted.
- Feature commit `64c9e17`, then this docs commit recording the PR (matching the repo's
  two-commit phase pattern). CI state checked after push.

**Phase 5 (2026-07-23):**

- **No source changed.** Verification-and-deploy only; all four checks green from `app/`
  before starting (`tsc -b`, `eslint . --max-warnings 0`, `vitest run` 180/180,
  `vite build`).
- **Full interaction regression** (`regress-accent.mjs`, this session's scratchpad
  `7961a8e8…`, the dark plan's regress.mjs made accent-aware): **33/33 light amber,
  33/33 dark amber, 33/33 light ocean, 34/34 dark ocean** (incl. sign-out) on the built
  preview (4322). Real Firestore writes cleaned to the pound each run — keypad add, preset
  add (chip lights in the accent), trips sheet, edit to £9.99, swipe-delete ×2, offline add
  via CDP ("Saving" chip) + reconnect + cleanup, segmented accent→teal re-tint, Settings
  (Appearance + Colour row with the correct active disc + preset editor), Stats
  month/year/day + stepping + day-off, dark-only b4/b5 glow in the accent's family,
  keyboard-only pass, focus ring in the accent, themed sign-in. The driver was actively
  using the app (baseline £126 held throughout) — write windows kept short.
- **Visual sweep 50/50** (`sweep.mjs`): all six accents (incl. custom@310) × both themes —
  accent token faithful to the family tables, heat ramp luminance-ordered every combo,
  active disc + hue-panel fold state correct; Today/Stats/Settings shots eyeballed faithful
  (ocean light, rose dark, graphite dark, custom 310 light spot-checked in review).
- **Accent battery 19/19** (`accent-checks.mjs`): pre-paint no-flash boot for stored ocean
  and custom (`--hue`/`--yb` stamped before `<body>` exists), amber/nothing stored boots
  attribute-free, Auto × ocean/custom composes with live OS flips both directions (tokens
  re-resolve, `--hue` survives), twin tests on the built app (custom@250 vs Ocean worst
  channel Δ15 light / Δ34 dark; custom@85 vs Amber Δ17/Δ27), discrete tap fades then
  clears, live drag never fades, reduced-motion tap switches instantly.
- **Defaults identical to pre-feature:** Phase 1's `dist-base` (scratchpad `3a74d177…`,
  `serve-base.mjs` on 4323) vs the new build (4322) diffed **0 pixels at threshold 0 on all
  14 must-match surfaces** (today, stats month/year/day, trips, edit, sign-in × both
  themes; `diff-defaults-p5.mjs`). Settings differs only by the sanctioned Colour section
  (eyeballed: discs + labels, everything else merely shifted down).
- **Deployed** with the service account (absolute credentials path) via `npx firebase-tools
  deploy --only hosting --project taxi-tracker-70f05 --non-interactive`; release complete;
  https://taxi-tracker-70f05.web.app serves the verified bundle (`index-BIaQF3ar.js`) with
  the accent boot script. **Outstanding for the user:** the on-device pass on the driver's
  phone (pick a preset, restart the PWA, confirm no flash; drag Custom for smoothness).
- **Harness gotchas (new):** (a) a MutationObserver planted at document_start must observe
  `document` (childList + subtree) — `documentElement` does not exist yet and observing it
  throws, silently killing the seed script. (b) Chrome serialises `color-mix` box-shadows
  as `color(srgb r g b / a)`, not `rgba(…)` — parse channels numerically (the dark glow
  check). (c) The Stats year-view zoom needs ~900ms settle before pixel-diff shots even
  under forced reduced motion (one mid-flight flake at 300ms, dark was clean — re-shot
  green).

**Phase 4 (2026-07-23):**

- **Three files changed.** `app/src/features/settings/SettingsSheet.tsx`: the
  Colour section between Appearance and Quick fares — `ACCENT_OPTIONS` (six
  discs, mockup order), the `HUE_NAMES` bands lifted verbatim from the mockup
  script plus `hueName()` (both live in the component; note the band table
  names hue 250 **"Blue"**, exactly as the live mockup's readout does — the
  static "Sky blue" text in its HTML is overwritten on init), and the hue
  panel. `app/src/features/settings/SettingsGear.test.tsx`: the `@/lib/theme`
  mock gained `useAccentPreference`/`useCustomHue`; 5 new tests (row order +
  stored accent active, tap switches, panel folded unless Custom, panel
  content + band naming, preview-live/commit-on-settle). `app/src/styles/
  index.css`: new component classes in `@layer components` after
  `.theme-opt` — `.sw-row`, `.sw-opt`, `.sw-disc`, `.sw-<accent>`, and
  `.hue-exp`/`.hue-exp-in`/`.hue-box`/`.hue-lbl`/`.hue-slider`.
- **Design decisions.** (a) Disc identity colours are deliberate per-theme
  hexes (`--sw-a`/`--sw-b`, dark pairs under `:root[data-theme='dark']
  .sw-*`) — each disc shows its OWN preset so the row is always the menu,
  never six copies of the choice; they cannot read the live tokens. The
  Custom disc is the conic wheel (srgb fallback + OKLCH gradient, like the
  mockup) until active, when it shows the current accent gradient. (b) The
  slider does NOT get the mockup's `outline: none` — the app's base-layer
  `:focus-visible` ring serves keyboard focus, per the a11y criterion.
  (c) The hue panel follows the `edit-pad-exp` idiom: the grid-rows wrapper
  always renders, the `.hue-box` content mounts only while Custom is active —
  so the slider stays out of the accessibility tree when folded, the open
  animates, and the fold snaps (content unmounts; consistent with the
  keypad). (d) Persistence wiring: React `onChange` → `previewCustomHue`
  (every frame, no fade), `onPointerUp`/`onKeyUp`/`onBlur` →
  `commitCustomHue` (settle). Extra commits are harmless (it just rewrites
  the current hue).
- **Verified on the built preview** (43/43, `verify-phase4.mjs` in this
  session's scratchpad `c986110b…`, junction to `1e7ef871…` node_modules):
  anatomy + order + aria-pressed, identity discs both themes, ring drawn in
  the current accent (amber/ocean/rose checked), tap → attribute + storage +
  token re-tint, amber never stamps, Custom engages at 250 reading "Blue",
  drag frames re-tint `--hue`/`--yb` live with NO storage write and NO fade
  (checked in a motion-allowed browser too), release and key-release persist
  `taxi:hue`, real mouse drag across the track works end-to-end, reload
  restores custom+hue, leaving Custom and returning remembers the hue, dark
  theme faithful throughout, discrete taps melt (~380ms class on, then off)
  and never under reduced motion. Eyeball passes of the shots against the
  mockup: light amber/ocean/custom-250, mid-drag green 140, dark rose,
  dark custom — all faithful; sheet still fits the 392×844 viewport.
- **Harness gotchas (new).** (a) Seed localStorage ONCE per page (guard with
  a marker key): `evaluateOnNewDocument` re-runs on reload and will wipe
  what the app itself persisted, faking a persistence failure. (b) Use a
  fresh incognito context per scenario — pages in the default context share
  localStorage, so a later scenario inherits the earlier one's accent (and
  the seed marker suppresses its own seeding).
- All checks green from `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` (180/180, 5 new), `vite build`. Port 4322's stale previewer
  still serves `app/dist` live from disk — a fresh build shows through it.

**Phase 3 (2026-07-23):**

- **Three files changed.** `app/src/styles/index.css`: the two
  `[data-accent='custom']` blocks after Graphite, formulas verbatim from the
  mockup (only trailing zeros trimmed by style); in-block fallbacks
  `--hue: 250; --yb: 0` cover a stamped attribute with no engine vars — the
  engine's inline vars on `<html>` always win. The shared `[data-accent]`
  pair from Phase 1 covers Custom's hero/Add derivations untouched, as
  predicted. `app/src/lib/theme.ts`: the engine owns the accent end-to-end.
  `app/index.html`: the boot script gained a second silent-failing try block
  (attribute + `--hue`/`--yb` with the boost maths mirrored; garbage or
  out-of-range hue boots as 250; `amber` or garbage accent stamps nothing).
- **Storage:** `taxi:accent` (`amber|ocean|violet|rose|graphite|custom`;
  anything else reads as amber, and amber is NEVER stamped — Phase 1's rule,
  unit-tested) and `taxi:hue` (0–360, its own key so leaving Custom and
  returning remembers the colour; `DEFAULT_HUE = 250`, the mockup's opening
  sky blue).
- **Engine API for Phase 4:** `useAccentPreference()` → `[accent, set]`
  (discrete taps — persists + cross-fades via the existing `crossFade()`);
  `useCustomHue()` → `[hue, preview, commit]` — `previewCustomHue(h)` is the
  live drag path (stamps vars + notifies, NO fade, no storage write; also
  defensively stamps custom if somehow inactive), `commitCustomHue()`
  persists on settle (slider change/pointerup). All module-stable. Also
  exported: `yellowBoost()`, `applyAccent()`, `readStoredAccent/Hue()`,
  `ACCENT_STORAGE_KEY`, `HUE_STORAGE_KEY`, `DEFAULT_HUE`. The hue-name
  bands (`HUE_NAMES`) still live only in the mockup script — lift them in
  Phase 4.
- **Tests:** 19 new engine tests in `theme.test.ts` (boot stamping, amber
  absence, garbage fallbacks, hue round-trip incl. full restart, fade on
  discrete / none on preview, boost boundary maths incl. the circular
  wrap-around, theme × accent composition). 175/175 green; `tsc -b`,
  `eslint . --max-warnings 0`, `vite build` clean; the minified dist CSS
  keeps the `oklch(calc(...))` formulas intact.
- **Verified on the built preview** (71-check harness `verify-phase3.mjs`,
  this session's scratchpad `1416cb50…`): twin tests both themes — custom@250
  vs Ocean worst channel Δ34/255, custom@85 vs Amber worst Δ27 (`--yb` hits
  1.000); 10-hue sweep (0→355 incl. teal 175, pure blue 265, magenta 330) ×
  both themes: ramps strictly luminance-ordered, ink contrast ≥ the amber
  preset's own bar × 0.85 everywhere (light white-ink b4 worst 2.16 vs bar
  2.19; dark worst 4.57:1); no-flash proof — a MutationObserver planted at
  document_start saw `data-accent` (and `--hue`/`--yb`) already stamped the
  instant `<body>` first existed, i.e. before any paint; S6 relaunch on an
  UNSEEDED page kept custom/310; Auto + OS flip composes live with Custom
  active, attribute and vars intact both directions. Defaults: 0 differing
  pixels vs Phase 1's pre-feature `dist-base` (scratchpad `3a74d177…`,
  `serve-base.mjs` on 4323) on Today/Stats-month/sign-in, both themes.
  Eyeball passes of the shots: hue 250 reads as Ocean's twin, 85 as amber's,
  330 magenta and dark 175 teal both faithful (teal-park clash accepted per
  the plan; the Saved pill stays visibly green beside it).
- **Harness gotcha (new):** Chrome resolves `oklch()` custom-property
  colours in OKLCH space — `getComputedStyle` returns `oklch(…)` strings,
  so string-comparing against rgb literals (Phase 2's method) breaks for
  Custom. Normalise every colour through a 1×1 canvas readback (see
  `resolve()` in the harness) before comparing channels.
- **Ports:** 4322 is now ALSO held by a stale previewer (like 4321) — but it
  serves `app/dist` live from disk, so a fresh `vite build` shows through it
  without restarting anything. 4323 was used for the baseline and released.

**Phase 2 (2026-07-23):**

- **No source changed.** The straggler audit found nothing: the only hexes in TS/TSX are
  theme.ts's canvas colours (accent-independent by design), and every Phase 2 surface —
  `.cal-hero`/crumbs/cells/minis/split/day-cards, the three sheets, toast, splash, sign-in,
  error — already reads tokens or `accentVar`. Phase 1's blocks carried the whole app.
- **480 computed-style assertions green** (scratchpad `shoot-phase2.mjs`, this session's
  `1e7ef871…`), 4 presets × 2 themes: Stats month (hero amount/glow/surfaces/shadow, "here"
  crumb pill, heat-1…5 as tokens and on cells, b4/b5 day-number ink, today ring, dark b4/b5
  glow off the family's heat-5, steppers neutral), year (mini cells b1…5, mini today ring),
  day (Today tag, split bar accent + teal segs, catkey dots, card accent bars — School Run
  teal unmoved throughout), trips sheet (card bars), edit sheet (selected-chip border mix,
  chip dots, live rule — driven read-only, closed via Escape, never saved), Settings (active
  Appearance option in accent, preset pills neutral), toast (fixed meter amber in every
  accent), sign-in (brand + input focus border), splash (soft wash pulse) and error (Add
  recipes). Eyeball passes of the shots against the mockup's right phone: ramps ordered,
  inks legible, glows re-hued, teal/green/red distinguishable beside every accent.
- **Data quirk:** July 2026's month grid carries no b1 cell in the live data, so b1 was
  verified via the heat-1 token and the year view's minis (all five bins present there).
- **Defaults pixel-identical everywhere:** baseline (Phase 1's `dist-base`, port 4323) vs
  new build diffed **0 pixels** at threshold 0 on the six surfaces Phase 1 didn't cover —
  stats-year, stats-day, trips, edit, settings, sign-in — both themes (`diff-defaults.mjs`).
- **Harness gotchas for Phase 3:** (a) signed-out pages MUST use a fresh incognito browser
  context — Firebase leaves the session in IndexedDB, which no localStorage seeding can
  unset (this bit us: "Sign in" never appeared). (b) Splash and ErrorScreen cannot be held
  on screen headlessly; they were verified by injecting their exact JSX markup (pure token
  classes) into a signed-out page. (c) The toast was verified via an injected `.toast`
  probe — showing the real one needs a Firestore write, and the harness stays read-only.
- All checks green from `app/`: `tsc -b`, `eslint . --max-warnings 0`, `vitest run`
  (156/156), `vite build`. Ports 4322/4323 used and released.

**Phase 1 (2026-07-23):**

- **Everything landed in `app/src/styles/index.css` — the only file changed.** No component,
  engine or test was touched; all 156 pre-existing tests green untouched, `tsc -b`, `eslint`
  (0 warnings) and `vite build` green from `app/`.
- **New base tokens (in `@theme static`, values byte-identical to the old literals):**
  `--color-add-ink: #241703` and `--shadow-add: 0 8px 20px -8px rgba(227, 154, 0, 0.7)`;
  `.add-button` now reads them. The dark-only `.cal-cell.b4/.b5` glow is re-expressed as
  `color-mix(in srgb, var(--color-heat-5) 50%/60%, transparent)` — dark heat-5 `#f5ae17` =
  rgb(245, 174, 23), so the mixes equal the old rgba values exactly. Those were the **only**
  accent literals outside the token blocks (audited: every component uses token utilities —
  `text-amber`, `bg-amber-soft`, etc.; the only hexes in TSX are theme.ts's canvas colours).
- **Block architecture:** after the dark theme block sit (a) a shared
  `:root[data-accent]` + `:root[data-accent][data-theme='dark']` pair carrying the
  theme-split derivations common to every accent — light hero-b (26% soft into white) and
  hero shadow (accent at 26%), dark hero-a/b (accent 14%/6% into near-black) and hero shadow
  (accent 24%), plus the mockup's Add recipes (`ink = color-mix(accent 26%, #14100a)`,
  `drop = accent 65% into transparent`, keeping the app's `0 8px 20px -8px` geometry — the
  live app wins on geometry, the mockup on colour) — and (b) one `[data-accent='<name>']`
  light + `[data-accent='<name>'][data-theme='dark']` pair per preset overriding only the
  11-token family (accent/bright/soft, heat-1…5, heat-ink, glow-1/2), hexes verbatim from
  the mockup. Specificity does the work: the dark pairs (0,3,0) beat both the light pairs
  and the dark base (0,2,0) regardless of order; the shared Add/ink formulas resolve
  per-theme at use-time so one declaration serves both themes. **The Custom blocks (Phase 3)
  must set the same token set;** the shared `[data-accent]` pair already covers Custom's
  hero/Add derivations for free.
- **The engine must never stamp `data-accent="amber"`** — amber is the absence of the
  attribute; the shared `[data-accent]` block would otherwise replace amber's exact Add/hero
  literals with near-miss formula results. Phase 3 should test this.
- **How to stamp for verification:** devtools →
  `document.documentElement.dataset.accent = 'ocean'` (etc.). Headless gotcha: the shipped
  theme engine re-applies the stored theme at boot, so seed `taxi:theme` in localStorage
  rather than stamping `data-theme` manually; `data-accent` has no engine yet and stays
  stamped (harness: scratchpad `shoot-accents.mjs`, reusing the dark plan's puppeteer-core
  node_modules from the `d6b1a991…` scratchpad via junction, auth seeded read-only with its
  `seed-auth.mjs`).
- **Verified:** defaults **pixel-identical** with no attribute — Today and Stats month,
  light and dark, baseline build vs new build diffed **0 pixels** at threshold 0 (this also
  proves the glow/Add derivations reproduce amber exactly). All four presets × both themes
  on Today: 136 computed-style assertions green (hero digits/label/surfaces/shadow, resting
  + lit quick-fare pills with correct heat ink, Add gradient/ink/drop, amount rule, active
  tab + underline, focus ring, Synced pill still green) plus eyeball passes of the shots
  against the mockup; dark b4/b5 calendar glow confirmed re-hued per accent (Stats gets its
  full pass in Phase 2). Ports 4322 (vite preview) / 4323 (baseline) worked; 4321 is still
  held by an old previewer.

---

## Design intent & non-negotiables

**What the driver wants.** The driver (the user's dad) gets to make the app his: pick its
accent colour from Settings — a preset, or his very own colour from a wheel — simply, without
any way to break legibility.

**The approved answer (the mockup, exactly):**

1. **Settings grows one section: Colour**, directly under Appearance and above Quick fares. A
   single row of six discs on the recessed track: **Amber, Ocean, Violet, Rose, Graphite,
   Custom**. Each disc is painted in its own accent (per the current theme); the active one
   wears the calendar's "today" ring, drawn in the current accent. Tapping a disc re-tints the
   whole app with the existing ~380ms theme cross-fade.
2. **An accent is a family, not a colour.** Each preset overrides the full accent family in
   both themes: accent, bright, soft wash, the five heat-ramp steps, the heat ink, the two
   glows, the hero surfaces and shadow, the Add button's art. Every family copies the amber
   family's lightness ladder, so the Stats quartile bins stay ordered and legible in every
   accent.
3. **Custom is a hue slider, not a colour picker.** Tapping the Custom disc (a small hue wheel)
   unfolds a single slider beneath the row — "Your colour", with a live colour name (Sky blue,
   Gold, Violet…) shown in the accent. Hue is the **only** input: every token is an OKLCH
   formula locking the presets' lightness/chroma ladder, so no position on the wheel can
   produce an illegible app. Near-yellow hues lift the ladder toward amber's (the "yellow
   boost" — yellow must stay light to stay yellow); cool hues use the ladder the other presets
   share. Once Custom is active its disc shows the chosen colour, ringed like the others.
4. **The app is the preview.** While the slider is dragged the tokens update live under the
   finger with **no cross-fade**; hero, glow, quick fares, calendar, tab underline all follow
   in real time. Selecting Custom (or any preset) by tap gets the fade.
5. **What re-tints:** the hero (digits, label, glow, card surfaces, border, shadow), the amount
   rule, quick-fare pills and their lit state, the Add button, the active tab underline, the
   breadcrumb "here" pill, the Stats hero amount and steppers' accent notes, the whole heat
   ramp and its dark-only glow, the "today" ring, the amber-soft washes, focus rings, the
   Standard Fare category accent (it is the accent token).
6. **What never moves:** backgrounds, panels, ink, lines, elevation, delete-red, success-green
   and the Synced pill, School Run's teal (dots, chips, split bar), the toast (the
   `--color-meter-*` family stays amber — it is the taxi-meter identity), the PWA manifest
   colours, and both no-accent defaults.
7. **One choice drives both themes.** The stored accent (and Custom's hue) applies its light
   family in light and its dark family in dark; there is nothing to keep in sync.
8. **No flash of the wrong accent at launch.** The choice is applied to the document before
   first paint by the same inline boot script that stamps the theme.

**Non-negotiable (must survive unchanged in every accent):**

- Every existing behaviour and animation: count-up reveal, hero glow breathe/drift, add flash
  (stays green), toasts, sheet choreography, swipe-to-delete, ripples, reduced-motion guard.
- All aria-labels and test-asserted copy, exactly.
- The Settings sheet's existing sections (Appearance, Quick fares, Account) and their
  behaviour; Colour is inserted between Appearance and Quick fares, matching the mockup.
- **Default stays Taxi Amber.** Until the driver taps a swatch, nothing looks different in
  either theme. (Record in Hand-off Notes if the user asks for a different default.)
- There is deliberately **no teal or green preset** (School Run and success must stay
  distinguishable). The Custom wheel is **not** banded — the driver may park it near teal or
  green; that clash is cosmetic and accepted (his phone, his call).

---

## Visual source of truth

`docs/accent-themes-mockup.html` — approved by the user in this exact state (five presets, all
kept, plus Custom with the hue slider). It uses the app's real light and dark tokens verbatim
as its base and defines each accent as a parallel family block; its palette strip documents
every family. **The values to lift:**

**Preset families — light theme** (accent / bright / soft, then heat-1…5; heat-ink is white for
all light presets; glows are the bright colour at ~0.22 / ~0.12 alpha, per the mockup):

| Preset | accent | bright | soft | heat-1…5 |
|---|---|---|---|---|
| Taxi Amber (base, unchanged) | `#D99400` | `#FFC02A` | `#FBEECB` | `#FAF0D6 #F5DEA3 #EDC367 #E0A52E #B77C00` |
| Ocean | `#1878C8` | `#4AA3EE` | `#DCEBFA` | `#E5F0FA #C2DDF5 #8FC0EA #4292D8 #145E9E` |
| Violet | `#7A4BD6` | `#9E77EC` | `#ECE4FB` | `#F0EBFA #DCCEF6 #BFA2EC #9A6BDE #6F3AB2` |
| Rose | `#D23369` | `#F0669A` | `#FBDFE9` | `#FAE9EF #F6C8D8 #EC93B4 #DB5586 #A61A4E` |
| Graphite | `#48657F` | `#7B94AB` | `#E4EAEF` | `#EDF0F3 #D7DEE5 #B6C2CE #8AA0B4 #51677D` |

**Preset families — dark theme** (heat-ink is a near-black tinted in the accent's hue, per
preset below; glows at ~0.28 / ~0.13 alpha):

| Preset | accent | bright | soft | heat-1…5 | heat-ink |
|---|---|---|---|---|---|
| Taxi Amber (base, unchanged) | `#FFAE1F` | `#FFCB52` | `#33270D` | `#2B2211 #4A3910 #7A5910 #B5820D #F5AE17` | `#1A1409` |
| Ocean | `#4FA8F5` | `#82C4FF` | `#0E2536` | `#101E2B #143650 #175A86 #2383C4 #5EB2F7` | `#081824` |
| Violet | `#A683F7` | `#C3A9FF` | `#251538` | `#1B1229 #2F1F4C #482F78 #6B48B4 #A17DF2` | `#140C22` |
| Rose | `#F76898` | `#FF9DBE` | `#33101C` | `#29111A #4C1A2E #7C264B #BB3A6F #F45E93` | `#200A12` |
| Graphite | `#9DB4CA` | `#C0D2E2` | `#1C2530` | `#151A20 #242E38 #3A4A5A #5F7A93 #9FB9D0` | `#0D1319` |

**Hero surfaces and shadow, per accent block** (the mockup's recipes — the base amber theme
keeps its exact current literals; only non-amber blocks use these derivations so default pixels
never move):

- Light: hero-a stays white; hero-b = a ~26% mix of the accent's soft into white; hero shadow's
  colour glow = the accent at ~26% alpha-mix over transparent.
- Dark: hero-a = ~14% accent into `#17130C`-class near-black; hero-b = ~6%; hero shadow glow =
  accent at ~24% mix. (Exact recipes are in the mockup source; match its rendered result.)
- The hero border already derives (`color-mix` of `--color-amber` into `--color-line`) and
  follows automatically.

**Custom — the OKLCH formula families.** Two variables: `--hue` (0–360) and `--yb` (0–1, the
yellow boost, computed as `exp(-(d/45)²)` where `d` is the circular hue distance from 85°). The
full formula set — per-token lightness/chroma, with the boost terms — is in the mockup source
(`[data-accent="custom"]` blocks) and was extracted numerically from the shipped amber family;
**lift it verbatim**. Key facts: light heat-ink is fixed white; dark heat-ink is
`oklch(0.17 0.03 hue)`; glows are the accent formulas with the mockup's alphas; out-of-gamut
chroma at extreme hues is left to browser gamut mapping (lightness and hue hold, chroma clips).
`oklch()` requires Safari 15.4+/Chrome 111+ — fine for the driver's phone; on anything older
the custom block simply doesn't parse and the app falls back to the amber base tokens, which is
the correct failure.

**Validation anchor:** Custom at hue ≈ 250 must be a near-twin of the Ocean preset (the "twin
test"), and near hue ≈ 85 must land close to Taxi Amber. Both were verified in the approved
mockup.

The mockup's phone frame is 800px tall; real devices differ. Fit the real viewport, not the
frame. Where the mockup and the live app disagree on anything **other than colour** (spacing,
copy, order), the live app wins — this feature changes colours only, plus the one new Settings
section.

---

## What changes, by zone (no code here)

**Zone A — token architecture (`app/src/styles/index.css`).**

- The `@theme static` block and the `:root[data-theme='dark']` block stay the amber source of
  truth, **byte-for-byte untouched** where possible. Each preset lands as a pair of plain CSS
  override blocks scoped to a `data-accent` attribute on the document root (one per theme,
  mirroring how dark scopes under `data-theme`), overriding only the accent family. Custom is
  one more pair whose values are the OKLCH formulas of `--hue`/`--yb`.
- **Derivation sweep first** (this is the only edit near default pixels — be surgical): the few
  remaining accent literals that would not follow a re-tint must become token-driven. Known
  list: the dark-only calendar cell glow (`.cal-cell.b4/.b5` box-shadows hard-code the amber
  rgba — re-express as `color-mix` of `var(--color-heat-5)` at 50%/60% into transparent, which
  reproduces the current values **exactly**); the Add button's ink (`#241703`) and amber drop
  shadow (new tokens, base values identical to today, overridden per accent block with the
  mockup's recipes). Audit for any others (grep the stylesheet for accent-coloured hex/rgba
  outside the token blocks); elevation/black shadows and the green/red/teal families are out of
  scope. Where a derivation cannot reproduce the current amber output exactly, keep the literal
  in the base and override per accent block instead — default pixels win over elegance.
- The accent family a block overrides (~15 tokens per theme): `--color-amber`,
  `--color-amber-bright`, `--color-amber-soft`, `--color-heat-1…5`, `--color-heat-ink`,
  `--color-glow-1/2`, `--color-hero-a/b`, `--shadow-hero`, plus the new Add-button tokens.
  Everything already derived from these (`--color-hero-line`, `--color-qf-on-pound`, crumb
  pills, focus ring, meter symbol, qf pound signs, the amount rule) follows for free — verify,
  don't duplicate.
- `--color-meter-*` (the toast) is **fixed in every accent** — deliberate, the taxi-meter
  identity. Record it; revisit only if the user objects on device.

**Zone B — the theme engine (`app/src/lib/theme.ts`).**

- Extend the existing module (do not create a parallel one — and note `app/src/lib/accent.ts`
  is the *category* accent helper, unrelated; leave it alone): an accent preference
  (`amber | ocean | violet | rose | graphite | custom`) plus a stored hue for Custom.
  Suggested storage: `taxi:accent` and `taxi:hue` in localStorage beside `taxi:theme` — hue
  kept separately so switching away from Custom and back remembers his colour. Anything
  missing or unreadable means Amber.
- Applying: stamp `data-accent` on `<html>` (absent for Amber), and for Custom also set the
  `--hue`/`--yb` inline custom properties on the root (the engine owns the yellow-boost
  maths). Reuse the existing cross-fade for discrete switches; expose a **live** path (no
  fade) for slider drags, persisting on settle rather than every frame. A hook mirroring
  `useThemePreference()` for the Settings sheet.
- The theme-colour meta and canvas are accent-independent (backgrounds never move) — no meta
  work.

**Zone C — the no-flash boot (`app/index.html`).**

- Extend the existing inline script: read the accent (and hue), stamp `data-accent` and the
  custom properties before first paint. Same constraints as before: dependency-free,
  silent-failing, must survive `vite build` into the precached `dist/index.html`. `Math.exp`
  is available inline for the boost.

**Zone D — the Settings sheet (`app/src/features/settings/SettingsSheet.tsx`).**

- New **Colour** section between Appearance and Quick fares: section label, then the six-disc
  swatch row on the recessed track (`.theme-seg`-family styling per the mockup: discs painted
  in their own accent per theme via CSS, active disc ringed in the current accent,
  `aria-pressed` semantics, accessible names Amber/Ocean/Violet/Rose/Graphite/Custom). Below
  it the collapsible hue panel (the app's grid-rows reveal pattern): "Your colour" label, live
  colour-name readout, the rainbow-track range input with the accent-coloured thumb,
  `aria-label` on the slider. Open only while Custom is active.
- List view only — the preset editor drill-in is untouched.

**Zone E — components (verify, not edit).**

- Nothing in `Meter`, `Keypad`, `QuickFares`, `TabBar`, `StatsCalendar`, `AmountRule`,
  `CategoryChips`, `TripsSheet`, `TripEditSheet`, `Splash`, `SignInScreen` or `ErrorScreen`
  should need touching — they read tokens. This zone is the on-screen checklist per accent.
  Note: Standard Fare's category accent resolves to the amber token via `accentVar`, so lit
  chips, accent bars and the amount rule follow the chosen accent automatically — that is the
  mockup's behaviour, not a bug. School Run stays teal.

**Zone F — tests.**

- Engine tests: accent persistence round-trip and the Amber default on garbage; attribute
  stamping (absent for Amber); custom hue → `--hue`/`--yb` stamping and the boost maths
  (boundary hues); switching away from Custom and back remembers the hue; discrete switch
  fades, drag path doesn't. Settings tests: the Colour row renders six options, reflects the
  stored choice, switches on tap; the hue panel opens only for Custom. Existing tests must
  stay green untouched — if one breaks, a default changed, which is a bug per the golden
  rules. (Gotcha from the dark plan: under Node 26, vitest's jsdom `localStorage` is undefined
  — stub it as `theme.test.ts` does.)

**Unchanged (verify, do not edit for its own sake):** the data layer, auth, selection logic,
the Today frame, the theme engine's Light/Dark/Auto behaviour, the manifest, the service
worker.

---

## Phase 1 — Accent groundwork: literals to derivations + the four preset blocks (Today)

**Goal:** the token architecture exists and the **Today tab** (plus shared chrome: canvas,
header, tab bar) is faithful in all four non-amber presets, both themes. No engine persistence,
no UI — verification is by stamping `data-accent` manually (devtools). Ship state: with no
attribute, both themes are pixel-identical to today. No git, no deploy.

**Scope (in):** Zone A in full (the derivation sweep + all eight preset blocks — the family is
one job, do it once), Zone E for the Today tab's components, and enough of Zone B to stamp the
attribute for verification.

**Scope (out):** Custom (Phase 3); persistence, boot script, Settings UI (Phases 3–4); Stats/
sheets/pre-auth verification (Phase 2); deploy; git.

**Acceptance criteria:**

- With `data-accent` stamped to each preset, in both themes: the Today tab matches the mockup's
  left phone — hero digits/label/glow/border/surfaces/shadow, amount rule, quick-fare pills and
  the lit-state fill with correct ink, Add button gradient + ink + drop, active tab underline,
  focus rings — all in the preset's family; Synced pill, School Run seg, ink and surfaces
  unmoved.
- With no attribute: both themes pixel-identical to the pre-change build (visual diff, the
  dark plan's Phase 1 method).
- The dark calendar-glow and Add-button derivations reproduce today's amber output exactly.
- No accent-coloured literal remains outside the token blocks that would need to vary.
- All checks green from `app/` with zero warnings; no test needed changing.

**Definition of done:** four presets faithful on Today, defaults untouched, checks green.
Update Status and Hand-off Notes (token names added, how to stamp, any recipe decisions), then
stop.

---

## Phase 2 — Presets across Stats, sheets and pre-auth; every preset faithful app-wide

**Goal:** every remaining surface is faithful in all four presets, both themes: the Stats tab
(hero block, calendar at all three zoom levels, the re-hued heat ramp with ordered bins, the
dark-only glow now in the accent's colour, day view split/cards), the trips/edit/Settings
sheets, toast (unchanged amber — verify legibility beside each accent), splash, sign-in and
error screens. No git, no deploy.

**Scope (in):** Zone A stragglers found on these surfaces, Zone E for the remaining components.

**Scope (out):** Custom (Phase 3); persistence/UI (Phases 3–4); deploy; git.

**Acceptance criteria:**

- Stats in each preset × theme matches the mockup's right phone: five ordered heat steps, day
  numbers legible on b4/b5 (light: white ink; dark: the preset's tinted near-black), today's
  ring in the accent, dark-only b4/b5 glow derived from the preset's heat-5, teal School Run
  dots and split-bar segment unmoved and distinguishable, breadcrumb "here" pill and hero
  amount in the accent.
- Sheets, toast, splash, sign-in and error screens correct per accent; destructive reds and
  the green flash unmoved.
- Defaults still pixel-identical everywhere. All checks green with zero warnings.

**Definition of done:** the entire app is faithful in all five accents (attribute-stamped),
both themes. Update Status and Hand-off Notes (any contrast adjustments per preset), then stop.

---

## Phase 3 — Custom: the OKLCH formula block + engine (hue storage, boot, live vars)

**Goal:** Custom exists end-to-end below the UI: the formula block renders any hue as a
faithful family in both themes, the engine owns accent + hue persistence and stamping (fade on
discrete switch, live path for drags), and launch applies the stored accent before first paint.
No Settings UI yet — verification by driving the engine from devtools. No git, no deploy.

**Scope (in):** the `[data-accent="custom"]` formula blocks (lift the mockup's verbatim), Zone
B complete, Zone C, Zone F's engine tests.

**Scope (out):** the Settings UI (Phase 4); deploy; git.

**Acceptance criteria:**

- The twin test: Custom at hue ≈ 250 is a near-twin of Ocean on every surface, both themes;
  hue ≈ 85 lands close to Amber (the boost visibly lifting the ladder through gold).
- A sweep of hues (including pure blue ≈ 265, magenta ≈ 330, the teal band ≈ 175) keeps the
  heat ramp ordered and all inks legible in both themes; extreme hues may soften (gamut
  mapping) but never break.
- Accent and hue survive reload and full restart; cold launch of the built preview shows no
  flash of amber before a stored accent (verify like the dark plan's no-flash criterion);
  Amber stored or nothing stored leaves the document attribute-free.
- Theme switching (Light/Dark/Auto, live OS flips) composes with every accent including
  Custom; the cross-fade fires on discrete accent switches and not on the live path.
- Engine tests green; every pre-existing test green untouched. All checks green with zero
  warnings.

**Definition of done:** any hue faithful, persistence + boot done, engine tested. Update Status
and Hand-off Notes (storage keys, boost maths location, twin-test evidence), then stop.

---

## Phase 4 — The Colour control: Settings UI, swatches, hue slider, persistence, tests

**Goal:** the feature becomes real for the driver: the Colour row in Settings switches accents
with the cross-fade, Custom unfolds the hue slider, dragging re-tints the app live under his
finger, and the choice sticks. No git, no deploy.

**Scope (in):** Zone D complete, the remaining Zone F Settings tests.

**Scope (out):** deploy; git.

**Acceptance criteria:**

- Settings shows Colour between Appearance and Quick fares exactly as the mockup: six discs,
  each painted in its own accent per the current theme; active disc ringed in the current
  accent; tapping melts the whole app (~380ms), skipped under reduced motion.
- The Custom disc shows the wheel until active, then the chosen colour; the hue panel unfolds
  beneath the row only while Custom is active (grid-rows reveal), with the "Your colour" label
  and live colour name in the accent.
- Dragging the slider re-tints both themes' token output live with **no** fade and no jank;
  release persists; the name readout tracks the bands from the mockup.
- Keyboard and screen-reader pass: discs are buttons with accessible names and `aria-pressed`;
  the slider is reachable, labelled, and arrow keys re-tint live.
- Reduced motion: taps switch instantly (no fade class), the reveal snaps, dragging still
  re-tints (it is user-driven, not an animation).
- All new tests green; every pre-existing test green untouched (the Settings sheet gaining a
  section is this feature's one sanctioned layout change, mirroring how Appearance landed).
  All checks green with zero warnings.

**Definition of done:** the control shipped end-to-end on the built preview. Update Status and
Hand-off Notes (component/class names, any a11y decisions), then stop.

---

## Phase 5 — Verify and deploy

**Goal:** prove every accent is complete and non-regressing, then get it onto the live app the
driver uses.

**Scope (in):**

- Full interaction regression **in at least default amber and one non-amber accent, both
  themes** (the dark plan's Phase 4 list: the entire Today loop, Stats at all three zoom
  levels with day stepping, Settings including the quick-fare editor and sign out, offline
  add + reconnect, keyboard-only pass, reduced-motion pass), plus a visual sweep of **every**
  preset and a Custom hue in both themes against the mockup.
- Accent-specific checks: no flash at cold launch with a stored accent (built preview);
  defaults visually identical to the pre-feature build (the dark plan's baseline-worktree
  diff method); accent × theme composition including Auto's live OS flip mid-session;
  the twin test once more on the built app.
- All automated checks green from `app/`.
- **Deploy to the live host** — Firebase Hosting (`taxi-tracker-70f05`,
  `https://taxi-tracker-70f05.web.app`), non-interactively with the service account and an
  **absolute** credentials path (see `TODAY_ONE_SCREEN_PLAN.md` / `DARK_MODE_PLAN.md` Phase 4
  notes for the exact invocation and the harness gotchas — ports, auth seeding, the no-uid
  cleanup rule). Confirm with the user this is still the live URL before deploying.
- On-device check, ideally on the driver's phone: pick a preset, restart the PWA, confirm no
  flash and legibility; drag Custom and confirm the live re-tint feels smooth on real
  hardware.

**Scope (out):** git and the PR (Phase 6).

**Acceptance criteria:** regression passes, every accent visually signed off in both themes,
defaults identical to pre-feature, deployed to the confirmed live host, correct on a real
device, all checks green.

**Definition of done:** verified and live. Update Status and Hand-off Notes (deploy result,
on-device outcome), then stop.

---

## Phase 6 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is
the **only** phase that touches git.

**First, check the branch and PR situation (it may have moved — do not assume):**

- At plan time the working branch was `feat/stats-hero` (PR #18, awaiting merge) and PR #17
  (dark mode) was also awaiting merge. Determine the correct base with `git`/`gh` so the PR
  shows a **clean diff of only this change** — if #17/#18 are merged, branch off `main`;
  if not, branch off the latest unmerged feature branch and retarget after it merges (or
  wait — ask the user). `gh` is authenticated as **Protonicwave**; the repo is
  `https://github.com/Protonicwave/taxi-tracker`.
- Create a branch such as `feat/accent-themes`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. The working tree carries
  files that must **not** be committed: `daily_logs.csv`, `daily_log.csv`, everything under
  `migration/` not already tracked, `run.bat`, `run-prod.bat`, and the loose images
  (`calendar.PNG`, `circle.PNG`, `click.PNG`, `error.PNG`, `icon.jpeg`, `same.PNG`,
  `table.PNG`, `timing.PNG`, `work.PNG`). Verify `app/.env` and
  `migration/serviceAccountKey.json` stay ignored (`git check-ignore`). The staged diff must
  contain **only** the in-scope app files, `docs/accent-themes-mockup.html`, and this plan
  doc.
- Commit with a clear message in UK English plus the repo's standard co-author trailer.
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** Add a choice of accent colours
>
> Settings has a new Colour row under Appearance. There are five ready-made colours: the
> original amber, a blue, a violet, a rose and a quiet grey. There is also a Custom option
> with a slider, so any colour on the wheel can be chosen. Dragging the slider recolours the
> app live, and the choice is remembered on the phone.
>
> Picking a colour re-tints the accents everywhere: the big total and its glow, the quick fare
> buttons, the Add button and the Stats calendar. The calendar shading is built separately for
> each colour so the busiest days always stand out and the numbers stay easy to read, in both
> light and dark mode.
>
> The rest of the app does not move. Backgrounds, text, the red delete, the green saved tick
> and the School Run colour stay as they are. The colour is applied before the app draws, so
> there is no flash of the wrong colour when it opens.
>
> Nothing changes about how trips are stored, added, edited or deleted. With nothing chosen
> the app looks exactly as it does today. No secrets are committed.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- The PR description follows the rules above (UK English, zero em-dashes, succinct, plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and
Hand-off Notes with the PR URL, then stop.

---

## Reference

- **Mockup / visual source of truth:** `docs/accent-themes-mockup.html` (approved state: five
  presets all kept, Custom hue slider with live drag and the yellow boost). Its palette strip
  documents every preset family; its `[data-accent="custom"]` CSS blocks hold the OKLCH
  formulas to lift verbatim; its script holds the boost maths and the hue-name bands.
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, deploy notes);
  `DARK_MODE_PLAN.md` (the theme engine, token override architecture, no-flash boot,
  baseline-diff and headless-verification methods — this feature is that architecture,
  extended); `CALENDAR_STATS_PLAN.md` (heat ramp + calendar states); `QUICK_FARES_PLAN.md`
  (the Settings sheet being extended).
- **Files at the centre of this change:** `app/src/styles/index.css`,
  `app/src/lib/theme.ts`, `app/index.html`,
  `app/src/features/settings/SettingsSheet.tsx`, plus verification across `Meter`, `Keypad`,
  `QuickFares`, `TabBar`, `StatsCalendar`, `TripsSheet`, `TripEditSheet`, `Toast`, `Splash`,
  `SignInScreen`, `ErrorScreen` and their tests. Note `app/src/lib/accent.ts` is the
  *category* accent helper — unrelated, leave it alone.
- **Relevant memories:** `accent-themes-mockup` (the brainstorm decisions), the dark plan's
  Hand-off Notes (harness gotchas: ports, auth seeding, jsdom localStorage under Node 26,
  transactions carry no `uid`).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Hosting:** Firebase Hosting (`taxi-tracker-70f05`, `https://taxi-tracker-70f05.web.app`),
  service-account non-interactive deploy (absolute credentials path). Confirm with the user
  before deploying.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 6.
