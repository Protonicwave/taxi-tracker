# Day Rollover — The Shift Day, Not The Calendar Day

A focused plan to make the app count a **working day that ends at a configurable boundary**
(default **3:00 am**) instead of at midnight. A fare logged at 00:40 counts for the night before,
the Today screen keeps counting instead of resetting mid-shift, and the header **says** which night
it is still counting so the figure on screen and the day it is saved under always agree. The
boundary is a **single shared setting** in Firestore, editable in the Settings sheet. Each phase is
executed in a **separate chat session**. This document is the single source of truth for progress
and hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`) and its follow-ups. The most
relevant background is the quick-fare presets and Settings sheet (`QUICK_FARES_PLAN.md`, whose
shared-settings data layer, rules-deploy protocol and mockup-verify protocol this copies), the
one-screen Today console (`TODAY_ONE_SCREEN_PLAN.md`), the calendar Stats spine
(`CALENDAR_STATS_PLAN.md`) and the most recent feature (`CASH_CARD_PLAN.md`). Read those for
background if you are new to the project.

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
4. Open the approved mockup, `docs/day-rollover-mockup.html`, in a browser. Drag the clock past
   midnight and watch the left phone reset to £0.00 while the right one keeps counting Friday and
   shows its night marker; drag past 3:00 am and watch even the right one roll over to Saturday at
   £0.00 in normal amber (a new day starting empty is not an error). Step the **Day starts at**
   control and watch every scene re-reason; step it down to **Midnight** and watch the two phones
   become identical. That is the exact target behaviour. Match it, relative to the codebase.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with anything
   the next session needs (decisions, deviations, gotchas, final names), and save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **The stored shape never changes.** `transaction.date` is already documented as *"the day it
  counts for"*, not a calendar date. This plan changes only the rule that **picks** that value. No
  migration, no reindex, no new field, no change to `Transaction` / `NewFare` / `FareEdit` or
  either schema.
- **One pure rule, one home.** All boundary maths lives in **one tested pure function** in
  `app/src/lib/date.ts`. Every "what day is it **now**" caller routes through it. Nothing else
  anywhere may re-derive the offset.
- **Calendar arithmetic, never millisecond offsets.** The rule compares the instant's local
  minutes-of-day against the boundary and, when below it, steps back one **calendar** day
  (constructing a local date, the way `parseISODate` does). Subtracting `boundaryMinutes * 60000`
  from a timestamp is **wrong**: it breaks on the British Summer Time changeovers, when a local day
  is 23 or 25 hours long. This is the single most important correctness detail in the plan.
- **Never convert a date that has already been chosen.** The rule applies to *now*, and only to
  now. Calendar cell to key conversions (`StatsCalendar.tsx` line ~59), `parseISODate`, and every
  existing `YYYY-MM-DD` string comparison must be left exactly as they are. Putting the boundary
  into those is the easiest way to break the calendar, and it would be silent.
- **Shared, not per-device.** The boundary decides what gets written into shared data, so it lives
  in Firestore as one document beside the quick fares. It must **not** go in `localStorage` (unlike
  the theme, the accent and the sticky payment method) — two devices disagreeing about the boundary
  would file the same fare under different days.
- **Honest defaults, no flash.** A missing, unreadable or out-of-range document falls back to the
  3:00 am default, delivered on the very first render (exactly as `QUICK_FARE_DEFAULTS` is), so no
  screen ever renders against a wrong or empty boundary.
- **Boundary 0 means off.** Midnight is a valid setting and must behave **exactly** as the app does
  today, including no night marker and no relabelled hero. This is the regression control.
- **The clock must be live.** `TodayScreen` currently captures `new Date()` once on mount. Leaving
  the app open across the boundary must not keep logging to the previous shift. The current instant
  re-evaluates when the app returns to the foreground and when the boundary is actually crossed.
- **The header must not lie.** If money is going to Friday, the screen says Friday. The date line
  names the **shift** day, and while it is still counting the night before it shows the night
  marker in the same slot at zero added height. The hero label follows it.
- **Forward-only, no backfill.** Nothing already stored is rewritten. Old after-midnight fares stay
  where they landed; the trip editor already exists for the rare one that matters. A blanket
  backfill would have to guess at CSV-imported rows that carry no usable time of day.
- **Bounds are enforced twice.** The boundary is an integer number of minutes past midnight,
  `0` to `360` inclusive, in 30-minute steps. Validated in the data layer **and** in
  `firestore.rules`.
- No new dependency. No raw hex — use design tokens (adding a token to both themes is fine; a bare
  hex in a component is not). Keep the app fully working and all checks green at every phase
  boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on this machine).

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | The shift-day rule and the shared setting | DONE |
| 2 | Today tells the truth (console, header, hero) | DONE |
| 3 | The Working day block in Settings | DONE |
| 4 | Stats and the calendar read the same day | DONE |
| 5 | Verify against the mockup and deploy rules | DONE (3 user checks outstanding) |
| 6 | Commit and PR | DONE — PR #23, CI green |

**All phases complete.** PR: https://github.com/Protonicwave/taxi-tracker/pull/23

**Last updated:** 2026-07-25 (Phase 6 done: committed on `feat/day-rollover`, PR #23 open against
`main`, both CI checks green. The user chose to commit ahead of the three device checks from Phase 5,
which are **still outstanding** and are now merge gates rather than commit gates — see below.)

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

#### Phase 6 — Commit and PR (done 2026-07-25)

**PR: https://github.com/Protonicwave/taxi-tracker/pull/23** — "Count late night work on the night it
was earned", `feat/day-rollover` → `main`, one commit `70744da`, **24 files, +3367 / −51**. Both CI
checks green: `build_and_preview` (51s) and `Deploy Preview` (12s).

**The gate was lifted by the user, not met.** Phase 5 listed three checks needing human eyes or a
real device and said Phase 6 must wait for them. The user was reminded of exactly that and chose to
commit anyway. **All three are still outstanding and are now merge gates rather than commit gates:**
the visual pass against the mockup in both themes and all six accents, the offline pass, and the
night window on a real phone clock at 00:30 over the LAN. Nothing in this phase verified any of them.
If any fails, it is a fix on this branch before merge, not a revert.

**Base.** PR #22 was already merged and `origin/main` (`d39da85`) was the merge commit of it, so the
old `feat/fare-readability` branch was content-identical to main (both the two-dot and three-dot
diffs were empty). `feat/day-rollover` was branched from `origin/main` directly, which is why the PR
shows only this change.

**The staging discipline that mattered.** `daily_logs.csv` and `migration/package.json` are
**tracked and modified** in the working tree, so `git add -A` or `git commit -a` would have swept them
in. Every path was staged explicitly instead, and `git status` was re-read afterwards to confirm both
were left unstaged. All the untracked noise (`daily_log.csv`, the four `migration/*.mjs` scripts,
`migration/package-lock.json`, `run.bat`, `run-prod.bat`, `docs/sound-effects-mockup.html`, the eight
loose PNGs and `icon.jpeg`) was simply never added. `git check-ignore` re-confirmed `app/.env` and
`migration/serviceAccountKey.json` are still ignored, and the staged diff was grepped for
secret-shaped strings — every hit was prose in this plan document.

**All four checks were re-run green immediately before committing**, from inside `app/`: `tsc -b`,
`eslint . --max-warnings 0`, `vitest run` (**302 tests in 26 files**, matching Phases 4 and 5), and
`vite build`.

**Worth knowing about CI:** the workflow only runs `npm run build`, so the green tick proves the
build and nothing more. **The 302 tests did not run in CI** — Phase 1 recorded this and it is still
true. The `TZ: 'Europe/London'` pin in `app/vite.config.ts` is correct for whenever the suite is
added to CI, but do not read a green PR as the suite having passed on the runner.

**Prose rules were followed:** commit message and PR description are UK English, plain, and contain
zero em-dashes. The PR body is Phase 6's prepared text verbatim. The commit carries the repo's
standard co-author trailer, copied from `104f4ef`.

**Not done here, deliberately:** merging the PR, and deploying the app itself. The hosting deploy was
never in this plan's scope, so **the live hosted app still does not have this feature** — only the
Firestore rules change shipped, in Phase 5. The driver will not see the working day until the PR is
merged and the app is deployed.

#### Phase 5 — Verify against the mockup and deploy rules (done 2026-07-25)

**The rules are live.** Ruleset `projects/taxi-tracker-70f05/rulesets/efd4ca61-b0ca-40fa-b923-f6eef58d1b4c`,
released `2026-07-25T15:22:52Z`, replacing `3d2c5882-427d-40c6-9682-6ce8f9d8b083`. The live source is
byte-identical to the working tree's `firestore.rules`, and `isValidTransaction`,
`isValidQuickFares`, the `settings/quickFares` match and the deny-all fallback are all confirmed
still present in what is live.

- **Deploy route.** Admin SDK service account + the security-rules REST API, as
  `QUICK_FARES_PLAN.md` recorded. Script kept in the session scratchpad, not the repo.
- **Gotcha for whoever deploys next:** `UpdateRelease` takes the release **wrapped** —
  `{ release: { name, rulesetName }, updateMask: 'rulesetName' }`. Sending the bare fields
  (`{ name, rulesetName }`) returns `400 Unknown name "rulesetName"`. The first attempt failed that
  way *after* the ruleset was created, so the script now takes an optional existing ruleset name to
  reuse rather than orphaning another one.
- **The Rules test API is not available to this service account** — `projects/…:test` returns `403
  IAM_PERMISSION_DENIED` on `firebaserules.rulesets.test`. It can create rulesets and move the
  release, but not run test suites. Do not waste a session rediscovering this.

**So enforcement was proven the honest way instead: real writes, as a really signed-in allowlisted
user, decided by the deployed rules.** A custom token was minted for the Shlok UID
(`migration/mint-token.mjs`), signed in with the client SDK against production, and 13 cases run.
All 13 passed:

- Accepted: `boundaryMinutes` 0, 180, 360; reading `settings/day`.
- Refused: 390 (over max), −30 (below min), 200 (off the 30-minute step), 180.5 (not an int),
  `"180"` (a string), an extra key alongside it, and a document with no `boundaryMinutes` at all.
- Untouched by the deploy: `settings/quickFares` still readable; the deny-all fallback still denies
  an unknown collection.

**Production was left exactly as it was found.** `settings/day` did **not** exist before this run
(the app was running on the 3:00 am default, which is the "honest defaults" rule working as
designed). The allowed writes created it; it was deleted again through the Admin SDK afterwards and
re-asserted absent. Note this means **the driver's first step of the Settings stepper is what will
create the document** — expect that, it is not a bug.

**Worth knowing:** before this deploy, `settings/day` was caught by the deny-all fallback, so it was
neither readable nor writable in production. The app still behaved correctly because the data layer
falls back to the default for an unreadable document — but the Settings stepper could not have saved
anything. It can now.

**Mockup fidelity — checked value by value against `docs/day-rollover-mockup.html`, at source level.**
No browser automation exists in this environment, so nothing below is claimed from a screenshot;
it is read off the mockup's CSS/JS and the app's real markup and *emitted* `dist` CSS.

- **The Working day block matches the mockup exactly**: `.dayblock` 18px radius / `--shadow-e1` /
  `14px 15px 15px`; `.stepper` gap 10; `.stepper-pm` 40×40, 1.5px border, 19px/700, `scale(.92)` on
  active, `opacity .35` disabled; `.stepper-key` 9px/800/`.16em` uppercase muted with 4px bottom
  margin; `.stepper-time` 27px/750/`-.02em`/line-height 1; `.daycap` 12px/1.5/650; `.daybar-bar`
  26px tall, 9px radius; the night wash at `color-mix(… 20%)` with the 2px divider; the today wash at
  `color-mix(… 16%)`; marks 9px/750; keys 10px/750 with 9px 3px-radius swatches at 45% and 40%.
- **The day-bar geometry matches the mockup's own arithmetic**: `(boundaryMinutes / 1440) * 100`.
- **Copy matches verbatim** — value, both captions, `12 am / 6 am / 12 pm / 6 pm / 12 am`, and both
  key labels.
- **The one deviation is the recorded one** (Phase 3): `--shadow-split` in place of the mockup's
  near-invisible `rgba(30,28,20,.06)` inset, because that literal has no dark-theme value.

**A temporary harness walked the whole range, then was deleted.** `__phase5_sweep.test.tsx` rendered
the Settings sheet at all 13 boundary values and asserted the value, the caption, the off-state
class, both disabled states, the day-bar widths, the `aria-hidden` subtree, the marks and the keys
against expectations **re-derived from the mockup's own `ampm()` / `renderSettings()`**, plus a step
in both directions at every value. 15 cases, all green. It was **proven discriminating** before being
trusted: breaking the geometry divisor failed 12 of 13 (b=0 correctly survives, 0% is 0% either way),
and removing the `|| 12` from `formatDayBoundary` failed exactly the `12:30 am` case. Both mutations
were reverted and the file deleted, so Phase 6's diff is unchanged. Recorded here so a future session
can reconstruct it rather than re-derive it.

**The strongest single check — the whole rule was neutered and the suite caught it.** With
`shiftDate` forced to always return `toISODate(instant)`, **16 tests across 4 files failed**:
`date.test.ts` (5, including both British Summer Time changeover mornings), `useShiftNow.test.ts`
(5, including both crossings and the foreground path), `TodayScreen.test.tsx` (4, including the
live rollover and the fare stamping) and `StatsScreen.test.tsx` (2). The mutation was reverted and
the tree re-verified clean.

**That same run is the midnight-off-switch proof.** Neutering the rule *is* the app behaving as if
the boundary were always 0 — and under it **all 301 other tests still passed**. Every pre-existing
case and every boundary-0 regression-control case is indifferent to the rule being there at all,
which is exactly what "at midnight the app is indistinguishable from its old behaviour" means.

**Contrast, recomputed independently rather than taken on trust.** Every figure Phase 2 recorded is
confirmed to the second decimal: light `#4d5b9a` reads **5.09:1** on `--color-bg`, 5.72:1 on
`--color-bg-2`, 6.41:1 on a panel; dark `#8f9ce0` reads **7.48:1** on the dark canvas and **6.53:1**
on the dark panel. The mockup's original `#5b6bb5` really does measure **3.96:1**, i.e. it would have
failed AA for 11px text — the darkening was necessary. All shipped values clear AA.

**Accent independence is structural, not lucky.** `--color-night` is defined exactly twice in the
emitted CSS — once in the light `@theme static` block (source line 45) and once in the dark block
(line 193). The accent blocks all start at line 255, and none of them redefines it. So all six
presets and the custom hue leave the night marker alone, and the day bar's right-hand wash uses
`--color-amber` deliberately, so it follows the driver's chosen accent.

**Reduced motion is emitted and blankets this feature**: the built CSS contains
`@media (prefers-reduced-motion:reduce){*,:before,:after{transition:none!important;animation:none!important}}`,
which covers the two day-bar width transitions and the stepper's press transform. Nothing else here
animates.

**The night marker's zero added height is structural**: both variants are the same `<small>` in the
same slot with the same `block text-[11px] mt-px`; only colour, weight and tracking differ, and the
moon sits in an `aria-hidden` span inside the existing line box.

**All four checks green from `app/`, zero warnings:** `tsc -b`, `eslint . --max-warnings 0`,
`vitest run` (**302 tests in 26 files**, unchanged from Phase 4), `vite build`. Working tree verified
free of the temporary files afterwards.

**Gotcha, cost real time:** `vitest` must be run **from inside `app/`**. Run from the repo root it
picks up a different root, misses `app/vite.config.ts` — and therefore the `TZ: 'Europe/London'` pin
and the jsdom setup — and reports dozens of spurious failures. The failures are an artefact of the
cwd, not the code.

##### Outstanding for the user (Phase 6 is gated on these)

Three things need human eyes or a real device. None can be honestly claimed from this machine.

1. **The visual pass against the mockup**, both themes and all six accent presets, with
   `docs/day-rollover-mockup.html` open beside the app. Servers were left running:
   dev `http://localhost:5174/`, preview (the real build, service worker on) `http://localhost:4174/`.
2. **The offline pass** — change the boundary and add a fare with the network cut, confirm the
   optimistic update, reconnect, confirm both persist. Needs devtools.
3. **The night window on a real clock.** The user chose the phone-clock route: turn off automatic
   time, set 00:30, open the app, confirm the header names the previous weekday with the night
   marker, the hero label reads that weekday, the total still covers the night, add a fare and
   confirm it lands on the **previous** day in Stats, then restore automatic time.
   - **The hosted app does not have this feature** — hosting deploy is deliberately out of this
     plan's scope — so the phone must hit this machine over the LAN:
     **`http://192.168.0.170:4174/`** (preview, same LAN). Re-run `npm run preview -- --host` if the
     server is gone; the IP may differ on a different network.

**Expect this during the browser pass, it looks like a bug and is not** (carried forward from Phase
4): during the night window the calendar date that has just begun renders as `future` — faint and
untappable in the month grid, faint dot in the year mini. At 00:40 on Saturday the 25th, the 25th is
greyed out. Correct: no working day has started for it yet. On the 1st of a month in the small hours
the month stepper's Next and the year view's new mini are disabled too, and fix themselves at 3am.

**Not done here, deliberately:** git and the PR (Phase 6), and the app/hosting deploy (not part of
this plan at all — only the rules change shipped).

#### Phase 4 — Stats and the calendar read the same day (done 2026-07-25)

**Three files touched, and only three:** `StatsScreen.tsx`, `calendarSelection.ts`,
`StatsScreen.test.tsx`. `StatsCalendar.tsx` is byte-for-byte unchanged (`git diff --exit-code`
confirms it), which is the point of the phase's main warning.

**`StatsScreen.tsx`.** `useMemo(() => toISODate(new Date()), [])` is gone, replaced by the same two
lines the Today tab uses:

```
const { boundaryMinutes } = useDayBoundary();
const { day: today } = useShiftNow(boundaryMinutes);
```

`night` is deliberately not destructured — Stats has no night marker and nothing else needs it. The
`useMemo` and `toISODate` imports both went with it; the file no longer imports from `lib/date` at
all. **Stability is preserved without a `useMemo`:** `day` is a primitive that is equal render to
render until a crossing actually moves it, so `StatsCalendar`'s `useMemo(..., [transactions, today])`
holds exactly as it did on the old frozen value.

**Free bonus, and it is tested: Stats is now live too.** It shares `useShiftNow`, so leaving the
Stats tab open across 3am rolls the ring over on its own — the frozen-clock bug is dead on both tabs,
not just Today.

**The `computeCalendar` decision: the parameter is now REQUIRED.** The `today: string =
toISODate(new Date())` default is deleted outright rather than routed through the rule. Reasoning,
recorded because it was a real fork:

- A pure selector module cannot reach the boundary — it lives in a Firestore document behind a React
  hook. Routing the default through `shiftDate` would mean picking a boundary to hard-code there,
  which is exactly the "somewhere else re-derives the day" the golden rules forbid.
- The failure mode of keeping a calendar-day default is **silent**: Stats would simply disagree with
  Today for three hours a night, with nothing on screen saying so.
- It cost nothing. **Every existing caller already passed `today` explicitly** — `StatsCalendar.tsx`
  line ~70 and all 29 cases in `calendarSelection.test.ts` — so `tsc -b` passed first time with no
  call sites to update. The `toISODate` import in `calendarSelection.ts` is now unused and removed;
  `parseISODate` stays.

**Confirmation on the line that must not change.** `StatsCalendar.tsx` lines ~56-60 is a local
helper `shiftDay(date, delta)`: `parseISODate(date)` → `setDate(getDate() + delta)` → `toISODate(day)`.
It powers the day level's ‹ › steppers, so its input is a date the driver has **already chosen** by
tapping a cell, never the current instant. Read it, left it alone. **Naming trap for later phases:**
this `shiftDay` is a calendar-day stepper and has nothing to do with `shiftDate` in `lib/date.ts`;
they sit one import apart and mean different things. Do not "unify" them.

**A visible behaviour change worth expecting in Phase 5's browser pass.** During the night window
`today` is yesterday, so the guard is stricter and **the calendar date that has just begun renders as
`future`** — faint and untappable in the month grid, and its dot faint in the year mini. At 00:40 on
Saturday the 25th, the 25th is greyed out. That is correct (no working day has started for it yet)
and it matches the mockup's books scene, but it looks like a bug if you are not expecting it, so it
is worth saying to the user rather than letting them find it. Two consequences of the same rule:

- On the **1st of a month** in the small hours, `bounds.currentMonth` is still last month, so the
  month stepper's Next and the year view's new mini are both disabled until 3am. Consistent, and it
  fixes itself at the boundary.
- The shift day itself stays fully live throughout: ring, tappable, its own day level, the `Today`
  tag, and the `Next day` clamp all sit on the night being worked.

Everything else in the Stats maths is untouched: shading, quartile benchmarks, per-period splits,
zoom, period navigation, and every `YYYY-MM-DD` string comparison inside `calendarSelection.ts`.

**Tests — `StatsScreen.test.tsx`.** `@/data/day-boundary` is mocked with a `boundaryRef`
**defaulting to 0**, the same trick and the same reason as `TodayScreen.test.tsx`: midnight is the
off switch, and it keeps the 19 pre-existing cases immune to the wall-clock time the suite runs at
(one of them asserts `formatMonthLong(new Date())`, which would name the wrong month if the suite ran
between midnight and 3am against the 180 default). Only `useDayBoundary` is mocked, not
`setDayBoundary` — Phase 3's gotcha does not bite here because this file still mocks `SettingsGear`
to `() => null`, so the sheet never mounts.

New `describe('StatsScreen — the shift day')`, three cases on the mockup's own Friday 24 / Saturday 25
July 2026 scenario, with `vi.useFakeTimers({ shouldAdvanceTime: true })` and a plain
`userEvent.setup()` (Phase 2 established that `advanceTimers` on `setup()` alone is not enough):

1. At 00:40 with a 3am boundary — 24 July has the `today` ring and is enabled, 25 July is `future`
   and disabled, and its day level carries the `Today` tag with `Next day` clamped.
2. Live rollover — advance the fake clock past 03:00 with the tab still rendered; the ring moves to
   25 July and it becomes enabled. No remount.
3. Boundary 0 at the identical instant — the ring is on 25 July, i.e. exactly today's behaviour.

**They were proven discriminating, not just green.** `StatsScreen` was temporarily reverted to
`toISODate(new Date())` and the describe re-run: cases 1 and 2 failed, case 3 passed. That is the
right shape — case 3 is the regression control and *should* pass either way. Reverted immediately
after.

**State at hand-off:** all four checks green from `app/` with zero warnings — `tsc -b`, `eslint .
--max-warnings 0`, `vitest run` (**302 tests in 26 files**, up from 299/26), `vite build`. No new
dependency, no style change (this phase touched no CSS and added no token, so the Tailwind v4 gotcha
never came up). `prettier --check` flags `calendarSelection.ts` and `StatsScreen.test.tsx`, but both
were **already** unformatted at HEAD; the one deviation inside this phase's own diff was fixed
(`computeCalendar`'s signature fits on one line now the default is gone), so nothing new was added.

**Not done here, deliberately:** the live browser pass and the real-clock proof of the night window
are Phase 5's, as is deploying the rules. Nothing above was claimed from a screenshot.

#### Phase 3 — The Working day block in Settings (done 2026-07-25)

**Where it sits.** `SettingsSheet.tsx`, list view only, between the quick-fare pill row and the
Account block. Its eyebrow uses the sheet's existing style verbatim, with `mt-3.5 mb-[11px]` to
match Colour and Quick fares rather than the mockup's 20px — the siblings all sit 14px apart and
consistency won.

**Class names (all new, `@layer components`, added after `.pset-add`).** `.dayblock`, `.stepper`,
`.stepper-pm`, `.stepper-val`, `.stepper-key`, `.stepper-time`, `.daycap` (+ `.daycap.is-off`),
`.daybar`, `.daybar-bar`, `.daybar-prev`, `.daybar-today`, `.daybar-marks`, `.daybar-keys`,
`.daybar-key-night`, `.daybar-key-today`. Mockup names mostly kept; the mockup's descendant
selectors (`.stepper .pm`, `.daybar .bar`) were flattened into single classes to match how the rest
of this stylesheet is written.

- **The Tailwind v4 gotcha is dodged by construction:** none of these elements carries a utility
  that touches a property the component class sets. The two exceptions are deliberate — the section
  eyebrow is pure utilities (copied from its siblings) and `.stepper-time` is paired with `mono`,
  which only sets the font family and tabular numerals, neither of which `.stepper-time` declares.
- **No new token and no raw hex.** The night wash reuses Phase 2's `--color-night` at
  `color-mix(… 20%)` with a 2px solid divider; the right-hand wash is `--color-amber`, i.e. the live
  accent, so a day bar under Ocean or Rose still reads "counts as today" in the user's own colour.
  `--color-night` is accent-independent, so the two halves never collide.
- **One deviation from the mockup:** its `.daybar .bar` inset shadow is the literal
  `rgba(30,28,20,.06)`, which is all but invisible on a dark panel. Replaced with the existing
  `--shadow-split` token — the Stats day view's split-bar recess, the same shape and idea, and it
  already carries a dark value (`rgba(0,0,0,.4)`).
- The two width transitions sit under the global `prefers-reduced-motion` guard at the foot of
  `index.css`; nothing else here animates.

**Behaviour.** `stepBoundary(delta)` reads `boundaryMinutes` from `useDayBoundary()`, adds ±
`DAY_BOUNDARY_STEP_MINUTES`, returns early outside `DAY_BOUNDARY_MIN/MAX_MINUTES`, then hands
`setDayBoundary(next)` to the sheet's **existing** `persist` helper — the same fire-and-forget path
the quick-fare writes use, toast text `Could not save the working day`. The displayed value comes
only from the subscription, so the shared document really is the single source of truth (offline,
Firestore's cache fires the snapshot immediately, so it still feels instant). All three constants
are imported from `lib/date`; nothing here hard-codes 30, 0 or 360.

**Copy** (mockup verbatim, em dashes kept — they are ordinary in this app's UI copy; the no-em-dash
rule is Phase 6's, for the commit and PR prose only):

- Eyebrow `Working day`, stepper eyebrow `Day starts at`, value via `formatDayBoundary`.
- On: `Fares logged before <b>3:00 am</b> count towards the night before.`
- Off: `Off — each day ends at midnight, like a calendar. Work past 12 counts for the next day.`
- Day bar key: `Counts as the night before` / `Counts as today`; marks `12 am / 6 am / 12 pm / 6 pm
  / 12 am`.

**Accessibility — the announcement approach.** `role="status"` wraps **both** the eyebrow and the
value in one region, so a step announces `"Day starts at 3:00 am"` rather than a bare `"3:00 am"`.
`role="status"` is atomic by default, and content present at mount is not announced, so it is silent
on open and speaks only on change. The − and + carry `aria-label="Start the working day earlier"` /
`"…later"` (more explicit than the mockup's bare `Earlier` / `Later`, which lose their subject out
of context) and are genuinely `disabled` at the bounds, not just styled. The whole day bar is one
`aria-hidden="true"` subtree — the caption already says it in words. The focus trap, Escape handling
and exit animation were not touched; the two new buttons are neither first nor last in the trap's
node list, so no edge case there.

**Tests — `SettingsGear.test.tsx`** (`@/data/day-boundary` mocked with a `boundaryRef` defaulting to
**180** and a `setBoundaryMock`, alongside the existing quick-fares/auth/theme mocks). Six new cases:
the block's position and content at 3:00 am; both steps calling `setDayBoundary(210)` / `(150)`;
midnight reading `Midnight` with the off caption, no on-caption and − disabled; 360 with + disabled;
the day bar being inside an `aria-hidden` subtree; and a rejected write raising the toast. 19
pre-existing cases in the file still pass untouched.

**Gotcha for Phase 4:** `TodayScreen.test.tsx` and `StatsScreen.test.tsx` both mock
`@/features/settings/SettingsGear` to `() => null`, so the sheet is never mounted there and neither
needed the new `setDayBoundary` export. If a future test stops mocking the gear it must add it, or
Vitest throws *"No export is defined on the mock"* the moment a step is clicked.

**State at hand-off:** all four checks green from `app/` with zero warnings — `tsc -b`, `eslint .
--max-warnings 0`, `vitest run` (**299 tests in 26 files**, up from 293/26), `vite build`. Verified
in the built CSS that `.dayblock`, `.stepper-pm`, `.daybar-bar` (with `var(--shadow-split)`) and both
`color-mix` washes are emitted. No new dependency. `prettier --check` is clean on `index.css` and
`SettingsSheet.tsx`; `SettingsGear.test.tsx` still reports the one pre-existing wrapping difference
it had at HEAD, in a block this phase did not touch (left alone, per Phase 1's decision).

**Not done here, deliberately:** the live browser pass — both themes, all six accent presets, the
stepper walked end to end beside the mockup, and the offline write — is Phase 5's scope and needs a
signed-in app to reach the sheet at all. Nothing in this phase was claimed on the strength of a
screenshot; the theme and accent reasoning above is from the tokens and the emitted CSS.

#### Phase 2 — Today tells the truth (done 2026-07-25)

**The live clock — `app/src/lib/useShiftNow.ts`** (new file, beside `date.ts` because Phase 4's
`StatsScreen` needs it too; it is the only stateful thing in `lib/`).

- `useShiftNow(boundaryMinutes): { day: string; night: boolean }`. **It deliberately does not return
  the instant** the plan suggested. Nothing needs it: the header formats the *shift day*
  (`parseISODate(day)`), not the raw clock, and outside the night window that renders identically.
  Returning a `Date` would only invite a caller to re-derive the offset from it, which the golden
  rules forbid. Both fields are primitives, so consumers memoise on them directly.
- **Re-evaluation, no polling.** One `setTimeout` at a time, armed for the next crossing and re-armed
  from inside its own callback (`vi.getTimerCount()` is asserted to stay at 1 across twelve hours of
  simulated time). Only two moments in a day change the answer: **midnight**, where the night window
  opens but the day does *not* change, and **the boundary**, where it closes and the day rolls over.
  Both are candidates in `msUntilNextCrossing`; with a boundary of 0 they coincide.
- Delays are built as local calendar times, `new Date(y, m, d, 0, boundaryMinutes)`, for the same BST
  reason as `shiftDate` — **do not convert this to arithmetic on a timestamp either.**
- A `MIN_RESCHEDULE_MS = 1000` floor stops a timer that fires a hair early from re-arming for a
  millisecond and spinning.
- Plus a `visibilitychange` listener, because a mobile browser throttles or defers timers while the
  screen is off — that is the path that actually fires on the driver's phone. Tested.
- The boundary is **derived during render**, not stored, so a change in Phase 3's Settings sheet
  lands on the very next render instead of waiting for a crossing. Tested.

**`TodayScreen.tsx`.** `now`/`todayISO` are gone; `shiftDay` feeds `selectTodayEntries` and
`addFare`, and `shiftDayDate = parseISODate(shiftDay)` feeds both header lines. One derived value,
`dayLabel` (`"Today"`, or the weekday in the night window), drives the hero label and the trips
sheet, so the two can never disagree. `selectTodayEntries` was not touched, as predicted.

**Exact copy.**

- Night marker: `🌙 night shift · 24 July`, the moon in an `aria-hidden` span so the accessible text
  is just `night shift · 24 July`.
- Hero label: `` `${dayLabel}’s takings` `` → "Friday’s takings" / "Today’s takings".
- Trips sheet: heading `{dayLabel}`, dialog `aria-label={`${dayLabel}’s trips`}`.
- **One deliberate copy change:** the hero label's apostrophe was a *straight* `'`, unlike the
  mockup and the rest of the app's copy (`Today’s trips`, `Loading today’s trips…`). It is now curly
  in both variants. Strictly this is a visible difference at boundary 0, but a template producing
  "Friday’s" and "Today's" from the same slot was not defensible.
- **Left alone:** the trips sheet's loading line still reads "Loading today’s trips…". It is
  transient, the plan only named the heading and the dialog label, and changing it would have
  churned an existing test for no gain.

**Styles — no new component class.** `--color-night` is a token in **both** theme blocks, and the
marker uses the **generated `text-night` utility**. That sidesteps the recorded Tailwind v4 gotcha
entirely: a `.night` component class would have lost to the `text-muted` utility already on that
element. The two variants swap colour, weight and tracking as utilities in a `cn()` ternary.

- Light is **`#4d5b9a`**, not the mockup's `#5b6bb5`: the mockup value measures **3.96:1** on the app
  canvas (`--color-bg` `#e7e5e0`) and fails AA for 11px text. Same hue, darkened; **5.09:1** on the
  canvas, 5.72:1 at the gradient's light end, 6.41:1 on a panel.
- Dark is **`#8f9ce0`** — **7.48:1** on `--color-bg`, **6.53:1** on `--color-panel`.
- Both are independent of the accent, so every preset and the custom hue leave them alone.
- **Zero added height is structural, not luck:** the small line's `line-height` is inherited and set
  on the inline box, so an emoji glyph cannot grow the line box no matter its font metrics. Only
  colour, weight and tracking differ between the two states. Nothing here animates, so the global
  reduced-motion guard had nothing to catch.

**How the tests control the clock (`TodayScreen.test.tsx`).**

- `@/data/day-boundary` is mocked with a `boundaryRef`, **defaulting to 0**. That is both the
  feature's off switch and what makes the 22 pre-existing cases immune to the real time the suite
  runs at — the plan's worry about `const TODAY = toISODate(new Date())` at module load. They all
  still pass untouched, which is the regression control.
- New `describe('TodayScreen — the shift day')` uses **Friday 24 July 2026 / Saturday the 25th**, the
  mockup's own scenario (the 25th really is a Saturday). It sets `vi.useFakeTimers({
  shouldAdvanceTime: true })` — **`advanceTimers: vi.advanceTimersByTime` on `userEvent.setup()` was
  not enough on its own and every click timed out**; `shouldAdvanceTime` plus a plain
  `userEvent.setup()` works.
- **Gotcha for Phases 3–4:** `useCountUp` animates a *changed* total over 420ms of rAF, which the
  fake clock also drives, so after a rollover the hero still reads the old figure until you step past
  it — hence the `settleHero()` helper. (On first render it shows the target immediately, and these
  tests have no `RevealProvider`, so only changes need settling.)
- Cases: night window (header, marker + its `text-night` class, hero label, sheet heading and dialog,
  total and trip count); a fare stamped with the night that earned it; rollover past the boundary;
  **live rollover with the screen still open** (advance across 03:00 — this is the frozen-clock bug
  proven dead); foreground re-read after a sleeping phone missed the timer; and boundary 0 at the
  same 00:40 instant behaving exactly as a calendar day.
- `useShiftNow.test.ts` covers the hook directly: both crossings, boundary 0, the foreground path,
  the single-timer assertion, a boundary changed mid-life, and unmount cleanup.

**State at hand-off:** all four checks green from `app/` with zero warnings — `tsc -b`, `eslint .
--max-warnings 0`, `vitest run` (**293 tests in 26 files**, up from 278/25), `vite build`. Verified
in the built CSS that `.text-night{color:var(--color-night)}` and both theme values are emitted. No
new dependency. The boundary is still read-only in the app: it comes from the shared document and
its 3:00 am default, and there is no UI to change it until Phase 3.

#### Phase 1 — The shift-day rule and the shared setting (done 2026-07-25)

**The rule — `app/src/lib/date.ts`** (appended below `toISODate`, under a block comment
explaining the working day). Final names:

- `shiftDate(instant: Date, boundaryMinutes: number): string` — the `YYYY-MM-DD` the instant counts
  for. Delegates the "is it early enough" question to `isNightWindow`, so there is exactly one
  comparison in the file. Steps back with
  `new Date(y, m, instant.getDate() - 1)` and lets the `Date` constructor normalise months, years
  and leap days. **Calendar arithmetic, as required — do not "simplify" it to a millisecond offset.**
- `isNightWindow(instant: Date, boundaryMinutes: number): boolean` — false whenever
  `boundaryMinutes <= 0`, so midnight has no night marker. Phase 2's header and hero label must read
  this, not re-derive it.
- `formatDayBoundary(minutes): string` — `"Midnight"` at 0, otherwise 12-hour `"3:00 am"` /
  `"12:30 am"`. Matches the mockup's `ampm()` exactly (hour 0 renders as **12**, not 0). Hand-rolled
  rather than `Intl`, because en-GB's `hour12` output has drifted on the space character between ICU
  versions and this string is asserted in tests.
- `isDayBoundaryMinutes(value: unknown): value is number` — the one validator: integer, 0–360
  inclusive, multiple of 30. Used by the Zod schema, the write guard and (mirrored) `firestore.rules`.
- Constants: `DAY_BOUNDARY_DEFAULT_MINUTES = 180`, `_MIN_MINUTES = 0`, `_MAX_MINUTES = 360`,
  `_STEP_MINUTES = 30`. **Phase 3's stepper must read these**, not hard-code 30/360.
- `minutesOfDay` is a private helper, deliberately not exported.

**The setting — `app/src/data/`.** A faithful copy of the quick-fares three-file shape:

- `day-boundary.ts` — document `settings/day`, stored shape `{ boundaryMinutes: number }`;
  `storedDayBoundarySchema` (Zod, int + min + max + `.refine` for the half-hour step);
  `toBoundaryMinutes(snapshot)` falling back to the default for absent / unreadable / out-of-range;
  `DayBoundaryState { boundaryMinutes, status, error }`; `useDayBoundarySubscription()` (opened once,
  by the provider only); `useDayBoundary()` (consumer, throws outside the provider);
  `setDayBoundary(minutes)` (validates via `isDayBoundaryMinutes` **before** `setDoc`, then
  fire-and-forget — the live subscription is the success signal, a rejection is a genuine failure).
- `day-boundary-context.ts` — `DayBoundaryContext`, split out for Fast Refresh, as with quick fares.
- `DayBoundaryProvider.tsx` — three lines, no loading gate; the default is carried from the first
  render so nothing flashes the wrong day.
- Mounted in `AuthedApp.tsx` **inside** `QuickFaresProvider`, wrapping `RevealProvider` — above both
  tabs, so Phases 2–4 can call `useDayBoundary()` from either screen. (The JSX in that file is
  re-indented one level as a result; that is the whole diff there.)

**`firestore.rules`** gained `isValidDayBoundary()` (`hasOnly(['boundaryMinutes'])`, `is int`,
`>= 0`, `<= 360`, `% 30 == 0`) and a `match /settings/day` with read + create/update on
`isAllowedUser()`. `isValidTransaction`, `isValidQuickFares`, the `settings/quickFares` match and the
deny-all fallback are untouched. **Not deployed — that is Phase 5.** Note the bounds are literals
there because rules cannot import the constants; if the range ever changes, both places move.

**Test timezone — how it is pinned.** `test.env = { TZ: 'Europe/London' }` in `app/vite.config.ts`,
plus a guard at the top of `app/src/test/setup.ts` that throws with an explanatory message if the
resolved zone is anything else. Verified by temporarily flipping the config to `America/New_York`:
the process zone really did change and the guard fired, so the pin is doing the work rather than the
suite riding on this machine's local zone (which happens to be Europe/London). This matters for CI,
where the runner is UTC. **Windows caveat found:** a startup `TZ=... node` env var is ignored by Node
on Windows; runtime assignment (which is what vitest's `test.env` does) works. Note the existing
hosting workflows only run `npm run build`, so **vitest does not currently run in CI at all** — the
pin is correct for whenever it does.

**Tests added:** `app/src/lib/date.test.ts` (new file — there was none) and
`app/src/data/day-boundary.test.ts` + `DayBoundaryProvider.test.tsx` (cloned from the quick-fares
pair). The BST cases are the important ones and are written to be *discriminating*: the test file
contains a local `naiveMillisecondOffset()` helper and asserts it returns a **different** answer, so
they cannot silently start passing against a millisecond-offset rewrite. The two cases:

- 29 March 2026 (23-hour day) at 03:30 → correct `2026-03-29`; naive offset gives `2026-03-28`.
- 25 October 2026 (25-hour day) at 02:30 → correct `2026-10-24`; naive offset gives `2026-10-25`.
- Also covered: `new Date(2026, 2, 29, 1, 30)` is a local time that **does not exist** and normalises
  to 02:30 BST, which is still the night before.

**State at hand-off:** all four checks green from `app/` with zero warnings (`tsc -b`, `eslint .
--max-warnings 0`, `vitest run` — 278 tests in 25 files, `vite build`). No new dependency. **No
behaviour change:** the provider is mounted but nothing reads it yet, so the app is visibly
identical. `npm run format:check` reports 16 pre-existing unformatted files; none of them are files
this phase touched, and it is not one of the plan's required checks, so they were left alone rather
than polluting Phase 6's diff.

---

## Design intent & non-negotiables

**The problem being fixed.** The driver works past midnight on many nights. The app stamps every
new fare with the local **calendar** day at the moment it is logged
(`TodayScreen.tsx` line ~43, `toISODate(new Date())`), so at 00:00, mid-shift:

1. **The hero resets to £0.00** while he is still driving. The one number he trusts appears to have
   lost the night's money.
2. **Two days are wrong at once.** The last hours of Friday night are filed under Saturday, so
   Friday reads short and Saturday reads padded, with nothing flagging it.
3. **Week, month and year boundaries inherit the error**, because Stats groups by the stored date
   string.

His mental model is a **shift**, not a date. A night that starts Friday evening is Friday, whatever
the clock says at the end of it.

**The chosen answer (the approved mockup, confirmed with the user):**

- **A working day that runs boundary to boundary**, defaulting to **3:00 am**. Anything logged
  before the boundary counts for the previous calendar date. 3:00 am is chosen because it is a
  window the driver is reliably not working, so a fixed cutoff never splits a real shift.
- **One shared setting** in Firestore, stepped in the Settings sheet from midnight to 6:00 am in
  half-hour steps, with a plain-English caption and a small day bar that shows what the boundary
  means. Midnight turns the feature off.
- **A truthful header.** The date line names the shift day. While the app is counting the night
  before, the small line beneath becomes a night marker (moon glyph, the night colour, "night
  shift" plus the date) in the same slot at zero added height, and the hero label reads
  "Friday's takings" instead of "Today's takings".
- **£0.00 is only alarming when it is a mid-shift wipe.** Once the boundary passes and a genuinely
  new day starts empty, the hero is the ordinary amber £0.00, not an error state. The mockup makes
  this distinction and the app must too (in practice this falls out of doing nothing special: the
  hero has no error styling today, so simply do not add one).

**Non-negotiable (must survive unchanged):** the add console's controls and its single Add ritual;
the amount helpers in `amount.ts`; the trip edit sheet; the transactions data layer's optimistic
add/edit/delete pattern and its tolerant reader; the toasts; the hero count-up and its once-per-open
reveal; the sync indicator; both tabs' instant switching; the calendar's zoom, shading, benchmarks
and navigation bounds; the service worker, manifest and icons.

**Deliberately not in this plan:** rewriting or re-bucketing any existing row; a per-fare day
override on the console; exposing a date field in the trip edit sheet (the data layer's `FareEdit`
already supports `date`, but no UI does and none is added here); any change to the Stats maths
beyond which string counts as "today".

---

## Visual source of truth

`docs/day-rollover-mockup.html` — fully interactive, built on the app's real tokens, and the single
interactive spec of the chosen design. It has three scenes: the two phones under one clock
scrubber, the Settings block, and the two sets of books. The exact values to lift (mockup CSS names
in brackets; map `--base` = 220ms = `--duration-base`, `--fast` = 120ms = `--duration-fast`,
`--ease` = `--ease-standard`; the mockup's local `--panel` / `--line` / `--muted` literals map to
`--color-panel` / `--color-line` / `--color-muted`):

- **The night marker (`.apphead .date small.night`).** The header's existing small line, in the
  night colour at weight 750, reading `🌙 night shift · 24 July`. Same slot, same line height, no
  added height. When not in the night window it is the plain muted date line exactly as today.
- **The hero label.** Unchanged block; only the string changes, from `Today's takings` to
  `Friday's takings` (the shift day's weekday) while in the night window. Note the app uses a curly
  apostrophe in this copy.
- **The Working day block (`.dayblock` / `.stepper` / `.daycap` / `.daybar`).** A panel card in the
  Settings sheet: a round − and + either side of a centred value (9px uppercase "Day starts at"
  eyebrow over a 27px mono time, or the word "Midnight"), the − and + disabled at the bounds; below
  it a 12px caption in `--color-ink-2` reading "Fares logged before **3:00 am** count towards the
  night before", replaced at midnight by the muted off-state sentence; below that a 26px rounded
  day bar split at the boundary (night colour wash on the left with a 2px divider, amber wash on
  the right), the `12 am / 6 am / 12 pm / 6 pm / 12 am` marks, and a two-item key.
- **The night colour.** The mockup uses a cool blue-violet that is deliberately neither the accent
  nor any meaning-colour already in use, so it survives every accent preset. It becomes a **new
  token in both themes** (see Zone 4); do not paste the hex into a component.
- All of the above sit under the existing global **reduced-motion** guard.

The mockup's clock scrubber, phone frames, "counted in that hero" strips and the two ledger cards
are **explanatory devices for the user**, not app UI. Nothing in the app renders them.

---

## How it works today (the starting point)

Read the real files before touching them; this is the current behaviour to build on.

- **`app/src/lib/date.ts`** — all date helpers, pure and unit-tested. `toISODate(date)` returns the
  **local** calendar day as `YYYY-MM-DD`; `parseISODate(iso)` parses one back as a local date
  (deliberately not UTC); plus the `Intl` formatters (`formatWeekday`, `formatDayMonth`, and the
  month/day labels the calendar uses). The new rule belongs here, beside `toISODate`.
- **`app/src/features/trips/TodayScreen.tsx`** — the add console. Line ~42 captures
  `const now = useMemo(() => new Date(), [])` (frozen for the life of the mount) and line ~43
  derives `todayISO = toISODate(now)`. `now` feeds the header's `formatWeekday` / `formatDayMonth`;
  `todayISO` feeds `selectTodayEntries` (line ~45) and the `addFare({ date: todayISO, ... })` call
  (line ~101). The header block is lines ~133-144, the `<Meter label="Today's takings" ...>` is at
  ~146.
- **`app/src/ui/Meter.tsx`** — the takings hero. Already takes `label` as a prop (it is also the
  accessible name of the non-interactive variant), so changing the wording needs no change here.
  Its count-up fires once per app open via `RevealContext`, keyed `today-total`.
- **`app/src/features/trips/todaySelection.ts`** — pure projection of the transaction stream down to
  one day's fares, filtered on `transaction.date !== todayISO`. It takes the day as a parameter and
  therefore needs **no change**: feed it the shift day and it does the right thing.
- **`app/src/features/trips/TripsSheet.tsx`** — the day's trips list behind the hero. Its dialog
  `aria-label` is "Today's trips" (line ~164) and its heading is "Today" (line ~175).
- **`app/src/features/stats/StatsScreen.tsx`** — line ~19 derives
  `const today = useMemo(() => toISODate(new Date()), [])` and passes it to `StatsCalendar`.
- **`app/src/features/stats/calendarSelection.ts`** — `computeCalendar(transactions, today)` with a
  `today: string = toISODate(new Date())` default (line ~263). `today` gates future days
  (`if (transaction.date > today) continue`) and feeds the navigation bounds. Everything else in
  this file is string comparison on already-chosen dates.
- **`app/src/features/stats/StatsCalendar.tsx`** — takes `today` as a prop and memoises
  `computeCalendar` on it. Line ~59 converts a **calendar cell's** `Date` to its key with
  `toISODate`. That call is not "what day is it now" and **must not change**.
- **`app/src/data/quick-fares.ts`** — the template for the new setting: one shared document
  (`doc(db, 'settings', 'quickFares')`), a Zod schema for the stored shape, a
  snapshot-to-value mapper that falls back to defaults for an absent **or** unreadable document, a
  `useXSubscription()` opened exactly once by a provider, a `useX()` consumer hook that throws
  outside its provider, and fire-and-forget `setDoc` mutations whose success signal is the live
  subscription, not the promise. Copy this shape.
- **`app/src/data/QuickFaresProvider.tsx`** and **`app/src/app/AuthedApp.tsx`** — the provider is a
  three-line wrapper, mounted above the tabs inside `TransactionsProvider` so both screens share one
  subscription with no loading gate.
- **`app/src/features/settings/SettingsSheet.tsx`** — the Settings sheet: Appearance, Colour (plus
  the Custom hue panel), Quick fares (pills that drill into a per-preset editor), then Account. Its
  section eyebrow is `text-[11px] font-extrabold tracking-[0.16em] text-ink-2 uppercase`. It owns a
  focus trap, Escape handling and an exit-then-commit close. The new block goes between Quick fares
  and Account.
- **`app/src/styles/index.css`** — `@theme static` holds the light tokens, with the dark block
  below it; component classes live in `@layer components`. Note the recorded gotcha: **Tailwind v4
  utilities always beat `@layer components`**, so a class here can be silently overridden by a
  utility on the same element.
- **`firestore.rules`** — `isValidTransaction()` and `isValidQuickFares()`, a `settings/quickFares`
  match, and a deny-all fallback. Deploying rules is a manual step (see Phase 5).

---

## What changes, by zone (no code here)

**Zone 1 — the rule (`app/src/lib/date.ts`).** Two pure functions and the boundary constants:

- A function that maps an instant plus a boundary to the `YYYY-MM-DD` day it counts for. Suggested
  name `shiftDate(instant, boundaryMinutes)`. It compares the instant's local minutes-of-day against
  the boundary; at or above it the answer is `toISODate(instant)`, below it the answer is the
  previous **calendar** day (built as a local date, never by subtracting milliseconds — see the
  golden rules). With `boundaryMinutes` of 0 it must be indistinguishable from `toISODate`.
- A predicate for the night window (suggested `isNightWindow(instant, boundaryMinutes)`), true only
  when the boundary is above 0 and the instant's minutes-of-day is below it. The header and hero
  label read this; nothing else should re-derive it.
- The bounds and default as exported constants (suggested `DAY_BOUNDARY_DEFAULT_MINUTES = 180`,
  `_MIN = 0`, `_MAX = 360`, `_STEP = 30`), so the data layer, the Settings stepper and the tests all
  read one source. A small formatter for the display string ("3:00 am" / "Midnight") belongs here
  too, beside the other `Intl` helpers, so Settings does not hand-roll it.

**Zone 2 — the shared setting (`app/src/data/`, `firestore.rules`).** A new data module (suggested
`day-boundary.ts` plus its context and provider files) that is a faithful copy of the quick-fares
shape: the single document `settings/day` holding `{ boundaryMinutes: number }`; a Zod schema
validating an integer within the bounds; a mapper falling back to the default for an absent,
unreadable **or** out-of-range document; a subscription hook opened once by a provider mounted above
the tabs; a consumer hook; and one fire-and-forget write. `firestore.rules` gains a
`match /settings/day` with its own validator (`hasOnly(['boundaryMinutes'])`, an integer, within the
bounds, on the same allowlist), leaving `isValidTransaction`, `isValidQuickFares`, the
`settings/quickFares` match and the deny-all fallback untouched.

**Zone 3 — the live instant and the Today tab (`TodayScreen.tsx`, `TripsSheet.tsx`, plus a small
hook).** A hook (suggested `useShiftNow(boundaryMinutes)`) replaces the frozen `useMemo(() => new
Date(), [])` and returns the current instant, its shift day as `YYYY-MM-DD`, and whether the night
marker is showing. It re-evaluates when the document becomes visible again and when the boundary is
actually crossed (schedule a timeout for the next crossing and reschedule after it fires; do not
poll every second). `TodayScreen` feeds that day to `selectTodayEntries` and to `addFare`, renders
the shift day's weekday and either the plain date line or the night marker, and passes the
label the hero should show. `TripsSheet`'s heading and dialog label follow the same wording so the
sheet does not say "Today" over a list of Friday's fares.

**Zone 4 — styles (`index.css`).** A `--color-night` token in **both** the light `@theme static`
block and the dark block (the light value is the mockup's; pick and record a dark value with
adequate contrast on the dark panel). New component-layer classes for the night marker line and for
the Settings block: the stepper, its value, the caption and the day bar with its two washes,
divider, marks and key. Reuse the existing panel, line, muted, radius, elevation and duration
tokens. Watch the recorded Tailwind v4 gotcha above.

**Zone 5 — Settings (`SettingsSheet.tsx`).** A **Working day** section between Quick fares and
Account: the section eyebrow, the stepper card, the live caption and the day bar. It reads the
boundary from the new hook and writes with the new mutation, fire-and-forget, with a toast only on
a genuine rejection (exactly how the quick-fare writes behave). Accessibility: the − and + carry
explicit accessible names rather than bare symbols, are disabled at the bounds, and the current
value is announced when it changes; the day bar is decorative and hidden from assistive technology.
The sheet's focus trap, Escape handling and close animation are untouched.

**Zone 6 — Stats (`StatsScreen.tsx`, `calendarSelection.ts`).** `StatsScreen` derives its `today`
from the same rule and the same live instant instead of `toISODate(new Date())`.
`computeCalendar`'s `today` default is the other "what day is it now" caller; make it explicit (see
Phase 4). Nothing else in the Stats maths changes: the shading, quartile benchmarks, navigation
bounds, splits and the day-level list all continue to work on already-chosen date strings.

**Zone 7 — tests.** The rule: boundary 0 matches `toISODate` across a sweep of times; a 3:00 am
boundary puts 23:59 on the same day and 00:00 / 02:59 on the previous one, with 03:00 back on the
new day; month, year and leap boundaries roll back correctly; both British Summer Time changeover
mornings give the right answer (see the timezone note in Phase 1). The data layer: an absent,
unreadable or out-of-range document yields the default; a valid one is passed through; the write
rejects out-of-bounds values. Today: at 00:40 with a 3:00 am boundary the header shows the previous
weekday plus the night marker, the hero label uses that weekday, and adding a fare stamps the
previous date; at 03:10 all of that has rolled over; with a boundary of 0 the screen behaves exactly
as it does today. Settings: the stepper steps, clamps and disables at the bounds, and writes.
Stats: "today" follows the boundary while the calendar's cell-key conversion does not.

**Unchanged (verify, do not edit for its own sake):** the domain types and both schemas, the
transactions data layer, `todaySelection.ts`, the trip edit sheet, the quick-fare presets, the
category and payment axes, the calendar internals, the count-up, the toasts, the service worker and
the manifest.

---

## Phase 1 — The shift-day rule and the shared setting

**Goal:** the rule exists as one pure, thoroughly tested function, and the boundary is a live shared
Firestore setting defaulting to 3:00 am, available to the whole signed-in app. Nothing consumes it
yet, so the app's behaviour is visibly identical. No UI. No git, no deploy.

**Scope (in):** Zones 1 and 2 in full; the provider mounted in `AuthedApp` beside
`QuickFaresProvider`; Zone 7's rule and data-layer tests.

**Scope (out):** every consumer (Phases 2 to 4); the Settings UI (Phase 3); deploying rules
(Phase 5).

**Watch out for:**

- **British Summer Time.** Write the rule as calendar arithmetic, then prove it: 29 March 2026
  (clocks forward, the 01:00 hour does not exist) and 25 October 2026 (clocks back, the 01:00 hour
  happens twice). A millisecond-offset implementation passes the easy cases and fails these.
- **Test timezone.** Those cases only mean anything if the test process runs in `Europe/London`.
  Decide how to guarantee it (setting `TZ` for the vitest run is the obvious answer, and it must
  hold in CI too), do it, and record the decision — a later session must not have to rediscover it.

**Acceptance criteria:**

- The rule and the night-window predicate exist in `app/src/lib/date.ts` with the bounds and default
  exported as constants. With a boundary of 0 the rule is indistinguishable from `toISODate`.
- Both British Summer Time changeover mornings are covered by tests that would fail a
  millisecond-offset implementation, and the test timezone is pinned so they are meaningful.
- The `settings/day` document is read live through a provider mounted above the tabs; an absent,
  unreadable or out-of-range document yields the 3:00 am default on the first render; a valid one is
  passed through. The write validates its input before sending.
- `firestore.rules` gains a `settings/day` match validating the key, the type and the bounds on the
  same allowlist; `isValidTransaction`, `isValidQuickFares`, the `settings/quickFares` match and the
  deny-all fallback are unchanged. **Not deployed.**
- No behaviour change anywhere in the app. No new dependency. All checks green from `app/`, zero
  warnings.

**Definition of done:** the rule and the setting exist and are proven, and nothing uses them yet.
Update Status and Hand-off Notes (final function, constant, file and hook names; the exact stored
shape; what the rules validator enforces; how the test timezone was pinned; any schema decision),
then stop.

---

## Phase 2 — Today tells the truth

**Goal:** the Today tab lives by the shift day. After midnight and before the boundary the hero
keeps counting the night's takings, the header names that night and shows its marker, and a fare
added then is stamped with that night's date. Past the boundary everything rolls over cleanly. With
the boundary at midnight the screen behaves exactly as it does today. Matches the mockup. No git,
no deploy.

**Scope (in):** Zone 3; the night-marker parts of Zone 4; Zone 7's Today tests.

**Scope (out):** the Settings control (Phase 3) — this phase reads the stored boundary and its
default, it does not add a way to change it; Stats (Phase 4); git.

**Watch out for:**

- **The frozen clock is the actual bug here.** Replacing `useMemo(() => new Date(), [])` is the
  point of the phase, not an incidental cleanup. Prove the re-evaluation, at least for the
  foreground path.
- **`TodayScreen.test.tsx` computes `const TODAY = toISODate(new Date())` at module load.** New
  cases need a controlled clock, and the existing cases must keep passing whatever real time the
  suite runs at, including if it runs between midnight and 3:00 am.
- **The count-up.** The hero's reveal fires once per app open. A rollover mid-session drops the
  total to £0.00 without replaying it; that is correct, and no error styling is added.
- **Copy.** The app uses a curly apostrophe in "Today's takings". Match it in the new label.

**Acceptance criteria:**

- Within the night window: the header's main line is the shift day's weekday and the small line is
  the night marker (moon, "night shift", the shift day's date) in the night colour, at the same
  height as the plain date line; the hero label is that weekday's takings; the trips sheet heading
  and dialog label agree; the hero total and trip count cover the whole shift.
- Outside the night window, and at any time with the boundary at midnight, every one of those reads
  exactly as it does today.
- A fare added within the night window is written with the shift day's date; one added after the
  boundary is written with the new day's date.
- The current instant re-evaluates when the app returns to the foreground and when the boundary is
  crossed, without polling.
- Reduced motion snaps; the night marker meets contrast in both themes and across every accent
  preset; the console, Add ritual, toasts, count-up and sync indicator are unregressed. All checks
  green from `app/`, zero warnings.

**Definition of done:** the driver can work past midnight and see the truth. Update Status and
Hand-off Notes (the hook's name and how re-evaluation is triggered, the exact copy used, how the
tests control the clock, the trips-sheet wording decision), then stop.

---

## Phase 3 — The Working day block in Settings

**Goal:** the boundary is editable in the Settings sheet, between Quick fares and Account, exactly
as the mockup's block: stepper, live caption and day bar. Changing it takes effect everywhere at
once, on every device. Matches the mockup. No git, no deploy.

**Scope (in):** Zones 5 and the Settings parts of Zone 4; Zone 7's Settings tests.

**Scope (out):** Stats (Phase 4); git.

**Acceptance criteria:**

- The **Working day** section sits between Quick fares and Account with the sheet's existing section
  eyebrow style, and the block matches the mockup: eyebrow over the value, round − and + either
  side, disabled at midnight and at 6:00 am, 30-minute steps.
- The value reads "Midnight" at 0 and "3:00 am" style otherwise; the caption reads the
  "count towards the night before" sentence, replaced by the muted off-state sentence at midnight;
  the day bar splits at the boundary with its marks and key.
- Changing it updates the Today tab immediately (the shared subscription is the success signal), and
  a genuine rejection surfaces a toast. It works offline through the local cache like every other
  write.
- Accessibility: the − and + have explicit names and correct disabled states, the value change is
  announced, the day bar is hidden from assistive technology, and the sheet's focus trap, Escape
  handling and exit animation are untouched.
- No raw hex; reduced motion snaps; both themes and all accent presets check out. All checks green
  from `app/`, zero warnings.

**Definition of done:** the boundary is a real, shared, editable setting. Update Status and Hand-off
Notes (class names, the announcement approach, any deviation from the mockup and why), then stop.

---

## Phase 4 — Stats and the calendar read the same day

**Goal:** Stats agrees with Today about what day it is, so the calendar's "today" ring, its future-day
gating and its navigation bounds all follow the shift day. Nothing else about the Stats maths
changes. No git, no deploy.

**Scope (in):** Zone 6; Zone 7's Stats tests.

**Scope (out):** git.

**Watch out for:**

- **The one line that must not change** is `StatsCalendar.tsx`'s conversion of a calendar cell's
  `Date` to its key (line ~59). It is not "now". Confirm by reading it, and say so in the notes.
- **`computeCalendar`'s `today` default parameter** is the second "what day is it now" caller in the
  codebase. `StatsCalendar` always passes it explicitly, so the default only serves direct callers
  and tests. Decide deliberately: make the parameter required (and update any caller relying on the
  default) or route the default through the rule with a sensible boundary. Record the decision and
  the reason.
- During the night window "today" is the previous date, so the future-day guard is stricter, not
  looser. Confirm the current day still renders and is still selectable.

**Acceptance criteria:**

- `StatsScreen` derives its `today` from the shift-day rule and the live boundary, and stays stable
  across renders as it is now.
- The calendar's today ring, its day-level "Today" tag, its future-day gating and its navigation
  bounds all follow the shift day; during the night window the highlighted day is the night being
  worked.
- No date-string conversion that operates on an already-chosen date has been touched.
- The shading, quartile benchmarks, per-period splits, zoom and period navigation are unregressed.
  All checks green from `app/`, zero warnings.

**Definition of done:** both tabs agree on the day. Update Status and Hand-off Notes (the
`computeCalendar` decision, confirmation that the cell-key conversion was left alone), then stop.

---

## Phase 5 — Verify against the mockup and deploy rules

**Goal:** prove the feature is complete, faithful to `docs/day-rollover-mockup.html` and
non-regressing, then get the new rule live so boundary writes are validated in production. No git.

**Scope (in):**

- Full run-through with `npm run dev` and a `npm run build` + `npm run preview` pass, mockup side by
  side: step the boundary through its range and watch the caption, the day bar and the bounds;
  set it to midnight and confirm the app is indistinguishable from its old behaviour.
- **Proving the night window without waiting for midnight.** The honest options, in order of
  preference: (a) the automated tests with a controlled clock, which are the real proof; (b) on a
  phone, turn off automatic time, set the clock to 00:30, open the app, confirm the header, the
  marker, the hero label and the total, add a fare, confirm it lands on the previous day in Stats,
  then restore automatic time; (c) at a real late hour on the driver's phone. Do (a), ask the user
  for (b) or (c). Do **not** claim the night window was verified in a browser at midday.
- Offline pass: change the boundary and add a fare with the network cut, confirm the optimistic
  update, reconnect, confirm both persist.
- Regression sweep: the add console (category, amount, quick-fare chips, cash/card, Add flash,
  toasts), the trips sheet and trip editor, the hero count-up, the sync indicator, both tabs'
  instant switch, the whole calendar (zoom, shading, navigation, splits), both themes, every accent
  preset, and reduced motion. All automated checks green from `app/`.
- **Deploy the new Firestore rules** so the boundary document is validated in production.
  Non-interactive `firebase login` is not possible on this machine, so use the Admin SDK
  security-rules API with `migration/serviceAccountKey.json` (the approach `QUICK_FARES_PLAN.md`
  and `CASH_CARD_PLAN.md` used and recorded), verify the released ruleset id, and confirm the
  retained `isValidTransaction` and `isValidQuickFares` are still present. Confirm with the user
  before deploying. Keep any deploy script in the session scratchpad, not the repo.

**Scope (out):** git and the PR (Phase 6). Deploy of the app itself (hosting) is **not** part of
this plan; only the rules change ships here.

**Acceptance criteria:** every path matches the mockup relative to the codebase; the night window is
proven by tests and by a real clock somewhere; midnight is a true off switch; offline works; no
regression anywhere; the new rule is live and verified alongside the existing ones; all checks
green.

**Definition of done:** verified, faithful, rules live. Update Status and Hand-off Notes (what was
checked and how, the released ruleset id, what is outstanding for the user), then stop.

---

## Phase 6 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is the
**only** phase that touches git. All prose written in this phase — commit message and PR
description — is **UK English, contains no em-dashes, and is succinct plain English** a
non-developer can read.

**First, check the branch and PR situation (it may have moved — do not assume):**

- Determine the correct base with `git` / `gh` so the PR shows a **clean diff of only this change**.
  `gh` is authenticated as **Protonicwave**; the repo is
  `https://github.com/Protonicwave/taxi-tracker`. The previous feature branch was
  `feat/fare-readability` (PR #22). Check whether it is merged and whether the working branch's
  three-dot diff against `origin/main` is empty; branch from whichever base gives the clean diff.
  Create a branch such as `feat/day-rollover`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. These must **not** be committed:
  `daily_logs.csv`, `daily_log.csv`, `migration/package.json`, `migration/import-new.mjs`,
  `migration/mint-token.mjs`, `migration/set-password.mjs`, `migration/package-lock.json`,
  `run.bat`, `run-prod.bat`, `docs/sound-effects-mockup.html` (unrelated, untracked) and the loose
  images (`calendar.PNG`, `circle.PNG`, `click.PNG`, `error.PNG`, `icon.jpeg`, `same.PNG`,
  `table.PNG`, `timing.PNG`, `work.PNG`). Verify `app/.env` and `migration/serviceAccountKey.json`
  stay ignored (`git check-ignore`). The staged diff must contain **only** this change:
  `app/src/lib/date.ts`, the new data module and its context and provider,
  `app/src/app/AuthedApp.tsx`, the new `useShiftNow`-style hook,
  `app/src/features/trips/TodayScreen.tsx`, `TripsSheet.tsx`,
  `app/src/features/settings/SettingsSheet.tsx`, `app/src/features/stats/StatsScreen.tsx`,
  `app/src/features/stats/calendarSelection.ts`, `app/src/styles/index.css`, `firestore.rules`, any
  vitest config touched for the timezone, the test files, the mockup
  `docs/day-rollover-mockup.html`, and this plan doc. Stage the files actually touched, not this
  list verbatim.
- Commit with a clear message in UK English (no em-dashes; suggested:
  `feat: count fares after midnight on the night they were earned`) plus the repo's standard
  co-author trailer — copy the exact trailer from the most recent commits (`git log -1 --format=%B`)
  so it stays consistent.
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** Count late night work on the night it was earned
>
> Dad often drives past midnight. Until now the app treated midnight as the end of the day, so a
> fare taken at half past twelve was filed under the next day, and the takings on screen dropped to
> zero while he was still working.
>
> The app now uses a working day that ends at 3am. Anything logged before 3am counts towards the
> night before. The date at the top of the Today screen names the night it is still counting, so
> the figure on screen and the day it is saved under always agree.
>
> You can change the cut off time in Settings, under Working day, anywhere from midnight to 6am. It
> is shared, so both phones always agree. Setting it to midnight turns it off and gives the old
> behaviour back.
>
> Older entries are left exactly as they are. Nothing else about adding, editing or storing fares
> changes, and it all still works with no signal.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- Commit message and PR description follow the rules above (UK English, zero em-dashes, succinct,
  plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and Hand-off
Notes with the PR URL, then stop.

---

## Reference

- **Mockup / visual source of truth:** `docs/day-rollover-mockup.html` (fully interactive, real
  tokens; the design decisions inside it — a 3:00 am default, a shared setting rather than a
  per-device one, the header naming the shift day with a night marker, £0.00 only reading as an
  error mid-shift, and forward-only with no backfill — were each confirmed with the user).
- **Files at the centre of this change:** `app/src/lib/date.ts`, a new `settings/day` data module
  with its context and provider, `app/src/app/AuthedApp.tsx`, a new current-instant hook,
  `app/src/features/trips/TodayScreen.tsx` and `TripsSheet.tsx`,
  `app/src/features/settings/SettingsSheet.tsx`, `app/src/features/stats/StatsScreen.tsx` and
  `calendarSelection.ts`, `app/src/styles/index.css`, `firestore.rules`, the test files.
- **Key facts:** the boundary is minutes past midnight, 0 to 360 in 30-minute steps, default 180;
  0 means off and must be a perfect regression control; the rule is calendar arithmetic, never a
  millisecond offset, because of British Summer Time; `transaction.date` already means "the day it
  counts for" so nothing about the stored shape changes; the boundary lives in Firestore
  (`settings/day`), never in `localStorage`; date conversions that operate on an already-chosen
  date must not be touched; rules need a manual deploy (Admin SDK security-rules API with the
  service account, per `QUICK_FARES_PLAN.md`).
- **Recorded gotcha:** Tailwind v4 utilities always beat `@layer components`, so a component class
  can be silently overridden by a utility on the same element.
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, Visual Source of Truth);
  `QUICK_FARES_PLAN.md` (shared-settings data layer, rules-deploy protocol, mockup-verify protocol);
  `TODAY_ONE_SCREEN_PLAN.md` (the console and header this changes); `CALENDAR_STATS_PLAN.md` (the
  calendar whose "today" this changes); `CASH_CARD_PLAN.md` (the most recent feature, same shape).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 6. App (hosting) deploy is not part of this
  plan; only the rules change ships (Phase 5).
- **Later follow-ups (not in this plan):** re-bucketing selected historical nights (a manual date
  edit each, if any turn out to matter); showing the boundary anywhere outside Settings.
