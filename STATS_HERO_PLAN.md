# Stats Hero: Implementation Plan

A focused plan to make **the period total the hero of the Stats tab** and to make the year and
month views **fit one phone screen** — an exact replica of the approved mockup, relative to the
codebase. Today both zoom levels spend three rows saying "where you are" (the level heading, the
breadcrumb, and a whole row for two ‹ › steppers) while the headline figure is typeset as a grey
caption, and both scroll on a phone because of it. The fix for "not premium" and "doesn't fit"
is the same move: those three rows collapse into **one hero block, identical at every zoom
level** — breadcrumb above, the total big / amber / counted-up on the Today tab's re-lit hero
surface, steppers flanking it, the day-rate beneath. Only the number, the crumb and the grid
below change as you zoom; the screen stops rearranging. Each phase is designed to be executed
in a **separate chat session**. This document is the single source of truth for progress and
hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`) and its follow-ups — most
relevantly `CALENDAR_STATS_PLAN.md` (PR #15, the zoomable calendar this restyles),
`HERO_COUNTUP_PLAN.md` (the reveal/count-up machinery this reuses), `TODAY_ONE_SCREEN_PLAN.md`
(PR #16, the one-screen frame pattern this borrows) and `DARK_MODE_PLAN.md` (PR #17, the token
set — including the hero surface tokens — this leans on). Read those for background if you are
new.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase:
   **Design intent & non-negotiables**, **Visual source of truth**, and **What changes, by zone
   (no code here)**. Also read the parent `IMPLEMENTATION_PLAN.md` sections **Engineering
   Standards** and **Visual Source of Truth** — the same bar applies here.
4. Open the approved mockup, `docs/month-hero-mockup.html`, in a browser. That is the exact
   target. It is live: it lands on the year level, a tap on a mini month zooms in, the `2026`
   crumb zooms out, ‹ › flick months, and the hero counts up. Match it, relative to the
   codebase.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with
   anything the next session needs (decisions, deviations, gotchas, final file/class names),
   and save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **The calendar's brain does not change.** `calendarSelection.ts` (bins, summaries, bounds,
  clamps) and every navigation behaviour (which taps zoom where, which steppers clamp when) are
  untouched. This is a presentation redesign of the chrome *around* the grids; the grids
  themselves keep their cells, shading, states and tap targets.
- **Both themes, one bar.** Unlike the dark-mode plan, this feature *is allowed* to change the
  light theme — it is a layout redesign and both themes move together. Everything styles
  through the existing semantic tokens (the hero surface tokens `--color-hero-a/-b`,
  `--color-hero-line`, `--shadow-hero`, the glow pair, and the rest) so each theme derives its
  own hero for free. No raw hex in components. Verify every change in **both** themes.
- **The Today tab does not change.** Its frame, hero, console and tests stay untouched. The
  only file shared with Today that may change is `AuthedApp.tsx` (the tab wrapper's Stats
  branch) and `index.css` (Stats-scoped classes).
- **Count-up reuses the existing machinery** (`useCountUp` + `RevealProvider`), exactly as the
  Today hero does: one first-appearance reveal per session, the quicker on-change tick for
  zooms and flicks, reduced motion snaps. No new animation system.
- Copy stays in plain UK English and amounts stay in pounds. Test-asserted copy may change only
  where this plan explicitly retires or moves a line — update the test with it.
- No new dependency. Keep the app fully working and all checks green at every phase boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on this machine).

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | The hero block, swapped in at the month level | DONE |
| 2 | The year level, and day-level continuity | DONE |
| 3 | One screen: the Stats frame | DONE |
| 4 | Verify and deploy | DONE |
| 5 | Commit and PR | DONE |

**Last updated:** 2026-07-23 (Phase 5 complete — committed and on PR #18; all phases done).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 5 (2026-07-23):**

- **PR:** https://github.com/Protonicwave/taxi-tracker/pull/18 — title and description as
  written in this plan, targeting `main`. CI green (`build_and_preview` and `Deploy Preview`
  both pass).
- **Base:** PR #17 (`feat/dark-mode`) was already **merged** at commit time, so
  `feat/stats-hero` was branched straight off the fetched `origin/main` (which includes #17)
  — clean diff, no retarget needed.
- **Commit `f098f57`:** exactly seven files — the five in-scope app files (`AuthedApp.tsx`,
  `StatsCalendar.tsx`, `StatsScreen.tsx`, `StatsScreen.test.tsx`, `index.css`),
  `docs/month-hero-mockup.html` and this plan. All excluded working-tree files (CSVs,
  migration scripts, bat files, loose images) left unstaged; `app/.env` and
  `migration/serviceAccountKey.json` confirmed ignored via `git check-ignore`. This status
  update was committed as a follow-up docs commit on the same branch.
- **Outstanding for the user:** merge PR #18, and the on-device pass on the driver's phone
  at https://taxi-tracker-70f05.web.app (already deployed in Phase 4).

**Phase 4 (2026-07-23):**

- **All automated checks green** from `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` **156/156**, `vite build` (PWA precache 20 entries).
- **Full Stats interaction regression: 90/90 in both themes** (scratchpad
  `stats-regress.mjs`, production preview on port **4327** — 4321–4326 are all held by
  leftover previewers; this session's was stopped after the run). Read-only against
  Firestore: no writes, nothing to clean up. Proven per theme at 390×760: lands on
  `2026 › July`; first-visit reveal sweeps from below with live pennies (12–14 distinct
  pence values sampled) and does **not** replay on a tab switch; month flicks re-count
  with the 420ms tick (mid-flight values captured) and cross the year boundary both ways
  (`2025 › December` and back), › re-clamping at the current month; year level: single
  crumb, ‹ enabled / › disabled at 2026, 2025 shows £49,232.00, ‹ clamps at earliest
  data (**2025 is the earliest year**), mini zooms into July; hero rect byte-identical
  across month/year/day and all flicks; day level: `Thu 23` with the live ● Today tag,
  `9 trips`, › disabled at today, split day (Jul 22), single-category day (Jul 18) and
  day off (Jul 19) all found by walking ‹, day steps cross the June/July boundary both
  ways; keyboard-only Tab reaches crumbs → steppers → cells with visible 2px rings
  (dark `rgb(255,174,31)`, light `rgb(217,148,0)`) and Enter opens the day;
  reduced-motion pages snap on landing and on flicks.
- **One-screen geometry re-verified: 133/134** (`frame-check.mjs` rerun against 4327):
  dark + light × 360×740 / 390×760 / 412×915 / 430×932 — zero page scroll at month and
  year, tab bar pinned, cells square, grid centred and clear of the bar, hero 128px at
  every level, day level page-still with the list scrolling internally, 360×520 guard
  scrolls with squares intact, Today smoke passes bar the known check. The 134th is the
  **pre-existing** Today 12px overflow at 390×760 (proven identical on the live app in
  Phase 3 — not a regression).
- **Visual pass:** app shots match the mockup's anatomy at month and year in dark
  (hero surface, lamp, crumb pills, amber total with riding pence, flanking steppers,
  small-caps sub-line, untouched grid); light derives correctly from tokens; day level
  carries the identical hero in both themes. Note the app **correctly diverges** from
  the mockup where the plan says it must: live totals win (July £2,912.80 vs the
  mockup's staged June), and the year grid fits clear of the tab bar (the mockup's own
  frame bleeds Oct–Dec, documented in Phase 3's notes). Shots in this session's
  scratchpad `shots/` (`p4-*`, `mockup-*`, plus frame-check's `month/year/day-*`).
- **Deployed** with the service account (absolute credentials path,
  `GOOGLE_APPLICATION_CREDENTIALS`) via `npx firebase-tools deploy --only hosting
  --project taxi-tracker-70f05 --non-interactive` from the repo root; release complete
  and the live URL serves the verified bundle (`index-xIXj8uw4.js` matches `app/dist`).
  The user confirmed https://taxi-tracker-70f05.web.app is still the live host.
- **Harness notes:** auth re-seeded with `seed-auth.mjs` (copy in this session's
  scratchpad) and `auth-seed.json` deleted after the run — re-seed if Phase 5 needs the
  browser. The month crumb label is the month name alone (`July`, no year) — `date.ts`'s
  `formatMonthLong` comment sits above a different formatter; day-cell aria-labels are
  therefore `Open 1 July`. **Outstanding for the user:** an on-device pass on the
  driver's phone at https://taxi-tracker-70f05.web.app (the installed PWA picks the new
  version up after the service worker updates), then Phase 5 (commit + PR — note PR #17
  may still be unmerged; check first).

**Phase 3 (2026-07-23):**

- **The frame:** new `.stats-frame` in `index.css`, a twin of `.today-frame` (flex column,
  same `calc(59px + max(24px, env(safe-area-inset-bottom)))` bottom pad) kept as a separate
  class so each tab owns its frame; `AuthedApp.tsx`'s wrapper swaps `pb-[96px]` for it on the
  Stats branch. The Today branch's class strings are unchanged — Today is byte-identical.
- **The stage is now three variants.** Base `.cal-stage` (month): `flex: 1 0 auto` +
  `justify-content: center` + `margin-top: 6px` — fills the leftover height, centres the grid,
  refuses to shrink below it, so a short viewport scrolls the page (the guard).
  `.cal-stage.day`: may shrink (`min-height: 0`), top-aligned, no margin; `.cal-day-cards` got
  `overflow-y: auto`, `min-height: 84px`, `overscroll-behavior: contain`, and `.cal-day-card`
  got **`flex-shrink: 0`** — without it the height-capped list *compressed the cards* (times
  clipped mid-glyph) instead of scrolling; caught on screenshots, invisible to the DOM checks.
  `.cal-stage.year`: `container-type: size` + `min-height: 450px` floor (the keypad-tray
  guard pattern). `.cal-grid` lost `flex: 1` / `align-content: space-evenly` / `margin-top`
  (natural height, centred, never stretched); `.cal-year` lost `margin-top` and its row gap
  went 10px → 8px (the mockup's value). `min-height: 460px` is gone.
- **The mockup's year level does not fit its own frame — measured, not assumed.** At its hard
  390×760 the approved mockup's year grid (522px) overflows its centre zone (482px): it bleeds
  14px up *under the hero* (MAR's name hidden) and 10px under the frosted tab bar, with
  Oct/Nov/Dec's lower rows swallowed. "The fit is proven" is true of the month level only. The
  app must not copy that (acceptance: nothing clipped, zero scroll), so `.cal-year` narrows on
  short viewports instead: `width: min(100%, calc((100cqh - 186px) / 1.1))`, centred — the
  grid's height is linear in its width (constants documented at the rule; 186px sized for a
  worst-case all-six-week-row year), so cells shrink but stay square and everything stays
  visible. On tall viewports (≳844px) the cap exceeds 100% and the grid is exactly as shipped;
  at 390×760 minis are ~8px-cell but complete. Container units fall back to viewport units
  where unsupported, which resolves past 100% — the shipped full-width layout.
- **Header:** "Earnings overview" removed from `StatsScreen.tsx` (test asserts its absence);
  loading/error states centre via `my-auto` in the frame.
- **Today's 12px overflow at 390×760 is pre-existing** — proven by running the same smoke
  against the live deployed app (also 12px; 0px at 390×844 on both). It is Today's own
  short-viewport guard, not a Phase 3 regression.
- **Verified headlessly, 133/134 checks** (the 134th is that pre-existing Today guard):
  dark + light × 360×740 / 390×760 / 412×915 / 430×932 — zero page scroll at month and year,
  tab bar pinned, cells square (42.0–52.0px, exact), grid centred (gaps equal to the pixel)
  and clear of the bar, hero byte-stable at 128px across levels, day page-still with the list
  scrolling internally (161–181px at short viewports, 0 where it fits), sub-line retired;
  guard check at 360×520 scrolls the page with squares intact. Screenshots in this session's
  scratchpad `shots/` (month/year/day, both themes) plus `mockup-year.png` documenting the
  mockup's own year-level bleed. All green from `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` **156/156**, `vite build`.
- **Harness notes:** preview ran on port **4326** (4321 still held); auth seeded with
  `seed-auth.mjs` (a copy now also sits in this session's scratchpad) and **every**
  `auth-seed.json` (this session's plus the stale ones in the two older scratchpads) was
  deleted after the run — re-run `seed-auth.mjs` in Phase 4.

**Phase 2 (2026-07-23):**

- **The hero was lifted out of the levels.** The per-level `<CalendarHero>` renders of Phase 1
  turned out to remount the hero on every zoom (YearLevel/MonthLevel/DayLevel are different
  component types, so React tears the whole subtree down), which reset `useCountUp` and made
  zooms **snap** instead of playing the 420ms tick — caught by the headless pass, invisible to
  Phase 1's month-flick checks. Fix: `StatsCalendar` now renders **one** `CalendarHero` at a
  stable position and a `buildLevel(calendar, view, setView)` helper returns
  `{ hero: CalendarHeroProps, body }` per level; the old level components slimmed to pure
  bodies (`YearBody`, `MonthBody` — takes `monthName` for the cells' aria-labels — and
  `DayBody`). The hero's DOM persists across zooms, so stillness is structural and the
  on-change tick plays level-to-level. Navigation handlers moved verbatim into `buildLevel`;
  `calendarSelection.ts` and its test untouched.
- **Day level:** the hero carries the day total, day steppers and the trips count
  (`9 trips` / `no fares`) as the supporting line, with the live `● Today` tag beside it
  inside `.cal-hero-sub`. Old `LevelHeading`, `TotalsLine`, `.cal-steppers` row,
  `.cal-day-hero/-mid/-amt/-sub` all deleted (markup and styles); split bar, legend, cards
  and day-off note render beneath, behaviourally identical.
- **Hero size is now identical at all three levels — two CSS guards made it so:**
  `.cal-hero-sub` is a centred flex row with `min-height: 16px`, and `.cal-tag` got
  `line-height: 1.1` + `padding: 2px 7px` (the `●` glyph's natural line box was inflating
  the tag to 18.3px and growing the hero ~2px at the day level). Verified 128px hero at
  month, year and day exactly. The tag's `vertical-align` was dropped (meaningless in flex).
- **Crumb centring folded into the base rules** as Phase 1 instructed: `.cal-crumbs` is now
  centred/`margin: 0`/`min-height: 24px` and `.cal-crumb` carries the lighter panel-3 pill
  (4px 11px, 11px font); the `.cal-hero`-scoped overrides are deleted.
- **Live data corrects the plan's year-stepper staging:** earlier years than 2026 exist in
  Firestore (2025 shows £49,232.00), so at the 2026 year level ‹ is **enabled** and only ›
  is clamped — the existing clamp logic, untouched, is right; the "both dimmed" line in this
  plan assumed the mockup's staged single year. Year flicks re-target the hero correctly.
- **Tests:** all heading-based assertions moved to crumb/hero assertions (day crumbs assert
  `formatWeekdayDay`, e.g. `Wed 22`; `formatDayShort` no longer imported). New reveal-describe
  test `re-counts with the quick tick on a zoom, not a snap` pins the remount bug (fails on
  the Phase 1 structure). Note for future test writers: RTL's `getByText` matches **direct
  text nodes only**, which is why `£210.00` finds the sr-only span and never the split
  pounds/pence pair. All green from `app/`: `tsc -b`, `eslint . --max-warnings 0` (zero
  warnings), `vitest run` **156/156**, `vite build`.
- **Verified headlessly, 50/50 checks in both themes** (production preview on port 4325 —
  4321 still held; puppeteer-core via `createRequire` from the `d6b1a991…/scratchpad`;
  auth re-seeded with `seed-auth.mjs`, and the seed json deleted again after the run):
  identical hero anatomy at all three levels, hero rect byte-stable across
  month→year→month→day and year→year flicks, old chrome absent everywhere, Today tag
  present only on today, split + 15 cards on a worked day, reveal sweeps once, zoom
  re-counts mid-flight (£13.4k observed mid-tick on month→year). Screenshots in this
  session's scratchpad `shots/` match the mockup's anatomy in dark; light derives from
  tokens. "Earnings overview" is still in the header — that retires in Phase 3.
**Phase 1 (2026-07-23):**

- **Names as suggested:** component `CalendarHero` in `StatsCalendar.tsx` (plus a small
  `HeroSubLine` for the days-worked · rate line and a `HeroStep` interface for the flanking
  steppers' props); CSS classes `.cal-hero`, `.cal-hero-row`, `.cal-hero-amt`,
  `.cal-hero-pence`, `.cal-hero-sub`, `.cal-hero-dot` in the Stats section of `index.css`,
  placed **before** the `.cal-crumbs` rules. Reveal key: **`stats-hero`**.
- **`useCountUp` needed no changes.** `CalendarHero` calls it with
  `{ key: 'stats-hero', enabled: true }` — the calendar only renders once data is ready, so
  there is no loading gate. `formatAmount(display)` is split at the decimal point into
  pounds + pence spans (the pence span keeps the dot, e.g. `.80`); the visual pair is
  `aria-hidden` and an `sr-only` sibling carries `formatGBP(total)` so screen readers hear
  one sensible amount.
- **Crumbs moved inside the hero by scoped CSS, not a fork:** the existing `Crumbs`
  component renders inside `.cal-hero`, and `.cal-hero .cal-crumbs` / `.cal-hero .cal-crumb`
  overrides centre the trail and lighten the pills (panel-3 at 70%, mockup values). The
  base `.cal-crumbs` rules are untouched because the year and day levels still use the old
  chrome — **Phase 2 should fold the centring into the base rules and delete the scoped
  block once no level renders crumbs outside the hero.** Same for `.cal-steppers`: the row
  styles remain because the year level still uses them; remove in Phase 2. `LevelHeading`
  and `TotalsLine` likewise survive for year/day only.
- **The lamp** is `color-mix(in srgb, var(--color-glow-1) 55%, transparent)` in a top-edge
  radial — glow-1 at 55% reproduces the mockup's rgba(255,174,31,.16) exactly in dark and
  derives light for free. The amount's text-shadow is glow-1 neat (the mockup's .3 alpha
  is glow-1 dark verbatim). Hero gradient is 180deg (mockup), not the meter's 165deg.
- **Tests:** month-level assertions moved from the retired heading/totals line to the hero
  (sr-only amount, `5 days worked`, `£42 a day`, crumb states); `StatsScreen` landing test
  now asserts the current-month crumb via `formatMonthLong`. New
  `StatsCalendar — hero reveal` describe stubs rAF (the `useCountUp.test` pattern) and
  proves the sweep from £0.00 and no replay across a remount under one `RevealProvider`.
  `calendarSelection.test.ts` untouched. All green: `tsc -b`, `eslint . --max-warnings 0`
  (zero warnings), `vitest run` **155/155**, `vite build`.
- **Verified headlessly in both themes** (production preview on port 4324, puppeteer-core
  via `createRequire` from the `d6b1a991…/scratchpad`, auth re-seeded with the dark-mode
  plan's `seed-auth.mjs` from the `d6bf0a0b…/scratchpad`): 20/20 checks — hero anatomy,
  amount/sub/crumbs/steppers, old chrome gone at month, year level still old chrome
  (expected mid-flight), flick re-targets, live count-up sweeps then settles, no replay on
  a tab switch. Screenshots match the mockup's month view in dark; light derives correctly.
  The seed's `auth-seed.json` was deleted after the run (it holds a refresh token) — re-run
  `seed-auth.mjs` next session. Port 4321 is still held by an old previewer; 4324 was free.

---

## Design intent & non-negotiables

**What the user asked for.** Looking at the shipped Stats tab in dark mode: "it needs more
refinement… `June 2026 / £5,383.55 · 27 days worked · £199 a day` is too plain, not enough
premium" and "I want it to fit on one screen on mobile" — for the month view **and** the year
view. The approved answer is the mockup, exactly.

**The approved answer (the mockup, exactly):**

1. **One hero block replaces three rows.** At the year and month levels, the level heading
   (`LevelHeading` + `TotalsLine`), the breadcrumb row and the steppers row are replaced by a
   single centred block on the Today tab's re-lit hero surface (hero gradient, amber-tinted
   border, the soft "lamp" glow bleeding from the top edge, hero shadow — all existing tokens).
   Inside it, top to bottom:
   - the **breadcrumb**, small and centred — still the period picker, same zoom behaviour;
   - the **period total**, big (mockup: 42px), amber, tabular-nums, with the pence riding
     smaller than the pounds, flanked by the ‹ › steppers;
   - the **supporting line** in quiet letter-spaced small caps: days worked · the per-day rate
     (same words as today's `TotalsLine`, restyled).
2. **The hero is identical at every level.** Same block, same position, same size; only the
   number, the crumb trail and what renders beneath change. Zooming must not rearrange the
   screen — that stillness is as much of the premium feel as the typography.
3. **The total counts up.** First time the Stats hero appears in a session it sweeps up from
   zero (the Today hero's reveal); after that, zooms and month/year flicks re-count with the
   quick on-change tick. Pennies count live. Reduced motion snaps.
4. **Steppers flank the number.** The dedicated `.cal-steppers` row (arrows at opposite screen
   edges with a void between) is gone at every level. Clamping behaviour is unchanged; at the
   year level with only one year of data, both arrows show dimmed-disabled, as today's do.
5. **The calendar itself is untouched.** Month cells stay true squares; the heat ramp, day-off
   dashes, faint futures, today's amber ring, the dark-only b4/b5 glow, the mini months, the
   day cards — all exactly as shipped. The grid (or year minis) is vertically centred in
   whatever height remains between hero and tab bar; cells are never stretched.
6. **One screen.** At the year and month levels nothing scrolls: header, hero, grid and tab bar
   all fit inside the viewport on the driver's phone, tab bar always visible. The Stats page
   stops being a scrolling page (Today's one-screen frame is the pattern). The day level's fare
   list may still scroll — but only the list itself, inside the stage, never the page.
7. **The header slims down.** "Earnings overview" under "Statistics" is retired — the hero says
   it better. The "Statistics" title, sync chip and gear stay exactly as they are.
8. **Deliberately not added:** best-day chips, vs-last-month deltas, sparklines, any new stat.
   Premium here is hierarchy and restraint, not more data.

**Non-negotiable (must survive unchanged):**

- All zoom navigation, stepper clamping (first-fare → today, across year boundaries), and the
  landing view (the month containing today).
- Every calendar cell state and its accessibility: aria-labels on cells, minis, steppers and
  crumbs; the day level's live "Today" tag; keyboard operability and visible focus rings.
- The day level's content: headline amount, trips count, category split bar + legend when both
  kinds of fare are present, read-only fare cards, the day-off note.
- The sync chip, gear, Settings sheet, and everything on the Today tab.
- Both themes pass the same legibility bar; reduced motion is honoured everywhere.

---

## Visual source of truth

`docs/month-hero-mockup.html` — approved by the user in this exact state (square day cells;
the year level with the identical hero block; land-on-year in the mockup is a demo choice, the
app keeps landing on the current month). It uses the app's real **dark** tokens verbatim inside
a hard 390×760 phone frame with `overflow:hidden` — the fit is proven, not claimed.

Reading notes for whoever implements:

- The mockup is dark-only. The app implements both themes through tokens; light's hero surface
  (white → warm white, 16% amber border, warm drop) already exists and is the Today hero's.
  Match the mockup's *anatomy* everywhere and its *colours* via the token system.
- June's per-day amounts in the mockup are fabricated to hit the app's real June headline
  (£5,383.55 · 27 days · £199 a day); other months carry the real log. **The app's live
  Firestore data always wins** — the mockup's numbers are staging, not content.
- The mockup's phone frame is 760px tall; real devices differ. Fit the real viewport, not the
  frame. Where the mockup and the live app disagree on anything this plan does not explicitly
  change (header typography, copy, the day level's anatomy, clamping rules), **the live app
  wins**.
- Mockup timings (0.9s arrival, 0.3s re-count) are approximations of the app's real
  `useCountUp` timings (1050ms reveal, 420ms tick). The app's timings win.

---

## What changes, by zone (no code here)

**Zone A — the hero block (`app/src/features/stats/StatsCalendar.tsx` +
`app/src/styles/index.css`).**

- One new internal component (suggested name: `CalendarHero`) rendered by all three levels,
  replacing `LevelHeading`, `TotalsLine` and the `.cal-steppers` row. It owns: the crumb trail
  (the existing `Crumbs` component moves inside it), the big amount, the flanking stepper
  buttons (labels, disabled logic and handlers passed per level, exactly the props the current
  steppers use), and the small-caps supporting line.
- New component classes in the Stats section of `index.css` (suggested: `.cal-hero`,
  `.cal-hero-row`, `.cal-hero-amt`, `.cal-hero-pence`, `.cal-hero-sub`), styled entirely from
  existing tokens: hero gradient `--color-hero-a/-b`, border `--color-hero-line`, shadow
  `--shadow-hero`, the lamp radial from the glow tokens, amber for the amount, muted/ink-2 for
  the supporting line. The existing `.cal-step` button style is reused as-is for the flanking
  arrows.
- The amount renders pounds and pence as separate elements so the pence can ride smaller
  (mockup: 42px pounds, ~24px pence) while screen readers still hear one sensible amount.
  Tabular numerals throughout so the count-up does not jitter.
- The old `.cal-steppers` row styles are removed once nothing uses them. `LevelHeading` survives
  only if the day level still needs its "Today" tag arrangement — see Zone C.

**Zone B — count-up wiring (`StatsCalendar.tsx`, reusing `app/src/ui/useCountUp.ts`).**

- The hero amount goes through `useCountUp` with a single Stats reveal key (suggested:
  `stats-hero`), enabled once data is ready — mirroring how `Meter.tsx` does it for Today.
  `RevealProvider` already sits above both tabs in `AuthedApp.tsx`, so the reveal plays once
  per session and survives tab switches. Zooms and flicks change the hook's target, which
  already yields the 420ms on-change tick for free. No hook changes expected; if one proves
  necessary, record it in Hand-off Notes.

**Zone C — the three levels (`StatsCalendar.tsx`).**

- **Month level:** renders the hero (crumb `2026 › June`; month total; month steppers with
  their existing clamps; days worked · rate) above the untouched `.cal-grid`.
- **Year level:** renders the identical hero (crumb `2026`; year total; year steppers with
  their existing clamps — today that means both disabled, dimmed, since 2026 is the only year
  with data) above the untouched `.cal-year` minis.
- **Day level:** adopts the same hero block for continuity — crumb trail
  (`2026 › July › Wed 22`), the day's total as the hero amount, the existing day steppers
  flanking it, and the trips count as the supporting line (with the live "Today" tag kept,
  relocated sensibly — suggested: beside or within the supporting line). The split bar, legend,
  fare cards and day-off note render beneath, unchanged. The current separate `cal-day-hero`
  arrangement retires. This level was not in the mockup: match the hero's anatomy exactly and
  keep the day content as-is; if hero + split + cards genuinely cannot share the day level
  without harming the card list, stop and record the tension rather than improvising a fourth
  layout.

**Zone D — the one-screen frame (`app/src/app/AuthedApp.tsx`,
`app/src/features/stats/StatsScreen.tsx`, `index.css`).**

- Stats stops being a scrolling page. In `AuthedApp.tsx` the tab wrapper currently gives Stats
  `pb-[96px]` and free page scroll; Stats gets its own frame treatment modelled on
  `.today-frame` (a flex column clearing the floating tab bar), so header + hero + grid share
  the viewport and the calendar zone takes the leftover height with its content vertically
  centred. Keep `overflow-y-auto` as the short-viewport guard, exactly as Today does: on a
  pathologically short viewport the page may scroll rather than crush the grid.
- The fixed `min-height: 460px` on `.cal-stage` (which exists to stop the card resizing across
  levels) retires in favour of the frame filling the viewport — the stage becomes "fill what
  remains", which achieves the same no-resize guarantee by construction. The day level's fare
  card list scrolls *inside* the stage when long (the `.cal-day-cards` region), never the page.
- `StatsScreen.tsx`: the "Earnings overview" sub-line under "Statistics" is removed; title,
  sync chip and gear keep their exact current look and behaviour. The loading and error states
  centre acceptably within the new frame.
- Squares stay squares at every viewport in the supported range (the driver's phone first;
  sanity-check ~360×740 up to ~430×932): the grid must centre, never stretch, never clip, and
  the tab bar must never scroll away at year or month level.

**Zone E — tests (`StatsScreen.test.tsx`, `StatsCalendar` coverage, `calendarSelection.test.ts`).**

- `calendarSelection.test.ts` must not change — if it needs to, the brain changed, which is a
  bug per the golden rules.
- Screen/component tests update to the new structure: the retired "Earnings overview" line, the
  relocated totals copy (same words, new home), steppers still stepping and clamping at each
  level, crumbs still zooming, the day level still showing split/cards/day-off note, the hero
  amount present at all three levels. Add coverage for the reveal wiring if practical (the
  pattern exists in `useCountUp.test.tsx` and Today's tests).
- Every pre-existing test that does not touch retired markup stays green untouched.

**Unchanged (verify, do not edit for its own sake):** `calendarSelection.ts`, `lib/date.ts`,
`lib/currency.ts`, the data layer, `TodayScreen` and the whole Today feature, `TabBar`,
`SettingsGear`/`SettingsSheet`, the theme engine, the service worker and manifest.

---

## Phase 1 — The hero block, swapped in at the month level

**Goal:** the hero block exists and the **month level** is a faithful replica of the mockup's
month view, in both themes, with the count-up wired. Year and day levels still render their old
chrome (temporarily inconsistent — that is fine mid-flight). The page may still scroll (the
frame is Phase 3). No git, no deploy.

**Scope (in):** Zone A in full, Zone B, Zone C's month level. Test updates from Zone E where
month-level markup moved.

**Scope (out):** year and day levels (Phase 2); the frame, header slimming and `.cal-stage`
retirement (Phase 3); deploy; git.

**Acceptance criteria:**

- The month level shows one hero block matching the mockup's anatomy: centred crumb trail, big
  amber tabular total with smaller pence, ‹ › flanking it (same clamps and aria-labels as
  before), small-caps days-worked · rate line beneath, on the hero surface with border, shadow
  and lamp glow — correct in **both** themes.
- The old month-level heading, totals line and steppers row are gone; no dead styles left for
  the month path.
- First visit to Stats in a session: the total sweeps up from zero. Flicking months re-counts
  with the quick tick; pennies count live; reduced motion snaps. The reveal does not replay on
  a tab switch back to Stats.
- Month grid below is pixel-untouched: squares, shading, states, taps, day zoom all exactly as
  shipped.
- All checks green from `app/` with zero warnings; `calendarSelection.test.ts` untouched.

**Definition of done:** month level faithful in both themes, count-up alive, checks green.
Update Status and Hand-off Notes (component/class names chosen, reveal key, any hook findings),
then stop.

---

## Phase 2 — The year level, and day-level continuity

**Goal:** the identical hero serves all three levels; zooming never rearranges the screen. No
git, no deploy.

**Scope (in):** Zone C's year and day levels; removal of whatever level-heading/steppers chrome
remains; the rest of Zone E's markup-driven test updates.

**Scope (out):** the frame and header (Phase 3); deploy; git.

**Acceptance criteria:**

- Year level: the same hero block (year crumb, year total, dimmed-disabled year steppers while
  only one year has data, days-worked · rate line) above the untouched mini months, both
  themes. Zooming year ↔ month keeps the hero visually still: same block, same position — only
  number, crumb and grid change, with the quick re-count.
- Day level: the same hero block carrying the day's total, day steppers and trips count (the
  "Today" tag preserved and announced); split bar, legend, fare cards and day-off note beneath,
  behaviourally identical to before.
- No remaining use of the old `LevelHeading`/`TotalsLine`/`.cal-steppers` arrangement; dead
  styles removed.
- All checks green from `app/` with zero warnings; `calendarSelection.test.ts` untouched.

**Definition of done:** three levels, one hero, both themes, checks green. Update Status and
Hand-off Notes (day-level decisions, anything about the Today tag), then stop.

---

## Phase 3 — One screen: the Stats frame

**Goal:** at the year and month levels nothing scrolls on the driver's phone — header, hero,
calendar and tab bar share the viewport. The header slims down. No git, no deploy.

**Scope (in):** Zone D in full; Zone E's screen-test updates for the retired header line.

**Scope (out):** deploy; git.

**Acceptance criteria:**

- Year and month levels fit a real phone viewport with zero page scroll and the tab bar always
  visible; the calendar zone centres its grid in the leftover height; day cells remain true
  squares (centred, never stretched, never clipped) across ~360×740 to ~430×932.
- The day level never scrolls the page; a long fare list scrolls inside the stage only.
- "Earnings overview" is gone; "Statistics", the sync chip and the gear are otherwise exactly
  as before. Loading and error states sit acceptably in the frame.
- The short-viewport guard works (frame degrades to scroll rather than crushing the grid), and
  the Today tab is byte-for-byte untouched by the wrapper change apart from shared code paths
  proven equivalent.
- All checks green from `app/` with zero warnings.

**Definition of done:** one screen at year and month, both themes, checks green. Update Status
and Hand-off Notes (frame approach, any viewport edge cases), then stop.

---

## Phase 4 — Verify and deploy

**Goal:** prove the redesign is faithful, complete and non-regressing in both themes, then get
it onto the live app the driver uses.

**Scope (in):**

- Visual pass against `docs/month-hero-mockup.html` on a real viewport (dark), plus the light
  equivalent derived from tokens: hero anatomy, glow, typography, spacing, stepper placement,
  centring at both levels.
- Full Stats regression in **both** themes: land on current month; flick months across a year
  boundary and back; zoom to year, flick (verify clamps/dimming), zoom back; open several day
  types (worked with split, worked single-category, day off, today with live tag); step days
  across a month boundary; verify count-up (first-visit reveal once per session, on-change
  ticks, pennies live, reduced-motion snap); keyboard-only pass over crumbs, steppers and
  cells; focus rings visible in both themes.
- One-screen checks at real sizes (the driver's phone first): no page scroll at year/month, tab
  bar pinned, squares square, nothing clipped; day level page-still with an internally
  scrolling list.
- Today-tab regression smoke (the wrapper changed): the one-screen Today frame, hero reveal and
  console all exactly as shipped.
- All automated checks green from `app/`.
- **Deploy to the live host** — Firebase Hosting (`taxi-tracker-70f05`,
  `https://taxi-tracker-70f05.web.app`), non-interactively with the service account and an
  **absolute** credentials path (see `TODAY_ONE_SCREEN_PLAN.md` Phase 4 notes for the exact
  invocation and auth-seeding gotchas). Confirm with the user this is still the live URL before
  deploying.
- Ask the user for an on-device pass on the driver's phone.

**Scope (out):** git and the PR (Phase 5).

**Acceptance criteria:** visual fidelity confirmed in both themes, full Stats regression and
Today smoke pass, one-screen proven at real sizes, deployed to the confirmed live host, all
checks green.

**Definition of done:** verified and live. Update Status and Hand-off Notes (verification
evidence, deploy result, anything outstanding for the user), then stop.

---

## Phase 5 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is
the **only** phase that touches git. All prose written in this phase — commit message and PR
description — is **UK English, contains no em-dashes, and is succinct plain English** a
non-developer can read.

**First, check the branch and PR situation (it may have moved — do not assume):**

- At plan time the working branch was `feat/dark-mode` (PR #17, awaiting merge). Determine the
  correct base with `git`/`gh` so the PR shows a **clean diff of only this change** — if #17 is
  merged, branch off `main`; if not, branch off `feat/dark-mode` and retarget after #17 merges
  (or wait — ask the user). `gh` is authenticated as **Protonicwave**; the repo is
  `https://github.com/Protonicwave/taxi-tracker`.
- Create a branch such as `feat/stats-hero`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. The working tree carries
  files that must **not** be committed: `daily_logs.csv`, `daily_log.csv`,
  `migration/package.json`, `migration/import-new.mjs`, `migration/mint-token.mjs`,
  `migration/set-password.mjs`, `migration/package-lock.json`, `run.bat`, `run-prod.bat`, and
  the loose images (`calendar.PNG`, `circle.PNG`, `click.PNG`, `error.PNG`, `icon.jpeg`,
  `table.PNG`, `timing.PNG`, `work.PNG`). Verify `app/.env` and
  `migration/serviceAccountKey.json` stay ignored (`git check-ignore`). The staged diff must
  contain **only** the in-scope app files, `docs/month-hero-mockup.html`, and this plan doc.
- Commit with a clear message in UK English (no em-dashes; suggested:
  `feat: make the Stats total the hero and fit the calendar on one screen`) plus the repo's
  standard co-author trailer.
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is):**

> **Title:** Make the Stats total the headline and fit it on one screen
>
> The Stats tab now leads with the money. At the year and month views the total sits large and
> gold at the top, counting up when it first appears, with the days worked and the daily
> average in small print underneath. The arrows for moving between months or years now sit
> either side of the total.
>
> The old heading, breadcrumb row and arrow row said the same thing three times and pushed the
> calendar off the screen. They are now one block, so the year and month views fit on one phone
> screen with the tab bar always visible. Nothing needs scrolling. The day view uses the same
> block, so moving between views no longer shifts the layout.
>
> The calendar itself is unchanged: the same squares, the same shading, the same taps. Nothing
> changes about how trips are stored, added or edited, and both the light and dark themes are
> covered.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- Commit message and PR description follow the rules above (UK English, zero em-dashes,
  succinct, plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and
Hand-off Notes with the PR URL, then stop.

---

## Reference

- **Mockup / visual source of truth:** `docs/month-hero-mockup.html` (approved state: square
  cells, identical hero at year and month, live zoom and count-up; dark tokens; June staged to
  the app's real headline — live data always wins).
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, deploy notes);
  `CALENDAR_STATS_PLAN.md` (the calendar being restyled — its selection logic is off-limits);
  `HERO_COUNTUP_PLAN.md` (the reveal machinery being reused);
  `TODAY_ONE_SCREEN_PLAN.md` (the frame pattern; Phase 4 notes hold deploy +
  headless-verification gotchas); `DARK_MODE_PLAN.md` (tokens; its Phase 4 notes hold the
  freshest regression-harness gotchas, including auth seeding and port collisions).
- **Files at the centre of this change:** `app/src/features/stats/StatsCalendar.tsx`,
  `app/src/features/stats/StatsScreen.tsx`, `app/src/app/AuthedApp.tsx`,
  `app/src/styles/index.css` (Stats section), plus their tests. Read-only context:
  `app/src/ui/useCountUp.ts`, `app/src/ui/Meter.tsx` (the Today hero's reveal wiring),
  `app/src/features/stats/calendarSelection.ts`.
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Hosting:** Firebase Hosting (`taxi-tracker-70f05`, `https://taxi-tracker-70f05.web.app`),
  service-account non-interactive deploy (absolute credentials path). Confirm with the user
  before deploying.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 5.
