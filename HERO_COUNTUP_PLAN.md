# Takings Hero — Load Count-Up Implementation Plan

A focused plan to make each amber takings hero **count up to its total the first time it is
seen**, turning the launch flash of `£0` into a deliberate reveal. It covers **both tabs**: the
Today meter and the Stats total (with its three KPI tiles). The reveal fires **once per hero per
app open** and never on a mere tab switch. Each phase is executed in a **separate chat session**.
This document is the single source of truth for progress and hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`), the instant-tabs work
(`INSTANT_TABS_PLAN.md`, the single shared Firestore subscription lifted above the tabs), the
Today redesign (`TODAY_REDESIGN_PLAN.md`) and the Stats redesign (`STATS_REDESIGN_PLAN.md`). Read
those for background if you are new to the project.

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
4. Open the approved mockup, `docs/today-countup-mockup.html`, in a browser. Turn on **Slow
   load**, hit **Replay open**, and switch between the **Today** and **Stats** tabs. That is the
   exact target behaviour. Match it, relative to the codebase.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with anything
   the next session needs (decisions, deviations, gotchas, final names), and save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- Change **only** the animation of the takings figures on first appearance. Do not change how
  data is stored, added, edited or deleted; amounts stay in **pounds** in Firestore, formatted by
  the existing helpers.
- Do **not** disturb the single shared Firestore subscription (the instant-tabs work). Tab
  switching must stay instant.
- The reveal must fire **once per hero per app open**, never on a tab switch. This is the whole
  point of the "played once" guard living **above** the tabs.
- Keep every existing motion working: the 420ms on-change tick when a fare is added (Today) and
  when the period changes (Stats). Pennies already count live; keep it that way.
- **Reduced motion must snap** straight to the final figure with no animation. This is
  non-negotiable and already the hook's contract.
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
| 1 | The reveal engine (count-up hook + once-per-open guard) | **DONE** |
| 2 | Today hero reveal (dim load, settle, glow bloom, sweep) | **DONE** |
| 3 | Stats hero + KPI tiles reveal (settle, static glow) | **DONE** |
| 4 | Verify both tabs against the mockup | **DONE** |
| 5 | Commit and PR | **DONE** |

**Last updated:** 2026-07-21 (Phase 5 done; all phases complete — PR #12 opened, CI green).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 5 — done (2026-07-21). All phases complete.** The count-up change is
committed and open as a pull request with CI green.

- **PR:** https://github.com/Protonicwave/taxi-tracker/pull/12 — "Count the
  takings up when the app opens", base `main`, head `feat/hero-countup`,
  mergeable. Both CI checks pass (`build_and_preview` 42s, `Deploy Preview` 11s).
- **Base decision:** the working branch `feat/today-entry-cards` (tip `7f5013e`)
  was **already merged into `origin/main`** (PR #11, merge `fec3059`), and
  `git diff origin/main..7f5013e` was empty. So `origin/main` is the correct base
  containing the shipped app; branched `feat/hero-countup` off `origin/main` and
  carried the working-tree count-up changes over cleanly (no conflict).
- **Commit `28f85ac`:** exactly **11 files**, 1603 insertions / 44 deletions —
  `useCountUp.ts`, `reveal-context.ts`, `RevealProvider.tsx`, `useCountUp.test.tsx`,
  `AuthedApp.tsx`, `Meter.tsx`, `TodayScreen.tsx`, `StatsScreen.tsx`, `index.css`,
  `docs/today-countup-mockup.html`, `HERO_COUNTUP_PLAN.md`. UK English message
  with the standard co-author trailer.
- **Excluded as required (left in the working tree, not committed):**
  `daily_logs.csv`, `daily_log.csv`, `migration/package.json`,
  `migration/import-new.mjs`, `migration/package-lock.json`, `run.bat`,
  `run-prod.bat`, and the loose PNGs (`circle.PNG`, `error.PNG`, `icon.jpeg`,
  `table.PNG`, `timing.PNG`). `git diff origin/main...HEAD` confirmed only the 11
  count-up files are in the PR.
- **Secrets verified ignored:** `git check-ignore` returned both `app/.env` and
  `migration/serviceAccountKey.json`.
- **Local checks before commit (from `app/`):** `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` (60 passed, 11 files), `vite build` — all green, zero warnings.
  `AuthedApp` chunk **104.81 kB** (unchanged from Phases 3/4; no regression).

**Phase 4 — done (2026-07-21).** Both reveals verified and faithful; no
regression. Confirmed working on the real app by the user after we resolved two
**environment** gotchas (neither a code bug).

- **Automated checks (from `app/`):** `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` (60 passed, 11 files), `vite build` — all green, zero warnings.
  `AuthedApp` chunk **104.81 kB** (unchanged from Phase 3). No regression.
- **Code-vs-mockup audit (line by line against `docs/today-countup-mockup.html`):**
  every value matches. Reveal `1050ms` ease-out-expo `1−2^(−10p)` and tick `420ms`
  ease-out-cubic (hook); Today dim rules (digits `amber 40%→muted @ .5`, glow
  `.16 animation:none`, label muted, strip `.4`), `hero-arrive` (`.985→1`,
  `.9→1`, 620ms) and `glow-bloom` (`.16→1.1→.6`, scale `.9→1.05→1`, 900ms then
  breathing resumes); Stats reuses `hero-arrive` (settle only, static glow) +
  `chip-fade` (`--duration-base`=220ms, 520ms delay). Reduced-motion guard is
  **unlayered**, so it beats the component-layer reveals (`animation/transition:
  none !important`). Once-per-open guard (`RevealProvider` Set above the tabs)
  intact; two triggers correct (Today loading→ready, Stats first-mount-ready).
- **Live confirmation:** user ran the preview build and confirmed "it's working"
  — the heroes count up to their real totals on first open. `useCountUp` was
  additionally **proven not to stick at 0** via a throwaway repro test (reveal
  fires while total is still 0, then the real total lands, both while mounted and
  across a remount → recovers to the true value every time); the repro file was
  deleted after.
- **Two environment gotchas we hit while verifying (record for future testers —
  NOT bugs, no fix made):**
  1. **Cold Firestore cache shows £0 on a fresh origin.** `onSnapshot` (with
     `includeMetadataChanges`) flips `status` to `ready` on the **first (cache)
     snapshot**, which on a brand-new origin is **empty** → every figure computes
     to £0 until the server round-trip lands, after which it ticks/snaps to the
     real total. A refresh (now warm cache) shows the true value instantly. This
     is inherent offline-first behaviour; the app showed a flat £0 here before the
     count-up too. Only the *first ever* load on a new origin/device is affected.
  2. **Stale service worker serves an old build.** The PWA uses
     `registerType:'autoUpdate'` with `skipWaiting:false` + `clientsClaim:false`
     (the white-screen-fix design), so a new SW **waits** and only takes over on a
     fresh launch — a previously-visited preview origin keeps serving its old
     precached assets until all tabs close/reopen (or DevTools → Application →
     Service Workers → "Update on reload"). **Testing tip:** run the preview on a
     **fresh port** (`vite preview --port <new>`) to guarantee no old SW; the
     trade-off is a cold Firestore cache (gotcha 1) on that origin's first paint.
- **For Phase 5 (commit + PR):** the working branch is `feat/today-entry-cards`.
  Keep the staged diff to **only** the count-up change — `useCountUp.ts`,
  `reveal-context.ts`, `RevealProvider.tsx`, `AuthedApp.tsx`, `Meter.tsx`,
  `TodayScreen.tsx`, `StatsScreen.tsx`, `index.css`, `useCountUp.test.tsx`, the
  mockup `docs/today-countup-mockup.html`, and this plan doc. Do **not** commit
  the loose working-tree files listed in Phase 5 (CSVs, `migration/*`, `run*.bat`,
  the PNGs). Verify `app/.env` + `migration/serviceAccountKey.json` stay ignored.
  Branch off the base containing the shipped app as a clean `feat/hero-countup`,
  target `main`, use the PR copy in Phase 5 verbatim.

**Phase 3 — done (2026-07-21).** The Stats total and its three KPI tiles now
count up from `0` the first time Stats is opened; the hero card settles, the glow
stays static (no bloom), and the comparison chip fades in. Fires once per open;
period switching still ticks. Today is untouched.

- **All four figures wired to the hook's intro** in `StatsScreen.tsx`:
  `TakingsHero` uses key `stats-total`; each `Kpi` takes a new **`revealKey`
  prop** (`stats-trips`, `stats-avg`, `stats-best`). All pass `enabled: true`
  because `StatsBody` only mounts once `status === 'ready'` (the loading gate is
  the `"Working out your figures…"` branch), so first mount **is** the ready
  trigger — no `loading` prop needed here, unlike the Today `Meter`. On the
  `loading → ready` transition `StatsBody` mounts fresh and all four sweep from 0
  together.
- **`owesReveal` captured once at mount** in `TakingsHero` with
  `useState(() => revealStore !== null && !revealStore.has('stats-total'))` —
  same pattern as Phase 2's `Meter`, read from the same `RevealContext`. On first
  open it is `true` (store empty) so the card gets `.arrive` and the chip wrapper
  gets `.stats-cmp-reveal`; on a remount after the reveal (tab switch back to
  Stats) the store holds the key so it is `false` and the card just rests — no
  settle, no chip fade, no replay. `.arrive` uses `hero-arrive … both`, so it
  **holds** the settled state and is safe to keep applied.
- **Only the hero owns `owesReveal`.** The KPI tiles do **not** need the settle
  (only the hero card settles per the plan), so they carry no `.arrive` — just
  the count-up. Each tile's own `useCountUp` intro independently reads the store
  and marks its own key, matching `TakingsHero`'s capture on the shared first
  mount.
- **CSS (two additions to `@layer components` in `index.css`):**
  `.stats-hero.arrive` **reuses** the existing shared `hero-arrive` keyframe
  (`620ms var(--ease-standard) both`) — did **not** redefine it (Phase 2's note).
  New `.stats-cmp-reveal` + **`chip-fade`** keyframe fades the comparison wrapper
  in: `chip-fade var(--duration-base) var(--ease-standard) 520ms both` — `both`
  holds it at opacity 0 through the 520ms delay (mockup used a delayed opacity
  transition; a delayed `both` animation is the same effect and snaps cleanly
  under the guard). `var(--duration-base)` = 220ms = the mockup's `--base`. No
  raw hex; the Stats glow (`.stats-hero-glow`) is untouched and stays static.
- **Reduced motion:** both new animations sit under the global unlayered
  reduced-motion guard (`animation: none !important`), which beats the
  component-layer rules → card and chip simply appear at their final state; the
  hook already snaps the figures. No inline opacity is set, so with the animation
  disabled the chip's default opacity is `1` (visible), which is correct.
- **No test changes.** There are **no** Stats test files, and no other test
  mounts `StatsScreen`, so nothing needed touching. Even a hypothetical test that
  mounted it without a `RevealProvider` would be fine: `revealStore` is `null` →
  `owesReveal`/intro inert → figures show immediately (same reason Today's tests
  stayed green). The hook's own intro tests (Phase 1, 6 tests) cover the reveal
  mechanics.
- **Checks (from `app/`):** `tsc -b`, `eslint . --max-warnings 0`, `vitest run`
  (60 passed), `vite build` all green, zero warnings. `AuthedApp` chunk
  **104.81 kB** (Phase 2 was 104.56 kB; +0.25 kB is this feature's own wiring).
  Did **not** drive a live browser — the CSS is lifted from the mockup's Stats
  hero and the logic mirrors its `revealStats()`; the full run-through (first
  open sweep, tab-switch no-replay, period-change tick, reduce-motion snap) is
  **Phase 4's** dedicated job.
- **For Phase 4:** verify the Stats reveal against `docs/today-countup-mockup.html`
  — first Stats open counts total + 3 tiles up from 0 together, card settles,
  glow stays static, chip fades in ~half a second later; returning to Stats never
  replays; Week/Month/Year still ticks the quicker 420ms change; OS reduce-motion
  snaps everything. Both tabs, both triggers, no regression.

**Phase 2 — done (2026-07-21).** The Today meter now dims while loading and, the
moment the day's figures land, settles + blooms + sweeps `0 → total` (pennies
live), once per open. Stats is untouched (Phase 3).

- **`Meter` gained a `loading` prop.** `TodayScreen` passes
  `loading={status !== 'ready'}` (so both `loading` and `error` render the dim,
  quiet hero rather than a bold £0; the trip list still carries the error copy).
  The reveal is enabled on `!loading`, i.e. it fires on the `loading → ready`
  transition — the intended trigger.
- **Reveal chrome is gated by `owesReveal`, captured once at mount** with
  `useState(() => revealStore !== null && !revealStore.has('today-total'))`.
  This mirrors exactly the condition `useCountUp` uses to play the sweep, and is
  read from the same `RevealContext` store. On the cold-open mount it is `true`
  (store empty) so the chrome rides the sweep; on a **remount after the reveal**
  (tab switch back to Today) the store already holds the key, so it is `false`
  and the card just rests — **no dim wake-up, no bloom, no replay**. The classes
  (`arrive` on `.meter-card`, `bloom` on `.meter-glow`) are applied when
  `owesReveal && !loading` and **kept on**: `hero-arrive … both` holds the
  settled state and `glow-bloom … , meter-breathe … 900ms infinite, meter-drift
  … 900ms infinite` resumes the breathing after the bloom, so there is no
  remove-class jump.
- **CSS lifted verbatim from the mockup** into `@layer components`
  (`app/src/styles/index.css`, after `.meter-symbol`): dim rules
  (`.meter-card.is-loading …` on digits / label / strip / glow), the shared
  **`hero-arrive`** keyframe (Phase 3's Stats hero reuses it — do **not**
  redefine it), and **`glow-bloom`**. `var(--ease)` in the mockup maps to the
  app's `var(--ease-standard)` (identical cubic-bezier). No raw hex; all under
  the existing global reduced-motion guard, which is **unlayered** and so beats
  these component-layer animations with `animation: none !important` → snaps.
- **Label colour moved off the `text-amber` utility onto a `.meter-label`
  component class.** Why: Tailwind's `utilities` layer wins over `components`, so
  a component-layer dim rule could never override a `text-amber` utility on the
  label. With the base colour now a component class, `.meter-card.is-loading
  .meter-label` (higher specificity, same layer) wins. The figure
  (`.meter-digits`) and strip already had no colour utility, so they only needed
  the new `.meter-strip` hook class on the trip-count wrapper. Non-loading
  appearance is unchanged (both resolve to `--color-amber`).
- **Dim is a static state, not an animation** (colour + opacity), so it holds
  identically under reduced motion and simply clears when `.is-loading` is
  removed on ready — a snap, exactly as required.
- **No test changes needed.** `TodayScreen.test.tsx` mounts **no**
  `RevealProvider`, so `revealStore` is `null`, `owesReveal`/the hook's intro are
  inert, and the meter shows its figure immediately on first render — the
  existing assertions (`20.50`, loading/error states) hold. This is the same
  reason Phase 1's screen tests stayed green. The hook's own intro tests
  (Phase 1, 6 tests) already cover the reveal mechanics.
- **Checks (from `app/`):** `tsc -b`, `eslint . --max-warnings 0`, `vitest run`
  (60 passed), `vite build` all green, zero warnings. `AuthedApp` chunk
  **104.56 kB** (Phase 1 was 104.15 kB; +0.41 kB is this feature's own CSS +
  component logic, not bloat). Did **not** drive a live browser here — the CSS is
  lifted verbatim from `docs/today-countup-mockup.html` and the logic mirrors its
  `revealToday()`; the full run-through (Slow load, tab-switch no-replay, add-a-
  fare tick, OS reduce-motion) is **Phase 4's** dedicated job.
- **For Phase 3:** reuse the existing `hero-arrive` keyframe on `.stats-hero`
  (settle only, **no** `glow-bloom`, glow stays the static wash). Follow the same
  `owesReveal`-captured-at-mount pattern per figure so returning to Stats never
  replays; the Stats hero mounts with `enabled: true` (ready body), so its
  `owesReveal` capture at first mount is what gates the settle + chip fade.

**Phase 1 — done (2026-07-21).** The reveal engine and once-per-open guard exist,
are tested, and the app is visually unchanged. No hero is wired yet.

- **Guard vehicle:** a context store, as recommended (not a module-level `Set`). New
  files `app/src/ui/reveal-context.ts` (the `RevealContext` + `RevealStore` interface)
  and `app/src/ui/RevealProvider.tsx` (holds a `Set` behind a stable ref handle,
  `{ has, mark }`). Mounted in `AuthedApp.tsx` **inside** `TransactionsProvider`,
  wrapping the tab-switch `<div>` **and** the `TabBar`. So it sits above the tab
  remount (survives Today↔Stats switches) and resets on a fresh open / sign-out
  (provider unmounts). This was the only edit to `AuthedApp.tsx`; no visible change.
- **Hook API:** `useCountUp(target, intro?)`. `intro` is
  `{ key: string; enabled: boolean }` (exported type `CountUpIntro`). Without `intro`
  behaviour is byte-for-byte as before (value on first render, 420ms ease-out-cubic
  tick on change, reduced-motion snap, live pennies). With `intro`, the first time
  `enabled` is true for a key the `RevealContext` store has not recorded, it sweeps
  `0 → target` over **1050ms ease-out expo** (`p => 1 - 2^(-10p)`), then `mark`s the
  key so it never replays this session (including across a remount). Timing/easing
  live in the hook (JS), lifted from the mockup's `REVEAL`/`CHANGE`.
- **Both triggers already handled by the same hook:** Today's *loading→ready* path —
  mount with `enabled:false`, target 0 (starts dim at 0, no animation), then
  `enabled:true` + real total flips it into the reveal. Stats' *first-mount-ready*
  path — mounts with `enabled:true` and reveals from 0 immediately. Phase 2/3 just
  pass the right `key` + `enabled` and add the CSS chrome.
- **`owesReveal`** (a figure with an unrecorded intro key) makes the hook's initial
  `useState`/`previous` start at **0** rather than `target`, so the sweep has
  somewhere to come from and there is no first-paint flash of the final value.
- **No provider above it = intro inert.** `useContext(RevealContext)` is `null`
  without a `RevealProvider`, so `owesReveal` is false and the hook is exactly
  today's. This is why the existing `Meter`/`Stats`/`TodayScreen` tests (which don't
  mount the provider) stayed green with zero changes.
- **Tests:** `app/src/ui/useCountUp.test.tsx`, 6 tests. Covers reveal-plays-once
  (from 0, reveal timing — asserts it is *still short* of the total at 420ms to
  distinguish the 1050ms reveal from the 420ms tick), no-replay-after-recorded
  (across a real child remount while the provider stays mounted), loading→ready
  trigger, on-change-tick-still-works, and reduced-motion-snaps (both reveal and
  tick). **Testing gotcha & approach chosen:** jsdom does not drive `rAF`, so the
  test stubs `requestAnimationFrame` into a manual queue and steps it with an
  `advance(dt)` helper — note the **first** flushed frame only sets `start`
  (progress 0), so tests `advance(0)` to prime before stepping. Reduced-motion tests
  stub `window.matchMedia` to return `matches:true`; other tests leave it undefined
  so the guard reads false and animation runs. (The plan's alternative — forcing the
  whole env to reduce-motion — was not needed; per-test control is cleaner.)
- **Checks:** from `app/`, `tsc -b`, `eslint . --max-warnings 0`, `vitest run`
  (60 passed), `vite build` all green, zero warnings. `AuthedApp` chunk 104.15 kB —
  no chunk-size regression. Did not run `npm run dev`: nothing consumes the intro, so
  the running app is provably unchanged (verified by build + the untouched screen
  tests).
- **Minor gotcha for Phase 2/3:** callers must pass a **stable-enough** `intro`
  object each render is fine — the hook depends on the primitive `intro.key` /
  `intro.enabled`, not the object identity, so a fresh `{ key, enabled }` literal per
  render does not re-trigger anything.

---

## Design intent & non-negotiables

**The problem being fixed.** On launch the Today meter paints a hard `£0.00`, then jumps to the
real total the instant Firestore's cache resolves. It reads like a glitch ("you have nothing…
oh, wait"). The Stats total has the opposite gap: it is gated behind "Working out your figures…"
so it never flashes zero, but it just *appears* at the final number with no life at all. The user
wants both heroes to **count up to their figure the first time they are seen**, as a small,
premium "here's your day" moment.

**The chosen answer (from the mockup).**

- **First appearance, per hero:** the figure sweeps from `0` up to its total over about **one
  second**, ease-out, with the **pennies counting live** the whole way. This is a longer, more
  deliberate motion than the existing on-change tick.
- **Today** additionally has chrome, because it is the live, breathing hero: while loading it
  shows a **soft, dim `£0`** (never a hard black zero); the moment data lands the **card settles**
  (a tiny scale and opacity) and the amber **glow blooms** once before resuming its breathing,
  while the number sweeps.
- **Stats** is the **calmer sibling**: on first appearance its card **settles** the same way, but
  its glow stays **static** (no bloom) so Today remains the one animated hero. Its **three KPI
  tiles** (Trips, Avg / day, Best day) count up alongside the total. The comparison chip fades in.
- **Fires once per hero per app open.** After the reveal, switching tabs shows the numbers
  **instantly** with no repeat animation. Because each screen unmounts and remounts on a tab
  switch, the "already played" flag must live **above** the tabs so it survives.
- **After the reveal, the existing quicker tick stands:** adding a fare still ticks the Today
  total (about 420ms), and changing the Stats period still ticks the total and tiles from the
  figure shown to the new one. Those are unchanged.

**Two different triggers (important):**

- **Today** reveals on the **loading → ready** transition (the meter is always on screen).
- **Stats** reveals on **first mount with ready data** (its hero only exists once data is ready,
  and the user reaches it by tapping the tab, by which point data is usually already ready).

**Explicitly out of scope:** animating on a change that happened *while the user was on the other
tab*. On returning to a tab after the reveal has played, the current figure is shown immediately
with no tick. Motion marks a first sight or an in-view change, never plain navigation. This
matches the mockup and keeps tab switching feeling instant.

**Non-negotiable (must survive unchanged):** the shared subscription and instant tabs; the data
layer and all add / edit / delete behaviour; the on-change tick for added fares and period
changes; live pennies; reduced-motion snapping to the final value; all existing tests.

---

## Visual source of truth

`docs/today-countup-mockup.html`. It uses the app's real tokens and mirrors both heroes. The
exact target values to lift:

- **Reveal count-up:** duration about **1050ms**, easing **ease-out expo**
  (`p => 1 - 2^(-10p)`), counting from `0` to the total, pennies live.
- **On-change tick (already exists, keep):** about **420ms**, ease-out cubic, from the shown
  figure to the new one.
- **Today loading (dim):** the figure sits at roughly 40% amber-toward-muted and 50% opacity, the
  label muted, the strip at 40% opacity, and the glow at about 16% opacity with its breathing
  paused.
- **Today reveal chrome:** card `hero-arrive` (scale `.985 → 1`, opacity `.9 → 1`, about 620ms);
  glow `glow-bloom` (opacity `.16 → 1.1 → .6`, a slight scale, about 900ms) then breathing
  resumes.
- **Stats reveal chrome:** the same `hero-arrive` card settle only; the glow is the existing
  **static** wash (no bloom). Comparison chip fades in shortly after.
- All of the above sit under the existing global **reduced-motion** guard, which disables every
  animation and transition.

---

## How it works today (the starting point)

Read the real files before touching them; this is the current behaviour to build on, not to fight.

- **`app/src/ui/useCountUp.ts`** — `useCountUp(target)` shows the real value **immediately on
  first render** (`useState(target)`), and only animates **on a later change**, over 420ms
  ease-out cubic, returning a raw number the caller formats. Reduced motion snaps. Because it
  returns a number formatted every frame, **pennies already count live**. This hook is the thing
  to extend.
- **`app/src/ui/Meter.tsx`** (Today hero) — `formatAmount(useCountUp(amount))`. It is rendered by
  `TodayScreen` with **no loading gate**, so during loading `amount` is `0` and it paints a hard
  `£0`; when data lands it animates `0 → total`. It has a `.meter-glow` that breathes.
- **`app/src/features/stats/StatsScreen.tsx`** — the `TakingsHero` and each `Kpi` use
  `useCountUp`, but the whole body is **gated behind `status === 'ready'`** ("Working out your
  figures…"). So on first view the hero mounts with the final value and shows it with **no
  animation**; period changes animate (a real change). Its `.stats-hero-glow` is **static**.
- **`app/src/app/AuthedApp.tsx`** — renders `{tab === 'today' ? <TodayScreen /> : <StatsScreen />}`
  inside `TransactionsProvider`. So **switching tabs unmounts and remounts** the screen (and its
  hero), while `TransactionsProvider` stays mounted. This is exactly why the "played once" guard
  must live in the provider layer, above the tab switch.
- **`app/src/data/transactions.ts`** — `useTransactions()` exposes `status`
  (`'loading' | 'ready' | 'error'`) and the live data. This `status` is the reveal trigger.
- **`app/src/styles/index.css`** — holds `.meter-card`, `.meter-glow` (with `meter-breathe` /
  `meter-drift` keyframes), `.stats-hero`, `.stats-hero-glow` (static), the motion tokens
  (`--ease-standard`, `--ease-spring`, `--duration-*`) and the global reduced-motion guard.

---

## What changes, by zone (no code here)

**Zone 1 — the count-up hook (`app/src/ui/useCountUp.ts`) and a once-per-open guard.**

- Add an **opt-in intro** to the hook: an optional config carrying (a) a **key** unique to that
  figure and (b) an **enabled** signal meaning "the data is now ready to reveal". The first time a
  figure is enabled and its key has **not** yet been recorded this session, the hook plays the
  **reveal** count-up (about 1050ms, ease-out expo) from `0` to the target and **records the key**.
  Thereafter that figure behaves exactly as today: value shown immediately on mount, and the
  existing 420ms tick on a real change. When the intro is not applicable, nothing about today's
  behaviour changes.
- The **guard** is a session-scoped store of "keys already revealed" that **survives tab remounts**
  and **resets on a fresh app open**. Recommended vehicle: a `Set` held in a ref and exposed via a
  small context mounted **above the tab switch** (inside or beside `TransactionsProvider`, which
  already sits there). A module-level `Set` is acceptable if the team accepts "resets only on
  reload"; whichever is chosen, record it in Hand-off Notes. The hook reads and marks keys through
  this store.
- Reduced motion still snaps to the final value for both the intro and the tick.
- **Keys are per figure**, so a shared reveal does not let one figure "use up" the flag for the
  others: e.g. `today-total`, `stats-total`, `stats-trips`, `stats-avg`, `stats-best`.

**Zone 2 — Today hero (`app/src/ui/Meter.tsx`, `app/src/features/trips/TodayScreen.tsx`).**

- `Meter` learns whether data is **loading** vs **ready** (pass the `status`, or a derived
  boolean, from `TodayScreen`). While loading it wears the **dim** state; it uses the hook's intro
  path with key `today-total`, enabled on `ready`; and on the reveal it applies the **card
  settle** and **glow bloom** classes for one animation cycle.
- `TodayScreen` passes the needed `status` to `Meter`. The section heading, entry count, console,
  keypad, trip list and all add / edit / delete logic are **unchanged**.

**Zone 3 — Stats hero + tiles (`app/src/features/stats/StatsScreen.tsx`).**

- `TakingsHero` uses the intro path with key `stats-total`, enabled when it renders (data ready),
  and applies the **card settle** class (no glow bloom; the static glow stays). The three `Kpi`
  tiles use the intro path with their own keys, enabled together with the hero, so they count up
  as one. The comparison chip fades in shortly after the sweep starts.
- Period switching keeps the existing quicker tick from the shown figure to the new one. The
  segmented control, period nav, ledger and all Stats maths are **unchanged**.

**Zone 4 — styles (`app/src/styles/index.css`).**

- Add a shared **`hero-arrive`** keyframe and an `.arrive` usage applied to both `.meter-card` and
  `.stats-hero`. Add the Today-only **dim loading** rules on `.meter-card` (dim figure, muted
  label, dim strip, glow at low opacity with breathing paused) and the **`glow-bloom`** keyframe
  with a `.meter-glow` bloom class that resumes breathing afterwards. Stats reuses `hero-arrive`
  only. Optionally add reveal-timing tokens for consistency; the count-up duration and easing live
  in the hook (JavaScript), not CSS. No new dependency, no raw hex. Everything stays under the
  existing reduced-motion guard.

**Zone 5 — tests.**

- Extend the hook's tests to cover the intro: plays once from `0` with reveal timing when enabled;
  does **not** replay after the key is recorded (including across a remount); the normal on-change
  tick still works; reduced motion snaps.
- Keep `TodayScreen` and Stats tests green. **Gotcha:** those tests currently read the figure
  immediately because today's hook shows the target on first render. With the reveal, a ready hero
  animates from `0` via `requestAnimationFrame`, which does not auto-run in jsdom. Ensure the test
  environment treats **reduced motion as reduce** (so the hook snaps to the final value and the
  assertions hold), or advance the animation in the test. Record the approach chosen.

**Unchanged (verify, do not edit for its own sake):** the data layer and subscription, auth,
toasts, the sync indicator, the input console, the keypad, `amount.ts`, `todaySelection.ts`,
`statsSelection.ts`, the trip list, the edit sheet, the period nav, the ledger, the manifest and
icons.

---

## Phase 1 — The reveal engine (count-up hook + once-per-open guard)

**Goal:** the count-up hook gains an opt-in one-time **intro** reveal (from `0`, about 1050ms,
ease-out expo), gated by a **once-per-open** guard that survives tab remounts and resets per app
open. Existing behaviour (immediate on mount, 420ms on-change tick, reduced-motion snap, live
pennies) is untouched. **No hero is wired to it yet and there is no visible change** — this phase
is the tested foundation only. No git, no deploy.

**Scope (in):**

- Extend `app/src/ui/useCountUp.ts` (Zone 1) with the intro config (key + enabled) and the reveal
  timing/easing, keeping the current path as the default.
- Add the session-scoped "played keys" store above the tabs (Zone 1) and the means for the hook to
  read and mark keys. Decide and record the vehicle (provider context ref vs module-level `Set`).
- Add or extend the hook's unit tests (Zone 5) for all four behaviours listed there.

**Scope (out):** any change to `Meter`, `TodayScreen`, `StatsScreen`, or `index.css`; any visible
change; git; deploy.

**Acceptance criteria:**

- The hook supports an opt-in intro that plays **once** from `0` with the reveal timing when first
  enabled for a key, and never again for that key this session, including after a simulated
  remount. Without the intro config, behaviour is byte-for-byte today's.
- Reduced motion snaps to the final value for both intro and tick.
- Unit tests cover: intro-plays-once, no-replay-after-recorded, on-change-tick-still-works,
  reduced-motion-snaps. All green.
- `tsc -b`, `eslint . --max-warnings 0`, `vitest run`, `vite build` all pass clean with zero
  warnings from inside `app/`. No chunk-size regression. The running app looks identical.

**How to verify:** the test suite proves the hook; `vite build` and `npm run dev` confirm the app
is visually unchanged (nothing consumes the intro yet).

**Definition of done:** the engine and guard exist and are tested, the app is visually unchanged,
all checks green. Update Status and Hand-off Notes (record the guard vehicle, the hook's intro
API shape, and any deviation), then stop.

---

## Phase 2 — Today hero reveal

**Goal:** the Today meter matches the mockup's Today reveal. While loading it shows a **soft, dim
`£0`**; the moment data is ready the **card settles**, the **glow blooms** once, and the figure
**sweeps `0 → total`** over about a second with pennies live. It fires **once per open** and not
on tab switches. Adding a fare still ticks the total as today. No git, no deploy.

**Scope (in):**

- Wire `Meter` to the hook's intro (key `today-total`, enabled on `ready`) and to the dim loading
  state and the settle/bloom classes; pass `status` from `TodayScreen` (Zones 2, 4).
- Add the Today CSS: dim loading rules, `hero-arrive`, `glow-bloom` and its resume-breathing
  behaviour (Zone 4).
- Keep `TodayScreen` otherwise unchanged; keep the Today tests green (Zone 5).

**Scope (out):** the Stats tab; git; deploy.

**Acceptance criteria:**

- With **Slow load** the meter shows the dim `£0`, then wakes up: card settles, glow blooms,
  figure sweeps to today's total, pennies live, matching `docs/today-countup-mockup.html` (Today).
- Switching to Stats and back to Today does **not** replay the reveal; the total is shown
  instantly. Adding a fare ticks the total over the usual quick duration. Reduced motion snaps.
- The single subscription and instant tabs are undisturbed; add / edit / delete, the toast, the
  sync indicator, the trip list and the entry count all still work.
- All automated checks green from `app/`, no warnings, no chunk-size regression.

**Definition of done:** the Today reveal matches the mock, everything else on Today is unchanged,
all checks green. Update Status and Hand-off Notes, then stop.

---

## Phase 3 — Stats hero + KPI tiles reveal

**Goal:** the Stats total and its three KPI tiles **count up from `0`** the first time the Stats
tab is opened, the **card settles**, the **glow stays static**, and the comparison chip fades in.
It fires **once per open**. Changing the period still ticks the figures quickly as today. No git,
no deploy.

**Scope (in):**

- Wire `TakingsHero` (key `stats-total`) and each `Kpi` (keys `stats-trips`, `stats-avg`,
  `stats-best`) to the hook's intro, enabled when the ready body renders, and apply the
  `hero-arrive` card settle to the hero; fade the comparison chip in (Zones 3, 4).
- Reuse the shared `hero-arrive` keyframe; the Stats glow stays the existing static wash (no
  bloom). Keep Stats tests green (Zone 5).

**Scope (out):** the Today tab; git; deploy.

**Acceptance criteria:**

- On first opening Stats the total and all three tiles count up from `0` together, the card
  settles, the glow is static, and the chip fades in, matching `docs/today-countup-mockup.html`
  (Stats).
- Returning to Stats later does **not** replay the reveal. Switching **Week / Month / Year** ticks
  the total and tiles from the shown figure to the new one (the existing quicker motion). Reduced
  motion snaps.
- The period nav, ledger and all Stats maths are unchanged; the subscription and instant tabs are
  undisturbed.
- All automated checks green from `app/`, no warnings, no chunk-size regression.

**Definition of done:** the Stats reveal matches the mock, everything else on Stats is unchanged,
all checks green. Update Status and Hand-off Notes, then stop.

---

## Phase 4 — Verify both tabs against the mockup

**Goal:** prove the whole reveal is complete, faithful to the mockup, and non-regressing, across
both tabs and both trigger paths. No git.

**Scope (in):**

- Full run-through with `npm run dev` (and a `npm run build` + `npm run preview` pass on a real
  viewport): open the app cold and watch the **Today** reveal; tap **Stats** and watch its reveal;
  tab back and forth to confirm **neither replays**; add a fare and confirm the Today tick; change
  the Stats period and confirm the tick; test with the OS **reduce motion** setting on and confirm
  both heroes snap to their final figure with no animation.
- Confirm offline-then-online still works, the sync indicator behaves, and the loading / ready /
  error states on both tabs are intact. Confirm instant tab switching still holds.
- All automated checks green from `app/`.

**Scope (out):** git and the PR (Phase 5). Deploy is **not** part of this plan.

**Acceptance criteria:**

- Both reveals match `docs/today-countup-mockup.html` relative to the codebase, fire once per
  open, and never on tab switches; both quicker ticks still work; reduced motion snaps everywhere.
- No regression anywhere on either tab; all automated checks green.

**Definition of done:** verified and faithful. Update Status and Hand-off Notes (what was checked,
any device notes), then stop.

---

## Phase 5 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is the
**only** phase that touches git.

**First, check the branch and PR situation (it may have moved — do not assume):**

- Determine the correct base with `git`/`gh` so the PR shows a **clean diff of only the count-up
  change**. `gh` is authenticated as **Protonicwave**; the repo is
  `https://github.com/Protonicwave/taxi-tracker`. The working branch at plan time is
  `feat/today-entry-cards`; branch off the base that contains the shipped app and keep the diff
  limited to this change. Create a branch such as `feat/hero-countup`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. These must **not** be committed:
  `daily_logs.csv`, `daily_log.csv`, `migration/package.json`, `migration/import-new.mjs`,
  `migration/package-lock.json`, `run.bat`, `run-prod.bat`, and the loose PNGs (`circle.PNG`,
  `error.PNG`, `icon.jpeg`, `table.PNG`, `timing.PNG`). Verify `app/.env` and
  `migration/serviceAccountKey.json` stay ignored (`git check-ignore`). The staged diff must
  contain **only** the count-up change: `useCountUp.ts` and any small guard module/provider,
  `Meter.tsx`, `TodayScreen.tsx`, `StatsScreen.tsx`, `index.css`, the test files, the mockup
  `docs/today-countup-mockup.html`, and this plan doc.
- Commit with a clear message in UK English plus the repo's standard co-author trailer
  (`Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>`).
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** Count the takings up when the app opens
>
> This makes the takings figure count up to today's total when the app opens, instead of flashing
> zero and then jumping to the real number.
>
> While the app is still loading, the Today total now sits quietly dimmed rather than showing a
> hard zero. The moment your figures are ready, the card gently settles, the amber glow lifts, and
> the amount counts up to today's total with the pennies rolling live.
>
> The Stats tab does the same the first time you open it, counting up the total and the three
> summary tiles. On both tabs this happens once each time you open the app. After that, switching
> between Today and Stats shows the numbers straight away with no repeat animation, so moving
> around stays instant.
>
> Adding a trip still ticks the Today total up, and changing the period on Stats still updates its
> figures. If your phone is set to reduce motion, the numbers appear at their final value with no
> animation. Nothing changes about how trips are stored, added, edited or deleted, and no secrets
> are committed.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- The PR description follows the rules above (UK English, zero em-dashes, succinct, plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and
Hand-off Notes with the PR URL, then stop.

---

## Reference

- **Mockup / visual source of truth:** `docs/today-countup-mockup.html` (Slow load + Replay,
  Today and Stats tabs).
- **Files at the centre of this change:** `app/src/ui/useCountUp.ts` (the intro + guard),
  `app/src/ui/Meter.tsx` and `app/src/features/trips/TodayScreen.tsx` (Today),
  `app/src/features/stats/StatsScreen.tsx` (Stats total + tiles), `app/src/styles/index.css`
  (dim-load, `hero-arrive`, `glow-bloom`), plus their tests.
- **Key facts:** tabs unmount/remount on switch (`AuthedApp.tsx`), so the guard lives above them;
  `useCountUp` already shows the value on first render and only animates on change, so the reveal
  is an opt-in addition; `useTransactions().status` is the trigger; pennies already count live.
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, Visual Source of Truth);
  `INSTANT_TABS_PLAN.md` (the single shared subscription this must not disturb);
  `TODAY_REDESIGN_PLAN.md` and `STATS_REDESIGN_PLAN.md` (the heroes and the token set).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 5. Deploy is not part of this plan.
