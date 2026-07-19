# Stats Tab — Redesign Implementation Plan

A phased plan to bring the **Stats** tab up to the approved premium redesign. Unlike the
Today redesign, this work is **not presentation-only**: it also changes how the Stats
figures are computed (calendar periods, period navigation, per-category splits). Everything
outside the Stats feature stays untouched. Each phase is designed to be executed in a
**separate chat session**. This document is the single source of truth for progress and
hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`), the instant-tabs work
(`INSTANT_TABS_PLAN.md`) and the Today redesign (`TODAY_REDESIGN_PLAN.md`). Read those for
background first if you are new to the project. The shared shell — the warm canvas, the
frosted floating tab bar, the design tokens, and the global `:focus-visible` ring — was
built by the Today redesign and already wraps the Stats tab. This plan changes the Stats
tab's **internals** only.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is
   your phase.
3. Read that phase's full section, plus the three shared sections that apply to every
   phase: **Design intent & non-negotiables**, **What changes, by zone (no code here)**,
   and **Visual source of truth**. Also read the parent `IMPLEMENTATION_PLAN.md` sections
   **Engineering Standards** and **Visual Source of Truth**, and the Today redesign's
   Hand-off Notes for how the shared tokens and component classes are organised.
4. Open the approved mockup, `docs/stats-redesign.html`, in a browser. It is the exact
   visual target. Match it, relative to the codebase. Remember the mockup **fakes its
   data**, so the data-layer behaviours (Monday to Sunday weeks, January to December years,
   period navigation, per-period category splits) are specified in prose in this document,
   not readable from the mock's numbers.
5. Do the work. Meet every item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with
   anything the next session needs (decisions, deviations, gotchas, final file names, token
   and class names you added), update the **Last updated** line, and save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:** change only the Stats feature (`app/src/features/stats/*`, the Stats
screen's own UI pieces, and the shared `index.css`/`ui` components it needs); do not touch
how data is stored, added, edited or deleted, the Firestore subscription, mutations,
`firestore.rules`, the domain schema, or the Today loop; amounts stay in **pounds** and
takings stay **fares-only** (fuel excluded), exactly as now; keep the app fully working and
accessible at every phase boundary; keep all checks green; no raw hex in component JSX, use
tokens; never commit secrets; git and the PR happen only in the final phase.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Selection layer: calendar periods and per-period category splits | **DONE** |
| 2 | Takings hero and stat tiles | **DONE** |
| 3 | Stacked-bar ledger, legend/totals line, year sparkline | **DONE** |
| 4 | Period navigation: stepper and calendar picker | **DONE** |
| 5 | Verify and deploy | **DONE** |
| 6 | Commit and PR | **DONE** |

**Last updated:** 2026-07-19 — Phase 6 complete. All phases done; the Stats redesign is
committed and open as PR #4. Project complete.

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the bottom of its phase.
Record: what you changed, the token/class/file names you added, any deviation from the
mockup and why, test changes, and anything that will trip up the next session.)_

**Phase 1 — DONE (2026-07-19).** The selection layer is now calendar-based, navigable and
category-aware. No visual change; the old Stats UI still renders (showing offset 0), now fed by
the new figures. Only `statsSelection.ts`, its test, and a two-line change in `StatsScreen.tsx`
were touched. No data-layer, Today-loop, tokens or CSS changes.

- **`computeStats(transactions, period, options?)` — new options arg.** `options` is
  `{ offset?: number; today?: string }`. `offset` defaults to `0` (current period); a positive
  offset steps into the past. `today` is the driver's local day as `YYYY-MM-DD` and defaults to
  `toISODate(new Date())` — injected so the function stays **pure** (tests pass it explicitly;
  `StatsScreen` passes a memoised real today). Type exported as `ComputeStatsOptions`.
- **`StatsSummary` gained two fields:** `offset: number` and `key: string` (the period's
  canonical identity — week → its Monday `YYYY-MM-DD`, month → `YYYY-MM`, year → `YYYY`). All
  previously-existing fields are unchanged, so `StatsScreen`/`Ledger` kept compiling.
- **`LedgerRow` gained `byCategory: Readonly<Record<FareCategory, number>>`** — per-sub-period
  takings keyed by fare category, in GBP, summing to `row.amount`. Phase 3 draws the stacked
  bars from this. `LedgerRow` is still structurally assignable to `Ledger.tsx`'s `LedgerEntry`
  (extra field), so the existing table renders untouched.
- **Calendar windows** (all anchored to `today` + `offset`, not to the data):
  - **Week = Monday–Sunday**, always 7 rows (rest/empty days included as zero). `ledgerTitle` is
    now the date range, e.g. `"13–19 Jul"` or `"29 Jun – 5 Jul"` across a month boundary.
    `comparisonLabel` is `"last week"`. `avgPerDay` = mean over **working** days only.
  - **Month** = real calendar month, weekly buckets `1–7 … 29–end`; `ledgerTitle` `"July 2026"`.
  - **Year = January–December.** Current year (offset 0) shows Jan…current month (year-to-date,
    N rows); a past year shows all 12. Row labels are bare month names `"Jan" … "Dec"`;
    `ledgerTitle` is the year `"2026"`; `comparisonLabel` is `"last year"`.
- **To-date comparison.** Only the **previous** side is truncated; the current side is always the
  full elapsed period (which for offset 0 can hold no future fares anyway). For **offset 0** the
  previous period is cut to the same span (last week to the same weekday, last month to the same
  day-of-month capped at that month's length, last year to the same month). For **offset ≥ 1**
  both sides are full periods. Still `null` when the previous side is empty.
- **New exports for Phase 4:** `computeBounds(transactions, period, today?) → StatsBounds`
  (`{ maxOffset, periodsWithData }` — `maxOffset` is the earliest reachable offset for the
  stepper's back limit; `periodsWithData` is the ascending list of canonical keys that hold
  fares, for the picker to grey the rest). Plus helpers `periodKeyAt(period, offset, today)` and
  `offsetOfKey(period, key, today)` (inverses) to map picker cells ↔ offsets.
- **`StatsScreen.tsx`:** added a stable memoised `today` (`toISODate(new Date())`, mirroring the
  Today loop's `now`/`todayISO`) and now calls `computeStats(transactions, period, { offset: 0,
  today })`. Imported `toISODate`. Nothing else changed; still shows the current period only.
- **Judgment calls / deviations:**
  - An **empty stream now yields all-zero calendar rows** (7 for week, N buckets for month,
    year-to-date months for year), not `rows: []` — because windows are anchored to `today`, not
    the data. The old "empty → `[]`" test was updated to assert all-zero rest rows instead. This
    is the honest calendar behaviour and Phase 3 mutes rest rows.
  - **Month shows all weekly buckets** of the calendar month (not truncated to elapsed weeks),
    consistent with week showing all 7 days. Only **year** truncates to elapsed months, exactly
    as the plan specifies. Noted here in case Phase 3's visuals want the current month truncated
    too — revisit if the mockup implies it.
- **Tests:** `statsSelection.test.ts` fully rewritten (18 tests): Monday–Sunday windows with rest
  days and month-boundary labels, per-row category splits summing to period totals, calendar
  month buckets, Jan–Dec year with year-to-date vs full past year, to-date vs full-to-full
  comparison for each grain (asserting the truncation actually excludes late days/months),
  fare-income-only filtering, all-zero empty summary, penny precision, `periodKeyAt`/`offsetOfKey`
  round-trips, and `computeBounds` (keys + `maxOffset` per grain, and the empty case).
- **Checks:** `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (43 tests), `vite build` all
  green from inside `app/`; no chunk-size warning regression.
- **For Phase 2:** the count-up hook the plan wants lives in the Today Meter at
  `app/src/ui/Meter.tsx` — factor it into a shared hook without changing Today. The hero should
  show `stats.total`; the tiles show `stats.trips`, `stats.avgPerDay`, `stats.bestDay` (with the
  `bestDay.date` caption). Comparison chip data is `stats.comparison` + `stats.comparisonLabel`.

**Phase 2 — DONE (2026-07-19).** The top of the Stats tab now matches the mockup: the calm
amber takings hero with a count-up, the comparison chip beneath, and the three lifted stat
tiles. Only presentation changed — no selection-layer, data-layer or Today-loop changes. The
Phase 3 ledger/category zones below are untouched (they still render the old `Ledger` table and
`CategoryRow` card, fed by the same `stats`).

- **Shared count-up hook — `app/src/ui/useCountUp.ts` (new).** Factored verbatim out of
  `Meter.tsx`. Signature changed from the old private `useCountUp(target): string` to
  **`useCountUp(target: number): number`** — it now returns the raw animated **number**, and each
  caller formats it. Same behaviour as before: exact value on first render (so first paint and
  tests see the real figure), count-up only on later changes, ease-out cubic over 420ms, instant
  jump under `prefers-reduced-motion`.
- **`Meter.tsx` refactored, behaviour identical.** It now imports the shared hook and does
  `const display = formatAmount(useCountUp(amount))` — byte-for-byte the same rendered output as
  before (the old private hook did `formatAmount(display)` internally). Removed the now-unused
  `useEffect`/`useRef`/`useState` imports. **The Today Meter is visually and behaviourally
  unchanged** (still `.meter-card` + animated `.meter-glow`).
- **`StatsScreen.tsx`:**
  - Replaced the plain bordered total card with **`TakingsHero`** (`stats.total`, `stats.comparison`,
    `stats.comparisonLabel`). Static "Total takings" label (the grain is already shown by the
    Segmented control; no period word in the hero, matching the mock). Figure counts up via the
    shared hook; £ symbol split out and dimmed.
  - **`Kpi` now takes a numeric `value` + a `format` fn** and counts up internally (each tile
    animates independently). Trips uses a new local `formatCount` (grouped integer, e.g.
    `"1,859"`, via `toLocaleString('en-GB')`, mirroring the mock's `intc`); Avg/day and Best day
    use `formatGBPWhole`; Best day keeps its `formatDayShort` caption.
  - **`Comparison`** rewritten to use the new chip classes (`stats-cmp` + `stats-cmp-up/down/flat`)
    instead of inline `color-mix` arbitrary utilities; same up/down/flat logic and text
    (`"— no prior data"`, `"▲ 9% vs last week"`). It now lives inside the hero.
  - Imports: added `formatAmount` and `useCountUp`; **removed `PERIOD_LABEL`** (no longer used —
    its export in `periodOptions.ts` stays for Phase 4's stepper). `formatGBP` is still used by the
    (untouched) `CategoryRow`.
- **New CSS component classes in `index.css`** (`@layer components`, placed right after the
  `.meter-*` block): `.stats-hero` (same warm surface/border/shadow as `.meter-card` but its **own**
  class so the reporting hero never inherits the meter's breathing glow), `.stats-hero-glow` (the
  **static** two-radial warm wash — **no** `animation`, deliberately calmer than `.meter-glow`),
  `.stats-hero-symbol` (dimmed amber £), `.stats-cmp` + `.stats-cmp-up/-down/-flat`, and `.kpi-tile`
  (`--color-panel` bg, hairline `color-mix(--color-line 55%)` border, `--radius-tile`,
  `--shadow-e1`). **No new tokens** — reused existing `e1`, radii, and `amber/green/red/teal/line`.
  No raw hex in JSX; all colour/elevation lives in these classes or existing utilities.
- **Deviations from the mock:** none of substance. Spacing uses the app's margin rhythm (`mt-3`
  gaps between hero → tiles → ledger) rather than the mock's `margin-top` values; visually
  equivalent (~12px). The hero sits directly under the Segmented control — the stepper that sits
  between them in the mock is Phase 4, so there's no stepper gap yet.
- **Tests:** no test changes needed. `statsSelection.test.ts` untouched; the shared-hook refactor
  is behaviour-preserving so `TodayScreen.test.tsx` (which renders the Meter) still passes.
- **Checks:** `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (43 tests), `npm run build` all
  green from inside `app/`; no chunk-size warning regression.
- **For Phase 3:** the ledger section in `StatsScreen.tsx` (the `<section>` wrapping `<Ledger>`)
  and the category `<section>` (the `CategoryRow` map) are what you replace with the stacked-bar
  list + legend/totals line + year sparkline. Per-sub-period splits are already on each
  `stats.rows[i].byCategory` (GBP, summing to `row.amount`); whole-period splits are
  `stats.categories`. The mock's exact bar/legend/sparkline markup and logic are in
  `docs/stats-redesign.html` (`renderRows`, `renderSpark`, and the `.strack/.sfill/.catkey/.spark`
  classes). The count-up hook is now shared at `app/src/ui/useCountUp.ts` if the total footer or
  bars want it.

**Phase 3 — DONE (2026-07-19).** The earnings breakdown now matches the mockup: one stacked-bar
row per sub-period (pounds total leading each row, bar length = takings vs the period peak, split
Standard amber / School run teal), a legend+totals line under the header, and the year-only "shape
of the year" sparkline. The old spreadsheet `Ledger.tsx` and the separate "Where it came from"
category card are gone. Only presentation changed — no selection-layer, data-layer or Today-loop
changes. Phase 4's stepper/picker is not built yet (the hero still sits directly under the
Segmented control, showing offset 0).

- **New component — `app/src/features/stats/StatsLedger.tsx`.** Takes the whole `StatsSummary` and
  renders the ledger card end to end: the title/subtitle header, the `Legend`, the year `Sparkline`
  (year grain only), the stacked-bar `LedgerRows`, and the `Footer` total line. All sub-components
  are local to this file.
  - **`LedgerRows` remounts per period** via `key={`${period}:${offset}`}` so the bars re-grow from
    zero on every period/grain change (the mock's full re-render). Inside, a `grown` state starts
    `false` (or `true` under reduced motion, read once via a local `prefersReducedMotion()` so there
    is no zero-width flash), then a single `requestAnimationFrame` flips it to `true`; the fill
    widths go `0% → target%` and the CSS `transition: width` animates them. Under reduced motion the
    global reduce rule kills the transition, so bars appear instantly at full — correct final state.
  - **Bars are data-driven over `FARE_CATEGORIES`**, not hardcoded: the **first** fare category
    (`standard_fare`) is the flexible fill (`.seg`, amber via `accentVar(CATEGORY_META[cat].accent)`),
    and every later category (`school_run`) is a fixed-width segment (`.seg-sch`, teal) whose width
    is its share of the row, with a CSS `min-width: 5px` so it never disappears. A later category is
    only drawn when its amount `> 0`. Iterating (rather than destructuring `[primary, secondary]`)
    avoids the `noUncheckedIndexedAccess` `undefined` index errors and generalises past two
    categories.
  - **Peak** = the earliest row whose amount equals the max, **only when max > 0** (so a fully empty
    period tags no "peak"; the mock would have tagged a zero row). Peak row gets the `best` class
    (amber `.stats-lamt`) and a `peak` pill. **Rest days** (`trips === 0`) get the `off` class
    (muted label/amount) and an **empty track** (no `.stats-sfill`).
  - **`Legend`** reads `stats.categories` (the authoritative whole-period split from Phase 1) and
    shows each category's colour chip, pounds and rounded percent. It uses the domain
    `CATEGORY_META` labels — **"Standard Fare" / "School Run"** — not the mock's shortened
    "Standard / School run"; a deliberate deviation to keep the app's canonical category names and
    avoid hardcoding display strings in JSX. Visually equivalent.
  - **`Sparkline`** (year only) ports the mock's `renderSpark` verbatim (viewBox 320×44, pad 4,
    ease-free area+line, amber gradient `#stats-spark-grad`, peak circle, "Shape of the year · peak
    in {label}" caption). Guards `values.length < 2` (returns `null`) so a very-early current year
    with a single month doesn't divide by zero — the mock always had ≥7 points. Colours are
    `var(--color-amber)` in SVG attrs (token, not raw hex).
  - **`Footer`** counts up both the total (via `useCountUp` + `formatGBP`) and the trip count, so
    the summary line tweens on period change like the mock. It is **not** remounted (it lives in the
    stable tree above the keyed `LedgerRows`), which is what lets its count-up play; the hero shows
    the same figure counting up too.
  - **Trip counts pluralise properly** (`plural()` → "1 trip" / "11 trips", grouped via
    `toLocaleString('en-GB')`), a small correctness improvement over the mock's always-"trips".
- **`StatsScreen.tsx`:** replaced the two `<section>`s (the `Ledger` table wrapper and the
  `CategoryRow` map) with a single `<StatsLedger stats={stats} />`. Removed the now-unused
  `CategoryRow` component and the imports it needed (`CATEGORY_META`, `accentVar`, `formatGBP`, and
  the `CategoryShare` type). Updated the file docblock. The hero/tiles from Phase 2 are untouched.
- **Deleted `app/src/ui/Ledger.tsx`** (no separate test existed; it was only used by `StatsScreen`).
- **New CSS component classes in `index.css`** (`@layer components`, right after `.kpi-tile`), all
  ported from the mock's ledger `<style>`: `.stats-ledger` (panel card, hairline border,
  `border-radius: 20px` — a raw value in the CSS layer, matching the mock; between the 16px tile and
  24px meter radii, no new token), `.stats-catkey` (+ `.kk/.kd/.kp/b`), `.stats-spark` (+ `svg/.cap`),
  `.stats-lrows/.stats-lrow(.best/.off)/.stats-ltop/.stats-llabel/.stats-ltrips/.stats-lpk/.stats-lamt`,
  the bar `.stats-strack/.stats-sfill/.seg/.seg-sch` (the `min-width:5px` guard lives here), and the
  `.stats-btotal` (+ `.tlabel/.tsub/.tamt`). Reused existing tokens (`amber/amber-soft/teal/ink/
  ink-2/muted/line/panel/panel-2`, `--shadow-e1`, `--duration-slow`, `--ease-standard`); raw
  rgba/px only inside the CSS layer, never in JSX. **No new tokens.**
- **Deviations from the mock:** (1) the legend uses the full category names, as above; (2) the mock's
  per-row **`row-enter`** fade/stagger on period change was **not** ported — only the bar-grow, which
  is the primary motion the phase calls for; the rows just swap. Noted in case Phase 5's side-by-side
  wants the stagger added. Nothing else of substance; spacing follows the app's `mt-3`/`mb-4` rhythm.
- **Tests:** none added or changed — consistent with Phase 2 (no StatsScreen/UI test exists; the
  selection-layer tests are untouched). `statsSelection.test.ts` still 18 tests.
- **Checks:** `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (43 tests), `npm run build` all
  green from inside `app/`; no chunk-size warning regression.
- **For Phase 4:** the stepper + picker slot **between** the `Segmented` control and the
  `TakingsHero` in `StatsScreen.tsx`. Everything below already recomputes purely from `stats`, so
  wiring is just: hold `offset` in state, pass `{ offset, today }` to `computeStats`, and reset
  `offset` to 0 when the grain changes (Phase 1 gives you `computeBounds`, `periodKeyAt`,
  `offsetOfKey` for bounds and picker greying). Changing `offset` already re-grows the bars and
  re-tweens the hero/tiles/footer, because `LedgerRows` keys on `offset` and the count-ups live in
  the stable tree. The mock's exact stepper/picker markup and logic (month grid, week drill, year
  list, bounds, back-to-present, backdrop dismiss) are in `docs/stats-redesign.html`.

**Phase 4 — DONE (2026-07-19).** The driver can now step between periods and jump to any one.
A `‹ label ›` stepper sits between the grain control and the hero, and tapping the label opens a
bottom-sheet calendar picker. Everything below (hero, tiles, ledger, sparkline) already recomputed
purely from `stats`, so the whole wiring was: hold `offset` in state, pass it to `computeStats`,
and reset to 0 on grain change. Only presentation/state changed — no selection-layer, data-layer or
Today-loop changes. **At this point the Stats tab is the exact replica of `docs/stats-redesign.html`.**

- **New component — `app/src/features/stats/PeriodNav.tsx`.** Exports `PeriodNav` (the stepper) and
  contains a local `PeriodPicker` (the dialog). Props: `period`, `offset`, `label`, `maxOffset`,
  `periodsWithData`, `today`, `transactions`, `onOffsetChange`. It owns only the picker-open boolean;
  `offset` lives in `StatsScreen`.
  - **Stepper.** `‹` (Previous period) steps older → `onOffsetChange(offset + 1)`, disabled at
    `offset >= maxOffset`; `›` (Next period) steps newer → `offset - 1`, disabled at `offset <= 0`
    (never into the future). The centre label is a button (`aria-haspopup="dialog"`,
    `aria-expanded`) that opens the picker; caret is the mock's chevron SVG. **Direction matches the
    mock:** left arrow pages into the past.
  - **Picker (bottom sheet, `PeriodPicker`).** Mounted only while open, so its focus-trap effect
    runs once per open. **Reuses the edit-sheet a11y pattern verbatim** (`TripEditSheet`): `role=
    "dialog"`, `aria-modal`, focus the sheet on mount, trap Tab (skipping `:disabled`), Escape
    closes, restore focus to the label on unmount, lock body scroll, backdrop `<button>` dismisses.
    Overlay is `fixed inset-0 z-50` like the edit sheet, so it covers the viewport correctly.
  - **Year grain →** a `stats-pk-list` of the years with data (newest first), each showing its total
    (`computeStats(...).total`); offset-0 reads "This year".
  - **Month grain →** a 12-month `stats-pk-grid` for `pickerYear`, with year `‹/›` arrows bounded to
    `[minYear, todayYear]` (`minYear` = earliest data year; never pages into a future year). Cells
    are `disabled` when future, or empty **and not the current selection** (see judgment call).
    Clicking jumps via `offsetOfKey('month', 'YYYY-MM', today)`.
  - **Week grain →** drills: the same month grid first (a month is enabled if a data-week's **Monday**
    falls in it), then clicking a month sets `drillMonth` and shows a `stats-pk-list` of that month's
    weeks (total + trips, offset-0 reads "This week"), with a `‹ Months` back button. Weeks are filed
    under their Monday's month, matching Phase 1's week keys and the mock's `META`.
  - **"Back to this {period}"** (`stats-pk-now`) always jumps to offset 0; backdrop tap or Escape
    dismisses without choosing.
  - Per-period totals in the lists come from real `computeStats` calls (memoised on the visible keys),
    not fake numbers — the mock's illustrative `PERIODS`/`META` arrays are **not** used; everything is
    driven by Phase 1's `computeBounds().periodsWithData`, `periodKeyAt`, `offsetOfKey`.
  - `MONTH_ABBR` ("Jan"…"Dec") is built once from `formatMonthShort(new Date(2001, m, 1))` so month
    names stay locale-consistent with the rest of the app (no hardcoded month-name strings).
- **`StatsScreen.tsx`:** added `offset` state (`useState(0)`); `computeStats` now takes `{ offset,
  today }`; added a memoised `bounds = computeBounds(transactions, period, today)`; `Segmented`
  `onChange` is now `changePeriod` (sets period **and** resets offset to 0); `stepLabel = offset === 0
  ? PERIOD_LABEL[period] : stats.ledgerTitle`. `PeriodNav` renders inside the ready branch, above
  `StatsBody`. Re-imported `PERIOD_LABEL` (Phase 2 had removed it) and `computeBounds`. Spacing:
  the Segmented wrapper lost its `mb-4` (now `mt-0.5`); the stepper carries `margin-top:14px` in its
  class; the hero gained `mt-3.5` — so grain → 14px → stepper → 14px → hero, matching the mock rhythm.
  The stepper renders only when data is ready (not during load/error), so there's never a dead control.
- **New CSS component classes in `index.css`** (`@layer components`, right after `.stats-btotal`),
  all ported from the mock's `<style>` into tokens: `.stats-stepper`, `.stats-step-arrow`
  (+`:active`/`:disabled`), `.stats-steplabel` (+`.caret`); and the picker set `.stats-picker-bg`
  (dimmed backdrop, `stats-pk-fade`), `.stats-picker-sheet` (slide-up `stats-pk-up`), `.stats-pk-back`,
  `.stats-pk-head`, `.stats-pk-title`, `.stats-pk-nav`, `.stats-pk-grid`, `.stats-pk-cell` (+`.on`
  amber / `:disabled`), `.stats-pk-list`, `.stats-pk-item` (+`.sub`/`.on`), `.stats-pk-now`. Reused
  existing tokens (`panel/panel-2/line/ink/ink-2/muted/amber/meter-bg`, `--shadow-e1`, the motion
  set). Raw hex only inside the CSS layer: the amber-on-ink `#241703` (same as `.add-button`) and the
  selected-item sub `#5a3d00`. **No new tokens.** The picker's slide/fade sit under the global
  reduced-motion guard, so it appears instantly there.
- **Judgment calls / deviations:**
  - **Stepper label uses `stats.ledgerTitle`** for past periods (e.g. week → "13–19 Jul", short
    month), where the mock printed a long-month "6 – 12 July". Deliberate: it reuses the ledger
    card's own title, so the stepper and the card below always read identically. Offset-0 uses
    `PERIOD_LABEL` ("This week/month/year").
  - **The current selection stays tappable in the month grid even with no fares** (`disabled={future
    || (!has && !on)}`), so the amber highlight of "where you are" never greys out in the rare case
    the present month/week holds no fares yet. Every **other** empty or future cell is `disabled`.
    Year and week **lists** only list periods that hold fares (from `periodsWithData`); the present is
    always one tap away via "Back to this {period}" regardless.
  - **Lists show real per-period totals** (extra `computeStats` calls); kept because the mock has them
    and they genuinely help ("which week was that?"), and they're cheap over small lists.
- **Tests:** none added or changed — consistent with Phases 2–3 (no StatsScreen/UI test exists; the
  new logic leans entirely on the already-tested pure primitives `computeBounds`, `periodKeyAt`,
  `offsetOfKey`). `statsSelection.test.ts` still 18 tests, all green.
- **Checks:** `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (43 tests), `npm run build` all
  green from inside `app/`; no chunk-size warning regression.
- **For Phase 5:** nothing structural left to build — Phase 5 is verify + deploy. Re-run the four
  checks, do the side-by-side against `docs/stats-redesign.html` (calm hero/count-up, tiles, stacked
  amber/teal ledger + legend + year sparkline, **stepper bounds**, **calendar picker**: month grid,
  week drill, year list, greyed empty/future cells, back-to-present, backdrop dismiss), then deploy
  via the service-account non-interactive method (see the plan's Phase 5 and `IMPLEMENTATION_PLAN.md`).
  On-device is the user's step. Do **not** touch git until Phase 6.

**Phase 5 — DONE (2026-07-19).** Verified end to end and deployed to live Hosting. No code
changed — this was a verify-and-ship phase. The Stats tab is the exact replica of
`docs/stats-redesign.html`, backed by real calendar-period maths.

- **All four checks green from inside `app/`** (Node prefixed on the Bash tool):
  - `tsc -b` — exit 0, clean.
  - `eslint . --max-warnings 0` — exit 0, zero warnings.
  - `vitest run` — 43 tests across 6 files all pass (incl. the 18 `statsSelection` tests).
  - `npm run build` (`tsc -b && vite build`) — built in ~2.7s, 171 modules, PWA precache 20
    entries. **No chunk-size warning** (the manually-chunked `firebase-firestore` bundle is
    478.81 kB / 138.22 kB gzip, same as prior phases — Rollup emits no size warning). No
    regression.
- **Code-level side-by-side against `docs/stats-redesign.html`** (browser check is the user's
  on-device step): `StatsScreen.tsx` composes the full mock surface in order — header
  (Statistics / Earnings overview + SyncIndicator + AccountMenu) → `Segmented` grain control →
  `PeriodNav` (stepper + calendar picker) → `TakingsHero` (amber count-up total + comparison
  chip) → three `Kpi` tiles (Trips / Avg per day / Best day with caption, each counting up) →
  `StatsLedger` (stacked amber/teal bars + legend/totals line + year sparkline). All wired to
  the offset/grain state; matches Phases 2–4 hand-offs.
- **Deploy — non-interactive service-account method** (from repo root):
  `GOOGLE_APPLICATION_CREDENTIALS=migration/serviceAccountKey.json npx firebase-tools deploy
  --only hosting --project taxi-tracker-70f05 --non-interactive`. **Deploy complete**, release
  finalised. 17 files found in `app/dist`, 5 new files uploaded. **Live at
  https://taxi-tracker-70f05.web.app.** `--only hosting` was used, so `firestore.rules` and
  indexes were **not** touched (no rules change in this redesign).
- **Deploy prerequisites confirmed:** `firebase.json` (hosting `public: app/dist`, SPA rewrite),
  `.firebaserc`, and `migration/serviceAccountKey.json` all present at the expected paths.
- **On-device verification is the user's step** — pending. Confirm on a real phone: total counts
  up on period change, stacked bars read clearly, weeks run Mon–Sun, years are Jan–Dec, stepper
  and picker move/jump between periods, and the Today tab + instant tab switching still work.
- **No git touched** — that is Phase 6.
- **For Phase 6:** nothing to build. Confirm current `main`/PR state (the Today redesign was
  PR #3 — check whether it merged), branch off the branch carrying the app, and open a PR
  **targeting `main`** containing **only** the Stats source files, this plan doc, and
  `docs/stats-redesign.html`. Leave the unrelated working-tree files out (`daily_logs.csv`, the
  `migration/` and `run*.bat` changes, the stray `*.PNG` files). Verify no secrets are staged
  (`app/.env`, `migration/serviceAccountKey.json`, PNGs, `__pycache__`, `node_modules`, `dist`
  via `git check-ignore`). Use the ready-made PR description in the Phase 6 section verbatim.

**Phase 6 — DONE (2026-07-19).** The Stats redesign is committed and open as a pull request
targeting `main`. This was the only phase to touch git; no code changed.

- **Branch situation resolved before branching.** The Today redesign (PR #3, `feat/today-redesign`)
  had **merged** into `main` (`origin/main` at `4b6451f`), and its remote branch was deleted.
  Local `main` was stale (behind 7). The Stats work was sitting uncommitted on the old
  `feat/today-redesign` branch, whose tip (`8b72197`) was an ancestor of `origin/main` with an
  **identical tree** (`git diff --stat 8b72197 origin/main` was empty). So the branch was cut from
  `origin/main` directly — `git checkout -b feat/stats-redesign origin/main` — carrying the
  uncommitted working tree over cleanly, so the PR diff is only this Stats redesign.
- **Staged exactly the 11 Stats files**, nothing else: `StatsScreen.tsx`, `statsSelection.ts`,
  `statsSelection.test.ts`, `PeriodNav.tsx`, `StatsLedger.tsx` (all under `app/src/features/stats/`),
  `app/src/ui/useCountUp.ts`, `app/src/ui/Meter.tsx`, the deleted `app/src/ui/Ledger.tsx`,
  `app/src/styles/index.css`, `STATS_REDESIGN_PLAN.md`, and `docs/stats-redesign.html`.
- **Left the unrelated working-tree noise out** (still uncommitted on disk, as the earlier phases
  intended): `daily_logs.csv`, `migration/package.json`, `migration/import-new.mjs`,
  `migration/package-lock.json`, `run.bat`, `run-prod.bat`, and the stray setup PNGs
  (`circle/error/line/table/timing.PNG`).
- **No secrets staged — verified.** `git check-ignore` confirmed `app/.env`,
  `migration/serviceAccountKey.json`, `app/node_modules`, `app/dist` and `migration/__pycache__`
  are all ignored (both secret files exist on disk but stay untracked). A scan of the staged diff
  found only textual **references** to `serviceAccountKey.json` inside this plan doc (path mentions
  in the deploy notes), no key material, `.env` values or API keys.
- **Commit `e367da5`** on `feat/stats-redesign`: "Redesign the Stats tab", UK English, with the
  standard `Co-Authored-By` trailer. 11 files changed, +3303 / −446.
- **PR #4 — https://github.com/Protonicwave/taxi-tracker/pull/4** — base `main`, head
  `feat/stats-redesign`, using the plan's ready-made description (UK English, plain English, no
  em-dashes). `gh pr view` confirmed the base, head and the exact 11-file list.
- **Nothing left to do.** The redesign is deployed (Phase 5) and now on the PR. Merging PR #4 is the
  user's call; on-device verification of the live app remains the user's step.

---

## Design intent & non-negotiables (read every phase)

**The goal:** the Stats tab should feel as premium and finished as the redesigned Today
tab, an exact visual replica of `docs/stats-redesign.html` but built the codebase's way
(React, Tailwind v4, the token and component-class system in `app/src/styles/index.css`),
and it should let the driver browse his earnings over time. The figures must stay correct.

**Non-negotiables that every phase must hold true:**

- **Amounts stay in pounds; takings stay fares-only.** Every figure derives from income
  transactions in a fare category (`standard_fare`, `school_run`), exactly as `computeStats`
  does today. `fuel` and `expense` records never enter a takings figure. No schema or data
  change; the transaction stream is read-only input.
- **The data layer is untouched.** No edits to `app/src/data/*`,
  `app/src/lib/firebase/*`, the mutations, the subscription, `firestore.rules`, or the
  domain schema. The only "maths" that changes is the **Stats selection layer**
  (`app/src/features/stats/statsSelection.ts`), which is a pure function over the live
  transaction array. It stays pure and unit-tested.
- **Do not touch the Today loop.** `app/src/features/trips/*` and `app/src/ui/Meter.tsx`
  (the Today hero) keep their exact current behaviour. If you reuse a Today piece (for
  example the count-up), factor it into a shared helper without changing Today's behaviour.
- **Accessibility is preserved and extended.** Keep the header's account menu and sync
  indicator. The new stepper and picker must be fully keyboard operable, with labelled
  controls, a dialog role on the picker, disabled (not just greyed) unavailable cells, and
  the shared focus ring intact. Figures that must line up use the `mono` tabular class.
- **Motion respects `prefers-reduced-motion`.** The global reduce rule in `index.css`
  already disables animation and transition. Every count-up and bar-grow must degrade to an
  instant, correct final state (the count-up must also show the final value on first render,
  as the Today Meter does).
- **Single committed light theme.** Light only, as the rest of the app.
- **No raw hex in component JSX.** Any new colour, elevation, motion or radius value is a
  token in `index.css` (`@theme` or `:root`) referenced through a Tailwind utility or a
  component class in `@layer components`, following the existing pattern (`.meter-card`,
  `.keypad-key`, `.tab-bar`, and so on). Raw rgba/hex is acceptable **inside** a component
  class in the CSS layer, not in JSX.
- **Keep the checks green at every phase.** `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `npm run build`, all from inside `app/`, must pass with zero warnings. Node
  is at `C:\Program Files\nodejs`; on the Bash tool prefix commands with
  `export PATH="$PATH:/c/Program Files/nodejs"`.

**Scope boundary.** This is the Stats tab only. The shell, tab bar and shared tokens are
already in place from the Today redesign; do not restyle them. Do not touch the Today tab.

---

## What changes, by zone (no code here)

A map of the Stats surface and the files each zone lives in. Descriptions only.

- **Selection layer** — `app/src/features/stats/statsSelection.ts` (+ its test). Today it
  computes: week = last 7 **active** days, month = latest month with activity, year = last
  12 months (rolling), plus a single whole-period category split. Target: **calendar**
  periods (Monday to Sunday weeks, real calendar months, January to December years), a
  **navigation offset** so any past period can be selected, a **per-sub-period category
  split** (so each ledger bar can be drawn as Standard vs School run), an **available-periods
  list** (which periods actually have fares, for the picker to grey the rest and for the
  stepper bounds), and a fairer **comparison** for in-progress periods. See Phase 1.
- **Header** — `app/src/features/stats/StatsScreen.tsx`. "Statistics / Earnings overview"
  plus the sync indicator and account menu. Keep as is.
- **Grain control** — the `Segmented` Week / Month / Year control (`app/src/ui/Segmented.tsx`,
  `app/src/features/stats/periodOptions.ts`). Keep; the stepper and picker sit beneath it.
- **Takings hero** — new. A light, amber-forward card like the Today Meter but **calmer**
  (a static warm glow, no breathing or drift, so the live Today meter stays the only animated
  hero), showing the period total with a **count-up** on period change, and the comparison
  chip beneath. Replaces today's plain bordered total card. See Phase 2.
- **Stat tiles** — the Trips / Avg per day / Best day tiles. Lift onto the elevation
  system, count the figures up on change, keep the Best day caption. See Phase 2.
- **Ledger** — replace the spreadsheet table (`app/src/ui/Ledger.tsx`) and the separate
  "Where it came from" category card with a single **stacked-bar list**: one row per
  sub-period, the exact pounds total leading the row, a bar whose length is the takings and
  whose two colours are Standard (amber) and School run (teal), the peak tagged, rest days
  muted. A combined **legend + period totals** line sits under the header (names the colours
  and gives the period's Standard and School run pounds and percentages). The **year** view
  gets a small area-and-line **sparkline** ("Shape of the year") above the rows. See Phase 3.
- **Period navigation** — new. A **stepper** (`‹ label ›`) for plus or minus one period, and
  tapping the label opens a **calendar picker** to jump to any period. See Phase 4.
- **Styles** — `app/src/styles/index.css`. New component classes and any new tokens for the
  calm hero, the stat tiles, the stacked bars, the legend line, the sparkline, the stepper
  and the picker. Reuse existing tokens (elevation `e1`/`e2`, the motion set, radii, and the
  `amber`/`teal`/`green`/`red` colours) wherever possible.

---

## Visual source of truth

- **The target:** `docs/stats-redesign.html` — the approved, interactive mockup. Open it in
  a browser and match it: the calm amber hero with the count-up, the three stat tiles, the
  stacked amber/teal bars with the pounds total leading each row, the legend-and-totals line,
  the year sparkline, the Week/Month/Year grain control, the stepper, and the tap-to-open
  calendar picker (month grid, month-to-week drill, year list, greyed empty and future
  cells, "Back to this period").
- **The mock fakes its data.** Its history, its per-day category splits and its comparison
  numbers are illustrative. Use it for **look, layout, motion and interaction**. For the
  **behaviour** (which periods exist, calendar boundaries, how the comparison treats an
  in-progress period, how the picker greys cells), follow the prose in the phase sections.
- **Reading the mock:** the `<style>` block names every value; mirror those into tokens and
  component classes rather than copying hex into JSX. The `<script>` shows the exact
  interaction logic for the count-up, the stacked bars, the stepper, and the picker (month
  grid, week drill, year list, bounds, back-to-present); reuse that logic when you build the
  React equivalents.

---

## Phase 1 — Selection layer: calendar periods and per-period category splits

**Goal:** make the Stats maths calendar-based, navigable, and category-aware, so the later
presentation phases have the data they need. No visual redesign in this phase; the existing
Stats UI keeps rendering, now fed by the new figures.

**Scope (in):**

- Rework `app/src/features/stats/statsSelection.ts` (keep it pure and unit-tested):
  - **Week = Monday to Sunday.** Show all seven days of the calendar week, including days
    with no fares (they read as rest days, zero takings, zero trips). `Avg / day` stays the
    mean over the **working** days only (days with at least one fare), matching today's
    "active day" behaviour. `Best day` stays the single highest-takings day in the week.
  - **Year = January to December** (calendar year), not a rolling 12 months. The current
    year shows the elapsed months to date; a past year shows all twelve.
  - **Month** stays a real calendar month (this already matches).
  - **Navigation offset.** `computeStats` (or a new sibling) accepts *which* period to
    summarise: the current one, or an older one, for each grain. Offset 0 is the current
    period. Keep the function pure and memoisable on its inputs.
  - **Per-sub-period category split.** Each ledger row (a day, week or month) carries its
    Standard and School run pounds, computed from the real transactions in that sub-period,
    so Phase 3 can draw the stacked bars. The whole-period Standard/School totals (for the
    legend line) are the sums of these.
  - **Available periods + bounds.** Expose, per grain, which periods actually contain fares
    (earliest to latest), so Phase 4's picker can grey out empty periods and the stepper can
    stop at the earliest data and never step into the future.
  - **Fairer comparison for in-progress periods.** The comparison is the shown period versus
    the immediately preceding same-grain period. For the **current, in-progress** period,
    compare **like-for-like to date** (this week to date versus the same weekday span last
    week; this month to date versus the same day-of-month span last month; this year to date
    versus the same month span last year), so a half-finished period does not read as a
    crash. Completed (past) periods compare full to full. Still `null` when there is no prior
    data.
- Update `StatsScreen.tsx` only as much as needed to keep it compiling and rendering with the
  **existing** visual (it will be restyled in Phases 2 to 4). It should show the current
  period (offset 0) for the selected grain.
- **Tests:** rewrite/extend `statsSelection.test.ts` for the new rules: Monday to Sunday week
  windows with rest days, January to December year windows and year-to-date, per-sub-period
  category splits summing to the period totals, offset selection of a past period, the
  available-periods list and bounds, and the to-date comparison. Cover the empty-stream and
  no-prior-data cases.

**Scope (out):** any visual restyle (Phases 2 to 4); the stepper/picker UI (Phase 4, though
the data it needs — offset, available periods — is built here); deploy; git.

**Acceptance criteria:**

- Week figures cover the current Monday to Sunday with rest days shown; year figures cover
  the calendar year to date; month is the calendar month.
- The function can return any past period by offset, exposes which periods have data and the
  earliest/latest bounds, and returns per-sub-period Standard/School splits that sum to the
  period totals.
- The current-period comparison is to-date and like-for-like; past periods compare full to
  full; no prior data yields `null`.
- The Stats tab still renders (old look is fine) and every check passes clean from inside
  `app/`.

**How to verify:** unit tests cover the windows, splits, offsets, bounds and comparison. In
dev, open Stats and confirm the week now reads as a calendar week and the year as the
calendar year, with sensible figures.

**Definition of done:** the selection layer is calendar-based, navigable and category-aware,
fully tested, app still renders, checks green. Update Status and Hand-off Notes (record the
new function signatures, the returned shapes, and the exact test changes), then stop.

---

## Phase 2 — Takings hero and stat tiles

**Goal:** the top of the Stats tab matches the mockup: the calm amber money-hero with a
count-up, the comparison chip, and the three lifted stat tiles.

**Scope (in):**

- Add the **takings hero**: a light white-to-cream, amber-figure card with the strong hero
  elevation, a **static** warm glow (no breathing or drifting — the live Today meter stays
  the only animated hero), a static "Total takings" label, and the period total in amber. The
  total **counts up** when the period changes, shows the exact value on first render, and
  jumps instantly under reduced motion. Reuse the Today Meter's count-up by factoring it into
  a shared hook (for example `app/src/ui/useCountUp.ts`) without changing the Today Meter.
  Do not reuse `.meter-card` as-is if that would animate the glow; add a calm hero class.
- Beneath the figure, the **comparison chip**: green up, red down, and a neutral "no prior
  data" state, mirroring the current `Comparison` component's logic and the mockup's styling.
- Restyle the three **stat tiles** (Trips, Avg per day, Best day) onto the elevation system
  (soft `e1`, hairline border), with the figures **counting up** on change and the Best day
  caption kept.
- Put any new appearance values into `index.css` component classes/tokens; no raw hex in JSX.

**Scope (out):** the ledger and category split (Phase 3); the stepper/picker (Phase 4).

**Acceptance criteria:**

- The hero matches the mockup: light, centred, amber figure, static glow, count-up on change,
  comparison chip beneath, and it degrades to instant under reduced motion.
- The three tiles match the mockup and count up; Best day still shows its date caption.
- The Today Meter is unchanged. All checks green; tests still pass.

**How to verify:** in dev, switch Week/Month/Year and watch the total and tiles count up;
toggle OS reduced motion and confirm instant, correct values; confirm the Today tab's hero is
untouched.

**Definition of done:** the hero and tiles match, Today untouched, checks green. Update Status
and Hand-off Notes (record the shared count-up hook and the new classes), then stop.

---

## Phase 3 — Stacked-bar ledger, legend/totals line, year sparkline

**Goal:** the earnings breakdown matches the mockup: one stacked-bar row per sub-period, the
pounds total leading each row, the legend-and-totals line, and the year sparkline. The
separate "Where it came from" card is removed.

**Scope (in):**

- Replace the spreadsheet table (`app/src/ui/Ledger.tsx`) and the separate category card with
  a **stacked-bar list** (most likely a new component under `app/src/features/stats/`):
  - One row per sub-period (day for week, week for month, month for year).
  - The exact pounds total **leads** each row (with the trip count as a quiet suffix), so the
    numerical detail is kept.
  - A bar whose **length** is the period's takings (relative to the period's peak) and whose
    **split** is Standard (amber) and School run (teal), from Phase 1's per-sub-period splits.
    Give the smaller segment a minimum visible width so School run never disappears.
  - The **peak** sub-period tagged and its figure in amber; **rest days** (zero) muted with an
    empty track.
  - Bars grow to their length on period change; reduced motion shows them instantly at full.
- Add the **legend + period totals** line under the ledger header: the two colour chips with
  each category's pounds and percentage for the whole period (this replaces the deleted card
  and doubles as the colour key).
- Add the **year sparkline**: a small amber area-and-line trend above the rows for the year
  grain only, with the peak marked and a short caption. Hidden for week and month.
- Remove the now-unused `Ledger.tsx` (and its test if separate) and the old inline
  `CategoryRow` markup, cleanly.

**Scope (out):** the stepper/picker (Phase 4); deploy; git.

**Acceptance criteria:**

- The ledger matches the mockup: pounds total leading each row, stacked amber/teal bars sized
  by takings, peak tagged, rest days muted, and the bars grow in (instant under reduced
  motion).
- The legend/totals line shows both categories' pounds and percentages for the period and
  updates with the period.
- The year view shows the sparkline above the rows; week and month do not. The old table and
  category card are gone. All checks green.

**How to verify:** in dev, on Week see seven bars split by fare type with rest days empty and
the legend totalling the split; on Month and Year see the weekly/monthly bars; on Year see the
sparkline. Confirm figures match the tiles and hero.

**Definition of done:** the ledger, legend line and sparkline match; the old table and card
are removed; checks green. Update Status and Hand-off Notes, then stop.

---

## Phase 4 — Period navigation: stepper and calendar picker

**Goal:** the driver can move between periods and jump to any one, matching the mockup, backed
by Phase 1's offset and available-periods data.

**Scope (in):**

- Add the **stepper** beneath the Week/Month/Year control: a `‹ label ›` row where the arrows
  move plus or minus one period and the label reads the current period ("This week", a date
  range, "June 2026", "2026", and so on). Bounds: the forward arrow is disabled on the current
  period (never step into the future), the back arrow stops at the earliest period with data.
  Everything below (hero, tiles, ledger, sparkline) recomputes and animates on each step.
- Make the label a button that opens a **calendar picker** (a dialog):
  - **Month and Year grains** open a 12-month grid with year arrows; tapping a month jumps to
    it. For **Year grain**, a short list of the years that have data.
  - **Week grain** drills: pick the month, then that month's weeks appear; pick a week.
  - **Grey out and disable** periods with no fares and any future period. Highlight the current
    selection.
  - A **"Back to this week/month/year"** control snaps to the present; tapping the dimmed
    backdrop dismisses without choosing.
- Wire it to Phase 1's selection layer: the picker only enables periods the data says exist,
  and selecting one sets the offset that drives the whole screen.
- Switching grain resets to the current period. Keep it keyboard operable and labelled; the
  app's global focus ring already handles focus styling (no extra oval — that was a mock-only
  artifact).

**Scope (out):** deploy; git.

**Acceptance criteria:**

- The stepper moves one period at a time with correct bounds (no future, stops at earliest
  data) and the whole screen recomputes.
- The label opens the picker; month/year grains use the month grid / year list, week grain
  drills month then week; empty and future periods are disabled; the current selection is
  marked; "Back to this period" and backdrop-dismiss work.
- Selecting any period updates the hero, tiles, ledger and sparkline. Keyboard and
  screen-reader users can operate the stepper and picker. All checks green.

**How to verify:** in dev, step back through several weeks and watch "no prior data" appear at
the oldest; open the picker and jump to a specific month and a specific week; switch to Year
and jump between calendar years; confirm empty/future cells are disabled and the present is one
tap away.

**Definition of done:** navigation matches the mockup and is accessible; checks green. **At
this point the Stats tab is the exact replica of `docs/stats-redesign.html`.** Update Status
and Hand-off Notes, then stop.

---

## Phase 5 — Verify and deploy

**Goal:** prove the whole Stats redesign end to end and get it onto the live app.

**Scope (in):**

- Re-run the full suite from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `npm run build`. All clean, no chunk-size warning regression.
- Do a final side-by-side pass against `docs/stats-redesign.html`: the calm hero and count-up,
  the tiles, the stacked amber/teal ledger with the pounds totals and legend line, the year
  sparkline, the stepper bounds, and the calendar picker (month grid, week drill, year list,
  greyed cells, back-to-present).
- Deploy to Firebase Hosting using the **established non-interactive method** (the CLI cannot
  log in interactively on this machine): from the repo root, with the migration service
  account, run `firebase-tools deploy --only hosting --project taxi-tracker-70f05
  --non-interactive` via `npx firebase-tools`, with
  `GOOGLE_APPLICATION_CREDENTIALS=migration/serviceAccountKey.json`. See `IMPLEMENTATION_PLAN.md`
  and the Today redesign's Phase 6 notes for the exact command and caveats. **No rules change**
  in this work, so do not touch `firestore.rules`.
- **On-device verification (the user's step):** open the live app, sign in, and confirm on a
  real phone: the total counts up when changing period, the stacked bars read clearly, weeks
  run Monday to Sunday, years are January to December, the stepper and picker move between and
  jump to periods, and the Today tab and instant tab switching still work.

**Scope (out):** git and the PR (Phase 6).

**Acceptance criteria:**

- All automated checks pass and the production build succeeds with no new warnings.
- The live Hosting URL serves the redesigned Stats tab.
- On a real device the redesign matches the mockup and every existing behaviour still works.

**Definition of done:** verified and live. Update Status and Hand-off Notes (record the deploy
result and the on-device confirmation), then stop.

---

## Phase 6 — Commit and PR

**Goal:** the redesign is committed with a clear, professional message and is on GitHub as a
pull request. This is the **only** phase that touches git.

**First, check the branch and PR situation** (it may have moved since this plan was written):

- Confirm what `main` carries now (the Today redesign was PR #3; check whether it has merged).
- Create a new branch off the branch that carries the app (almost certainly `main`), for
  example `feat/stats-redesign`, and open a PR **targeting `main`** so the diff is only this
  Stats redesign. Decide with the current state; do not assume.

**Scope (in):**

- Confirm no secrets are staged: `app/.env`, `migration/serviceAccountKey.json`, the setup
  PNGs, `__pycache__`, `node_modules` and `dist` must all stay ignored (`git check-ignore`).
  The staged diff should contain **only** the Stats source files this redesign touches, this
  plan doc, and `docs/stats-redesign.html`. Leave unrelated working-tree files (for example
  `daily_logs.csv`, the `migration/` and `run*.bat` changes, and the stray `*.PNG` files) out
  of the commit, as the earlier phases did.
- Commit with a clear, professional message in UK English, plus the repo's standard co-author
  trailer.
- Push and open the PR with the description below.

**PR description (use as is — UK English, plain English, no em-dashes, succinct):**

> **Title:** Redesign the Stats tab
>
> This gives the Stats tab a more polished, finished look and adds a way to look back over
> time, while keeping the figures accurate.
>
> What changed:
> - The total for the period now sits in a light amber card at the top and counts up when you
>   change period
> - Trips, average per day and best day are shown as clear stat tiles
> - Each day, week or month is shown as a bar, split by fare type so you can see where the
>   money came from
> - You can move between periods with the arrows, or tap the date to jump to any week, month
>   or year
> - Weeks now run Monday to Sunday, and years are calendar years from January to December
>
> How it behaves is otherwise the same. It reads the same saved fares, amounts are still in
> pounds, fuel is still left out of takings, and offline and tab switching still work.
>
> No secrets are committed.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message, and the PR shows this change.
- The PR description follows the rules above (UK English, plain English, no em-dashes,
  succinct, plain language a non-developer can follow).
- No secret files appear in the diff.

**Definition of done:** committed and on the PR. Update Status (all phases done) and Hand-off
Notes (record the PR URL), then stop.

---

## Reference

- **Target mockup:** `docs/stats-redesign.html` (open in a browser; the exact visual target;
  data is faked, behaviours are specified in this doc).
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (shipped app; Engineering Standards, Visual
  Source of Truth, deploy notes), `INSTANT_TABS_PLAN.md`, and `TODAY_REDESIGN_PLAN.md` (the
  phase/hand-off pattern, the shared tokens and component classes, and the deploy and git
  specifics this plan reuses).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node is
  at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Files at the centre of this redesign:** `app/src/features/stats/statsSelection.ts` (and
  its test), `app/src/features/stats/StatsScreen.tsx`, `app/src/features/stats/periodOptions.ts`,
  `app/src/ui/Ledger.tsx` (to be replaced), `app/src/ui/Segmented.tsx`, `app/src/ui/Meter.tsx`
  (count-up source, do not change its behaviour), and `app/src/styles/index.css`. New
  components (hero, stacked-bar ledger, stepper, picker) live under
  `app/src/features/stats/` or `app/src/ui/`.
- **Do not touch:** `app/src/data/*`, `app/src/lib/firebase/*`, `firestore.rules`, the domain
  schema, the Today loop (`app/src/features/trips/*`), and the shared shell/tab bar/tokens
  already shipped by the Today redesign.
- **Firebase project:** `taxi-tracker-70f05`. Live at `https://taxi-tracker-70f05.web.app`.
  Deploy via the service-account, non-interactive method (firebase-tools not installed
  globally; use `npx firebase-tools`).
- **Repo / PR:** `https://github.com/Protonicwave/taxi-tracker`. `gh` is authenticated as
  **Protonicwave**. `main` carries the app.
