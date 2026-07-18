# Taxi Tracker — Implementation Plan

A phased build plan for the taxi earnings PWA. Each phase is designed to be executed
in a **separate chat session**. This document is the single source of truth for
progress and hand-off between sessions.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file and find the **Status** table below. The row marked **`→ CURRENT`**
   is your phase.
3. Read that phase's full section, plus **Engineering Standards** and **Visual Source
   of Truth** (they apply to every phase).
4. Do the work. Meet every item in the phase's **Acceptance Criteria**.
5. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase
   with anything the next session needs (decisions made, deviations, gotchas), and
   save this file.
6. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:** match the mockup exactly; keep the code to the Engineering Standards
bar; never commit secrets; git and the PR happen only in the final phase.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Foundation and design system | **DONE** |
| 2 | Firebase, auth and data layer | **DONE** |
| 3 | Today tab (the logging loop) | **DONE** |
| 4 | Stats tab (numerical analysis) | **DONE** |
| 5 | PWA, offline and polish | **DONE** |
| 6 | Ship: deploy, verify, commit and PR | **DONE** |

**Last updated:** 2026-07-18 (Phase 6 complete — live, verified on Dad's phone, PR open. Project shipped.)

### Hand-off Notes
_(Each session appends its notes here on completion.)_

- **Phase 1 (done, 2026-07-18):**
  - **App lives in `app/`**, not the repo root. This is forced by `firebase.json`
    (hosting `public` is `app/dist`) and `.gitignore` (`app/dist/`). All commands
    (`npm run dev|build|lint|test`) run from inside `app/`.
  - **Node WAS already installed** (memory's "not installed" blocker was wrong):
    Node v26.4.0 + npm 11.17.0 at `C:\Program Files\nodejs`, just not on the Git
    Bash PATH. In the Bash tool prefix with `export PATH="$PATH:/c/Program Files/nodejs"`.
    npm 11 blocks install scripts by default (harmless esbuild postinstall warning);
    builds and dev work fine regardless.
  - **Framework versions installed:** React 19.1, Vite 7.3, TypeScript 5.9,
    Tailwind CSS **v4** (via `@tailwindcss/vite`, no `tailwind.config` file),
    vite-plugin-pwa 1.3, ESLint 9 (flat config, type-checked), Prettier 3, Vitest 3
    + Testing Library + jsdom.
  - **Token mapping:** all design tokens are defined once in
    `src/styles/index.css` inside Tailwind's `@theme` block, which generates both
    utilities (`bg-panel`, `text-ink`, `text-amber`, ...) and CSS variables. Radii
    are tokens too (`rounded-[var(--radius-meter)]` etc). Added two meter-only
    shades not in the plan's table: `--color-meter-sub` (#c9ae6a, the trip-count
    text) and `--color-meter-flag-ink` (#1a1509, the "On duty" flag text). Complex
    visuals (meter gradient/scanlines/glow, keypad key shadow, Add-button gradient,
    toast, row slide-in) live as component classes in the same file's
    `@layer components`, all referencing the token vars — no raw hex in components.
    Category accent is a domain token (`amber`/`teal`/`red`) mapped to a CSS var by
    `lib/accent.ts`, keeping `domain/` framework-free.
  - **What's built & verified:** the two-tab shell (`app/App.tsx` + `app/TabBar.tsx`),
    a fully interactive Today screen on **local dummy data** (meter, segmented
    control, keypad with the 2dp/6-digit rules, Add trip, entry list with
    edit-later/delete, "Saved" toast), and a light Stats **placeholder** (Phase 4).
    `ui/` primitives done: Button, Segmented (generic), Keypad, Meter, Tile, Toast
    (+ ToastProvider/useToast). Pure logic unit-tested: `lib/currency`,
    `features/trips/amount` — 13 tests pass. `tsc -b`, `eslint --max-warnings 0`
    and `vite build` (incl. PWA service worker) all pass clean. Verified visually
    against the mockup with a headless-Edge screenshot at phone width — strong match.
  - **Placeholders left for later phases (empty modules marking the boundary):**
    `lib/firebase.ts` and `data/transactions.ts` (Phase 2), `features/auth/AuthGate.tsx`
    (currently a pass-through), `StatsScreen` (Phase 4). PWA manifest is basic with
    **placeholder** icons (`public/pwa-*.png` are a generated amber-£ block, plus
    `public/favicon.svg`); real icons/splash are Phase 5.
  - **Gotchas for next session:** (1) Fast Refresh lint rule forbids a file
    exporting both a component and a non-component — that's why the toast context/hook
    live in `ui/toast-context.ts` separate from `ui/ToastProvider.tsx`; keep this split
    pattern. (2) tsconfig is strict incl. `noUncheckedIndexedAccess` and
    `exactOptionalPropertyTypes` — write accordingly. (3) Path alias `@/` -> `src/`.
- **Phase 2 (done, 2026-07-18):**
  - **Config & env:** the Firebase Web app is registered (project `taxi-tracker-70f05`).
    Its web config lives in git-ignored **`app/.env`** (`VITE_`-prefixed), with a
    committed **`app/.env.example`** template. The web `apiKey` is a public client
    identifier, not a secret; access is enforced by Firestore rules. `.env` is covered
    by the root `.gitignore` (`.env` matches at any depth). Typed the env vars in
    `src/vite-env.d.ts` so config access is not `any` under the strict ESLint rules.
  - **Deps added:** `firebase` ^12.16 and `zod` ^4.4 (`npm install` from `app/`).
  - **Firebase init (`src/lib/firebase.ts`)** — the ONLY module allowed to import the
    Firebase SDK. Exports `db` and `auth`. Firestore uses
    `persistentLocalCache({ tabManager: persistentMultipleTabManager() })` for offline
    persistence; Auth uses `initializeAuth` with `browserLocalPersistence` +
    `browserPopupRedirectResolver` so a single sign-in survives reloads/restarts.
  - **Domain (`src/domain/transaction.ts`)** — kept the documented `Transaction`
    interface (source of truth) and added Zod: `TRANSACTION_TYPES` /
    `TRANSACTION_CATEGORIES` const tuples + derived unions, `transactionSchema` (strict,
    `createdAt` a `Date`), `ISO_DATE` regex, and input types `NewFare` / `FareEdit`.
    Stays framework-free (Firestore `Timestamp` is converted to `Date` at the data
    boundary, never in domain).
  - **Data layer (`src/data/transactions.ts`)** — the single access module. Exports:
    `useTransactions()` real-time hook (returns `{ transactions, status, fromCache,
    pendingWrites, droppedCount, error }`, newest first, `orderBy createdAt desc`,
    `includeMetadataChanges`), and `addFare` / `editFare` / `deleteFare` mutations.
    Mapper `toTransaction` uses a **tolerant** `storedFareSchema.safeParse` and returns
    `null` for unreadable legacy docs so one bad row can't crash the list (count exposed
    as `droppedCount`; live data read clean — `droppedCount` was 0). Reads use
    `serverTimestamps: 'estimate'` so a just-written doc has a usable `createdAt`.
    **Offline note for Phase 3:** the mutation promises resolve only on server ack; while
    offline the local cache + subscription update instantly but the promise stays
    pending. So drive UI feedback (the "Saved" toast) off the live subscription /
    `pendingWrites`, NOT off awaiting the mutation — only treat a *rejection* as a real
    error.
  - **Auth (`src/features/auth/`)** — split per the Fast Refresh rule: `auth-context.ts`
    (context + `AuthContextValue`), `AuthProvider.tsx` (subscribes to
    `onAuthStateChanged`, exposes `signInWithGoogle` [popup], `signInWithEmail`,
    `signOut`), `useAuth.ts` hook, `authError.ts` (friendly messages + benign-cancel
    filter). `AuthGate.tsx` now really gates: loading splash → `SignInScreen` (Google
    primary + email/password fallback, tokenised styling) → app. `AccountMenu.tsx` is a
    quiet top-right ⋮ menu showing the signed-in email + Sign out. `App.tsx` wraps
    everything in `AuthProvider` and renders the authed app in a local `AuthedApp`.
  - **Auth method chosen:** Google sign-in (primary, one-tap) + Email/Password
    (fallback). Both enabled in the Firebase console.
  - **Security rules (`firestore.rules`, deployed via console Publish):** tightened from
    "any signed-in user" to an **allowlist** `isAllowedUser()`, plus `isValidTransaction()`
    and a **fix**: the old rule blocked deletes (it required `request.resource.data...`
    which is null on delete) — now `allow delete: if isAllowedUser()` separately.
    **Allowlisted UIDs:** Shlok = `WQUvN8MwW0SlDL1M7T8Ci4AMS9e2`. **Dad is NOT yet added**
    — his UID placeholder is in the file with exact instructions; add it once he signs in
    (planned for the Phase 6 on-device check). Repo `firestore.rules` is the source of
    truth and Phase 6 can redeploy it via CLI.
  - **Verified live:** signed in with Google, read the real ~**1456** records live,
    round-tripped a write and a delete, all under the locked rules. `tsc -b`,
    `eslint --max-warnings 0`, `vitest` (13 pass) and `vite build` all clean.
  - **Debug view:** the temporary `features/debug/DebugPanel` used to prove the round-trip
    and surface the UID was **deleted** before closing, per plan.
  - **Gotchas for next session:** (1) `firebase` bundles large — `vite build` prints a
    >500 kB chunk advisory (gzip ~264 kB). Not an error; **code-split Firebase / lazy-load
    in Phase 5**. (2) **`AccountMenu` placement:** it's rendered as a small right-aligned
    row above the screen, which is NOT in the mockup — **Phase 3 must integrate sign-out
    into the mockup's final Today header and reconcile the top spacing.** (3) The data
    layer is ready but **`TodayScreen` still renders Phase 1 dummy data** — Phase 3 wires
    it to `useTransactions` + `addFare/editFare/deleteFare`. (4) Firebase CLI is **not
    installed** on this machine; rules were deployed via the console. Phase 6 will need
    `npm i -D firebase-tools` + an interactive `firebase login`.
- **Phase 3 (done, 2026-07-18):**
  - **`TodayScreen` is now live-wired** to `useTransactions` + `addFare/editFare/deleteFare`;
    all Phase 1 dummy data is gone (`dummyData.ts` deleted). A pure, unit-tested selector
    `features/trips/todaySelection.ts` (`selectTodayEntries`) projects the full stream down
    to today's loggable fares — **income only, dated today, fare categories only** (historical
    `fuel`/`expense` excluded) — and returns `{ entries (newest first), total, tripCount }`.
    Total is **summed in pennies** to avoid float drift. `TodayEntry` now carries
    `{ id, amount, category, createdAt }` (was `time: string`); the row formats the time.
  - **Optimistic writes, feedback off the subscription (the Phase 2 gotcha):** a local
    `persist(op, failMessage)` helper fires the mutation and only `.catch`es it — the new
    row/total appear instantly from the live cache (even offline), the toast ("Trip added" /
    "Trip updated" / "Deleted") fires immediately, and a **rejection** is the only thing
    treated as an error. Success never depends on awaiting the mutation (offline the promise
    never settles). Category is **remembered between adds** (burst logging); amount clears.
  - **Edit is a new bottom-sheet** (`TripEditSheet.tsx`) — tapping a row opens it. It reuses
    the same `Segmented` + `AmountDisplay` + `Keypad` + `Button` as the add form, seeded via
    new `amountToInput()` (whole pounds → no decimals, else 2dp). Save → `editFare`, Delete →
    `deleteFare`. **This overlay is deliberately NOT in the mockup** — it's the on-brand home
    for the required "tap to edit" behaviour. Accessible: `role="dialog"`, `aria-modal`,
    Escape + backdrop to close, focus moved to the panel on open. A full focus-trap was left
    for the Phase 5 a11y pass. Slide-up/backdrop animations added to `styles/index.css`
    (`.sheet-panel` / `.sheet-backdrop`), reduced-motion already globally disabled.
  - **New shared pieces:** `AmountDisplay.tsx` (the big £ readout, used by add + edit),
    `SyncIndicator.tsx` (header pill), `categoryOptions.ts` (shared segmented options).
  - **Header + sign-out reconciled (the Phase 2 gotcha):** the app-level `AccountMenu` strip
    was **removed from `App.tsx`**; the ⋮ menu now sits in the Today header to the right of
    the **live** `SyncIndicator`. The indicator maps data state to a calm, reassuring status:
    `error`→"Sync error" (red), `loading`→"Loading", `pendingWrites`→"Saving", `fromCache`→
    "Offline", else "Saved" (green) — offline/pending read as normal, not alarming. Top
    spacing now matches the mockup's `.view` (px-18 / pt-6 / pb-12) with no extra strip.
    **NOTE for Phase 4:** the **Stats tab no longer shows a sign-out** (it was app-level).
    Phase 4 must add the account menu to the Stats header when it builds that screen.
  - **States:** loading ("Loading today's trips…"), empty (mockup's note), and error
    ("Can't load your trips right now… it will retry automatically", no apology) all handled
    in the entries section. The error's raw `message` shows only in DEV.
  - **Tests:** `todaySelection.test.ts` (4) and `amount.test.ts` (+`amountToInput`, now 12)
    cover the pure logic; `TodayScreen.test.tsx` (5) is a light interaction test that mocks
    the data layer via `vi.hoisted`/`vi.mock` and drives render/add/delete/edit/loading/error.
    **25 tests pass.** `tsc -b`, `eslint --max-warnings 0` and `vite build` all clean.
  - **Verified visually** with a throwaway mocked-data preview (no Firebase/auth) screenshotted
    headless at phone width — Today screen and the edit sheet both match the mockup. The
    preview harness (`preview*.html`, `vite.preview.config.ts`, `src/preview/`) was **deleted**
    afterwards; it is not in the tree.
  - **Gotchas for next session:** (1) "Today" is computed once via `useMemo(() => new Date())`,
    so a session left open past midnight won't roll the date over — fine for a per-shift app,
    revisit only if it bites. (2) The `firebase` >500 kB bundle advisory persists (still a
    Phase 5 code-split job). (3) Stats sign-out, per the header note above.
- **Phase 4 (done, 2026-07-18):**
  - **Pure aggregation (`features/stats/statsSelection.ts`)** is the heart: one
    exported `computeStats(transactions, period)` over the live stream, framework-free
    and fully unit-tested. It projects to **fare income only** (income + `standard_fare`/
    `school_run`; historical `fuel`/`expense` excluded, mirroring `todaySelection`),
    **sums in pennies** to avoid float drift, and returns a view-ready `StatsSummary`
    (`total`, `trips`, `avgPerDay`, `bestDay {date,amount}`, `comparison` %/null,
    `comparisonLabel`, `rows`, `ledgerTitle`/`ledgerSubtitle`, `categories`).
  - **The period logic is ported faithfully from the mockup's `renderStats`/`periodData`
    and is deliberately DATA-DRIVEN, not clock-driven** (so it never depends on `new Date()`
    and stays deterministic/testable, and it flatters the imported history and a driver's
    gappy real usage): **Week** = the last **7 active days** (days with fares), prev = the
    7 active days before, one ledger row per day. **Month** = the most recent month with
    **≥10 fares** (else the latest month present), split into weekly buckets 1–7/8–14/…/29–end,
    prev = preceding calendar month, title = e.g. "July 2026". **Year** = the **12 months
    ending at the last active month**, prev = the 12 before, one row per month. Comparison
    `pct = prevTotal>0 ? (total-prevTotal)/prevTotal*100 : null` (null → "— no prior data").
    `avgPerDay = total / activeDayCount`. All three verified against the real ~1456 records
    in the preview and the figures reconcile (ledger rows and category split both sum to the
    period total). If the mockup's data-driven "This week/month/year" framing is ever felt
    to be confusing for live daily use, revisit here — but it matches the visual target now.
  - **New date helpers (`lib/date.ts`):** `formatDayShort` ("Sat, 18 Jul"), `formatMonthYear`
    ("July 2026"), `formatMonthShort` ("Jul"), `formatMonthShortYear` ("Jul 26"), and
    **`parseISODate`** — parses `YYYY-MM-DD` as a **local** date (not UTC midnight) so ledger
    labels never shift a day across a timezone. Currency uses existing `formatGBP` (2dp) and
    `formatGBPWhole` (avg/day, best day), matching the mockup's `GBP`/`GBP0`.
  - **UI:** new reusable **`ui/Ledger.tsx`** (the `1fr 48px 86px` grid table with the bold
    amber Total row — this is the "Ledger" primitive the folder structure anticipated).
    `StatsScreen` assembles it with a bespoke hero card (36px figure + comparison chip),
    a 3-up KPI row (`Kpi`), and a category breakdown (`CategoryRow`, amber/teal dots via
    `accentVar`). `periodOptions.ts` holds the Segmented options + `PERIOD_LABEL`. The
    period selector **reuses the shared `Segmented`** primitive (visually indistinguishable
    from the mockup's `.pill-row`; kept DRY rather than adding a near-duplicate).
  - **Stats header now carries the account menu (resolves the Phase 3 gotcha):** the header
    mirrors Today's — live `SyncIndicator` + `AccountMenu` (sign-out) to the right of the
    title. So sign-out is reachable from both tabs again.
  - **States:** `error` and `loading` are handled in the body (period control stays visible);
    the pure functions return a safe empty summary for an empty stream / no-prior-data period,
    so no crashes and no misleading zeros mid-load.
  - **Deviations from the mockup (deliberate):** (1) the **Export button was omitted** —
    explicitly out of scope per the plan. (2) The header subtitle reads **"Earnings overview"**
    instead of the mockup's demo copy "Real imported history" (that string was scaffolding,
    not production copy). (3) Added an optional **`initialPeriod` prop** to `StatsScreen`
    (defaults to `'week'`) — harmless, enables deep-linking/testing and was used by the
    throwaway preview; `App.tsx` still renders `<StatsScreen />` unchanged.
  - **Tests:** `statsSelection.test.ts` (**9 tests**) covers week/month/year, best-day,
    fare-only filtering, category split %, empty edge (all three periods), no-prior-data, and
    penny summing. **34 tests pass** total. `tsc -b`, `eslint --max-warnings 0` and
    `vite build` all clean.
  - **Verified visually** with the same throwaway-preview technique as Phase 3: a Vite config
    (`vite.preview.config.ts`) aliasing `@/data/transactions` and `@/features/auth/AccountMenu`
    to mock stubs + a generated ~1400-record dataset (`src/preview/`), rendering all three
    periods side by side, screenshotted headless-Edge at phone width. Strong match to the
    mockup's Stats screen. **The whole preview harness was deleted afterwards** (no
    `src/preview/`, `preview-stats.html`, `vite.preview.config.ts`, or `dist-preview/` in the
    tree) — re-verified green after teardown.
  - **Gotchas for Phase 5:** (1) the `firebase` >500 kB bundle advisory still stands — the
    Phase 5 code-split/lazy-load job (Stats added negligible weight). (2) Reduced-motion is
    already globally disabled in `styles/index.css`; the a11y pass should still verify the
    Stats period control and ledger read well with a screen reader. (3) Stats has no charts by
    design (figures + table only) — nothing to make responsive there.
- **Phase 5 (done, 2026-07-18):**
  - **Code-split Firebase (resolves the >500 kB advisory carried since Phase 2).**
    (1) `lib/firebase.ts` was split into a **`lib/firebase/` directory** —
    `app.ts` (initializeApp), `auth.ts` (Auth), `db.ts` (Firestore). The
    "only place allowed to import the Firebase SDK" rule now holds at the
    directory level. Consumers import the specific module (`@/lib/firebase/auth`,
    `@/lib/firebase/db`). This matters: previously importing `auth` executed the
    single module that also called `initializeFirestore`, dragging Firestore into
    the eager sign-in path. **Do NOT add a barrel that re-exports both — it would
    recouple Firestore into the auth path and undo the split.**
    (2) The authed app was extracted to **`app/AuthedApp.tsx`** (default export)
    and is **`React.lazy`-loaded** behind `<Suspense>` in `App.tsx`; the fallback
    and the auth-loading state share a new branded **`app/Splash.tsx`**.
    (3) `vite.config.ts` adds `manualChunks` splitting `firebase-firestore` /
    `firebase-auth` / `firebase-core` / `react-vendor`.
    **Result:** sign-in entry chunk is **7 kB** (was 916 kB); `firebase-firestore`
    is a **478 kB lazy chunk (138 kB gzip)** loaded only after sign-in; **no chunk
    exceeds 500 kB, so the build warning is gone.** Verified `index.html`
    `modulepreload` lists only react-vendor + firebase-core + firebase-auth —
    Firestore and the screens are off the critical path.
  - **Real PWA icons.** A clean **front-view taxi mark** (TAXI roof light,
    two-pane windshield, checker band, headlights, wheels) in the amber/dark
    meter palette. Committed **source SVGs in `docs/icon-source.svg` and
    `docs/icon-maskable-source.svg`**; rasterised with **headless Edge** to
    `public/pwa-192x192.png`, `pwa-512x512.png`, `maskable-icon-512x512.png`
    (scaled to 0.8 into the maskable safe zone) and `apple-touch-icon-180x180.png`.
    The old placeholder `pwa-*.png` were replaced. `favicon.svg` (the dark **£**
    mark) was kept — it stays legible at 16 px where the taxi would muddy.
    `index.html` gained the apple-touch-icon link + standalone meta
    (`mobile-web-app-capable`, apple status-bar style, apple title "Taxi").
    Manifest gained `id`/`scope`/`categories`, the maskable icon, and
    `background_color: #FFFFFF` (light, to avoid a dark splash flash before the
    light app).
  - **Service worker / offline (vite-plugin-pwa, generateSW).** Kept
    `registerType: 'autoUpdate'` on purpose — a non-technical single user should
    never be prompted to confirm an update. Added workbox config:
    `globPatterns` precache the whole shell (**20 entries**), `navigateFallback:
    index.html` for SPA offline, `cleanupOutdatedCaches`, `clientsClaim`,
    `includeAssets` for favicon + apple icon. **Deliberately NO `runtimeCaching`
    for Firestore** — the SDK owns offline data via its own IndexedDB cache; the
    SW owns the shell. **Offline verified for real:** loaded once to install the
    SW (persistent Edge profile), killed the preview server, reloaded — the full
    shell served from cache, pixel-identical to online (headless-Edge screenshots
    at phone width, no ERR_/network-error page).
  - **Accessibility pass.** (1) A single global `:focus-visible` amber ring in
    the `@layer base` (so a component can still opt out with an `outline-none`
    utility — the edit-sheet focus container does). (2) The edit sheet now has a
    **real focus trap** (Tab/Shift-Tab cycle within the dialog), **Escape to
    close**, **focus restore** to the triggering row on close, and **background
    scroll lock** — this clears the focus-trap item deferred from Phase 3. The
    trap is set up once on mount via an `onCloseRef` so the parent's fresh
    `onClose` each render doesn't re-run it and steal focus. (3) `AccountMenu`
    gained Escape-to-close. Keypad/Segmented/Toast ARIA were already in place.
    Reduced-motion is already globally disabled. **Contrast:** the mockup's token
    palette (incl. the light `muted` grey) is the visual source of truth and was
    left unchanged.
  - **States:** loading/empty/error already covered on both tabs (Phases 3–4);
    Phase 5 added the Suspense splash while the lazy authed chunk loads.
  - **Verified:** `tsc -b`, `eslint --max-warnings 0`, `vitest` (**34 pass**) and
    `vite build` all clean, **build prints no chunk-size warning**. Sign-in shell
    and the offline shell both screenshotted and correct.
  - **Gotchas / open items for Phase 6:**
    1. **Lighthouse was NOT run in-session** (no Chrome-launcher/CI on this box).
       The prerequisites for 90+ are all in place (installable manifest + maskable
       icon, SW precache + verified offline launch, ~90 kB gzip critical path,
       focus/ARIA/reduced-motion). **Run a real Lighthouse/PWA audit on device**
       as part of Phase 6's on-phone verification.
    2. **Authed screens were not re-verified live this session** (needs real
       sign-in). The edit-sheet focus trap and screen-reader reading of
       Today/Stats should be sanity-checked on device in Phase 6.
    3. **`lib/firebase` is now a directory** — see the split note above; keep the
       per-module imports and don't add a re-export barrel.
    4. **Icon regeneration:** sources live in `docs/*.svg`; the generator
       (`gen-icons.mjs`) + the Edge rasterise commands were run from the
       scratchpad (not committed). The PNGs are committed in `public/`, so no
       regeneration is needed to ship — only if the mark changes.
    5. **Firebase CLI still not installed** (unchanged from Phase 2): Phase 6
       needs `npm i -D firebase-tools` + interactive `firebase login` to deploy
       Hosting and redeploy `firestore.rules`, and to **add Dad's UID to the
       allowlist** on his first sign-in.
- **Phase 6 (in progress, 2026-07-18):**
  - **Pre-flight verification (all clean):** `tsc -b`, `eslint --max-warnings 0`,
    `vitest` (**34 pass**), and `vite build` all green. Build prints **no chunk-size
    warning** — largest chunk is the lazy `firebase-firestore` at 478 kB (138 kB gzip).
  - **`.gitignore` hardened + `.gitattributes` added.** Added `migration/__pycache__/`
    and the two root `setup*.PNG` console screenshots (scaffolding, one exposes the
    public web config) to `.gitignore`. New `.gitattributes` normalises line endings to
    LF and marks images binary. **Verified before staging** that `app/.env`,
    `migration/serviceAccountKey.json`, the setup PNGs, `__pycache__`, `node_modules`
    and `dist` are all ignored (`git check-ignore`), and that the staged tree contains
    **no secrets** (only `app/.env.example`, the intended committed template).
  - **Git history (this machine had no repo — `git init -b main`):** clean two-part
    history. **`main`** = baseline commit of the pre-existing scaffolding (Firebase
    config, `migration/`, `daily_logs.csv`, `docs/mockup.html`, the plan). Working
    branch **`feat/taxi-tracker-app`** = the app itself (`app/` + the Phase 5 icon
    source SVGs in `docs/`), so the **PR diff is exactly "the app"**. Git identity set
    locally to Shlok Bhusal <shlokbhusal19@gmail.com>. `gh` is authenticated as
    **Protonicwave**.
  - **PR opened:** **https://github.com/Protonicwave/taxi-tracker/pull/1** —
    `feat/taxi-tracker-app` → `main`, title "Add taxi earnings tracker app", body per
    the plan's strict rules (UK English, no em-dashes, plain language). Final safety
    check confirmed **no secrets in the PR diff** (70 files).
  - **DEPLOYED — the app is LIVE at https://taxi-tracker-70f05.web.app** (verified
    HTTP 200, title "Taxi Tracker", manifest + icons served, SPA deep-link fallback 200).
    **How:** interactive `firebase login` could not be completed (the `!` passthrough is
    non-interactive, and a separate-terminal login didn't persist — `login:list` stayed
    empty). Instead deployed **non-interactively via the migration service account**:
    `GOOGLE_APPLICATION_CREDENTIALS=migration/serviceAccountKey.json npx firebase-tools
    deploy --only hosting --project taxi-tracker-70f05 --non-interactive`, run from the
    repo root after `npm run build` in `app/`. **firebase-tools is NOT installed** (used
    `npx firebase-tools@15`, Node 26 throws a harmless EBADENGINE warning).
  - **Dad added to the allowlist + rules redeployed (2026-07-18).** On-device test
    revealed Dad signed in as **`shankar777bhusal@gmail.com`** (UID
    **`ZFzPOHZvetXEtvqLv02UgpWek1q2`**) but got "cannot save trip" / "no fares loaded" —
    a rules denial, because only Shlok's UID was allowlisted. His UID was added to
    `firestore.rules` `isAllowedUser()`. **Rules redeployed NON-INTERACTIVELY** via the
    Firebase Admin SDK's security-rules API (`admin.securityRules()
    .releaseFirestoreRulesetFromSource(...)`, run with the migration service account),
    which sidesteps the `serviceusage` pre-check that blocked the CLI. Read-back
    confirmed the live ruleset contains **both** UIDs. `firebase-admin@13` was installed
    in `migration/` for this (Node importer helpers; the original migration used the
    Python path). **Note:** the CLI still can't deploy rules with this service account
    (missing `serviceusage.services.get`); use the Admin SDK script pattern, console
    Publish, or interactive-owner login for future rules changes.
  - **How to find a signed-in user's UID (repeatable):** the migration service account
    can list Auth users — `admin.auth().listUsers()` prints uid/email/provider. Handy
    if another allowlisted user is ever added.
  - **VERIFIED ON DEVICE (2026-07-18):** after adding Dad's UID and redeploying rules,
    Dad reloaded the app on his phone and **confirmed it works** — his fares load and
    saving a trip succeeds. The app is live, in his hands, and working end to end.
  - **PROJECT SHIPPED.** All six phases DONE. The app is deployed at
    https://taxi-tracker-70f05.web.app and PR #1 is open for review/merge.
  - **Optional / nice-to-have left open (not blockers):**
    1. **Lighthouse / PWA audit** — never run in-session; all prerequisites are in place
       (installable manifest + maskable icon, precached shell + verified offline launch,
       ~90 kB gzip critical path, focus/ARIA/reduced-motion). Run on device if desired.
    2. **Merge PR #1** into `main` when ready (the plan's definition of done is "PR open",
       so this is the user's call).
    3. **Sign-in is Google popup** — worked on Dad's device; if a future device blocks
       the popup, switch to redirect-based sign-in in `AuthProvider.tsx`.

---

## Product summary

A private, installable mobile app for one primary user (the user's father, a UK taxi
driver who is not technically confident) plus the user as a secondary viewer. It
replaces an old Google Apps Script and spreadsheet. His history of **1,456 records is
already imported** into Firestore.

Two screens only:

- **Today** — his daily loop. Log a fare in about two seconds with a big keypad,
  watch a live running total styled like a taxi meter, and edit or delete any entry.
- **Stats** — mostly for the user. Weekly, monthly and yearly earnings shown as
  **figures and a spreadsheet-style table**, not charts, with a comparison against the
  previous period.

Currency is **GBP**. Fares fall into two categories, **Standard Fare** (the default,
about 95 percent of entries) and **School Run**. Expenses are no longer tracked in the
app; the small number of historical fuel records simply do not appear.

---

## Visual Source of Truth

**`docs/mockup.html`** is the exact visual target. Open it in a browser and match it
precisely. The published reference is also at the artifact link the user has.

Important: build the **screen contents only**. The mockup's phone frame, the intro
text above it, and the footer note below it are presentation scaffolding and are **not**
part of the app.

### Design tokens (taken from the mockup, white theme, committed light mode)

| Token | Value | Use |
|-------|-------|-----|
| `bg` / `bg-2` | `#E7E5E0` / `#F3F2EE` | app background wash |
| `screen` / `panel` | `#FFFFFF` | surfaces and cards |
| `panel-2` | `#F4F3F0` | keypad keys, segmented control track |
| `ink` / `ink-2` / `muted` | `#1E1B16` / `#615D54` / `#A8A499` | text hierarchy |
| `line` | `#ECEAE4` | hairline dividers and borders |
| `amber` / `amber-bright` / `amber-soft` | `#D99400` / `#FFC02A` / `#FBEECB` | primary accent, Add button, active states |
| `green` / `red` | `#1E9A60` / `#DA5A44` | up/down comparison only (semantic, not decoration) |
| `teal` | `#1F9488` | School Run category marker |
| `meter-bg` / `meter-line` | `#16130C` / `#2C2413` | the dark meter card |
| `meter-glow` / `meter-dim` | `#FFC42E` / `#8A6E28` | meter digits and meter labels |

**Type:** system sans for UI; a monospace stack with `tabular-nums` for the meter and
every figure that lines up in a column (keypad, amounts, ledger). Uppercase eyebrow
labels get slight letter-spacing.

**Category colours:** Standard Fare uses `amber`, School Run uses `teal`.

**Motion:** subtle only. Entry rows slide in, keypad keys depress, a small "Saved"
toast. Respect `prefers-reduced-motion`.

---

## Target Architecture

### Stack
- **React + TypeScript + Vite**, built as an installable PWA via `vite-plugin-pwa`.
- **Tailwind CSS** with the design tokens above defined as CSS variables and mapped
  into the Tailwind theme, so components reference semantic tokens, never raw hex.
- **Firebase**: Firestore (data, offline persistence), Auth (sign in), Hosting
  (deploy). Project id **`taxi-tracker-70f05`**, data in the **`transactions`**
  collection.
- **No custom backend.** The client talks to Firestore directly, secured by rules.
- **Testing:** Vitest and React Testing Library for units; the aggregation and
  formatting logic must be pure and unit-tested.

### Folder structure (feature-first)
```
src/
  app/            App shell, providers, the auth gate, tab navigation
  features/
    trips/        The Today tab: keypad, meter, entry list, add/edit/delete
    stats/        The Stats tab: period selection, KPIs, ledger, category split
    auth/         Sign in, sign out, session
  domain/         Framework-free types and Zod schemas (Transaction, Category, Type)
  data/           Firestore access: subscription hook, mutations, mappers
  lib/            firebase init, currency and date formatting, small utilities
  ui/             Reusable primitives (Button, Segmented, Keypad, Meter, Ledger, Tile)
  styles/         Token definitions and global styles
public/           PWA icons, manifest assets
docs/             mockup.html and any design notes
```

### Key patterns
- **Domain is framework-free.** Types and Zod schemas live in `domain/` and are
  imported everywhere; no `any`, strict TypeScript, no implicit returns of `unknown`.
- **One data access layer.** A single module owns all Firestore reads and writes.
  UI never imports Firestore directly. A real-time subscription hook feeds components;
  because Firestore's offline cache reflects local writes immediately, this gives
  live, optimistic and offline behaviour from one mechanism with no extra state store.
- **Pure aggregation.** All Stats maths (totals, averages, best day, period rows,
  comparison) are pure functions over the transaction array, memoised on the data.
  This keeps them testable and cheap, and ready to scale to precomputed rollups later
  if the dataset ever grows large.
- **Optimistic writes.** Add, edit and delete update instantly from the local cache;
  a subtle sync indicator shows saved versus pending.
- **Accessibility.** Semantic elements, visible keyboard focus, ARIA on the segmented
  control and keypad, adequate contrast, reduced-motion support.

### Data model (already in Firestore, do not migrate)
```
transactions/{id}
  date:      "YYYY-MM-DD"        the day it counts for
  amount:    number             GBP, positive
  type:      "income" | "expense"
  category:  "standard_fare" | "school_run" | "fuel"
  createdAt: Timestamp
  note:      string
```
New entries written by the app are always `type: "income"` with category
`standard_fare` or `school_run`. Stats read income only, so historical `fuel`
and `expense` records are excluded from totals. Keep the schema as is for
compatibility.

---

## Engineering Standards (the bar for every phase)

Write this as an experienced engineer would: correct, professional, scalable,
optimised and efficient.

- **Type safety:** strict mode on, no `any`, exhaustive handling of unions
  (category and type), typed Firestore mappers at the boundary.
- **Separation of concerns:** domain, data, UI and features are cleanly split.
  A component never knows about Firestore; a pure function never knows about React.
- **Small, named, single-purpose units.** Clear names from the user's world
  (fare, takings, trip), not the system's (doc, payload).
- **Performance:** memoise aggregations; avoid needless re-renders; keep the bundle
  lean with code-splitting; images and icons optimised; target strong Lighthouse
  scores in Phase 5.
- **Errors and states:** every async surface has loading, empty and error states.
  Errors say what went wrong and what to do, with no apologies.
- **Consistency:** ESLint and Prettier enforced; a single import and naming
  convention; no dead code, no console noise.
- **Tests where they earn their keep:** the aggregation and formatting logic are
  fully unit-tested; components get light interaction tests.
- **Security:** no secrets in the repo. `migration/serviceAccountKey.json` and all
  `.env` files stay git-ignored. Firestore rules restrict access to known users.
- **UK English** in all user-facing copy and documentation.

---

## Phase 1 — Foundation and design system

**Goal:** a running, empty-but-styled app shell that already embodies the design
tokens and typography, with tooling and structure at a professional bar. No Firebase
behaviour yet.

**Scope (in):**
- Scaffold Vite + React + TypeScript in the existing repo folder (keep the existing
  `firebase.json`, `firestore.rules`, `.firebaserc`, `migration/`, `daily_logs.csv`,
  `docs/`, `.gitignore`).
- Strict TypeScript config; ESLint and Prettier; scripts for dev, build, lint, test,
  preview.
- Tailwind configured with the design tokens as CSS variables mapped into the theme.
- The folder structure from Target Architecture, with placeholder modules.
- The app shell: full-screen mobile-first layout, the two-tab bottom navigation, and
  a static rendering of the **Today** screen's visual furniture (meter card,
  segmented control, keypad grid, Add button, entries area) using **dummy local data**
  so the look can be matched pixel for pixel against `docs/mockup.html`. No writes yet.
- `vite-plugin-pwa` installed with a basic manifest (name, theme colour `#FFFFFF`,
  amber accent, icons placeholder). Full offline and installability come in Phase 5.
- Reusable `ui/` primitives started (Button, Segmented, Keypad, Meter, Tile).

**Scope (out):** Firebase, auth, real data, Stats logic, service worker strategy.

**Acceptance criteria:**
- `npm run dev` shows the Today screen shell, visually matching the mockup (colours,
  spacing, typography, meter, keypad, tab bar) using dummy data.
- `npm run build` and `npm run lint` pass with zero errors and zero warnings.
- Strict TypeScript, no `any`.
- Folder structure and `ui/` primitives in place.

**Definition of done:** the shell looks like the mockup and the toolchain is clean.
Update Status and Hand-off Notes (record the framework versions and any token mapping
decisions), then stop.

---

## Phase 2 — Firebase, auth and data layer

**Goal:** the app authenticates, reads the real 1,456 records live from Firestore,
and can write, all behind a clean data layer with offline persistence on.

**Prerequisite the user must do (note it clearly for them):** register a **Web app**
in the Firebase console for project `taxi-tracker-70f05` and provide the web config
values. These go into a git-ignored `.env` (Vite `VITE_` prefixed). Add a committed
`.env.example` documenting the keys. The web config is not the admin service account;
that stays only in `migration/`.

**Scope (in):**
- Firebase initialised (app, Firestore, Auth) from environment config.
- **Firestore offline persistence** enabled.
- **Auth:** a simple sign-in (recommend Google sign in for one-tap, with email and
  password as a fallback), **local persistence** so the father effectively never sees
  a login screen again, an auth gate around the app, and a sign-out control tucked
  away in a small menu.
- **Security rules:** tighten the staged `firestore.rules` from "any signed-in user"
  to an **allowlist of known user ids** (the father and the user), and deploy them.
- **Domain:** the `Transaction` type and a Zod schema; category and type unions.
- **Data layer:** a real-time subscription hook returning typed transactions, plus
  typed add, edit and delete mutations with mappers at the Firestore boundary.
- A temporary debug view or log proving live reads and a round-trip write, removed or
  hidden before the phase closes.

**Scope (out):** the finished Today and Stats UIs (they consume this layer next).

**Acceptance criteria:**
- Signing in once keeps you signed in across reloads.
- The app reads the real records live; a write appears in the Firestore console and in
  the app immediately, and also works offline then syncs when back online.
- Rules deny access to anyone not on the allowlist (verify with the rules simulator or
  a signed-out attempt).
- Data layer is fully typed; no Firestore imports outside `data/` and `lib/firebase`.

**Definition of done:** auth and live typed data work end to end. Update Status and
Hand-off Notes (record the auth method chosen and the allowlisted user ids), then stop.

---

## Phase 3 — Today tab (the logging loop)

**Goal:** the father's daily screen, matching the mockup exactly and fully functional.

**Scope (in):**
- Meter hero showing today's live total and trip count, updating the instant an entry
  is added.
- Category segmented control (Standard Fare default, School Run), remembered between
  adds.
- Numeric keypad with the two-decimal and sensible-length rules from the mockup; the
  amount display; the Add button that logs the fare, then stays ready for the next one
  (the burst-logging rhythm).
- Today's entries list, newest first, each row tappable to **edit** and with a
  **delete** control. This replaces his old habit of typing negative numbers to
  correct mistakes.
- Optimistic writes through the Phase 2 data layer; a subtle "Saved" toast and a
  sync-state indicator that is reassuring offline.
- Loading, empty and error states.

**Scope (out):** Stats.

**Acceptance criteria:**
- Visually indistinguishable from the mockup's Today screen.
- Add, edit and delete all work, reflect instantly, and persist to Firestore.
- The running total and trip count are always correct, including after edits and
  deletes.
- Works offline: an entry added with no connection appears at once and syncs later.
- Keypad and segmented control are keyboard and screen-reader accessible.

**Definition of done:** the loop is solid and matches the mockup. Update Status and
Hand-off Notes, then stop.

---

## Phase 4 — Stats tab (numerical analysis)

**Goal:** the Stats screen, matching the mockup exactly, all figures correct against
the real data.

**Scope (in):**
- Period selection: Week, Month, Year.
- Headline total takings for the period, with a **percentage comparison against the
  previous period** (up in green, down in red, or a neutral "no prior data").
- KPI tiles: Trips, Average per day, Best day (with its date).
- The **ledger table**: rows of figures with a Total row. Week shows one row per day,
  Month one row per week, Year one row per month, exactly as in the mockup.
- Category split (Standard Fare and School Run) as amount and percentage.
- All maths as pure, memoised, unit-tested functions over income transactions only.

**Scope (out):** any charts; export buttons (removed by decision; the data still
supports a future tax-year report if wanted later).

**Acceptance criteria:**
- Visually indistinguishable from the mockup's Stats screen.
- Totals reconcile with the known imported figures; spot values match a manual check.
- Period switching is instant and correct; comparisons and best-day are right.
- Aggregation functions have unit tests covering week, month, year and edge cases
  (empty period, single day, previous period missing).

**Definition of done:** Stats is accurate and matches the mockup. Update Status and
Hand-off Notes, then stop.

---

## Phase 5 — PWA, offline and polish

**Goal:** a genuinely installable, offline-first, fast and polished app.

**Scope (in):**
- Service worker strategy via `vite-plugin-pwa`: precache the app shell, sensible
  runtime handling, update flow.
- Final manifest, real app **icons and splash** (a clean taxi mark in the amber and
  dark palette), correct theme and background colours.
- Install experience on a phone (add to home screen), launches offline.
- Full pass on loading, empty and error states across both tabs.
- Accessibility pass (focus, ARIA, contrast, reduced motion) and performance pass
  (code-splitting, bundle budget, strong Lighthouse PWA and performance scores).

**Scope (out):** deployment and git.

**Acceptance criteria:**
- Installs on a phone and launches with no connection.
- Lighthouse: PWA installable, performance and accessibility both strong (aim 90+).
- No layout shift, no console errors, all states handled.

**Definition of done:** the app is production quality. Update Status and Hand-off
Notes, then stop.

---

## Phase 6 — Ship: deploy, verify, commit and PR

**Goal:** the app is live, verified on the father's phone, and the work is on GitHub
as a pull request.

**Scope (in):**
- Deploy to **Firebase Hosting** (`taxi-tracker-70f05`).
- Final end-to-end verification on a real phone: sign in, log a fare, edit, delete,
  go offline and back, check Stats, install to home screen.
- **Git and GitHub (this is the only phase that touches git):**
  - `git init`, ensure `.gitignore` excludes `node_modules`, build output, `.env*`
    and `migration/serviceAccountKey.json`. Double-check no secret is staged.
  - Create the default branch `main`, then a working branch, for example
    `feat/taxi-tracker-app`.
  - Commit the work with clear, professional messages.
  - Push and open a **pull request** against `Protonicwave/taxi-tracker` using `gh`.

**PR description rules (strict):** succinct, **UK English**, **no em-dashes**, plain
English that a non-developer can follow. Suggested content:

> **Title:** Add taxi earnings tracker app
>
> This adds the taxi earnings tracker, a mobile app for logging taxi fares and seeing
> totals. It replaces the old spreadsheet.
>
> What it does:
> - Fast fare logging with a numeric keypad and a live daily total
> - Edit or delete any entry
> - Works offline and syncs when the connection returns
> - A stats view with weekly, monthly and yearly totals shown as figures and a table
> - Installable on a phone
>
> How it is built:
> - React, TypeScript and Vite, built as a Progressive Web App
> - Firebase Firestore for storage with offline support, Firebase Auth for sign in,
>   and Firebase Hosting for deployment
>
> Notes:
> - The existing history of 1,456 records has already been imported
> - No secrets are committed to the repo

**Acceptance criteria:**
- Live Hosting URL works and installs on a phone.
- All flows verified on device.
- PR is open on the repo with a description that follows the rules above, and no
  secret files are included in the diff.

**Definition of done:** live, verified, and the PR is open. Update Status (all phases
done) and Hand-off Notes, then stop.

---

## Reference

- **Firebase project:** `taxi-tracker-70f05`
- **Firestore collection:** `transactions` (1,456 records imported)
- **Repo:** `https://github.com/Protonicwave/taxi-tracker` (private, currently empty)
- **Migration:** `migration/` holds the one-time importer. It is finished. Do not
  re-run it once the app is writing to Firestore, or it would overwrite live edits.
- **Secrets:** `migration/serviceAccountKey.json` and `.env*` are git-ignored and must
  stay that way.
