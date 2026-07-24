# Cash or Card — Payment Method Per Fare

A focused plan to record **how each fare was paid** — cash or card — chosen with a small
**inline toggle beside the amount** on the Today console (Idea A, refined), carried into the
**edit sheet** so it can be corrected, and shown as a quiet **tag on each trip**. The toggle is
**sticky**: it stays on the last method used and remembers it across launches, so a normal day
needs no taps. The field is **honest-optional** — legacy imported fares keep no method rather
than a faked one. Each phase is executed in a **separate chat session**. This document is the
single source of truth for progress and hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`) and its follow-ups. The most
relevant background is the one-screen Today console (`TODAY_ONE_SCREEN_PLAN.md`), the quick-fare
chips and Settings sheet (`QUICK_FARES_PLAN.md`, whose data-layer and mockup-verify protocol this
copies) and the compact trip editor (`TRIP_EDIT_SHEET_PLAN.md`, whose chips/amount anatomy the
edit-sheet method control mirrors). Read those for background if you are new to the project.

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
4. Open the approved mockup, `docs/cash-card-mockup.html`, in a browser. Type a fare, flip the
   💷│💳 toggle, hit **Add** (the amount clears, the method stays); reload the page and confirm
   the method is remembered; tap the hero for the trips list (see the method tag, and the 07:41
   legacy fare showing "—"); tap a trip and change its method under the category chips. That is
   the exact target behaviour. Match it, relative to the codebase.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with anything
   the next session needs (decisions, deviations, gotchas, final names), and save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **Method is a second, independent axis from category.** `paymentMethod` (`cash` | `card`) is
  orthogonal to the fare category (`standard_fare` | `school_run`). It never becomes more
  category segments, and its control never competes with the category accent.
- **Honest-optional, no backfill.** `paymentMethod` is **optional** on the stored/`Transaction`
  shape and **required** on new fares the app writes. Imported and pre-feature fares keep **no**
  method — they are never rewritten to a guessed `cash`. Anything reading method must tolerate
  its absence.
- **Meaning-colours from themed tokens, never raw hex.** Cash reads in the themed `--color-green`
  token; card is **neutral ink** (`--color-ink-2`). Both hold in dark mode and across every
  accent preset. No hardcoded blue (it would clash with the Ocean and Rose accents). The payment
  colours are deliberately not the category accent.
- **Sticky last-used.** The console toggle initialises from and writes the last method to
  `localStorage`; it defaults to `cash` on first ever use. **Add clears the amount, never the
  method.** No new Settings surface is added for this.
- **The single Add ritual is untouched.** One **Add trip** button with its green ✓ flash stays
  exactly as it is; the method rides along on the write. `applyKey` / `parseAmount` /
  `formatAmount` / `amountToInput` in `app/src/features/trips/amount.ts` stay the single source of
  amount logic.
- **Editable, symmetric with category.** The trip edit sheet gains a cash/card control under the
  category chips (its roomy labelled form), so a mistap is a one-tap fix. Saving writes only the
  changed fields, exactly as category and amount do today.
- **Offline works like everything else.** Method is just another field on the optimistic write —
  it goes through Firestore's local cache and syncs later; the live subscription is the success
  signal, a rejection surfaces a toast. No extra client state.
- **Accessibility.** The toggle is a labelled `role="group"` with `aria-pressed` on each option
  (the pattern `Segmented` and the category chips already use) and clear accessible names
  ("Cash", "Card"). The legacy "no method" tag is not presented as an interactive control.
- **Reduced motion snaps everything.** The global unlayered reduced-motion guard should cover the
  toggle and tag transitions — verify it.
- No new dependency. No raw hex — use the existing design tokens. Keep the app fully working and
  all checks green at every phase boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on this machine).

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Data model and rules (the `paymentMethod` field) | DONE |
| 2 | The inline toggle in the console (sticky) | DONE |
| 3 | Edit sheet and the trip tag | DONE |
| 4 | Verify against the mockup and deploy rules | DONE |
| 5 | Commit and PR | DONE |

**Last updated:** 2026-07-24 (Phase 5 done — all phases complete; PR #21 open, CI green).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 5 — Commit and PR (done 2026-07-24). ALL PHASES COMPLETE.**

- **PR:** https://github.com/Protonicwave/taxi-tracker/pull/21 — "Record whether each fare
  was cash or card", base `main`, head `feat/payment-method`. CI green (`build_and_preview`
  pass 52s, `Deploy Preview` pass). PR body is the plan's prewritten plain UK-English text.
- **Base decision:** the prior perf work is merged (**PR #20** into `main`, merge commit
  `ed977ba`). The starting branch `perf/incremental-parse` had an **empty** three-dot diff vs
  `origin/main` (HEAD `d81f63c` is contained in `main`), so per the plan the feature branch was
  cut from that point — a clean diff of only this change.
- **Commit** `a37a155` on `feat/payment-method`: `feat: record cash or card on each fare` +
  the standard co-author trailer. **21 files, +1823/-12.**
- **Staged exactly the feature set** (nothing else): `app/src/domain/transaction.ts`,
  `payment.ts`, `transaction.test.ts`; `app/src/data/transactions.ts`,
  `transactionsMutations.test.ts`, `transactionsSubscription.test.ts`;
  `PaymentToggle/PaymentChips/PaymentTag.tsx`, `lastMethod.ts`, `TodayScreen.tsx(+test)`,
  `TripEditSheet.tsx`, `TripList.tsx`, `todaySelection.ts`, `types.ts`;
  `app/src/lib/paymentColour.ts`; `app/src/styles/index.css`; `firestore.rules`;
  `docs/cash-card-mockup.html`; `CASH_CARD_PLAN.md`.
  - **Note:** the tag actually lives in **`TripList.tsx`** (not `TripsSheet.tsx`, the plan's
    guess) — staged the file that was really touched.
- **Deliberately NOT committed** (confirmed absent from the diff): `daily_logs.csv`,
  `daily_log.csv`, `migration/package.json`, `migration/import-new.mjs`, `mint-token.mjs`,
  `set-password.mjs`, `package-lock.json`, `run.bat`, `run-prod.bat`, and the loose images
  (`calendar/circle/click/error/same/table/timing/work.PNG`, `icon.jpeg`). `app/.env` and
  `migration/serviceAccountKey.json` verified still git-ignored.
- **All checks green from `app/` before commit:** `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` (**208 passed**), `vite build` + PWA.
- **Still outstanding for the user** (carried from Phase 4, unchanged by this phase): merge
  PR #21; browser run-through vs the mockup; offline pass; on-device pass on the driver's
  phone. Rules are already live in prod (ruleset `3d2c5882-…`, Phase 4). App/hosting deploy is
  out of scope for this plan.

**Phase 4 — Verify and deploy rules (done 2026-07-24).** All automated checks green from `app/`:
`tsc -b`, `eslint . --max-warnings 0`, `vitest run` (**208 passed**), `vite build` + PWA.

- **Static faithfulness pass vs `docs/cash-card-mockup.html` (read both sides, matches):**
  - Console toggle: `.pay-seg` / `.pay-seg-btn` / `.pay-cap` are a faithful lift of the mockup's
    `.mseg` / `.mcap` (34×30 buttons, recessed `--color-panel-2` track with the inset shadow,
    selected lifts onto `--color-panel` with `--shadow-e1` + a 1.5px `--mc` inset outline; 9px
    uppercase caption in `--mc`).
  - Trip tag: `.pay-tag` / `.pay-tag-none` = mockup `.mtag` / `.mtag.none` (9.5px/800, 14% wash,
    legacy "—" muted with a hairline `--color-line` ring, no fill).
  - Edit control: `.pay-chip` deliberately mirrors the **real** `CategoryChips` idiom (border +
    10% wash) rather than the mockup literal (inset ring + 12%) — the plan's "mirror the category
    chips" intent, a documented, intentional deviation.
  - Wiring confirmed: `TodayScreen` 3-col `grid-cols-[1fr_auto_1fr]` amount row, sticky
    `readLastMethod`/`writeLastMethod` (`taxi:lastMethod`, default cash), `addFare` carries
    `paymentMethod: method` and clears only the amount; `TripEditSheet` seeds `?? 'cash'` and
    `onSave` carries the method; `TripList` `.card-meta` row renders `<PaymentTag>` from
    `entry.paymentMethod`. All payment colours via `paymentColourVar` (never an accent). Global
    reduced-motion guard covers the toggle/tag/chip transitions.
- **✅ Rules DEPLOYED to prod** (user approved this phase). CLI has no interactive login, so the
  deploy used the Admin SDK security-rules API with `migration/serviceAccountKey.json`
  (`admin.securityRules().releaseFirestoreRulesetFromSource(source)`), project `taxi-tracker-70f05`.
  Read-only inspect first confirmed the prior active ruleset was the quick-fares one
  (`10c150fa-…`, no paymentMethod rule). **New active ruleset
  `3d2c5882-427d-40c6-9682-6ce8f9d8b083`**, created 2026-07-24 20:11 UTC — verified active,
  contains the `paymentMethod in ['cash','card']`-when-present check **and** the retained
  `isValidQuickFares`. Absent-method legacy updates still pass. (Deploy script lives in the session
  scratchpad, not the repo — nothing to exclude in Phase 5.)
- **Not verifiable headlessly (outstanding for the user, before/after Phase 5):**
  - **Browser run-through** (`npm run dev`, then `npm run build` + `npm run preview`) mockup side by
    side: flip the toggle, add a fare of each method, confirm the amount clears and the method
    stays; reload and confirm the sticky method; open the trips list and check the tags incl. a
    legacy "—"; open a trip, change its method, Save, confirm the tag updates.
  - **Offline pass:** add/edit a method with the network cut → optimistic update → reconnect →
    persists. (Same Firestore local-cache path as category/amount, which are proven; the live
    subscription is the success signal.)
  - **On-device pass** on the driver's phone (pick a method, add, reload to confirm sticky, edit a
    method, offline then reconnect).
- **Not done this phase (Phase 5):** git and the PR. No app/hosting deploy (only rules ship in this
  plan).

**Phase 3 — Edit sheet and the trip tag (done 2026-07-24).** All checks green from `app/`:
`tsc -b`, `eslint . --max-warnings 0`, `vitest run` (208 passed), `vite build`.

- **`TodayEntry` was threaded.** `app/src/features/trips/types.ts` gained
  `readonly paymentMethod?: PaymentMethod` (optional — legacy has none).
  `todaySelection.ts` conditionally spreads it into each entry (kept off when absent, because
  `exactOptionalPropertyTypes: true` — same idiom as `toTransaction`).
- **New files (both presentational, reading `PAYMENT_META` + `paymentColourVar`, never an accent):**
  - **`app/src/features/trips/PaymentTag.tsx`** — `<PaymentTag method={PaymentMethod | undefined} />`.
    A fare with a method renders a `.pay-tag` pill (icon + label, `--mc` inline). A legacy fare
    (method `undefined`) renders `.pay-tag.pay-tag-none` — a muted "—" with a hairline ring, a
    `title`/`aria-label` of **"Method not recorded"**, no fill, no guess.
  - **`app/src/features/trips/PaymentChips.tsx`** — `<PaymentChips value onChange ariaLabel />`, the
    **roomy labelled** edit-sheet control (icon + word, full-width), mirroring `CategoryChips`
    exactly (same `.cat-chip` sizing/idiom, `--mc` in place of the accent). Group is
    `aria-label="Payment method"`, each button `aria-pressed` with name "Cash"/"Card". **This is the
    Phase-2 hand-off's "different, roomier form"**, not a reuse of `PaymentToggle`.
- **`TripList.tsx`:** the card's second line is now a `.card-meta` flex row holding the time **and**
  the `<PaymentTag>`; `.card-body` still stacks name over that row (gap unchanged).
- **`TripEditSheet.tsx`:** `FareChanges` gained `readonly paymentMethod: PaymentMethod` (**required** —
  the sheet always shows and therefore always sends a method). A `method` working copy seeds from
  `entry.paymentMethod ?? 'cash'` (legacy → cash, the sensible visible default). A **"Paid by"**
  label (inline Tailwind, matching the mockup's `.efield`) + `<PaymentChips>` sit **under the category
  chips**; `save` passes `paymentMethod: method`. Amount/category/close animation untouched.
  - **Note on legacy + no-backfill:** editing a legacy fare and hitting Save stamps the *shown*
    method (cash by default) — this is the mockup's exact behaviour (`e.m=E.method`) and is a
    **visible, one-tap-correctable** manual edit, not the silent/bulk rewrite the golden rule forbids.
    `editFare` still only writes method when the changes carry it; the edit sheet always carries it.
- **CSS (`index.css`, `@layer components`):** `.card-meta` (row, gap 7px); `.pay-tag` / `.pay-tag-icon`
  / `.pay-tag-none` next to the card classes (wash via `color-mix(--mc 14%)` — one inline var, no
  separate `--mc-soft`); `.pay-chip` / `.pay-chip-icon` / `.pay-chip.is-selected` next to `.cat-chip`
  (10% wash + 55% border, mirroring the category chip). No raw hex; covered by the global
  reduced-motion guard.
- **Tests (`TodayScreen.test.tsx`):** the three existing `editFare` assertions now expect
  `paymentMethod: 'cash'` (the seeded legacy fares default to cash on save). Two new cases: trips list
  tags each fare (Cash/Card labels) and shows the muted "Method not recorded" for a legacy fare; the
  edit sheet seeds the pressed chip from the fare's stored method (Card) and Save carries a changed
  method (→ cash) through. `tx()` helper takes a `paymentMethod` override via its existing
  `Partial<Transaction>` spread — no helper change needed.
- **Not done this phase (Phase 4):** the `npm run dev`/`preview` run-through vs the mockup, the offline
  pass, the regression sweep, and **deploying the hardened Firestore rule** (Admin SDK, confirm with
  the user first). No git.

**Phase 2 — The inline toggle in the console (done 2026-07-24).** All checks green from `app/`:
`tsc -b`, `eslint . --max-warnings 0`, `vitest run` (206 passed), `vite build`.

- **New files (reuse these in Phase 3):**
  - **`app/src/features/trips/PaymentToggle.tsx`** — the presentational `<PaymentToggle value onChange />`.
    Renders a `role="group"` labelled **"Payment method"** with two icon buttons (`aria-label` "Cash" /
    "Card", `aria-pressed`) plus the live caption. Reads `FARE_PAYMENT_METHODS` + `PAYMENT_META` from
    `@/domain/payment`. Each button/caption carries `--mc` inline via the new colour helper. **Phase 3's
    edit-sheet control is a different, roomier form** (labelled `.mrow` with icon+word), not a reuse of
    this component — but it should read the same `PAYMENT_META` and the same `paymentColourVar`.
  - **`app/src/lib/paymentColour.ts`** — `paymentColourVar(colour: PaymentColourToken)` →
    `var(--color-${colour})` (so `green`→`--color-green`, `ink-2`→`--color-ink-2`). Mirrors `accentVar`.
    **Use this in Phase 3** for the trip tag and edit control colours (never an accent token).
  - **`app/src/features/trips/lastMethod.ts`** — the sticky persistence. `LAST_METHOD_STORAGE_KEY =
    'taxi:lastMethod'`; `readLastMethod()` (default `cash`, try/catch guarded like `theme.ts`) and
    `writeLastMethod(method)`. Device-local, deliberately not in Firestore (like the theme).
- **`TodayScreen.tsx`:** added `method` state initialised from `readLastMethod` (lazy initialiser, no
  flash); a `setMethod` wrapper that also calls `writeLastMethod`; the Phase 1 `paymentMethod: 'cash'`
  placeholder is **gone** — `addTrip` now passes `paymentMethod: method` and clears only the amount
  (method stays). The amount readout is now wrapped in a **three-column grid**
  (`grid-cols-[1fr_auto_1fr]`): `AmountDisplay` in `col-start-2` (stays optically centred),
  `PaymentToggle` in `col-start-3 justify-self-end`. `AmountDisplay`/`AmountRule` internals untouched.
- **CSS (`index.css`, end of `@layer components`):** new classes `.pay-zone` / `.pay-seg` /
  `.pay-seg-btn` / `.pay-cap`, lifted from the mockup's `.mzone`/`.mseg`/`.mcap` (34×30 buttons,
  panel-2 recessed track, selected lifts onto `--color-panel` with `--shadow-e1` + a 1.5px inset
  outline in `--mc`; 9px uppercase caption in `--mc`). Duration/ease from tokens; covered by the global
  reduced-motion guard. No raw hex (the only rgba is the subtle inset shadow, matching the file's
  existing `.sw-disc`/keypad idiom).
- **Tests (`TodayScreen.test.tsx`):** added an in-memory `stubLocalStorage()` in `beforeEach` (Node's
  built-in localStorage shadows jsdom's to `undefined` — same fix the theme tests use) called fresh
  each test for isolation. Two new cases: the toggle defaults to cash and flips to card; and adding a
  fare passes the chosen method, keeps the method on Add, and **remembers it across a remount** (the
  sticky proof). The three pre-existing `addFare` assertions still expect `paymentMethod: 'cash'`
  (default), so they were left as-is.
- **How sticky was tested:** flip to Card → Add → assert Card still pressed and `addFare` got
  `paymentMethod: 'card'` → `unmount()` + fresh `renderScreen()` → assert Card still pressed (proves the
  new mount reads `localStorage`).
- **Not done this phase (Phase 3):** the edit-sheet method control and the per-trip method tag (incl.
  the muted legacy "—"). No git, no deploy.

**Phase 1 — Data model and rules (done 2026-07-24).** All checks green from `app/`: `tsc -b`,
`eslint . --max-warnings 0`, `vitest run` (204 passed), `vite build`.

- **Names/shapes (use these in Phases 2–3):**
  - `app/src/domain/transaction.ts`: `PAYMENT_METHODS = ['cash', 'card'] as const` and
    `type PaymentMethod = 'cash' | 'card'`. `Transaction.paymentMethod?` (optional),
    `NewFare.paymentMethod` (**required**), `FareEdit.paymentMethod?` (optional). `transactionSchema`
    gained `paymentMethod: z.enum(PAYMENT_METHODS).optional()`.
  - **Metadata module is `app/src/domain/payment.ts`** (parallel to `category.ts`), exporting:
    `PAYMENT_META: Record<PaymentMethod, { label, icon, colour }>` where
    `cash = { label: 'Cash', icon: '💷', colour: 'green' }` and
    `card = { label: 'Card', icon: '💳', colour: 'ink-2' }`; the colour type is
    `PaymentColourToken = 'green' | 'ink-2'` (the ui layer maps these to `--color-green` /
    `--color-ink-2` — **not** accent tokens); plus `FARE_PAYMENT_METHODS` (display order = `['cash','card']`).
    This is the single source the toggle, caption and tag must read.
- **Data layer (`app/src/data/transactions.ts`):** the tolerant `storedFareSchema` gained the same
  optional enum; `toTransaction` **conditionally spreads** `paymentMethod` (kept off the object when
  absent, because `exactOptionalPropertyTypes: true` — do the same anywhere you build a `Transaction`
  or optional-method object). `addFare` writes `paymentMethod: fare.paymentMethod`. `editFare`'s
  payload builder adds `if (changes.paymentMethod !== undefined) payload.paymentMethod = ...`; the
  payload type `Record<string, string | number>` already admits the string, no type change needed.
- **⚠️ PHASE 2 MUST REPLACE A PLACEHOLDER.** Because `NewFare.paymentMethod` is now required, the
  existing add callsite `app/src/features/trips/TodayScreen.tsx` (in `addTrip`) had to compile, so it
  passes a hardcoded `paymentMethod: 'cash'` with a `// Phase 1 placeholder` comment. **Phase 2 must
  swap that constant for the sticky toggle's state.** Three assertions in
  `TodayScreen.test.tsx` were updated to expect `paymentMethod: 'cash'` — Phase 2 will change those to
  the real toggled method. Nothing shipped (single PR is Phase 5), so this intermediate constant never
  reaches production.
- **`firestore.rules`:** `isValidTransaction()` now also requires
  `(!('paymentMethod' in data) || data.paymentMethod in ['cash', 'card'])` — absent still passes
  (legacy updates OK), present must be cash/card. Allowlist and deny-all fallback untouched. **Not
  deployed** (Phase 4 deploys via the Admin SDK security-rules API, after confirming with the user).
- **Tests added:** `app/src/domain/transaction.test.ts` (strict schema accepts with/without method,
  rejects unknown; PAYMENT_META colours); `app/src/data/transactionsMutations.test.ts` (addFare writes
  method; editFare writes only provided fields incl. method, exact-match proves omission); two cases
  appended to `transactionsSubscription.test.ts` (tolerant reader passes a method through and maps an
  absent one to `undefined`).
- **No UI, no git, no deploy** this phase (bar the forced placeholder above).

---

## Design intent & non-negotiables

**The problem being fixed.** A logged fare records the amount and the category, but not how it was
paid. The driver wants to mark each fare as cash or card as he enters it, without the one-screen
console growing or scrolling.

**The chosen answer (the approved mockup, decided with the user — Idea A, refined):**

- **An inline toggle beside the amount.** A compact 💷│💳 segment rides in the whitespace to the
  right of the amount readout (the amount row becomes three columns so the amount stays optically
  centred). A small live caption under it names the current method. Zero added height, so the
  flexing keypad keeps every pixel it has today.
- **Sticky, last-used.** The toggle stays on the last method and remembers it across launches. Add
  clears the amount but not the method. Over time it settles on the driver's dominant method with
  no setting to configure.
- **Meaning-colours, themed.** Cash = the green token, card = neutral ink. Chosen so the two read
  clearly in both themes and never fight the category accent (which owns amber and teal) or any
  accent preset.
- **Carried into the edit sheet.** Opening a trip shows a cash/card control under the category
  chips (the roomy labelled form of the same toggle), so a wrong method is a one-tap fix.
- **A quiet tag on each trip.** In the trips list every fare shows a small method tag (💷 Cash /
  💳 Card). A legacy fare with no recorded method shows a muted "—", never a guess.

**Non-negotiable (must survive unchanged):** the add console's existing controls and single Add
ritual; the amount helpers; the trip edit sheet's amount/category behaviour and its
exit-then-commit close; the transactions data layer's optimistic add/edit/delete pattern; the
toasts; the hero count-up; the sync indicator; both tabs' instant switching. The category axis and
its accents are untouched.

**Deliberately not in this plan (a later, separate follow-up):** a **cash-vs-card split in Stats**.
The day view already has the category split bar, so once the field exists the same machinery can
show a payment split on days where it is recorded (older days omitting it honestly). It is out of
scope here and decided later.

---

## Visual source of truth

`docs/cash-card-mockup.html` — fully interactive, using the app's real tokens, and the single
interactive spec of the chosen design. The exact values to lift (mockup CSS names in brackets; map
`--base` = 220ms = `--duration-base`, `--fast` = 120ms = `--duration-fast`, `--ease` =
`--ease-standard`; the mockup uses local `--green`/`--ink-2` literals that map to
`--color-green`/`--color-ink-2` in the app):

- **The console toggle (`.mzone` / `.mseg` / `.mcap`):** in the right cell of a three-column
  amount row, right-justified. Two icon buttons (💷 / 💳) on a recessed `--color-panel-2` track,
  pill radius, ~34×30px each; the unselected icon is desaturated and dimmed, the selected one
  lifts onto a `--color-panel` pill with the elevation-1 shadow and a 1.5px inset outline in its
  meaning-colour (`--mc`: cash `--color-green`, card `--color-ink-2`). Under the segment, a tiny
  9px all-caps caption in the current method's colour names it ("CASH" / "CARD").
- **The trip method tag (`.mtag`):** a small pill in the trip card's meta line beside the time —
  icon + label at 9.5px/800, in the method colour over a ~12–14% wash of it. The **legacy /
  no-method state (`.mtag.none`)** is a muted "—" with a hairline ring and no fill.
- **The edit-sheet control (`.mrow`, under a "Paid by" field label):** the roomy labelled form —
  two full-width buttons (icon + word), matching the category chips' size and idiom (`.echip`),
  each selected state a ~12% wash of its meaning-colour with a 1.5px inset ring, mirroring how the
  category chips light in the accent.
- All of the above sit under the existing global **reduced-motion** guard.

---

## How it works today (the starting point)

Read the real files before touching them; this is the current behaviour to build on.

- **`app/src/domain/transaction.ts`** — the domain types and Zod schemas. `Transaction` (stored
  shape), `NewFare` (what the app writes; always `type: "income"`), `FareEdit` (the changeable
  fields), plus `TRANSACTION_CATEGORIES` / `FareCategory`. This is where a `PaymentMethod` type and
  the field on each shape belong. `transactionSchema` is the strict canonical schema; the data
  layer keeps its own tolerant reader (below).
- **`app/src/domain/category.ts`** — `CATEGORY_META` (label + accent token per category). A
  parallel small metadata module for payment method (label, icon, colour token per method) fits
  the same idiom.
- **`app/src/data/transactions.ts`** — the data layer. `storedFareSchema` + `toTransaction` are
  the **tolerant reader** (this is the one the live subscription uses, per changed document);
  `addFare` builds the new document explicitly; `editFare` writes only the provided fields
  (`payload` is keyed by the fields present). These three are where the field threads through.
- **`app/src/features/trips/TodayScreen.tsx`** — the add console. Holds `category` and `amount`
  state, renders `Segmented` (category), `AmountDisplay` + `AmountRule`, the card-machine tray
  (`Keypad` + `QuickFares`) and the single **Add trip** button; `addTrip` calls
  `addFare({ date, amount, category })` then flashes ✓. The method state, its sticky persistence
  and the toggle slot in here; `addFare` gains the method.
- **`app/src/features/trips/AmountDisplay.tsx`** — the big centred amount readout. The three-column
  amount row that keeps it centred while the toggle rides on the right is a layout change around
  it (in `TodayScreen`), not a change to its internals.
- **`app/src/features/trips/TripEditSheet.tsx`** — the compact trip editor. Holds `amount` and
  `category` working copies, renders `CategoryChips` + the tappable amount + `Keypad compact`,
  commits via `onSave({ amount, category })` (`FareChanges`). The method control, a `method`
  working copy and the method in `FareChanges` go here.
- **`app/src/features/trips/TripsSheet.tsx`** — the day's trips list behind the hero; renders the
  trip cards (category, time, amount). The method tag is added to each card here.
- **`app/src/features/trips/todaySelection.ts`** and **`types.ts`** — the projection of today's
  fares into `TodayEntry` items the sheet and editor consume. If the entry type needs the method
  carried through, it is threaded here (read the real shape first).
- **`app/src/ui/Segmented.tsx`** — the generic pill segmented control and its `aria-pressed`
  idiom; a reference for the toggle's a11y (the toggle is its own compact component, not a reuse).
- **`firestore.rules`** — `isValidTransaction()` type-checks the transaction fields on
  create/update but does **not** restrict extra keys, so a new field is already permitted; it
  should be hardened to validate the method when present. Deploying rules is a manual step (see
  Phase 4).
- **`app/src/styles/index.css`** — all tokens and component classes (`--color-green`,
  `--color-ink-2`, the segmented/`.keypad-tray`/chip classes, the sheet chrome). New classes go in
  `@layer components`.

---

## What changes, by zone (no code here)

**Zone 1 — domain + data layer (`app/src/domain/transaction.ts`, `app/src/data/transactions.ts`,
`firestore.rules`).**
- A `PaymentMethod` type and a `PAYMENT_METHODS` tuple (`cash`, `card`).
- `Transaction` gains `paymentMethod?` (optional — legacy has none). `NewFare` gains
  `paymentMethod` (required — every new fare has one). `FareEdit` gains `paymentMethod?`
  (editable). The strict `transactionSchema` and the tolerant `storedFareSchema` both gain an
  **optional** method enum; `toTransaction` passes it through (absent → undefined).
- `addFare` writes the method on the new document. `editFare` writes it when present in the
  changes (its payload builder gains the field; note the payload value type may need to admit the
  method string).
- A small payment-method metadata module (suggested: `app/src/domain/payment.ts` with
  `PAYMENT_META` — label, icon, colour token per method), parallel to `CATEGORY_META`, so the
  toggle, caption and tag share one source.
- `firestore.rules`: harden `isValidTransaction()` so that **if** `paymentMethod` is present it is
  one of `cash` / `card` (absent stays valid, so legacy updates pass). Transactions allowlist and
  the deny-all fallback are untouched.

**Zone 2 — the console toggle (`TodayScreen.tsx` + a small component).** A presentational
`PaymentToggle` (suggested name, in `app/src/features/trips/`) — the 💷│💳 segment plus its
caption. `TodayScreen` gains `method` state, initialised from `localStorage` (default `cash`) and
written back whenever it changes; the amount row becomes three columns so the amount stays centred
with the toggle in the right cell; `addTrip` passes the method to `addFare` and does **not** reset
it. Reads the sticky value immediately (no flash).

**Zone 3 — edit sheet + trip tag (`TripEditSheet.tsx`, `TripsSheet.tsx`, and the trip cards).**
`TripEditSheet` gains a `method` working copy (seeded from the entry, defaulting sensibly when the
legacy entry has none), a labelled cash/card control under the category chips, and `paymentMethod`
in `FareChanges` / `onSave`. The trip cards in the trips list show the method tag, with the muted
"—" state when a fare has no recorded method. If `TodayEntry` does not already carry the method,
thread it through `todaySelection.ts` / `types.ts`.

**Zone 4 — styles (`index.css`).** New component-layer classes for: the toggle segment + caption,
the trip method tag (including the muted no-method state), and the edit-sheet labelled control.
Reuse the existing tokens (`--color-green`, `--color-ink-2`, panel/line, elevation, the segmented
and chip idioms) and the sheet chrome; no raw hex.

**Zone 5 — tests.** Domain/data: the schemas accept a fare with and without a method; `addFare`
writes the method; `editFare` writes it only when provided; the tolerant reader maps a missing
method to undefined and a present one through. Console: the toggle renders and flips; adding a fare
passes the selected method; the method persists (sticky) across a remount and Add does not reset
it. Edit sheet: the method control renders, seeds from the entry, and Save includes the method;
category and amount behaviour unregressed. Trips list: a fare with a method shows its tag, a fare
without shows the muted state. Existing suites (Today, trip editor, data layer) stay green.

**Unchanged (verify, do not edit for its own sake):** the quick-fare chips and Settings sheet, the
category axis and its accents, swipe/trip behaviours not related to method, the Stats logic (the
payment split is a later follow-up), the service worker, manifest and icons.

---

## Phase 1 — Data model and rules

**Goal:** `paymentMethod` exists end to end in the domain and data layer — optional on the stored
shape, required on new fares, editable — and the Firestore rule validates it when present. No UI.
No git, no deploy.

**Scope (in):** Zone 1 in full; Zone 5's domain/data tests.

**Scope (out):** any UI (Phases 2–3); deploying rules (Phase 4 flags it; the user decides when).

**Acceptance criteria:**

- `PaymentMethod` / `PAYMENT_METHODS` exist; `Transaction.paymentMethod` is optional, `NewFare`'s
  is required, `FareEdit`'s is optional; both schemas accept a fare with or without a method.
- `addFare` writes the method; `editFare` writes it only when provided; the tolerant reader maps a
  missing method to undefined and passes a present one through unchanged. Proven by tests.
- The payment metadata module (label, icon, colour token per method) exists and is the single
  source the later UI will read.
- `firestore.rules` validates `paymentMethod` as `cash`/`card` **only when present**; a legacy
  update with no method still passes; the transactions allowlist and deny-all fallback are
  untouched.
- No new dependency; no UI change; app behaviour visibly unchanged. All checks green from `app/`,
  zero warnings.

**Definition of done:** the field is threaded through domain and data, tested, invisible in the
UI. Update Status and Hand-off Notes (final type/const names, the metadata module's name and
shape, exactly what the rule enforces, any schema decisions), then stop.

---

## Phase 2 — The inline toggle in the console

**Goal:** the 💷│💳 toggle is live beside the amount on the Today console — flip it, hit Add, and
the fare is saved with that method. It is sticky (remembers the last method across launches) and
never resets on Add. Matches the mockup. No git, no deploy.

**Scope (in):** Zone 2; the toggle + caption styles from Zone 4; Zone 5's console tests.

**Scope (out):** the edit sheet and the trip tag (Phase 3); git.

**Acceptance criteria:**

- The toggle renders in the right cell of a three-column amount row with the amount still
  optically centred; the caption names the current method; both read in the themed meaning-colours
  (cash green, card neutral ink) in light and dark and across accents.
- Flipping the toggle sets the method; **Add trip** saves the fare with it and clears only the
  amount, leaving the method as-is; the single Add ritual and its ✓ flash are unchanged.
- The method is sticky: it initialises from `localStorage` (default `cash`), persists on change,
  and survives a reload. Proven by a test.
- The console above and below the amount row is otherwise unchanged; reduced motion snaps; a11y
  complete (labelled group, `aria-pressed`, names). All checks green from `app/`, zero warnings.

**Definition of done:** the driver can pick cash or card as he enters a fare, and it stays put.
Update Status and Hand-off Notes (component name, the localStorage key, how sticky was tested),
then stop.

---

## Phase 3 — Edit sheet and the trip tag

**Goal:** an existing fare's method can be changed in the edit sheet (under the category chips),
and every trip in the list shows its method as a quiet tag, with a muted "—" for legacy fares that
have none. Matches the mockup. No git, no deploy.

**Scope (in):** Zone 3; the tag + edit-control styles from Zone 4; Zone 5's edit-sheet and
trips-list tests.

**Scope (out):** git.

**Acceptance criteria:**

- The edit sheet shows a labelled cash/card control under the category chips, seeded from the
  fare's method (sensible default when a legacy fare has none); **Save changes** includes the
  method; amount and category behaviour are unregressed; the sheet's a11y and close animation are
  untouched.
- Each trip card in the list shows its method tag in the meaning-colour; a fare with no recorded
  method shows the muted "—" state, never a guess.
- If the entry projection needed the method threaded through, it is, without changing unrelated
  fields. Reduced motion fine; all checks green from `app/`, zero warnings.

**Definition of done:** method is visible per trip and correctable. Update Status and Hand-off
Notes (whether `TodayEntry` was threaded, the tag's no-method treatment), then stop.

---

## Phase 4 — Verify against the mockup and deploy rules

**Goal:** prove the feature is complete, faithful to `docs/cash-card-mockup.html`, and
non-regressing, then get the hardened rule live so method writes are validated in production.
No git.

**Scope (in):**

- Full run-through with `npm run dev` and a `npm run build` + `npm run preview` pass, mockup side
  by side: flip the toggle, add fares of each method, confirm the amount clears and the method
  stays; reload and confirm the sticky method; open the trips list and check the tags (including a
  legacy fare's "—"); open a trip and change its method, Save, confirm the tag updates.
- Offline pass: add and edit a fare's method with the network cut, confirm the optimistic update,
  reconnect, confirm it persists.
- Regression sweep: the add console (category, amount, quick-fare chips, Add ✓ flash, toasts), the
  trip editor's amount/category, the hero count-up, the sync indicator, both tabs' instant switch,
  and Stats (untouched). Reduced-motion pass. All automated checks green from `app/`.
- **Deploy the hardened Firestore rules** so the method is validated in prod. Non-interactive
  `firebase login` is not possible on this machine, so use the Admin SDK security-rules API with
  `migration/serviceAccountKey.json` (the approach `QUICK_FARES_PLAN.md` Phase 4 used and
  recorded), and verify the released ruleset. Confirm with the user before deploying.
- Ask the user for an on-device pass on the driver's phone (pick a method, add, reload to confirm
  it sticks, edit a method, offline then reconnect).

**Scope (out):** git and the PR (Phase 5). Deploy of the app (hosting) is **not** part of this
plan; only the rules change ships here.

**Acceptance criteria:** every path matches the mockup relative to the codebase; offline works; no
regression anywhere; reduced motion snaps; the hardened rule is live and verified; all checks
green.

**Definition of done:** verified, faithful, rules live. Update Status and Hand-off Notes (what was
checked, device notes, the released ruleset id, anything outstanding for the user), then stop.

---

## Phase 5 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is the
**only** phase that touches git. All prose written in this phase — commit message and PR
description — is **UK English, contains no em-dashes, and is succinct plain English** a
non-developer can read.

**First, check the branch and PR situation (it may have moved — do not assume):**

- Determine the correct base with `git`/`gh` so the PR shows a **clean diff of only this change**.
  `gh` is authenticated as **Protonicwave**; the repo is
  `https://github.com/Protonicwave/taxi-tracker`. Branch off the base that contains the shipped app
  (check whether the working branch's three-dot diff against `origin/main` is empty; if the prior
  perf PR is merged, branch off `main`). Create a branch such as `feat/payment-method`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. These must **not** be committed:
  `daily_logs.csv`, `daily_log.csv`, `migration/package.json`, `migration/import-new.mjs`,
  `migration/mint-token.mjs`, `migration/set-password.mjs`, `migration/package-lock.json`,
  `run.bat`, `run-prod.bat`, and the loose images (`calendar.PNG`, `circle.PNG`, `click.PNG`,
  `error.PNG`, `icon.jpeg`, `same.PNG`, `table.PNG`, `timing.PNG`, `work.PNG`). Verify `app/.env`
  and `migration/serviceAccountKey.json` stay ignored (`git check-ignore`). The staged diff must
  contain **only** this change: `app/src/domain/transaction.ts`, the payment metadata module,
  `app/src/data/transactions.ts`, the `PaymentToggle` component, `TodayScreen.tsx`,
  `TripEditSheet.tsx`, `TripsSheet.tsx` (and any trip-card/`todaySelection`/`types` file actually
  touched), `app/src/styles/index.css`, `firestore.rules`, the test files, the mockup
  `docs/cash-card-mockup.html`, and this plan doc.
- Commit with a clear message in UK English (no em-dashes; suggested:
  `feat: record cash or card on each fare`) plus the repo's standard co-author trailer
  (`Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>`).
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** Record whether each fare was cash or card
>
> Until now a logged fare did not say how it was paid. Now there is a small cash or card switch
> next to the amount on the Today screen. Set it once and it stays on your last choice, so most
> days you never have to touch it. Tap Add and the fare is saved with that method.
>
> You can change the method later too. Open a trip to edit it and there is a cash or card choice
> under the category, just like changing the amount. Each trip in the list shows a small tag for
> how it was paid.
>
> Older fares from before this change simply show no method, rather than guessing one. Nothing
> else changes about how fares are added, edited or stored, and it all still works with no signal.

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

- **Mockup / visual source of truth:** `docs/cash-card-mockup.html` (fully interactive, real
  tokens; the design decisions inside it — Idea A inline toggle, cash green / card neutral ink,
  sticky last-used, honest-optional legacy, editable in the sheet — were each confirmed with the
  user).
- **Files at the centre of this change:** `app/src/domain/transaction.ts` (+ a new payment
  metadata module), `app/src/data/transactions.ts`, a new `PaymentToggle` component,
  `app/src/features/trips/TodayScreen.tsx`, `TripEditSheet.tsx`, `TripsSheet.tsx` (and possibly
  `todaySelection.ts` / `types.ts` / a trip-card file), `app/src/styles/index.css`,
  `firestore.rules`, the test files.
- **Key facts:** `paymentMethod` is `cash`/`card`, optional on the stored/`Transaction` shape and
  required on `NewFare`; no legacy backfill; meaning-colours are `--color-green` (cash) and
  `--color-ink-2` (card), never the category accent; the toggle is sticky via `localStorage`
  (default `cash`) and Add never resets it; the tolerant reader in `transactions.ts` is what the
  live subscription uses; the Firestore rule validates method only when present; rules need a
  manual deploy (Admin SDK security-rules API with the service account, per `QUICK_FARES_PLAN.md`).
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, Visual Source of Truth);
  `TODAY_ONE_SCREEN_PLAN.md` (the one-screen console this sits in); `QUICK_FARES_PLAN.md` (data
  layer + rules-deploy protocol + mockup-verify protocol this copies); `TRIP_EDIT_SHEET_PLAN.md`
  (the edit-sheet anatomy the method control mirrors).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  v26.4.0 / npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 5. App (hosting) deploy is not part of this
  plan; only the rules change ships (Phase 4).
- **Later follow-up (not in this plan):** a cash-vs-card split in the Stats day view, reusing the
  existing category-split machinery, on days where the method is recorded.
