# Instant Tabs — Implementation Plan

A phased plan for one focused improvement: make switching between the **Today** and
**Stats** tabs instant, so the data loads **once per session** and never reloads on a
tab switch. Each phase is designed to be executed in a **separate chat session**. This
document is the single source of truth for progress and hand-off between sessions.

This is a follow-up to the shipped app described in `IMPLEMENTATION_PLAN.md`. Read that
file's background first if you are new to the project.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is
   your phase.
3. Read that phase's full section, plus **Root cause**, **Chosen approach** and
   **Target module layout** (they apply to every phase). Also read the parent
   `IMPLEMENTATION_PLAN.md` sections **Engineering Standards** and **Visual Source of
   Truth** — the same bar applies here.
4. Do the work. Meet every item in the phase's **Acceptance Criteria**.
5. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with
   anything the next session needs (decisions made, deviations, gotchas), and save this
   file.
6. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:** do not change any behaviour except the reload-on-switch problem; keep
the visuals pixel-identical to the mockup; keep the code to the Engineering Standards
bar; never commit secrets; git and the PR happen only in the final phase.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Lift the subscription above the tabs | **DONE** |
| 2 | Verify and deploy | **DONE** |
| 3 | Commit and PR | **DONE** |

**Last updated:** 2026-07-18 (all phases complete; on-device sign-in confirmed by user, change committed and on a PR).

### Hand-off Notes
_(Each session appends its notes here on completion.)_

**Phase 3 — Commit and PR (done 2026-07-18):**

- **PR #1 was already MERGED** (a true merge commit, `4165557`, "Merge pull request #1
  from Protonicwave/feat/taxi-tracker-app") into `main`, so `main` now carries the whole
  app. `feat/taxi-tracker-app` (`a3615fe`) is fully contained in `main` (0 commits ahead).
- **Followed the plan's "if merged" path:** created branch `fix/instant-tabs` off
  `feat/taxi-tracker-app` and opened a fresh PR **targeting `main`**. Because `feat` is an
  ancestor of `main`, the PR diff is only this change, not the whole app again.
- **Committed only the instant-tabs files:** `app/src/app/AuthedApp.tsx`,
  `app/src/data/transactions.ts`, `app/src/data/TransactionsProvider.tsx`,
  `app/src/data/transactions-context.ts`, `app/src/data/TransactionsProvider.test.tsx`,
  plus this plan doc. The unrelated working-tree changes (`daily_logs.csv`,
  `migration/package.json`, `migration/import-new.mjs`, `migration/package-lock.json`,
  `run.bat`, `run-prod.bat`) were deliberately **left out** of this commit.
- **No secrets staged:** confirmed `app/.env` and `migration/serviceAccountKey.json` are
  git-ignored and untracked.
- **PR:** #2 — https://github.com/Protonicwave/taxi-tracker/pull/2 (base `main`, head
  `fix/instant-tabs`). Diff is exactly the six files above.

**Phase 2 — Verify and deploy (built + deployed 2026-07-18; on-device confirmed by user 2026-07-18):**

- **All automated checks green, run from inside `app/`:** `tsc -b` (clean), `eslint . --max-warnings 0` (clean, 0 warnings), `vitest run` (36 passed, 6 files, incl. `TransactionsProvider.test.tsx`), `npm run build` (clean). No chunk-size warning regression — `firebase-firestore` chunk 478.81 kB as before. Node here is now v26.4.0 / npm 11.17.0.
- **Deployed to Firebase Hosting** from repo root via the established non-interactive service-account method: `GOOGLE_APPLICATION_CREDENTIALS=migration/serviceAccountKey.json npx firebase-tools deploy --only hosting --project taxi-tracker-70f05 --non-interactive`. Result: "Deploy complete", 17 files in `app/dist` uploaded, release complete. **No rules change** (did not touch `firestore.rules`).
- **Live-serving verified over HTTP:** `https://taxi-tracker-70f05.web.app/` returns 200; `index.html` references this build's hashed assets (`index-CRmy4Nml.js`), and the new `AuthedApp-8xGrd3pc.js` chunk (carrying the lifted subscription) is reachable (200).
- **CONFIRMED on device by the user (2026-07-18):** signed in on the live URL, switched Today ↔ Stats repeatedly (instant, no second loading state), and add / edit / delete, offline-and-back, and all three Stats periods all read correctly. Phase 2 is DONE.

**Phase 1 — Lift the subscription above the tabs (done 2026-07-18):**

- **Final file names / shape (as planned, no deviations):**
  - New `app/src/data/transactions-context.ts` — non-component. Exports
    `TransactionsContext` (`createContext<TransactionsState | null>(null)`). Type-only
    import of `TransactionsState` from `transactions.ts`, so no runtime cycle.
  - New `app/src/data/TransactionsProvider.tsx` — component only. Calls
    `useTransactionsSubscription()` once and supplies its value via
    `TransactionsContext.Provider`. Renders `children` straight through — no global
    loading gate.
  - `app/src/data/transactions.ts` — the old subscribing hook is renamed
    `useTransactionsSubscription` (still the only place with `onSnapshot`; used only by
    the provider). A new `useTransactions` consumer hook reads the context and throws
    `useTransactions must be used within a TransactionsProvider` if used outside it
    (mirrors `useAuth`). All Firestore ownership, schema, mutations, types unchanged.
  - `app/src/app/AuthedApp.tsx` — wrapped the tab content in `<TransactionsProvider>`
    (placed inside `<ToastProvider>`, around both the tab `div` and `TabBar`). On
    sign-out `AuthedApp` unmounts, so the subscription cleanup runs `unsubscribe` — no
    leaked stream.
  - `TodayScreen.tsx` / `StatsScreen.tsx` — **untouched**; they still import
    `useTransactions` from `@/data/transactions`, now receiving shared state.

- **Single-subscription guarantee is structural, not just observed:** `onSnapshot` exists
  only in `transactions.ts`, and `useTransactionsSubscription` has exactly one production
  call site (`TransactionsProvider`), which mounts once above the tabs. So I did **not**
  add the optional temporary dev `console.log` — the single call site is a stronger,
  permanent guarantee. Verified with grep.

- **Tests:** existing `TodayScreen.test.tsx` still green unchanged (its whole-module mock
  of `@/data/transactions` still supplies `useTransactions`). Added
  `app/src/data/TransactionsProvider.test.tsx`: (1) provider supplies shared state to a
  consumer via the real `useTransactions`; (2) `useTransactions` outside the provider
  throws. It partial-mocks **only** `useTransactionsSubscription` (via `importOriginal`)
  so the provider does not touch Firestore while the real consumer hook is exercised.
  - **Lint gotcha for the next dev:** the repo enforces
    `@typescript-eslint/consistent-type-imports`, which forbids inline `import()` type
    annotations. Type the `importOriginal` generic via a top-level
    `import type * as TransactionsModule from '@/data/transactions'`, not
    `importOriginal<typeof import('...')>()`.

- **All checks green from inside `app/`:** `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` (36 passed, 6 files), `vite build` (clean, no chunk-size warning
  regression; firestore chunk ~478 kB as before).

- **No git, no deploy** performed (correctly deferred to Phases 2/3). Working tree has the
  four source changes plus this plan update, uncommitted.

---

## Root cause (shared understanding for every phase)

Two things combine to make every tab switch reload:

1. **The tabs unmount each other.** In `app/src/app/AuthedApp.tsx` the switch is a
   conditional render: `{tab === 'today' ? <TodayScreen /> : <StatsScreen />}`. Tapping
   a tab destroys the current screen and builds the other from scratch.
2. **Each screen owns its own subscription.** `TodayScreen` and `StatsScreen` each call
   `useTransactions()` (from `app/src/data/transactions.ts`). That hook starts in
   `INITIAL_STATE` (`status: 'loading'`) and opens a fresh Firestore `onSnapshot` stream
   on mount.

So every switch tears down the live subscription, resets state to `loading`, opens a new
subscription, waits for the first snapshot, and re-runs the Stats maths. That round trip
is the flash on Today and the short delay on Stats. There are effectively **two**
subscriptions in the app today, created and destroyed repeatedly, which also contradicts
the parent plan's stated intent of **one** real-time subscription feeding the components.

---

## Chosen approach (decision record)

**Lift the single subscription above the tabs.** Call the subscription **once** in a
provider that sits above both tabs inside `AuthedApp`, and have both screens read the
shared data from React context. One Firestore subscription then stays alive for the whole
signed-in session; switching tabs no longer creates or destroys anything data-related, so
both screens render instantly from data already in memory. This matches the parent plan's
"one data access layer, one live stream" design and keeps the single-subscription rule
true at last.

**Rejected alternative — keep both screens mounted and hide the inactive one (CSS).** It
would also stop the reload, but it keeps **two** subscriptions running at once and is a
less clean shape than one shared stream. Recorded here so a later session does not
re-open the decision.

**Deliberately out of scope (do not "fix" these):**

- **Only the data is lifted, not the screens.** `TodayScreen` and `StatsScreen` still
  unmount and remount on a tab switch. That is fine and cheap: their loading flash came
  purely from the data subscription resetting, which is now gone. Because the shared
  state is already `ready` after first load, a remounted screen recomputes its `useMemo`
  synchronously and paints immediately with no loading state.
- **Per-tab UI state still resets on switch** (the Stats `period` returns to Week, any
  half-typed keypad amount on Today clears, scroll position resets). This is unchanged
  from today and is not the reported problem. Leave it. If the user later wants that
  preserved too, that is a separate change (lift `period` and/or keep screens mounted).
- **The midnight-rollover note** from the parent plan (Today is computed once via
  `useMemo(() => new Date())`) is unaffected. Leave it.

---

## Target module layout (what changes, described — no code here)

Keep every Firestore import inside `data/` and `lib/firebase`, keep the domain
framework-free, and respect the Fast Refresh lint rule the project already follows: a
file must not export both a component and a non-component (that is why the auth and toast
features split context, hook and provider into separate files — mirror that here).

**New files (under `app/src/data/`):**

- **`transactions-context.ts`** (non-component): defines the React context that carries
  the shared `TransactionsState` (created with a `null` default). Type-only import of
  `TransactionsState` from `transactions.ts` is fine and creates no runtime cycle.
- **`TransactionsProvider.tsx`** (component): calls the real subscription exactly once,
  and supplies its live value to the context for all descendants. Renders `children`
  straight through — it must **not** add a global loading gate; each screen keeps its own
  loading, empty and error branches exactly as they are now.

**Changed file — `app/src/data/transactions.ts`:**

- Keep everything that owns Firestore: `storedFareSchema`, `toTransaction`,
  `TransactionsState`, `TransactionsStatus`, `INITIAL_STATE`, and the `addFare` /
  `editFare` / `deleteFare` mutations. These do not change.
- **Rename the current subscribing hook** (the one with `useEffect` + `onSnapshot`) to an
  internal name, for example `useTransactionsSubscription`. It stays in this module (the
  only place with `onSnapshot`) and is used **only** by `TransactionsProvider`.
- **Add a new consumer hook that keeps the name `useTransactions`.** It reads the context
  and returns the shared `TransactionsState`, and it **throws a clear error** if used
  outside `TransactionsProvider` (mirror `useAuth`). Keeping this name and this module
  path means the two screens' imports do not change at all, and the existing test's mock
  of `@/data/transactions` still lines up.

**Changed file — `app/src/app/AuthedApp.tsx`:**

- Wrap the tab content in `<TransactionsProvider>` so the single subscription spans the
  whole authed session and both tabs read from it. Placement: inside the authed `main`,
  around the area that renders `TodayScreen` / `StatsScreen` (it may sit inside or around
  `ToastProvider`; either is fine as long as both screens are descendants). When the user
  signs out, `AuthedApp` unmounts and the provider's cleanup runs `unsubscribe`, so there
  is no leaked stream — confirm this holds.

**Unchanged (verify, do not edit for its own sake):**

- `TodayScreen.tsx` and `StatsScreen.tsx` keep calling `useTransactions()` from
  `@/data/transactions`. No import or usage change is required; they simply now receive
  shared state. Their headers, `SyncIndicator`, `AccountMenu`, loading/empty/error copy
  and all visuals stay exactly as they are.
- `SyncIndicator`, `AccountMenu`, the mutations' optimistic behaviour, offline handling
  and the toasts are all untouched.

---

## Phase 1 — Lift the subscription above the tabs

**Goal:** the data subscription is created once, above the tabs, and both screens read it
from context. Switching tabs is instant with no second loading state, and nothing else
about the app changes.

**Scope (in):**

- Add `data/transactions-context.ts` and `data/TransactionsProvider.tsx` as described in
  **Target module layout**.
- Refactor `data/transactions.ts`: rename the subscribing hook to the internal
  `useTransactionsSubscription`, and add the context-reading `useTransactions` consumer
  hook (same public name) that throws if used outside the provider.
- Wire `<TransactionsProvider>` into `AuthedApp.tsx` around the tab content.
- Confirm both screens work unchanged through the shared hook.
- **Tests:** the existing `TodayScreen.test.tsx` mocks the whole `@/data/transactions`
  module, so its `useTransactions` mock still applies and the screen renders without the
  provider — keep it green as is (adjust only if a mock export genuinely no longer
  matches). Add a small light test for `TransactionsProvider` / the consumer hook:
  provider supplies the shared state to a consumer, and calling `useTransactions` outside
  the provider throws. Keep the pure-logic and other tests untouched and green.

**Scope (out):** deploying, git, any visual change, any change to add/edit/delete,
offline, the Stats maths, or per-tab UI state (see the out-of-scope list above).

**Acceptance criteria:**

- Only **one** Firestore subscription exists for the whole signed-in session. No screen
  opens its own.
- After the first load, switching Today ↔ Stats shows **no** "Loading today's trips…" or
  "Working out your figures…" text again, and both tabs paint instantly.
- Today's meter total and entries, and all three Stats periods, are identical to before
  the change.
- Add, edit, delete, the toasts, the sync indicator, offline behaviour and sign-out all
  still work exactly as before.
- `tsc -b`, `eslint --max-warnings 0`, `vitest` and `vite build` all pass clean with zero
  warnings. (Run from inside `app/`. On the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.)

**How to verify locally (no device needed):** run the app in dev and switch tabs several
times; the loading text must appear at most once, on first load only. If you want a hard
signal that the stream is not re-created, add a temporary dev-only `console.log` in the
subscription effect, confirm it fires once across many tab switches, then remove it before
finishing.

**Definition of done:** the subscription is shared, tabs are instant, everything else is
unchanged, and all checks are green. Update Status and Hand-off Notes (record the final
file names, the consumer/provider split, and anything the next session should know), then
stop.

---

## Phase 2 — Verify and deploy

**Goal:** prove the change end to end and get it onto the live app so the driver sees the
fix.

**Scope (in):**

- Re-run the full check suite from inside `app/`: `tsc -b`, `eslint --max-warnings 0`,
  `vitest`, `vite build`. All clean, no chunk-size warning regression.
- Build for production (`npm run build` in `app/`).
- Deploy to Firebase Hosting using the **established non-interactive method** (the Firebase
  CLI cannot log in interactively on this machine): from the repo root, with the migration
  service account, run `firebase-tools deploy --only hosting --project taxi-tracker-70f05
  --non-interactive` via `npx firebase-tools` (firebase-tools is not installed globally),
  with `GOOGLE_APPLICATION_CREDENTIALS=migration/serviceAccountKey.json`. See
  `IMPLEMENTATION_PLAN.md` Phase 6 notes for the exact command and caveats. **No rules
  change is needed** in this work, so do not touch `firestore.rules`.
- **On-device / real sign-in verification:** open the live app, sign in, then switch
  between Today and Stats repeatedly and confirm it is instant with no reload. Also
  confirm the untouched behaviour still works: log a fare, edit it, delete it, go offline
  and back, and check all three Stats periods read correctly.

**Scope (out):** git and the PR (Phase 3).

**Acceptance criteria:**

- All automated checks pass and the production build succeeds with no new warnings.
- The live Hosting URL (`https://taxi-tracker-70f05.web.app`) serves the updated app.
- On a real device, tab switching is instant with no second load, and add / edit /
  delete / offline / Stats all still work.

**Definition of done:** verified and live. Update Status and Hand-off Notes (record the
deploy result and the on-device confirmation), then stop.

---

## Phase 3 — Commit and PR

**Goal:** the change is committed with a clear, professional message and is on GitHub as a
pull request. This is the **only** phase that touches git.

**First, check the branch and PR situation** (it may have moved since this plan was
written):

- The app lives on branch **`feat/taxi-tracker-app`**; **PR #1**
  (`https://github.com/Protonicwave/taxi-tracker/pull/1`) was open at plan time. `main`
  holds only the pre-app scaffolding baseline, so a branch off `main` would not contain
  the app.
- **If PR #1 is still open:** commit this change onto `feat/taxi-tracker-app`; it becomes
  part of PR #1. Update the PR description if helpful, or add a short note that tab
  switching is now instant.
- **If PR #1 has been merged:** create a new branch off `feat/taxi-tracker-app` (for
  example `fix/instant-tabs`) and open a fresh PR **targeting the branch that now carries
  the app** so the diff is only this change, not the whole app again.
- Decide with the current state; do not assume.

**Scope (in):**

- Confirm no secrets are staged: `app/.env`, `migration/serviceAccountKey.json`, the
  setup PNGs, `__pycache__`, `node_modules` and `dist` must all stay ignored
  (`git check-ignore`). The staged diff should contain **only** the small set of app
  source files this change touches.
- Commit with a clear, professional message in UK English, plus the repo's standard
  co-author trailer.
- Push and ensure the PR reflects the change.

**PR description (use as is — plain UK English, no em-dashes, succinct):**

> **Title:** Make tab switching instant
>
> This makes switching between the Today and Stats tabs instant.
>
> Before, each tab loaded its own copy of the data, so every switch showed a short
> loading pause and fetched from Firestore again. Now the app loads the data once and both
> tabs share it, so moving between them is immediate.
>
> What changed:
> - The live data subscription now sits above the two tabs and is created once per session
> - Both tabs read from that shared data instead of each starting their own
> - No change to how fares are added, edited or deleted, and offline still works
>
> No secrets are committed.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message, and the PR shows this change.
- The PR description follows the rules above (UK English, no em-dashes, succinct, plain
  language a non-developer can follow).
- No secret files appear in the diff.

**Definition of done:** committed and on the PR. Update Status (all phases done) and
Hand-off Notes, then stop.

---

## Reference

- **Parent plan:** `IMPLEMENTATION_PLAN.md` (the shipped app; Engineering Standards,
  Visual Source of Truth, deploy notes, allowlist/rules history).
- **App root:** all commands run from inside `app/`
  (`npm run dev|build|lint|test`). Node is at `C:\Program Files\nodejs`; on the Bash tool
  prefix with `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Files at the centre of this change:** `app/src/data/transactions.ts`,
  `app/src/app/AuthedApp.tsx`, plus the two new `app/src/data/` files. The two screens
  (`app/src/features/trips/TodayScreen.tsx`,
  `app/src/features/stats/StatsScreen.tsx`) should not need edits.
- **Firebase project:** `taxi-tracker-70f05`. Live at
  `https://taxi-tracker-70f05.web.app`. Deploy via the service-account, non-interactive
  method (firebase-tools not installed; use `npx firebase-tools`).
- **Repo / PR:** `https://github.com/Protonicwave/taxi-tracker`, branch
  `feat/taxi-tracker-app`, PR #1 open at plan time. `gh` is authenticated as
  **Protonicwave**.
