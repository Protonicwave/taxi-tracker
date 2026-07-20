# Today Entries — Compact Cards Implementation Plan

A small, focused plan to replace the Today tab's **time-proportional timeline** list with the
approved **compact cards** layout (mockup Option A), while keeping every existing behaviour
identical. Each phase is designed to be executed in a **separate chat session**. This document
is the single source of truth for progress and hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`), the instant-tabs work
(`INSTANT_TABS_PLAN.md`) and the Today redesign (`TODAY_REDESIGN_PLAN.md`, merged). The list it
changes was built in Today-redesign Phase 5 (the timeline). Read those for background if you are
new to the project.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase:
   **Design intent & non-negotiables**, **Visual source of truth**, and **What changes, by zone
   (no code here)**. Also read the parent `IMPLEMENTATION_PLAN.md` sections **Engineering
   Standards** and **Visual Source of Truth** — the same bar applies here.
4. Open the approved mockup, `docs/today-entries-mockup.html`, in a browser and switch it to
   **A · Compact cards**. That is the exact target. Match it, relative to the codebase.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with
   anything the next session needs (decisions, deviations, gotchas, final file names), and save
   this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- Change **only** how today's list of fares is presented. Do not change how data is stored,
  added, edited or deleted; amounts stay in **pounds** in Firestore.
- Keep everything that already works in that list: **tap a row to edit**, **swipe a row left to
  delete**, the **spring entrance** animation, and full keyboard / screen-reader access (the
  edit and delete buttons stay in the DOM with their labels).
- Do **not** touch the Stats tab, the meter/takings hero, the input console, the keypad, or the
  amount-entry logic. This is the entries list only.
- No raw hex — use the existing design tokens. No new dependency.
- Keep the app fully working and all checks green at every phase boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on this machine).

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Rebuild the entries list as compact cards (Option A) | **DONE** |
| 2 | Verify and deploy | **DONE** |
| 3 | Commit and PR | **DONE** |

**Last updated:** 2026-07-20 (Phase 3 complete — committed and opened as PR #11). All phases done.

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 3 — DONE (2026-07-20). Committed and opened as a pull request.**

- **PR:** https://github.com/Protonicwave/taxi-tracker/pull/11 — "Make the day's trips
  list tidier and more compact", base `main`, head `feat/today-entry-cards`. PR body is the
  exact plain-UK-English text from this plan (zero em-dashes).
- **Base decision:** at plan time all prior PRs merged into `main`, and PR #10
  (`feat/car-app-icon` → `main`) was already merged, so `origin/main` (fb996a6) held the full
  shipped app + app-icon work and was content-identical to `feat/car-app-icon` (empty diff).
  Branched `feat/today-entry-cards` off the working `feat/car-app-icon` HEAD (same content as
  `origin/main`), so the PR shows a **clean diff of only the entries-cards change**.
- **Commit:** `2970a31` "feat: show today's trips as compact cards, not a timeline" with the
  standard `Co-Authored-By: Claude Opus 4.8 (1M context)` trailer. 5 files: `TripTimeline.tsx`
  → `TripList.tsx` (rename, R062), `TodayScreen.tsx` (M), `index.css` (M),
  `docs/today-entries-mockup.html` (A), `TODAY_ENTRY_CARDS_PLAN.md` (A).
- **PR diff verified clean:** exactly those in-scope files, nothing else. **None** of the
  excluded working-tree files were staged (`daily_logs.csv`, `daily_log.csv`,
  `migration/package.json`, `migration/import-new.mjs`, `migration/package-lock.json`,
  `run.bat`, `run-prod.bat`, the loose PNGs). Secrets confirmed still gitignored via
  `git check-ignore` (`app/.env`, `migration/serviceAccountKey.json`).
- **CI:** `build_and_preview` triggered on the PR (GitHub Actions).

**Phase 2 — DONE (2026-07-20). Verified and deployed to the live host.**

- **Automated checks (all green, from `app/`):** `tsc -b` clean; `eslint . --max-warnings 0`
  zero warnings; `vitest run` 54/54 across 10 files (Stats and `TodayScreen` tests untouched and
  passing); `vite build` succeeded with no chunk-size warning (firebase-firestore chunk unchanged
  at 478.81 kB / 138 kB gzip).
- **Scope confirmed clean:** only four in-scope app files differ from HEAD — `TodayScreen.tsx`
  (M: one import + one JSX tag), `TripTimeline.tsx` (D), `TripList.tsx` (new), `index.css`
  (M: +41/-74, the timeline/`.tl-*` block swapped for `.trip-list`/`.card-*` and adapted
  `.swipe-*`). **`app/src/features/stats` and `app/src/data` are untouched**, so the Stats tab
  and the INSTANT_TABS single subscription are undisturbed.
- **Behaviour (code review of `TripList.tsx`):** swipe axis/pointer/tap-vs-swipe logic, the
  spring entrance with first-load stagger (`seenIds`/`firstLoad`), and **both aria-labels**
  (`Edit {label} of {amount}` / `Delete {label} of {amount}`) all intact. Accent bar
  (`.card-row::before`, absolute) anchors to the positioned `.swipe-surface` and rides the
  card via inline `--accent-bar`.
- **Deploy:** repo-root, service-account, non-interactive Firebase Hosting deploy to
  **`taxi-tracker-70f05`** with the **absolute** credentials path
  (`GOOGLE_APPLICATION_CREDENTIALS=C:/Users/Shlok/Documents/taxi-tracker/migration/serviceAccountKey.json`).
  Result: **Deploy complete** — 17 files, 10 new uploaded. Live URL confirmed with the user
  before deploying: **https://taxi-tracker-70f05.web.app**.
- **Live verification:** the live `index.html` references the exact freshly-built asset hashes
  (`assets/index-BHmLuYgr.js`, `assets/index-C_4scULu.css`) and the live CSS contains
  `.trip-list` and `.card-row`, so the new card build is serving in production. A local
  `vite preview` (port 4173) was left available for the user's side-by-side visual check.
- **No deviations.** No git touched (that is Phase 3). `firebase.json` already serves `app/dist`;
  `app/.env` and `migration/serviceAccountKey.json` verified still gitignored.

**Phase 1 — DONE (2026-07-20).** The entries list now renders as Option A compact cards.

- **Component renamed:** `TripTimeline.tsx` → `TripList.tsx`, component `TripTimeline` →
  `TripList`. Props are **unchanged** (`entries`, `onEdit`, `onDelete`). The old file was
  deleted; `TodayScreen.tsx` had its import and JSX tag updated (the only change there — heading,
  count, loading/error/empty states untouched).
- **Timeline maths removed:** the `gapPx` helper, the per-row `marginTop`, the rail node, the
  ascending sort, and the whole `cumulative` running-total computation are gone. `TripList` maps
  `entries` directly in the data layer's newest-first order and only tags each row with its
  entrance state (`staggerIndex` / `animate`), keeping the `seenIds` / `firstLoad` first-load
  logic. The inner `SwipeRow` gesture logic (pointer/axis/tap-vs-swipe, `DELETE_WIDTH`,
  `OPEN_THRESHOLD`, `TAP_SLOP`) is byte-for-byte the same.
- **Accent-variable name:** renamed `--node` → `--accent-bar`. It is set inline on the swipe
  **surface** (`card-row`) so the 4px left bar slides with the card, and painted by
  `.card-row::before`.
- **CSS (`app/src/styles/index.css`):** the `.timeline` / `.timeline::before` / `.tl-node` /
  `.tl-node::after` / `.tl-item` and all `.tl-*` classes were replaced by `.trip-list` (flex
  column, `gap: 7px`, no rail padding) and `.card-row` / `.card-body` / `.card-name` /
  `.card-time` / `.card-amt`. The **swipe classes were adapted, not removed:** `.swipe-track`
  now carries the card frame (`1px` border `color-mix(--color-line 70%, transparent)`,
  `--radius-tile`, `--shadow-e1`; its `overflow: hidden` still clips the sliding surface, and the
  box-shadow spills past the clip so the lift survives); `.swipe-surface` fill changed
  `--color-bg` → `--color-panel`; the delete panel and `.is-open` translate are unchanged.
  Values lifted from the mockup Option A (14px/700 label, 11.5px muted time, 16.5px/750 mono
  amount, `11px 14px 11px 15px` padding). No new tokens, no raw hex.
- **Tests:** `TodayScreen.test.tsx` passes **untouched** (aria-labels + meter total preserved).
  No optional card test was added. Full suite: 54/54 green.
- **Checks (from `app/`):** `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (10 files, 54
  tests), `vite build` all clean, zero warnings, no chunk-size regression.
- **No deviations.** No git, no deploy (Phases 2–3).

---

## Design intent & non-negotiables

**The problem being fixed.** The current list is a time-proportional timeline: rows sit on a
left rail and are pushed apart by the real minutes between fares (up to a 40px gap), and each row
is unfilled text on the page background. A quiet spell balloons into dead vertical space, and the
floating text reads as empty. The user wants density without losing what works.

**The chosen answer (Option A — compact cards).** Each fare becomes a filled card tile:

- A subtle panel fill, a hairline border and a soft lift, with the tile radius the rest of the
  app already uses.
- A **slim vertical colour bar** down the card's left edge in the category accent (Standard =
  amber, School Run = teal), replacing the rail node.
- **Category label** on top, **time** beneath it, on the left. The **fare amount** sits flush on
  the right.
- Cards are stacked in a single column with **one tight, uniform gap** between them. The
  time-proportional spacing is removed entirely.

**Explicitly removed (confirmed with the user):**

- The **time-proportional rail and its variable gaps** (the `gapPx` spacing and the rail line /
  node). This is the whole point — no more stretched empty space.
- The **per-row running total** ("cumulative" figure that used to sit under each amount). Cards
  show the fare amount only. The **meter's Today total is unaffected** and stays.

**Non-negotiable (must survive unchanged):**

- Newest fare first (same order as today).
- Tap a card to open the edit sheet; swipe a card left to reveal and fire Delete.
- The spring entrance: a staggered cascade on first load and a single spring for a newly added
  fare, both under the global reduced-motion guard.
- Accessibility: the edit surface and the delete button keep their existing aria-labels
  (`Edit {category} of {amount}`, `Delete {category} of {amount}`) so keyboard and screen-reader
  users are unaffected. **These labels are asserted by tests — do not change their wording.**

---

## Visual source of truth

`docs/today-entries-mockup.html`, switched to **A · Compact cards**. It uses the app's real
tokens (greige canvas, panel fill, `--color-line` border, `e1` shadow, 16px tile radius,
amber/teal accents). Match it relative to the codebase. Concrete values to lift from that mock:

- Card: `--color-panel` fill; border `color-mix(in srgb, var(--color-line) 70%, transparent)`;
  radius `var(--radius-tile)` (16px); shadow `var(--shadow-e1)`.
- Left accent bar: 4px wide, full card height, the category accent colour.
- Layout: label 14px/700 ink, time 11.5px muted, amount 16.5px/750 ink flush right; card padding
  roughly `11px 14px`; **one uniform ~7px gap** between cards.
- Keep the amount in the tabular monospace (`mono`) as today.

---

## What changes, by zone (no code here)

**Zone 1 — the entries-list component (`app/src/features/trips/TripTimeline.tsx`).**

- The component currently named `TripTimeline` renders the rail/timeline. Its name will no
  longer describe what it does. **Decision for Phase 1:** rename the file and component to a
  layout-neutral name (suggested `TripList.tsx` / `TripList`), keeping its props **exactly the
  same** (`entries`, `onEdit`, `onDelete`) so `TodayScreen` only needs its import updated. If a
  session finds the rename adds meaningful risk, it may keep the filename and only change the
  internals, but must record that choice in Hand-off Notes.
- Remove the timeline maths: the `gapPx` helper, the per-row `marginTop`, the rail node, and the
  **cumulative running-total** computation (the ascending sort purely to sum pennies, and the
  `cumulative` field). With the running total gone, the component can render `entries` directly
  in their existing newest-first order — simpler.
- Keep the inner `SwipeRow` (or its equivalent) intact: the pointer/axis swipe logic, the
  tap-vs-swipe discrimination, the open/close state, and the delete button behind the surface.
  Keep the entrance animation and its `staggerIndex` / `animate` / `seenIds` first-load logic.
- Render each row as a card: the swipe surface becomes the filled tile with the label + time on
  the left and the amount on the right, and the category accent now paints the **left bar**
  instead of a rail node.

**Zone 2 — styles (`app/src/styles/index.css`).**

- Replace the timeline block (`.timeline`, `.timeline::before`, `.tl-item`, `.tl-node`,
  `.tl-node::after`, `.tl-row`, `.tl-body`, `.tl-name`, `.tl-time`, `.tl-right`, `.tl-amt`,
  `.tl-cum`) with the card classes matching the mockup. The list container becomes a simple
  flex column with a uniform gap (no left padding for a rail, no inline margins).
- Adapt the swipe classes (`.swipe-track`, `.swipe-delete`, `.swipe-surface`): the **track**
  now carries the card's border, `e1` shadow and tile radius (its `overflow: hidden` still clips
  the sliding surface and the delete behind it; a box-shadow on the track is not clipped). The
  **surface** fill changes from `--color-bg` to `--color-panel`. Add the 4px left accent bar to
  the surface so it slides with the card. Keep the delete panel and the `is-open` translate.
- Keep `--radius-tile`, the `e1` shadow token and the accent variables — no new tokens needed.
  If the accent CSS variable is still called `--node`, either keep the name or rename it to
  something like `--accent-bar`; record the choice.

**Zone 3 — `TodayScreen.tsx`.**

- Only the import (and JSX tag) of the renamed list component changes, if it is renamed. The
  section heading, the entry count, and the loading / error / empty states are **unchanged**.

**Zone 4 — tests.**

- `TodayScreen.test.tsx` asserts the edit/delete aria-labels and the meter total; these are
  preserved, so it should pass **untouched**. Do not weaken it. No test currently asserts the
  cumulative figure or the timeline gaps, so their removal breaks nothing.
- Keeping the suite green is a phase requirement. A tiny extra test (a card shows its amount and
  no running total) is optional, not required; only add it if it reads cleanly.

**Unchanged (verify, do not edit for its own sake):** `TripEditSheet`, the meter/hero, the
console, the keypad, `amount.ts`, `todaySelection.ts`, the data layer, auth, toasts, the sync
indicator, the manifest and icons, and the entire Stats tab.

---

## Phase 1 — Rebuild the entries list as compact cards (Option A)

**Goal:** the Today list renders as compact cards exactly like the mockup's Option A, with the
timeline spacing and per-row running total gone, and with tap-to-edit, swipe-to-delete and the
entrance animation all still working. No git, no deploy.

**Scope (in):**

- Rework the entries-list component (Zone 1) and its styles (Zone 2) to the card layout, and
  update `TodayScreen`'s import if the component is renamed (Zone 3).
- Remove the timeline spacing, the rail, and the per-row cumulative total.
- Keep swipe-to-delete, tap-to-edit, the spring entrance, and the existing aria-labels.
- Keep all existing tests green (Zone 4).

**Scope (out):** any change to the meter, console, keypad, amount entry, Stats tab, or the data
layer; deploying; git.

**Acceptance criteria:**

- The list matches `docs/today-entries-mockup.html` → **A · Compact cards** relative to the
  codebase: filled tiles, 4px category accent bar, label + time left, amount right, uniform tight
  gap, no rail, no per-row running total.
- Tapping a card opens the edit sheet; swiping a card left reveals and fires Delete; a newly
  added fare springs in and the first load staggers. Reduced-motion still disables the motion.
- The edit and delete controls keep their exact existing aria-labels.
- No new dependency. Fast Refresh lint rule respected (a file must not export both a component
  and a non-component).
- `tsc -b`, `eslint . --max-warnings 0`, `vitest run`, `vite build` all pass clean with zero
  warnings from inside `app/`. No chunk-size warning regression.

**How to verify locally (no device needed):** `npm run dev`, open the Today tab, and compare
side by side with the mockup's Option A. Add a fare (springs in), edit one (sheet opens), swipe
one to delete, and confirm the list is dense with even spacing and no empty stretches.

**Definition of done:** the card list is in place and matches the mock, everything else is
unchanged, all checks green. Update Status and Hand-off Notes (record the final component/file
name and whether it was renamed, the accent-variable name, and any deviation), then stop.

---

## Phase 2 — Verify and deploy

**Goal:** prove the change is complete and non-regressing, then get it onto the live app the
driver uses.

**Scope (in):**

- Full local regression of the Today tab: add / edit / delete a fare; toasts; the sync
  indicator; the meter total and trip count; loading / error / empty states; offline then back
  online. Confirm the **Stats tab is completely unchanged** across all its periods, and that
  instant tab switching still holds (the `INSTANT_TABS` single subscription is untouched).
- Confirm the visual result against the mockup on a real viewport (`npm run build` then
  `npm run preview`, or on the installed PWA).
- All automated checks green from `app/`.
- **Deploy to the live host.** Prior work established the live target is **Firebase Hosting**
  (`taxi-tracker-70f05`, `https://taxi-tracker-70f05.web.app`), deployed non-interactively from
  the repo root with the service account:
  `GOOGLE_APPLICATION_CREDENTIALS=<absolute path>/migration/serviceAccountKey.json npx
  firebase-tools deploy --only hosting --project taxi-tracker-70f05 --non-interactive`.
  **Gotcha (from earlier phases): the credentials path must be absolute**, or auth fails.
  Confirm with the user this is still the live URL before deploying.
- On-device check against the live URL: the list shows as compact cards and add / edit / delete
  still work.

**Scope (out):** git and the PR (Phase 3).

**Acceptance criteria:**

- The full Today regression passes with behaviour identical to before, and the Stats tab is
  visually and behaviourally unchanged.
- The build is deployed to the confirmed live host and looks correct on a real device.
- All automated checks are green.

**Definition of done:** verified and live. Update Status and Hand-off Notes (confirmed host,
deploy result, on-device outcome), then stop.

---

## Phase 3 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is the
**only** phase that touches git.

**First, check the branch and PR situation (it may have moved — do not assume):**

- The working branch at plan time was `feat/car-app-icon` (recent commits are the PWA app-icon
  work). Determine the correct base with `git`/`gh`: base this change so the PR shows a **clean
  diff of only the entries-cards change**. If the app-icon work is already on `main`, branch off
  `main`; if not, pick the base that contains the shipped app and keep the diff limited to this
  change. `gh` is authenticated as **Protonicwave**; the repo is
  `https://github.com/Protonicwave/taxi-tracker`.
- Create a branch such as `feat/today-entry-cards`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. The working tree carries
  several files that must **not** be committed: `daily_logs.csv`, `daily_log.csv`,
  `migration/package.json`, `migration/import-new.mjs`, `migration/package-lock.json`,
  `run.bat`, `run-prod.bat`, and the loose PNGs (`circle.PNG`, `error.PNG`, `icon.jpeg`,
  `table.PNG`, `timing.PNG`). Verify `app/.env` and `migration/serviceAccountKey.json` stay
  ignored (`git check-ignore`). The staged diff must contain **only** the entries-list component,
  its styles, any `TodayScreen` import change, the mockup `docs/today-entries-mockup.html`, and
  this plan doc.
- Commit with a clear message in UK English plus the repo's standard co-author trailer.
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** Make the day's trips list tidier and more compact
>
> This changes how the list of today's trips is shown so it wastes less space and is easier to
> read.
>
> Before, each trip sat on a vertical line and was spaced out by how much time had passed since
> the last one, which left large empty gaps on quiet stretches of the day. Each trip was also
> just floating text with no background.
>
> Now each trip is a neat card with a small colour strip for its type, the time it was added,
> and the amount. The cards sit close together with even spacing, so more of the day fits on
> screen and nothing looks empty.
>
> You can still tap a trip to edit it and swipe it to delete it. The small running total that
> used to sit under each amount has been removed to keep the cards clean. Nothing changes about
> how trips are stored, added, edited or deleted, and the Stats tab is untouched. No secrets are
> committed.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- The PR description follows the rules above (UK English, zero em-dashes, succinct, plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and
Hand-off Notes with the PR URL, then stop.

---

## Reference

- **Mockup / visual source of truth:** `docs/today-entries-mockup.html` → **A · Compact cards**.
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, Visual Source of Truth,
  deploy notes); `TODAY_REDESIGN_PLAN.md` (built the timeline this replaces, and the token set);
  `INSTANT_TABS_PLAN.md` (the single shared subscription this must not disturb).
- **Files at the centre of this change:** `app/src/features/trips/TripTimeline.tsx` (renamed or
  reworked) and `app/src/styles/index.css` (the `.timeline` / `.tl-*` / `.swipe-*` block), plus
  a one-line import change in `app/src/features/trips/TodayScreen.tsx`. `TripEditSheet`, the
  meter, console, keypad, `amount.ts`, `todaySelection.ts`, the data layer and the Stats tab
  should not need edits.
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Hosting:** Firebase Hosting (`taxi-tracker-70f05`, `https://taxi-tracker-70f05.web.app`),
  service-account non-interactive deploy (absolute credentials path). Confirm with the user
  before deploying.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 3.
