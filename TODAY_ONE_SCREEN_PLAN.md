# Today — One Screen, No Scroll: Implementation Plan

A focused plan to rebuild the **Today tab as a single fixed screen**: the takings hero and the
full fare calculator both always visible, with **no page scrolling**. The day's trip list moves
behind a tap on the hero, into a bottom sheet. The calculator becomes a **card-machine grid**:
three columns of digit keys plus the four quick-fare presets as their own visually distinct
column. Each phase is designed to be executed in a **separate chat session**. This document is
the single source of truth for progress and hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`), the Today redesign
(`TODAY_REDESIGN_PLAN.md`), the compact entry cards (`TODAY_ENTRY_CARDS_PLAN.md`), the trip
edit sheet (`TRIP_EDIT_SHEET_PLAN.md`, PR #13), the quick fares (`QUICK_FARES_PLAN.md`, PR #14)
and the hero count-up (`HERO_COUNTUP_PLAN.md`). Read those for background if you are new.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase:
   **Design intent & non-negotiables**, **Visual source of truth**, and **What changes, by zone
   (no code here)**. Also read the parent `IMPLEMENTATION_PLAN.md` sections **Engineering
   Standards** and **Visual Source of Truth** — the same bar applies here.
4. Open the approved mockup, `docs/today-oneview-mockup.html`, in a browser. That is the exact
   target. Match it, relative to the codebase.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with
   anything the next session needs (decisions, deviations, gotchas, final file names), and save
   this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- This is a **presentation and layout** change to the Today tab only. Do not change how data is
  stored, added, edited or deleted; amounts stay in **pounds** in Firestore.
- Keep everything that already works: **optimistic add with toast**, **tap a card to edit**
  (the existing `TripEditSheet`, unchanged), **swipe a card left to delete**, quick-fare chips
  **fill the amount and Add confirms** (chips never add directly), the hero **count-up reveal**
  (once per open), the settings gear, the sync indicator, and full keyboard / screen-reader
  access. Reduced motion keeps disabling all motion.
- Do **not** touch the Stats tab, the data layer (`app/src/data`), auth, or the single lifted
  subscription from `INSTANT_TABS_PLAN.md`. The Stats tab must keep its current scrolling
  behaviour untouched.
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
| 1 | Trips list into a bottom sheet; hero absorbs the count and opens it | DONE |
| 2 | Card-machine console: digit grid + quick-fare column | DONE |
| 3 | Lock the frame: one fixed screen, no page scroll | DONE |
| 4 | Verify and deploy | DONE |
| 5 | Commit and PR | DONE |

**Last updated:** 2026-07-23 (Phase 5 complete; all phases done. PR #16 open with CI green: https://github.com/Protonicwave/taxi-tracker/pull/16).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 5 (2026-07-23):**

- **PR:** https://github.com/Protonicwave/taxi-tracker/pull/16 — "Fit the whole Today tab on
  one screen", targeting `main`, CI green (`build_and_preview` and `Deploy Preview` both pass).
- **Branching:** PR #15 (`feat/calendar-stats`) was already merged, so the new branch
  `feat/today-one-screen` was cut from `origin/main` (`e6edf56`, the #15 merge commit) and the
  working-tree changes carried over cleanly.
- **Staged diff verified clean:** exactly the 11 in-scope files (the eight modified app
  sources, new `TripsSheet.tsx`, `docs/today-oneview-mockup.html`, and this plan). The CSVs,
  migration scripts, `run*.bat` files and loose images were left out; `app/.env` and
  `migration/serviceAccountKey.json` confirmed ignored via `git check-ignore`; a secret-string
  scan of the staged diff matched only plan-doc prose.
- Feature commit `6dcdaf4`; this note lands in a follow-up docs commit on the same branch,
  matching the repo's established pattern.

**Phase 4 (2026-07-23):**

- **All automated checks green** from `app/`: `tsc -b`, `eslint . --max-warnings 0`, `vitest run`
  (141/141), `vite build` (PWA precache 20 entries).
- **Regression ran against the production build** (`vite preview`, headless Chrome via
  puppeteer-core in the scratchpad, 392×844) signed in as Shlok with a service-account custom
  token. Auth-seeding gotcha for future sessions: the app uses **`browserLocalPersistence`
  (localStorage)**, not IndexedDB — persist the signed-in user's `toJSON()` under
  `firebase:authUser:<apiKey>:[DEFAULT]` in localStorage, then reload. Second gotcha: the main
  console keypad enters **pennies** (calculator style), so "£5.00" is keys 5-0-0.
- **30/30 checks passed:** no page scroll at 844px (console flush above the tab bar, keys
  66×68); add via preset (pill lights, ✓ Added flash, toast, hero +£5); sheet opens from the
  hero with the console not moving; count line matches; newest first; edit to £9.99 and delete
  through the sheet, hero returning exactly to baseline; offline add (optimistic toast, entry
  visible) then reconnect sync ("Saved") and cleanup; settings presets match the console
  column; keyboard-only pass (Tab to hero, Enter opens, Escape closes); segmented control
  re-tints the lit pill (amber→teal); Stats wrapper byte-identical (block, 96px pad); Today
  frame intact after a tab round-trip; short-viewport (560px) fallback scrolls with the hero
  intact; reduced-motion total snaps.
- **Test writes were real but fully cleaned:** the day was verified back to its exact starting
  count/total in-app **and** by an admin query (only the driver's genuine entries remain). One
  stray £0.05 doc created by a mid-run script bug was deleted directly via the admin SDK.
- **Visual pass:** screenshots match `docs/today-oneview-mockup.html` (card-machine tray,
  amber pills, solid teal lit state on School Run, trips sheet, Stats calendar untouched).
- **Deployed** with the service account (absolute credentials path) via
  `npx firebase-tools deploy --only hosting --project taxi-tracker-70f05 --non-interactive`;
  release complete and the live URL serves the verified bundle (`index-CrdKkXlV.js` matches
  `app/dist`). **Outstanding for the user:** an on-device pass on the driver's phone at
  https://taxi-tracker-70f05.web.app (the installed PWA picks the new version up on next
  launch after the service worker updates).

**Phase 3 (2026-07-22):**

- **Shell approach (Zone 1):** the single wrapper div in `AuthedApp` stays; its class is now
  conditional on the tab. The Stats branch produces the **byte-identical** class set it always
  had (`overflow-y-auto ... pb-[96px]`, plain block). The Today branch swaps `pb-[96px]` for
  the new `.today-frame` component class (flex column + tab-bar clearance padding) and keeps
  `overflow-y-auto` — that shared utility **is** the short-viewport guard: normally the stack
  fits the viewport exactly so nothing scrolls; when it can't, the page scrolls instead of
  crushing the keys. Providers and the lifted subscription untouched.
- **Frame maths:** `.today-frame` bottom padding is
  `calc(59px + max(24px, env(safe-area-inset-bottom)))` — the tab bar's 9px top pad + ~48px
  icon-and-label content + its `max(24px, safe-area)` bottom pad, plus ~2px clearance, so the
  console ends flush above the bar (measured: console bottom 761 vs bar top 763 at 844px).
- **Console (Zone 2):** the section became `flex flex-1 flex-col` (no `min-h-0` — its content
  minimum, chiefly the tray's 250px floor, is deliberately what trips the scroll guard). The
  Phase 2 tray's `flex: 1` now soaks up the leftover height as designed.
- **Gotcha — the hero crushes without `shrink-0`:** `meter-card` carries `overflow-hidden`,
  which zeroes a flex item's automatic minimum height, so in the flex column a short viewport
  silently collapsed and clipped the hero (£ digits cut off) instead of scrolling. `Meter`'s
  shared card class now includes `shrink-0`. Remember this for any future item added to the
  frame with `overflow-hidden`.
- **Vertical tightening:** the stack's natural minimum was 824px (taller than most phones), so
  breathing room was trimmed to land the minimum at **exactly 772px** — the mockup's frame
  height. Changes: header `pt-2 pb-3`→`pt-1 pb-2`; Meter `pt-[22px] pb-5`→`pt-4 pb-3.5`,
  digits `mt-[11px]`→`mt-2`, strip `mt-[15px]`→`mt-2` (fonts/finish untouched — still the
  existing meter-card treatment); console `pt-3.5`→`pt-3`; amount `mt-4`→`mt-2.5`;
  `.amount-rule` bottom margin 12→10px; Add `mt-[11px]`→`mt-2.5`; `Segmented` buttons
  `py-[11px]`→`py-2` (matches the mockup's 8px; `Segmented`, `AmountDisplay` and
  `.amount-rule` are all used only by the Today console — verified).
- **Verified headlessly** (dev server + puppeteer-core in the scratchpad driving Chrome,
  signed in with a service-account custom token à la `migration/mint-token.mjs`; read-only,
  no writes): 392×844 → zero scroll, tray 322px, keys 66×68 (near-circular); 392×740 and
  392×560 → guard trips, hero intact, scrolling reaches Add above the tab bar; Stats wrapper
  unchanged (`display: block`, `padding-bottom: 96px`, scrolls); trips sheet opens over the
  frame with the console not moving a pixel; back-and-forth tab switches keep the frame and
  don't replay the reveal.
- **Tests:** no changes needed — all 141 green as-is; `tsc -b`, `eslint . --max-warnings 0`,
  `vite build` all clean. No aria-label or copy changes anywhere in this phase.

**Phase 2 (2026-07-22):**

- **Composition choice (Zone 5):** no new wrapper component and no new `Keypad` prop. The
  shared tray is a plain div in `TodayScreen` — `<div className="keypad-tray console-tray">`
  holding `<Keypad>` then `<QuickFares>` — because `Keypad`'s **only** non-compact call site
  is the Today console (`TripEditSheet` and `SettingsSheet` both pass `compact`). Full mode
  was therefore **redefined** to render the bare digit grid (`grid grid-cols-3 grid-rows-4
  gap-[9px] min-h-0 flex-1`, keys `min-h-0` instead of `aspect-square`, digits 22px / ⌫ 20px)
  with the `keypad-tray` class moved to the compact branch. Compact mode is byte-for-byte
  unchanged (own tray, 58px keys, 19/18px). `role="group" aria-label="Amount keypad"` stays on
  the digit grid in both modes.
- **CSS** (`index.css`): the old `.qf-row`/`.qf-chip` block is replaced by `.console-tray`
  (flex, gap 10px, min-height 250px, radius 18px, padding 11px, `flex: 1` — inert until
  Phase 3 makes the console a flex column, then it soaks up the height) and the new
  `.qf-col`/`.qf-chip` column (flex 0 0 26%, gap 8px, 10px left padding behind a
  `1px --color-line` hairline). Pills: `--color-amber-soft` fill, inset `1px color-mix(amber
  22%)` ring, amber 16px/750 text, 12px muted-amber `£`. Lit: solid `var(--qf-accent)` fill,
  `#ffffff` text (matches the codebase's existing white-on-accent literals), soft accent
  shadow, `rgba(255,255,255,.75)` pound. `--qf-accent` still set inline on the QuickFares
  root, so the lit pill re-tints live with the segmented control.
- **Chip-tap semantics recorded:** the mockup toggles (tapping the lit chip clears the
  amount); the app's current behaviour is fill-only (tapping the lit chip re-fills the same
  value, a no-op). Per the non-negotiable, the **app's fill-only semantics were kept**.
- **Tests:** `QuickFares.test.tsx` and `TodayScreen.test.tsx` needed **no changes** — every
  assertion is role/aria-based (`aria-pressed`, group names, `--qf-accent`) and none asserted
  the old classes. All 141 tests green; `tsc -b`, `eslint . --max-warnings 0`, `vite build`
  all clean.
- **Expected state:** the page still scrolls and the tray sits at its 250px minimum in normal
  page flow — keys are slightly wide-oval until Phase 3 lets the tray flex taller. In-browser
  visual pass happens in Phase 4 as planned.

**Phase 1 (2026-07-22):**

- **New component:** `app/src/features/trips/TripsSheet.tsx`. Follows the `TripEditSheet` /
  `SettingsSheet` pattern exactly (backdrop, focus trap, Escape, exit-then-commit with
  `EXIT_MS = 180`, background scroll lock, reduced-motion skip). Dialog `aria-label` is
  **"Today’s trips"** (curly apostrophe, matching app copy); backdrop close button is
  **"Close trip list"**. Renders the untouched `TripList`, the heading + "n entries · £total"
  count line (hidden while loading/error), the moved loading/error/empty copy (wording
  unchanged), and a Done button.
- **Sheet stacking:** trips sheet container is `z-40`; `TripEditSheet` (`z-50`, rendered
  after it) stacks above. `TripsSheet` takes a `suspended` prop (true while `editingId` is
  set): while suspended its document-level Escape/Tab handler returns early, so one Escape
  closes only the edit sheet and a second closes the trips sheet (tested). A `[suspended]`
  effect re-focuses the sheet if the edit sheet's focus restore lands on `body` (card was
  deleted). Body scroll-lock nests correctly (each sheet restores the previous overflow).
- **Meter API decision:** `Meter` gained an optional `onOpen?: () => void` prop and stays
  presentational. With `onOpen` it renders its root as a real `<button type="button">`
  (internal `<p>`/`<div>`s became `<span>`s with explicit display classes so the markup is
  valid inside a button) — no `aria-label` on the button, so the accessible name is the
  visible content and screen readers still hear the total (tests match `/today.s takings/i`).
  Without `onOpen` it renders the old `<section aria-label>`. The chevron `›` is
  `aria-hidden` and only rendered when interactive; the trips line is now 11.5px per the
  mockup. Reveal/count-up logic untouched; the sheet toggling cannot replay it because the
  meter never unmounts.
- **Press affordance gotcha:** `.meter-tap:active` uses the independent CSS `scale`
  property, **not** `transform` — `.meter-card.arrive`'s animation fill holds `transform`
  forever after the reveal and would swallow a transform-based press. `scale` composes with
  it. (`.trips-done:active` does the same.)
- **CSS added** (`index.css`): `.meter-tap`, `.trips-panel`, `.trips-scroll` (bottom fade
  mask + hidden scrollbar), `.trips-done`. Reuses the existing `sheet-backdrop` class and
  `sheet-up`/`sheet-down` keyframes. `.qf-row`/`.qf-chip` and the keypad untouched
  (Phase 2). Panel: `--color-bg-2`, radius 28px, floats inset 10px, `max-h min(560px,
  100svh-40px)`.
- **TypeScript note:** `TripsSheet.justSavedId` is a required `string | null` (not
  optional) because `exactOptionalPropertyTypes` rejects passing a possibly-undefined value
  through to `TripList`'s optional prop.
- **Behaviour choice:** deleting the last entry from the edit sheet leaves the trips sheet
  open showing the empty state (the mockup auto-closed it; staying open is less surprising
  and needs no extra choreography).
- **Tests:** `TodayScreen.test.tsx` updated — list flows open the sheet first via an
  `openTrips` helper; new tests for hero-tap open (pointer + keyboard), Done/Escape/backdrop
  close, Escape closing only the top sheet, and the empty state. No aria-label wording
  changed; all prior assertions kept. 141 tests green; `tsc -b`, `eslint . --max-warnings 0`,
  `vite build` all clean.
- **Expected state:** the page still scrolls (console untouched) — that is Phase 3's job.

---

## Design intent & non-negotiables

**The problem being fixed.** The driver (the user's dad) wants today's takings and the fare
input on the **same screen with no scrolling**. Today the tab is a scrolling page: hero, then a
tall input console (the app's keypad keys are full-width `aspect-square` circles, making the
console alone taller than most viewports), then the trip list. Logging a fare and glancing at
the total can require scrolling. The fix trades the always-visible trip list for an
always-visible calculator.

**The approved answer (the mockup, exactly):**

1. **One fixed vertical stack**, top to bottom: app header (date, sync, gear) → takings hero →
   input console. The console ends flush above the tab bar. **Nothing on this screen scrolls.**
2. **The hero absorbs the trip count.** The existing meter strip becomes a "`9 trips ›`" line
   inside the hero card. The **whole hero is tappable** and opens the trips sheet (it presses
   down slightly on tap, `scale(.99)`). The count-up reveal is unchanged.
3. **The trips sheet** slides up over the screen (backdrop veil + rounded sheet, same pattern
   as the app's existing sheets): "Today" heading, entry count and day total, then the existing
   compact-card list — the **only scrollable thing anywhere** — and a full-width **Done**
   button. Tap a card → the existing `TripEditSheet` opens above it, unchanged. Swipe-to-delete
   keeps working inside the sheet.
4. **The card-machine console.** Segmented category control, then the amount display + accent
   rule, then **one grid on the recessed keypad tray**: digit keys (1–9, 00, 0, ⌫) in three
   columns on the left, and the **four quick-fare presets as their own column on the right**,
   separated by a hairline (`--color-line`) divider. Then the Add button. The keys flex to soak
   up remaining height, staying near-circular.
5. **Quick fares are visibly NOT digit keys**: flat **amber-soft pills** (`--color-amber-soft`
   fill, thin amber `color-mix` ring, amber text, muted small `£` prefix) against the raised
   white embossed digit keys. While the amount equals a preset the pill fills **solid in the
   active category accent with white text** (amber for Standard Fare, teal for School Run).
   No caption text above the column (the user removed "QUICK").

**Explicitly changed (confirmed with the user):**

- The trip list leaves the main screen entirely; the count in the hero (plus "›") is the only
  trace. The old "Today / n entries" page section is gone.
- The horizontal quick-fares chip row between the amount and the keypad is gone; the presets
  live in the grid's fourth column instead.
- The quick-fare lit state upgrades from a tinted outline to a **solid accent fill**.

**Non-negotiable (must survive unchanged):**

- Chips fill the amount; **Add stays the single confirm**. Tapping the lit chip again clears
  the amount (matching the mockup) only if that matches current app behaviour — otherwise keep
  the app's current chip-tap semantics and record the choice in Hand-off Notes.
- Newest fare first in the sheet's list; tap to edit; swipe left to delete; entrance animation.
- The edit/delete aria-labels asserted by tests keep their exact wording.
- The hero count-up fires once per open; opening/closing the trips sheet must not replay it.
- `QuickFares` presets still come from `useQuickFares()` (settings-editable, defaults
  immediately); the Settings sheet's preset editor is untouched.
- **Graceful fallback on very short viewports:** the design target is the driver's phone with
  zero scrolling, but if the viewport is too short to hold the stack at minimum key sizes, the
  page may scroll rather than crush the keys. Implement as a minimum-height guard, not as a
  redesign.

---

## Visual source of truth

`docs/today-oneview-mockup.html` — approved by the user in this exact state (centred trips
count with no "latest" line, no "QUICK" caption). It uses the app's real tokens. Concrete
values to lift, relative to the codebase:

- **Hero:** existing `meter-card` treatment; trips line `11.5px / 750` in `--color-ink-2` with
  a muted `›` chevron; whole card tappable with `scale(.99)` active press.
- **Tray grid:** recessed `keypad-tray` finish; digits area 3 equal columns × 4 rows, ~9px gap;
  preset column ~26% width behind a `1px --color-line` left hairline with ~10px padding.
- **Digit keys:** existing `keypad-key` raised finish, `border-radius: 100px`, flexing height
  (near-circular), font ~22px, ⌫ in `--color-ink-2`.
- **Preset pills:** `--color-amber-soft` fill; inset ring `1px color-mix(amber 22%,
  transparent)`; amber text ~16px/750; small muted `£`. Lit: solid category accent fill, white
  text, soft accent shadow. Keep the `--qf-accent`-style inline accent so it re-tints live as
  the segmented control flips.
- **Trips sheet:** backdrop veil; sheet on `--color-bg-2`, radius ~28px, grab handle, "Today"
  heading + "n entries · £total" count line, the existing card list, a panel-fill **Done**
  button. Internal list scrolls with a bottom fade mask.
- **Add button:** unchanged from the app (amber gradient, green "✓ Added" flash).

The mockup's phone frame is 772px tall; real devices differ. Fit the real viewport, not the
frame.

---

## What changes, by zone (no code here)

**Zone 1 — the app shell (`app/src/app/AuthedApp.tsx`).**

- The single wrapper div currently gives **both** tabs `overflow-y-auto` and `pb-[96px]` for
  the tab bar. Today needs a **non-scrolling flex column** filling the viewport; Stats must
  keep exactly its current scrolling behaviour. Make the wrapper's scroll/padding behaviour
  conditional on the active tab (or restructure so each screen owns its scroll container) —
  whichever reads cleanest, without touching the providers or the lifted subscription. Record
  the approach.
- The console must end above the `TabBar`; account for the tab bar's height in the fixed stack.

**Zone 2 — `TodayScreen.tsx`.**

- Becomes the fixed stack: header → hero → console. The entries section (heading, count,
  loading/error/empty states, `TripList`) moves out of the page flow and into the new trips
  sheet. Loading/error/empty presentation moves with the list into the sheet; the hero's
  loading dim already covers the pre-data moment on the main screen.
- Owns the sheet open/close state, and continues to own `editingId` and the mutation handlers
  (`addTrip`, `saveEdit`, `removeTrip`) unchanged.

**Zone 3 — the hero (`app/src/ui/Meter.tsx`).**

- The meter strip's "n trips" line gains the `›` chevron and the card becomes tappable to open
  the sheet. Keep `Meter` presentational: an optional callback prop (for example `onOpen`) or a
  wrapping interactive element in `TodayScreen` — pick what keeps semantics right (a real
  `<button>` or `role="button"` with keyboard access) and record it. The reveal/count-up logic
  is untouched.

**Zone 4 — the trips sheet (new, `app/src/features/trips/`).**

- A new sheet component (suggested `TripsSheet.tsx`) following the app's existing sheet
  patterns (`TripEditSheet` / Settings sheet): backdrop, rounded panel, grab handle, focus
  trap, Escape/backdrop dismiss, exit animation, background scroll lock, reduced-motion skip.
- Renders the existing `TripList` unchanged inside its scrollable region, plus the heading,
  count + day total line, and the Done button. `TripEditSheet` stacks above it when a card is
  tapped (verify z-index/focus layering between the two sheets).

**Zone 5 — the console (`Keypad.tsx`, `QuickFares.tsx`, `TodayScreen` composition).**

- Compose keypad + presets side by side on **one shared tray**: the digit grid left, the
  preset column right behind the hairline. Options: a thin wrapper component, or layout props
  on `Keypad`. Keep `Keypad`'s `compact` mode working for `TripEditSheet` (which keeps the
  plain 3-column layout, untouched).
- `QuickFares` becomes/gains a **vertical column variant** with the new pill styling. Props
  and semantics (`amounts`, `value`, `accent`, `onPick`, `aria-pressed`) stay; the horizontal
  `.qf-row` presentation goes. Keys must no longer be full `aspect-square` — they flex within
  the grid so the whole console fits the viewport.

**Zone 6 — styles (`app/src/styles/index.css`).**

- New/changed classes for: the fixed stack, the hero trips line + press state, the shared tray
  grid, the preset column (divider, pill finish, solid lit state), the trips sheet, and the
  short-viewport fallback guard. Replace the `.qf-row`/`.qf-chip` block as needed. No new
  tokens, no raw hex.

**Zone 7 — tests.**

- `TodayScreen.test.tsx` asserts flows that now live behind the sheet: update tests to open
  the sheet first where needed. **Do not weaken assertions** — the edit/delete aria-label
  wording, the meter total, and add-flow behaviour must still be asserted. `QuickFares.test.tsx`
  updates for the new markup/classes but keeps the fill-not-add semantics assertions. Add a
  small test that the hero tap opens the sheet.

**Unchanged (verify, do not edit for its own sake):** `TripEditSheet` internals, `TripList`
internals (it just moves), `amount.ts`, `todaySelection.ts`, `AmountDisplay`, `AmountRule`,
`Segmented`, the Settings gear/sheet, the data layer, auth, toasts, the sync indicator, the
manifest/icons, and the entire Stats tab.

---

## Phase 1 — Trips list into a bottom sheet; hero absorbs the count and opens it

**Goal:** the trip list leaves the page and lives in a new bottom sheet opened by tapping the
hero (which now shows "n trips ›"). The page may still scroll after this phase (the console is
untouched); what matters is the sheet is complete and everything still works. No git, no deploy.

**Scope (in):** Zones 2 (partially), 3, 4, 6 (sheet + hero styles), 7 (test updates for the
moved list). Build `TripsSheet` with full a11y parity to the app's existing sheets; wire hero
tap; move loading/error/empty states into the sheet; verify `TripEditSheet` stacks correctly
above it.

**Scope (out):** the console/keypad/quick-fares rework (Phase 2); the no-scroll frame
(Phase 3); deploy; git.

**Acceptance criteria:**

- The main page no longer renders the entries section; the hero shows the trips count with the
  chevron and opens the sheet on tap (pointer and keyboard), with the press affordance.
- The sheet matches the mockup (heading, count + day total, card list, Done), scrolls
  internally, dismisses via Done / backdrop / Escape with the exit animation, locks background
  scroll, traps focus, and skips motion under reduced motion.
- Inside the sheet: tap a card → `TripEditSheet` opens and works (save, delete, close); swipe
  left deletes; newly added fares appear; loading/error/empty states render sensibly.
- The count-up reveal still fires once per open and is not replayed by sheet open/close.
- All checks green from `app/` with zero warnings; no aria-label wording changes.

**Definition of done:** list fully relocated, sheet polished, checks green. Update Status and
Hand-off Notes (component names, Meter API decision, layering notes), then stop.

---

## Phase 2 — Card-machine console: digit grid + quick-fare column

**Goal:** the input console becomes the mockup's card-machine: one tray holding the 3-column
digit grid and the visually distinct preset column behind a hairline, with the solid-accent lit
state. The page may still scroll; the console just has its final internal layout. No git, no
deploy.

**Scope (in):** Zones 5, 6 (console styles), 7 (`QuickFares.test.tsx` updates). Keep
`Keypad`'s `compact` mode (edit sheet) pixel-identical to today. Chips keep fill-don't-add
semantics and `aria-pressed`; the lit accent still flips live with the segmented control.

**Scope (out):** the fixed frame (Phase 3); any change to `TripEditSheet`'s keypad; deploy; git.

**Acceptance criteria:**

- One tray, digits left (1–9 / 00, 0, ⌫ order preserved), presets right behind a `--color-line`
  hairline; preset pills match the mockup (amber-soft flat fill, ring, £ prefix; solid category
  accent + white text while the amount equals the preset).
- Tapping a preset fills the amount; Add confirms; keypad typing diverges the value and the
  pill unlights. Ripple/haptic behaviour on digit keys is preserved.
- The edit sheet's compact keypad is unchanged. All checks green with zero warnings.

**Definition of done:** console matches the mockup's grid relative to the codebase, checks
green. Update Status and Hand-off Notes (component/API decisions), then stop.

---

## Phase 3 — Lock the frame: one fixed screen, no page scroll

**Goal:** the Today tab becomes the single fixed stack: header, hero, console filling the
viewport exactly, console flush above the tab bar, **no page scrolling**, keys flexing to
absorb the height. Stats keeps its scrolling untouched. No git, no deploy.

**Scope (in):** Zones 1, 2 (final stack), 6 (frame styles + short-viewport fallback guard).
Verify on real viewport heights: a tall phone, the driver's phone, and a deliberately short
viewport to prove the fallback (page scrolls rather than crushing keys below their minimum).

**Scope (out):** deploy; git.

**Acceptance criteria:**

- On the driver's phone-sized viewport: zero page scroll on Today; hero, console and Add all
  visible; keys near-circular; nothing clipped behind the tab bar; no layout jump when the
  keyboard state or sheet opens.
- Stats tab scrolling, padding and appearance are byte-for-byte untouched; instant tab
  switching still holds.
- Short-viewport fallback works. All checks green with zero warnings.

**Definition of done:** the no-scroll experience is real on-device-sized viewports, Stats
undisturbed, checks green. Update Status and Hand-off Notes (the shell approach chosen, any
viewport constants), then stop.

---

## Phase 4 — Verify and deploy

**Goal:** prove the change is complete and non-regressing, then get it onto the live app the
driver uses.

**Scope (in):**

- Full Today regression: add via preset and via keypad (toast, green flash, hero count-up);
  open the sheet from the hero; edit and delete from the sheet (tap and swipe); loading /
  error / empty states in the sheet; settings gear + quick-fare preset editing still reflected
  in the column; offline add then reconnect sync; reduced-motion pass; keyboard-only pass.
- Confirm the Stats tab is completely unchanged across all its periods.
- Visual check against `docs/today-oneview-mockup.html` on a real viewport (`npm run build`
  then `npm run preview`, or the installed PWA).
- All automated checks green from `app/`.
- **Deploy to the live host.** Prior work established the live target is **Firebase Hosting**
  (`taxi-tracker-70f05`, `https://taxi-tracker-70f05.web.app`), deployed non-interactively from
  the repo root with the service account:
  `GOOGLE_APPLICATION_CREDENTIALS=<absolute path>/migration/serviceAccountKey.json npx
  firebase-tools deploy --only hosting --project taxi-tracker-70f05 --non-interactive`.
  **Gotcha: the credentials path must be absolute**, or auth fails. Confirm with the user this
  is still the live URL before deploying.
- On-device check against the live URL, ideally on the driver's phone: no scroll, everything
  reachable, sheet works.

**Scope (out):** git and the PR (Phase 5).

**Acceptance criteria:** regression passes, Stats untouched, deployed to the confirmed live
host, correct on a real device, all checks green.

**Definition of done:** verified and live. Update Status and Hand-off Notes (deploy result,
on-device outcome), then stop.

---

## Phase 5 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is
the **only** phase that touches git.

**First, check the branch and PR situation (it may have moved — do not assume):**

- The working branch at plan time was `feat/calendar-stats` (PR #15, recorded complete).
  Determine the correct base with `git`/`gh` so the PR shows a **clean diff of only this
  change** — if #15 is merged, branch off `main`; if not, pick the base holding the shipped
  app. `gh` is authenticated as **Protonicwave**; the repo is
  `https://github.com/Protonicwave/taxi-tracker`.
- Create a branch such as `feat/today-one-screen`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. The working tree carries
  files that must **not** be committed: `daily_logs.csv`, `daily_log.csv`,
  `migration/package.json`, `migration/import-new.mjs`, `migration/mint-token.mjs`,
  `migration/set-password.mjs`, `migration/package-lock.json`, `run.bat`, `run-prod.bat`, and
  the loose images (`circle.PNG`, `click.PNG`, `error.PNG`, `icon.jpeg`, `table.PNG`,
  `timing.PNG`, `work.PNG`). Verify `app/.env` and `migration/serviceAccountKey.json` stay
  ignored (`git check-ignore`). The staged diff must contain **only** the in-scope app files,
  `docs/today-oneview-mockup.html`, and this plan doc.
- Commit with a clear message in UK English plus the repo's standard co-author trailer.
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** Fit the whole Today tab on one screen
>
> The Today tab no longer scrolls. The day's total and the fare calculator are now always on
> screen together, which is how the driver wants to use it.
>
> The list of trips has moved behind the total. The total card now shows the number of trips,
> and tapping it slides the list up. From there you can still tap a trip to edit it or swipe
> it to delete it, exactly as before.
>
> The calculator is laid out like a card machine. The number keys sit on the left, and the
> four quick fare buttons sit in their own column on the right, styled differently so they are
> easy to tell apart from the number keys. Picking a quick fare fills in the amount and lights
> the button in the colour of the selected fare type. Add is still the only button that saves
> a trip.
>
> Nothing changes about how trips are stored, added, edited or deleted, and the Stats tab is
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

- **Mockup / visual source of truth:** `docs/today-oneview-mockup.html` (approved state:
  centred trips count, no "QUICK" caption, solid-accent lit presets).
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, Visual Source of Truth,
  deploy notes); `TODAY_REDESIGN_PLAN.md` (console + token set); `TODAY_ENTRY_CARDS_PLAN.md`
  (the card list that moves into the sheet); `TRIP_EDIT_SHEET_PLAN.md` (sheet patterns +
  compact keypad); `QUICK_FARES_PLAN.md` (preset semantics + settings editor);
  `HERO_COUNTUP_PLAN.md` (the reveal that must not replay); `INSTANT_TABS_PLAN.md` (the lifted
  subscription that must not move).
- **Files at the centre of this change:** `app/src/app/AuthedApp.tsx`,
  `app/src/features/trips/TodayScreen.tsx`, `app/src/ui/Meter.tsx`, a new
  `app/src/features/trips/TripsSheet.tsx`, `app/src/features/trips/QuickFares.tsx`,
  `app/src/ui/Keypad.tsx`, `app/src/styles/index.css`, and the tests
  `TodayScreen.test.tsx` / `QuickFares.test.tsx`.
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Hosting:** Firebase Hosting (`taxi-tracker-70f05`, `https://taxi-tracker-70f05.web.app`),
  service-account non-interactive deploy (absolute credentials path). Confirm with the user
  before deploying.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 5.
