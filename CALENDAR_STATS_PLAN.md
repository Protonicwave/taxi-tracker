# Calendar Stats — One Calendar, Three Zoom Levels

A focused plan to rebuild the **Stats tab around a zoomable calendar**: a year of 12 mini
heatmap months → tap a month → the full month grid → tap a day → that day's headline and its
fare cards. Same cells, same personal-quantile shading, same tap language at every level; the
breadcrumb is the period picker and ‹ › steppers move sideways in time. This replaces the
period segmented control, the stepper row, the takings hero, the KPI tiles and the stacked-bar
ledger — the calendar **is** the Stats tab. Each phase is executed in a **separate chat
session**. This document is the single source of truth for progress and hand-off between
sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`) and the Stats redesign
(`STATS_REDESIGN_PLAN.md` — whose period/selector machinery this plan partly retires). The
direction was chosen over a bars-only fix (`docs/earnings-bars-mockup.html`) after several
rounds of refinement with the user. Read those for background if you are new to the project.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase:
   **Design intent & non-negotiables**, **Visual source of truth**, **How it works today (the
   starting point)**, and **What changes, by zone (no code here)**. Also read the parent
   `IMPLEMENTATION_PLAN.md` sections **Engineering Standards** and **Visual Source of Truth** —
   the same bar applies here.
4. Open the approved mockup, `docs/calendar-stats-mockup.html`, in a browser. Work the zoom:
   year → tap a month → ‹ › between months → tap a day → ‹ › between days → breadcrumb back
   up. Deep links `#may` and `#day-M-D` (e.g. `#day-7-22`) jump straight to a level. That is
   the exact target behaviour. Match it, **relative to the codebase**.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with
   anything the next session needs (decisions, deviations, gotchas, final names), and save
   this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **Only the zoom calendar ships.** The mockup page also demos a week-strip card and a
  "weekday fingerprint" card (Ideas 2–3) — those are explicitly **out of scope**; possible
  future follow-ups. The target is the Idea 1 card alone, in its final refined state.
- **Worked day = a calendar day with at least one fare of amount > 0.** The legacy migration
  imported explicit zero-amount rows as day-off markers — they must never count as a worked
  day, never shade a cell, and never enter the quartiles. Guard on `amount > 0` in the
  selectors (and add a test for it).
- **The shading scale is personal and self-maintaining.** Cells are binned at the driver's own
  quartiles (p25 / median / p75 / p90 of daily takings over his **last 90 worked days**),
  derived from the live transaction stream in a pure, memoised selector. Five bins: below p25,
  below median, below p75, up to p90, above p90. The mockup's £96 / £151 / £229 / £306 are a
  snapshot of his data at design time — **never hardcode them**. No settings, no configuration.
- **Cell states are exactly four:** worked (bin shade), past day off (dashed outline), future
  (faint outline, not tappable), today (amber ring on top of its state). **No school-run dot,
  no legend, no chips** — all three were removed with the user; the colours explain themselves
  and the split lives one tap deeper.
- **The stage never changes size on a tap.** All three levels render inside a fixed-height
  stage (the mockup uses `min-height: 460px` at a 372px card — adapt the exact value to the
  app's layout and record it). The month grid's rows space out evenly to fill it; the day
  level's content flows from the top. Zooming must not make the card grow or shrink.
- **Navigation is two axes.** The breadcrumb moves **up** (day → month → year); ‹ › steppers
  move **sideways** (month level: previous/next month; day level: previous/next day, crossing
  month boundaries). Steppers clamp to the data: nothing earlier than the first fare, nothing
  later than today. The mockup is single-year, but the real data spans more than one year —
  month steppers **must cross year boundaries**, and the year level needs its own way to reach
  other years (same ‹ › steppers, clamped to years with data — a deliberate extension of the
  mockup, record the final shape).
- **The day level is a headline, then the fares.** Big amount hero flanked by the ‹ › steppers,
  trips count beneath it, a Standard/School-run split bar **only when both categories are
  present** (an all-standard day gets no bar) with the swatched legend line, then the day's
  fare cards in **natural page flow — no inner scroll region, nothing sticky**. No day-quality
  verdict text ("a good day" etc. was removed with the user). Fare cards mirror the Today
  tab's card anatomy and are **read-only** here (no swipe-to-delete, no tap-to-edit) — decide
  nothing else without recording it.
- **Day off shows a centred note** ("Day off — no fares"), not an empty list. The mockup's
  long-press-to-backfill is **not** in scope (it was never mocked); do not build it.
- **Stats opens at the month level, current month.** The mockup demo lands on the year for
  show; in the app the driver's daily question is about now, so the landing view is this
  month with the breadcrumb offering the year. (If the user disagrees during verification,
  switching the landing view must be a one-line change — keep it that way.)
- What the calendar replaces is **removed, not hidden**: the period `Segmented`, `PeriodNav`,
  the takings hero, the KPI tiles and `StatsLedger` leave `StatsScreen`. Delete components and
  selectors that end up unreferenced (and their tests); keep anything the calendar itself
  reuses. The Stats header (title, `SyncIndicator`, `SettingsGear`), loading and error states
  stay exactly as they are.
- The calendar shows **fare income only** — same projection as today's stats (income
  transactions in a fare category). Money maths in pennies, as `statsSelection.ts` does.
- The Today tab, the add console, the trip edit sheet, swipe-to-delete, the data layer,
  toasts, quick fares, Settings and the service worker are **untouched**.
- No raw hex in components — the heatmap ramp becomes named design tokens in `index.css`
  (five steps, from the mockup's `--heat-1` … `--heat-5`), alongside the existing tokens.
  No new dependency.
- **Reduced motion snaps everything**; the global unlayered guard should cover most of it —
  verify. All interactive cells and steppers need clear accessible names (e.g. "Open 22 July",
  "Previous month"); the breadcrumb is navigation, so buttons, not text.
- Offline must work like everything else: the calendar renders from the live subscription's
  cached data with no special handling.
- Keep the app fully working and all checks green at every phase boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on this machine).

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Calendar selectors (day aggregation, quartile bins, navigation bounds) | `DONE` |
| 2 | The zoom scaffold + month level (the calendar takes over Stats) | `DONE` |
| 3 | The year level (12 mini months) | `DONE` |
| 4 | The day level (headline + fare cards) | `DONE` |
| 5 | Verify against the mockup | `DONE` |
| 6 | Commit and PR | `DONE` |

**Last updated:** 2026-07-22 (all phases complete — PR #15 open:
https://github.com/Protonicwave/taxi-tracker/pull/15).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 6 (2026-07-22).** Committed and on the PR: **https://github.com/Protonicwave/taxi-tracker/pull/15**
(CI green — `build_and_preview` and the deploy preview both pass). PR #14 had merged into
`main` earlier the same day and `feat/quick-fares` had nothing ahead of `origin/main`, so the
new branch `feat/calendar-stats` was cut from `origin/main` and the diff is only this change:
the stats feature files (new `StatsCalendar.tsx`, `calendarSelection.ts` + both test files,
rebuilt `StatsScreen.tsx`, the five retired files deleted), `lib/date.ts`, `index.css`, both
mockups and this plan. `daily_logs.csv` / `daily_log.csv`, everything under `migration/`, the
`run*.bat` scripts and the loose screenshots were left out of the commit;
`migration/serviceAccountKey.json` and `app/.env` confirmed ignored via `git check-ignore`.
All checks re-run green from `app/` just before committing (139 tests / 16 files). The PR
description is the plan's text verbatim. Outstanding, deferred to the user: the on-device
offline pass from Phase 5, and the 2026-03-15 legacy +£130/−£130 Firestore pair (data
clean-up, user's call).

**Phase 5 (2026-07-22).** Verified complete and faithful. All automated checks green from
`app/` (`tsc -b`, eslint zero warnings, 139 tests / 16 files, `vite build` + PWA precache).
The interactive pass was driven headlessly (Playwright + the pre-installed chromium-1228)
against both `npm run dev` and the production `npm run build` + `npm run preview`, signed in
with a `migration/mint-token.mjs` custom token (dev) and a REST-exchanged token seeded into
`localStorage` (preview — the app's auth uses `browserLocalPersistence`, i.e. localStorage,
NOT IndexedDB; and password sign-in is disabled at the project level, so custom tokens are
the only headless route). ~25 screenshots reviewed against the mockup at 390px.

- **Verified against the live data:** month landing (current month, `2026 › July` crumbs,
  all four cell states + today ring, grid breathing in the 460px stage); month steppers
  crossing 2026→2025 and clamping at January 2025 (the true earliest month — the real data
  reaches further back than the mockup's single year) and at the current month; year level
  (12 minis, future months faint + "—", today ringed, totals line, year steppers clamped
  2025↔2026, prev-year disabled at 2025); mini→month zoom; day level on today (Today tag,
  £136.50 · 15 trips, split bar + legend), on an all-standard day (4 July — **no split bar,
  no legend**, plan followed over the mockup), on a day off (5 July — centred hero £0.00 +
  "Day off — no fares" note) and across the July→June boundary with both day-stepper clamps
  (prev disabled on the earliest fare day, next disabled on today).
- **Keyboard/AT:** every drive step used role+name queries (so the accessible names hold);
  tab order is logical (crumbs → enabled steppers → cells; disabled controls skipped);
  Enter on a focused cell opens the day; focus ring visible on cells; `aria-current="page"`
  on the here-crumb confirmed.
- **Reduced motion:** with `prefers-reduced-motion: reduce`, computed transition/animation
  durations on calendar elements are 0s; all three levels still navigate; no errors.
- **Offline (production build):** service worker active; with the network cut the app
  reloads from the SW precache, the sync pill honestly reads "Offline", and the calendar
  renders from the Firestore cache and stays navigable month → year → day (fare cards
  included). Console shows only the expected disconnected-network noise.
- **Regression sweep:** Today tab loaded correctly (£136.50 hero, quick fares, keypad);
  Settings sheet fine (quick-fare amounts, account row, sign out); Stats loading state seen
  live; error branch covered by the untouched unit tests; zero console errors online.
- **The known quirk is real and flagged:** 2026-03-15 carries the legacy +£130/−£130
  correction pair in Firestore, so under the `amount > 0` rule it reads as a worked £130
  day (bin 2, one "Standard Fare 10:36 £130.00" card) where the driver meant a day off.
  This is a **data** issue, not code — the clean fix is deleting both legacy rows in
  Firestore (user's call; not done in this phase).
- **Deferred to the user:** an on-device pass (real phone, aeroplane mode, installed PWA)
  — the offline check here used emulated offline against `vite preview`.
- Housekeeping: the automation password set during verification was scrambled afterwards
  (Google sign-in untouched; password login is disabled at the project level anyway), and
  the minted token/password scratch files were deleted. Both servers stopped.

**Phase 4 (2026-07-22).** The day level is complete — the Phase-2 stub is gone and the
three-level zoom is whole. All inside `StatsCalendar.tsx` (`DayLevel` rebuilt + new
`DayFareCard`; nothing new on disk). Suite 139 tests / 16 files; `tsc -b`, eslint
zero-warnings, `vitest run`, `vite build` all green.

- **Card reuse decision:** the fare cards reuse the Today card classes verbatim
  (`.card-row`/`.card-body`/`.card-name`/`.card-time`/`.card-amt`) inside a new read-only
  frame `.cal-day-card` (position: relative + overflow: hidden, so `.card-row::before`
  paints the accent edge against it; `--radius-tile` like Today, not the mockup's 12px). No
  component was extracted from `TripList.tsx` — its swipe machinery makes extraction not
  "small and obvious". Accents come from `accentVar(CATEGORY_META[category].accent)` inline;
  no raw hex.
- **Stepper clamps:** ‹ disabled on `!bounds.hasData || date <= bounds.earliestDay`, ›
  on `date >= bounds.today` — so a pre-first-fare off day in the earliest month also reads
  ‹-disabled. Stepping is computed in the parent (`shiftDay`, plain `Date` arithmetic via
  `parseISODate`/`toISODate`), so days cross month and year boundaries and the breadcrumb
  follows sideways. Tested across the June↔July boundary and at both clamps.
- **Split bar + legend render together, only when both categories are present** — the plan's
  acceptance text was followed over the mockup (which showed a one-entry legend on
  all-standard days too). Legend labels are `CATEGORY_META` labels ("Standard Fare" /
  "School Run"), not the mockup's short "Standard"/"School run" — the codebase-relative
  choice, matching the cards below. The bar itself is `aria-hidden` (its figures live in the
  legend); segments are flex-sized by amount with the mockup's 2px panel seam via
  `.cal-day-split-seg + .cal-day-split-seg`.
- **Day off keeps the hero** (as the mockup does): £0.00, "no fares" sub, both steppers
  live, then the centred `.cal-day-note` — text exactly `Day off — no fares` (no full stop;
  a test matches it verbatim). `.cal-day.centered` centres the group in the stage
  (mockup's `.day-stage.centered`, 26px bottom pad); a worked day flows from the top.
- **Today tag:** `LevelHeading` gained an optional `tag` prop rendering the `.cal-tag` pill
  inside the h3; the ● dot is `aria-hidden`, so the heading's accessible name ends in
  "Today" and tests query `heading, { name: /Today/ }`.
- **Fixture change:** today's £50 is now £30 standard (09:00) + £20 school run (15:00) — the
  daily totals stayed [10, 20, 30, 50, 80, 100] so every bin/totals assertion held. The
  school run sits first in the array but last by `createdAt`, proving the oldest-first sort.
  One pre-existing assertion updated: July 10's `£100.00` now appears twice (headline + its
  fare card).
- **Styles:** new classes `.cal-day`(`.centered`), `.cal-day-hero`/`-mid`/`-amt`/`-sub`,
  `.cal-day-split`(`-seg`), `.cal-catkey`(`-key`/`-dot`), `.cal-day-cards`/`-card`/`-note`,
  `.cal-tag` — all in the calendar block of `index.css`, under the global reduced-motion
  guard. Steppers reuse `.cal-step`.
- **Phase 5 pointers:** verify a real both-category day against `#day-M-D` in the mockup;
  remember the plan's known quirk — a legacy +130/−130 correction pair (2026-03-15) reads
  as a worked £130 day, flag it if it appears in the live data.

**Phase 3 (2026-07-22).** The year level is live: `CalendarView` gained a
`{ level: 'year'; year }` variant and `StatsCalendar.tsx` gained `YearLevel` + `MiniMonth`
(both in that file — nothing new on disk). Suite 134 tests / 16 files; `tsc -b`, eslint
zero-warnings, `vitest run`, `vite build` all green.

- **Year crumb enabled everywhere:** `MonthLevel` and `DayLevel` both take an `onOpenYear`
  callback, so a day zooms straight up to its year too. The Phase-2 test asserting the crumb
  disabled was updated to assert it enabled.
- **Year stepper shape (the mockup extension):** the same `.cal-steppers`/`.cal-step` row at
  the top of the stage, `aria-label` "Previous year"/"Next year", stepping `year ± 1` and
  clamped exactly like the month level — ‹ disabled on `!hasData || year <= earliestYear`,
  › on `year >= currentYear`. No wrap-through-empty-years problem: every year between
  earliest and current is reachable even if empty (matches month-stepper behaviour).
- **Minis:** one `<button>` per month (`.cal-mini`), name via `formatMonthShort` ("Jan"),
  takings via `formatGBPWhole` or an em dash when £0, accessible name
  `Open January 2026` (year included — the level is steppable, so month alone is ambiguous).
  The dot grid is `aria-hidden` (`.cal-mini-grid`/`.cal-mini-cell` with `b1–b5`, `.off`,
  `.future`, `.today`); `isFuture` minis get `disabled` + `.future` (opacity .55). Tapping a
  mini calls `onOpenMonth(month.year, month.month)`.
- **Styles:** new token `--color-panel-3: #efede8` (the mockup's `--panel-3`, needed for off
  dots) beside `panel-2`; classes `.cal-year` (3-column grid, 10×12px gaps),
  `.cal-mini`(`-name`/`-grid`/`-cell`/`-total`). Matching the mockup, `.cal-year` flows from
  the stage top (no `flex: 1` — only the month `.cal-grid` breathes); the 4 mini rows fill
  the 460px stage anyway. Mockup's `.mini:hover` was **not** lifted — Phase 2 set the
  convention of `:active` scale only (mobile PWA, no hovers on cells/crumbs); mini press is
  `scale(.95)`. Today's mini dot ring is the mockup's plain `0 0 0 1.5px` amber (no panel
  gap at that size).
- **Tests:** new "year level" describe in `StatsScreen.test.tsx` — open via crumb (totals
  line counts only that year), twelve minis January-first, mini cell states + today ring +
  future-month fade ("—" total), mini→month zoom, year steppers clamped across 2025↔2026,
  day→year crumb. Gotcha: the totals line reads "1 day worked" (singular) on the 2025
  fixture — query `/day worked/`, not `/days worked/`.
- **Phase 4 reminder (from Phase 2):** `.stats-catkey` no longer exists — build the day
  legend fresh from the mockup's `.catkey`; the day-level stub still renders Tailwind-only
  centred figures for Phase 4 to replace wholesale.

**Phase 2 (2026-07-22).** The Stats tab is now the calendar. New component
`app/src/features/stats/StatsCalendar.tsx` (the zoom scaffold, breadcrumb, month level and a
day-level stub); `StatsScreen.tsx` rebuilt — header, loading and error branches byte-identical,
everything below replaced by `<StatsCalendar transactions today />` (the screen's unused
`initialPeriod` prop is gone). Suite 130 tests / 16 files; `tsc -b`, eslint zero-warnings,
`vitest run`, `vite build` all green.

- **Deleted:** `PeriodNav.tsx`, `periodOptions.ts`, `StatsLedger.tsx`, `statsSelection.ts`,
  `statsSelection.test.ts` (nothing else imported them), plus all their CSS: stats hero +
  comparison chip (and the `chip-fade` keyframes), `.kpi-tile`, the whole ledger block
  (`.stats-ledger`/`.stats-catkey`/`.stats-spark`/rows/`.stats-btotal`), the stepper
  (`.stats-stepper`/`-step-arrow`/`-steplabel`) and the picker (`.stats-picker-*`/`.stats-pk-*`
  + keyframes). The `hero-arrive` keyframes stay (the Today meter uses them); the meter comment
  no longer mentions the Stats hero. **Phase 4 note:** `.stats-catkey` went with the ledger —
  build the day legend fresh from the mockup's `.catkey`.
- **Styles added:** `--color-heat-1…5` tokens in `@theme static`; component classes
  `.cal-crumbs`/`.cal-crumb`(`.here`)/`.cal-crumb-sep`, `.cal-stage` (**min-height 460px kept
  from the mockup** — reads well at the app's 440px shell), `.cal-steppers`/`.cal-step`,
  `.cal-grid` (`flex: 1; align-content: space-evenly` inside the stage)/`.cal-dow`/`.cal-cell`
  with `b1–b5`, `.off`, `.future`, `.today`. All under the global reduced-motion guard.
- **Landing view:** the current month — the initial `useState` value in `StatsCalendar` is the
  single place to change it. `CalendarView` is a union of `month`/`day` today; Phase 3 adds a
  `year` variant.
- **Year crumb decision:** rendered but `disabled` (no placeholder year view). Phase 3 enables
  it: give the crumb a `go`, add the `year` view variant and the `YearLevel` component.
- **Day tap decision:** lands on a minimal headline stub — `LevelHeading` (via
  `formatDayShort`), the working breadcrumb (`2026 › July › Wed 22`, month crumb zooms back),
  and a centred amount + trips line (or "Day off — no fares"), Tailwind utilities only, no new
  CSS. Phase 4 replaces the stage's content wholesale (steppers, split bar, cards, styled
  note, Today tag).
- **Accessible names:** cells "Open 22 July", steppers "Previous month"/"Next month", the
  breadcrumb is a `<nav aria-label="Calendar zoom">` of buttons, current crumb
  `aria-current="page"`; day-of-week letters and grid blanks are `aria-hidden`.
- `lib/date.ts` gained `formatMonthLong` ("July") and `formatWeekdayDay` ("Wed 22"). Gotcha:
  Node's ICU renders `formatDayShort` **without** the comma ("Fri 10 Jul") — tests must compute
  expected labels via the helper, not hardcode.
- Stepper clamps proven in tests across the 2025→2026 boundary; with no data at all both
  steppers disable and the current month renders as off/future cells. Screen tests live in
  `StatsScreen.test.tsx` (StatsCalendar tested directly with a fixed `today='2026-07-22'`;
  StatsScreen with the mocked stream for header/loading/error and removed-chrome assertions).

**Phase 1 (2026-07-22).** New module `app/src/features/stats/calendarSelection.ts` + its test
suite `calendarSelection.test.ts` (29 tests; suite now 140, all green; `tsc -b`, eslint
zero-warnings and `vite build` green; no UI or existing-file change, nothing imports the module
yet).

- **API shape:** one entry point, `computeCalendar(transactions, today?)` → `CalendarData`
  (`workedDays: ReadonlyMap<iso, CalendarWorkedDay>`, `benchmarks`, `bounds`). Memoise THAT
  once per `(transactions, today)` in the screen (same stable-`today` pattern `StatsScreen`
  uses), then derive levels with the cheap pure summarisers `summariseMonth(calendar, year,
  month)`, `summariseYear(calendar, year)` and `summariseDay(calendar, date)`. Also exported:
  `binForAmount(benchmarks, amount)`, `BENCHMARK_WINDOW` (90) and all the types (`HeatBin`,
  `CalendarCellState = 'worked' | 'off' | 'future'`, cell/summary interfaces). Public amounts
  are GBP; all internal maths is pennies.
- **Bin boundaries (fixed and tested):** `< p25 → 1`, `< median → 2`, `< p75 → 3`,
  `≤ p90 → 4`, `> p90 → 5` — exactly the mockup's `binOf`, so the quartile values themselves
  land in bins 2/3/4/4.
- **Quartile method:** nearest-rank (`sorted[ceil(p·n) − 1]`), not interpolation — every cut
  is an actual observed daily total, so penny comparisons are exact and float-proof. Sample =
  daily totals of the most recent ≤90 worked days (dates ≤ today; today itself included once
  worked).
- **Sparse data:** 1 worked day → all four quartiles collapse onto it (that day bins 4, below
  it 1, above it 5). 0 worked days → `quartiles: null` and `binForAmount` returns 3 as a
  neutral fallback (unreachable via `computeCalendar`, since a worked cell implies a
  non-empty sample).
- **States:** cells/day summaries carry `'worked' | 'off' | 'future'` plus a separate
  `isToday` flag (the ring layers on top). Days before the first fare read `'off'` (dashed)
  like any other past no-fare day — they only ever appear inside the earliest data month,
  which the steppers clamp to anyway. `CalendarMonthSummary.leadingBlanks` = Monday-first
  weekday index of the 1st, for the grid's blank cells.
- **Decisions to note:** fares dated after `today` are dropped entirely (can't happen via the
  app UI; keeps future cells truly empty). A day's `fares` are sorted oldest-first
  (`createdAt` ascending) — the mockup's chronological day view, NOT the Today tab's
  newest-first. Per the plan's `amount > 0` rule a legacy negative-correction pair (e.g.
  +130/−130 on 2026-03-15 in the CSV) reads as a worked £130 day, not a day off — flag it in
  Phase 5 verification if the real Firestore data still contains such pairs. Year mini months
  are `isFuture` purely by `key > currentMonth` (string compare). `bounds` collapses every
  clamp onto today when there is no data (`hasData: false`). Year-level stepping should
  range-clamp to `[bounds.earliestYear, bounds.currentYear]`.
- `statsSelection.ts` is untouched; `calendarSelection.ts` is deliberately self-contained
  (its own private date/pennies helpers) so Phase 2's deletions can't strand it.

---

## Design intent & non-negotiables

**The problem being fixed.** The Stats ledger draws each bar relative to the peak of the
visible period, so the same £130.90 day fills 82% of the bar one week and 39% the next — the
bar length carries no meaning of its own. And the period machinery (segmented control +
stepper) answers "which window am I looking at" rather than the driver's real question, "how
were my days".

**The chosen answer (the approved mockup, refined over several sessions with the user):**

- **One calendar, three zoom levels.** The Stats tab becomes a single zoomable calendar:
  - **Year** — 12 mini heatmap months in a 3×4 grid, each a tiny 7-column dot grid with the
    month name above and the month's takings (or an em-dash-free "—" when empty) below. Future
    months render faint and untappable. The header line above carries the year's totals (total,
    days worked, £ a day).
  - **Month** — the full grid: M T W T F S S column headers, one rounded square per day with
    the day number inside, shaded by the driver's own quartiles. ‹ › steppers above the grid
    flick between months. The header line carries the month's total, days worked and £ a day.
  - **Day** — the headline: the day's takings large and centred, flanked by ‹ › day steppers,
    the trips count beneath, the category split bar + legend when both categories are present,
    then the day's fare cards in natural flow. The header shows the date, with a live "Today"
    tag on the current day.
- **The breadcrumb is the period picker.** e.g. `2026 › July › Wed 22` — every crumb above the
  current level is a button that zooms back up. "Why was that day dark?" is never more than
  two taps from the answer.
- **Personal quantile shading.** Five amber-ramp bins cut at the driver's own quartiles over
  his last 90 worked days. The scale drifts with him and never needs a settings screen. A
  record day just sits in the top bin — outliers cannot stretch the scale.
- **Deliberate removals (each confirmed with the user):** no heat legend; no best/streak/
  days-worked chips; no school-run dot on cells; no day-quality verdict text; no inner scroll
  region in the day view; day fare-card list stays (removed once, then reinstated — final
  answer: cards stay).

**Non-negotiable (must survive unchanged):** the Today tab in its entirety; the transactions
data layer and its offline behaviour; toasts; quick fares and the Settings sheet; the Stats
header row (title + `SyncIndicator` + `SettingsGear`); the loading and error states of the
Stats tab; the service worker, manifest and icons.

---

## Visual source of truth

`docs/calendar-stats-mockup.html` — fully interactive, built on the app's real tokens, and
driven by the driver's real logged data. Deep links: `#may` (month level), `#day-M-D` (day
level, 1-based month). The exact target values to lift (mockup CSS names in brackets; map
`--base` = 220ms = `--duration-base`, `--fast` = 120ms = `--duration-fast`, `--ease` =
`--ease-standard`):

- **Heat ramp:** five ordered steps of one amber hue (`--heat-1` #FAF0D6 → `--heat-5`
  #B77C00). These become named tokens in `index.css`; the mockup values are the spec.
- **Zoom stage (`#zoom-body`):** fixed `min-height` (mockup: 460px), flex column. Month grid
  inside it takes `flex: 1` with rows spaced evenly (`align-content: space-evenly`) so the
  grid breathes to fill the stage.
- **Breadcrumb (`.crumbs`/`.crumb`):** pill buttons, 11.5px/750, panel-2 background; the
  current crumb amber-soft with amber text and not clickable; `›` separators.
- **Year minis (`.mini`/`.mgrid`):** 3-column grid, tight gaps (10px rows × 12px columns);
  each mini: month name (10px/800 caps), 7-column grid of rounded 3px cells (2.5px gaps),
  takings line (10px/750 muted, mono). Faint cells (`.bfut`) for future months; the whole mini
  is a button except future months.
- **Month grid (`.cal`):** 7 columns, 5px gaps, day-of-week header row (9.5px/800 caps,
  muted); day cells are aspect-ratio-1 rounded 9px buttons, day number inside (11px/750);
  worked = bin classes `b1–b5` (b4/b5 flip to white text); past off = dashed 1px outline;
  future = faint 1px outline, disabled; today = 3.5px amber ring offset by a 2px panel gap.
  The ‹ › steppers sit in a row above the grid, at opposite ends.
- **Steppers (`.dstep`):** 32px round, panel background, 1px line border, e1 shadow,
  `scale(.9)` on press.
- **Day level:** hero row (`.day-hero`) — ‹ button, centred block (31px/800 mono amber amount
  with the app's £-symbol treatment, 11px muted trips-count line under it), › button; split
  bar (`.day-split`) — 9px tall full-width rounded bar, amber then teal segments sized by
  amount, 2px panel inset separating them, **rendered only when both categories are present**;
  legend line (`.catkey`) centred beneath — 9px square swatch + "Standard £64.00" style
  figures; fare cards (`.tripcard`) — the Today card anatomy: 4px category accent edge, name,
  time, amount right-aligned, in a plain column with 6px gaps, no max-height, no overflow.
  Day off: a centred quiet note panel (`.day-note`).
- The month/year header line (the card's `h4` + `.sub` in the mockup) maps to a heading inside
  the Stats tab body: level title (e.g. "May 2026") and the totals line (e.g.
  "£3,706.95 · 18 days worked · £206 a day").
- All of the above sit under the existing global **reduced-motion** guard.

---

## How it works today (the starting point)

Read the real files before touching them; this is the current behaviour to build on.

- **`app/src/features/stats/StatsScreen.tsx`** — the Stats tab: header (title +
  `SyncIndicator` + `SettingsGear`), a `Segmented` period control (week/month/year), the
  loading/error states, then `PeriodNav` (stepper + picker), `TakingsHero` (count-up amber
  hero), three `Kpi` tiles and `StatsLedger`. The header and the loading/error branches stay;
  everything from the `Segmented` down is replaced by the calendar.
- **`app/src/features/stats/statsSelection.ts`** — pure, tested selectors: `computeStats`
  (per-period summary with ledger rows) and `computeBounds` (offsets/keys with data), plus a
  private kit of local-date helpers (`mondayOf`, `daysInMonth`, `ymKey`, `weekdayIndex`,
  pennies summing, fare projection). The calendar selectors live alongside these and reuse
  the same style; whatever ends up unreferenced once the old UI goes is deleted.
- **`app/src/features/stats/PeriodNav.tsx` / `periodOptions.ts` / `StatsLedger.tsx`** — the
  stepper/picker, the segmented options and the stacked-bar ledger. All three are expected to
  end up unreferenced and deleted (with their styles and tests) once the calendar lands.
- **`app/src/features/trips/TripList.tsx`** — the Today entry cards: the card anatomy (accent
  edge, category name, time, amount) the day level mirrors read-only. Do not couple to its
  swipe/edit behaviour; lift the visual anatomy only (extract a shared presentational piece
  only if it stays small and obvious — record the decision).
- **`app/src/data/transactions.ts` + `TransactionsProvider.tsx`** — the lifted live
  subscription (`useTransactions`) with offline cache. The calendar is a pure function of this
  stream plus a stable `today`, exactly like `computeStats` is now.
- **`app/src/lib/date.ts`** — ISO date helpers (`toISODate`, `parseISODate`, formatters).
  Extend here (or in the selectors file) rather than inventing a second date kit.
- **`app/src/lib/currency.ts` / `accent.ts` / `domain/category.ts`** — `formatGBP`,
  `accentVar`, `CATEGORY_META`/`FARE_CATEGORIES`: the split bar, legend and cards use these.
- **`app/src/styles/index.css`** — all tokens and component classes (`@theme` tokens, stats
  classes, card classes). The heat-ramp tokens and every new calendar class go here; classes
  for the removed ledger/stepper are deleted with their components.
- **`app/src/features/stats/statsSelection.test.ts`** — the selector suite (part of the 111
  passing tests). Calendar selectors get the same treatment.

---

## What changes, by zone (no code here)

**Zone 1 — calendar selectors (`app/src/features/stats/`).** A pure, tested selector module
for the calendar (suggested: `calendarSelection.ts`): per-day aggregation from the transaction
stream (date → takings, trips, per-category split — fare income only, `amount > 0`); the
quartile benchmarks over the last 90 worked days and a bin function (five bins, quartile
cuts); month summaries (total, days worked, £ per day worked, per-day cells with their
states); year summaries (12 months of mini-cell data + year totals); and navigation bounds
(earliest data day/month/year, so steppers and minis clamp correctly, never into the future).
All pure over `(transactions, today)`, memoisable, pennies maths, timezone-safe local dates.

**Zone 2 — the zoom scaffold + month level (`StatsScreen.tsx` + new components).** The Stats
body below the header becomes the calendar: zoom state (level + which month/day), the
breadcrumb, the fixed-height stage, and the month view — title/totals line, ‹ › month
steppers, the day-of-week header and the day grid with all four cell states and the today
ring. Tapping a day is wired in Phase 2 to navigate (the day view itself arrives in Phase 4 —
until then the day level renders its headline data only if trivially available, otherwise the
tap can land on a minimal placeholder that Phase 4 completes; record what was done). The
`Segmented`, `PeriodNav`, hero, KPI tiles and `StatsLedger` are removed in this phase; delete
what becomes unreferenced.

**Zone 3 — the year level.** The 12-mini-month grid with faint future months, month totals,
year totals line, and year steppers (clamped to years with data). Tapping a mini zooms to
that month; the year crumb zooms out to it.

**Zone 4 — the day level.** The headline hero with ‹ › day steppers (crossing month
boundaries, clamped first-fare → today), trips count, conditional split bar + legend,
read-only fare cards in natural flow, the day-off note, and the "Today" tag on the current
day.

**Zone 5 — styles (`index.css`).** The five heat-ramp tokens; component-layer classes for the
breadcrumb, stage, year minis, month grid + cell states, steppers, day hero, split bar and
day note. Reuse existing tokens, the card classes and `.catkey`-equivalents where they exist;
delete the classes of removed components. No raw hex in components.

**Zone 6 — tests.** Selectors: day aggregation (zero-amount rows excluded; categories
summed), quartiles/bins (cuts honoured at the boundaries; sparse-data behaviour), month/year
summaries, bounds (clamps, future exclusion). Screen: landing on the current month; breadcrumb
up; steppers sideways with clamping (including a year boundary); cell states (off, future
disabled, today ring); day view headline, conditional split bar, cards, day-off note;
loading/error states unchanged; accessibility names. Old suites for removed components go
with them; everything else keeps passing.

**Unchanged (verify, do not edit for its own sake):** the Today tab, add console, trip edit
sheet, swipe-to-delete, transactions/quick-fares data layers, toasts, Settings, `Meter`,
count-up on Today, the service worker, manifest and icons.

---

## Phase 1 — Calendar selectors

**Goal:** every number the calendar needs exists as pure, tested selector output — per-day
aggregation, quartile bins, month/year summaries, navigation bounds — with no UI change.
No git.

**Scope (in):** Zone 1 in full; Zone 6's selector tests.

**Scope (out):** any UI or style change (Phases 2–4); touching the existing screen.

**Acceptance criteria:**

- Day aggregation covers every fare-income day, excludes `amount ≤ 0` rows (tested against a
  legacy zero-row fixture) and splits by category; money maths in pennies.
- Benchmarks return the p25/median/p75/p90 of daily takings over the last 90 worked days and
  a bin function mapping any amount to bins 1–5 with the boundary semantics fixed and tested
  (below p25 / below median / below p75 / up to p90 / above p90). Sparse data (fewer than a
  handful of worked days, or none) degrades gracefully and the behaviour is tested and
  recorded.
- Month and year summaries carry exactly what the views render (cells with states, totals,
  days worked, £ per day worked); bounds clamp navigation to first-fare → today.
- Selectors are pure and memoisable on `(transactions, today)`; no component imports change.
- All checks green from `app/`, zero warnings. App behaviour visibly unchanged.

**Definition of done:** the calendar's maths is done, tested, invisible. Update Status and
Hand-off Notes (module/API names, bin boundary decisions, sparse-data behaviour), then stop.

---

## Phase 2 — The zoom scaffold + month level

**Goal:** the Stats tab **is** the calendar: it opens on the current month's grid inside the
fixed-height stage, with the breadcrumb and ‹ › month steppers working, and the old period
machinery, hero, KPI tiles and ledger gone. No git.

**Scope (in):** Zone 2; the Zone 5 styles it needs (tokens, stage, breadcrumb, month grid,
steppers); Zone 6's month/scaffold screen tests; deleting newly-unreferenced components,
selectors, styles and tests.

**Scope (out):** the year level (Phase 3) and the full day level (Phase 4).

**Acceptance criteria:**

- Stats opens at the current month: title + totals line, breadcrumb (`2026 › July` shape),
  day-of-week header, the grid with correct shading from the Phase 1 bins and all four cell
  states (worked shade, dashed past off-day, faint disabled future, amber today ring).
- ‹ › steppers flick months, cross year boundaries, and clamp at the earliest data month and
  the current month; the stage holds one height throughout; grid rows space evenly.
- The year crumb exists and leads somewhere sane for this phase (Phase 3 completes it — a
  placeholder year view or a disabled crumb are both acceptable; record the choice). Day taps
  behave as recorded in the phase notes (navigation stub or minimal headline).
- `Segmented` (period), `PeriodNav`, `TakingsHero`, the KPI tiles and `StatsLedger` no longer
  render; unreferenced files, styles and tests are deleted. Header, loading and error states
  unchanged. Reduced motion snaps; cells and steppers have accessible names.
- All checks green from `app/`, zero warnings.

**Definition of done:** the driver's month is one glance and the old chrome is gone. Update
Status and Hand-off Notes (stage height, landing/crumb/day-tap decisions, what was deleted),
then stop.

---

## Phase 3 — The year level

**Goal:** the whole year on one screen — 12 mini heatmap months feeding the same zoom — with
year totals and movement between years with data. No git.

**Scope (in):** Zone 3; its Zone 5 styles; Zone 6's year tests.

**Scope (out):** the day level (Phase 4).

**Acceptance criteria:**

- The year crumb opens the 12-mini grid: month names, correctly binned mini cells, month
  totals ("—" when empty), faint untappable future months, the today cell ringed; the year
  totals line above (total, days worked, £ a day).
- Tapping a mini zooms to that month; ‹ › at the year level move between years and clamp to
  years with data; the stage height still never changes.
- Reduced motion and accessible names hold; all checks green from `app/`, zero warnings.

**Definition of done:** year ↔ month zooming is complete and calm. Update Status and Hand-off
Notes (year stepper shape, any mini-grid rendering notes), then stop.

---

## Phase 4 — The day level

**Goal:** tapping a day lands on its headline — the amount large and centred with ‹ › day
steppers, trips count, the split when it exists, and the day's fare cards — completing the
three-level zoom. No git.

**Scope (in):** Zone 4; its Zone 5 styles; Zone 6's day tests.

**Scope (out):** editing from the day view (cards are read-only); long-press backfill (not in
scope at all).

**Acceptance criteria:**

- Day view: breadcrumb (`2026 › July › Wed 22` shape), the hero amount flanked by working
  ‹ › steppers (crossing month boundaries, clamped first-fare → today), trips count beneath,
  the split bar + swatched legend **only when both categories are present**, then the fare
  cards (Today card anatomy, category accent edge, read-only) in natural page flow — no inner
  scroll, no sticky region, no quality verdict.
- The current day carries the "Today" tag; a past day off shows the centred note instead of
  cards; the month and year crumbs zoom back up.
- Reduced motion and accessible names hold; all checks green from `app/`, zero warnings.

**Definition of done:** year → month → day → a single fare, all one visual language. Update
Status and Hand-off Notes (card reuse decision, stepper clamps), then stop.

---

## Phase 5 — Verify against the mockup

**Goal:** prove the calendar is complete, faithful to `docs/calendar-stats-mockup.html`
(relative to the codebase), and non-regressing. No git.

**Scope (in):**

- Full run-through with `npm run dev` and a `npm run build` + `npm run preview` pass, mockup
  side by side at phone width: landing view; every cell state including the today ring;
  shading sanity against the driver's real data (a known heavy day dark, a quiet day light);
  breadcrumb up from every level; month steppers across a year boundary and at both clamps;
  year minis (future faint, totals right); day view with a both-categories day, an
  all-standard day (no split bar) and a day off; day steppers across a month boundary and at
  both clamps.
- Reduced-motion pass; keyboard/AT pass over the breadcrumb, steppers and cells.
- Offline pass: aeroplane mode → the calendar renders from cache and stays navigable.
- Regression sweep: Today tab untouched (add flow, cards, edit sheet, swipe), Settings/quick
  fares fine, Stats loading/error states, service worker. All automated checks green from
  `app/`.

**Scope (out):** git and the PR (Phase 6). Deploy is **not** part of this plan.

**Acceptance criteria:** every path matches the mockup relative to the codebase; the removed
elements are verifiably absent; offline works; no regression anywhere; reduced motion snaps;
all checks green.

**Definition of done:** verified and faithful. Update Status and Hand-off Notes (what was
checked, anything deferred), then stop.

---

## Phase 6 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is
the **only** phase that touches git.

**First, check the branch and PR situation (it may have moved — do not assume):**

- Determine the correct base with `git`/`gh` so the PR shows a **clean diff of only this
  change**. `gh` is authenticated as **Protonicwave**; the repo is
  `https://github.com/Protonicwave/taxi-tracker`. At plan time the checkout is
  `feat/quick-fares` with PR #14 — that may have merged since. Branch off the base that
  contains the shipped app (check whether the working branch's three-dot diff against
  `origin/main` is empty) and create a branch such as `feat/calendar-stats`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. These must **not** be
  committed: `daily_logs.csv`, `daily_log.csv`, `migration/*` (including
  `serviceAccountKey.json` — verify it and `app/.env` stay ignored via `git check-ignore`),
  `run.bat`, `run-prod.bat`, and the loose images (`circle.PNG`, `click.PNG`, `error.PNG`,
  `icon.jpeg`, `table.PNG`, `timing.PNG`, `work.PNG`). The staged diff must contain **only**
  this change: the stats feature files (new calendar components and selectors, edited
  `StatsScreen.tsx`, deletions of the retired components/selectors), `index.css`, the test
  files, the mockups (`docs/calendar-stats-mockup.html`, `docs/earnings-bars-mockup.html` —
  the design record), and this plan doc.
- Commit with a clear message in UK English plus the repo's standard co-author trailer
  (`Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>`).
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** The Stats tab is now a calendar
>
> The old statistics page showed bars whose length depended on whichever week or month you
> were looking at, so the same day could look great one week and poor the next.
>
> Now the page is a calendar. The year shows twelve small months at a glance, shaded by how
> good each day was compared with your own usual takings. Tap a month to see it in full. Tap
> a day to see its total, the split between standard fares and school runs, and the fares
> themselves. Arrows move between months and days, and the trail at the top takes you back
> up. Today wears a gold ring, days off show a dashed outline.
>
> The shading is based on your own last ninety working days, so it adjusts to you over time
> and there is nothing to set up. Everything still works offline. The Today tab is unchanged,
> and no secrets are committed.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- The PR description follows the rules above (UK English, zero em-dashes, succinct, plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and
Hand-off Notes with the PR URL, then stop.

---

## Reference

- **Mockup / visual source of truth:** `docs/calendar-stats-mockup.html` (fully interactive,
  real data, deep links `#may` / `#day-M-D`). The design decisions inside it — no legend, no
  chips, no cell dots, no verdict text, fixed stage height, headline-then-cards day view,
  cards read-only, month-level landing — were each settled with the user. The bars
  exploration that led here is `docs/earnings-bars-mockup.html`.
- **Files at the centre of this change:** `app/src/features/stats/` (new calendar selectors
  and components; `StatsScreen.tsx` rebuilt below its header; `PeriodNav.tsx`,
  `periodOptions.ts`, `StatsLedger.tsx` expected deleted), `app/src/styles/index.css`
  (heat-ramp tokens + calendar classes, retired classes removed), the stats test files.
- **Key facts:** worked day = fare income, `amount > 0` (legacy zero rows are day-off
  markers); bins are personal quartiles over the last 90 worked days, computed live, never
  hardcoded; the mockup's £96/£151/£229/£306 are a design-time snapshot; data spans more
  than one year, so month steppers cross year boundaries and the year level is steppable;
  `TripList.tsx` is the donor for the fare-card anatomy; `useTransactions` is the only data
  source and a stable `today` keeps memoisation honest (the pattern `StatsScreen` already
  uses).
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, Visual Source of Truth);
  `STATS_REDESIGN_PLAN.md` (the current Stats machinery being partly retired);
  `QUICK_FARES_PLAN.md` (the phase protocol this plan copies).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 6. Deploy is not part of this plan.
