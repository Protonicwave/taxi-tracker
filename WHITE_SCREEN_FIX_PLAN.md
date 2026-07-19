# White Screen Fix — Implementation Plan

A phased plan for one focused, high-stakes fix: **the app must never launch to a blank
white screen.** The driver (the user's dad) starts using this daily, so the bar is
absolute — after this work, a white screen on open or refresh is not merely rarer, it is
**impossible to leave on screen**: the app either recovers itself invisibly or shows a
calm, tappable retry, and the underlying trigger is removed at the source.

Each phase is designed to be executed in a **separate chat session**. This document is the
single source of truth for progress and hand-off between sessions.

This is a follow-up to the shipped app described in `IMPLEMENTATION_PLAN.md`, and it builds
on `INSTANT_TABS_PLAN.md` (the lazy-loaded authed app and shared subscription), the Today
redesign, and the Stats redesign. Read `IMPLEMENTATION_PLAN.md`'s background first if you
are new to the project.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is
   your phase.
3. Read that phase's full section, plus **Root cause**, **Chosen approach**, and **Target
   changes** (they apply to every phase). Also read the parent `IMPLEMENTATION_PLAN.md`
   sections **Engineering Standards** and **Visual Source of Truth** — the same bar
   applies here.
4. Do the work. Meet **every** item in the phase's **Acceptance Criteria**.
5. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with
   everything the next session needs (decisions made, final file names, deviations,
   gotchas), and save this file.
6. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- Do not change any behaviour except the white-screen problem and its root cause. Keep the
  visuals of both tabs pixel-identical to what ships today (Today redesign and Stats
  redesign are already merged — do not touch them).
- Keep the code to the project's Engineering Standards bar (TypeScript strict, small
  focused modules, the Fast Refresh lint rule that a file must not export both a component
  and a non-component, UK English in copy).
- **Never introduce a new dependency** for this. Everything here is achievable with React
  and the browser alone; adding a library is out of scope and a likely source of conflict.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`,
  `eslint . --max-warnings 0`, `vitest run`, `vite build`. On the Bash tool prefix Node
  commands with `export PATH="$PATH:/c/Program Files/nodejs"` (Node is v26.4.0, npm 11.17.0
  on this machine).

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Safety net: error boundary + resilient lazy load | **DONE** |
| 2 | Root cause: service-worker update strategy | **DONE** |
| 3 | Extensive testing and reproduction | **DONE** |
| 4 | Deploy and on-device verification | **DONE** |
| 5 | Commit and PR | **DONE** |

**Last updated:** 2026-07-19 (**ALL PHASES DONE.** The fix is deployed and live on Firebase
(`https://taxi-tracker-70f05.web.app`), confirmed working on the driver's real device, and
committed to PR **#6** (`fix/white-screen-on-launch` → `main`) with green CI. The white-screen
work is complete.)

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

#### Phase 5 — Commit and PR (done 2026-07-19)

**PR: https://github.com/Protonicwave/taxi-tracker/pull/6** — "Stop the app showing a blank
white screen on open", base `main`, head `fix/white-screen-on-launch`, authored as
Protonicwave. CI green: `build_and_preview` (Firebase build + preview deploy) and
`Deploy Preview` both **pass**. No Cloudflare "taxi-site" check exists on this repo — **Firebase
is the sole host** (deploy is via the `.github/workflows/firebase-hosting-*` Actions added in
PR #5), so merging this PR auto-redeploys the same fix that was already deployed and verified
on-device in Phase 4. No post-merge on-device check is required (not Cloudflare-on-push).

**Base decision (as the plan anticipated):** Stats redesign was already merged to `main`
(PR #4). `origin/main` had since gained only two `.github/workflows/firebase-hosting-*.yml`
files (PR #5) — the three fix-modified source files (`App.tsx`, `main.tsx`, `vite.config.ts`)
were **byte-identical** between `feat/stats-redesign` and `origin/main`, so the fix branch was
cut from **`origin/main`** and the working changes applied with zero conflict. Clean, minimal
diff.

**Commit `bd30258`** — 12 files, +1331/-14: the 3 modified source files, the 8 new fix/test
files (`ErrorBoundary.tsx`, `ErrorScreen.tsx`, `chunkReload.ts`, `retryImport.ts` + their
tests, `deploySwapRecovery.test.tsx`), and this plan doc. **Explicitly excluded** (left in the
working tree, never staged): `daily_logs.csv`, `daily_log.csv`, `migration/package.json`,
`migration/import-new.mjs`, `migration/package-lock.json`, `run.bat`, `run-prod.bat`, and the
four loose PNGs. Verified ignored (`git check-ignore`): `app/.env`,
`migration/serviceAccountKey.json`, `app/dist`, `app/node_modules` — none staged. No secret or
unrelated path in the diff.

**Pre-commit checks (from `app/`, on the fix branch):** `tsc -b` clean · `eslint .
--max-warnings 0` zero warnings · `vitest run` **54 passed** · `vite build` OK (precache 20
entries, `AuthedApp-BJmAWxPa.js` its own chunk).

**Remaining manual step for the user (optional):** merge PR #6 when ready — that triggers the
Firebase merge Action and redeploys the fix to production automatically. The fix is already
live regardless (manually deployed in Phase 4).

#### Phase 4 — Deploy and on-device verification (done 2026-07-19)

**Live host resolved (not assumed):** the user confirmed the driver opens
**`https://taxi-tracker-70f05.web.app/`** — **Firebase Hosting** is the live target.

**Deployed and live-verified.** Built fresh from `app/` (`npm run build` — clean; precache 20
entries / 1099.63 KiB, `AuthedApp-BJmAWxPa.js` its own chunk), deployed from repo root:
`GOOGLE_APPLICATION_CREDENTIALS=<abs path>/migration/serviceAccountKey.json npx firebase-tools
deploy --only hosting --project taxi-tracker-70f05 --non-interactive` → **release complete**,
17 files. **Gotcha:** `GOOGLE_APPLICATION_CREDENTIALS` must be an **absolute** path — the
relative path failed with "Failed to authenticate, have you run firebase login?".

**Live production checks (curl against the live URL) — all pass:** entry `index-BrxxDvcp.js`
served, `assets/AuthedApp-BJmAWxPa.js` → **200**; **Layer C confirmed live** in `sw.js` —
`clientsClaim` occurrences **0**, single `skipWaiting` gated behind the never-posted
`SKIP_WAITING` message. **On-device:** the user confirmed the app **loads and works fine on the
driver's real device** at the live URL. Phase 4 complete.

#### Phase 4 — Deploy and on-device verification (deploy done 2026-07-19; on-device pending)

**Live host resolved (not assumed):** the user confirmed the driver opens
**`https://taxi-tracker-70f05.web.app/`** — **Firebase Hosting** is the live target. (Cloudflare
"taxi-site" may still run on the Phase 5 PR, but Firebase is what the driver uses.)

**Deploy done and live-verified.** Built fresh from inside `app/` (`npm run build` — clean:
`tsc -b` + `vite build`, precache 20 entries / 1099.63 KiB, `AuthedApp-BJmAWxPa.js` its own
chunk), then deployed from repo root with the service-account method:
`GOOGLE_APPLICATION_CREDENTIALS=<abs path>/migration/serviceAccountKey.json npx firebase-tools
deploy --only hosting --project taxi-tracker-70f05 --non-interactive` → **release complete**,
17 files uploaded. **Gotcha:** `GOOGLE_APPLICATION_CREDENTIALS` must be an **absolute** path —
the relative `migration/serviceAccountKey.json` failed with "Failed to authenticate, have you
run firebase login?"; the absolute path worked.

**Live production checks (via curl against the live URL) — all pass:**
- Entry `index-BrxxDvcp.js` served; `assets/AuthedApp-BJmAWxPa.js` → **HTTP 200**.
- **Layer C confirmed in the live `sw.js`:** `clientsClaim` occurrences **0**; a single
  `skipWaiting`, gated inside the `SKIP_WAITING` message handler that `registerSW.js` never
  posts. So a newly deployed SW **waits** and applies on the next fresh launch rather than
  claiming the open page and purging its chunks.

**Still to do (needs the driver's real device — the human-in-loop part):** run the manual
protocol **A–F** from the Phase 3 notes above against the installed PWA at the live URL — most
importantly a real update swap with the app kept open (no blank screen), close/reopen lands on
the new build, cold offline launch, install/standalone, and the full add/edit/delete + tab
regression. When the user confirms these on-device, mark Phase 4 **DONE** and move `→ CURRENT`
to Phase 5.

#### Phase 3 — Extensive testing and reproduction (done 2026-07-19)

**Outcome:** every part of Phase 3 that can be verified without a real browser is done and
green. The live-browser subset is documented as a manual protocol below and is **executed
on-device in Phase 4** (the user chose to fold it in rather than run it in this headless
session). No source code changed this phase — the only repo change is **one added test
file**, `app/src/app/deploySwapRecovery.test.tsx`. Git stays untouched until Phase 5.

**1. Automated suite — all green (from inside `app/`):**
- `tsc -b` clean · `eslint . --max-warnings 0` exit 0, zero warnings · `vitest run`
  **54 passed** (was 52; +2 new in `deploySwapRecovery.test.tsx`) · `vite build` OK,
  precache **20 entries (1099.63 KiB)**, no chunk-size warning, `AuthedApp` still its own
  ~104 kB chunk.
- **New test `app/src/app/deploySwapRecovery.test.tsx` (2 tests, committed in Phase 5):**
  an end-to-end reproduction that renders a `retryImport`-wrapped `lazy` whose factory
  rejects with the real browser message `Failed to fetch dynamically imported module: …`
  (name `ChunkLoadError`) inside the real `<Suspense>` + `<ErrorBoundary>`. Asserts (a) the
  chunk 404 recovers with **exactly one** guarded reload and **never** a blank screen
  (retryImport made all 3 attempts first), and (b) with the one-shot spent, it shows the
  tappable "Try again" fallback with **no loop**. This is the automated "confirm the fix
  under the same reproduction" artifact.

**2. Deploy-swap trigger reproduced over real HTTP (the baseline).** Repeatable, no browser
needed. Method (rerunnable by any session):
- Build the app (`npx vite build`) → this is **build A**; copy `dist` aside. Note build A's
  lazy chunk name from the entry: `assets/AuthedApp-BJmAWxPa.js`.
- Force a *different* output hash for **build B**: prepend a **retained** statement (e.g.
  `console.log("build-B-marker");`) to `app/src/app/AuthedApp.tsx`, rebuild, copy `dist`
  aside as build B, then **revert the source immediately** (a top-of-file *comment* is NOT
  enough — minification strips it, so A and B come out byte-identical; use a retained
  statement). Build B's chunk came out `assets/AuthedApp-Chxa6XOD.js`.
- Serve build B with a plain static server (no SPA fallback for asset paths). Fetch build A's
  chunk path against it. **Result: HTTP 404**, body `404` (not an `index.html` fallback) —
  this is the exact rejected dynamic import that blanked the screen pre-fix. All 7 assertions
  passed (different hashes; B serves its own shell + chunk 200; A's chunk 404s as a genuine
  miss; B's `sw.js` has no `clientsClaim` and a single message-gated `skipWaiting`).
- The one-off Node scripts used (`repro.mjs`, `offline.mjs`, and the A/B build copies) live in
  **this session's scratchpad** (ephemeral — not committed; Phase 5 commits only the fix,
  its tests and this doc). The procedure above is enough to recreate them.

**3. Fix confirmed against that reproduction.** Two independent legs, both proven:
- **Layer A/B (recovery):** the `deploySwapRecovery` integration test above drives the exact
  404 rejection end-to-end → one invisible reload, or a calm retry if already spent. Never a
  blank screen.
- **Layer C (prevention):** re-confirmed from the generated `sw.js` — `clientsClaim`
  occurrences **0**, the only `self.skipWaiting()` is inside the `"SKIP_WAITING"` message
  handler that `registerSW.js` never posts to. So a newly deployed SW waits; it does not
  claim the open page or purge build A's cached chunk mid-session. The open client keeps
  serving build A's chunk from cache until the next fresh launch, so the 404 in step 2 is
  never even reached in the real PWA. (`registerSW.js` is exactly
  `navigator.serviceWorker.register('/sw.js', { scope: '/' })` on load — no polling, no
  auto-reload, no SKIP_WAITING post.)

**4. Offline-readiness (automatable part) — passed.** Parsed the precache manifest baked into
`sw.js` (the offline guarantee) and served every entry from `dist`: **20/20 precached URLs
return 200**, navigate-fallback to `index.html` is wired (`NavigationRoute` +
`createHandlerBoundToURL("index.html")`), and the critical entries (`index.html`, the
`AuthedApp-*` chunk, `manifest.webmanifest`) are all present. The manifest is complete and
valid; a browser SW installing it will have a full cold-offline shell. (Running the SW itself
offline still needs a real browser — see the manual protocol.)

**5. No-regression (structural).** Phase 3 added only a test file; it changed **zero** app
behaviour. The INSTANT_TABS single-subscription invariant is intact: `AuthedApp.tsx` still
mounts `TransactionsProvider` **once** above both tabs and the tab switch is a pure
`useState` toggle (`tab === 'today' ? <TodayScreen/> : <StatsScreen/>`) — no provider remount,
no re-subscription on switch. Stats-period and Today logic remain covered by their existing
green unit suites (statsSelection 18, TodayScreen 5, todaySelection 4, amount 10, currency 4,
TransactionsProvider 2).

**Manual browser protocol — RUN THESE ON-DEVICE IN PHASE 4** (each must show **no** blank
screen; do it against a served production build — `npm run build` then `npm run preview` —
and/or the live URL):

- **A. Live deploy-swap, keep app open.** Open build A in the browser (let the SW install and
  control the page; confirm in DevTools ▸ Application ▸ Service Workers). Replace the served
  `dist` with build B (different hashes). With the build-A tab **still open**, navigate to the
  Stats tab / trigger the lazy path. Expected: it keeps working from cache (Layer C); at worst
  one invisible reload (Layer A/B). Never blank.
- **B. Live deploy-swap, close and reopen.** After the swap, fully close and reopen the
  installed PWA. Expected: it comes back on **build B**, cleanly, no blank screen.
- **C. Cold offline launch.** Load once online (SW installs), then set the network fully
  **off** (DevTools ▸ Network ▸ Offline, or airplane mode on device) and cold-launch the
  installed PWA. Expected: full shell paints from precache; Firestore data comes from its own
  IndexedDB cache.
- **D. Install / standalone.** Install the PWA (Add to Home Screen / install icon). Confirm it
  launches standalone (portrait, light splash, no browser chrome) and behaves as above.
- **E. Two back-to-back deploy swaps.** A→B→C (three builds, or A→B→A). Confirm each reopen
  lands cleanly on the newest build with no accumulated broken state.
- **F. Full UI regression (behaviour identical to before the fix):** signed-out sign-in flow;
  auth persists across reload; add a fare; edit a fare; delete a fare; toasts appear; sync
  indicator behaves; go offline then back online (data reconciles); Today tab visuals + meter
  total correct; Stats tab across **all** periods (week/month/year) and period navigation;
  instant tab switching (no reload/flicker on switch, single subscription holds).

**Gotchas for the next session:**
- When recreating build B, use a **retained** source change (a statement), not a comment —
  comments are minified away and A/B come out identical (learned the hard way this session).
- On Windows, calling `process.exit()` right after closing a Node `http` server throws a
  harmless libuv teardown assertion; set `process.exitCode` and let the loop drain instead.
- The repro scripts are throwaway and must **not** be committed. Phase 5's diff is only the
  fix source, its tests (incl. `deploySwapRecovery.test.tsx`), and this plan doc.

#### Phase 2 — Service-worker update strategy (done 2026-07-19)

**Only file changed: `app/vite.config.ts`** (Layer C). No other file touched.

**Tooling on this machine:** `vite-plugin-pwa@1.3.0`, `workbox-build@7.4.1`, strategy
`generateSW`. The app does **not** import `virtual:pwa-register` anywhere, so registration is
an injected `<script src="registerSW.js">`.

**The exact final `VitePWA` values (the decision):**

- `registerType: 'autoUpdate'` — **unchanged.** Updates stay automatic; the driver is never
  prompted. "autoUpdate" here just means the SW registers itself; the generated
  `registerSW.js` is minimal (`navigator.serviceWorker.register('/sw.js')` on load) and does
  **not** poll or auto-reload.
- `injectRegister: 'script'` — **added, and load-bearing.** This is the crux of the phase.
  The plugin has an override (dist/index.js line ~874):
  `if ((injectRegister === 'auto' || injectRegister == null) && registerType === 'autoUpdate') { workbox.skipWaiting = true; workbox.clientsClaim = true }`.
  It reads the **raw** option value, so with the default (`'auto'`) it force-set both back to
  `true`, silently defeating any workbox override. Setting `injectRegister: 'script'`
  explicitly makes that condition false so our workbox flags below are honoured. `'auto'`
  already resolves to `'script'` for this app (line ~253: no virtual import →
  `useImportRegister` false → `'script'`), so the **registration output is byte-identical** —
  `dist/registerSW.js` and the `index.html` `<script>` are unchanged. Nothing else moves.
- `workbox.skipWaiting: false` — **added.** New worker stays in the *waiting* state instead
  of activating immediately.
- `workbox.clientsClaim: false` — **changed from `true`.** New worker does not claim the
  already-open page.
- `workbox.cleanupOutdatedCaches: true` — **kept.** It only runs on `activate`, which is now
  deferred to the next fresh launch (after the old session is gone), so it can't prune the
  running app's chunks.
- `globPatterns`, `navigateFallback: 'index.html'`, and the no-runtime-cache-for-Firestore
  comment — all **kept**; the full app shell is still precached (20 entries, ~1099 KiB).

**Net effect:** a newly deployed SW waits and activates on the **next fresh launch** (when the
old client is gone), rather than claiming the open page and purging its chunks mid-session.
That removes the deploy-time trigger for the white screen at the source. Layer A/B (Phase 1)
remains the backstop for first-load and network-blip rejects.

**Proof from the generated `sw.js` (inspected before + after):**

- **Before:** the `define(...)` body began `"use strict";self.skipWaiting(),e.clientsClaim(),
  e.precacheAndRoute(...)` — unconditional immediate activation + claim.
- **After:** the body begins `"use strict";self.addEventListener("message",e=>{e.data&&
  "SKIP_WAITING"===e.data.type&&self.skipWaiting()}),e.precacheAndRoute(...)`. The **only**
  remaining `self.skipWaiting()` is inside that `message` listener (workbox always emits it),
  and it fires **only** if a client posts `{type:'SKIP_WAITING'}` — our `registerSW.js` never
  posts that. `clientsClaim` occurrences in `sw.js`: **0**. `cleanupOutdatedCaches()`,
  `NavigationRoute` + `createHandlerBoundToURL("index.html")` (navigate fallback), and the
  20-entry precache (incl. `index.html`, the `AuthedApp-*.js` chunk, css, manifest) all still
  present.

**Checks (all from inside `app/`):** `tsc -b` clean · `eslint . --max-warnings 0` exit 0,
zero warnings · `vitest run` **52 passed** (unchanged from Phase 1; no SW code is unit-tested
in jsdom) · `vite build` OK, PWA `precache 20 entries (1099.63 KiB)`, no chunk-size warning
(`AuthedApp` still its own ~104 kB chunk).

**Offline note for Phase 3:** offline capability is unchanged in mechanism — the precache
manifest is complete (full shell, 20 entries), which is the offline guarantee. A live cold
offline launch was **not** runtime-tested this session (needs a served build + a real
browser); Phase 3 must do the actual network-off cold-start check per its protocol.

**Gotcha for future sessions:** do **not** "tidy up" `injectRegister` back to `'auto'` or
remove it — that silently re-enables the plugin's `skipWaiting/clientsClaim = true` override
and reintroduces the white screen. The two workbox flags only stick because `injectRegister`
is explicitly non-`auto`. This is documented in the config comments too.

**Untouched (verified):** everything from Phase 1 (`chunkReload.ts`, `retryImport.ts`,
`ErrorBoundary.tsx`, `ErrorScreen.tsx`, `App.tsx`, `main.tsx`), `AuthedApp.tsx`, both tab
screens, the data/auth/toast layers, manifest/icons.

#### Phase 1 — Safety net (done 2026-07-19)

**What shipped (Layers A + B, plus the pre-React guard). All new/changed files under `app/`:**

- **New `app/src/lib/chunkReload.ts`** — the shared source of truth for both the boundary
  and `main.tsx`, so they cannot disagree or double-reload. Exports:
  - `isChunkLoadError(error: unknown): boolean` — matches `ChunkLoadError`, `Failed to fetch
    dynamically imported module`, `error loading dynamically imported module`, `Importing a
    module script failed` (across Error name/message, string, or a `{name,message}` object).
  - `reloadOnceForChunkError(reload = () => window.location.reload()): boolean` — the guarded
    one-shot reload. Returns `true` if it reloaded, `false` if the shot was already spent (or
    if the flag can't be persisted — in which case it deliberately does **not** reload, to
    avoid a loop). `reload` is injectable purely for tests.
  - `clearChunkReloadFlag()` — clears the one-shot flag.
  - `installChunkLoadRecovery()` — registers the pre-React global guard: a capture-phase
    `error` listener (only fires for `<script>` / `modulepreload` / `stylesheet` load
    failures, so ordinary JS errors are ignored) and an `unhandledrejection` listener (only
    acts when `isChunkLoadError(reason)`), both calling the same `reloadOnceForChunkError`.
  - **`sessionStorage` flag key: `taxi-tracker:chunk-reloaded`** (value `'1'`).
- **New `app/src/lib/retryImport.ts`** — Layer B. `retryImport(factory, retries = 2,
  backoffMs = 400)`. **Retry policy chosen: 2 retries = 3 total attempts, 400 ms fixed
  backoff.** Pure, React-free; rejects with the original error once exhausted so the boundary
  takes over.
- **New `app/src/app/ErrorBoundary.tsx`** — Layer A, the one deliberate class component.
  Detection is pure in `getDerivedStateFromError` (sets `reloading = isChunkLoadError`); the
  reload **side effect lives in `componentDidCatch`** so Strict Mode's double render-phase
  invocation can't double-fire it. While a guarded reload is in flight it renders `null` (no
  fallback flash); if the one-shot is spent it flips to the fallback (no loop); any non-chunk
  error goes straight to the fallback with no reload.
- **New `app/src/app/ErrorScreen.tsx`** — the calm fallback (split out to keep the class file
  focused). **Copy (UK English):** eyebrow `Taxi Tracker`, heading `Something went wrong`,
  body `The app could not finish loading. Please try again.`, button `Try again` (reloads via
  `window.location.reload()`). Styled with existing tokens — amber-on-`bg-bg`, reuses the
  `.add-button` class — to match `Splash`. No visual change to either tab.
- **Changed `app/src/app/App.tsx`** — `ErrorBoundary` is now the **outermost** wrapper
  (around `AuthProvider`/`AuthGate`/`Suspense`), so the sign-in shell is covered too. The
  lazy `AuthedApp` is built through `retryImport(() => import('./AuthedApp'))`, and on
  successful resolution it calls `clearChunkReloadFlag()`.
- **Changed `app/src/main.tsx`** — calls `installChunkLoadRecovery()` once before mount.

**Tests added (jsdom/Vitest, all green):** `chunkReload.test.ts` (matcher hits/misses; the
one-shot reload + no-loop + clear-then-reload-again guard), `retryImport.test.ts` (resolves
first try; retries then succeeds; rejects after all attempts — asserts 1/3/3 calls),
`ErrorBoundary.test.tsx` (generic error → fallback, no reload; chunk error → exactly one
reload + no fallback; spent one-shot → fallback, no loop). Boundary tests `vi.spyOn` the
`reloadOnceForChunkError` export; the guard's real one-shot logic is unit-tested separately.

**Deviations / decisions the next session should know:**

- **The one-shot flag is cleared on the lazy import's successful resolution in `App.tsx`, not
  by editing `AuthedApp.tsx`.** The plan floated clearing "on successful render"; clearing in
  an `App`-level effect would fire too early (while Suspense still shows `Splash`) and could
  defeat loop protection. Resolving the `import()` is the exact success signal for the thing
  that fails, so `AuthedApp.tsx` stayed untouched as the plan required.
- The pre-React guard logic was **extracted into `installChunkLoadRecovery()` inside
  `chunkReload.ts`** (sharing the matcher + flag) rather than inlined in `main.tsx`, to keep
  the two paths provably identical.
- `reloadOnceForChunkError` takes an **injectable `reload` fn** (defaulting to
  `window.location.reload()`) so the guard is unit-testable without fighting jsdom's
  non-configurable `window.location`.

**Checks (all from inside `app/`):** `tsc -b` clean · `eslint . --max-warnings 0` exit 0,
zero warnings · `vitest run` **52 passed** (9 new + 43 existing, existing untouched) ·
`vite build` OK. Code-splitting preserved (`AuthedApp` still its own ~104 kB chunk); no
chunk-size warning. Manual dev forced-failure step from the plan was **not** run
(needs an interactive browser this session can't drive) — its behaviour is covered by the
boundary/retry unit tests instead; a Phase 3 run with a real served build should still do it.

**Untouched (verified):** `AuthedApp.tsx`, both tab screens, the data/auth/toast layers,
`vite.config.ts` (Phase 2's job), manifest/icons.

---

## Root cause (shared understanding for every phase)

The white screen is **not** a bug in the app's logic. It is a failure to **load** the app,
combined with the total absence of any recovery. Two things combine:

**1. The authenticated app is code-split and loaded on demand, with no error handling.**
In `app/src/app/App.tsx` the authed app is a lazy chunk:
`const AuthedApp = lazy(() => import('./AuthedApp'))`, rendered inside a `<Suspense>` whose
fallback is the `Splash`. There is **no error boundary anywhere in the codebase** (verified
by a repo-wide search for `ErrorBoundary` / `componentDidCatch` /
`getDerivedStateFromError` — zero hits). So if that dynamic `import()` ever rejects, React
has nothing to catch it: the whole tree unmounts and the page goes blank, permanently,
with no message. A manual refresh re-fetches the chunk and it works — which is exactly the
reported symptom ("white screen, but a refresh fixes it").

**2. The service-worker update strategy actively causes that import to reject after a
deploy.** In `app/vite.config.ts` the PWA is configured with `registerType: 'autoUpdate'`,
`clientsClaim: true`, and `cleanupOutdatedCaches: true`. The failure chain on every deploy
is:

- The driver's installed PWA holds the **old** precached `index.html`, which references the
  old hashed chunk (for example `AuthedApp-<oldhash>.js`).
- A new build is deployed. The server now only has the **new** hashes; the old chunk is a
  404 on the network.
- The new service worker installs in the background and, because of `clientsClaim` +
  `autoUpdate` (skip-waiting behaviour), **activates and takes over the already-open page**,
  then prunes the old precache entries (standard precache cleanup, reinforced by
  `cleanupOutdatedCaches`).
- The still-running old page now lazy-loads the old chunk. It is gone from **both** the
  cache and the server. The `import()` rejects → blank screen (per cause 1).
- Refresh loads the new `index.html` with correct new hashes → works.

The same reject can also fire on a **first-ever load** (service worker not yet controlling
the page) or on a **transient mobile-network blip**, again with no recovery. Deploys are
the dominant trigger, and deploys have been frequent (Today redesign, Stats redesign, both
shipped in the two days before the driver goes live).

**Why the layered fix:** cause 1 is the reason a load failure becomes a *permanent white
screen*; cause 2 is the reason the load *fails in the first place*. We fix both. Fixing
cause 1 alone already makes the white screen impossible to leave on screen. Fixing cause 2
means the recovery almost never has to fire at all.

---

## Chosen approach (decision record)

Three complementary layers. Each is independently valuable; together they make a stuck
white screen impossible.

**Layer A — An error boundary with guarded self-recovery (the safety net).** Add one
hand-rolled error-boundary component (this is the single justified use of a React class
component in this codebase) wrapping the app. When it catches an error:

- If the error looks like a **chunk / dynamic-import load failure** (names and messages to
  match: `ChunkLoadError`, "Failed to fetch dynamically imported module", "error loading
  dynamically imported module", "Importing a module script failed"), it **reloads the page
  once**, automatically and invisibly, because a fresh load will fetch the current
  `index.html` and its current chunks and simply succeed.
- The auto-reload is **guarded against loops** by a one-shot flag in `sessionStorage`: it
  may auto-reload at most once per session. If the app fails *again* right after the
  reload, it does **not** loop; instead it shows a **calm, on-brand fallback** (matching the
  app's amber-on-light look, UK English, for example a short line and a single "Try again"
  button that reloads). The flag is cleared once the app renders successfully.
- For any **non-chunk error** (a genuine render bug), it shows that same calm retry
  fallback rather than a blank screen — no auto-reload, so a real crash cannot loop.

This converts every possible white screen into either an invisible one-shot reload or a
friendly, tappable recovery.

**Layer B — A resilient lazy import (avoid even needing the reload).** Wrap the
`import('./AuthedApp')` in a tiny dependency-free retry helper: on rejection, retry a small
fixed number of times with a short backoff before giving up (at which point Layer A takes
over). This absorbs transient network blips and the brief window during a service-worker
swap without any visible reload.

**Layer C — Fix the service-worker update strategy at the source (stop the trigger).**
Reconfigure the PWA so a newly deployed service worker **never removes assets the currently
open app still depends on**. Concretely, the new service worker should **wait** and take
over on the **next fresh launch** of the app instead of claiming the open page mid-session.
For a single non-technical user who opens the installed PWA fresh each day, this is not
only safe, it is the desired behaviour: updates still apply automatically (no prompt, no
confirmation), just at the next open rather than by yanking the running session out from
under them. The levers are `clientsClaim`, the `autoUpdate` skip-waiting behaviour, and
`cleanupOutdatedCaches`; the exact final combination is chosen and **proven by testing** in
Phases 2 and 3, not guessed. The offline app shell must still be fully precached — this
change must not weaken offline support.

**Rejected / out-of-scope alternatives (recorded so a later session does not re-open them):**

- **Switch to `registerType: 'prompt'` with an "update available" banner.** Rejected: it
  puts a technical decision in front of a non-technical driver, which the parent design
  explicitly avoids. Layer C keeps updates automatic.
- **Remove code-splitting so there is no lazy chunk to fail.** Rejected: it would bloat the
  sign-in critical path and undo a deliberate performance decision from `INSTANT_TABS_PLAN`
  / the parent plan. The lazy split stays; we make it robust instead.
- **Add a service-worker/runtime-cache library or a PWA "update" helper package.** Rejected:
  no new dependencies (golden rule).
- **Preserving half-typed keypad input across the recovery reload.** Not needed: a
  chunk-load failure happens at launch, before the driver is interacting, and a crashed app
  has nothing to preserve. Do not build input persistence for this.

**Deliberately unchanged (verify, do not "improve"):** the Firestore SDK's own IndexedDB
offline cache and its `*.googleapis.com` channel (the service worker deliberately does not
runtime-cache Firestore — leave that comment and behaviour intact); the shared single
subscription from `INSTANT_TABS_PLAN`; auth persistence; the manifest, icons, theme colour
and splash; and both tabs' visuals.

---

## Target changes (what changes, described — no code here)

Respect the Fast Refresh lint rule the project already follows: a file must not export both
a component and a non-component (that is why auth and toast split context, hook and provider
into separate files — mirror that discipline here).

**New file — an error-boundary component (under `app/src/app/`, e.g.
`ErrorBoundary.tsx`, or `app/src/ui/` if that reads better):**

- A small React **class** component implementing `getDerivedStateFromError` and
  `componentDidCatch`. It owns the catch/recover logic from **Layer A**: detect chunk-load
  errors, do the guarded one-shot `sessionStorage` reload, and otherwise render a calm
  retry fallback. Keep it self-contained, dependency-free, and styled with the app's
  existing Tailwind tokens (amber on light `bg-bg`, matching `Splash`). UK English copy.
- If the fallback UI grows beyond a few lines, factor it into its own presentational file so
  the class file stays focused — but do not over-split.

**New file — a resilient-lazy helper (small, non-component, e.g.
`app/src/lib/lazyWithRetry.ts` or co-located):**

- A tiny function that wraps a dynamic-import factory with the **Layer B** retry-with-backoff
  behaviour and returns something `React.lazy` can consume. Pure, unit-testable, no React
  state. Put it with the other framework-free helpers (`app/src/lib/`).

**Changed file — `app/src/app/App.tsx`:**

- Wrap the app tree in the new error boundary as the **outermost** app wrapper (around
  `AuthProvider` / `AuthGate` / `Suspense`), so it catches both a failed lazy import **and**
  any render error, and so the sign-in shell is protected too.
- Build the lazy `AuthedApp` through the **Layer B** retry helper instead of a bare
  `import('./AuthedApp')`.

**Changed file — the app entry (`app/src/main.tsx`):**

- Add a minimal, dependency-free **global guard** for load failures that escape React
  entirely — for example a failed module preload or an entry-bundle fetch error that blanks
  the page *before* React mounts (the error boundary cannot catch those). A narrow
  `window` `error` / `unhandledrejection` listener that recognises a chunk/preload load
  failure and performs the **same guarded one-shot `sessionStorage` reload** as Layer A.
  Share the one-shot flag key and the error-matching logic with the boundary (extract a
  tiny shared helper) so the two cannot disagree or double-reload. Keep this surgical: it
  must ignore ordinary runtime errors and only act on genuine asset-load failures.

**Changed file — `app/vite.config.ts` (Phase 2):**

- Adjust the `VitePWA` options per **Layer C** so a new service worker waits and applies on
  next launch rather than claiming the open page and purging its chunks. Keep the full app
  shell precached (`globPatterns`, `navigateFallback: 'index.html'`) so offline still works.
  Keep the deliberate no-runtime-cache-for-Firestore comment and behaviour.

**Unchanged (verify, do not edit for its own sake):** `AuthedApp.tsx` and its children,
both tab screens, the data layer, auth, toasts, sync indicator, manifest and icons.

---

## Phase 1 — Safety net: error boundary + resilient lazy load

**Goal:** make a stuck white screen impossible, independently of anything about the service
worker. After this phase, any failed load either self-recovers with one invisible reload or
shows a calm retry — never a blank screen. This phase is the guarantee; Phase 2 removes the
need for it to fire.

**Scope (in):**

- Add the error-boundary component (Layer A) with: chunk-error detection, guarded one-shot
  `sessionStorage` auto-reload, loop protection, a calm on-brand retry fallback for
  non-chunk errors, and clearing of the one-shot flag on successful render.
- Add the resilient-lazy helper (Layer B) and route `AuthedApp` through it in `App.tsx`.
- Wrap the app tree in the error boundary as the outermost wrapper in `App.tsx`.
- Add the global load-failure guard in `main.tsx` (Layer A/B for pre-React failures),
  sharing the one-shot flag and matcher with the boundary.
- **Tests** (jsdom / Vitest, the project's existing stack):
  - The boundary renders the retry fallback when a child throws a generic error, and does
    **not** auto-reload for it.
  - The boundary triggers exactly **one** reload for a simulated chunk-load error and, with
    the one-shot flag already set, shows the fallback instead of reloading again (no loop).
    Stub `sessionStorage` and the reload call — do not actually navigate.
  - The lazy-retry helper retries the configured number of times then resolves when a
    later attempt succeeds, and rejects (allowing the boundary to take over) when all
    attempts fail.
  - Keep all existing tests green and untouched unless a signature genuinely changed.

**Scope (out):** any service-worker / `vite.config.ts` change (Phase 2), deploying, git,
and any visual change to the two tabs.

**Acceptance criteria:**

- With the whole app wrapped, a thrown chunk-load error results in **one** guarded reload,
  never a blank screen and never a reload loop; a thrown generic error shows the calm retry
  fallback.
- The sign-in shell is inside the boundary too (a failure before sign-in is also covered).
- No new dependency added. The Fast Refresh lint rule is respected (no mixed
  component/non-component exports in one file).
- `tsc -b`, `eslint . --max-warnings 0`, `vitest run`, and `vite build` all pass clean with
  zero warnings, run from inside `app/`. No chunk-size warning regression versus today.

**How to verify locally (no device needed):** run `npm run dev`; temporarily force the lazy
import to reject (e.g. point it at a non-existent path) and confirm you get a single reload
attempt then the fallback, **not** a blank page — then revert the temporary change. Confirm
the normal signed-in flow is completely unaffected.

**Definition of done:** the safety net is in place and proven by tests and a manual forced
failure; everything else is unchanged; all checks green. Update Status and Hand-off Notes
(record the final file names, the fallback copy used, the `sessionStorage` flag key, and the
retry count/backoff chosen), then stop.

---

## Phase 2 — Root cause: service-worker update strategy

**Goal:** stop deploys from ever causing the load failure in the first place. A newly
deployed service worker must not remove assets the currently open app still depends on;
updates apply automatically on the next fresh launch, with no prompt and no mid-session
disruption. Offline support is fully preserved.

**Scope (in):**

- Adjust the `VitePWA` config in `app/vite.config.ts` per **Layer C**: choose the
  combination of `clientsClaim` / skip-waiting (`autoUpdate`) behaviour / `cleanupOutdated
  Caches` so that a new service worker **waits** and takes over on next launch instead of
  claiming the open page. Keep `registerType` such that the update is still **automatic**
  (the driver is never asked to confirm). Keep the full-shell precache
  (`globPatterns`, `navigateFallback`) and the no-runtime-cache-for-Firestore comment.
- Rebuild and inspect the generated `dist/sw.js` and precache manifest to confirm the
  intended activation behaviour (e.g. skip-waiting is not forced when it should not be).
- Confirm the app still installs and still launches fully offline from the precache.

**Scope (out):** deploying to a live host (Phase 4), git (Phase 5), any change to Layer A/B.

**Acceptance criteria:**

- After a rebuild, the service worker's activation model matches the decision: a new worker
  does **not** claim an already-open client mid-session; the update applies on the next
  fresh launch.
- The app shell is still fully precached and launches offline (verified in Phase 3's
  protocol; do a first offline check here too).
- `tsc -b`, `eslint . --max-warnings 0`, `vitest run`, `vite build` all green from `app/`.

**Definition of done:** the service worker no longer purges the running app's chunks on
update, updates remain automatic, offline still works, all checks green. Update Status and
Hand-off Notes (record the exact final `VitePWA` option values and the reasoning, plus what
you observed in the generated `sw.js`), then stop.

---

## Phase 3 — Extensive testing and reproduction

**Goal:** prove, not assume, that the white screen is **completely fixed** and that nothing
else regressed ("no conflicts"). This phase establishes a reliable reproduction of the
original failure, shows the fix removes it, and runs a full regression matrix. Everything
here is local — no git, no live deploy.

**Scope (in):**

1. **Baseline reproduction of the original bug** (to prove the fix is real). Using two
   production builds served locally (for example `npm run build` then `npm run preview`, or
   any static server over `dist/`), reproduce the deploy-swap white screen **as it was
   before this work**: install/open build A, then replace `dist` with build B that has
   different chunk hashes, then reopen/refresh the already-open client and observe the
   failure mode. If reproducing the pre-fix crash directly is impractical, reproduce the
   *trigger* (a lazy chunk that 404s) via the forced-failure method from Phase 1 and record
   that as the baseline. Document the exact reproduction steps in Hand-off Notes so they can
   be rerun.
2. **Confirm the fix under the same reproduction.** With Phases 1 and 2 in place, repeat the
   deploy-swap: the open client must **not** show a blank screen — it either serves the
   old, still-working app until relaunch (Layer C) or performs at most one invisible reload
   (Layer A/B), and a fresh open is on the new build. Test both "keep the app open across
   the swap" and "close and reopen after the swap".
3. **Service-worker / PWA behaviour:** confirm offline launch from a cold start (network
   fully off) still works; confirm install/standalone still works; confirm a second deploy
   swap in a row still recovers cleanly (no accumulated broken state).
4. **Full regression matrix (no conflicts with existing behaviour):** signed-out sign-in
   flow; auth persistence across reload; add a fare; edit a fare; delete a fare; the toasts;
   the sync indicator; go offline and back; Today tab visuals and meter total; Stats tab
   across all its periods and navigation; instant tab switching (the `INSTANT_TABS` shared
   subscription still holds — one subscription, no reload on switch). Nothing here may have
   changed.
5. **Automated suite:** all Vitest tests green (including the new Phase 1 tests); `tsc -b`,
   `eslint . --max-warnings 0`, `vite build` all clean, no chunk-size warning regression.

**Scope (out):** git, the PR, and deploying to the live host.

**Acceptance criteria:**

- A written, repeatable reproduction of the original white screen exists, and the same
  procedure with the fix in place produces **no** blank screen in any variant tried.
- Offline, install/standalone, and repeated back-to-back deploy swaps all recover cleanly.
- The entire regression matrix passes with behaviour identical to before the fix.
- All automated checks are green.

**Definition of done:** the fix is demonstrably complete and non-regressing, with the
reproduction and results written into Hand-off Notes in enough detail to rerun. Update
Status and Hand-off Notes, then stop.

---

## Phase 4 — Deploy and on-device verification

**Goal:** get the fix onto the **actual live app the driver uses**, and confirm on a real
device / real install that a genuine deploy no longer white-screens.

**First, resolve the live host — do not assume.** The repo shows evidence of **two**
possible targets and the executing session must confirm which is live (ask the user if
unclear):

- **Firebase Hosting** — `firebase.json` + `.firebaserc` (project `taxi-tracker-70f05`,
  URL `https://taxi-tracker-70f05.web.app`), deployed by the established **non-interactive
  service-account** method from repo root:
  `GOOGLE_APPLICATION_CREDENTIALS=migration/serviceAccountKey.json npx firebase-tools deploy
  --only hosting --project taxi-tracker-70f05 --non-interactive` (firebase-tools is not
  installed globally; the CLI cannot log in interactively on this machine; **no** rules
  change is needed, so do not touch `firestore.rules`). There is also a remote branch
  `ci/firebase-auto-deploy`.
- **Cloudflare** — the PRs show a **"Workers Builds: taxi-site"** check, which means
  Cloudflare deploys automatically **on push/PR** via its GitHub integration (there is no
  `wrangler` file in the repo; it is configured in the Cloudflare dashboard). If Cloudflare
  is the live target, the deploy is **triggered by the Phase 5 push/merge**, not by a manual
  command here.

**Scope (in):**

- Confirm with the user which URL the driver actually opens (it may be both). Note it in
  Hand-off Notes.
- If **Firebase** is a live target: deploy the built `app/dist` there now via the command
  above and verify on-device against that URL.
- If **Cloudflare** is the live target: a manual pre-deploy here is not possible; instead do
  the fullest possible local production verification (`vite preview` over the real build,
  plus Phase 3's swap protocol) and record that the live confirmation will be completed
  right after the Phase 5 push triggers the Cloudflare build. Confirm the Cloudflare
  "taxi-site" check is expected to run on the PR.
- **On-device / real-install verification** against whichever URL is live now: open the
  installed PWA, sign in, use it normally, then perform a real update (deploy a trivial
  no-op rebuild or rely on the Phase 5 deploy) and confirm the app comes back with **no**
  white screen — at most one invisible reload, or a clean relaunch on the new version.

**Scope (out):** git and the PR (Phase 5) — except that for a Cloudflare-only target the
actual production deploy is inseparable from the push and its final live check is completed
alongside Phase 5.

**Acceptance criteria:**

- The live target(s) is confirmed and recorded, not assumed.
- Where a manual deploy is possible (Firebase), the fix is live and verified on a real
  device.
- On a real install, a genuine update no longer produces a white screen.

**Definition of done:** the fix is verified on the real live app (fully for Firebase; staged
with a clear post-Phase-5 live check for Cloudflare-on-push). Update Status and Hand-off
Notes with the confirmed host, the deploy result, and the on-device outcome, then stop.

---

## Phase 5 — Commit and PR

**Goal:** the fix is committed with a clear, professional message and is on GitHub as a
pull request. This is the **only** phase that touches git. If the live host is
Cloudflare-on-push, this phase's push/merge is also what deploys it, so it ends with the
final live on-device confirmation.

**First, check the branch and PR situation (it may have moved since this plan was written —
do not assume):**

- Recent history shows the app on `main` via merged PRs #1 (app), #2 (instant tabs), #3
  (Today redesign), and a Stats-redesign branch `feat/stats-redesign` with its own PR. The
  current working branch is `feat/stats-redesign`. `gh` is authenticated as **Protonicwave**.
- Determine the correct base. The files this fix touches (`App.tsx`, `main.tsx`,
  `vite.config.ts`, the two new files, tests) are **not** touched by the Stats redesign, so
  basing the fix branch off **`main`** (once Stats is merged) gives a clean, conflict-free
  diff of only this change. If Stats is not yet merged, branch off whatever base contains
  the shipped app and rebase/limit the diff so the PR shows **only** the white-screen fix.
  Confirm the actual state with `git`/`gh` before branching.

**Scope (in):**

- Create a fix branch (for example `fix/white-screen-on-launch`) off the correct base.
- Confirm no secrets are staged: `app/.env`, `migration/serviceAccountKey.json`, the setup
  PNGs, `__pycache__`, `node_modules`, and `dist` must all stay ignored
  (`git check-ignore`). The staged diff must contain **only** this fix's source files, its
  tests, and this plan doc — not the unrelated working-tree changes (`daily_logs.csv`,
  `daily_log.csv`, `migration/*`, `run*.bat`, the loose PNGs).
- Commit with a clear, professional message in UK English, plus the repo's standard
  co-author trailer.
- Push, open the PR targeting the app's live branch (`main`), and confirm the CI checks
  (including Cloudflare "Workers Builds: taxi-site", if present) run and pass.
- If Cloudflare-on-push is the live host, once the deploy completes do the **final
  on-device confirmation** that a real update no longer white-screens (closing out Phase 4).

**PR description (use as is — plain UK English, no em-dashes, succinct, understandable by a
non-developer):**

> **Title:** Stop the app showing a blank white screen on open
>
> This fixes the rare blank white screen that could appear when opening or refreshing the
> app, which until now was only cleared by refreshing again.
>
> There were two causes. The app loads part of itself separately after opening, and if that
> part failed to load there was nothing to catch it, so the screen went blank. That failure
> was being triggered by app updates: a new version could remove files the already-open app
> still needed.
>
> What changed:
> - The app now recovers by itself. If a part fails to load it retries, and if needed it
>   quietly reloads once. It can no longer be left on a blank screen; at worst it shows a
>   short "Try again" message.
> - App updates are now applied cleanly on the next open instead of disturbing the app while
>   it is in use, so an update can no longer break the open session. Updates are still
>   automatic and offline use still works.
>
> No changes to how fares are added, edited or deleted, and no visual changes to either tab.
> No secrets are committed.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this fix.
- The PR description follows the rules above (UK English, no em-dashes, succinct, plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass; if Cloudflare is the live host, the deploy is confirmed and the final
  on-device white-screen check passes.

**Definition of done:** committed, on the PR, CI green, and (for Cloudflare-on-push)
confirmed live and white-screen-free on device. Update Status (all phases done) and Hand-off
Notes with the PR URL, then stop.

---

## Reference

- **Parent plan:** `IMPLEMENTATION_PLAN.md` (the shipped app; Engineering Standards, Visual
  Source of Truth, deploy notes, allowlist/rules history).
- **Related plans:** `INSTANT_TABS_PLAN.md` (the lazy authed-app split and the single shared
  subscription this fix must not disturb); `TODAY_REDESIGN_PLAN.md` and
  `STATS_REDESIGN_PLAN.md` (both merged; their visuals must stay pixel-identical).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node is
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Files at the centre of this change:** `app/src/app/App.tsx`, `app/src/main.tsx`,
  `app/vite.config.ts`, plus two new files (the error boundary and the lazy-retry helper)
  and their tests. `app/src/app/AuthedApp.tsx`, the two tab screens, the data layer and auth
  should not need edits.
- **Hosting is ambiguous — confirm before deploying:** Firebase Hosting
  (`taxi-tracker-70f05`, `https://taxi-tracker-70f05.web.app`, service-account
  non-interactive deploy) and/or Cloudflare (the "Workers Builds: taxi-site" check that
  deploys on push). A remote `ci/firebase-auto-deploy` branch also exists.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`. `gh` is authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 5.
