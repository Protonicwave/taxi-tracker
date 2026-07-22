# Trip Edit Sheet — Compact Progressive-Disclosure Redesign

A focused plan to replace the current full-console trip editor with the approved **Option A**
compact sheet: tap a fare and a **short bottom sheet** opens showing just the decision being made
— two big **category chips** and the **amount shown large**. The keypad appears **only when the
amount is tapped**, growing the sheet in place. A category fix becomes two taps with no keypad on
screen, and the sheet fits every viewport (killing the current clipping bug where the category
control and amount are cut off the top of short screens). Each phase is executed in a **separate
chat session**. This document is the single source of truth for progress and hand-off between
sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`), the Today redesign
(`TODAY_REDESIGN_PLAN.md`), the entry-cards work (`TODAY_ENTRY_CARDS_PLAN.md`, which introduced
tap-to-edit + swipe-to-delete on the cards) and the hero count-up (`HERO_COUNTUP_PLAN.md`). Read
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
4. Open the approved mockup, `docs/trip-edit-mockup.html`, in a browser and select
   **"A · Compact sheet"** in the switch. Tap a fare, flip the chips, tap the amount, type, save.
   That is the exact target behaviour. Match it, relative to the codebase. (Options B and C in
   the same file were **rejected** — they are comparison material only.)
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with anything
   the next session needs (decisions, deviations, gotchas, final names), and save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- Change **only** the trip editor (the sheet opened by tapping a fare card) and the small
  save-feedback flash on the list. Do **not** change the add console (its `Segmented`, full-size
  `Keypad`, `AmountDisplay`, `AmountRule` and Add button stay exactly as they are), the swipe-to-
  delete gesture, the data layer, or how amounts are stored (**pounds** in Firestore; the pennies
  string is only ever an input representation).
- The card-machine amount semantics are untouched: `applyKey` / `parseAmount` / `formatAmount` /
  `amountToInput` in `app/src/features/trips/amount.ts` stay the single source of amount logic.
  The editor still opens **prefilled** with the fare's current amount and typing appends digits
  from the right, exactly as the mockup does.
- Category selection in the sheet does **not** auto-save. **Save changes** commits; ✕, backdrop
  and Escape cancel. (Option C's commit-on-select was considered and not chosen.)
- Save stays **disabled** while the amount parses to nothing (e.g. deleted to zero) — the
  existing `canSave` rule.
- All the sheet's accessibility must survive the rebuild: `role="dialog"` + `aria-modal`, the Tab
  focus trap, Escape-to-close, focus restore to the previously focused element, and the
  background scroll lock. Chips need a pressed state for screen readers; the tappable amount
  needs a clear label.
- The sheet must be **impossible to clip**: on any viewport it either fits or scrolls internally.
  The bug that motivated this work (top of the sheet cut off on short screens, screenshot
  `click.PNG`) must be dead.
- **Reduced motion snaps everything**: sheet appears/disappears without sliding, the keypad
  reveals instantly, no rule transition, no green flash. The existing global reduced-motion guard
  should do most of this for free — verify it.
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
| 1 | The compact sheet (structure: chips, tappable amount, hidden keypad) | DONE |
| 2 | Motion & polish (unfold, live accent, close animation, saved flash) | DONE |
| 3 | Verify against the mockup | DONE |
| 4 | Commit and PR | DONE |

**All phases complete.** PR: https://github.com/Protonicwave/taxi-tracker/pull/13

**Last updated:** 2026-07-22 (Phase 4 complete — plan finished).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 4 (2026-07-22):**

- **PR:** https://github.com/Protonicwave/taxi-tracker/pull/13 — "A smaller, calmer editor for
  fixing a trip", targeting `main`, description as specified in this plan. Both CI checks
  (`build_and_preview`, `Deploy Preview`) green.
- **Base:** PR #12 (hero count-up) had merged, and `feat/hero-countup`'s three-dot diff against
  `origin/main` was empty, so `feat/trip-edit-sheet` was branched off `origin/main` (821ae80)
  with the working tree carried over. Commit `f23f6d3`.
- **Staged diff is exactly the nine intended files** (sheet, chips, Keypad, TripList,
  TodayScreen + tests, index.css, mockup, this plan) — verified again via the PR's file list.
  The CSVs, migration files, bat files and loose images stayed out; `app/.env` and
  `migration/serviceAccountKey.json` confirmed ignored via `git check-ignore`.
- **All checks re-run green from `app/` immediately before the commit** (tsc -b, eslint 0
  warnings, vitest 67/67, vite build).
- The pre-existing 1px swipe-delete sliver noted in Phase 3 remains a possible follow-up after
  a device check; it is not in this PR.

**Phase 3 (2026-07-22):**

- **How it was verified (no phone available — all headless).** Playwright's CLI (via `npx`,
  cache-only, nothing added to the repo) driving the installed Edge gave true 390-wide
  viewports (plain `msedge --headless --screenshot` clamps to a 492px minimum — useless for
  phone widths). A throwaway harness (`app/harness.html` + `app/src/harness.tsx`, **deleted
  after**) mounted the real `TripEditSheet` + `TripList` with `TodayScreen`'s exact wiring
  plus URL-param click scripting and an on-page timing log; a scratchpad copy of the mockup
  got a matching auto-driver. Side-by-side screenshots covered: closed sheet, chip-only
  two-tap (keypad stays hidden, rule stays muted), keypad unfold + typing (prefill append:
  £12.40 → "5" → £124.05), chip-flip live recolour (rule + chip teal, both apps identical),
  the saved flash (caught mid-animation: green on the edited card's amount only, sheet
  already gone), cancel via ✕, and rapid reopen. The timing log measured exit-then-commit at
  180–196ms real time on save/close. Escape / backdrop / delete paths rest on the test suite.
- **Mockup bug found and fixed (one word).** The mockup's `.amtBtn .rule` was an inline
  `<span>` — width/height/margin never applied, so **the mockup never painted the amount rule
  at all** (probe: 0.0px wide, `display:inline`). The app follows the plan's explicit spec
  (3px, 40px → 64px live in the accent). Added `display:block` to the mockup's `.rule` so the
  source of truth paints what the plan specifies; re-captured screenshots confirm mockup and
  app rules now match exactly in rest and live states.
- **The original bug is dead.** 390×600: everything fits, keypad open or closed. 390×333:
  the sheet caps at `100svh-40px` and scrolls internally — grab/header/chips/amount always
  reachable, nothing clipped. The `click.PNG` failure cannot recur.
- **Reduced motion** (`--force-prefers-reduced-motion`): tap and commit land the **same
  millisecond** for save and close (instant dismiss path), the sheet vanishes at once, no
  flash (amount plain ink), keypad + 64px rule snap with no transition artefacts.
- **Regression sweep.** Add console identical by construction: git diff shows the console JSX
  in `TodayScreen` untouched and `Keypad`'s non-compact branch resolves to the byte-equal
  class set. `index.css` removals are only `@theme` → `@theme static` and the sheet-up
  retiming; all else additive. School Run teal now renders app-wide (chips, dots, card accent
  bars — confirmed in screenshots) and **reads as the design, not a regression**. Swipe,
  stagger, data layer, toasts, count-up: untouched by diff; 67/67 tests green.
- **Build + preview pass:** production build boots cleanly to the sign-in screen (no white
  screen). Headless auth isn't possible, so the editor run-through used the dev server
  harness (same source and CSS pipeline). A quick PWA check on the phone is still worthwhile
  when the device is to hand.
- **⚠ Pre-existing observation for a device check (NOT this change, do not fix in this PR):**
  in headless Edge the **first** card in the list can show a ~1px sliver of the red
  swipe-delete under its amount at the card's bottom edge — subpixel rounding of the surface
  height against the track's `overflow:hidden` clip. It reproduces with and without the sheet
  open, at dpr 1 and 3, and predates this work (this branch's `TripList` diff is flash-only,
  no layout). If it shows on the real phone, fix it in a follow-up (e.g. inset the delete or
  give the track a panel background).
- All checks green from `app/` (tsc -b, eslint 0 warnings, vitest 67/67, vite build;
  AuthedApp chunk 106.67 kB — hash unchanged from the pre-verification build). No git action
  taken. Working tree for Phase 4: the Phase 1–2 files, `docs/trip-edit-mockup.html` (the
  `display:block` fix) and this plan.

**Phase 2 (2026-07-22):**

- **Close animation is exit-then-commit.** `TripEditSheet` gained `dismiss(action)`: every way
  out (save, delete, ✕, backdrop, Escape) sets a `closing` state — which adds `.is-closing` to
  the panel and backdrop (new `sheet-down` / `sheet-fade-out` keyframes, 180ms, `forwards`) and
  `pointer-events-none` to the overlay root — then runs the parent callback via a 180ms
  `setTimeout`. The parent callback is what unmounts the sheet, so **`editFare`/`deleteFare`,
  the toast and the flash all land ~180ms after the tap**, right as the sheet finishes leaving
  (the mockup commits first; this inversion avoids snapshotting the entry in `TodayScreen` —
  a delete would otherwise unmount the sheet mid-exit because `editingEntry` derives from
  `entries`). `dismiss` is re-entry-guarded, takes the instant path under reduced motion
  (module-local `prefersReducedMotion`, the codebase's fourth copy — that is the idiom), and
  the timeout is deliberately never cleared: it carries the user's action. The Escape handler
  now goes through a `dismissRef` (replacing `onCloseRef`). `TodayScreen`'s callbacks are
  **unchanged**.
- **Keypad unfold:** the conditional render now sits inside an always-mounted `.edit-pad-exp`
  grid expander (`grid-template-rows: 0fr → 1fr`, 220ms). The `Keypad` itself still mounts only
  when `padOpen` — keeps it out of the a11y tree and the focus order while hidden, and the
  existing "keypad hidden" test query semantics — the pre-existing grid container is what
  transitions, so the unfold still animates.
- **Live rule:** `.edit-amt-rule` gained transitions + `.is-live` (64px, accent via an inline
  `--edit-accent` var). The sheet computes `accent` once from `category` and feeds both the rule
  and the keypad ripple, so flipping chips recolours both immediately.
- **Saved flash (Zone 4):** `TodayScreen` keeps `justSavedId` (one-shot, cleared by a 700ms
  `flashTimer`; both flash timers share one unmount cleanup); `TripList` takes an optional
  `justSavedId` prop and `SwipeRow` a `flash` boolean → `.card-amt-flash` on the `.card-amt`
  span (`amt-flash` keyframes, green→ink, 700ms). The `rows` memo, `seenIds`/stagger and swipe
  machinery are untouched.
- **Entrance aligned to the mockup:** `sheet-up` is now 16px / `var(--duration-base)` /
  `var(--ease-standard)` (was 14px / `ease`). Backdrop fade-in unchanged.
- **Tests (12 in `TodayScreen.test.tsx`, 67 total):** jsdom has no `matchMedia`, so the guard
  makes tests run the *animated* path with real 180ms timers — every assertion after a close
  action now awaits (`waitFor`); new test asserts the flash class lands on the saved card's
  amount only. No fake timers needed.
- **Verified headlessly** (throwaway harness page mounting the real sheet, deleted after; Edge
  screenshots): closed state (no keypad, muted 40px rule), keypad-open (pencil hidden, rule
  64px amber), and chip-flip (rule + chip teal). Animation *timings* and the flash can't be
  screenshotted — Phase 3's side-by-side run-through covers those. Reduced-motion reasoning:
  all new motion is `@layer components`, the unlayered global guard beats it; the JS paths
  (dismiss, haptics) check `prefersReducedMotion` themselves.
- All checks green from `app/` (tsc -b, eslint 0 warnings, vitest 67/67, vite build; AuthedApp
  chunk 106.67 kB, +0.73 kB). No git action taken.

**Phase 1 (2026-07-22):**

- **Component names/choices:** the chips control is `CategoryChips` at
  `app/src/features/trips/CategoryChips.tsx` (props: `value`, `onChange`, `ariaLabel`; it builds
  its own options from `FARE_CATEGORIES` + `CATEGORY_META`, so no options prop). The compact
  keypad is a **`compact` prop on the shared `Keypad`** (`app/src/ui/Keypad.tsx`) that swaps
  Tailwind sizing classes only (58px fixed circular keys, 9px gap, 18px tray radius, 12px tray
  padding, 19/18px labels); the default (add console) class set is byte-identical to before.
- **Sheet structure** (`TripEditSheet.tsx`): grab handle → header (unchanged labels) → chips →
  tappable amount button → conditional keypad (`padOpen`, one-way) → Save (`Button`, `mt-[13px]`)
  → Delete (unchanged). `.input-console` wrapper removed. The keypad currently mounts/unmounts
  instantly — Phase 2 replaces that conditional render with the grid-rows expander.
- **Clipping fix:** panel gets `max-h-[calc(100svh-40px)] overflow-y-auto overscroll-contain`.
  Verified headlessly (Edge screenshots) at 390×600 (everything fits, both keypad states) and
  390×333 (internal scroll, header/chips always reachable).
- **Sheet background is now `bg-bg`** (the greige canvas), not white — that is what the mockup's
  `.esheet` uses, and the white chips/keys need it for contrast.
- **A11y added:** chips are `role="group"` ("Fare category") with `aria-pressed`; the amount
  button's label is `` `Amount £{value} — change amount` `` plus `aria-expanded`; the pencil is
  `invisible` (kept in layout) once the keypad is open. Focus trap / Escape / focus restore /
  scroll lock / dialog name all carried over untouched.
- **⚠ Deviation worth knowing: `@theme` → `@theme static` in `index.css`.** While verifying the
  chips, the School Run chip rendered with no teal at all: Tailwind v4 tree-shakes `@theme`
  variables that nothing in compiled CSS references, and `--color-teal` was only ever consumed at
  runtime via `accentVar()` inline styles — so it was **never emitted**, and every School Run
  accent in the shipped app (card accent bar, keypad ripple, amount rule) has been silently
  transparent. `static` force-emits all tokens. This is a one-word global change and a genuine
  bug fix, but it means School Run teal accents now visibly appear app-wide — Phase 3's
  regression sweep should confirm that reads as intended (it is the design), not as a regression.
- **Tests:** `TodayScreen.test.tsx` extended (11 tests): keypad hidden-then-shown (scoped
  `within(dialog)` — the add console's keypad/segmented share accessible names, so always scope
  sheet queries to the dialog), chip edit saved, keypad edit saved (append-to-prefill), Save
  disabled at zero, cancel via ✕/Escape/backdrop (backdrop found as the "Close editor" button
  *outside* the dialog), delete-from-sheet. The pre-existing edit test passes unchanged.
- All checks green from `app/` (tsc -b, eslint 0 warnings, vitest 66/66, vite build; AuthedApp
  chunk size unchanged at 105.94 kB). No git action taken.

---

## Design intent & non-negotiables

**The problem being fixed.** Tapping a fare card opens `TripEditSheet`, which reuses the entire
add console — segmented control, 44px amount readout and the full-size keypad — inside a bottom
sheet. Two problems:

1. **It is too much.** An edit is usually a tiny correction (wrong category, or a mistyped
   amount), yet the heaviest tool in the app fills the screen for it.
2. **It clips.** The sheet is bottom-anchored with no max-height or internal scroll, and the
   background scroll is locked. On short viewports the top of the sheet — the title, the ✕, the
   category control and the amount — is pushed off-screen and unreachable, leaving only the
   keypad, Save and Delete visible (see `click.PNG`). The user literally could not see that
   category editing existed.

**The chosen answer (Option A in the mockup): a sheet only as big as the decision.**

- Tap a fare → a **short sheet**: grab handle, "Edit trip" + ✕, two **category chips** (Standard
  Fare, School Run — each with its accent dot, the selected one tinted and outlined in its
  accent), and the fare's **amount shown large** with a small pencil hint and a short underline
  rule beneath it. Then **Save changes** (the amber primary button) and **Delete trip** (the red
  text link).
- **Fixing the category is two taps**: chip → Save. No keypad ever appears.
- **Tapping the amount unfolds a keypad** inside the sheet — the sheet grows in place with a
  smooth height animation; the pencil hides and the underline rule widens and takes the selected
  category's accent (the "live" state). Typing edits the prefilled pennies string card-machine
  style. The keypad, once open, stays open until the sheet closes.
- **The accent follows the chips live**: flipping Standard Fare ↔ School Run recolours the live
  underline (and the keypad ripple) immediately — the same accent language as the add console.
- **On save**, the sheet closes (animating out), the toast fires as today, and the edited card's
  amount **flashes green** briefly in the list — the point-of-action reward, matching the mockup.
- **Delete trip** behaves as today (delete + toast); swipe-to-delete on the card is untouched.

**Non-negotiable (must survive unchanged):** the add console and its components' appearance and
behaviour; swipe-to-delete; tap-card-to-edit as the entry point; `editFare` / `deleteFare` and
the optimistic persist pattern in `TodayScreen`; the "Trip updated" / "Deleted" toasts; all
existing tests' intent (they may be updated to the new structure, not weakened).

---

## Visual source of truth

`docs/trip-edit-mockup.html`, switch set to **"A · Compact sheet"**. It uses the app's real
tokens. The exact target values to lift (mockup CSS names in brackets; map `--base` = 220ms =
`--duration-base`, `--fast` = 120ms = `--duration-fast`, `--ease` = `--ease-standard`):

- **Sheet:** backdrop is the existing `sheet-backdrop` wash (45% meter-bg mix) fading in ~200ms;
  the panel slides up ~16px over ~220ms (`sheetup`); **closing** reverses it — panel slides down
  and backdrop fades out over ~180ms (`sheetdown` / `fadeout`) before unmounting. A **grab
  handle** (36×4px, line colour, pill) sits centred at the top. Top radius 24px (as today).
- **Header:** "Edit trip" at 15px/750 with the ✕ button — as the current sheet.
- **Category chips (`.chip`):** a flex row, 8px gap, each chip `flex:1`, padding ~12px 10px,
  radius 14px, 1.5px border in the line colour, 13.5px/700 ink-2 text, with a 9px round **accent
  dot** always in the category's accent. **Selected:** border in the accent at ~55% strength,
  background the accent at ~10% over white, text ink. Colour/border transitions ~120ms.
- **Amount readout (`.amtBtn`):** a full-width centred **button**. Value ~38px/700 mono with a
  smaller muted `£` (~20px); a muted pencil `✎` after it; beneath, a **rule** 3px tall, 40px
  wide, line colour. **Live state** (keypad open): pencil hidden, rule widens to 64px and takes
  the selected category's accent; both transitions ~220ms.
- **Keypad reveal (`.exp`):** the CSS grid-rows trick — a container animating
  `grid-template-rows: 0fr → 1fr` over ~220ms with the standard ease, inner wrapper
  `min-height: 0; overflow: hidden`. The sheet's own height grows with it; nothing jumps.
- **Keypad (compact, `.pad`):** the recessed tray look (panel-2, inset shadow, radius ~18px,
  padding ~12px) with **~58px circular keys** in a 3-column grid, ~9px gap — the same key style
  (radial highlight, press-in) as the big console keypad, just smaller. Same 12 keys
  (1–9, 00, 0, ⌫), same ripple-in-accent and haptic behaviour as the existing `Keypad`.
- **Save / Delete:** the existing amber gradient primary button and the red text link, as today.
- **Saved flash (`.flash`):** after a save, the edited card's amount in the list runs a ~700ms
  colour animation from green back to ink. Reduced motion: no flash.
- All of the above sit under the existing global **reduced-motion** guard.

---

## How it works today (the starting point)

Read the real files before touching them; this is the current behaviour to build on.

- **`app/src/features/trips/TripEditSheet.tsx`** — the whole editor. Fixed full-screen overlay
  (`z-50`, bottom-anchored), backdrop button, panel with header (+✕), then a verbatim copy of
  the add console inside `.input-console`: `Segmented` (category), `AmountDisplay` + `AmountRule`
  (44px readout), full-size `Keypad`, `Button` ("Save changes"), then the red "Delete trip"
  text button. It owns `amount` (pennies string, prefilled via `amountToInput(entry.amount)`) and
  `category` state; `canSave = parseAmount(amount) !== null`; `onSave({amount, category})`. It
  has the full a11y kit to preserve: focus trap + Escape via a document `keydown` listener,
  focus-restore, body scroll lock, `role="dialog"` / `aria-modal` / `aria-label="Edit trip"`.
  **It has no max-height and no internal scroll — the clipping bug lives here.**
- **`app/src/features/trips/TodayScreen.tsx`** — owns `editingId`; renders the sheet when an
  entry matches; `saveEdit` (closes, `editFare`, "Trip updated" toast) and `removeTrip`
  (closes-if-editing, `deleteFare`, "Deleted" toast). The card list calls `onEdit(id)` on tap.
- **`app/src/features/trips/TripList.tsx`** — the compact cards: tap surface → `onEdit`,
  swipe-left → Delete behind the card. Cards re-render from the live subscription; the amount is
  the `.card-amt` span. (This is where the saved flash lands.)
- **`app/src/features/trips/amount.ts`** — the pennies-string helpers (see Golden rules).
- **`app/src/ui/Keypad.tsx`** — presentational 3×4 keypad; `onKey`, optional ripple `accent`;
  fluid key size (aspect-square grid), 24px labels. Used by the add console **and** the sheet.
- **`app/src/ui/Segmented.tsx`** — the pill control the sheet currently uses for category; the
  add console keeps using it. The sheet swaps to chips.
- **`app/src/styles/index.css`** — `@layer components` holds `.sheet-backdrop` / `.sheet-panel`
  (+ `sheet-fade` / `sheet-up` keyframes), the keypad tray/key/ripple styles, `.card-amt`, the
  motion tokens and the global unlayered reduced-motion guard (`animation/transition: none
  !important` — it beats component-layer motion, which is why new motion needs no per-rule
  guard, but verify).
- **`app/src/features/trips/TodayScreen.test.tsx`** — covers the edit flow: opens the sheet via
  the card's "Edit … of £…" label, sees `dialog "Edit trip"`, clicks "Save changes", asserts
  `editFare('b', { amount: 12.5, category: 'standard_fare' })`. Also delete, add, loading/error.
  These assertions must keep passing (the sheet keeps the same dialog name, save label and
  save-without-touching-anything behaviour).

---

## What changes, by zone (no code here)

**Zone 1 — the sheet itself (`app/src/features/trips/TripEditSheet.tsx`).** Rebuilt to the
compact layout: grab handle; header (unchanged); **chips** instead of `Segmented`; the **tappable
amount readout** with pencil + rule instead of the always-on `AmountDisplay`/`AmountRule` pair;
a **collapsed keypad region** that opens on amount tap (state: `padOpen`, one-way — it never
re-collapses while the sheet is open); Save; Delete. The `.input-console` wrapper goes — the
controls sit directly on the sheet, the keypad tray provides its own recess. All existing a11y
behaviours are kept; add: chips expose selection state (e.g. `aria-pressed`), the amount button
gets a label along the lines of "Amount £12.40 — change amount", and the newly revealed keypad
must be inside the focus trap (it is, if it is inside the panel). Safety net for every viewport:
the panel gets a max-height (small-viewport-safe unit) and internal vertical scroll so nothing
can ever be clipped, even with the keypad open on a tiny screen.

**Zone 2 — a chips control.** A small new presentational component (suggested:
`CategoryChips` in `app/src/features/trips/`, since it renders fare categories with their
accents; record the final name/location in Hand-off Notes). Props mirror `Segmented`'s shape
(options from `CATEGORY_OPTIONS` or `FARE_CATEGORIES` + `CATEGORY_META`, value, onChange). The
add console does **not** adopt it — `Segmented` stays there.

**Zone 3 — compact keypad presentation.** The sheet needs the mockup's ~58px-key compact keypad
without changing the add console's full-size one. Recommended: keep one `Keypad` component and
scope the sizing (a `compact` prop, or a wrapper class the sheet applies that the CSS targets);
either is fine — record the choice. Key style, ripple, haptics and `onKey` contract are shared
and unchanged.

**Zone 4 — save feedback on the list (`TodayScreen.tsx`, `TripList.tsx`).** After a successful
save, the edited card's amount plays the short green→ink flash. `TodayScreen` knows which id was
just saved; the list needs to be told (e.g. a `justSavedId` prop consumed as a one-shot). This
must not disturb the entrance-animation logic (`seenIds` / stagger) or the swipe machinery. The
toast stays.

**Zone 5 — styles (`app/src/styles/index.css`).** New component-layer styles: chips (base +
selected), amount button (value, pennies-£, pencil, rule + live state), the grid-rows expander,
the compact keypad sizing (if CSS-scoped), the sheet **close** animation (panel down + backdrop
fade-out; the sheet unmounts conditionally today, so closing needs a brief exit state before
unmount — an animation-end or timeout driven pattern; keep it snappy, ~180ms, and instant under
reduced motion), and the `.card-amt` flash keyframe. Reuse the existing sheet keyframes and
tokens; no raw hex.

**Zone 6 — tests (`TodayScreen.test.tsx`, plus component tests as appropriate).** Existing edit
test keeps passing (same dialog name, same Save label, save-untouched still calls `editFare` with
the original values). Extend to the new behaviour: keypad hidden until the amount is tapped
(e.g. keypad group absent/not visible, then present after tapping the amount button); a category
change via chips is saved; amount edits via the revealed keypad are saved; Save disabled when the
amount is deleted to nothing; Escape/backdrop still cancel; the flash appears on the right card
after save (if practically assertable — record the approach). Note the close-animation delay:
tests asserting "sheet gone" may need the reduced-motion path or to await the exit.

**Unchanged (verify, do not edit for its own sake):** the add console block in `TodayScreen`,
`Segmented`, `AmountDisplay`, `AmountRule`, `amount.ts`, the swipe gesture and delete button,
the data layer, toasts, `Meter`/count-up, Stats, the service worker, manifest and icons.

---

## Phase 1 — The compact sheet (structure)

**Goal:** the sheet is rebuilt to the compact Option A structure — chips, large tappable amount,
keypad hidden until the amount is tapped, Save, Delete — fully functional and accessible, with
the clipping bug dead. Motion polish (unfold animation, live accent, close animation, flash) is
**Phase 2**; in this phase the keypad may simply appear instantly and the sheet may close
instantly, as today. No git, no deploy.

**Scope (in):**

- Zone 1 (the rebuild), Zone 2 (the chips control), Zone 3 (the compact keypad presentation),
  and the structural parts of Zone 5 (chips, amount button + rule base state, compact keypad
  sizing, max-height + internal scroll).
- Zone 6: update/extend tests for the new structure (keypad-hidden-then-shown, chip edit saved,
  keypad edit saved, save-untouched unchanged, disabled Save, cancel paths).

**Scope (out):** the unfold/close animations, live accent recolour, saved flash (Phase 2); git.

**Acceptance criteria:**

- Tapping a fare opens the short sheet: grab handle, header, two chips (correct one selected,
  accent dots), the amount large with pencil + muted rule, Save, Delete — **no keypad**.
- Chip → Save updates the fare's category (two taps); toast fires; sheet closes.
- Tapping the amount reveals the compact keypad (mockup sizing); typing edits the prefilled
  pennies string card-machine style; Save persists amount (and any chip change) via `editFare`.
- Save is disabled when the amount parses to nothing. Delete works. ✕ / backdrop / Escape cancel
  without saving. Focus trap, focus restore, scroll lock and dialog semantics all intact.
- On a short viewport (simulate ~600px tall) the whole sheet is visible or internally
  scrollable — nothing clipped, with and without the keypad open.
- The add console is pixel-identical to before. All checks green from `app/`, zero warnings, no
  meaningful chunk-size regression.

**Definition of done:** the compact sheet works end to end, tests cover it, the app is otherwise
unchanged. Update Status and Hand-off Notes (component names, keypad-sizing approach, any
deviation), then stop.

---

## Phase 2 — Motion & polish

**Goal:** the sheet feels like the mockup: the keypad **unfolds** the sheet in place, the amount
rule goes **live** in the selected accent (and recolours as chips flip), the sheet **animates
closed**, and a saved card's amount **flashes green** in the list. Reduced motion snaps all of
it. No git, no deploy.

**Scope (in):** the remaining Zone 5 motion (grid-rows expander, live rule state + transitions,
close animation with exit-state handling, flash keyframe), the Zone 4 wiring for the flash, and
any Zone 6 test adjustments the close-delay forces.

**Scope (out):** structural changes (done in Phase 1); git.

**Acceptance criteria:**

- Amount tap: pencil hides, rule widens to ~64px in the selected accent, keypad unfolds over
  ~220ms with the sheet growing smoothly — matching the mockup side by side.
- Flipping chips while the rule is live recolours it (and the keypad ripple accent) immediately.
- Closing (save, ✕, backdrop, Escape, delete) plays the ~180ms down-and-fade exit before
  unmount; nothing is interactable during the exit; rapid reopen works.
- After a save, the edited card's amount flashes green→ink (~700ms) once; adding/deleting other
  fares does not trigger it; the list's entrance animations and swipe still work.
- With OS reduced motion: sheet and keypad appear/disappear instantly, no rule transition
  artefacts, no flash — and everything still functions.
- All checks green from `app/`, zero warnings.

**Definition of done:** motion matches the mockup, reduced motion snaps, all checks green.
Update Status and Hand-off Notes, then stop.

---

## Phase 3 — Verify against the mockup

**Goal:** prove the editor is complete, faithful to `docs/trip-edit-mockup.html` (Option A), and
non-regressing. No git.

**Scope (in):**

- Full run-through with `npm run dev` and a `npm run build` + `npm run preview` pass: open the
  mockup beside the app and compare each path — category-only edit (two taps), amount edit
  (unfold, type, save), combined edit, delete from the sheet, cancel via ✕ / backdrop / Escape,
  the saved flash, the toasts. Confirm chips/accents/rule/keypad sizing and timings read the
  same as the mockup.
- **The original bug:** on a short viewport (and in the PWA on the phone if available) confirm
  the whole sheet — header, chips, amount — is always reachable, keypad open or closed.
- Regression sweep on Today: add flow untouched (console identical, add ticks the hero), swipe-
  to-delete, entrance animations, sync indicator, offline add/edit (optimistic persist), hero
  count-up unaffected. Reduced-motion pass. All automated checks green from `app/`.

**Scope (out):** git and the PR (Phase 4). Deploy is **not** part of this plan.

**Acceptance criteria:**

- Every path matches the mockup relative to the codebase; the clipping bug is confirmed dead;
  no regression anywhere on Today; reduced motion snaps; all checks green.

**Definition of done:** verified and faithful. Update Status and Hand-off Notes (what was
checked, any device notes), then stop.

---

## Phase 4 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is the
**only** phase that touches git.

**First, check the branch and PR situation (it may have moved — do not assume):**

- Determine the correct base with `git`/`gh` so the PR shows a **clean diff of only this
  change**. `gh` is authenticated as **Protonicwave**; the repo is
  `https://github.com/Protonicwave/taxi-tracker`. The checkout at plan time is
  `feat/hero-countup` with PR #12 open — that may have merged since. Branch off the base that
  contains the shipped app (as Phase 5 of the count-up plan did: check whether the working
  branch's diff against `origin/main` is empty) and create a branch such as
  `feat/trip-edit-sheet`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. These must **not** be
  committed: `daily_logs.csv`, `daily_log.csv`, `migration/package.json`,
  `migration/import-new.mjs`, `migration/package-lock.json`, `run.bat`, `run-prod.bat`, and the
  loose images (`circle.PNG`, `click.PNG`, `error.PNG`, `icon.jpeg`, `table.PNG`,
  `timing.PNG`). Verify `app/.env` and `migration/serviceAccountKey.json` stay ignored
  (`git check-ignore`). The staged diff must contain **only** this change: `TripEditSheet.tsx`,
  the chips component, any `Keypad`/`TripList`/`TodayScreen` edits, `index.css`, the test
  files, the mockup `docs/trip-edit-mockup.html`, and this plan doc.
- Commit with a clear message in UK English plus the repo's standard co-author trailer
  (`Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>`).
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** A smaller, calmer editor for fixing a trip
>
> Tapping a trip used to open the full number pad screen, even to fix something tiny. On smaller
> screens the top of that screen was cut off, so you could not see the fare type buttons at all.
>
> Now tapping a trip opens a small panel instead. It shows just the two fare type buttons and
> the amount. Fixing the type is two taps: pick the type, then Save changes. If you tap the
> amount, the number pad slides open right there and you can retype it. Save changes keeps
> everything, Delete trip removes it, and the updated trip briefly flashes green in the list so
> you can see it took.
>
> The panel now always fits the screen, so nothing gets cut off any more. Adding a trip is
> completely unchanged, and so is swiping a trip sideways to delete it. If your phone is set to
> reduce motion, the panel appears without animation. Nothing changes about how trips are
> stored, and no secrets are committed.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- The PR description follows the rules above (UK English, zero em-dashes, succinct, plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and
Hand-off Notes with the PR URL, then stop.

---

## Reference

- **Mockup / visual source of truth:** `docs/trip-edit-mockup.html`, switch **"A · Compact
  sheet"** (B and C are rejected comparisons in the same file).
- **Files at the centre of this change:** `app/src/features/trips/TripEditSheet.tsx` (the
  rebuild), a new chips component, `app/src/ui/Keypad.tsx` (compact presentation only),
  `app/src/features/trips/TripList.tsx` + `TodayScreen.tsx` (saved flash wiring),
  `app/src/styles/index.css`, `app/src/features/trips/TodayScreen.test.tsx`.
- **Key facts:** the sheet currently clips on short viewports (no max-height/scroll — the
  motivating bug, screenshot `click.PNG`); amounts are pennies strings at the input boundary
  (`amount.ts`) and pounds in Firestore; the reduced-motion guard is global and unlayered so it
  beats component-layer motion; the existing edit test relies on the dialog name "Edit trip",
  the "Save changes" label and save-untouched semantics — keep all three.
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, Visual Source of Truth);
  `TODAY_REDESIGN_PLAN.md` (console + tokens); `TODAY_ENTRY_CARDS_PLAN.md` (cards, tap-to-edit,
  swipe-to-delete); `HERO_COUNTUP_PLAN.md` (most recent phase protocol this plan copies).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 4. Deploy is not part of this plan.
