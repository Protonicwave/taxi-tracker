# Quick Fares — One-Tap Presets + Settings Sheet

A focused plan to add **quick-fare chips** to the Today add console — three (up to four) one-tap
preset amounts sitting between the amount readout and the keypad, so logging a usual fare is
chip → **Add trip** — and a **Settings sheet** (opened by a visible **⚙ gear** that replaces the
⋮ account menu) where the driver edits those presets **exactly the way he edits a fare**: tap a
pill → a small editor with the big tappable amount, keypad unfolding on demand, Save changes,
and a red remove link. Sign out moves into the same sheet. Each phase is executed in a
**separate chat session**. This document is the single source of truth for progress and
hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`), the Today redesign
(`TODAY_REDESIGN_PLAN.md`), the entry cards (`TODAY_ENTRY_CARDS_PLAN.md`) and the compact trip
editor (`TRIP_EDIT_SHEET_PLAN.md`, PR #13 — whose chips/amount/keypad-unfold anatomy this
feature deliberately reuses). Read those for background if you are new to the project.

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
4. Open the approved mockup, `docs/quick-fares-mockup.html`, in a browser. Tap a quick-fare
   chip, add the trip; open the ⚙ gear, edit a preset, add one with **+**, remove one. That is
   the exact target behaviour. Match it, relative to the codebase.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with anything
   the next session needs (decisions, deviations, gotchas, final names), and save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **Chips fill the amount; Add confirms.** Tapping a quick-fare chip never creates a trip by
  itself — it sets the pennies input to the preset value and the existing **Add trip** button
  commits, exactly as if the amount had been typed. (Instant-add was considered and rejected:
  mis-taps would create entries.)
- The card-machine amount semantics are untouched: `applyKey` / `parseAmount` / `formatAmount` /
  `amountToInput` in `app/src/features/trips/amount.ts` stay the single source of amount logic.
  A chip tap **replaces** the current input with the preset; keypad taps after that continue
  card-machine style from it, and the chip's lit state simply drops when the values diverge.
- **Presets are pounds in Firestore** (numbers, like `transactions.amount`); pennies strings are
  only ever an input representation. **Min 1, max 4 presets.** Defaults `[5, 10, 15]` when no
  settings doc exists yet.
- The settings doc is **shared, not per-user** — same model as the shared `transactions`
  collection (the allowlisted family sees one dataset, so they see one set of quick fares).
- **Editing a preset mirrors editing a fare** — the same progressive-disclosure anatomy the trip
  editor uses (big tappable amount + pencil, rule going live, keypad unfolding via the grid-rows
  expander, Save changes, red remove link). Reuse the existing pieces (`Keypad compact`, the
  sheet chrome, the amount-button styles) rather than inventing new ones.
- **Each preset commits on its own Save changes** — there is no sheet-level Save. ✕ in the
  editor cancels back to the list; ✕ in the list (and backdrop) closes the sheet. Save changes
  is **disabled at £0.00**; a new preset opens with the keypad already unfolded; **Remove quick
  fare** is hidden for a new preset and for the last remaining one.
- The **⚙ gear replaces `AccountMenu`** in *both* headers (Today and Stats) and does one thing:
  open the Settings sheet. Sign out moves into the sheet's Account section and must keep
  working. Beyond that swap, do not restyle either header.
- Add-console behaviour otherwise unchanged: `Segmented`, `AmountDisplay`, `AmountRule`, the
  full-size `Keypad`, the Add button and its green flash, toasts, optimistic persist — all stay
  exactly as they are. Swipe-to-delete, the trip edit sheet, the data layer for transactions:
  untouched.
- All sheet accessibility from the trip editor applies here too: `role="dialog"` + `aria-modal`,
  focus trap, Escape (editor view: back to list; list view: close), focus restore, background
  scroll lock, and the sheet must be impossible to clip (max-height + internal scroll). Chips
  and pills need clear accessible labels (e.g. "Set amount to £5.00", "Edit the £5.00 quick
  fare").
- **Reduced motion snaps everything**: sheet, keypad unfold, rule, chip transitions. The global
  unlayered reduced-motion guard should do most of this for free — verify it.
- Offline must work like everything else: chip taps and preset edits go through Firestore's
  local cache and sync later; the console renders defaults (then the doc) without flashing.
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
| 1 | Settings data layer (shared doc, hook/provider, rules) | DONE |
| 2 | Quick-fare chips in the add console | DONE |
| 3 | The Settings sheet (gear, list view, per-preset editor, sign out) | DONE |
| 4 | Verify against the mockup | DONE |
| 5 | Commit and PR | DONE |

**All phases complete.** PR: https://github.com/Protonicwave/taxi-tracker/pull/14

**Last updated:** 2026-07-22 (Phase 5 complete: committed and on the PR, CI green).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 5 (2026-07-22) — Commit and PR.**

- **PR:** https://github.com/Protonicwave/taxi-tracker/pull/14 — "One-tap buttons for the usual
  fares", targeting `main`, description exactly as this plan specified. **CI green** (the repo's
  only workflow: `build_and_preview` + `Deploy Preview` both pass).
- **Branch situation as found:** PR #13 (`feat/trip-edit-sheet`) had merged; `origin/main` was
  at `c83ed6b` and the checkout's three-dot diff against it was empty. Branched
  `feat/quick-fares` off `origin/main`; feature commit `74c9684`.
- **Staged diff verified clean:** 19 files, exactly the in-scope list (data layer, chips
  component, settings feature, the two screen headers, deleted `AccountMenu.tsx`, `index.css`,
  `firestore.rules`, tests, mockup, this plan). None of the excluded working-tree files
  (`daily_logs.csv`, `daily_log.csv`, `migration/*`, `run*.bat`, loose images) were committed;
  `app/.env` and `migration/serviceAccountKey.json` confirmed git-ignored via `git check-ignore`.
  Staged diff grepped for secret-like strings — only this plan's own mentions of the filename.
- **All checks re-run green from `app/` before committing:** `tsc -b`,
  `eslint . --max-warnings 0`, `vitest run` (111/111), `vite build` + PWA.
- This note and the Status update land in a follow-up docs commit on the same branch (the PR
  URL cannot exist before the PR does), matching the trip-edit-sheet precedent.

**Phase 4 (2026-07-22) — Verify against the mockup.**

- **How it was verified (no phone available — all headless, same approach as the trip editor's
  verify phase).** Headless auth is impossible, so a throwaway harness (deleted after) mounted
  the **real** authed tree — `TodayScreen`/`StatsScreen`, `TabBar`, `ToastProvider`,
  `RevealProvider`, a fake `AuthContext` — with `@/data/quick-fares` and `@/data/transactions`
  aliased to in-memory stubs via a harness-only Vite config (own `cacheDir`; the app's config,
  source and CSS pipeline untouched). Playwright (`playwright-core` in the scratchpad, nothing
  added to the repo) drove installed Edge at 390×844@2x. **23 scripted steps, all passing**,
  with side-by-side screenshots against the mockup: chip labels/formats (£5 bare, £7.50 two-dp),
  chip tap → lit amber → Add commits, segmented flip re-tinting the lit chip teal (rule too),
  keypad divergence unlighting (£5.00 + "5" → £50.05), chip replacing a typed value, gear →
  list view (pills two-dp, dashed +, Account, Sign out), pill → editor (pad folded, pencil,
  muted rule) → amount tap (pad unfolds, rule live amber) → card-machine append → Save
  updating pill and console chip at once, delete-to-£0 disabling Save, ✕ cancel keeping the
  old value, + → New quick fare (pad pre-unfolded, Save disabled, no remove link) → 4th
  preset hiding +, remove dropping chips to 3, remove link hidden on the last preset
  (`?qf=5` seed), Escape one level per press, backdrop closing the whole sheet from the
  editor view, sign out firing, Stats gear opening the same sheet, and the forced-failure
  toast ('Could not save quick fare', via a stub fail flag).
- **Short viewport (390×333):** the sheet caps at `100svh-40px` (top at 40px) and scrolls
  internally — 559px of editor content in a 293px panel, grab/header/amount visible, Save
  reachable by scroll. Nothing clipped. **Reduced motion** (`reducedMotion: 'reduce'`):
  editor renders correctly, keypad/rule snap, Escape-Escape close lands in ~9ms (instant
  dismiss path).
- **Build + preview pass:** `vite build` + `vite preview` boots cleanly to the sign-in screen,
  zero console errors, no white screen (authed run-through used the dev harness — same source).
- **Regression sweep:** `TripEditSheet`, `TripList`/swipe-to-delete, `Keypad`, `Meter`,
  `SwipeRow`, the transactions data layer, toasts, service worker and manifest are untouched
  by the working tree (git status), and the add flow, edit sheet and toasts were exercised
  live in the harness (green ✓ Added flash, "Trip added" toast, card entrance). All four
  checks green from `app/` **after** harness removal: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` (111/111), `vite build` + PWA.
- **✅ Rules DEPLOYED to prod** (user approved during this phase). The CLI had no login and
  `firebase login` cannot run non-interactively, so the deploy used the Admin SDK's
  security-rules API with `migration/serviceAccountKey.json`
  (`admin.securityRules().releaseFirestoreRulesetFromSource(...)`) — ruleset
  `10c150fa-a587-4a53-81af-26f91459c012`, created 2026-07-22 13:31 UTC, verified active and
  containing the `settings/quickFares` match + `isValidQuickFares`. Preset writes can now
  sync to prod.
- **Offline pass: not verifiable headlessly** (needs an authed device). The data layer takes
  the identical Firestore local-cache path as `transactions` (`setDoc` + shared `onSnapshot`),
  and the harness proved the UI treats the subscription, not the promise, as the success
  signal. **Worth a quick on-device check when the phone is to hand:** edit a preset with no
  signal → chips update at once → reconnect → doc syncs.
- **Harness artifacts, not app bugs (do not chase):** the hero read £0.00 at first paint in
  harness screenshots because the stub delivers data synchronously at mount, so StrictMode's
  dev double-effect consumed the count-up reveal — impossible against real Firestore (always
  async); the on-change tick then displayed correct totals (£69.50/5 trips) in later shots.
- **Pre-existing presentation difference (out of scope, not a regression):** the mockup's
  segmented control shows category dots (`.cdot`); the app's `Segmented` has never rendered
  dots on any tab. Everything else in the mockup's console matches the shipped app.
- No git action taken. Working tree for Phase 5: the Phases 1–3 files, the mockup and this
  plan. The unrelated files listed in Phase 5's exclusion list are still present in the tree —
  keep them out of the commit.

**Phase 3 (2026-07-22) — The Settings sheet.**

- **Components:** new feature dir `app/src/features/settings/` with `SettingsGear.tsx` (the ⚙
  button; owns the open state and mounts the sheet — a one-line drop-in where `AccountMenu`
  sat, in both `TodayScreen` and `StatsScreen` headers) and `SettingsSheet.tsx` (the whole
  sheet: one `role="dialog"` with the two views swapped by React state, list ↔ editor).
  `AccountMenu.tsx` is deleted; nothing references it.
- **Sheet state:** `editor: { kind: 'edit'; index } | { kind: 'new' } | null` picks the view;
  `amount` is the editor's pennies string via the shared amount helpers (`amountToInput`
  prefill, `applyKey`, `parseAmount` — Save disabled when `parseAmount` is null, i.e. £0.00).
  New preset opens with the keypad already unfolded (`padOpen` starts true only there).
- **A11y/chrome, all lifted from `TripEditSheet`:** same backdrop/panel classes and
  exit-then-commit `dismiss` (180 ms, reduced motion snaps), focus trap, scroll lock, focus
  restore to the gear, `max-h-[calc(100svh-40px)]` + internal scroll. **Escape is one level
  per press** via an `escapeRef` (editor → list, list → close) so the mount effect installs a
  single handler. On a view swap the focused control unmounts, so an effect re-focuses the
  dialog — without it the focus trap loses hold. Backdrop always closes the whole sheet
  (mockup behaviour); ✕ is per-view (list: close, editor: cancel with aria-label "Cancel").
- **Editor anatomy reuse:** `.edit-amt-rule` with NO `--edit-accent` set — the `is-live`
  fallback is amber, exactly what the mockup wants; `.edit-pad-exp` expander; `Keypad compact`
  with no accent prop (ripple defaults to amber via the CSS). **Save is a raw button with the
  `add-button` class + mockup sizing** (13px padding / 14px text / radius 14px) rather than
  `<Button>`: `cn` is plain join, not tailwind-merge, so `Button`'s `p-[17px]`/`text-[17px]`
  cannot be reliably overridden. Remove link mirrors the trip editor's delete link at the
  mockup's smaller metrics; hidden for `kind: 'new'` and when `amounts.length <= MIN_QUICK_FARES`.
- **Writes:** fire-and-forget `persist` mirroring the console's `addFare` pattern — the shared
  subscription updates the console chips at once (offline included); a rejection toasts
  ('Could not save quick fare' / 'Could not remove quick fare'). No success toast (mockup has
  none). List pills always show two decimals (`£5.00`) — only the console chips use the bare
  whole-pound format.
- **Styles:** `.gear-btn` (fast wash + 30° active turn), `.pset-row`, `.pset-pill`,
  `.pset-add` added to `@layer components` (after the qf-chip block). The account section,
  sign-out button and editor internals use inline Tailwind utilities following the
  trip-editor precedent (including `color-mix` arbitrary values) — a deliberate deviation
  from Zone 4's "classes for the Account section" suggestion, matching codebase idiom. No raw
  hex anywhere.
- **Tests:** `SettingsGear.test.tsx` (12) — gear→sheet, pills+add+account listed, add pill
  hidden at 4, edit flow (keypad on demand, card-machine append, `updateQuickFare` args, back
  to list), new flow (keypad pre-unfolded, Save disabled at £0, `addQuickFare`), delete-to-
  nothing disables Save, remove + hidden-on-last, cancel keeps value, Escape per view, ✕ +
  backdrop close, sign out, rejection toast. Mocks `@/data/quick-fares` (incl. the MIN/MAX
  constants — the real module opens a Firestore stream at import) and `@/features/auth/useAuth`.
  `TodayScreen.test.tsx`'s AccountMenu mock swapped for `SettingsGear`. Suite now **111** (was 99).
- All green from `app/`: `tsc -b`, `eslint . --max-warnings 0` (0 warnings), `vitest run`
  (111/111), `vite build`, Prettier clean on all touched files.
- **⚠ Reminder for Phase 4:** the Firestore rules from Phase 1 are still **not deployed** —
  preset writes against prod will reject (toast) until
  `firebase deploy --only firestore:rules` runs. Confirm with the user during verification.

**Phase 2 (2026-07-22) — Quick-fare chips in the add console.**

- **Component:** `QuickFares` in `app/src/features/trips/QuickFares.tsx` — presentational, as
  planned. Props: `amounts` (pounds), `value` (the console's pennies string), `accent` (a CSS
  colour string, i.e. the `accentVar(...)` result), `onPick(pounds)`. Rendered in
  `TodayScreen.tsx` between `<AmountRule/>` and `<Keypad/>`; the pick handler is
  `setAmount(amountToInput(preset))` — the amount helpers stay the single source of amount
  logic, and `applyKey` continues card-machine style from the filled value untouched.
- **Comparison approach (lit state):** string equality on the pennies input —
  `value === amountToInput(preset)` — never floats. The same `amountToInput` call feeds the
  chip's label, its lit comparison and its accessible name, so the three cannot disagree.
  Divergence needs no extra logic: any keypad press changes the pennies string and the
  equality simply fails. Lit state is also exposed as `aria-pressed` (the pattern `Segmented`
  and the trip editor's category chips already use), which is what the tests assert.
- **Accent plumbing:** the console does NOT have a `--accent` var (the mockup's console does) —
  the app passes accents inline per component. So the chips row carries `--qf-accent` as an
  inline custom property (same pattern as `--chip-accent`/`--edit-accent`/`--accent-bar`), fed
  from a new hoisted `accent` const in `TodayScreen` that the `Keypad` ripple now shares.
  Re-tint on segmented flip is a plain re-render.
- **Styles:** `.qf-row`, `.qf-chip`, `.qf-pound`, `.qf-chip.is-on` in `index.css`
  (`@layer components`, placed directly after the keypad block). The raised-key finish and
  press-in are NOT duplicated: the markup pairs `.qf-chip` **with `.keypad-key`**
  (`className="keypad-key qf-chip mono"`), so the illuminated gradient/shadows come from the
  existing class and no raw hex was added — the lit surface mixes over `var(--color-panel)`.
  `.qf-chip:active` overrides the scale to the mockup's `.94` (keys use `.93`); the press-in
  inset shadow still comes from `.keypad-key:active`, and on a lit chip `.is-on`'s box-shadow
  wins the cascade exactly as in the mockup. Chip labels: whole pounds bare (`£5`), otherwise
  two decimals (`£7.50`), computed from the pennies string (`chipLabel`).
- **Tests:** `QuickFares.test.tsx` (6: labels/format, aria labels, onPick in pounds, lit/unlit,
  none lit when empty or diverged, `--qf-accent` on the row) and four new `TodayScreen`
  integration tests (chips from subscribed presets, chip → Add commits the preset, typing after
  a chip diverges + unlights + commits the typed value, accent re-tints amber → teal on
  segmented flip). `TodayScreen.test.tsx` now mocks `@/data/quick-fares` (returns
  `{ amounts, status: 'ready', error: null }` from a hoisted ref) since the provider needs
  Firestore. Suite now **99** (was 89).
- All green from `app/`: `tsc -b`, `eslint . --max-warnings 0` (0 warnings), `vitest run`
  (99/99), `vite build`, Prettier clean on all touched files. Everything above/below the chips
  row is untouched; the `AccountMenu` mock swap and gear are Phase 3's.

**Phase 1 (2026-07-22) — Settings data layer.**

- **Doc path/shape as suggested:** `settings/quickFares`, `{ amounts: number[] }` — pounds,
  ordered as displayed. Duplicates are not forbidden anywhere (plan/mockup silent); revisit in
  Phase 3 only if the mockup implies otherwise.
- **Provider, not a bare hook** (matches the instant-tabs architecture): new files
  `app/src/data/quick-fares.ts` (everything), `quick-fares-context.ts`,
  `QuickFaresProvider.tsx`. `QuickFaresProvider` is already mounted in `AuthedApp.tsx` just
  inside `TransactionsProvider`, so Phases 2–3 only consume. One subscription per session;
  console chips and Settings sheet will share it.
- **Public API** (all from `@/data/quick-fares`): `useQuickFares()` →
  `{ amounts, status: 'loading'|'ready'|'error', error }`; constants `QUICK_FARE_DEFAULTS`
  (`[5, 10, 15]`), `MIN_QUICK_FARES` (1), `MAX_QUICK_FARES` (4); mutations
  `addQuickFare(current, amount)`, `updateQuickFare(current, index, amount)`,
  `removeQuickFare(current, index)` — each takes the current amounts, writes the whole array
  via `setDoc`, and **rejects** (before writing) on >4, <1, £0/negative/non-finite amounts or a
  bad index. Same promise semantics as `addFare`: the live subscription is the success signal,
  a rejection surfaces a toast.
- **Deliberately minimal state:** no `fromCache`/`pendingWrites` (no planned consumer needs
  them; `SyncIndicator` stays transactions-only). Absent doc → defaults; unreadable doc →
  defaults + DEV-only console.warn; subscription error → `status: 'error'` with the last known
  amounts kept usable.
- **Rules:** `firestore.rules` gained `isValidQuickFares()` + a `match /settings/quickFares`
  (read for allowlist; create/update require `keys().hasOnly(['amounts'])`, `amounts is list`,
  size 1–4). **Per-element number checks are NOT enforced in rules** (impractical for a
  variable-length list) — the data layer enforces positive finite numbers. No `delete` allowed.
  Transactions rules untouched; deny-all fallback still last.
- **⚠ Rules NOT deployed** (per plan, manual step): until
  `firebase deploy --only firestore:rules` runs, prod reads/writes of the settings doc are
  denied — the app just shows the defaults with `status: 'error'` (invisible to the user), and
  preset writes would reject. Flag again in Phase 4.
- **Tests:** `quick-fares.test.ts` (20: subscription defaults/doc/invalid/error/unsubscribe +
  all mutation guard-rails, mocking `firebase/firestore` and `@/lib/firebase/db`) and
  `QuickFaresProvider.test.tsx` (2, mirroring `TransactionsProvider.test.tsx`). Suite now 89.
- All green from `app/`: `tsc -b`, `eslint . --max-warnings 0` (0 warnings), `vitest run`
  (89/89), `vite build`, plus Prettier on the touched files. App behaviour visibly unchanged.

---

## Design intent & non-negotiables

**The problem being fixed.** Most of the driver's fares are the same few amounts, yet every one
is typed digit-by-digit on the keypad. And the only account control is a ⋮ menu he is unlikely
to discover.

**The chosen answer (the approved mockup, decided with the user):**

- **Quick-fare chips** — a row of up to four preset amounts (pill "keys" on the same
  illuminated-key finish as the keypad) directly above the keypad. Tap **£5** → the amount
  reads £5.00 and the chip lights in the **active category's accent** (amber for Standard Fare,
  teal for School Run — it re-tints live when the segmented flips). **Add trip** commits as
  always. Typing on the keypad afterwards adjusts the amount and the chip lets go. Two taps for
  a usual fare; zero change to the flow for everything else.
- **A visible ⚙ gear** in the header (both tabs) replaces the ⋮ account menu — chosen
  explicitly because the driver would not find a kebab menu. It opens the **Settings sheet**.
- **Settings sheet, list view:** "Quick fares" — the presets as pills, plus a dashed **+** pill
  (shown only below the max of 4) — and an **Account** section (email + Sign out) at the
  bottom, replacing the old menu entirely.
- **Settings sheet, editor view (the user's explicit ask: "like editing a fare"):** tapping a
  pill drills the sheet into an editor with the exact trip-edit anatomy — header ("Edit quick
  fare" / "New quick fare") + ✕, the big tappable amount with the ✎ pencil, the rule beneath
  going live in amber when the keypad unfolds (grid-rows 0fr → 1fr), the compact 58px keypad,
  **Save changes** (disabled at £0.00), and **Remove quick fare** as the red text link. Save
  commits that preset and returns to the list; the console chips update at once. **+** opens
  the same editor as "New quick fare" with the keypad already open.
- **Guard-rails:** min 1 preset (remove hidden on the last), max 4 (the row above the keypad
  must stay tappable-sized — a deliberate cap the user confirmed), no £0 presets (Save
  disabled), cancel keeps the old value.

**Non-negotiable (must survive unchanged):** the add console's existing controls and behaviour;
the trip edit sheet; swipe-to-delete; `addFare`/`editFare`/`deleteFare` and the optimistic
persist pattern; the toasts; the hero count-up; sign-out working from the new location.

---

## Visual source of truth

`docs/quick-fares-mockup.html` — fully interactive, using the app's real tokens. The exact
target values to lift (mockup CSS names in brackets; map `--base` = 220ms = `--duration-base`,
`--fast` = 120ms = `--duration-fast`, `--ease` = `--ease-standard`):

- **Quick-fare chips (`.qf`):** a flex row, 9px gap, sitting between the amount rule and the
  keypad tray with 12px below. Each chip `flex:1`, **pill** (radius 100px), padding ~12px 6px,
  mono 16px/750 ink with a 13px muted `£`; the **same raised-key finish as the keypad keys**
  (radial white highlight + the key shadows) and the same press-in (`scale(.94)`, inset
  shadow). **Lit state (`.on`)** while the current amount equals the preset: background the
  active category accent at ~14% over white, text and £ in the accent, a 1.5px inset ring of
  the accent at ~55%, soft accent glow — driven by the console's existing `--accent` so it
  follows the segmented control live. Chip label format: whole pounds bare (**£5**), otherwise
  two decimals (**£7.50**).
- **Gear (`.gear`):** 32px round ghost button, ink-2, `active` = panel-2 wash + a small 30°
  rotation. Sits where the ⋮ button sits today.
- **Settings sheet:** the existing sheet chrome exactly (canvas `--bg` panel, 24px top radius,
  grab handle 36×4, dimmed backdrop, ~220ms up / ~180ms down). Two swapped views inside one
  sheet:
  - **List (`#svList`):** header "Settings" 15px/750 + ✕; section slab "QUICK FARES"
    (11px/800, caps, .16em, ink-2) and a 12px muted hint line; the pills (`.pset`) — flex row,
    9px gap, 1.5px line border, radius 14px, padding ~15px 6px, mono 17px/750 — plus the
    dashed **+** pill (52px wide, muted, dashed border, hidden at 4). **Account (`.acct`):**
    top hairline, "ACCOUNT" slab + the signed-in email (12.5px muted, truncating), and a
    **Sign out** button (red text 12.5px/750, 1.5px line border, radius 12px, exit icon).
  - **Editor (`#svEdit`):** header "Edit quick fare" / "New quick fare" + ✕ (cancel, back to
    list); the **amount button (`.amtBtn`)** identical to the trip editor's — 38px/700 mono
    value, 20px muted `£`, muted ✎, 3px rule 40px → 64px **amber** when live; the keypad in a
    grid-rows expander (`.exp`, 0fr → 1fr, ~220ms) holding the **compact 58px keypad** (the
    trip editor's `Keypad compact` tray); **Save changes** (amber primary, disabled at £0.00);
    **Remove quick fare** (red text link, trip-editor style). A new preset opens with the
    expander already open and the rule already live.
- All of the above sit under the existing global **reduced-motion** guard.

---

## How it works today (the starting point)

Read the real files before touching them; this is the current behaviour to build on.

- **`app/src/features/trips/TodayScreen.tsx`** — the add console: `Segmented` (category, with
  `accentVar(CATEGORY_META[category].accent)` feeding the accent), `AmountDisplay` +
  `AmountRule`, full-size `Keypad` (`applyKey` into the `amount` pennies string), Add button
  (`parseAmount` gate, green ok-flash). The header renders `SyncIndicator` + `AccountMenu`.
  The quick-fare chips slot between `<AmountRule …/>` and `<Keypad …/>`; a chip tap should set
  the pennies string via the amount helpers (e.g. `amountToInput(preset)`), not bypass them.
- **`app/src/features/stats/StatsScreen.tsx`** — its header also renders `AccountMenu`
  (line ~59); it gets the same gear swap and nothing else.
- **`app/src/features/auth/AccountMenu.tsx`** — the ⋮ menu (email + Sign out via
  `useAuth().signOut`). Replaced by the gear + sheet; delete it once nothing imports it.
  `TodayScreen.test.tsx` currently mocks it (line ~24) — that mock changes with it.
- **`app/src/features/trips/TripEditSheet.tsx`** — the compact trip editor this feature
  mirrors: sheet chrome + close animation (`dismiss` exit-then-commit, 180ms), focus trap,
  Escape, scroll lock, max-height + internal scroll, the tappable amount + `.edit-amt-rule`,
  the `.edit-pad-exp` grid expander, `Keypad compact`. Steal its patterns; do not regress it.
- **`app/src/data/`** — `transactions.ts` + `TransactionsProvider.tsx` +
  `transactions-context.ts`: the lifted live subscription (`useTransactions`) with offline
  cache, `fromCache`/`pendingWrites` surfaced, optimistic writes. The settings layer should
  mirror this shape (a provider or a small hook + context — decide in Phase 1 and record it).
- **`app/src/features/trips/amount.ts`** — pennies-string helpers, including
  `amountToInput(pounds)` (used by the trip editor to prefill) — exactly what a chip tap and
  the preset editor need.
- **`firestore.rules`** — allowlist (`isAllowedUser()`), a validated `transactions` match, and
  a deny-all fallback. **A `settings` match must be added** or every settings read/write is
  denied. Rules validation: the doc must at least be shape-checked (list, size 1–4); note that
  per-element type checks are awkward in rules — record what is enforced.
- **`app/src/styles/index.css`** — all tokens and component classes, including everything the
  editor view reuses (`.edit-amt-rule`, `.edit-pad-exp`, `.keypad-tray`/`.keypad-key`,
  `.sheet-backdrop`/`.sheet-panel` + closing states). New classes go in `@layer components`.

---

## What changes, by zone (no code here)

**Zone 1 — settings data layer (`app/src/data/`).** A shared Firestore doc (suggested:
`settings/quickFares` with `{ amounts: number[] }`, pounds, ordered as displayed — record the
final path/shape). A subscription hook (suggested: `useQuickFares`) returning the amounts with
`[5, 10, 15]` as the default while loading/absent, plus write helpers (add / update / remove a
preset) using the same fire-and-forget optimistic pattern as `addFare` (the live subscription
is the feedback; a rejection surfaces a toast). Decide provider-vs-hook against the instant-tabs
architecture and record it. Update `firestore.rules` (new `settings` match, allowlist +
shape validation). **Note:** rules only take effect once deployed
(`firebase deploy --only firestore:rules`) — a manual step to flag to the user, not something
to run unprompted mid-phase.

**Zone 2 — quick-fare chips in the console (`TodayScreen.tsx` + a small component).** A
presentational chips row (suggested: `QuickFares` in `app/src/features/trips/`) — props: the
preset amounts, the current pennies input, the accent, and an `onPick`. Lit = current input
equals the preset (compare via the amount helpers, not floats). Chip tap replaces the input.
The chips row renders with defaults immediately (no layout shift when the doc arrives).

**Zone 3 — the gear + Settings sheet (`app/src/features/settings/`, suggested).** The gear
button (replaces `AccountMenu` in both headers) and the sheet component with its two views:
list (pills + add pill + Account/Sign out) and the per-preset editor mirroring
`TripEditSheet`'s anatomy and its exit-then-commit close. Escape in the editor returns to the
list; in the list it closes the sheet. Sign out calls the same `useAuth().signOut`.
`AccountMenu.tsx` is deleted once unreferenced.

**Zone 4 — styles (`index.css`).** New component-layer classes for: the quick-fare chips
(base + lit), the gear, the settings pills + dashed add pill, the Account section, and anything
the editor view can't reuse verbatim from the trip-editor classes. Reuse existing tokens,
keyframes and the sheet chrome; no raw hex.

**Zone 5 — tests.** Data layer: hook returns defaults then doc values; writes call through.
Console: chips render the presets; tap fills the amount and Add commits the preset value;
typing after a chip keeps working; lit state drops on divergence. Sheet: gear opens it; pills
listed; editing a preset (keypad unfold → Save changes) updates the doc and the console chips;
+ adds (and is absent at 4); remove works and is hidden on the last preset and for new; Save
disabled at £0; ✕/Escape/backdrop behave per view; sign out still signs out. Existing suites
(TodayScreen 12, total 67) keep passing — the `AccountMenu` mock swaps for the new control.

**Unchanged (verify, do not edit for its own sake):** the add console's existing controls, the
trip edit sheet, swipe-to-delete, the transactions data layer, toasts, `Meter`/count-up, Stats
logic, the service worker, manifest and icons.

---

## Phase 1 — Settings data layer

**Goal:** the shared quick-fares doc exists as a typed, subscribed, offline-capable data source
with defaults and write helpers, plus the rules change — no UI yet. No git, no deploy.

**Scope (in):** Zone 1 in full; Zone 5's data-layer tests.

**Scope (out):** any UI (Phases 2–3); deploying rules (flag it; the user decides when).

**Acceptance criteria:**

- The hook delivers `[5, 10, 15]` immediately when no doc exists, then live values; writes are
  optimistic and settle offline→online like transactions.
- Presets are pounds numbers; ordering is preserved; the API enforces (or the callers can rely
  on) min 1 / max 4 / no zero.
- `firestore.rules` has the `settings` match (allowlist + shape validation) and still denies
  everything else; the transactions rules are untouched.
- All checks green from `app/`, zero warnings. App behaviour visibly unchanged.

**Definition of done:** data layer merged into the codebase, tested, invisible. Update Status
and Hand-off Notes (final doc path, shape, hook/provider decision, what rules enforce), then
stop.

---

## Phase 2 — Quick-fare chips in the add console

**Goal:** the chips row is live in the console — tap fills the amount, lit state follows,
accent follows the category, Add commits — matching the mockup. No git, no deploy.

**Scope (in):** Zone 2; the chip styles from Zone 4; Zone 5's console tests.

**Scope (out):** the gear and Settings sheet (Phase 3); git.

**Acceptance criteria:**

- Chips render between the amount rule and the keypad, mockup-styled (pill keys, raised
  finish, formats: £5 / £7.50), showing the subscribed presets (defaults before the doc).
- Tap → amount fills (via the amount helpers), chip lights in the active category's accent and
  re-tints when the segmented flips; keypad input afterwards diverges the value and the chip
  unlights; Add commits exactly as a typed amount would.
- The console below/above the chips is pixel-identical to before; reduced motion fine; all
  checks green from `app/`, zero warnings.

**Definition of done:** two taps logs a usual fare. Update Status and Hand-off Notes (component
name, comparison approach), then stop.

---

## Phase 3 — The Settings sheet

**Goal:** the ⚙ gear replaces the ⋮ menu on both tabs and opens the Settings sheet: list view
(pills, +, Account/Sign out) and the per-preset editor that mirrors editing a fare — per the
mockup. `AccountMenu` is gone. No git, no deploy.

**Scope (in):** Zone 3; the remaining Zone 4 styles; Zone 5's sheet tests.

**Scope (out):** git.

**Acceptance criteria:**

- Gear on Today **and** Stats; opens the sheet; old menu deleted; sign out works from the
  Account section.
- List view matches the mockup (slab, hint, pills, dashed + hidden at 4, Account section).
- Tapping a pill drills into the editor: trip-edit anatomy (tappable amount + pencil, rule live
  in amber, keypad unfolds via the expander, compact 58px keys), **Save changes** commits that
  preset (console chips update at once), disabled at £0.00; ✕ cancels back to the list keeping
  the old value.
- **+** opens "New quick fare" with the keypad already unfolded; saving appends (max 4
  enforced). **Remove quick fare** removes (hidden for new and for the last preset).
- Sheet a11y complete (dialog semantics, focus trap, Escape per view, focus restore, scroll
  lock, no clipping on short viewports); close animation matches the trip editor; reduced
  motion snaps everything.
- All checks green from `app/`, zero warnings.

**Definition of done:** the driver can find Settings, reshape his quick fares, and sign out —
all from the gear. Update Status and Hand-off Notes, then stop.

---

## Phase 4 — Verify against the mockup

**Goal:** prove the feature is complete, faithful to `docs/quick-fares-mockup.html`, and
non-regressing. No git.

**Scope (in):**

- Full run-through with `npm run dev` and a `npm run build` + `npm run preview` pass, mockup
  side by side: chip tap → Add (both categories, accent re-tint), chip + keypad divergence,
  every Settings path (edit, add to 4, + disappearing, remove to 1, remove link hiding, cancel,
  £0 disabled, sign out), Escape/backdrop per view, and the sheet on a short viewport.
- Offline pass: chip taps and preset edits with the network cut, syncing on reconnect.
- Regression sweep on Today and Stats: add flow, trip edit sheet, swipe-to-delete, entrance
  animations, hero count-up, sync indicator, both headers otherwise untouched. Reduced-motion
  pass. All automated checks green from `app/`.
- Confirm with the user whether the **rules deploy** has happened (or do it together) — the
  settings doc cannot sync to prod without it.

**Scope (out):** git and the PR (Phase 5). Deploy of the app is **not** part of this plan.

**Acceptance criteria:** every path matches the mockup relative to the codebase; offline works;
no regression anywhere; reduced motion snaps; all checks green.

**Definition of done:** verified and faithful. Update Status and Hand-off Notes (what was
checked, device notes, rules-deploy status), then stop.

---

## Phase 5 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is
the **only** phase that touches git.

**First, check the branch and PR situation (it may have moved — do not assume):**

- Determine the correct base with `git`/`gh` so the PR shows a **clean diff of only this
  change**. `gh` is authenticated as **Protonicwave**; the repo is
  `https://github.com/Protonicwave/taxi-tracker`. At plan time the checkout is
  `feat/trip-edit-sheet` with PR #13 open — that may have merged since. Branch off the base
  that contains the shipped app (check whether the working branch's three-dot diff against
  `origin/main` is empty) and create a branch such as `feat/quick-fares`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. These must **not** be
  committed: `daily_logs.csv`, `daily_log.csv`, `migration/package.json`,
  `migration/import-new.mjs`, `migration/package-lock.json`, `run.bat`, `run-prod.bat`, and the
  loose images (`circle.PNG`, `click.PNG`, `error.PNG`, `icon.jpeg`, `table.PNG`,
  `timing.PNG`). Verify `app/.env` and `migration/serviceAccountKey.json` stay ignored
  (`git check-ignore`). The staged diff must contain **only** this change: the data layer
  files, the chips component, the settings feature, header edits in the two screens, deleted
  `AccountMenu.tsx`, `index.css`, `firestore.rules`, the test files, the mockup
  `docs/quick-fares-mockup.html`, and this plan doc.
- Commit with a clear message in UK English plus the repo's standard co-author trailer
  (`Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>`).
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** One-tap buttons for the usual fares
>
> Most fares are the same few amounts, but every one had to be typed out on the number pad.
> Now three buttons with your usual amounts sit just above the number pad. Tap one, then Add
> trip, and the fare is logged. The number pad still works exactly as before for anything else.
>
> The amounts are yours to change. The three dots menu in the corner is now a gear, which is
> easier to spot. It opens a small Settings panel showing your quick amounts. Tap one to change
> it, exactly like editing a trip: tap the amount, type the new value, Save changes. You can
> add a fourth button, or remove ones you never use. Sign out now lives in the same panel.
>
> The amounts are saved online, so they follow you between devices and still work with no
> signal. Nothing changes about how trips are stored, and no secrets are committed.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- The PR description follows the rules above (UK English, zero em-dashes, succinct, plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and
Hand-off Notes with the PR URL, then stop.

---

## Reference

- **Mockup / visual source of truth:** `docs/quick-fares-mockup.html` (fully interactive; the
  design decisions inside it — fill-not-instant-add, gear-not-kebab, per-preset commit, min 1 /
  max 4 — were each confirmed with the user).
- **Files at the centre of this change:** `app/src/data/` (new settings layer),
  `app/src/features/trips/TodayScreen.tsx` (chips row), a new chips component, a new settings
  feature (gear + sheet), `app/src/features/stats/StatsScreen.tsx` (gear swap only),
  `app/src/features/auth/AccountMenu.tsx` (deleted), `app/src/styles/index.css`,
  `firestore.rules`, the test files.
- **Key facts:** presets are pounds numbers in a shared settings doc (same sharing model as
  `transactions`); defaults `[5, 10, 15]`; `amountToInput` bridges pounds → pennies input; the
  trip editor (`TripEditSheet.tsx`) is the donor for the editor anatomy, sheet chrome, close
  animation and `Keypad compact`; rules changes need a manual
  `firebase deploy --only firestore:rules` to take effect; `TodayScreen.test.tsx` mocks
  `AccountMenu` today and must swap that mock.
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, Visual Source of Truth);
  `TODAY_REDESIGN_PLAN.md` (console + tokens); `TRIP_EDIT_SHEET_PLAN.md` (the editor anatomy
  and phase protocol this plan copies).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 5. Deploy is not part of this plan.
