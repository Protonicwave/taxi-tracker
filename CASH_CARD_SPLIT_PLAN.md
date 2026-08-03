# Cash or Card, in Stats: the Gated Split Strip

A focused plan to answer one question the driver asks: **how much of this period came in as
cash, and how much on card?** The answer is one line, the **split strip**, sitting between the
Stats hero and the calendar at every zoom level. It has four states and never shows a
percentage that needs a caveat. Each phase is executed in a **separate chat session**. This
document is the single source of truth for progress and hand-off between sessions.

This is a follow-up to the shipped payment method field (`CASH_CARD_PLAN.md`, PR #21), which
records `paymentMethod` on every new fare and leaves legacy fares with none. It builds on the
calendar Stats tab (`CALENDAR_STATS_PLAN.md`) and its hero (`STATS_HERO_PLAN.md`). Read those
for background if you are new to the project.

**This plan is read only.** Nothing here writes to Firestore, changes `firestore.rules`, adds a
field, or backfills anything. It reads what is already there and reports it honestly.

---

## Sizing note (read before you start a phase)

Every phase below is scoped to **one session at medium effort**. Each one names the files in
scope, says what is out of scope, and lists acceptance criteria you can check without
guessing. If a phase looks like it is growing past its file list, that is a signal you have
drifted, not a signal to keep going. Stop, finish what the phase asks for, and write the rest
into the hand-off notes for the next session.

Do not read the whole codebase. Each phase names what to read.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase:
   **Design intent and non-negotiables**, **Visual source of truth**, **How it works today**,
   and **What changes, by zone**. Also read the parent `IMPLEMENTATION_PLAN.md` sections
   **Engineering Standards** and **Visual Source of Truth**; the same bar applies here.
4. Open the approved mockup, `docs/cash-card-gated-mockup.html`, in a browser. Use the rail to
   visit all four states (August covered, July narrowed, June locked, 2026 the year), tap the
   strip to open the sheet, and tap a day cell to see a single day. That is the exact target
   behaviour. Match it, relative to the codebase.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with
   anything the next session needs (decisions, deviations, gotchas, final names), and save
   this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **The gate is a date, not a threshold.** There is no percentage threshold anywhere in this
  design. The boundary is the earliest fare that carries a payment method, **derived from the
  data** in the pass that already builds the calendar. It is never hardcoded and never
  configurable. If the driver ever tags an old fare by hand, the boundary moves on its own.
- **Four states, no fifth.** A period is `covered` (every worked day in it is on or after the
  boundary), `narrowed` (it straddles the boundary, so the answer covers only the part on or
  after it, labelled), `locked` (every worked day predates the boundary), or `absent` (no
  worked days at all).
- **Narrow rather than refuse.** A period that straddles the boundary still gets an exact
  answer over its covered part, with the range said plainly on the strip and again in the
  sheet. This is still gated: never a partial percentage, never a caveat to read past.
- **Mix on the strip, pounds in the sheet.** The strip carries two percentages. The pounds are
  the follow-up, one tap away.
- **Locked is not a button.** It keeps the same seat and the same height so nothing shifts as
  the driver flicks months, but there is nothing to tap and be disappointed by.
- **Read only, and honest-optional stands.** No backfill, no guessing, no inference from the
  fare amount or category, no writes of any kind. Legacy fares keep no method.
- **Money in pennies, GBP at the edge.** Match `calendarSelection`: sum in pennies, divide out
  once, so no float drift. Percentages are computed from the pennies.
- **Percentages always sum to 100.** Round cash, then take card as the remainder. Never round
  both independently.
- **Fare income only, amount above zero.** The legacy import wrote explicit zero-amount rows as
  day-off markers. They must never count as fares, or a clean month will read as locked
  forever. `computeCalendar` already filters this way; stay inside it.
- **Meaning colours from themed tokens, never raw hex.** Cash reads in the themed green and
  card in neutral ink, resolved through the existing `paymentColourVar`. Both must hold in dark
  mode and under every accent preset. The payment axis is deliberately not the category accent.
- **The strip must not make any level scroll.** The Stats frame is one screen at every zoom.
  Adding a line above the stage is the whole risk of this feature. See the height note in
  **What changes, by zone**.
- **Reduced motion snaps everything.** The global reduced-motion guard should cover the strip
  and the sheet; verify it rather than assuming it.
- **The Today tab is untouched.** No change to the console, the keypad, the Add ritual, or the
  trips sheet.
- No new dependency. Keep the app fully working and all checks green at every phase boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`,
  `eslint . --max-warnings 0`, `vitest run`, `vite build`. On the Bash tool prefix Node
  commands with `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on
  this machine). Note that `vitest` does not run in CI, so a red test here is only caught here.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | The selectors: per-day methods, the derived boundary, the split | DONE |
| 2 | The split strip, at every zoom | DONE |
| 3 | The "How it was paid" sheet | DONE |
| 4 | Verify against the mockup, both themes, every accent | DONE |
| 5 | Commit and PR | DONE |

**Last updated:** 2026-08-03 (Phase 5 done: PR #32 open against `main`, CI green. All five
phases complete; the plan is closed apart from the user's merge gates).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 5 — commit and PR. PR #32, CI green.** Branch `feat/cash-card-split`, cut from
`origin/main` at `0267aaa` (which already contained the current local branch, so the working
tree carried over with no conflict). One commit, `5a3ab19`, twelve files: the six changed
sources, the four new component and test files, `docs/cash-card-gated-mockup.html` and this
plan. All four checks green from `app/` before committing (351 tests). No unrelated file was
staged — `daily_logs.csv`, `daily_log.csv`, `migration/`, `run.bat`, `run-prod.bat`, the loose
screenshots, `icon.jpeg` and the two other mockups are all still untracked or unstaged, and
`app/.env` and `migration/serviceAccountKey.json` were confirmed ignored via `git check-ignore`.
The Phase 2/4 harness files are absent. CI: `build_and_preview` and `Deploy Preview` both pass.

Two deviations from the phase as written, both deliberate:

1. **Two commits, not one.** The PR number does not exist until the PR is opened, so closing out
   this file is a second `docs:` commit on the same branch, following the repo's own convention
   (`e67e7e3`, the keypad squircle plan).
2. **The PR body is verbatim, so the year overflow is not in it.** The plan said to use the text
   as written and to add the `.cal-stage.year` floor change only if the user asked for it. He
   did not, so it stays out. **This is still open and still needs his call** — see the Phase 4
   note. The same goes for the missing payment tag on the Stats day level's fare cards.

Left for the user: the three device checks in the PR body are merge gates, then merge and deploy.

**Phase 4 — the verification pass.** All four checks green from `app/` (351 tests, unchanged).
**No code was changed.** The pass found no drift that was this feature's to fix, and the two
things it did find are both the user's call, recorded below rather than fixed quietly.

How it was verified, so the next session can trust it or repeat it: a throwaway Vite harness
(`harness.html`, `src/harness.tsx`, `vite.harness.config.ts`) rendered the **real**
`StatsCalendar` inside a replica of `AuthedApp`'s shell — the same canvas, `.stats-frame`,
`StatsScreen` header and `TabBar` — seeded by **porting the mockup's own `DAYS` table and its
`faresFor` LCG verbatim**, so the app and the mockup compute from identical fares and any
difference on screen is a real difference. All of it was deleted afterwards; `git status` is
clean and the four checks were re-run after deletion. Chrome via Playwright, light and dark, at
375x667 and 390x844, plus all six accent presets.

What was proved, rather than assumed:

1. **Wording, order and weight match the mockup.** July side by side is effectively a pixel
   match: hero `£3,852.70` / `22 DAYS WORKED · £175 A DAY`, strip `FROM 24 JUL 💷 54% 💳 46% ›`,
   sheet `24 Jul – 31 Jul · 7 days` over `£1,314.00`, `54% £711.20` / `46% £602.80`, and the
   narrowed sentence with its em dash. The app and the mockup agree digit for digit at every
   state. The hairline separator is present and is exactly the mockup's colour
   (1x12px, `rgb(236,234,228)` = `--color-line`) — it is nearly invisible against the greige
   canvas, but it is equally so in the mockup, so this is a match, not drift.
2. **Accent independence is exact, not merely argued.** Cash and card resolve to
   `rgb(30,154,96)` / `rgb(97,93,84)` in light and `rgb(62,217,138)` / `rgb(191,181,162)` in
   dark, **byte-identical across amber, ocean, violet, rose, graphite and custom**. Phase 2's
   by-construction claim is now measured.
3. **The seat really holds.** `.cal-stage`'s top is **234px in all four states** (covered,
   narrowed, locked, absent) at 390x844, so flicking from a recorded month to an old one to an
   empty one never moves the calendar by a pixel.
4. **Accessibility as specified.** Answer = `<button>`, `tabIndex 0`, named
   `How it was paid: 60% cash, 40% card`. Locked = `<p>`, `tabIndex -1`, no role, no label.
   Absent = `<div aria-hidden>`, `visibility: hidden`, still 24px tall. Sheet focuses the dialog
   on mount, Escape and the backdrop both close it, and focus returns to `.cal-split`.
5. **Reduced motion snaps.** The unlayered `prefers-reduced-motion` block at the end of
   `index.css` kills `.cal-split`'s transition and `.pay-panel`'s `sheet-up`/`sheet-down` with
   `!important`; `PaymentSheet`'s own probe skips the exit entirely (measured: right after
   `Done`, no dialog and no `is-closing` anywhere).
6. **Offline reads work.** Verified two ways: neither new component imports the data layer at
   all (both are pure functions of the `transactions` prop that `useTransactions` already
   feeds the hero and the grid), and with the browser context forced offline the strip still
   re-targets across a month step and the sheet still opens with correct figures, no page
   errors.
7. **The day level's two displays read as different axes** — confirmed in both themes. They
   differ in colour (green/neutral ink vs the amber and teal category accents), in weight (a
   thin centred percentage line vs a thick bar), and in unit (% vs £, the category bar carrying
   its own swatched `£70.20 / £54.30` legend). No change needed.
8. **The empty-ish cases read correctly.** With no fare carrying a method anywhere, month and
   year both say `🔒 Cash and card not recorded yet` (Phase 1's `methodFrom: null` case, which
   the mockup had no wording for). A month with no worked days holds the silent seat. A
   zero-amount legacy row on 2026-08-02 rendered as a day-off cell and left August at
   "2 days worked" — it never became a fare.
9. **Phase 3's open question is answered: the sheet needs no `max-height` and does not scroll.**
   Measured 328px (covered) and 344px (narrowed) with a 10px bottom gap, so it clears even
   375x667 with room to spare.

**Two things for the user, neither fixed:**

- **The year level still overflows 375x667 by 70px**, in both themes, exactly as Phase 2
  measured and exactly as it did before this feature existed. Every other level at both sizes
  is 0px. The strip's own 30px is fully absorbed. Fixing it means dropping `.cal-stage.year`'s
  floor from 420px to ~350px and shrinking each mini month from 119px to 76px — a legibility
  trade nobody has authorised. **Left alone deliberately; it needs a decision, not a quiet
  edit.** If he wants it fitting, put the floor change and the trade in the Phase 5 PR body.
- **The Stats day level's fare cards carry no payment-method tag.** This plan's *How it works
  today* section asserts they "already show the method tag, including the quiet dash for legacy
  fares", and the mockup's day body draws one on every card. **That statement is wrong about
  the shipped code**: `PaymentTag` lives in `features/trips` and is used by `TripList` on the
  Today tab only; `DayFareCard` in `StatsCalendar.tsx` renders category, time and amount and
  nothing else. Not fixed, because it is a new feature rather than drift in this one — the day
  card is in none of this plan's three zones, and adding it would change a component Phase 4 was
  not authorised to touch. It is a small, obvious follow-up if he wants it.

Deliberately not attempted: anything device-specific. Desktop Chrome cannot reproduce iOS
compositing or emoji rendering, so how 💷 💳 🔒 actually look on his phone stays a Phase 5 merge
gate, which the PR body already covers.

**Phase 3 — the sheet.** All four checks green from `app/` (351 tests, up from 340). New file
`app/src/features/stats/PaymentSheet.tsx` plus its test; `StatsCalendar.tsx`, `index.css` and
`StatsScreen.test.tsx` changed. Phase 2's `const [, setPaymentSheetOpen]` is now read.

Decisions worth not re-litigating:

1. **`buildLevel` now returns `label` alongside `hero`, `range` and `body`** — what to call the
   period in prose, since the hero only ever says it as crumbs. Year is `2026`, month is
   `July 2026` (`formatMonthYear`), day is `Wed 22 Jul` (`formatWeekdayDay` + `formatMonthShort`,
   which is the mockup's `dayLabel` + short month). The sheet takes it as `periodLabel`.
2. **The mount is guarded on the split, not just on the open flag.** `StatsCalendar` computes
   `sheetSplit`, which is `null` unless the state is an answer *and* `recordedTotal > 0` — the
   same exclusion Phase 2's note 2 makes on the strip. So the sheet cannot exist over the
   `covered`-with-nothing-recorded case even if a route to it were added later, and a live
   Firestore update that takes the answer away takes the sheet with it rather than leaving it
   over stale figures. No second route was added, as Phase 2 asked.
3. **The two-slice bar is drawn from the exact ratio, not the rounded percentages** —
   `cash / recordedTotal` as a flex basis with card taking the remainder, so the bar never
   disagrees with itself by a rounded pixel. The *text* percentages stay Phase 1's rounded pair.
   The bar is `aria-hidden`; the rows carry the meaning.
4. **`TripsSheet`'s mechanics were copied, not extracted**, per "no new shared sheet
   abstraction": the same `EXIT_MS` 180, the same reduced-motion probe, the same Tab trap,
   Escape, backdrop, body-scroll lock and focus restore. The one deliberate omission is
   `suspended` — nothing ever stacks above this sheet, so there is no stand-down path. The panel
   reuses the shared `sheet-backdrop` / `sheet-up` / `sheet-down` choreography through a new
   `.pay-panel` that duplicates `.trips-panel`'s three declarations rather than sharing its
   trips-specific class name.
5. **The sheet's total is `recordedTotal`, announced as `"£140.00 recorded"` to screen readers**
   while the visible figure keeps the mockup's small quiet `£`. The integration test asserts the
   July sheet says £140 while the hero says £150, which is the one number that would be
   dishonest if it came from anywhere else.
6. **Wording is the mockup's, verbatim**, including its em dash in the narrowed sentence. The
   no-em-dash rule in this plan applies to the PR body, not to the UI copy.

Not done, and correctly out of scope: **no visual pass was run** — no browser, no harness, no
theme or accent sweep. The sheet was built to the mockup's markup and CSS values read side by
side with it, and proved by tests, but "matches the mockup in wording, order and weight" is
Phase 4's judgement and it has not been made yet. Phase 4 should also confirm the sheet needs no
`max-height` or scroll (its content is a fixed six lines at every period, so it should not, but
that is assumed rather than measured).

Still open from Phase 2 and still needing the user's call, not a quiet fix: **the year level
overflows 375x667 by 70px**, exactly as it did before this feature. Raise it in Phase 4.

**Phase 2 — the strip.** All four checks green from `app/` (340 tests, up from 330). New file
`app/src/features/stats/PaymentSplitStrip.tsx` plus its test; `StatsCalendar.tsx`, `index.css`,
`StatsScreen.test.tsx` and one line of `lib/date.ts` changed.

Where Phase 3 plugs in: `StatsCalendar` holds `const [, setPaymentSheetOpen] = useState(false)`
and hands the setter to the strip's `onOpen`. Take the read side of that state and mount the
sheet next to `<PaymentSplitStrip>`; the `split` it needs is already computed one line above,
memoised on `[calendar, range.from, range.to]`. Nothing else needs moving.

Decisions worth not re-litigating:

1. **`buildLevel` now returns `range` alongside `hero` and `body`** — `{from, to}` inclusive ISO.
   Year is `YYYY-01-01`…`YYYY-12-31`, month is the 1st to a local `monthEnd()` helper, day is the
   date twice. The strip renders once in `StatsCalendar`, between hero and body, so it re-targets
   in place and never remounts on a zoom.
2. **A `covered` answer whose `recordedTotal` is 0 renders as the quiet line, not `0% / 0%`.**
   Phase 1 flagged this case; `0%` beside `0%` is exactly the caveated percentage the design
   refuses, so it falls through to the undated locked wording (`Cash and card not recorded yet`),
   which is simply true of it. It is therefore **not** a button, despite being state `covered` —
   the one place the button/text split is not a straight read of `state`. **Phase 3 must not open
   the sheet on it**; the strip already makes that unreachable, but do not add another route.
3. **Locked with `methodFrom: null` reads `Cash and card not recorded yet`**, no date, as Phase 1
   suggested. Locked with a date reads `Cash/card recorded from 24 Jul`, the mockup's words.
4. **The button's accessible name carries the figures in words**, since the emoji are decorative:
   `How it was paid: 60% cash, 40% card`, or `How it was paid, from 24 Jul: 54% cash, 46% card`.
   The percentages are also on screen. Phase 3's sheet should be reachable by that name.
5. **`formatDayMonthShort` was added to `@/lib/date`** (`"24 Jul"`) rather than formatting inline —
   that module is the stated single home for date formatting, and the sheet needs the same string.
   A small scope addition beyond the phase's file list, recorded here deliberately.

**The height risk, measured rather than assumed.** A browser was used (see the
`playwright-browser-available` memory): a throwaway Vite harness rendered the real `StatsCalendar`
inside a replica app shell, and **all of it was deleted afterwards** (`harness.html`,
`src/harness.tsx`, `vite.harness.config.ts` — confirm they are absent before committing).

Measured in Chrome, light and dark, at 375x667 and 390x844:

- The strip costs 30px (24px line + 6px margin). The month and day levels fit everywhere.
- **The year level at 375x667 overflows the frame by 70px — and it did so before this feature
  too.** Baseline with the strip hidden: 70px. With the strip: 100px. The plan's fix order was
  applied: the strip's padding is already minimal, so `.cal-stage.year`'s floor came down from
  450px to 420px, which puts it back to exactly 70px. So the strip's cost is fully absorbed and
  the year level is no worse than it shipped, but the acceptance criterion "nothing scrolls at
  375x667" is **not** met at the year level and was never met. Dropping the floor to 350px would
  make it fit at 375x667, but that shrinks each mini month from 119px to 76px, which is past what
  the floor exists to protect and past what this phase was authorised to change.
  **This is a decision for the user, not a bug to fix quietly** — raise it in Phase 4 and, if he
  wants it fitting, put the floor change and the mini legibility trade in the Phase 5 PR body.
  At 390x844 (his iPhone 13 Pro's class) every level fits with room to spare.

Not done, and correctly out of scope: the sheet, and any wording review against the mockup — the
strip matches it, but a proper side-by-side is Phase 4's job. The day level shows the payment
strip and the category split bar at once, as expected; they looked like two different axes in the
screenshots, but Phase 4 owns that judgement.

**Phase 1 — the selectors.** All four checks green from `app/` (330 tests, 44 in
`calendarSelection.test.ts`). Only `calendarSelection.ts` and its test changed, so nothing on
screen moved.

Names went exactly as suggested, with one addition Phase 2 will import:

- `CalendarWorkedDay.byMethod: PaymentTakings` — GBP, three buckets `{ cash, card, none }`,
  summing to the day's `total`. `PaymentTakings` is a new exported type
  (`Readonly<Record<PaymentMethod | 'none', number>>`).
- `CalendarData.methodFrom: string | null` — derived inside the existing single pass, from the
  same counted fares, so a zero-amount marker, a fuel row, an expense or a future-dated fare can
  never drag it backwards. There is no second scan.
- `summarisePaymentSplit(calendar, from, to): PaymentSplit` — inclusive ISO range, any zoom.

`PaymentSplit` is a **discriminated union on `state`**, not a flat object, which is worth
knowing before you write the strip: `PaymentSplitAnswer` (`state: 'covered' | 'narrowed'`) is
the only member carrying figures, so TypeScript will force the strip to switch on `state`
before touching `cashPercent`. Members:

- answer: `{ state, from, to, days, cash, card, recordedTotal, cashPercent, cardPercent }`
- locked: `{ state: 'locked', methodFrom: string | null }`
- absent: `{ state: 'absent' }`

Three decisions the next session should not re-litigate:

1. The pounds total is called **`recordedTotal`**, not `total`, on purpose — it is cash plus
   card over the covered range, and it deliberately differs from the hero's period total on a
   narrowed period. Do not swap the hero's number in.
2. **Locked carries `methodFrom` and it can be `null`.** That is the "no fare has a method
   anywhere yet" case, and the mockup has no wording for it, since the mockup's data always has
   a boundary. Phase 2 needs a sentence for it. Suggestion: fall back to a plain
   `Cash and card not recorded yet` with no date, rather than printing an empty date.
3. `covered` can legitimately have `recordedTotal: 0` — a period after the boundary whose fares
   all happen to carry no method. Percentages are then `0`/`0`, and the strip must not draw a
   two-slice bar from that or divide by it. Tested.

Phase 2 gets its range from the level: year → `YYYY-01-01`…`YYYY-12-31`, month → the 1st to
`daysInMonth`, day → the same date twice. `summarisePaymentSplit` is cheap (it walks worked
days, not fares) but it is not memoised internally, so memoise it at the call site alongside the
existing `computeCalendar` memo.

Not done, and not in Phase 1's scope: nothing is exported for the sheet beyond the above, which
should be all it needs. `CalendarDaySummary` was left alone — the day level asks for its split
by calling `summarisePaymentSplit(calendar, date, date)` like every other level, rather than
carrying a second copy of the same figures.

---

## Design intent and non-negotiables

**What the driver sees.** One line under the hero, at the year, month and day levels:

| State | The line reads | Tappable |
|---|---|---|
| covered | `💷 60%` `💳 40%` with a chevron | yes |
| narrowed | `FROM 24 JUL` then `💷 54%` `💳 46%` with a chevron | yes |
| locked | a lock glyph and `Cash/card recorded from 24 Jul`, quiet and grey | no |
| absent | nothing, but the seat is held so the layout does not jump | no |

**Strip anatomy.** Left to right: the optional range label in small caps muted text; the cash
figure as a small icon and percentage in the green token; a hairline separator; the card figure
in neutral ink; a muted chevron. Centred, roughly 26px tall, transparent background, with a
quiet pressed state. It is a real button when it is an answer, and plain text when it is not.

**Sheet anatomy.** Title `How it was paid` in the small caps the app uses for sheet headings; a
range line (the period name when covered, or the covered range and its day count when
narrowed); the covered range's total, large; a two slice bar, cash then card; a cash row and a
card row, each with its percentage and its pounds; one closing sentence; a `Done` button.

**The sheet's total is the covered range's recorded total, not the hero's period total.** These
differ on a narrowed period, and that is the point. Saying otherwise would be the one dishonest
number in the feature.

**Deliberately not built.** No settings entry. No unlocked announcement or toast. No new tab or
zoom level. No third slice for unrecorded money, because a gated design does not show one. No
chart beyond the two slice bar.

---

## Visual source of truth

`docs/cash-card-gated-mockup.html`, the approved mockup. It is built on the shipped Stats
furniture, its tokens are lifted from `app/src/styles/index.css`, and its day totals are the
driver's real log. Its frame is a hard 392x734, so if something fits there it fits on his
phone.

The exploration that led here is `docs/cash-card-split-mockup.html` (six ideas). Idea 4,
Gated, was chosen. Ideas 5 and 6 in that file were explicitly rejected and must not creep back
in: no inference rule, and no guessing a method from the fare.

Where the mockup and the codebase disagree on a detail, the codebase wins on mechanics (how a
sheet mounts, how a button behaves) and the mockup wins on appearance and wording.

---

## How it works today (the starting point)

- `app/src/features/stats/StatsScreen.tsx` renders the header and hands off to `StatsCalendar`.
- `app/src/features/stats/StatsCalendar.tsx` holds a `CalendarView` state of `year`, `month` or
  `day`, and `buildLevel` returns `{ hero, body }` for the current level. `CalendarHero` renders
  the crumbs, the counted-up total with its `‹ ›` steppers, and the supporting line. The body is
  `YearBody` (twelve minis), the month grid, or `DayBody`.
- `app/src/features/stats/calendarSelection.ts` is where all the maths lives, pure and
  memoised. `computeCalendar` makes one pass over the live transactions and returns
  `CalendarData`: `workedDays` keyed by ISO date, the personal quartile benchmarks, and the
  navigation bounds. Each `CalendarWorkedDay` already carries `total`, `trips`, `byCategory`,
  `bin` and, importantly for us, **`fares`, the day's `Transaction` rows**. `summariseYear`,
  `summariseMonth` and `summariseDay` are cheap derivations on top.
- Payment method already exists end to end from PR #21: `PaymentMethod` and `PAYMENT_METHODS`
  in `app/src/domain/transaction.ts`, `PAYMENT_META` in `app/src/domain/payment.ts`, and
  `paymentColourVar` in `app/src/lib/paymentColour.ts`. The day level's fare cards already show
  the method tag, including the quiet dash for legacy fares.
- The day level already draws a **category** split bar (`cal-day-split`) with a legend, when a
  day has both kinds of fare. That is a different axis from ours and both will be on screen at
  once at the day level.
- Sheets in this app are bespoke, not a shared component. `app/src/features/trips/TripsSheet.tsx`
  is the reference: mount and exit animation with an `EXIT_MS` guard, Escape to close, focus
  handling, and a reduced-motion check.
- Calendar styles live in `app/src/styles/index.css` inside `@layer components`, in a block of
  `.cal-*` rules. Note the project gotcha: in Tailwind v4 a utility class always beats a rule in
  `@layer components`, so do not try to override one with the other.

---

## What changes, by zone (no code here)

**Zone 1: the selectors** (`calendarSelection.ts`). Each worked day gains its takings split by
method, in pennies internally and GBP out, with three buckets: cash, card and none. The
calendar as a whole gains the derived boundary: the earliest worked day that contains at least
one fare carrying a method, or nothing at all when no fare does. A new pure function takes the
calendar and a date range and returns the split for it, already reduced to one of the four
states, with the covered range's ends, its day count, its cash and card pounds, and the two
percentages.

**Zone 2: the strip** (a new component in `features/stats/`, plus `.cal-*` styles). Rendered by
`StatsCalendar` between the hero and the body, once, so it re-targets in place as the view
changes rather than mounting and unmounting per level. Each level computes its own date range
and asks the selector for the split. The year level's range is the displayed year, the month
level's is the displayed month, the day level's is that single day.

**Zone 3: the sheet** (a new component in `features/stats/`). Opened only from the strip, only
in the covered and narrowed states. Mechanics mirror `TripsSheet`.

**The height risk, which is the real work in Zone 2.** The Stats frame gives the stage whatever
height the hero and tab bar leave. `.cal-stage` refuses to shrink at the month and year levels,
and `.cal-stage.year` additionally sets `container-type: size` with a `min-height` floor of
450px so the minis can size themselves. Adding roughly 26px above it eats into that budget.
Check the **year level first**, on the shortest target viewport, and only then the month and
day levels. If something scrolls, fix it in this order: tighten the strip's vertical padding;
then lower the year stage's floor by the strip's height. **Do not shrink the hero**, and do not
make the strip conditional on the level to dodge the problem.

---

## Phase 1: The selectors: per-day methods, the derived boundary, the split

**Goal.** All the maths, pure and tested, with no UI at all. When this phase ends, nothing on
screen has changed.

**Why it is separate.** It is the only part with real edge cases, and it is much easier to get
right against tests than against a screen.

**Read first.** `app/src/features/stats/calendarSelection.ts` in full, its test file
`calendarSelection.test.ts` for the fixture style, `app/src/domain/transaction.ts` for the
`PaymentMethod` type, and the **Golden rules** above.

**Files in scope.** `app/src/features/stats/calendarSelection.ts` and
`app/src/features/stats/calendarSelection.test.ts`. Nothing else.

**What to do.**

1. Give each worked day its takings split by method: cash, card, and none for fares carrying no
   method. Sum in pennies alongside the existing per-category accumulation, in the same single
   pass, and divide out to GBP at the same point the existing fields do. The three values must
   sum to the day's existing `total`.
2. Add the derived boundary to the calendar result: the earliest worked date holding at least
   one fare with a method, or `null` when none does. Derive it from the same pass; do not add a
   second scan of the transactions.
3. Add one pure function that takes the calendar and an inclusive date range and returns the
   split for that range. It resolves to exactly one of the four states, and when the state is
   covered or narrowed it also carries: the first and last covered dates, the number of covered
   worked days, cash and card pounds, the recorded total (cash plus card), and the two
   percentages.
4. Suggested names, to keep the next sessions unambiguous: `byMethod` on the worked day,
   `methodFrom` on the calendar data, `summarisePaymentSplit` for the function, and
   `PaymentSplit` for its result type. Deviate only with a reason, and record it in the
   hand-off notes.

**Rules for the maths.**

- The state is decided by date comparison only. There is no threshold.
- `covered` when every worked day in the range is on or after the boundary; `narrowed` when the
  range holds worked days on both sides of it; `locked` when every worked day in the range
  falls before it, and also when the boundary is `null`; `absent` when the range holds no worked
  days.
- Percentages come from the pennies: round cash, then card is 100 minus cash, so they always sum
  to 100. When the recorded total is zero, report both as zero rather than dividing.
- Fares dated on or after the boundary that somehow carry no method contribute to the day's
  `none` bucket and are simply not in the recorded total. They never become a guessed cash.
- Future dates need no special handling: `computeCalendar` already drops them.
- Keep everything pure and memoisable, exactly like its neighbours.

**What not to do.** No UI. No changes to `StatsCalendar.tsx`. No new files outside the two
named. No new exports beyond what the strip and the sheet will actually need.

**Acceptance criteria.**

- [x] Each worked day carries its cash, card and none takings, and the three sum to its total.
- [x] The boundary is derived from the data in the existing single pass, and is `null` when no
      fare carries a method.
- [x] The split function returns all four states correctly, proved by tests that cover: a range
      entirely after the boundary; a range straddling it; a range entirely before it; a range
      with no worked days; a calendar where no fare has a method at all; and a range whose
      recorded total is zero.
- [x] A test proves zero-amount legacy rows never create a worked day or affect the state.
- [x] A test proves the two percentages sum to 100 on a case that would round to 101 if both
      were rounded independently.
- [x] `tsc -b`, `eslint . --max-warnings 0`, `vitest run` and `vite build` are green from `app/`.
- [x] Nothing on screen has changed.

---

## Phase 2: The split strip, at every zoom

**Goal.** The strip on screen, in all four states, at the year, month and day levels, matching
the mockup, with no level scrolling.

**Read first.** `app/src/features/stats/StatsCalendar.tsx`, especially `buildLevel` and how the
hero and body are returned together; the `.cal-*` block in `app/src/styles/index.css`;
`app/src/domain/payment.ts` and `app/src/lib/paymentColour.ts`; the mockup, with the rail used
to visit all four states.

**Files in scope.** A new component file in `app/src/features/stats/`,
`app/src/features/stats/StatsCalendar.tsx`, `app/src/styles/index.css`, and a test file for
the new component.

**What to do.**

1. Build the strip as one small presentational component that takes a `PaymentSplit` and a
   click handler and renders the right state. It decides nothing about dates; Phase 1 already
   did that.
2. Render it once in `StatsCalendar`, between the hero and the body, so it re-targets in place
   as the view changes. Each level supplies its own date range.
3. Style it with new `.cal-*` rules placed next to the existing calendar rules, using the
   themed tokens through `paymentColourVar`. Match the mockup: centred, small, transparent,
   quiet pressed state, muted chevron, hairline separator.
4. Hold the seat in the `absent` state so flicking between a month with fares and a month
   without does not move the calendar.
5. Check the height at the year level first, then month, then day, at 375x667 and at 390x844.
   Apply the fix order given in **What changes, by zone** if anything scrolls.

**Accessibility.** When it is an answer it is a real button with an accessible name along the
lines of "How it was paid". When it is locked it is text, not a disabled button, and it is not
in the tab order. Do not rely on the emoji to carry meaning; the percentages and the labels do
that.

**What not to do.** No sheet yet. Tapping may open nothing, or log nothing, as long as the
handler is wired for Phase 3 to fill in. No changes to the hero, the crumbs, the steppers or
any body.

**Acceptance criteria.**

- [x] All four states render correctly at all three zoom levels, verified by stepping and
      zooming through periods either side of the boundary.
- [x] The covered and narrowed states are buttons; the locked state is not focusable and is not
      announced as a control; the absent state holds its space silently.
- [~] Nothing scrolls at any zoom level at 375x667 or 390x844, in both themes. **Not fully met,
      and not met before this phase either:** the year level overflows 375x667 by 70px, exactly as
      it did with the strip removed. Everything else fits in both themes at both sizes. See the
      height note in the hand-off above; it needs the user's call, not a quiet fix.
- [x] Cash and card colours come from the tokens, hold in dark mode, and do not change with the
      accent preset. Dark verified in the browser; the accent independence holds by construction —
      no `[data-accent]` block in `index.css` redefines `--color-green` or `--color-ink-2`. Phase 4
      should still eyeball every preset.
- [x] Component tests cover the four states and the button versus text distinction.
- [x] All four checks green from `app/`.

---

## Phase 3: The "How it was paid" sheet

**Goal.** Tapping the strip opens the sheet from the mockup, and it closes cleanly.

**Read first.** `app/src/features/trips/TripsSheet.tsx` for the mechanics, the mockup's sheet
(open it from the July strip, which is the narrowed case), and the sheet styles already in
`index.css`.

**Files in scope.** A new component file in `app/src/features/stats/`,
`app/src/features/stats/StatsCalendar.tsx` for the open state, `app/src/styles/index.css`, and
a test file.

**What to do.**

1. Build the sheet to the anatomy in **Design intent**: heading, range line, the covered
   range's recorded total, the two slice bar, the cash and card rows with percentages and
   pounds, one closing sentence, and `Done`.
2. Write the two closing sentences plainly, in the mockup's words. Covered: every fare in the
   period has a method recorded. Narrowed: the period began before cash and card were recorded,
   so this covers the range shown, every fare in it, none of them guessed.
3. Mirror `TripsSheet`'s mechanics rather than inventing new ones: the same mount and exit
   timing, Escape to close, the same focus behaviour, the same reduced-motion check, a backdrop
   that closes on tap.
4. Open only from the covered and narrowed states. There is no path to the sheet from locked or
   absent.

**What not to do.** No new shared sheet abstraction. Do not refactor `TripsSheet`. No stacking
over another sheet; Stats has none open.

**Acceptance criteria.**

- [x] The sheet matches the mockup's content and order, and its total is the covered range's
      recorded total, not the hero's period total. Content and order built element for element
      against the mockup's `sheetFor`; the total is `recordedTotal`, proved by a test where the
      hero says £150 and the sheet says £140. **The appearance itself has not been eyeballed** —
      that is Phase 4's pass.
- [x] The range line reads as the period name when covered, and as the covered range with its
      day count when narrowed (`24 Jul – 31 Jul · 6 days`, singular on a one-day range).
- [x] Escape, the backdrop and `Done` all close it; focus behaves as `TripsSheet`'s does
      (dialog takes focus on mount, the opener gets it back on unmount).
- [x] Reduced motion removes the animation — the commit runs at once and no `is-closing` class
      is ever applied.
- [x] Tests cover open from both tappable states, the two closing sentences, and closing.
- [x] All four checks green from `app/`.

---

## Phase 4: Verify against the mockup, both themes, every accent

**Goal.** Prove it is right rather than assume it. Fix the drift this pass finds, and nothing
else.

**Read first.** This whole file, then the mockup side by side with the running app.

**Files in scope.** Whatever the fixes touch, which should be small. If a fix looks structural,
write it into the hand-off notes and raise it rather than rebuilding.

**What to do.**

1. Walk the mockup and the app together through the same journey: land on this month, step back
   into the narrowed month, step back again into a locked month, zoom out to the year, zoom into
   a covered day, open and close the sheet.
2. Check both themes, every accent preset including Custom, and reduced motion.
3. Check the day level specifically: the payment strip and the existing category split bar are
   both on screen, and they must read as two different axes rather than two versions of the
   same thing.
4. Check offline behaviour: the strip and the sheet read from the same cached stream as the rest
   of Stats, so they should simply work; confirm rather than assume.
5. Check the empty-ish cases: a driver month with no fares, and the state of the app before any
   fare carries a method.
6. Note that a browser is available in these sessions for visual checks. See the
   `playwright-browser-available` memory for how to drive it. Desktop cannot reproduce iOS
   compositing, so anything that looks like a device-specific artefact goes to the merge gates
   in Phase 5 rather than being guessed at here.

**Acceptance criteria.**

- [x] Every state matches the mockup in wording, order and weight. Verified side by side in
      Chrome against a harness seeded from the mockup's own fare data; they agree digit for
      digit. The one intended difference is the strip's box — 24px tall on a 6px margin with
      2px padding, against the mockup's 26px/8px/4px — which is Phase 2's authorised tightening
      to absorb the year level's height, and must not be "corrected" back.
- [x] Both themes and all accent presets hold; cash stays green and card stays neutral ink.
      Measured identical RGB across all six presets in both themes.
- [~] No level scrolls, in either theme, at 375x667 and 390x844. **Still not met at one place,
      and never was:** the year level overflows 375x667 by 70px in both themes, unchanged by
      this feature. Every other level at both viewports is 0px. See the hand-off note — this
      needs the user's decision, not a quiet fix.
- [x] The day level's two split displays are clearly different axes. Confirmed in both themes:
      different colours, weights and units.
- [x] Offline reads work. Confirmed twice — no data-layer import in either new component, and
      both still work with the browser context forced offline.
- [x] All four checks green from `app/` (351 tests), re-run after the harness was deleted.
- [x] Any fix that was not made is written into the hand-off notes with a reason. Two: the year
      overflow, and the missing payment tag on the Stats day level's fare cards (which this
      plan's background section wrongly describes as already shipped).

---

## Phase 5: Commit and PR

**Goal.** One clean commit, one PR, CI green, with the device checks the user must do before
merging written into the PR body.

**Read first.** The **Hand-off Notes** for phases 1 to 4, and `git status`.

**What to do.**

1. Branch off `origin/main`, not local `main`, which is known to go stale. Suggested branch
   name: `feat/cash-card-split`.
2. Stage **only** this feature's files. The working tree carries unrelated untracked files
   (`daily_logs.csv`, `daily_log.csv`, `migration/` scripts, `run.bat`, `run-prod.bat`, loose
   `.PNG` screenshots, `icon.jpeg`, and the mockups from the exploration). Do not sweep them in.
   The mockup `docs/cash-card-gated-mockup.html` and this plan file **are** in scope.
3. Confirm `app/.env` and `migration/serviceAccountKey.json` are still ignored before
   committing.
4. Run all four checks from `app/` one last time.
5. Commit with the standard co-author trailer.
6. Open the PR against `main` and wait for CI.
7. Update the Status table and hand-off notes with the PR number and the CI result.

**Commit message.**

```
feat: show how much of a period was paid in cash or card
```

**PR title.**

```
Show how much of a period was paid in cash or card
```

**PR body.** Use this text as written. It is plain UK English, no em dashes, and short on
purpose.

> Stats now says how much of a period came in as cash and how much on card.
>
> One line sits under the period total at every zoom level. It shows the two percentages when
> the period is fully recorded, and tapping it opens a sheet with the pounds.
>
> Cash and card have only been recorded since the payment method feature shipped, so older
> fares have no method. Rather than guess, the line only ever gives an exact answer:
>
> - If every fare in the period has a method, it shows the split.
> - If the period started before recording began, it shows the split for the part that is
>   recorded, and says which dates that covers.
> - If the whole period is older than that, it goes quiet and says when recording began.
> - If there are no fares at all, it shows nothing.
>
> The cut-off date is worked out from the fares themselves, so nothing is hardcoded and nothing
> needs maintaining. As time passes the labels disappear on their own and every period reads as
> a plain split.
>
> Nothing is written or changed. No fare is backfilled, no method is guessed, and the Today tab
> is untouched.
>
> **Before merging, please check on your phone:**
>
> 1. On an older month, does the grey line read as "not recorded yet" rather than as something
>    broken?
> 2. On July, is "From 24 Jul" on the line clear enough, or would you rather that explanation
>    only appeared in the sheet?
> 3. At the year, month and day levels, in both light and dark, does the screen still fit
>    without scrolling?

**Acceptance criteria.**

- [x] Branch cut from `origin/main`; diff contains only this feature, the mockup and this plan.
- [x] No secrets and no unrelated files staged.
- [x] All four checks green from `app/` before committing (351 tests).
- [x] PR open against `main` with the body above, and CI green. PR #32.
- [x] Status table and hand-off notes updated with the PR number and result.
- [x] The three device checks are stated in the PR as merge gates for the user.
