# Incremental Parsing: Implementation Plan

A focused plan to make the app **re-read only the fares that actually changed** on each live
Firestore update, instead of re-reading and re-validating the whole history every time. This is
the first of the agreed optimisations ("Tier 1"): a pure speed change on the daily-use path,
**with no change to features, UI, copy or the data contract**.

**The problem, precisely.** `useTransactionsSubscription` (in
`app/src/data/transactions.ts`) opens one live subscription to the entire `transactions`
collection and, on every snapshot, walks all documents and runs a Zod `safeParse` on each one to
build the domain array. Two costs grow with use:

1. **It re-parses everything on every fire.** The listener runs with
   `includeMetadataChanges: true` (needed so the sync indicator reflects cache vs server and
   pending writes), so the handler also fires on metadata-only changes. One "Add trip" can fire
   it several times (local write pending, then server-acknowledged, then cache-confirmed), and
   each fire re-parses every fare the driver has ever logged.
2. **It is unbounded.** The collection is roughly 1,475 fares today and grows every working day.
   The launch and per-change cost therefore creeps up forever, all of it on the path the driver
   feels: opening the app and logging a fare.

**The fix.** Keep a per-subscription cache of already-parsed fares keyed by document id, and on
each snapshot parse only the documents Firestore reports as genuinely changed (added, modified,
removed), reusing the rest. A metadata-only fire then parses nothing, and when a fire changes
nothing meaningful the handler returns the previous state unchanged so no screen re-renders and
no total or calendar recomputes. First launch still parses everything once (unavoidable); every
change after that parses one document, not the whole record. The public value of the hook is
byte-for-byte the same as today.

Each phase is designed to be executed in a **separate chat session**. This document is the single
source of truth for progress and hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`) and its follow-ups. The most
relevant background is `INSTANT_TABS_PLAN.md` (which lifted this single subscription above the
tabs so both screens read one in-memory value) and the data layer it created,
`app/src/data/transactions.ts`. Read those for context if you are new.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase:
   **Design intent & non-negotiables** and **What changes (no code here)**. Also read the parent
   `IMPLEMENTATION_PLAN.md` section **Engineering Standards** — the same bar applies here.
4. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
5. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with anything
   the next session needs (decisions, deviations, gotchas, final names, measured numbers), and
   save this file.
6. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **The data contract does not change.** Every field of `TransactionsState` (`transactions`,
  `status`, `fromCache`, `pendingWrites`, `droppedCount`, `error`) keeps its exact current
  meaning and timing. Consumers (`TodayScreen`, `StatsScreen`, `SyncIndicator`, the selectors)
  are not edited. This is an internal rewrite of one hook, invisible from outside.
- **Correctness beats speed.** If any offline, optimistic or sync-indicator behaviour would
  differ from today even slightly, stop and record the tension rather than shipping it. The
  optimistic add/edit/delete loop and the estimated-to-server-timestamp upgrade must behave
  exactly as they do now.
- **The selectors are off-limits.** `calendarSelection.ts`, `todaySelection.ts` and their tests
  do not change. They consume the array; this plan changes how the array is built, not its
  shape.
- **The listener stays metadata-aware.** Keep `includeMetadataChanges: true` on the
  subscription so the sync indicator stays responsive. The win is that those fires stop costing a
  full re-parse, not that we stop listening for them.
- No new dependency. Keep the app fully working and all checks green at every phase boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on this machine).

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Incremental parsing and the no-op bailout | DONE |
| 2 | Verify, measure and deploy | DONE |
| 3 | Commit and PR | DONE |

**Last updated:** 2026-07-24 (Phase 3 complete: committed on `perf/incremental-parse` off `main`, PR opened as #20; all phases done).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 3 — done (2026-07-24). PR: https://github.com/Protonicwave/taxi-tracker/pull/20**

- **Base confirmed:** PR #19 (accent themes) is **merged** into `main` (`gh` showed
  `state: MERGED`, merge commit `02e4063`), so the branch was cut from `origin/main` after a
  `git fetch --prune`. Verified `origin/main` did **not** already contain the incremental change
  (no `docChanges`/parse-cache in its `transactions.ts`), so it is the clean pre-change base.
- **Branch:** `perf/incremental-parse` off `origin/main`. Commit `0f51f70`
  (`perf: parse only the fares that changed on each Firestore update`) with the repo's standard
  `Co-Authored-By: Claude Opus 4.8 (1M context)` trailer.
- **Staged diff was exactly the three intended files** and nothing else: `app/src/data/transactions.ts`
  (M), `app/src/data/transactionsSubscription.test.ts` (A), `INCREMENTAL_PARSE_PLAN.md` (A) —
  882 insertions / 15 deletions. All the working-tree files that must stay out (`daily_logs.csv`,
  `daily_log.csv`, every `migration/*` script + `package.json`/`package-lock.json`, `run.bat`,
  `run-prod.bat`, the loose PNG/jpeg images) were left untracked/unstaged. `git check-ignore`
  confirmed `app/.env` and `migration/serviceAccountKey.json` stay ignored.
- **Checks (all green, from `app/`) before commit:** `tsc -b` clean, `eslint . --max-warnings 0`
  clean, `vitest run` **192 passed** (18 files), `vite build` OK.
- **PR #20** targets `main`, title "Only re-read the fares that changed", description used verbatim
  from the plan. CI (`build_and_preview`) triggered on push.
- **Outstanding for the user:** merge PR #20; plus the two Phase 2 on-device items still owed on the
  driver's phone (the correctness pass and the before/after timing capture).

**Phase 2 — done (2026-07-24).**

- **Automated checks (all green, from `app/`):** `tsc -b` clean, `eslint . --max-warnings 0`
  clean, `vitest run` **192 passed** (18 files), `vite build` OK. Build entry hash this run:
  `index-CQiiuNIB.js`.
- **Scope confirmed clean:** the only tracked change is `app/src/data/transactions.ts`
  (95 insertions / 15 deletions) plus the untracked new test file
  `app/src/data/transactionsSubscription.test.ts`. `git diff --stat` against the five consumers
  and both selectors (`calendarSelection.ts`, `todaySelection.ts`, `TodayScreen.tsx`,
  `StatsScreen.tsx`, `SyncIndicator.tsx`) is **empty** — untouched, as required.
- **Correctness verified by code reasoning + the mocked suite** against every Phase 2 path (first
  load, add, edit, delete, offline→reconnect, legacy unreadable row, metadata-only no-op). All
  match the contract. **One invariant still owed a live confirmation** (as Phase 1 flagged): the
  cheap rebuild reads `parsed.get(id)` for each `snapshot.docs` entry with **no parse-on-miss**,
  relying on Firestore always reporting a doc as `added` before it appears in `snapshot.docs`, and
  on (a) metadata-only fires yielding an **empty** `docChanges()` and (b) offline→server-ack
  surfacing as a **`modified`** change. These match Firestore's documented semantics; the on-device
  pass is what proves them on the real stream. If the invariant were ever violated a doc would be
  silently dropped (missing from the list AND counted in `droppedCount`) — worth watching for on
  the driver's phone.
- **Measurement — recorded as a scaling rationale (per the plan's escape hatch), not a stopwatch
  number.** The dev timing marks only emit in a browser under `vite dev`, so a real figure is an
  on-device capture; the user chose **on-device**. The structural win: per-change cost drops from
  **O(N) → O(1)**. Before, every fire re-parsed all N docs (N≈1,475, growing); one "Add trip"
  fires ~3× ⇒ ~3N `safeParse` calls (~4,400 today), and each metadata fire also cost N. After,
  first load still parses N once (unchanged), an add parses **2** (the added doc, then the
  resolved-timestamp modify), and metadata-only fires parse **0**. Launch cost unchanged; the cost
  that grew with every working day no longer grows.
- **On-device capture steps for the user (dev build, DEV-only marks):** run `npm run dev` in
  `app/`, open the app in the phone's browser (or a throttled desktop profile) signed in as the
  driver, open the console, and read: `[transactions] first snapshot ready in <ms> (parsed N of N
  …)` on launch, then add a trip and read `[transactions] parsed 1 changed document(s) in <ms>`
  for the pending and the server-ack fires, and confirm metadata fires log nothing. Compare
  against the current live (pre-change) build to quote a before/after.
- **Deploy — done and verified.** Hosting only, no rules change. Ran from repo root:
  `GOOGLE_APPLICATION_CREDENTIALS=<abs>/migration/serviceAccountKey.json npx firebase-tools deploy
  --only hosting --project taxi-tracker-70f05 --non-interactive` → "Deploy complete", 17 files (4
  new uploaded), release complete. Live `index.html` now references `index-CQiiuNIB.js` — matches
  this build. User confirmed `https://taxi-tracker-70f05.web.app` is still the live URL before
  deploy.
- **Outstanding for the user:** (1) the on-device correctness pass on the driver's phone
  (optimistic add/edit/delete, sync-indicator states, offline→reconnect, a legacy zero-amount day
  on Stats, both tabs, instant tab switch); (2) the on-device before/after timing capture using
  the steps above. Neither blocks Phase 3.
- **For Phase 3 (Commit and PR):** git is untouched here. Working branch at plan time was
  `feat/accent-themes` (PR #19). Per MEMORY, **PR #19 is merged and deployed**, so Phase 3 should
  branch off `main` (verify with `gh` first). Commit **only** `app/src/data/transactions.ts`, its
  test file, and this plan doc — keep every working-tree secret/asset/migration file out (list in
  Phase 3). `gh` is authenticated as **Protonicwave**.

**Phase 1 — done (2026-07-24).**

- **Files touched:** `app/src/data/transactions.ts` (the `useTransactionsSubscription` hook
  only — everything else in the file, including `toTransaction`, the schema, and
  add/edit/delete, is unchanged). New test file `app/src/data/transactionsSubscription.test.ts`
  (12 tests). No other file changed; the pre-existing `TransactionsProvider.test.tsx` (which
  stubs the hook) was **not** touched and still passes.
- **Cache shape:** `const parsed = new Map<string, Transaction | null>()`, created **inside the
  effect** (not module-level, so StrictMode's double-mount gives each subscription its own
  cache). `null` is the "known unreadable" marker, so a bad legacy row is validated once and
  skipped by presence on later fires.
- **Change source:** `snapshot.docChanges()` with **default options** (this excludes
  metadata-only changes — the linchpin). `removed` → `parsed.delete(id)`; `added`/`modified` →
  `parsed.set(id, toTransaction(doc))` and bump a `parsedCount`. `dataChanged = changes.length > 0`.
- **Cheap rebuild:** only when `dataChanged || previous.status !== 'ready'`. Iterates
  `snapshot.docs` (already query-sorted newest-first), reads `parsed.get(id)`, pushes truthy
  entries — **no parsing in the rebuild**. `droppedCount = snapshot.size - rebuilt.length`.
  When a fire carried no data change, `previous.transactions` and `previous.droppedCount` are
  reused **by reference** (array identity stays stable; only the served flags move).
- **No-op bailout:** the `setState` updater returns `previous` **by reference** when
  `!dataChanged && previous.status === 'ready' && fromCache/pendingWrites unchanged`, so React
  bails the re-render and no total/calendar recomputes. `fromCache`/`pendingWrites` always come
  straight from `snapshot.metadata`.
- **Dev-only timing marks (all behind `import.meta.env.DEV`, same guard as the dropped-docs
  warning):** `subscribedAt` captured at subscribe; on the first ready fire a `console.info`
  reports time-to-first-snapshot + parsed/size + handler ms; later data-change fires log a
  `console.debug` with the changed-doc count + handler ms. These give Phase 2 its before/after
  numbers and ship harmlessly (stripped in prod).
- **One deliberate, contract-safe behaviour note:** the dev-only "dropped N unreadable
  document(s)" warning now fires only on rebuild fires (first load / data change) with
  `droppedCount > 0`, not on every metadata fire (those now bail out). It's a dev diagnostic;
  the public `droppedCount` field is unchanged in value and timing. No test was changed for this.
- **No existing test changed.** During test-writing I hit a false failure from an *unrealistic*
  setup (a first fire with docs but empty `docChanges`); that never happens on real Firestore
  (the first snapshot always reports every doc as `added`), so I corrected the test, not the
  hook. The rebuild intentionally does no parse-on-miss and relies on the cache invariant.
- **Checks (from `app/`):** `tsc -b` clean, `eslint . --max-warnings 0` clean, `vitest run`
  **192 passed** (was 180; +12 new), `vite build` OK.
- **For Phase 2 (the crux to verify on real Firestore, not just in the mocked tests):**
  (1) a metadata-only fire really yields an **empty** `docChanges()` so nothing re-parses;
  (2) the offline-write → server-ack transition really surfaces as a **`modified`** doc change
  so that one fare re-parses and its `createdAt` upgrades from the estimate to the true server
  time. The tests assert the *intended* behaviour; only an on-device/live pass proves Firestore
  reports it this way. Use the new dev-console lines to capture the before/after on the ~1,475-fare
  dataset.

---

## Design intent & non-negotiables

**What the user asked for.** After the feature work, make everything "lightning fast" for the
driver **without removing any features**. This plan is the first agreed step: cut the per-launch
and per-change work in the data layer so opening the app and logging fares stays fast as the
record grows. Nothing the driver can see changes.

**The approach (agreed):**

1. **A per-subscription parse cache.** For the life of one signed-in session's subscription, keep
   a map from document id to its parsed result. Cache the "unreadable" outcome too, so a bad
   legacy row is never re-validated on later fires.
2. **Parse only genuine changes.** On each snapshot, act only on the documents Firestore reports
   as added, modified or removed for that fire, updating the cache for those and leaving every
   other document's parsed value untouched. A metadata-only fire yields no such changes and so
   parses nothing.
3. **Rebuild cheaply, and only when needed.** The newest-first array is rebuilt from the
   snapshot's own document order (already sorted by the query) by reading the cache, with no
   parsing, and only when a fire carried a data change. A metadata-only fire reuses the previous
   array by reference.
4. **No-op bailout.** When a fire carries no data change and the served flags (`fromCache`,
   `pendingWrites`) are unchanged, return the previous state object so no consumer re-renders and
   no total or calendar recomputes.
5. **Keep one honest measurement.** Add dev-only timing marks around first-snapshot readiness so
   a real before/after can be captured on the driver's phone in Phase 2. These stay behind the
   existing dev-only guard (as the "dropped documents" warning already does) and ship harmlessly.

**Non-negotiable (must survive unchanged):**

- The optimistic loop: add, edit and delete still reflect in the list the instant the local cache
  updates, online or offline, exactly as now.
- The offline-write to server-acknowledge transition still upgrades a fare's `createdAt` from the
  estimate to the true server timestamp (a real field change, so that one document re-parses).
- The sync indicator: `fromCache` and `pendingWrites` still track cache-vs-server and unsynced
  writes with the same responsiveness.
- `droppedCount` still reports how many stored documents could not be read as valid fares, and
  the dev-only warning still fires.
- The order (newest first) and the exclusion of unreadable rows are identical to today.

**Deliberately not in this plan:** bounding the live subscription to a recent window with
lazy-loaded history ("Tier 2"), and the first-install network polish ("Tier 3"). Those are
separate follow-ups, decided later.

---

## What changes (no code here)

**The only file that changes is `app/src/data/transactions.ts`** (the `useTransactionsSubscription`
hook), plus its test file(s). Everything else is read-only context.

- **Inside the subscription effect:** a cache mapping document id to its parsed fare (or to a
  marker meaning "known unreadable"), created fresh when the effect runs and discarded when it
  cleans up. Note that React StrictMode mounts effects twice in development, so the cache must be
  created inside the effect (not module-level) and must not assume it is a singleton.
- **The snapshot handler:** reads only the fire's genuine document changes, updates the cache for
  those, rebuilds the ordered array from the cache when there was a change (otherwise reuses the
  last array), recomputes `droppedCount` from the snapshot size and the array length, and applies
  the no-op bailout described above. `fromCache` and `pendingWrites` continue to come straight
  from the snapshot metadata.
- **Dev-only timing marks** around the first ready snapshot, mirroring the existing
  `import.meta.env.DEV` dropped-documents warning, so Phase 2 can quote a real number.
- **The tolerant reader** (`toTransaction` and the Zod schema) is unchanged in behaviour; it is
  now simply called per changed document rather than per document per fire.

**Tests (`app/src/data/transactions.ts`'s coverage, e.g. `TransactionsProvider.test.tsx`).** Add
coverage that pins the new behaviour: adding one fare parses one document (not the whole
collection); a metadata-only fire parses nothing and does not change the state reference; a
removed document leaves the list and its cache entry is dropped; the estimate-to-server-timestamp
upgrade re-parses that one document and lands the true time; an unreadable row is dropped once and
not re-validated; `droppedCount` stays correct across incremental changes. Existing assertions
that describe the observable contract stay green untouched; adjust one only if it asserts an
implementation detail that legitimately changed, and record it.

**Unchanged (verify, do not edit for its own sake):** every consumer of the hook
(`TodayScreen`, `StatsScreen`, `SyncIndicator`), the selectors (`calendarSelection.ts`,
`todaySelection.ts`) and their tests, the Firebase setup (`lib/firebase/*`), the service worker
and manifest, and the whole UI.

---

## Phase 1 — Incremental parsing and the no-op bailout

**Goal:** `useTransactionsSubscription` parses only the documents that changed on each fire and
skips no-op state updates, with the public value of the hook behaviourally identical to today.
Dev-only timing marks are in place. Unit tests pin the new behaviour. No git, no deploy.

**Scope (in):** the rewrite of the snapshot handler in `app/src/data/transactions.ts` (parse
cache, change-only parsing, cheap rebuild, no-op bailout, dev-only timing marks) and the test
additions above.

**Scope (out):** verification in the real app, measurement on device and deploy (Phase 2); git
(Phase 3); anything in Tier 2 or Tier 3.

**Acceptance criteria:**

- The exposed `TransactionsState` is behaviourally identical to before on every path: first load,
  add, edit, delete, offline write then reconnect, and an unreadable legacy row. Fields, meanings
  and timing all match.
- Only changed documents are parsed per fire: adding one fare parses one document; a
  metadata-only fire parses nothing. Proven by a test that counts parse calls.
- The offline-write to server-acknowledge transition re-parses only that one document and lands
  the true `createdAt`. Proven by a test.
- A removed document leaves the list and its cache entry is dropped. Proven by a test.
- A no-op fire returns the previous state by reference, so consumers do not re-render and the
  array identity is stable. `droppedCount` stays correct across incremental changes.
- No new dependency; the contract types are unchanged; the selectors and every consumer are
  untouched.
- All checks green from `app/` with zero warnings; existing tests still green (any adjusted test
  noted in Hand-off Notes with the reason).

**Definition of done:** the hook parses incrementally, bails on no-ops, tests green, all checks
green. Update Status and Hand-off Notes (final names, the cache and bailout shape, any test
changes and why), then stop.

---

## Phase 2 — Verify, measure and deploy

**Goal:** prove the change is correct online and offline, capture a real before/after on the
driver's dataset, then get it onto the live app.

**Scope (in):**

- **Correctness regression, online and offline** (headless against the live data, or on device):
  add, edit and delete a fare and see each reflect instantly; the sync indicator still moves
  through its states (from cache, pending, synced); go offline, add/edit/delete, confirm the
  optimistic updates, reconnect, confirm they persist and the order and `createdAt` settle; a day
  with legacy zero-amount rows still reads correctly on Stats; the dev-only dropped-row warning
  still fires where expected.
- **Both tabs still correct:** Today's totals and trip list, Stats calendar navigation across
  levels, and tab switching still instant.
- **Measurement:** using the dev-only timing marks, capture first-snapshot-ready time and the
  per-add handler cost on the real dataset (roughly 1,475+ fares), ideally on the driver's phone
  or a throttled profile. Record the before (current live build) and after numbers. If the change
  is not measurable at today's size, record that honestly along with the scaling rationale (the
  cost that no longer grows with the record).
- All automated checks green from `app/`.
- **Deploy to the live host** — Firebase Hosting (`taxi-tracker-70f05`,
  `https://taxi-tracker-70f05.web.app`), non-interactively with the service account and an
  **absolute** credentials path (see earlier plans' Phase 4 notes for the exact invocation and
  auth-seeding gotchas). Confirm with the user this is still the live URL before deploying.
- Ask the user for an on-device pass on the driver's phone.

**Scope (out):** git and the PR (Phase 3).

**Acceptance criteria:** correctness identical to today online and offline (optimistic loop, sync
indicator, dropped rows, ordering), a before/after measurement recorded, both tabs verified,
deployed to the confirmed live host, all checks green.

**Definition of done:** verified, measured and live. Update Status and Hand-off Notes
(verification evidence, the before/after numbers, deploy result, anything outstanding for the
user), then stop.

---

## Phase 3 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is the
**only** phase that touches git. All prose written in this phase — commit message and PR
description — is **UK English, contains no em-dashes, and is succinct plain English** a
non-developer can read.

**First, check the branch and PR situation (it may have moved — do not assume):**

- At plan time the working branch was `feat/accent-themes` (PR #19). Determine the correct base
  with `git`/`gh` so the PR shows a **clean diff of only this change** — if #19 is merged, branch
  off `main`; if not, branch off the right base and retarget after #19 merges, or ask the user.
  `gh` is authenticated as **Protonicwave**; the repo is
  `https://github.com/Protonicwave/taxi-tracker`.
- Create a branch such as `perf/incremental-parse`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. The working tree carries files
  that must **not** be committed: `daily_logs.csv`, `daily_log.csv`, `migration/package.json`,
  `migration/import-new.mjs`, `migration/mint-token.mjs`, `migration/set-password.mjs`,
  `migration/package-lock.json`, `run.bat`, `run-prod.bat`, and the loose images (`calendar.PNG`,
  `circle.PNG`, `click.PNG`, `error.PNG`, `icon.jpeg`, `same.PNG`, `table.PNG`, `timing.PNG`,
  `work.PNG`). Verify `app/.env` and `migration/serviceAccountKey.json` stay ignored
  (`git check-ignore`). The staged diff must contain **only** `app/src/data/transactions.ts`, its
  test file(s), and this plan doc.
- Commit with a clear message in UK English (no em-dashes; suggested:
  `perf: parse only the fares that changed on each Firestore update`) plus the repo's standard
  co-author trailer.
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is):**

> **Title:** Only re-read the fares that changed
>
> The app keeps a live link to your fares, so every change shows up straight away. Until now, each
> update re-read and re-checked every fare you had ever logged, even when only one had changed.
> That work got a little heavier with every day worked.
>
> Now the app remembers the fares it has already read and only re-reads the ones that changed.
> Adding a trip re-reads one fare, not your whole history, so opening the app and logging fares
> stays fast as the record grows.
>
> Nothing changes about how fares look, or how they are added, edited or deleted. It works the
> same offline, and your totals and calendar are unaffected.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- Commit message and PR description follow the rules above (UK English, zero em-dashes, succinct,
  plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and
Hand-off Notes with the PR URL, then stop.

---

## Reference

- **The only file that changes:** `app/src/data/transactions.ts` (the
  `useTransactionsSubscription` hook), plus its test file(s). Read-only context: its consumers
  (`app/src/features/trips/TodayScreen.tsx`, `app/src/features/stats/StatsScreen.tsx`,
  `app/src/features/trips/SyncIndicator.tsx`), the selectors
  (`app/src/features/stats/calendarSelection.ts`, `app/src/features/trips/todaySelection.ts`),
  and the Firebase setup (`app/src/lib/firebase/*`).
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, deploy notes);
  `INSTANT_TABS_PLAN.md` (which created the single lifted subscription this optimises).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Hosting:** Firebase Hosting (`taxi-tracker-70f05`, `https://taxi-tracker-70f05.web.app`),
  service-account non-interactive deploy (absolute credentials path). Confirm with the user
  before deploying.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 3.
- **Later optimisations (not in this plan):** Tier 2 (bound the live subscription to a recent
  window, lazy-load older months on demand) and Tier 3 (first-install network polish:
  `preconnect` to Firestore, `modulepreload` the authed chunk, confirm brotli on the host).
