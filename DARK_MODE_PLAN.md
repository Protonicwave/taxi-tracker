# Dark Mode: Implementation Plan

A focused plan to give the app a **dark mode across every screen** — an exact replica of the
approved mockup, relative to the codebase. Dark is not an inversion: it is the app's own meter
aesthetic promoted to every surface (warm near-black, ink swapped for bone, amber brightened
one step so it glows instead of prints). The toggle lives in **Settings → Appearance** with
three options: **Light / Dark / Auto**. Each phase is designed to be executed in a **separate
chat session**. This document is the single source of truth for progress and hand-off between
sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`) and its follow-ups — most
relevantly `TODAY_REDESIGN_PLAN.md` (the token set), `CALENDAR_STATS_PLAN.md` (the heat ramp),
`QUICK_FARES_PLAN.md` (the Settings sheet this extends) and `TODAY_ONE_SCREEN_PLAN.md`
(PR #16, the current Today layout). Read those for background if you are new.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase:
   **Design intent & non-negotiables**, **Visual source of truth**, and **What changes, by zone
   (no code here)**. Also read the parent `IMPLEMENTATION_PLAN.md` sections **Engineering
   Standards** and **Visual Source of Truth** — the same bar applies here.
4. Open the approved mockup, `docs/dark-mode-mockup.html`, in a browser. That is the exact
   target. Match it, relative to the codebase. It supports deep-links for inspecting states:
   `?theme=light|dark|auto`, `?open=trips|edit|settings`, `?cal=month|day`.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with
   anything the next session needs (decisions, deviations, gotchas, final file names), and save
   this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **The light theme must not change.** With no theme set (or Light chosen), every screen stays
  pixel-identical to today. Dark mode is an alternate token block plus a handful of re-lit
  surfaces — not a redesign. If matching the mockup in dark would force a visible light-theme
  change, stop and record it instead.
- **Behaviour does not change.** No data-layer, auth, routing or interaction changes. Amounts
  stay in pounds. The only new interactive element in the whole feature is the Appearance
  control in the Settings sheet.
- Everything themes through **tokens** — the dark block overrides token values; components keep
  referencing semantic tokens. Any colour currently hard-coded inside a component class or a
  component file that must differ in dark becomes a token first. **No raw hex in components.**
- Both themes must pass the same bar: legible contrast, visible focus rings, working
  loading/dimmed states, reduced motion respected. Dark is not allowed to be "pretty but
  unreadable".
- Do not touch the lifted subscription (`INSTANT_TABS_PLAN.md`), the Today one-screen frame,
  the count-up reveal, or the Stats calendar's selection logic.
- No new dependency. Keep the app fully working and all checks green at every phase boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on this machine).

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Theme engine: dark token block + the dark Today tab | DONE |
| 2 | Dark sheets, Stats calendar and pre-auth screens | DONE |
| 3 | The Appearance control: Settings UI, persistence, no-flash boot | DONE |
| 4 | Verify and deploy | DONE |
| 5 | Commit and PR | DONE |

**Last updated:** 2026-07-23 (all phases done: Phase 4 verified both themes end-to-end and
deployed to the live host; the feature is live and on **PR #17**. Outstanding for the user:
merge #17 and an on-device pass on the driver's phone).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 4 (2026-07-23) — run after Phase 5; the manifest change is a follow-up commit on
PR #17:**

- **Manifest decision (user's call): flipped dark.** `background_color`/`theme_color` in
  `app/vite.config.ts` are now `#0e0b07` (the dark canvas) — the driver runs the app at
  night, so the OS-painted splash sides with dark. iOS caches the manifest: he must delete
  and re-add the PWA to see it; until then he keeps the greige splash (harmless).
- **Full interaction regression green in both themes** (scratchpad `regress.mjs`,
  production preview on 4322, 392×844, real Firestore writes cleaned up to the pound):
  **32/32 dark, 31/31 light** — keypad add (+£5), preset add (chip lights, ✓ Added flash),
  trips sheet count/newest-first, edit to £9.99, swipe-delete ×2 back to baseline, offline
  add (CDP network emulation; chip shows **"Saving"** offline — not "Offline", which is the
  fromCache label) then reconnect to Saved and cleanup, segmented re-tint (amber→teal in
  both themes), Appearance present, preset editor, Stats month/year/day + day stepping
  (the day's date lives in `.cal-crumbs`, not `.cal-day`), day-off view, dark-only b4/b5
  glow (light: none), keyboard-only pass (Tab→hero, Enter opens, Escape closes), focus
  ring visible (light `2px solid #D99400`, dark `2px solid #FFAE1F`), sign-in/splash/error
  themed, sign out lands on sign-in.
- **Theme behaviour: 26/26** (Phase 3's `verify.mjs` rerun as `theme-checks.mjs` against
  this build): default-light boot, no-flash dark reload (stamped by DOMContentLoaded),
  Auto live OS flips both ways with the meta tracking, reduced motion never shows the fade
  class, pre-auth sign-in honours stored dark.
- **Light identical to the pre-feature build:** baseline built from `origin/main` (931b4b7)
  in a scratchpad worktree (node_modules junction + copied `.env`), served on 4323, same
  surfaces shot read-only on both servers back-to-back: **0 differing pixels on all 13
  comparable surfaces**; the only diff is the Settings sheet's new Appearance section — the
  sanctioned change.
- **Visual pass:** dark app shots match `docs/dark-mode-mockup.html` deep-links (Today,
  Settings, Stats month/day) — ember ramp, glow, amber ring, lifted Dark pill.
- **Deployed** with the service account (absolute credentials path) via `npx firebase-tools
  deploy --only hosting --project taxi-tracker-70f05 --non-interactive`; release complete;
  the live URL serves the verified bundle (`index-CQ4WkXD1.js`), the boot script and the
  dark manifest. **Outstanding for the user:** on-device pass on the driver's phone (flip
  to Dark in Settings, restart the PWA, confirm no flash + night legibility), and merging
  PR #17.
- **Gotchas for future sessions:** a crashed mid-run harness leaves its test trip behind —
  clean up via admin SDK by `createdAt` timestamp (transactions carry **no `uid` field**;
  query by `date`). The driver was actively logging trips during the run — keep write
  windows short and delete strays immediately. Background Bash tasks do not inherit the
  shell's cwd — `cd` inside the command. Port 4321 still held by the leftover previewer;
  4322/4323 worked.

**Phase 5 (2026-07-23) — executed before Phase 4 on the user's instruction:**

- **PR: https://github.com/Protonicwave/taxi-tracker/pull/17** (`feat/dark-mode` → `main`),
  title "Add a dark mode", description exactly as this plan prescribes.
- PR #16 was already merged, so `feat/dark-mode` branches cleanly off `origin/main`
  (`931b4b7`) — no retargeting needed. Feature commit: `97958f7`.
- The staged diff contains exactly the ten in-scope files (the eight app files, the mockup,
  this plan). All excluded working-tree files (CSVs, `migration/*`, `run*.bat`, loose images)
  were left uncommitted; `app/.env` and `migration/serviceAccountKey.json` verified ignored
  via `git check-ignore`; the staged diff greps clean of secret-like strings.
- All four checks re-run green from `app/` immediately before committing: `tsc -b`,
  `eslint . --max-warnings 0`, `vitest run` (154/154), `vite build`.
- **Phase 4 (full both-theme regression, the manifest decision with the user, deploy to the
  live host, on-device check) has NOT been done** — it stays `→ CURRENT`. Do it before or
  immediately after merging #17; the manifest `background_color`/`theme_color` question still
  needs the user's call.

**Phase 3 (2026-07-23):**

- **Storage key: `taxi:theme`** in localStorage (`light | dark | auto`; anything else or
  unreadable → the Light default). The localStorage-not-Firestore decision stands — the
  sign-in/splash screens theme before any user exists.
- **Everything lives in `app/src/lib/theme.ts`:** preference read/store, `resolvePreference`
  (auto → `prefers-color-scheme`), `applyTheme` (stamps `data-theme` **and** retargets
  `<meta name="theme-color">`), the cross-fade, `initTheme()` (called from `main.tsx` before
  render: re-applies idempotently and installs the live OS listener so Auto flips mid-session),
  and the `useThemePreference()` hook (`useSyncExternalStore` over module state). The canvas
  colours are hard-coded in the module and boot script (`#e7e5e0` / `#0e0b07`) — keep in step
  with `--color-bg` if it ever changes.
- **No-flash boot:** inline script in `app/index.html` `<head>` (after the theme-color meta,
  before the module script). Only ever acts for dark (stored `dark`, or `auto` on a dark OS) —
  nothing stored means light and it does nothing. Verified it survives `vite build` into
  `dist/index.html` verbatim; index.html is precached, so offline PWA launches keep the
  no-flash behaviour.
- **Cross-fade:** `.theme-fade` held on `<html>` for 450ms; the 380ms transition rules sit
  un-layered in `index.css` wrapped in `@media (prefers-reduced-motion: no-preference)` (belt)
  and the engine never adds the class under reduced motion (braces). The fade fires only when
  the **painted** theme actually changes — Light → Auto on a light OS switches silently, and
  the live OS flip under Auto fades too.
- **Settings UI:** Appearance section above Quick fares in `SettingsSheet.tsx`; new component
  classes `.theme-seg` / `.theme-opt` / `.theme-opt-icon` in `index.css` (mockup values; active
  pill = `--color-seg-active` + amber text + e1). Icons are `aria-hidden`, so the accessible
  names are exactly Light / Dark / Auto; `aria-pressed` like the app's other segmented
  controls. The existing Quick fares label's top margin grew (`mt-0.5` → `mt-3.5`) to open the
  section gap — the sheet gaining a section is this feature's one sanctioned light-theme
  layout change; everything else in light is untouched (default boot verified attribute-free).
- **Tests:** 154 green (141 pre-existing untouched + 12 in `lib/theme.test.ts` + 2 Appearance
  tests in `SettingsGear.test.tsx`, which mock `@/lib/theme`). **Gotcha:** under Node 26,
  vitest's jsdom `window.localStorage` is `undefined` (Node's experimental webstorage shadows
  it without `--localstorage-file`) — `theme.test.ts` stubs an in-memory localStorage via
  `vi.stubGlobal`; real browsers are unaffected.
- **Verified on the production preview** (26/26 headless checks, scratchpad `verify.mjs`
  reusing Phase 2's puppeteer-core + auth seeding via `createRequire` from the
  `d6b1a991…/scratchpad`): default light boot with greige meta; the control renders/reflects/
  switches; fade class up at the switch and dropped after; dark persisted and **stamped by
  DOMContentLoaded on reload** (no flash); Auto follows the OS live both ways with the meta
  tracking; Auto + dark OS cold boot dark; reduced motion switches instantly with the fade
  class never appearing; stored dark themes the pre-auth sign-in screen. Settings screenshots
  match the mockup's `?open=settings` deep-link in both themes.
- **Harness gotchas for Phase 4:** port 4321 is now occupied by a leftover previewer (PID 4916,
  untouched) — 4322 worked. Puppeteer's `emulateMediaFeatures` drives both
  `prefers-color-scheme` and `prefers-reduced-motion` per page, so don't launch Chrome with
  `--force-prefers-reduced-motion` when the fade itself is under test. `evaluateOnNewDocument`
  re-runs on reload and localStorage is shared across same-origin pages — seed with a nonce.

**Phase 2 (2026-07-23):**

- **Phase 1's sweep really was complete — Phase 2 needed exactly one code change.** New token
  `--color-sheet` (light `#e7e5e0`, the exact value these surfaces always painted via `bg-bg`;
  dark `#1a1610` = bg-2, the trips panel's surface), and the edit + Settings sheet panels
  swapped `bg-bg` → `bg-sheet` (`TripEditSheet.tsx`, `SettingsSheet.tsx`). Without it the dark
  sheets sat at canvas near-black and melted into the veiled backdrop; the mockup's sheets are
  bg-2. All three sheets now share `#1a1610` in dark. Everything else on every Phase 2 surface
  already flipped via tokens.
- **Toast decision: `--color-meter-*` stays unchanged.** Verified in dark over the canvas, the
  Stats day cards and the disabled Add button — the amber-on-near-black pill plus its black
  drop reads clearly everywhere. No lift needed.
- **Swipe-delete stays white-on-red in both themes** (per the plan: verify, don't change).
  Note: dark's brighter red `#FF7E66` puts white at roughly 2.5:1, but the bold uppercase
  DELETE on the bright strip is clearly readable in the capture; revisit only if Phase 4's
  on-device pass disagrees.
- **Deliberate deviations from the mockup (recorded, light must not change):** press washes
  (gear, sheet ✕ buttons) stay `panel-2` in dark where the mockup uses `panel-3` — Phase 1
  shipped the gear that way and consistency wins. The app's Stats tab has no `.scard` panel
  wrapper (live app wins on structure), so the day-level fare cards keep `--color-panel` —
  raised off the dark canvas, the correct dark relationship — rather than the mockup's
  recessed `panel-2` dcards, which only make sense inside its scard.
- **Pre-existing artifact, NOT dark's:** a sub-pixel sliver of the swipe-delete's red backing
  peeks under one trip card's bottom-right edge in the trips sheet — present identically in
  the light baseline. Out of this feature's scope; worth its own small fix later.
- **Verified:** all checks green from `app/` (`tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` 141/141, `vite build`); no test changed. Headless pass (puppeteer-core +
  system Chrome, production build via `vite preview --port 4321`, 392×844, reduced motion,
  custom-token auth — read-only, no writes): 14 screenshots per theme covering trips sheet,
  swipe-delete open, edit sheet with keypad, Settings list + preset editor, toast, Stats
  month/year/day-with-split/day-off, sign-in, splash and error screen. Dark matches the mockup
  (lifted sheets, deepened veil, ember heat ramp, b4/b5 glow on the month grid only, amber day
  hero, split bar with panel seam, amber "here" crumb, dark-ink hot cells, red destructive
  actions legible); amber focus ring clearly visible on dark. **Light pixel-identical:** a
  baseline build without the Phase 2 edits diffed 0 pixels across all 14 light screenshots
  (perceptual threshold; the only raw-threshold noise was gradient/shadow rasterisation
  dither, confirmed by inspecting diff images).
- **Harness gotchas for the next session** (scripts in this session's scratchpad —
  `seed-auth.mjs`, `shoot.mjs`, `diff.mjs`; rebuild them if the scratchpad is gone):
  stamping dark pre-paint from puppeteer needs a MutationObserver in the init script —
  `document.documentElement` does not exist yet when `evaluateOnNewDocument` runs, and a
  `queueMicrotask` retry loop starves the parser and hangs the load entirely. To reach the
  splash/error screens, abort the AuthedApp chunk request **after**
  `page.setBypassServiceWorker(true)` — the PWA precache otherwise serves the "blocked" chunk.
  The chunk failure auto-reloads once (one-shot guard) before the error screen appears, so
  poll across navigations. firebase-admin loads from `migration/node_modules` via
  `createRequire` (ESM ignores NODE_PATH). The driver's UID is the first `listUsers` result.
  Ports: 4174 was occupied on this machine; 4321 worked.

**Phase 1 (2026-07-23):**

- **The dark theme lives entirely in `app/src/styles/index.css`** as an un-layered
  `:root[data-theme='dark'] { … }` block immediately after `@theme static` (un-layered so it
  always beats the Tailwind-emitted theme layer). It overrides every `--color-*` / `--shadow-*`
  that differs, plus `color-scheme: dark`; light declares `color-scheme: light` in `@layer base`.
  The `--color-meter-*` family is deliberately NOT flipped (already dark; toast decision is
  Phase 2's).
- **To stamp the theme for verification:** devtools →
  `document.documentElement.dataset.theme = 'dark'` (and `delete
  document.documentElement.dataset.theme` to return). `app/src/lib/theme.ts` exists
  (`AppliedTheme`, `applyTheme()`) but is not imported anywhere yet — Phase 3 wires it up.
- **The literal sweep is complete app-wide** (done once, per the plan — Phase 2 surfaces
  already flip). New tokens, light values identical to the old literals: `--color-hero-a/-b`,
  `--color-hero-line` (the amber-tinted border: light keeps the app's 16% mix, dark uses the
  mockup's 22%), `--color-glow-1/-2`, `--shadow-hero`, `--color-key-a/-b`, `--color-key-top`,
  `--shadow-key`, `--shadow-key-press`, `--shadow-tray`, `--color-seg-active`, `--color-veil`,
  `--shadow-sheet`, `--color-tab-frost`, `--color-heat-ink` (heat-4/5 cell text + lit
  quick-fare pill ink), `--color-qf-on-pound`, `--shadow-split` (the Stats day-split inset —
  found beyond the plan's list), `--color-add-ok-a`, `--color-add-ok-ink`.
- **Deliberate light-vs-mockup deviations (light must not change):** lit-pill £ sign stays
  `rgba(255,255,255,.75)` in light (dark uses the mockup's heat-ink 60% mix); the Added flash
  keeps `#3fbe7c`/white in light (dark uses the mockup's `#35C97F`/`#0E2417`).
- **Literals intentionally left in components** (same in both themes): Add button art
  (`#241703` ink + amber drop), the ok flash's green drop, seg-active and toast black-based
  shadows, `.swipe-delete` white-on-red (plan says verify in Phase 2, not change), mask
  gradients (alpha only).
- **Dark-only heat glow** is in `@layer components` as `:root[data-theme='dark']
  .cal-cell.b4/.b5` (minis excluded). Note: in dark this out-specifies `.cal-cell.today`'s
  ring on a b4/b5 today cell — the mockup has the same relationship, so this matches.
- **No `color-mix` recipe needed adjusting** on the Today tab; Stats/sheets recipes re-derive
  from flipped tokens but visual sign-off is Phase 2's job.
- **Verified:** all checks green from `app/` (`tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` 141/141, `vite build`); no test changed. Headless pass (puppeteer-core in the
  scratchpad, production build via `vite preview`, 392×844, reduced motion, service-account
  custom token — read-only, no writes): dark Today matches the mockup phone (canvas, hero +
  glow, dim loading state, backlit keys, ember pills, lit £5 pill with dark ink, School Run
  teal lit state, green Added flash, frosted tab bar, sync chip, amber focus ring clearly
  visible on dark), and light is **pixel-identical** — 0 differing pixels against a
  pre-change baseline build, both before and after a dark round-trip.
- **Harness gotchas for the next session:** the sync chip's settled label is **"Saved"** (not
  "Synced" — the mockup's chip says Synced but the app's copy is Saved; wait on "Saved").
  Port 4174 was already occupied on this machine (leftover server, PID untouched) — use
  another port for `vite preview`. Auth seeding: mint a custom token with
  `migration/mint-token.mjs`-style admin SDK, exchange via the Identity Toolkit
  `signInWithCustomToken` REST endpoint, persist the user JSON under
  `firebase:authUser:<apiKey>:[DEFAULT]` in localStorage, reload.

---

## Design intent & non-negotiables

**What the driver wants.** The driver (the user's dad) works nights. He wants a dark mode,
switched from Settings. The approved look: the whole app becomes what the meter card always
hinted at — a taxi meter at night.

**The approved answer (the mockup, exactly):**

1. **Warm near-black, never cold slate.** The canvas, panels and lines stay in the greige/amber
   family, just dark. Ink becomes bone-white; secondary text and muted step down from it.
2. **Amber brightens one step** so it holds contrast on black and reads as glowing: the hero
   digits, the active tab, quick-fare pills, breadcrumb "here" pill, day-hero amount — all in
   the brighter dark-amber. The Add button keeps its amber gradient (unchanged art, it simply
   pops harder on dark).
3. **Elevation becomes light.** Raised surfaces are slightly lighter than the canvas and, where
   they were amber-tinted in light, amber-lit in dark (the hero carries a soft amber glow
   shadow). Recessed surfaces (the keypad tray, segmented track) are **darker** than their
   panel, inverting the light theme's relationship. Shadows deepen to real black.
4. **Keys read backlit, not lit-from-above:** dark key caps with a whisper of top rim light and
   a deep drop shadow; the pressed state sinks into darkness. The quick-fare pills are embers —
   dark-amber wash fill, amber ring, amber text; the lit (amount-equals-preset) state fills
   solid in the category accent with **dark** ink on it (light theme keeps white-on-accent).
5. **The Stats heat ramp flips** from "amber soaking into paper" to "embers brightening out of
   the dark": five ordered dark-to-bright ambers, and — dark only — the two hottest bins carry
   a genuine glow shadow so his best days shine. Cell text on the two hottest bins is dark ink
   in dark mode (white in light). Day-off dashed, future faint, today's amber ring: same
   language in both themes.
6. **The toggle is in Settings**, a new **Appearance** section above Quick fares: three
   segmented options with small icons — ☀ Light, ☾ Dark, ◐ Auto — the active one lifted on the
   segment pill with amber text. No descriptive caption under the section labels (the user
   removed those from the mockup). Switching **cross-fades the whole app** (~380ms on colours /
   borders / shadows), skipped entirely under reduced motion.
7. **Auto follows the phone** (`prefers-color-scheme`), live — flipping the OS theme while the
   app is open re-themes it without a reload.
8. **No flash of the wrong theme at launch.** The choice is applied to the document before
   first paint, so a dark-mode user never sees a greige flash (and vice versa).

**Non-negotiable (must survive unchanged in both themes):**

- Every existing behaviour and animation: count-up reveal, hero glow breathe/drift, add flash,
  toasts, sheet choreography, swipe-to-delete, ripples, focus rings (amber outline works on
  both themes — verify visibility on dark), reduced-motion guard.
- All aria-labels and test-asserted copy, exactly.
- The Settings sheet's existing sections (Quick fares, Account) and their behaviour; Appearance
  is inserted above Quick fares, matching the mockup's order.
- **Default stays Light.** Until the driver flips the toggle, nothing looks different. (Record
  in Hand-off Notes if the user asks for a different default during a session.)

---

## Visual source of truth

`docs/dark-mode-mockup.html` — approved by the user in this exact state (no hint captions in
Settings; single Today tag on the Stats day view). It uses the app's real light tokens verbatim
and defines the dark theme as a parallel token block. **The dark values to lift:**

| Token | Light (today) | Dark |
|---|---|---|
| bg | `#E7E5E0` | `#0E0B07` |
| bg-2 | `#F3F2EE` | `#1A1610` |
| panel | `#FFFFFF` | `#1F1B14` |
| panel-2 (recessed) | `#F4F3F0` | `#16120B` |
| panel-3 (pressed wash) | `#EFEDE8` | `#2A2519` |
| line | `#ECEAE4` | `#332C20` |
| ink | `#1E1B16` | `#F4EFE3` |
| ink-2 | `#615D54` | `#BFB5A2` |
| muted | `#A8A499` | `#7E7563` |
| amber | `#D99400` | `#FFAE1F` |
| amber-bright | `#FFC02A` | `#FFCB52` |
| amber-soft | `#FBEECB` | `#33270D` |
| green | `#1E9A60` | `#3ED98A` |
| red | `#DA5A44` | `#FF7E66` |
| teal | `#1F9488` | `#3BC7B7` |
| heat-1…5 | `#FAF0D6 #F5DEA3 #EDC367 #E0A52E #B77C00` | `#2B2211 #4A3910 #7A5910 #B5820D #F5AE17` |
| text on heat-4/5 & lit chips | white | `#1A1409` |

And the re-lit surfaces (currently hard-coded in component classes; become themeable):

- **Elevation shadows** (`--shadow-e1/e2/e3`, tab bar): the warm rgba(30,28,20,…) stack in
  light; true-black equivalents in dark (mockup: e.g. e1 `0 1px 2px rgba(0,0,0,.35), 0 2px 8px
  -3px rgba(0,0,0,.5)`).
- **Hero (meter card):** light keeps `#FFFFFF→#FFFCF4` + amber-tinted border + warm amber drop;
  dark goes `#2B220F→#1C170C`, border mix at ~22% amber, and an amber glow drop
  (`0 18px 44px -16px rgba(255,174,31,.20)`). Glow radials: light `rgba(255,192,42,.24)` /
  `rgba(255,196,46,.13)`; dark `rgba(255,174,31,.30)` / `rgba(255,203,82,.14)`.
- **Keypad keys:** light `#FFFFFF→#F5F3EE` radial + near-white top inset; dark `#302A20→#221D15`
  radial, top inset `rgba(255,255,255,.08)`, black drop, pressed inset `rgba(0,0,0,.65)`.
- **Keypad tray inset:** light warm inset + white under-glow; dark `inset 0 2px 5px
  rgba(0,0,0,.5), inset 0 -1px 0 rgba(255,255,255,.04)`.
- **Segmented active pill:** light = panel (white); dark = a lighter lift `#332D21`.
- **Sheet backdrop veil:** light `rgba` of meter-bg at ~45%; dark deepens to ~`rgba(0,0,0,.55)`.
- **Tab bar frost:** light = panel at 66% + blur; dark = `rgba(30,26,19,.68)` + the same blur.
- **Dark-only heat glow:** month-grid cells b4 `0 0 10px -4px rgba(245,174,23,.5)`, b5
  `0 0 14px -3px rgba(245,174,23,.6)` (minis excluded — too small, would smear).

The mockup's phone frame is 800px tall; real devices differ. Fit the real viewport, not the
frame. Where the mockup and the live app disagree on anything **other than colour** (spacing,
copy, order), the live app wins — this feature changes colours only.

---

## What changes, by zone (no code here)

**Zone A — token architecture (`app/src/styles/index.css`).**

- The `@theme static` block stays the light source of truth. Dark lands as a **plain CSS
  override block** scoped to a `data-theme="dark"` attribute on the document root, overriding
  the emitted `--color-*` / `--shadow-*` custom properties — Tailwind utilities and component
  classes already read `var(...)`, so they follow automatically. Also flip `color-scheme` per
  theme so native controls and scrollbars match.
- **Sweep the hard-coded colours** out of component classes into new semantic tokens so both
  themes can express them (the list in Visual source of truth: hero gradient stops + border +
  glow radials + drop; key cap gradient stops, top inset, drop, pressed inset; tray insets;
  segmented active pill fill; veil; tab-bar frost fill; the white text literals on heat-4/5
  cells, lit quick-fare pills and the swipe-delete strip — the delete strip's white-on-red
  works in both themes, verify rather than change). Keep the existing token names where the
  token already exists and only its value flips.
- The `--color-meter-*` family (now only the toast uses it) is already dark; in dark mode
  verify the toast stays legible against the near-black canvas — if it melts in, lift it with
  the dark line/shadow tokens and record the choice.
- Sanity-check `color-mix(...)` recipes (sync chip wash, chip rings, edit-chip tints, crumb
  pills) in dark — most re-derive correctly from the flipped tokens; adjust mix percentages
  only where dark output is illegible, and record any that changed.

**Zone B — the theme module (new, suggested `app/src/lib/theme.ts` or
`app/src/features/settings/`).**

- One small module owning: the stored preference (`light | dark | auto`), resolution to an
  applied theme (auto → `prefers-color-scheme`, with a live listener), setting the document
  attribute, updating the `<meta name="theme-color">` content to the active canvas colour, and
  the temporary cross-fade class around a switch (skipped under reduced motion). Persistence in
  **`localStorage`** — device-local, instant at boot, works pre-auth and offline. (Quick fares
  live in Firestore; the theme deliberately does not — the pre-auth screens need it before any
  user exists. Record this decision stands.)
- A React hook exposing current preference + setter for the Settings sheet.

**Zone C — the no-flash boot (`app/index.html`).**

- A tiny inline script in `<head>`, before the module script: read the stored preference,
  resolve auto via `matchMedia`, stamp `data-theme` on `<html>`. Must be dependency-free and
  silent-failing (private mode). Verify it survives the PWA precache/build unchanged.

**Zone D — the Settings sheet (`app/src/features/settings/SettingsSheet.tsx`).**

- New **Appearance** section above Quick fares: section label, then the three-option segmented
  control (icons + labels per the mockup), wired to the theme hook, `aria-pressed` semantics
  like the app's other segmented controls. No captions. List view only — the preset editor
  drill-in is untouched.

**Zone E — the PWA shell (`app/vite.config.ts`, `app/index.html`).**

- `<meta name="theme-color">` becomes dynamic (Zone B) so browser/Android chrome follows the
  active theme.
- The manifest's `background_color`/`theme_color` are static and iOS **caches the manifest**
  (see the `pwa-overscroll-white-cause` memory: the standalone overscroll/splash is painted by
  manifest background_color, and a reinstall is needed to pick up changes). Decision to confirm
  **with the user** in Phase 4: leave them greige (dark users see a light splash flash at cold
  launch) or flip them dark to match how the driver will actually run it (light users would see
  the reverse). Record the choice; do not silently change the manifest.

**Zone F — components with theme-relevant literals.**

- Verify (and only where needed, tokenise): `Meter` / hero classes, `Keypad`, `QuickFares` lit
  state, `TabBar`, `StatsCalendar` heat cells and split bar, `TripsSheet` / `TripEditSheet` /
  `SettingsSheet` panels, `Toast`, `Splash`, `SignInScreen`, `ErrorScreen`. Most already read
  tokens and need nothing — the sweep is Zone A; this zone is the checklist that nothing was
  missed on screen.

**Zone G — tests.**

- Unit tests for the theme module: resolution (stored dark → dark; auto + OS light → light;
  auto flips live when the media query fires), persistence round-trip, attribute stamping,
  reduced-motion skipping the cross-fade class. Settings tests: the Appearance control renders
  three options, reflects the stored choice, switches on tap. Existing tests must stay green
  untouched — if one breaks, the light theme changed, which is a bug per the golden rules.

**Unchanged (verify, do not edit for its own sake):** the data layer, auth, `TripList`,
`amount.ts`, selection logic, the Today frame, the tab bar's markup, the manifest icons, the
service-worker/update strategy.

---

## Phase 1 — Theme engine: dark token block + the dark Today tab

**Goal:** the token architecture exists and the **Today tab** (plus the app chrome it shares:
canvas, header, sync chip, gear, tab bar) is a faithful dark replica of the mockup. No toggle
UI yet — verification is by stamping the attribute manually (devtools or a temporary test
hook). Ship state: with no attribute, the app is pixel-identical to today. No git, no deploy.

**Scope (in):** Zone A in full (the override block + the literal sweep, including surfaces that
only show up in later phases — the sweep is one job, do it once), Zone F for the Today tab's
components, and enough of Zone B to apply the attribute + `color-scheme` (module can start
minimal; no persistence yet).

**Scope (out):** the Settings UI, persistence, boot script (Phase 3); Stats/sheets/pre-auth
verification (Phase 2 — they will largely already work via the sweep; polishing them is
Phase 2's job); deploy; git.

**Acceptance criteria:**

- With the attribute stamped: the Today tab matches the mockup's dark phone — canvas radial,
  hero (dark amber-lit card, glow breathing, loading dim still perceptible), console (dark
  recessed tray, backlit keys, ember quick-fare pills with dark-ink lit state, amber Add,
  green added flash), segmented control, frosted dark tab bar, sync chip, focus rings visible.
- With no attribute (and in a straight visual diff): the light app is unchanged everywhere.
- No raw hex/rgba colour literals remain in component classes that would need to differ between
  themes; everything flips via tokens.
- All checks green from `app/` with zero warnings; no test needed changing.

**Definition of done:** dark Today faithful, light untouched, checks green. Update Status and
Hand-off Notes (token names added, any color-mix recipes adjusted, how to stamp the attribute
for the next session), then stop.

---

## Phase 2 — Dark sheets, Stats calendar and pre-auth screens

**Goal:** every remaining surface is a faithful dark replica: the trips sheet, edit sheet,
Settings sheet (its existing sections), toast, the Stats tab (calendar at all three zoom
levels with the flipped heat ramp and the dark-only glow on the hottest bins), splash, sign-in
and error screens. No git, no deploy.

**Scope (in):** Zones A (any stragglers found), E's meta groundwork if convenient, F for the
remaining components; the dark-only heat glow; the toast legibility decision.

**Scope (out):** the Appearance UI and persistence (Phase 3); deploy; git.

**Acceptance criteria:**

- Stats in dark matches the mockup: year minis, month grid (heat bins, dashed day-off, faint
  future, today's amber ring re-ringed against the dark panel, teal school-run dots), b4/b5
  glow in dark only, day view (amber day hero, amber/teal split bar with the dark panel seam,
  legend, read-only cards), crumbs with the amber "here" pill.
- All three sheets, the toast, splash, sign-in and error screens are legible and on-theme in
  dark; sheet veils deepen per the mockup; grab handles, dashed add-pill, sign-out button and
  destructive reds read correctly.
- Light theme still pixel-identical everywhere. All checks green with zero warnings.

**Definition of done:** the entire app is faithful in both themes (attribute-stamped). Update
Status and Hand-off Notes (toast decision, any contrast adjustments), then stop.

---

## Phase 3 — The Appearance control: Settings UI, persistence, no-flash boot

**Goal:** the feature becomes real for the driver: the Appearance section in Settings switches
Light / Dark / Auto with the cross-fade, the choice persists on the device, Auto tracks the OS
live, launch applies the theme before first paint, and the browser theme-colour follows. No
git, no deploy.

**Scope (in):** Zones B (complete), C, D, E's dynamic meta, G.

**Scope (out):** the manifest background/theme colour decision (belongs to Phase 4's deploy
conversation); deploy; git.

**Acceptance criteria:**

- Settings shows Appearance above Quick fares exactly as the mockup (three options, icons,
  active pill with amber text, no captions); tapping switches the whole app with the ~380ms
  cross-fade; reduced motion switches instantly with no transition class.
- The choice survives a reload and a full app restart; launch shows no flash of the wrong
  theme (verify against the built preview, not just dev).
- Auto: follows the OS at launch and live-flips when the OS theme changes mid-session.
- `<meta name="theme-color">` tracks the active canvas colour on switch and at boot.
- Default with nothing stored is Light. New theme-module and Settings tests green; every
  pre-existing test green untouched. All checks green with zero warnings.

**Definition of done:** toggle shipped end-to-end on-device-equivalent (built preview). Update
Status and Hand-off Notes (storage key, module/file names, meta approach), then stop.

---

## Phase 4 — Verify and deploy

**Goal:** prove both themes are complete and non-regressing, then get it onto the live app the
driver uses.

**Scope (in):**

- Full regression **in both themes**: the entire Today loop (add via keypad and preset, toast,
  count-up, trips sheet, edit, swipe-delete, offline add + reconnect), Stats at all three zoom
  levels and day stepping, Settings (Appearance + quick-fare editor + sign out), splash and
  sign-in, keyboard-only pass, reduced-motion pass, focus-ring visibility on dark.
- Theme-specific checks: no flash at cold launch of the built app in both themes; Auto
  live-flip; cross-fade correct and skipped under reduced motion; light theme visually
  identical to the pre-feature build.
- **The manifest decision (Zone E):** put the choice to the user (greige vs dark
  `background_color`/`theme_color`, with the iOS reinstall caveat from the
  `pwa-overscroll-white-cause` memory), apply what they choose, record it.
- Visual check against `docs/dark-mode-mockup.html` (use its deep-links) on a real viewport.
- All automated checks green from `app/`.
- **Deploy to the live host** — Firebase Hosting (`taxi-tracker-70f05`,
  `https://taxi-tracker-70f05.web.app`), non-interactively with the service account and an
  **absolute** credentials path (see `TODAY_ONE_SCREEN_PLAN.md` Phase 4 notes for the exact
  invocation and auth-seeding gotchas). Confirm with the user this is still the live URL
  before deploying.
- On-device check, ideally on the driver's phone: flip to Dark in Settings, restart the PWA,
  confirm no flash and full legibility at night brightness.

**Scope (out):** git and the PR (Phase 5).

**Acceptance criteria:** both-theme regression passes, manifest decision made with the user,
deployed to the confirmed live host, correct on a real device, all checks green.

**Definition of done:** verified and live. Update Status and Hand-off Notes (deploy result,
manifest choice, on-device outcome), then stop.

---

## Phase 5 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is
the **only** phase that touches git.

**First, check the branch and PR situation (it may have moved — do not assume):**

- At plan time the working branch was `feat/today-one-screen` (PR #16, awaiting merge).
  Determine the correct base with `git`/`gh` so the PR shows a **clean diff of only this
  change** — if #16 is merged, branch off `main`; if not, branch off `feat/today-one-screen`
  and retarget after #16 merges (or wait — ask the user). `gh` is authenticated as
  **Protonicwave**; the repo is `https://github.com/Protonicwave/taxi-tracker`.
- Create a branch such as `feat/dark-mode`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. The working tree carries
  files that must **not** be committed: `daily_logs.csv`, `daily_log.csv`,
  `migration/package.json`, `migration/import-new.mjs`, `migration/mint-token.mjs`,
  `migration/set-password.mjs`, `migration/package-lock.json`, `run.bat`, `run-prod.bat`, and
  the loose images (`circle.PNG`, `click.PNG`, `error.PNG`, `icon.jpeg`, `table.PNG`,
  `timing.PNG`, `work.PNG`). Verify `app/.env` and `migration/serviceAccountKey.json` stay
  ignored (`git check-ignore`). The staged diff must contain **only** the in-scope app files,
  `docs/dark-mode-mockup.html`, and this plan doc.
- Commit with a clear message in UK English plus the repo's standard co-author trailer.
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** Add a dark mode
>
> The app now has a dark theme. It is switched in Settings under Appearance, with three
> choices: Light, Dark and Auto. Auto follows the phone's own setting.
>
> Dark mode is the same app in night colours: warm near-black backgrounds, light text and a
> brighter amber so everything stays easy to read. The Today screen, the Stats calendar, every
> sheet and the sign-in screen all follow the chosen theme. On the Stats calendar the busiest
> days now glow in the dark.
>
> The choice is remembered on the phone and applied before the app draws, so there is no flash
> of the wrong colours when it opens. Switching themes fades smoothly, and the fade is skipped
> for anyone who has asked their phone to reduce motion.
>
> Nothing changes about how trips are stored, added, edited or deleted, and the light theme is
> untouched. No secrets are committed.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- The PR description follows the rules above (UK English, zero em-dashes, succinct, plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and
Hand-off Notes with the PR URL, then stop.

---

## Reference

- **Mockup / visual source of truth:** `docs/dark-mode-mockup.html` (approved state: no hint
  captions in Settings; deep-links `?theme=`, `?open=`, `?cal=` for inspecting states). The
  token strip at its foot documents the light→dark pairs.
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, Visual Source of Truth,
  deploy notes); `TODAY_REDESIGN_PLAN.md` (the token set being themed);
  `CALENDAR_STATS_PLAN.md` (heat ramp + calendar states); `QUICK_FARES_PLAN.md` (the Settings
  sheet being extended); `TODAY_ONE_SCREEN_PLAN.md` (current Today layout; Phase 4 notes hold
  the deploy + headless-verification gotchas).
- **Files at the centre of this change:** `app/src/styles/index.css`, `app/index.html`,
  `app/vite.config.ts`, a new theme module (suggested `app/src/lib/theme.ts`),
  `app/src/features/settings/SettingsSheet.tsx`, plus verification across `Meter`, `Keypad`,
  `QuickFares`, `TabBar`, `StatsCalendar`, `TripsSheet`, `TripEditSheet`, `Toast`, `Splash`,
  `SignInScreen`, `ErrorScreen` and their tests.
- **Relevant memories:** `pwa-overscroll-white-cause` (manifest paints splash/overscroll; iOS
  caches the manifest — reinstall to see changes).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Hosting:** Firebase Hosting (`taxi-tracker-70f05`, `https://taxi-tracker-70f05.web.app`),
  service-account non-interactive deploy (absolute credentials path). Confirm with the user
  before deploying.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 5.
