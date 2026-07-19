# Today Tab — Redesign Implementation Plan

A phased plan to bring the **Today** tab up to the approved premium redesign, while
keeping every existing behaviour identical. Each phase is designed to be executed in a
**separate chat session**. This document is the single source of truth for progress and
hand-off between sessions.

This is a follow-up to the shipped app described in `IMPLEMENTATION_PLAN.md` and the
instant-tabs work in `INSTANT_TABS_PLAN.md`. Read those for background first if you are
new to the project.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is
   your phase.
3. Read that phase's full section, plus the three shared sections that apply to every
   phase: **Design intent & non-negotiables**, **What changes, by zone (no code here)**,
   and **Visual source of truth**. Also read the parent `IMPLEMENTATION_PLAN.md` sections
   **Engineering Standards** and **Visual Source of Truth** — the same bar applies here.
4. Open the approved mockup, `docs/today-redesign.html`, in a browser. It is the exact
   target. Match it, relative to the codebase.
5. Do the work. Meet every item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with
   anything the next session needs (decisions, deviations, gotchas, final file names), and
   save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:** change only the Today tab's presentation and the amount-entry method;
do not change how data is stored, added, edited or deleted; amounts stay in **pounds** in
Firestore; keep the app fully working and accessible at every phase boundary; keep all
checks green; no raw hex, use tokens; never commit secrets; git and the PR happen only in
the final phase.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Foundations and shell: tokens, warm canvas, frosted tab bar | **DONE** |
| 2 | Card-machine amount entry (pounds kept, no decimal key) | **DONE** |
| 3 | Light takings hero with count-up | **DONE** |
| 4 | Input console and circular keypad | **DONE** |
| 5 | The timeline: proportional list, running totals, swipe to delete | **DONE** |
| 6 | Verify and deploy | **DONE** |
| 7 | Commit and PR | **DONE** |

**Last updated:** 2026-07-19 (Phase 7 complete — redesign committed and PR opened at
https://github.com/Protonicwave/taxi-tracker/pull/3. **All phases done; project complete.**).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the bottom of its phase.)_

**Phase 1 — Foundations and shell (done 2026-07-19):**

_Tokens added_ (all in `app/src/styles/index.css` `@theme`, matching the mockup's values):
- Elevation: `--shadow-e1`, `--shadow-e2`, `--shadow-e3` (warm-tinted, three planes) plus
  `--shadow-tab-bar` (the bar's upward lift). The e1–e3 set is exposed as `shadow-e1` /
  `shadow-e2` / `shadow-e3` utilities; use `shadow-e2` for the Phase 4 console, `shadow-e1`
  for Phase 5 rows.
- Motion: easings `--ease-standard` and `--ease-spring` (exposed as `ease-standard` /
  `ease-spring` timing-function utilities), and durations `--duration-fast` (120ms),
  `--duration-base` (220ms), `--duration-slow` (420ms).
- **Gotcha — token emission:** this project's `@theme` prunes tokens that nothing
  references (verified: `--color-teal` is likewise absent from the build until used). So the
  new e1–e3, easing and unused-duration vars will **not** appear in the built CSS until a
  later phase consumes them via a utility (`shadow-e2`, `ease-spring`) or a `var()` inside a
  component class. That is expected and matches how every existing token behaves — the
  tokens are defined and ready. Prefer utilities / component-class `var()` over inline JSX
  `style={{ ... 'var(--duration-base)' }}`, since an inline-only reference would not trigger
  emission. Also: do **not** write class-name-like or `var(--…)` strings in CSS comments —
  Tailwind's scanner picked one up and emitted a phantom utility; comments are now plain
  prose.

_Component classes added_ (in `@layer components`, driven by tokens, no raw hex):
- `.app-canvas` — the warm greige radial wash (`--color-bg-2` → `--color-bg`); applied to the
  authed `<main>`. This is depth plane 1; hero/console/rows lift off it in later phases.
- `.tab-bar` — frosted floating bar: translucent `color-mix` of `--color-panel`, `backdrop-filter`
  blur+saturate, a light top border, and `--shadow-tab-bar`. A `@supports not (backdrop-filter)`
  block raises the background to 92% panel as the legibility floor; Tailwind also auto-emits
  solid-hex fallbacks (`#ffffffa8` / `#ffffffeb`) for the color-mix values.

_Layout changes:_
- `AuthedApp.tsx`: `<main>` is now `app-canvas` (was `bg-screen`); the scroll container's
  bottom padding went `pb-3` → `pb-[96px]` so the last row clears the now-floating bar. The
  max-width phone column (`max-w-[440px]`) is unchanged.
- `TabBar.tsx`: the `<nav>` is now `absolute inset-x-0 bottom-0 z-30` with the `.tab-bar`
  class, so content scrolls **under** it (its old flex-column slot is gone). Bottom padding is
  `pb-[max(24px,env(safe-area-inset-bottom))]` (viewport-fit=cover is set in index.html, so
  the inset is real on notched devices). The active tab renders a 26×3 amber pill
  (`absolute -top-[9px] … bg-amber`) at the bar's top edge, matching the mockup. `aria-current`
  and the icon/label markup are unchanged.

_Offset-parent note:_ `ToastProvider` and `TransactionsProvider` render children straight
through (no positioned DOM wrapper), so the absolute `<nav>` and the existing absolute
`Toast` (bottom-[96px]) both anchor to the `relative` `<main>`. No change needed there.

_Verification:_ `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (36/36), `npm run build`
all green from inside `app/`; no chunk-size warning. No tests touch the shell or `TabBar`, so
nothing needed updating. Not visually verified in a live browser this session — CSS values
were mirrored from the mockup and confirmed present in the built CSS; a dev-server look is
worth doing when convenient.

**Phase 2 — Card-machine amount entry (done 2026-07-19):**

_Chosen input representation:_ the in-progress amount is a **pennies digit string** keyed
right-to-left, exactly as the mockup's `raw` (e.g. `""` = nothing, `"5"` = £0.05, `"1250"` =
£12.50, `"1400"` = £14.00). There is no decimal key; the last two digits are always the
pennies. This string is the single thing the keypad, the display and the callers pass around;
the pennies → **pounds** conversion happens in one place, `parseAmount`, right at the persist
boundary. Firestore still stores pounds — no schema or data change.

_`amount.ts` (rewritten, still pure/tested):_
- `applyKey(current, key)` — appends the digit (or `"00"` for the new key) on the right,
  strips leading zeros (`replace(/^0+/, '')`), and caps at **7 digits** (£99,999.99, matching
  the mockup's `length > 7` guard). `back` slices the last char.
- `parseAmount(current)` — now `parseInt(pennies)/100`; returns pounds, or `null` when zero/
  empty. This is the conversion boundary.
- `formatAmount(current)` — **new** helper: `(pennies/100).toFixed(2)`, always two decimals
  (`""`→`"0.00"`, `"5"`→`"0.05"`, `"1400"`→`"14.00"`). Used by `AmountDisplay`.
- `amountToInput(amount)` — reverse seed for the editor: `String(Math.round(amount*100))`
  (12.5 → `"1250"`).

_`Keypad.tsx`:_ the `KeypadKey` union's `'.'` became `'00'`; the key def is
`{ key: '00', label: '00', ariaLabel: 'Double zero' }`. Digit keys `0`–`9` and `back` are
unchanged (so no test references broke). Circular styling is still Phase 4 — logic/key-set
only here.

_`AmountDisplay.tsx`:_ now imports `formatAmount`/`parseAmount`, renders `formatAmount(value)`
(always two decimals) and is muted when `parseAmount(value) === null` (i.e. zero). The `£`
prefix and sizing are unchanged.

_Callers — no logic change needed:_ `TodayScreen.tsx` and `TripEditSheet.tsx` were already
written against `applyKey` / `parseAmount` / `amountToInput`, so giving those functions penny
semantics was enough. `TodayScreen`'s `amount` state now holds the pennies string; `addTrip`
still calls `parseAmount` → pounds. `TripEditSheet` still seeds via `amountToInput(entry.amount)`
and saves via `parseAmount` → the same stored pounds value (12.5 seeds `"1250"`, saves 12.5).

_Test changes:_
- `amount.test.ts` — rewritten for penny semantics; added a `formatAmount` block. (10 tests.)
- `TodayScreen.test.tsx` — the "logs a fare" test now expects `amount: 0.5` (clicking `5`
  then `0` = £0.50, was `50`). The edit test is **unchanged** and still passes: editing fare
  `b` (£12.50) with no keypad input saves `{ amount: 12.5, category: 'standard_fare' }`.
- Total vitest count is now **34** (was 36): the `amount.test.ts` rewrite consolidated a few
  cases into grouped `expect`s; no coverage was dropped and every file passes.

_Verification:_ `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (34/34), `npm run build`
all green from inside `app/`; no chunk-size warning. Logic is fully unit-covered; not opened
in a live browser this session (a dev-server look while adding/editing a fare is still worth
doing when convenient, as in Phase 1).

_Gotcha for later phases:_ anything consuming the amount input must treat `value` as a
**pennies string**, not a pounds string. Use `parseAmount` to get pounds and `formatAmount`
for display; never `Number(value)` directly. Phase 4 restyles this keypad (circular keys,
ripple, haptic) but must keep the `00` key and the `0`–`9` labels intact.

**Phase 3 — Light takings hero with count-up (done 2026-07-19):**

_`Meter.tsx` (rewritten):_ the hero is now the mockup's light, amber-forward card, centred.
- **`flag` prop removed** entirely (no more "On duty"); `TodayScreen` no longer passes it.
  `MeterProps` is now just `{ label, amount, tripCount }`.
- Markup mirrors the mockup: a `.meter-glow` div (the breathing/drifting glow, `aria-hidden`),
  the amber uppercase `label`, the big amber figure (54px) with a `.meter-symbol` `£` prefix
  (27px), and a single centred trips stat.
- **Count-up** lives in a local `useCountUp(target)` hook: `display` state seeded to `target`
  so **first render shows the exact final value** (first paint and the tests see it); a
  `previous` ref tracks the last target and the effect animates `from → to` only on
  **subsequent** changes, ease-out cubic (`1 - (1-p)^3`) over **420ms** (matches the mockup's
  `dur=420`, i.e. `--duration-slow`). It returns `formatAmount(display)`. Reduced motion
  (checked via `window.matchMedia`, guarded for absence — jsdom has no `matchMedia`, but the
  first-render early-return means it is never called in tests) jumps straight to the value.
  Uses `requestAnimationFrame`; cleanup cancels the frame. `useRef<number | undefined>(undefined)`
  — this TS config requires the initial arg (a bare `useRef<number>()` fails TS2554).

_`index.css` (`.meter-*` rewritten):_ `.meter-card` is now the light
`linear-gradient(165deg, #fff → #fffcf4)` with an amber-tinted border and the hero's stronger
elevation (`0 18px 36px -16px rgba(217,148,0,.22)` — deliberately deeper than the console's
`--shadow-e2` so the hero still reads as plane 3). New `.meter-glow` (two radial gradients +
`meter-breathe` 5s / `meter-drift` 15s keyframes), `.meter-digits` (amber, no more glow
text-shadow), and `.meter-symbol` (`color-mix` amber↦muted for the `£`). Both keyframe
animations sit under the existing global `prefers-reduced-motion` guard, so they freeze there.
Raw rgba/hex in these classes follows the **existing** `.meter-card`/`.keypad-key` pattern
(the "no raw hex" rule is about component **JSX**, not the CSS component layer); semantic
colours still go through tokens (`--color-amber`, `--color-line`, `--color-muted`).
- **`--radius-meter` bumped 22px → 24px** to match the mockup. It is meter-only (grep-checked),
  so nothing else moved.
- **Kept the dark `--color-meter-*` tokens** — the `.toast` class still uses `--color-meter-bg`
  and `--color-meter-glow`. Only `.meter-card`/`.meter-digits`/glow were relit.

_Deviation from the mockup (test-driven, intentional):_ the mockup's trips strip is two-tone
(`.sv` value in ink + a separate uppercase `.sk` "Trips" label). RTL's `getByText('2 trips')`
matches only an element's **direct** text-node children, so splitting the number and word into
sibling spans breaks `TodayScreen.test.tsx`'s "shows … 2 trips" assertion, which the plan
requires to pass unchanged. So the stat is a **single** text node `"{n} trips"` (mono,
`text-ink-2`), styled centred. If Phase 4 wants the exact two-tone look, update that test's
matcher (e.g. a function matcher or `getByText('2', { exact: false })`) at the same time.

_Verification:_ `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (34/34), `npm run build`
all green from inside `app/`; no chunk-size warning. Confirmed the new classes emitted into the
built CSS (`meter-glow`, `meter-breathe`, `meter-drift`, `meter-symbol`, the `165deg` gradient).
No test touches the count-up path (the mocked mutations don't change the total, so `amount`
never changes and the animation/`matchMedia` never runs), so nothing needed updating. Not
opened in a live browser this session — a dev-server look at the count-up and drifting glow
(and a reduced-motion toggle) is worth doing when convenient, as in Phases 1–2.

**Phase 4 — Input console and circular keypad (done 2026-07-19):**

_Input console:_ new `.input-console` component class (`bg` = `--color-panel`, `--color-line`
border, `--shadow-e2`) plus a new radius token **`--radius-console: 22px`** (radius only, not a
colour/motion value). In `TodayScreen` the trio now sits in a `<section aria-label="Log a fare"
class="input-console mt-3.5 rounded-[var(--radius-console)] p-3.5 pb-[15px]">` wrapping, in order,
`Segmented` → `AmountDisplay` (`mt-4 mb-1`) → `AmountRule` → `Keypad` → the Add `Button`. The old
stacked `mt-*` layout and the `<div class="mt-4 mb-1">` around `Segmented` are gone. The **same**
console (same classes, no `aria-label`) wraps `Segmented`/`AmountDisplay`/`AmountRule`/`Keypad`/
**Save** in `TripEditSheet`; **Delete stays outside** the console, matching how the Add button is
inside the console but the sheet's destructive action is separate.

_New `AmountRule` component_ (`app/src/features/trips/AmountRule.tsx`): the short underline under
the amount. Base `.amount-rule` class is muted+narrow (40px, `--color-line`, `margin:0 auto 12px`
baked in) with a `--duration-base`/`--ease-standard` transition on width+background; once
`parseAmount(value) !== null` it widens to **64px** and takes the category accent, both set
**inline** via `accentVar(CATEGORY_META[category].accent)` (a `var(--color-…)` token ref, the same
inline-accent pattern the entry-row dots already use — not raw hex). `aria-hidden`. Used by both
`TodayScreen` and `TripEditSheet`.

_Keypad rewrite (`Keypad.tsx` + `index.css`):_ keys are now circular (`rounded-full aspect-square
grid place-items-center`) on a recessed tray (`.keypad-tray` = `--color-panel-2` + inset shadows,
radius via `--radius-card` = 26px, `gap-3 p-3.5`). `.keypad-key` is the illuminated key (radial-
gradient face + layered drop shadow + inner highlight; `:active` presses in to `scale(.93)` with an
inset shadow). **Tap ripple:** each button holds a `.keypad-ripple` span; on press the component
sets `{key,nonce}` state and the active key's span gets `.is-rippling` (the `keypad-ripple`
keyframes, `--duration-base`), **retriggered on repeat presses by using the nonce as the span's
React `key`** so it remounts and replays. Ripple colour is set **inline** to the new `accent?:
string` prop (the active category accent), passed from both callers. **Haptic:** `navigator.vibrate(7)`
on press, guarded by a new `prefersReducedMotion()` helper **and** feature-detection. Ripple
animation also degrades under the global reduced-motion guard. Key set and `aria-label`s are
**unchanged** (`0`–`9`, `00`=Double zero, back=Delete last digit), so every existing test still
passes. Back key is 22px / digits 24px, applied as a conditional (not two size classes) because
`cn` is a plain join, not `tailwind-merge` — two `text-[..px]` classes would both emit.

_Add success flash:_ local `justAdded` state in `TodayScreen`; `addTrip` sets it true and a 900ms
timeout resets it (timer in a ref, cleared on unmount via `useEffect`). While true the `Button` gets
`.add-button-ok` (green gradient + green shadow, defined **after** `.add-button` so it wins the
background) and its label becomes `✓ Added`. Crucially `disabled={!canAdd && !justAdded}` — after
add, `canAdd` is false (amount cleared), so without the `justAdded` guard the `:disabled` grayscale
filter would grey out the green flash. Not added to the editor's **Save** (the sheet closes on save;
the plan only calls for the Add button). Existing toast is untouched and still fires.

_Deviation (intentional):_ did **not** add the mockup's per-category colour dots inside the
segmented control. `Segmented` is a generic shared component (`SegmentedOption` is just
`{value,label}`), and Phase 4's explicit category tie-in — the accent underline that recolours —
is delivered by `AmountRule`. Adding accents to `Segmented` would make it non-generic; left out to
keep it reusable. A later phase can extend `SegmentedOption` with an optional `accent` if the dots
are wanted.

_Tokens:_ only `--radius-console` added. Reused `--shadow-e2`, `--duration-fast`/`--duration-base`,
`--ease-standard`. All new appearance values (key illumination rgba/hex, the green success gradient)
live in `@layer components` classes per the `.meter-card`/`.keypad-key` precedent (the "no raw hex"
rule is about component **JSX**); semantic colours go through tokens.

_Verification:_ `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (**34/34**), `vite build` all
green from inside `app/`; no chunk-size warning. Confirmed `input-console`, `amount-rule`,
`keypad-tray`, `keypad-ripple`, `is-rippling`, `add-button-ok` and `--radius-console` all emitted in
the built CSS. No test changes were needed (keypad key names and the edit/delete `aria-label`s are
unchanged; the Add success flash fires after the click the "logs a fare" test makes). Not opened in
a live browser this session — the app gates on Firebase sign-in, as in Phases 1–3 — so a dev-server
look at the ripple, the haptic, the underline recolour on category switch, and the green Add flash
is worth doing when convenient.

_Gotcha for Phase 5:_ the console is a shared look now (`.input-console` +
`rounded-[var(--radius-console)] p-3.5 pb-[15px]`) used by both `TodayScreen` and `TripEditSheet`;
the timeline sits **below** the console section in `TodayScreen`, so factor the new `TripTimeline`
as a sibling after `</section>`. `Keypad` now takes an optional `accent` prop — harmless if omitted,
but pass the category accent to keep the ripple on-brand anywhere it is reused.

**Phase 5 — The timeline (done 2026-07-19):**

_New component_ `app/src/features/trips/TripTimeline.tsx` (+ `.timeline`/`.tl-*`/`.swipe-*`
classes in `index.css`). `TodayScreen` renders `<TripTimeline entries onEdit={setEditingId}
onDelete={removeTrip} />` in the ready+non-empty branch; the old bordered-rows `entries.map(...)`
block is gone. The loading / error / empty branches stay in `TodayScreen` (they depend on
`status`/`error`) and were restyled onto the canvas (centred muted text, `py-[26px]`). The
section heading is now the mockup's split header ("Today" left, "N entries" right). `TodayScreen`
no longer imports `formatGBP`/`formatTime` (moved into `TripTimeline`); `CATEGORY_META`/`accentVar`
stay (Keypad accent).

_Proportional spacing:_ each row (a `<li class="tl-item">`) gets an inline `marginTop` = the
gap to the row **above** it (the newer fare). `gapPx(minutes) = round(clamp(8, 40, 6 + min*0.6))`,
mirroring the mockup exactly; minutes come from the real `createdAt` deltas (`/60000`), not
"HH:MM" strings. The newest row has `marginTop: null` (no leading gap). The rail is a continuous
`.timeline::before` gradient spanning the whole list, so the gaps show as stretches of bare rail.

_Running total:_ computed in a `useMemo` — sort **ascending** by `createdAt` (tie-break by id),
accumulate in **pennies** (`Math.round(amount*100)`, `/100` at read) to avoid float drift, store
`cumulative` per id, then reverse to newest-first for display. Each row shows `formatGBP(amount)`
and, beneath it, `formatGBP(cumulative)`. There is no baseline (all of today's fares are shown),
so the newest row's cumulative equals the meter total — it "climbs to" the hero figure.

_Nodes + motion:_ the node (`.tl-node`) takes the category accent via an inline `--node`
`var(--color-…)` ref (same accent pattern as before — not raw hex). Rows use the shared
`.row-enter`, which I **rewrote** to the mockup's spring (`row-in`, `translateY(-10px)`,
`--duration-base` × `--ease-spring`; the old `row-slide`/`-6px`/`ease` is gone — `.row-enter`
was only used by the rows I replaced, grep-confirmed). First-load cascade + "only a new fare
springs in" is done **without** `matchMedia`: a `seenIds` ref is `null` until the first commit
(so `firstLoad` staggers every row via inline `animationDelay = i*35ms`), and a `useEffect`
then fills it, so on later renders only ids not yet seen animate (no stagger). Reduced motion is
handled entirely by the global `index.css` guard (`animation/transition: none !important`) — no
JS gate needed.

_Geometry gotcha (deviation from the mockup, deliberate):_ the mockup puts the node **inside**
the `.swipe` surface, but `.swipe{overflow:hidden}` would clip a node at `left:-22px` — the
mockup's own nodes are actually clipped. Fixed here by moving the node **out** of the clipped
track: structure is `<li.tl-item>` → `<span.tl-node>` (anchored on the rail, never clipped) +
`<div.swipe-track overflow-hidden>` → delete button + sliding surface. Bonus: the node stays put
on the rail while the surface slides. Surface background is `--color-bg` (opaque) so it hides the
delete behind it until swiped.

_Swipe to delete + a11y:_ `SwipeRow` uses **pointer events** (`onPointerDown/Move/Up/Cancel`,
`setPointerCapture`, `touch-action: pan-y`) to translate the surface; release past 38px opens
(adds `.is-open`, whose CSS holds it at `translateX(-76px)`), otherwise it springs back. A drag
that moved > 4px sets a `moved` ref so the surface's `onClick` (edit) is suppressed for that
gesture. **Both controls stay in the DOM with their exact existing `aria-label`s** — the surface
is the `Edit {label} of £{amt}` button (tap → editor), the revealed control is the `Delete
{label} of £{amt}` button — so keyboard/SR users operate them regardless of the visual swipe, and
`TodayScreen.test.tsx`'s delete and edit tests pass **unchanged**. (jsdom has no layout, so the
pointer handlers never run in tests and the covered delete button is still clickable by role.)

_Tests:_ **no test changes needed** — all label contracts preserved. `vitest run` 34/34.

_Verification:_ `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (34/34), `vite build` all
green from inside `app/`; no chunk-size warning. Confirmed `timeline`, `tl-node`, `swipe-track`,
`swipe-surface`, `swipe-delete`, `is-open`, `tl-cum`, `row-in` all emitted in the built CSS. Not
opened in a live browser this session (the app gates on Firebase sign-in, as in Phases 1–4) — a
dev-server look at the proportional spacing, the running totals, the staggered first-load cascade,
a new fare springing in with the count-up, and the swipe/tap gestures on a touch device is the
first thing to do in **Phase 6** (verify + deploy), which is now `→ CURRENT`.

**Phase 6 — Verify and deploy (automated checks + deploy done 2026-07-19; on-device pending user):**

_Automated checks (all green, from inside `app/`):_ `tsc -b` (exit 0), `eslint . --max-warnings 0`
(exit 0), `vitest run` (**34/34**, 6 files), `vite build` (**no chunk-size warning** — the
`firebase-firestore` chunk is 478 kB but the build emits no warning; unchanged from prior phases).

_Side-by-side vs `docs/today-redesign.html`:_ ran an independent, exhaustive comparison of every
zone against the mockup. Verdict: **faithful / ship-ready.** Every load-bearing numeric matches
exactly — motion durations (120/220/420 ms), count-up 420 ms + ease-out cubic, glow 5 s/15 s,
`gapPx` constants (8/40/6/0.6), swipe geometry (76/90/38/4), 35 ms stagger, 7-digit penny cap,
keypad `scale(.93)`, ripple `scale(14)`. Confirmed all redesign classes/tokens are present in the
built CSS (`app-canvas`, `tab-bar`, `meter-glow/breathe/drift/symbol`, `input-console`,
`amount-rule`, `keypad-tray/key/ripple`, `is-rippling`, `add-button-ok`, `timeline`, `tl-node`,
`tl-cum`, `swipe-track/surface/delete`, `is-open`, `row-in`, `radius-console`, `shadow-tab-bar`,
`ease-spring`). The only divergences found are the **already-documented intentional** ones — the
single-span "N trips" stat (Phase 3, test-driven: two-tone breaks `getByText('2 trips')`), the
generic `Segmented` without per-category dots (Phase 4), and no delete row-collapse animation (the
live Firestore subscription drops the row). None are regressions; all were left as-is because
Phase 6 is verify + deploy, not redesign (and touching the stat would break a required-green test).

_Deploy (live):_ from the repo root, `GOOGLE_APPLICATION_CREDENTIALS=migration/serviceAccountKey.json
npx firebase-tools deploy --only hosting --project taxi-tracker-70f05 --non-interactive` — **Deploy
complete**, release finalized. **No `firestore.rules` change** (hosting only), as required. Verified
the live site at https://taxi-tracker-70f05.web.app serves **this exact build**: live `index.html`
references the same asset hashes just built (`index-By3Bsw_E.css` / `index-DE1dfgxw.js`) and the live
CSS contains the redesign classes.

_The one remaining item — on-device verification — is the user's (needs their Firebase sign-in;
every phase so far noted the app gates on auth and could not be opened live by the assistant)._
The user should, on their phone at the live URL, run through: add a fare with the card-machine keypad
(watch the count-up and the green Add flash), edit a fare, swipe a row left to delete, go offline and
back (offline + sync indicator), and confirm the Stats tab and instant tab switching still work. Once
the user confirms this looks and behaves right, mark Phase 6 **DONE** and move `→ CURRENT` to Phase 7
(commit + PR — the only git phase). Nothing else is outstanding; no code changes are expected from the
on-device pass unless it surfaces a real problem.

**Phase 7 — Commit and PR (done 2026-07-19):**

_Branch/PR situation had moved since the plan was written._ The plan assumed PR #2
(`fix/instant-tabs`, "Make tab switching instant") was already merged into `main`. It was
**not** — PR #2 was still open, and this redesign work was sitting uncommitted on top of the
`fix/instant-tabs` branch (both touch `AuthedApp.tsx`). So a PR to `main` could not be
"redesign only" without first merging the instant-tabs work.

_Decision (user's call):_ **one combined PR to `main`** — bundle instant-tabs + redesign
together and retire PR #2. (The alternatives were a stacked PR targeting `fix/instant-tabs`,
or merging PR #2 first then branching off `main`.)

_What was done:_
- Confirmed no secrets staged — `app/.env` and `migration/serviceAccountKey.json` are
  gitignored (`git check-ignore` prints them); no `.env`/`serviceAccountKey` is tracked; the
  only tracked PNGs are the legit `app/public/*.png` PWA icons. `error.PNG`/`timing.PNG` are
  untracked and were left out.
- Branched `feat/today-redesign` off `fix/instant-tabs` HEAD. Staged **only** the 15 redesign
  files (the 11 modified app sources, the 2 new components `AmountRule.tsx`/`TripTimeline.tsx`,
  this plan doc, and `docs/today-redesign.html`). Deliberately left `daily_logs.csv`,
  `migration/*` (`package.json`, `import-new.mjs`, `package-lock.json`), and `run*.bat` out of
  the commit, exactly as the instant-tabs phase did.
- Re-ran all four checks green before committing: `tsc -b` (0), `eslint . --max-warnings 0`
  (0), `vitest run` (**34/34**), `vite build` (no chunk-size warning).
- Commit `f24a625` "Redesign the Today tab" (UK English, standard co-author trailer). Pushed
  and opened **PR #3** → `main`:
  https://github.com/Protonicwave/taxi-tracker/pull/3. Because the branch also carries the two
  instant-tabs commits, PR #3's diff is instant-tabs **+** redesign (as chosen). Closed
  **PR #2** as superseded with a comment pointing to #3.
- This doc's "record the PR URL" update is a follow-up `docs:` commit on the same branch,
  mirroring the instant-tabs phase's pattern.

_Nothing outstanding._ All seven phases are done. The redesign is live (deployed in Phase 6)
and PR #3 is open for review/merge.

---

## Design intent & non-negotiables (read every phase)

**The goal:** the Today tab should feel premium, smooth and finished, an exact replica of
`docs/today-redesign.html`, but built the codebase's way (React, Tailwind v4, the token
and component-class system in `app/src/styles/index.css`). Functionality is preserved to
the letter.

**Non-negotiables that every phase must hold true:**

- **Amounts stay in pounds.** Firestore `transactions.amount` remains a positive GBP
  pounds number. The new keypad enters amounts as pennies for the user's convenience, but
  that is only the on-screen input representation. Convert pennies to pounds at the single
  persist boundary (before `addFare` / `editFare`). **No data migration, no schema
  change.** This keeps every stored fare and the Stats tab correct.
- **The data layer is untouched.** No edits to `app/src/data/*`, `app/src/lib/firebase/*`,
  the mutations, the subscription, `firestore.rules`, or the domain schema. Optimistic
  add/edit/delete, the sync indicator, offline behaviour and toasts all keep working
  exactly as now.
- **Accessibility is preserved.** Keep the keyboard focus ring, the `aria-label`s on
  keypad keys, category buttons, edit and delete controls, the keypad `role="group"`, and
  the amount `aria-live`. New gestures (swipe to delete) must have a control that keyboard
  and screen-reader users can still operate (see Phase 5).
- **Motion respects `prefers-reduced-motion`.** The global reduce rule in `index.css`
  already disables animation and transition; every new animation must sit inside that
  guard and degrade to an instant, correct final state.
- **Single committed light theme.** The app is light-only by design (`theme-color`
  `#FFFFFF`). The redesign stays light throughout; do not add a dark theme.
- **No raw hex in components.** Add any new colour, elevation or motion value as a token
  in `index.css` (`@theme` or `:root`) and reference it through Tailwind utilities or a
  component class in `@layer components`. Follow the existing pattern (`.meter-card`,
  `.keypad-key`, `.add-button`, and so on).
- **Keep the checks green at every phase.** `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `npm run build`, all from inside `app/`, must pass with zero warnings. Node
  is at `C:\Program Files\nodejs`; on the Bash tool prefix commands with
  `export PATH="$PATH:/c/Program Files/nodejs"`.

**Scope boundary — Today only, but the frame is shared.** The redesign is the Today tab.
The shell (`AuthedApp.tsx`), the `TabBar` and the shared tokens are global, so Phase 1's
canvas and tab bar also reskin the frame around the **Stats** tab. That is intended and
fine (one consistent frame). Do **not** redesign the Stats screen's internals; its white
cards on the new warm canvas are acceptable and out of scope.

---

## What changes, by zone (no code here)

A map of the Today surface and the files each zone lives in, so any session can see where
its phase fits. Descriptions only, no code.

- **Shell / canvas** — `app/src/app/AuthedApp.tsx`. Today the authed `main` paints flat
  `bg-screen` (white) edge to edge. Target: a warm greige canvas (the existing but unused
  `--color-bg` / `--color-bg-2` tokens) with the content sitting on it as raised panels,
  giving three depth planes (canvas → console/list → hero). The scroll container gets
  bottom padding so content clears the floating tab bar.
- **Tab bar** — `app/src/app/TabBar.tsx` (+ layout in `AuthedApp.tsx`). Today it is a
  solid bar in the flex column. Target: a frosted, floating bar (translucent +
  `backdrop-filter` blur) that the content scrolls under, with an active-tab pill
  indicator. Respect the iOS safe-area inset already in the padding.
- **Takings hero** — `app/src/ui/Meter.tsx` (+ `.meter*` classes in `index.css`). Today it
  is the dark glowing card. Target: a light, amber-forward hero, the warmest surface on
  screen, centred label and figure, a slow drifting amber glow, a single "N trips" stat,
  and a **count-up** when the total changes. Remove the "On duty" flag. Keep the dark
  meter tokens in `index.css` — the toast still uses them.
- **Amount entry** — `app/src/features/trips/amount.ts`, `app/src/ui/Keypad.tsx`,
  `app/src/features/trips/AmountDisplay.tsx`, and the two callers `TodayScreen.tsx` and
  `TripEditSheet.tsx`. Target: card-machine, right-to-left penny entry with no decimal
  key; the old `.` key becomes a `00` key. See Phase 2.
- **Input console** — `app/src/features/trips/TodayScreen.tsx` and `TripEditSheet.tsx`.
  Today the category control, amount readout and keypad are three separate stacked
  elements. Target: group them onto one raised console panel, with a short accent underline
  under the amount that recolours to the selected category's accent.
- **Keypad keys** — `app/src/ui/Keypad.tsx` (+ `.keypad-key` in `index.css`). Target:
  circular, illuminated keys (inner top highlight, soft drop shadow, press-in on tap) on a
  recessed tray, with a tap ripple and a light haptic (`navigator.vibrate`).
- **Add button** — `app/src/ui/Button.tsx` or local state in `TodayScreen`. Target: a brief
  success state (amber turns green with a tick) at the point of action, in addition to the
  existing toast.
- **Entry list** — `app/src/features/trips/TodayScreen.tsx`, most likely factored into a
  new `TripTimeline` component under `app/src/features/trips/`. Today it is bordered rows.
  Target: a timeline whose vertical spacing is proportional to the **time between fares**,
  with the category accent as the node, a running total climbing beside it, spring row
  entrances, a staggered first-load cascade, and swipe-to-delete replacing the always-
  visible cross. See Phase 5.

**Translating the mockup to the codebase:** the mockup is plain CSS. Put the complex,
reusable visuals (light hero, circular keys and tray, glass tab bar, timeline rail, swipe
row) into `@layer components` classes in `index.css` driven by tokens, and use Tailwind
utilities for layout. Add elevation and motion tokens once (Phase 1) and reuse them.

---

## Visual source of truth

- **The target:** `docs/today-redesign.html` — the approved, interactive mockup. Open it
  in a browser and match it. It contains the final spacing, the light amber hero, the
  circular keypad, the card-machine entry, the time-proportional timeline with running
  totals, the frosted tab bar, and the motion (spring entrances, staggered load, count-up,
  drifting glow).
- **The old target (for contrast / current build):** `docs/mockup.html` — the original
  light mockup the shipped app was built from. The redesign supersedes it for the Today
  tab.
- **Reading the mockup:** the `<style>` block names every value; mirror those into tokens
  and component classes rather than copying hex. The `<script>` shows the exact interaction
  logic for penny entry, count-up, proportional spacing, running totals and swipe, so
  reuse that logic when you build the React equivalents.

---

## Phase 1 — Foundations and shell: tokens, warm canvas, frosted tab bar

**Goal:** put the whole frame into its final form: the shared tokens exist, the app sits on
the warm canvas, and the tab bar is the frosted floating bar. Nothing about behaviour
changes.

**Scope (in):**

- Add tokens to `app/src/styles/index.css`: an elevation set (soft, warm-tinted shadows
  for raised panels) and a motion set (a shared ease, a spring/overshoot ease, and two or
  three durations). The warm canvas tokens (`--color-bg`, `--color-bg-2`) already exist;
  use them.
- `AuthedApp.tsx`: make the authed canvas the warm greige, give the scroll container the
  bottom padding needed to clear the floating tab bar, and keep the max-width phone column.
- `TabBar.tsx` (+ any layout in `AuthedApp.tsx`): the frosted, floating, translucent bar
  with `backdrop-filter` blur, the top border, the active-tab pill indicator, and the
  existing safe-area bottom padding. Content must scroll under it.

**Scope (out):** the hero, console, keypad, amount logic and timeline (later phases); any
data or behaviour change.

**Acceptance criteria:**

- The app background is the warm canvas; existing content still renders and is fully
  usable on both tabs.
- The tab bar is frosted and floating, content scrolls under it, the active tab is clearly
  marked, and nothing is clipped behind it (last row reachable).
- No `backdrop-filter` fallback leaves text illegible where blur is unsupported (provide a
  solid-enough translucent background as a floor).
- All four checks pass clean from inside `app/`. Existing tests untouched and green.

**How to verify:** run the app in dev, scroll the Today list under the tab bar, switch
tabs, and confirm the frame matches the mockup's chrome. No console errors.

**Definition of done:** the frame matches the mockup, behaviour is unchanged, checks green.
Update Status and Hand-off Notes (record the token names you added), then stop.

---

## Phase 2 — Card-machine amount entry (pounds kept, no decimal key)

**Goal:** entering an amount works like a card machine. Digits fill from the right, the
last two are always pennies, there is no decimal key, and a `00` key speeds round fares.
The stored value stays in pounds.

**Scope (in):**

- Rewrite `app/src/features/trips/amount.ts` as pure, tested logic for penny entry: build
  the amount from a right-to-left digit string (pennies), support a `00` key and backspace,
  strip leading zeros, keep a sane maximum, expose the value in **pounds** for persistence,
  and provide the reverse (seed the editor from a stored pounds amount). Keep the functions
  pure so they stay unit-tested.
- `app/src/ui/Keypad.tsx`: change the `KeypadKey` union so the `.` key becomes `00`, update
  the key definitions and `aria-label`s. (Circular styling is Phase 4; here it is logic and
  the key set only.)
- `app/src/features/trips/AmountDisplay.tsx`: always show two decimals (for example
  `0.00`, `0.05`, `14.00`) so the decimal position is visible as the user types; muted when
  the amount is zero.
- Update the two callers to the new input representation and convert to pounds only at the
  persist call: `TodayScreen.tsx` (add) and `TripEditSheet.tsx` (edit, including seeding
  the editor from the stored amount).
- **Tests:** rewrite `amount.test.ts` for the new penny semantics. Update
  `TodayScreen.test.tsx` where the entry method legitimately changed: typing `5` then `0`
  now means £0.50, so the expected `addFare` amount becomes `0.5`, not `50`. Keep the edit
  and delete tests working (the edit still seeds and saves the same stored amount). Every
  other test stays green.

**Scope (out):** any visual restyle beyond the key label change; the hero, console,
timeline, deploy, git.

**Acceptance criteria:**

- Typing `1 4 00` shows £14.00; `5 0 0` shows £5.00; backspace removes one digit; the
  amount can never contain a misplaced decimal.
- The value written to `addFare` / `editFare` is the correct **pounds** number, rounded to
  the penny; Firestore documents are unchanged in shape.
- `amount.ts` is fully unit-tested for the new rules; `TodayScreen.test.tsx` reflects the
  new entry method and passes; all checks green.

**How to verify:** in dev, log a fare with the new keypad and confirm the total and the new
row show the right pounds value; open an existing fare in the editor and confirm it seeds
correctly and saves unchanged.

**Definition of done:** entry is card-machine style, values persist in pounds, tests and
checks green. Update Status and Hand-off Notes (record the chosen input representation and
the exact test changes), then stop.

---

## Phase 3 — Light takings hero with count-up

**Goal:** the takings card is the light, amber-forward hero from the mockup, centred, with
a subtle living glow, a single trips stat, and a count-up when the total changes.

**Scope (in):**

- Rework `app/src/ui/Meter.tsx` and the `.meter*` classes in `index.css`: light
  white-to-cream surface, amber label and figure, centred, a slow drifting/breathing amber
  glow, stronger elevation than the console so it still reads as the hero, and a single
  "N trips" stat. Remove the "On duty" flag (and stop passing it from `TodayScreen`).
- Add a small count-up for the total: animate from the previous value to the new one on
  change, ease-out, respecting reduced motion. **Important:** show the real value
  immediately on first render (animate only on subsequent changes), so first paint and the
  existing test see the exact figure, and the count-up is a reward for adding a fare, not a
  distraction on load.
- Keep the dark meter tokens in `index.css` (the toast uses them). Keep the accessible
  trips text.

**Scope (out):** the console grouping and keypad (Phase 4); the timeline (Phase 5).

**Acceptance criteria:**

- The hero matches the mockup: light, centred, amber figure, drifting glow, one trips stat,
  no flag.
- Adding or deleting a fare counts the total up or down smoothly; with reduced motion it
  jumps straight to the correct value.
- `TodayScreen.test.tsx`'s meter assertions (the total figure and the trips text) still
  pass because first render shows the final value. All checks green.

**How to verify:** in dev, add and delete fares and watch the total count; toggle the OS
reduce-motion setting and confirm it degrades to an instant, correct value.

**Definition of done:** the hero matches and counts, tests and checks green. Update Status
and Hand-off Notes, then stop.

---

## Phase 4 — Input console and circular keypad

**Goal:** the category control, amount and keypad read as one premium instrument: grouped
on a raised console, with circular illuminated keys and point-of-action feedback.

**Scope (in):**

- In `TodayScreen.tsx`, group the `Segmented`, `AmountDisplay` and `Keypad` onto one raised
  console panel, and add the short accent underline under the amount that recolours to the
  selected category's accent (reuse `accentVar` / `CATEGORY_META`).
- Restyle `Keypad.tsx` (+ `.keypad-key` in `index.css`) to circular, illuminated keys on a
  recessed tray: inner top highlight, soft drop shadow, press-in on tap, generous touch
  targets (the user is the driver; keep them large), a tap ripple, and a light
  `navigator.vibrate` on press (guarded for unsupported devices and reduced motion).
- Add the Add button success state (amber turns green with a tick briefly) via `Button.tsx`
  or local state in `TodayScreen`, alongside the existing toast.
- Apply the same console grouping and circular keypad inside `TripEditSheet.tsx`, since it
  reuses the trio, so editing still feels identical to adding.

**Scope (out):** the timeline (Phase 5); any data change.

**Acceptance criteria:**

- The console matches the mockup: one grouped panel, accent underline tracking the category,
  circular keys on a tray, ripple and haptic, and the Add success flash.
- Touch targets stay large and the keypad remains a `role="group"` with labelled keys;
  focus ring intact.
- The editor sheet uses the same look and still saves and deletes correctly. All checks
  green; tests still pass (keypad key names `0`–`9` unchanged).

**How to verify:** in dev, switch categories and watch the underline recolour; press keys
and feel/see the ripple; add a fare and see the success flash; open the editor and confirm
it matches.

**Definition of done:** the console and keypad match, editor consistent, checks green.
Update Status and Hand-off Notes, then stop.

---

## Phase 5 — The timeline: proportional list, running totals, swipe to delete

**Goal:** today's fares are shown as the mockup's timeline: spaced by the real time between
fares, with a running total climbing the rail, spring entrances, and swipe-to-delete
instead of an always-visible cross.

**Scope (in):**

- Replace the bordered rows in `TodayScreen.tsx` with a timeline, most likely a new
  `TripTimeline` component under `app/src/features/trips/` (+ classes in `index.css` for the
  rail, nodes, and swipe row). Drive it from the existing `TodayEntry` list (which already
  carries `createdAt`).
- **Proportional spacing:** the vertical gap between two rows is proportional to the minutes
  between their `createdAt` times, clamped to a tasteful minimum and maximum (see the
  mockup's `gapPx`). No leading gap above the newest row.
- **Running total:** beside each node, the cumulative takings up to and including that fare
  (sum oldest to newest). In the real app all of today's fares are shown, so this is simply
  the cumulative of the list; there is no hidden baseline.
- **Nodes and motion:** the category accent is the node colour; rows spring in on a shared
  spring ease; the list does a light staggered cascade on first load only; a newly added
  fare springs in on its own.
- **Swipe to delete:** swipe a row left to reveal delete; tap a row to open the editor
  (unchanged behaviour). **Accessibility and tests:** keep the per-row delete control in the
  DOM with its existing `aria-label` (for example `Delete School Run of £8.00`), just
  visually hidden behind the row surface and revealed on swipe, so keyboard and
  screen-reader users can still delete and the existing delete test keeps passing without
  change. Keep the row's edit trigger `aria-label` (`Edit … of £…`) so the edit test also
  stays green.
- Restyle the loading, empty and error states to sit on the new canvas.

**Scope (out):** deploy, git.

**Acceptance criteria:**

- The list matches the mockup: proportional spacing, accent nodes, running totals, spring
  entrances, staggered first load.
- Swiping a row left reveals delete and deletes the correct fare; tapping a row opens the
  editor; both still call the same data-layer mutations.
- The delete and edit controls keep their `aria-label`s, so `TodayScreen.test.tsx`'s delete
  and edit tests pass unchanged; reduced motion degrades cleanly. All checks green.

**How to verify:** in dev, with several fares at different times, confirm the rail stretches
for quiet gaps and clusters for quick fares, the running totals ascend, a new fare springs
in and the total counts up together, swipe deletes and the rail re-spaces and re-tallies.

**Definition of done:** the timeline matches and all interactions work, tests and checks
green. Update Status and Hand-off Notes, then stop. **At this point the Today tab is the
exact replica of `docs/today-redesign.html`.**

---

## Phase 6 — Verify and deploy

**Goal:** prove the whole redesign end to end and get it onto the live app so the driver
sees it.

**Scope (in):**

- Re-run the full check suite from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `npm run build`. All clean, no chunk-size warning regression.
- Do a final side-by-side pass against `docs/today-redesign.html`: spacing, the light hero
  and count-up, the console and circular keypad, card-machine entry, the proportional
  timeline with running totals, swipe to delete, the frosted tab bar, and the motion.
- Deploy to Firebase Hosting using the **established non-interactive method** (the CLI
  cannot log in interactively on this machine): from the repo root, with the migration
  service account, run
  `firebase-tools deploy --only hosting --project taxi-tracker-70f05 --non-interactive`
  via `npx firebase-tools`, with
  `GOOGLE_APPLICATION_CREDENTIALS=migration/serviceAccountKey.json`. See
  `IMPLEMENTATION_PLAN.md` and `INSTANT_TABS_PLAN.md` for the exact command and caveats.
  **No rules change** in this work, so do not touch `firestore.rules`.
- **On-device verification:** open the live app, sign in, and confirm the redesigned Today
  tab looks and behaves right on a real phone: add a fare with the new keypad, watch the
  count-up, edit a fare, swipe to delete, go offline and back, and confirm the Stats tab and
  tab switching still work.

**Scope (out):** git and the PR (Phase 7).

**Acceptance criteria:**

- All automated checks pass and the production build succeeds with no new warnings.
- The live Hosting URL serves the redesigned Today tab.
- On a real device the redesign matches the mockup and every existing behaviour still works.

**Definition of done:** verified and live. Update Status and Hand-off Notes (record the
deploy result and the on-device confirmation), then stop.

---

## Phase 7 — Commit and PR

**Goal:** the redesign is committed with a clear, professional message and is on GitHub as a
pull request. This is the **only** phase that touches git.

**First, check the branch and PR situation** (it may have moved since this plan was
written):

- `main` now carries the whole app (PR #1 merged; the instant-tabs change went in via
  PR #2 from `fix/instant-tabs`). Confirm the current state before branching.
- Create a new branch off the branch that carries the app (almost certainly `main`), for
  example `feat/today-redesign`, and open a PR **targeting `main`** so the diff is only this
  redesign.
- Decide with the current state; do not assume.

**Scope (in):**

- Confirm no secrets are staged: `app/.env`, `migration/serviceAccountKey.json`, the setup
  PNGs, `__pycache__`, `node_modules` and `dist` must all stay ignored
  (`git check-ignore`). The staged diff should contain **only** the app source files this
  redesign touches, this plan doc, and `docs/today-redesign.html`. Leave unrelated
  working-tree files (for example `daily_logs.csv`, the `migration/` and `run*.bat`
  changes) out of the commit, as the instant-tabs phase did.
- Commit with a clear, professional message in UK English, plus the repo's standard
  co-author trailer.
- Push and open the PR with the description below.

**PR description (use as is — UK English, plain English, no em-dashes, succinct):**

> **Title:** Redesign the Today tab
>
> This gives the Today tab a more polished, finished look while keeping everything it does
> the same.
>
> What changed:
> - The takings total now sits in a light card at the top and counts up when you add a fare
> - The category buttons, amount and keypad are grouped into one panel with round keys
> - Amounts are entered like a card machine, so there is no decimal point to place. You type
>   the digits and the last two are the pennies
> - Today's fares are shown as a timeline, spaced by the time between fares, with a running
>   total
> - Swipe a row left to delete it, or tap it to edit
> - The bottom tab bar now floats with a frosted background
>
> How it behaves is unchanged. Fares are still added, edited and deleted the same way,
> amounts are still stored in pounds, offline still works, and switching tabs is still
> instant.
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

- **Target mockup:** `docs/today-redesign.html` (open in a browser; the exact target).
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (shipped app; Engineering Standards, Visual
  Source of Truth, deploy notes) and `INSTANT_TABS_PLAN.md` (the phase/hand-off pattern and
  the deploy and git specifics this plan reuses).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node
  is at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Files at the centre of this redesign:** `app/src/styles/index.css`,
  `app/src/app/AuthedApp.tsx`, `app/src/app/TabBar.tsx`, `app/src/ui/Meter.tsx`,
  `app/src/ui/Keypad.tsx`, `app/src/ui/Button.tsx`,
  `app/src/features/trips/AmountDisplay.tsx`, `app/src/features/trips/amount.ts`,
  `app/src/features/trips/TodayScreen.tsx`, `app/src/features/trips/TripEditSheet.tsx`, and
  a new timeline component under `app/src/features/trips/`. Tests:
  `app/src/features/trips/amount.test.ts` and
  `app/src/features/trips/TodayScreen.test.tsx`.
- **Do not touch:** `app/src/data/*`, `app/src/lib/firebase/*`, `firestore.rules`, the
  domain schema, and the Stats screen internals.
- **Firebase project:** `taxi-tracker-70f05`. Live at `https://taxi-tracker-70f05.web.app`.
  Deploy via the service-account, non-interactive method (firebase-tools not installed
  globally; use `npx firebase-tools`).
- **Repo / PR:** `https://github.com/Protonicwave/taxi-tracker`. `gh` is authenticated as
  **Protonicwave**. `main` carries the app.
