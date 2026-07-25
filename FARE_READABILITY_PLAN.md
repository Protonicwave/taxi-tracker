# Reading the Fare from the Cradle — Readout and Keys

A small, focused quality-of-life plan. The driver's phone is **mounted**, so he enters fares at
roughly arm's length. Three presentational changes make what he typed, and what he pressed, legible
at that distance:

1. **Pounds dominant, pence demoted** on the Today console's amount readout, so the decimal place is
   readable by size contrast instead of by finding a 3px dot.
2. **Keys light up instead of shrinking** when pressed, throwing a halo past the key edge — the one
   ring a fingertip cannot cover.
3. **⌫ becomes the one red key**, so the only "take that back" control is findable without reading it.

Nothing else changes. No new data, no new settings, no new dependency, no layout height, no sound,
and nothing the driver has to learn. Each phase is executed in a **separate chat session**. This
document is the single source of truth for progress and hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`) and its follow-ups. The most
relevant background is the one-screen Today console (`TODAY_ONE_SCREEN_PLAN.md`), the compact trip
editor whose keypad is the same component (`TRIP_EDIT_SHEET_PLAN.md`), and the cash/card work
(`CASH_CARD_PLAN.md`, whose meaning-colour reasoning the red ⌫ follows). Read those for background
if you are new to the project.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase:
   **Design intent & non-negotiables**, **Visual source of truth**, **How it works today (the
   starting point)**, and **What changes, by zone (no code here)**. Also read the parent
   `IMPLEMENTATION_PLAN.md` sections **Engineering Standards** and **Visual Source of Truth** — the
   same bar applies here.
4. Open the approved mockup, `docs/fare-distance-mockup.html`, in a browser. **Press
   "🚗 In the cradle (~60cm)" first** — that is the size the driver actually sees, and the whole
   argument only makes sense at that size. Then: type `1 2 5 0` with all switches off and note there
   is no feedback anywhere outside the fingertip; hit **"✨ All three changes on"** and type it
   again; find the ⌫ at cradle distance with switch 3 on, then off; switch to **School Run** and
   press a digit (halo follows the accent) then ⌫ (stays red); try **👓 Without his glasses** and
   **🌙 Dark**. That is the exact target. Match it, relative to the codebase.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the `→ CURRENT`
   marker to the next phase), fill in **Hand-off Notes** for that phase with anything the next
   session needs (decisions, deviations, gotchas, final names), and save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **Presentation only.** No change to stored data, the domain types, the data layer, `firestore.rules`,
  or the amount logic. `applyKey` / `parseAmount` / `formatAmount` / `amountToInput` in
  `app/src/features/trips/amount.ts` stay the single source of amount logic and are **not edited** —
  the readout splits `formatAmount`'s output at render time.
- **No layout cost.** The console keeps its exact height. The amount readout keeps its `min-h`, the
  tray keeps its 250px floor, the keypad keeps every pixel it has, and the Add button does not move.
  If any change costs height, it is wrong.
- **The lit key must survive a quick tap.** `.keypad-key:active` alone lasts only as long as the
  finger is down, so a fast press would flash for a few dozen milliseconds and defeat the point. The
  mockup deliberately holds it for ~190ms. The real thing must hold a minimum too, driven from the
  press handler (`Keypad.tsx` already tracks the last-pressed key plus a nonce for the ripple), while
  a held finger stays lit. **This is the difference between the mockup's feel and a disappointment.**
- **Removing is not the category axis.** ⌫ floods **red** (`--color-red`), never the category accent.
  This is the same reasoning as cash/card's meaning-colours. Red is safe here: the console's category
  control only ever offers amber (Standard Fare) and teal (School Run), so a red key can never be
  mistaken for a category accent.
- **The accent may be absent.** `SettingsSheet` renders `Keypad` with **no `accent` prop**. Anything
  accent-driven must fall back to amber when unset, exactly as `.keypad-ripple` does today.
- **Themed tokens only, no raw hex.** `--color-red` (`#da5a44` light, `#ff7e66` dark) and
  `--color-heat-ink` (white on light's deep red, dark ink on dark's salmon) already exist. Everything
  must hold in **both themes** and across **every accent preset**.
- **The accessible reading does not change.** `AmountDisplay` is an `aria-live="polite"` region that
  today announces a single plain string such as "£12.50". Splitting it into visual spans must not make
  a screen reader read the parts separately or announce a middot. The announced and accessible text
  stays exactly what it is today; the decorative split is hidden from assistive tech.
- **Three keypad surfaces, not one.** `Keypad` is used by the Today console (full size), the trip edit
  sheet (`compact`) and the Settings quick-fare editor (`compact`, no accent). Key changes land on all
  three, and all three must be checked.
- **Reduced motion snaps everything.** The global unlayered reduced-motion guard should cover the new
  transitions — verify it rather than assuming.
- No new dependency. Keep the app fully working and all checks green at every phase boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on this machine).

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | The readout: pounds dominant, pence demoted | DONE |
| 2 | The keys: lit on press, and ⌫ in red | DONE |
| 3 | Verify against the mockup | DONE |
| 4 | Commit and PR | DONE |

**All phases complete.** PR: https://github.com/Protonicwave/taxi-tracker/pull/22

**Last updated:** 2026-07-25 (Phase 4 complete; plan finished).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 4 — commit and PR (2026-07-25).**

- **PR #22:** https://github.com/Protonicwave/taxi-tracker/pull/22 — "Make the typed fare and the keys
  easier to read at a distance", base `main`, head `feat/fare-readability`.
- **The branch situation had moved, as the plan warned it might.** PR #21 (cash/card) was merged at
  2026-07-24T20:18Z, and `origin/main` was then two merges ahead of the old working branch. The tree
  at `feat/payment-method`'s tip was byte-identical to `origin/main` (`git diff --name-only` between
  them was empty), so `feat/fare-readability` was branched straight off `origin/main` and the
  uncommitted work carried across untouched. No cherry-picking or clean-diff gymnastics were needed,
  unlike `CASH_CARD_PLAN.md` Phase 5.
- **The PR diff is exactly eight files**, and the three source files match Phase 3's recorded numbers
  to the line: `AmountDisplay.tsx` +16/-3, `index.css` +78/-6, `Keypad.tsx` +45/-4, plus
  `AmountDisplay.test.tsx` +83, `Keypad.test.tsx` +136, `fare-distance-mockup.html` +1128,
  `fare-confidence-mockup.html` +1364, and this plan +659.
- **Mockups: the user chose to commit both `fare-distance-mockup.html` and
  `fare-confidence-mockup.html`** (the source of truth plus the brainstorm the design was narrowed
  down from, so the reasoning for what was dropped stays in the repo). `docs/sound-effects-mockup.html`
  was deliberately left untracked.
- **Nothing unrelated got in.** Every file on the plan's forbidden list is still untracked or
  unstaged: `daily_logs.csv`, `daily_log.csv`, the four `migration/*` scripts plus its `package.json`
  and `package-lock.json`, `run.bat`, `run-prod.bat`, and all nine loose images. `app/.env` and
  `migration/serviceAccountKey.json` confirmed still ignored via `git check-ignore` (`.gitignore:3`
  and `.gitignore:2`). A grep of the staged diff for key/secret/password patterns hit only this plan's
  own prose about not committing secrets.
- **`prettier --write` was not run on `Keypad.tsx`**, per Phase 2's warning. The diff stayed at
  +45/-4 with no unrelated churn.
- **All four checks green before committing**, from `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` (22 files / 230 tests), `vite build` (clean, PWA precache 20 entries). Same numbers as
  Phase 3, so nothing drifted between the two sessions.
- **CI green on the PR:** both `build_and_preview` (54s) and `Deploy Preview` (12s) passed.
- **Still outstanding for the user, none of it blocking:**
  - Merge PR #22, then an on-device pass in the cradle on the driver's phone.
  - The two design questions from Phase 3 remain genuinely unanswered: do the raised pence read as too
    small next to the `£` at real distance, and is he mis-**reading** the number or mis-**hitting**
    keys. The second decides whether the next follow-up is fewer and bigger targets rather than more
    feedback.
  - The one thing to eyeball on a **large** phone: at the 440px canvas cap the lit halo reaches about
    0.15px past the 9px gap into a neighbouring key (see Phase 3's arithmetic). Break-even is a canvas
    of roughly 423px, and the approved mockup frame is 390px, so this is below the width that was
    signed off.
  - `--shadow-key-press` is now an unused token in both theme blocks; a one-line cleanup for some
    other time.

**Phase 3 — verification (2026-07-25).**

- **The user ran the on-screen pass and confirmed it, in their words, "perfect".** That confirmation
  was a blanket one rather than a surface-by-surface report, so for the record: nobody has separately
  answered the two on-device questions the plan raised (do the raised pence read as too small next to
  the `£` at real distance; and is he mis-**reading** the number or mis-**hitting** keys). Neither
  blocks the PR — they are design follow-ups, and the second one is already written up as a
  follow-up at the end of this document. Worth putting to the driver once he has used it in the
  cradle for a few shifts.

- **All four automated checks green** from `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` (22 files / 230 tests), `vite build` (clean, PWA precache 20 entries). Nothing was
  loosened or skipped.
- **The diff is exactly the three files** and nothing else: `AmountDisplay.tsx` (+16/-3),
  `index.css` (+78/-6), `Keypad.tsx` (+45/-4) — 139 insertions, 13 deletions. No stray edit anywhere
  else in `app/`. Note `Keypad.tsx` is +45/-4, matching Phase 2's note, so the prettier situation it
  flagged is unchanged.
- **Mockup fidelity checked line by line against `docs/fare-distance-mockup.html`.** Every value is
  verbatim: readout sep/pence 26px `--color-muted`, sep `margin: 0 1px` + `vertical-align: 0.24em`,
  pence `vertical-align: 0.52em` + `letter-spacing: 0`; lit key `scale(1.07)`, accent flood,
  `--color-heat-ink` glyph, `0 0 0 6px` at 28% plus `0 6px 16px -4px` at 55%; ⌫ resting 7%/12% cap
  mix, `inset 0 0 0 1px` at 22%; ⌫ pressed the same geometry flooded red. The mockup's
  `.amount.is-split.is-empty .pounds` muting is achieved in the app by the container's `text-muted`
  utility (the pounds carry no rules and inherit it), which is equivalent.
- **Cascade verified by hand, and it is tighter than it looks.** `.keypad-key.is-lit` and
  `.keypad-key.is-back` are *both* `(0,2,0)`, so for a lit ⌫ the later `.is-back` gradient would beat
  the accent flood on source order alone. Only `.keypad-key.is-back.is-lit` at `(0,3,0)` resolves it,
  and it must stay last in the block. **Do not reorder that block.** Likewise
  `.keypad-key.is-back .keypad-ripple` `(0,3,0)` beats `.keypad-ripple` `(0,1,0)`, and no Tailwind
  colour utility remains on the key, so the components-layer `color` is free to win.
- **Reduced motion confirmed by reading**, not assumed: the guard at `index.css:2090` is unlayered,
  at the end of the file, and kills `animation` and `transition` with `!important` on `*`. It
  therefore covers the two transition properties Phase 2 added. The 190ms hold is JS state, so it
  survives — correct, it is dwell rather than motion.
- **Halo clearance, now derived from the real layout rather than estimated.** Chain:
  canvas `max-w-[440px]` → frame `px-[18px]` → console `px-3.5` → `.console-tray` `padding: 11px` →
  `qf-col` `flex: 0 0 26%` + 10px gap. So key width = `(0.74 × inner − 28) / 3`, and horizontal reach
  past the resting edge = `0.035 × keyWidth + 6.42`.
  - **390px phone:** keys ~65.7px → reach **8.72px** into the 9px gap. Clears.
  - **440px canvas (the cap):** keys ~78px → reach **9.15px**. **Overlaps by ~0.15px.**
  - Break-even is a canvas of about **423px**, so only phones at or above roughly that width graze at
    all, and then by a sixth of a pixel at the ring's 28% alpha. Note the mockup's frame is 390px, so
    the approved look is the clearing case; the 440px cap is marginally tighter than what was signed
    off. Judged acceptable on the numbers, but **this is the one thing to eyeball on a large phone.**
  - Vertically at the tray's 250px floor: keys ~50.25px → reach **8.18px**. Clears comfortably.
- **Compact (58px) re-derived and confirmed:** 2.03 + 6.42 = **8.45px** into 9px. Clears by 0.55px.
- **Three consumers confirmed unchanged at their call sites:** `TodayScreen.tsx:181` (full, accent),
  `TripEditSheet.tsx:212` (compact, accent), `SettingsSheet.tsx:472` (compact, **no accent** — so it
  resolves through the single `--key-accent` fallback to amber).
- **Not verified here, and honestly so:** everything that needs eyes on a screen. There is no browser
  automation in this project and adding one would break the plan's no-new-dependency rule, so the
  side-by-side-at-cradle-scale comparison, the theme and accent sweep, the no-height-change check and
  the regression sweep were **not** performed. Dev server on `:5173`, preview on `:4173`, LAN on
  `192.168.0.170` were left running for the user to do exactly that.

**Phase 2 — the keys (2026-07-25).**

- **Final names.** Class hooks on the button: **`is-back`** (the ⌫ key) and **`is-lit`** (the key
  currently held lit). Custom property on the keypad container: **`--keypad-accent`**, read by every
  key through a local **`--key-accent: var(--keypad-accent, var(--color-amber))`** declared on
  `.keypad-key`. So the amber fallback is written **once**, and `SettingsSheet` (no `accent` prop)
  needs nothing special. `--keypad-accent` is set with the same `as CSSProperties` pattern
  `CategoryChips` already uses for `--chip-accent`.
- **The ripple had to move off the inline style.** The accent used to be an inline `background` on the
  ripple span, and an inline style beats any stylesheet rule — so the red ⌫ ripple could never have
  won. The inline style is gone; `.keypad-ripple` now reads `var(--key-accent)` (identical result,
  since it inherits from the key), and `.keypad-key.is-back .keypad-ripple` overrides it to
  `--color-red`. Behaviour-neutral for every other key. A test asserts the ripple carries no inline
  background, so this cannot silently regress.
- **The Tailwind text colours had to go.** `text-ink` / `text-ink-2` were utilities, and in Tailwind v4
  the utilities layer always beats `@layer components` regardless of specificity — the lit state could
  never have knocked the glyph out. Ink now lives in the stylesheet: `.keypad-key { color: var(--color-ink) }`,
  `.keypad-key.is-back { color: var(--color-red) }`, both overridden by the lit rules. Resting digit
  ink is unchanged; resting ⌫ ink deliberately changes from `--color-ink-2` to `--color-red`, which is
  the point of the phase.
- **How the hold works.** A second piece of state, `lit: KeypadKey | null`, plus a `litTimer` ref;
  `press()` sets it and (re)arms a `setTimeout` for **`LIT_MS = 190`**, the mockup's value, exported as
  a named constant. Kept **separate from `ripple` on purpose**: `ripple` is never cleared, and clearing
  it would drop `is-rippling`, which would pop the faded-out ripple dot back to its 8px / 35% resting
  state — a visible dot in the middle of every key just pressed. A `useEffect` cleanup clears the timer
  on unmount. `:active` stays in the CSS selector list so a finger left down stays lit past the 190ms.
- **CSS ordering.** In `index.css`, in `@layer components`, in this order: `.keypad-key` (now with the
  local accent var, `color`, and `background`/`color` added to its transition list),
  `.keypad-key.is-lit, .keypad-key:active`, `.keypad-key.is-back`, `.keypad-key.is-back .keypad-ripple`,
  `.keypad-key.is-back.is-lit, .keypad-key.is-back:active`, then the ripple block. The back-lit rule is
  `(0,3,0)` so it beats the accent flood at `(0,2,0)` regardless of order. All values lifted verbatim
  from the mockup; no new token, no raw hex.
- **`--shadow-key-press` is now unused** (both the light and dark definitions). Left in place
  deliberately — removing a token from the `@theme static` blocks is not a presentation change and was
  out of scope. Worth a one-line cleanup some other time.
- **Halo clearance, measured on the numbers.** A box-shadow is painted in the element's own coordinate
  space and then transformed, so the 6px ring scales with the key. Reach past the resting edge is
  `(scale − 1) / 2 × size + 6 × 1.07`.
  - **Compact (58px keys, 9px gap):** 2.03 + 6.42 = **8.45px** into a 9px gap — clears by ~0.55px. The
    tray's own 12px padding also comfortably contains it.
  - **Full size (flexing keys, 9px gap):** vertically (~50px tall) 1.75 + 6.42 = **8.17px**, clears.
    Horizontally the keys are the wider dimension (~74px), giving 2.59 + 6.42 = **9.01px** against the
    9px gap — the faint 28% ring just grazes the neighbour's edge at the midline rather than crossing
    it. These are the mockup's own numbers, so it is the approved look, but **Phase 3 should eyeball
    the full-size pad specifically** and confirm it reads as a halo and not as two keys touching.
  - Nothing clips it: the key's `overflow: hidden` does not clip box-shadow, `.console-tray` and
    `.qf-col` have no overflow rule, and the right-hand column's halo stops ~1px short of the
    quick-fare hairline.
- **Reduced motion.** Untouched and verified by reading: the global unlayered guard kills all
  transitions, so the lit state snaps on and off. The 190ms hold survives, which is correct — it is
  dwell, not motion, and it is what makes the press visible at all.
- **Tests:** new `app/src/ui/Keypad.test.tsx` (10 cases) — `onKey` fires exactly once per press with
  the right key; `is-back` is on ⌫ and on no digit; `--keypad-accent` is set with an accent and empty
  without one; the ripple carries no inline background; the lit class survives 150ms and is gone by
  210ms; a second press moves the light and restarts the hold; ⌫ lights while keeping `is-back`; no
  timer is left behind on unmount; and the ripple span still remounts on a repeat press of the same key.
  Note the lit tests use `fireEvent` + `act`, **not** `userEvent` — `userEvent` under
  `vi.useFakeTimers()` deadlocks here even with `advanceTimers` wired up, and burns the 5s timeout.
- **No assertion was loosened anywhere.** All 22 files / 230 tests green (was 220), plus `tsc -b`,
  `eslint . --max-warnings 0`, `vite build`, and `prettier --check` on the new test file and `index.css`.
- **One formatting note for Phase 4.** `Keypad.tsx` was already **not** prettier-clean at `HEAD` (the
  `KeypadKey` union and the `navigator.vibrate` condition both differ from what prettier wants). A
  `prettier --write` was run and then those two unrelated hunks were reverted by hand, so the diff is
  45 insertions / 4 deletions and contains **only** this change. Do not run `prettier --write` on that
  file in Phase 4 — it will add ~14 lines of unrelated churn to the PR.
- **For Phase 3:** nothing was verified on screen — the numbers above are arithmetic, not measurement.
  The three things most worth looking at are the full-size horizontal halo clearance, the flooded ⌫ in
  **dark** theme (`--color-red` is the salmon `#ff7e66` there, with dark `--color-heat-ink`), and the
  Settings quick-fare editor, which is the only surface with no accent.

**Phase 1 — the readout (2026-07-25).**

- **How the split is done.** `AmountDisplay.tsx` calls `formatAmount(value)` exactly as before and
  splits its output on the decimal point at render time (`formatted.split('.')`). `amount.ts` is
  untouched.
- **Markup and accessibility.** The `aria-live="polite"` container now holds two children: a single
  `<span aria-hidden="true">` wrapping the decorative parts (the existing 30px muted `£`, then
  `.amount-pounds`, `.amount-sep` holding a middot `·`, and `.amount-pence`), followed by a
  `<span className="sr-only">£{formatted}</span>`. So the announced and accessible text is still the
  one plain string `£12.50`, with no middot and no separately-read parts. This mirrors the pattern
  already used by `cal-hero-amt` in `StatsCalendar.tsx`, so it is not a new idea in the codebase.
- **Final class names:** `.amount-pounds`, `.amount-sep`, `.amount-pence`, added in `index.css`
  inside `@layer components`, immediately above `.amount-rule`. `.amount-pounds` deliberately carries
  **no CSS rules** — the pounds simply keep the container's 44px and its ink/muted colour — it exists
  as a DOM hook for the tests and to make the three parts read symmetrically in the JSX. The values
  are lifted from the mockup verbatim: sep and pence 26px `--color-muted`, sep `margin: 0 1px` and
  `vertical-align: 0.24em`, pence `vertical-align: 0.52em` and `letter-spacing: 0`. No new token, no
  raw hex, no accent anywhere in the readout.
- **Height.** Nothing changes size, and `vertical-align` lengths resolve against the raised element's
  own 26px font, so the raised pence box tops out **below** the 44px pounds box under both a `normal`
  and an inherited unitless line-height. The line box, and so the readout height, is unchanged;
  `min-h-[52px]` is untouched. Confirming this on screen belongs to Phase 3 — no browser measurement
  was possible here without adding a dependency.
- **Stale doc comment fixed:** it now says the readout is the Today console's (its only consumer) and
  explains why the split exists.
- **Tests:** new `app/src/features/trips/AmountDisplay.test.tsx` (11 cases) covers the three parts for
  one to five typed digits plus the empty state, that `pounds.pence` always reconstructs
  `formatAmount`'s output, the `£12.50` versus `£125.00` pair, the muted/ink states, the `className`
  pass-through, and — the important one — an `announced()` helper that clones the live region, strips
  every `[aria-hidden="true"]` subtree and asserts what is left is exactly `£12.50`. That is the test
  that will catch any future change to the announced string.
- **No assertion was loosened anywhere.** All 21 files / 220 tests green, plus `tsc -b`,
  `eslint . --max-warnings 0`, `vite build` and a `prettier --check` on the touched files.
- **For Phase 2:** nothing in this phase touched `Keypad.tsx` or any keypad CSS, so Phase 2 starts on
  clean ground. Note `.amount-sep`/`.amount-pence` sit directly above `.amount-rule` in `index.css`;
  the keypad block (`.keypad-tray`, `.keypad-key`, `.keypad-key:active`, `.keypad-ripple`) begins
  just below it and is untouched.

---

## Design intent & non-negotiables

**The problem being fixed.** The driver's phone is mounted, so he types fares at roughly 60cm rather
than the ~30cm of a phone in the hand. That removes two of the three channels that normally confirm
an entry:

- **Touch is gone.** `Keypad.tsx` calls `navigator.vibrate(7)` on every press, but a cradled phone
  cannot be felt, and iOS Safari never implemented the Vibration API anyway. Leave the call alone; just
  do not rely on it.
- **Fine detail is halved.** Everything is at about half its apparent size.

The readout is **already 44px**, which is legible at that distance, so "make it bigger" is not the
answer and is deliberately not in this plan. What is not legible is the **decimal point**, and what he
cannot see at all is **the key under his own fingertip**: `.keypad-key:active` shrinks the key and
sinks it, and the ripple grows from the key's centre. Every pixel of today's press feedback happens
underneath the finger that caused it. And the ⌫ — the only way to take a mispress back — is a grey
glyph on a cap identical to the other eleven keys.

**The chosen answer (the approved mockup, confirmed with the user):**

- **Pounds dominant, pence demoted.** Pounds keep the full 44px and the full ink; the pence drop to
  26px and to muted, raised like a price tag, with the separator as a raised middot. The decimal
  position becomes readable by **size contrast** instead of by locating a dot. It is typography, not
  motion, so there is nothing to time and nothing to miss if he glances up late, and it works
  identically in glare, in the dark and without his glasses.
- **Keys light up instead of shrinking.** Scale **up** to 1.07, flood the cap with the category accent,
  knock the digit out in `--color-heat-ink`, and throw a halo about 6px **past** the key edge. The ring
  around his fingertip changes, which is visible peripherally without looking straight at it.
- **⌫ is the one red key.** Red ink, a faint red-tinted cap and a hairline red ring make it findable
  without reading. Pressed, it floods red rather than the accent.

**Why these three and nothing else.** This is a quality-of-life change, sized accordingly. The wider
brainstorm (`docs/fare-confidence-mockup.html`) explored speech, preview balloons, an undo strip,
pounds-first entry and a distance mode. All are defensible and all were **deliberately dropped**: each
adds something the driver would have to learn or switch off, and none is quality-of-life sized. Do not
reintroduce them here.

**Non-negotiable (must survive unchanged):** the single **Add trip** ritual and its green ✓ flash; the
amount helpers; the pennies-from-the-right entry model; the quick-fare chips and their lit state; the
category segmented control and both accents; the cash/card toggle; the hero count-up; the sync
indicator; the toasts; the trip edit sheet's amount, chips and exit-then-commit close; the Settings
sheet; both tabs' instant switching; the service worker, manifest and icons.

**Deliberately out of scope (note it, do not build it):** the trip edit sheet and the Settings
quick-fare editor each render their **own** 38px amount readout inline (they do **not** use
`AmountDisplay`). They keep today's single-string treatment. The driver's problem is entering fares on
the console at a distance; those two readouts are opened deliberately and read up close. Whether they
should later follow the same treatment for consistency is a separate decision, and is listed as a
follow-up at the end of this document.

---

## Visual source of truth

`docs/fare-distance-mockup.html` — fully interactive, built on the app's real tokens, with
`applyKey` / `parseAmount` / `formatAmount` ported verbatim from `amount.ts`, and the single
interactive spec of the chosen design. It carries three switches (one per change), an "All three
changes on" button, and three view controls: **In the cradle** (scales the frame to ~0.56 to
approximate 60cm), **Without his glasses** (a 0.7px blur) and **Dark**.

The exact values to lift (mockup CSS names in brackets):

- **The readout (`.amount.is-split`):** pounds at the existing 44px and `--color-ink`; the separator a
  **middot** at 26px in `--color-muted`, raised by about `0.24em`; the pence at **26px** in
  `--color-muted`, raised by about `0.52em`. The `£` stays exactly as it is today (30px, muted). The
  empty state stays fully muted. Nothing changes size, so the readout's `min-h` is untouched.
- **The lit key (`body[data-keys='lit'] .key.is-down`):** `transform: scale(1.07)`; cap flooded with
  the accent; glyph in `--color-heat-ink`; box-shadow of a **6px** ring at ~28% of the accent plus a
  soft `0 6px 16px -4px` drop at ~55%. The halo is a box-shadow, so the key's existing
  `overflow: hidden` (needed for the ripple) does **not** clip it.
- **The red ⌫ resting state (`body[data-back='red'] .key.back`):** glyph in `--color-red`; cap is the
  same radial gradient with `--color-red` mixed in at ~7% (top stop) and ~12% (bottom stop); plus a
  1px inset ring at ~22% of `--color-red`, alongside the existing rim light and `--shadow-key`.
- **The red ⌫ pressed state (`body[data-keys='lit'][data-back='red'] .key.back.is-down`):** identical
  geometry to the lit digit key, but flooded `--color-red` with a red halo, and the glyph in
  `--color-heat-ink`. Its ripple is red too.
- The mockup holds the pressed class for **190ms** on purpose (see the golden rule).
- All of the above sit under the existing global **reduced-motion** guard.

---

## How it works today (the starting point)

Read the real files before touching them; this is the current behaviour to build on.

- **`app/src/features/trips/AmountDisplay.tsx`** — the big centred readout. One `<div>` with
  `aria-live="polite"`, `mono min-h-[52px] text-center text-[44px] font-semibold`, muted when
  `parseAmount(value) === null` and `text-ink` otherwise, containing a 30px muted `£` span followed by
  **one string** from `formatAmount(value)`. Its doc comment claims it is "shared by the add form and
  the trip editor" — **that comment is stale.** The only consumer is `TodayScreen.tsx` (line ~172, in
  the three-column amount row as `col-start-2`). Fixing the comment while you are in there is welcome.
- **`app/src/features/trips/amount.ts`** — the amount logic. `formatAmount` always returns two
  decimals (`"" → "0.00"`, `"5" → "0.05"`, `"1400" → "14.00"`). **Do not change it.** The split is a
  render-time concern.
- **`app/src/ui/Keypad.tsx`** — the 3×4 keypad. A `KEYS` array of `1`–`9`, `00`, `0`, `back`; the back
  key is marked `isBack` and is distinguished **only** by a `text-ink-2` class (versus `text-ink`), so
  there is currently no class hook a stylesheet can target for the red treatment. `press()` calls
  `onKey`, sets `ripple` state (`{ key, nonce }` — the nonce remounts the ripple span so a repeat press
  replays the animation) and calls `navigator.vibrate(7)` unless reduced motion is set. The `accent`
  prop is applied **only** as an inline `background` on the ripple span, so `.keypad-key:active` in the
  stylesheet has **no access to the accent** today. `compact` switches to fixed 58px keys on their own
  tray; full size flexes to the available height.
- **Keypad consumers (all three matter):** `TodayScreen.tsx` (full size, `accent` passed),
  `TripEditSheet.tsx` (line ~212, `compact`, `accent` passed), `SettingsSheet.tsx` (line ~472,
  `compact`, **no `accent`**).
- **`app/src/styles/index.css`** — tokens and component classes.
  - `.keypad-key` — the cap radial gradient (`--color-key-a` → `--color-key-b`), the inset rim light
    (`--color-key-top`), `--shadow-key`, and a transition on `transform` and `box-shadow`.
  - `.keypad-key:active` — **the thing being replaced**: `transform: scale(0.93)` plus
    `--shadow-key-press`.
  - `.keypad-ripple` / `.keypad-ripple.is-rippling` / `@keyframes keypad-ripple` — the 8px dot that
    scales to 14×; its background defaults to `--color-amber` and is overridden inline by the accent.
  - `.keypad-tray`, `.console-tray` (flex, gap 10px, `min-height: 250px`, padding 11px), `.qf-col`
    (26% flex basis behind a 1px `--color-line` left border, 10px gap plus 10px padding).
  - `.amount-rule` — the 3px rule under the amount; untouched by this plan.
  - Tokens already present and needed: `--color-red`, `--color-heat-ink`, `--color-key-a/b/top`,
    `--shadow-key`, `--shadow-key-press`, `--color-muted`, `--color-ink`, `--duration-fast`,
    `--ease-standard`. **No new token is required.**
  - The global `@media (prefers-reduced-motion: reduce)` guard sits unlayered at the end of the file
    and kills all animation and transition.
- **Tests today:** there is **no** `AmountDisplay.test.tsx` and **no** `Keypad.test.tsx`. Readout and
  keypad behaviour is currently covered indirectly through
  `app/src/features/trips/TodayScreen.test.tsx`, and `amount.ts` has its own `amount.test.ts`.

---

## What changes, by zone (no code here)

**Zone 1 — the readout (`AmountDisplay.tsx`).** Emit the amount as three parts instead of one string:
pounds, separator, pence (split `formatAmount`'s output on the decimal point — do not reimplement the
formatting). Style them per the mockup. Keep the `£` span, the `min-h`, the empty/muted state, the
`className` pass-through and the `aria-live` region exactly as they are, and keep the announced and
accessible text identical to today's plain string, with the decorative parts hidden from assistive
tech. Fix the stale "shared with the trip editor" doc comment.

**Zone 2 — the keys (`Keypad.tsx`).** Two small additions, no behaviour change:
- A **class hook for the back key**, so the stylesheet can give ⌫ its red resting and pressed
  treatment (today `isBack` only picks a Tailwind text colour).
- The **accent made available to CSS**, so the pressed cap can flood with it. Set it as a custom
  property on the keypad container (or the keys), with the stylesheet falling back to
  `--color-amber` when it is unset, exactly as the ripple already does — remember `SettingsSheet`
  passes no accent. Optionally let the ripple read the same property instead of its inline
  background, but only if that stays behaviour-neutral.
- A **held pressed state**: reuse the existing last-pressed-key-plus-nonce state so the lit class
  stays on for a minimum of about 190ms after a tap, while `:active` still keeps a held finger lit.

**Zone 3 — styles (`index.css`).** Replace `.keypad-key:active`'s shrink-and-sink with the lit
treatment (scale up, accent flood, knocked-out glyph, halo past the edge), keyed off both the held
class and `:active`. Add the ⌫ resting treatment (red glyph, red-tinted cap, hairline ring), its red
ripple, and its red flood when pressed, with enough specificity to beat the accent flood. Add the
readout's pounds / separator / pence rules. All values per **Visual source of truth**; themed tokens
only, no raw hex.

**Zone 4 — tests.** CSS cannot be asserted in jsdom, so test the DOM contract:
- The readout renders pounds, separator and pence as separate parts for a range of values (`""`,
  `"5"`, `"1250"`, `"12500"`), keeps the two-decimal output of `formatAmount`, keeps the muted empty
  state, and — importantly — still exposes the same single accessible/announced amount string as
  today.
- The keypad's back key carries its class hook and the digit keys do not; the accent custom property
  is set when an accent is passed and absent (so CSS falls back to amber) when it is not; the held
  pressed class appears on press and clears afterwards; `onKey` still fires exactly once per press
  with the right key.
- Existing suites (`TodayScreen.test.tsx`, `amount.test.ts`, the trip editor and Settings tests) stay
  green with no assertion loosened to accommodate the change.

**Unchanged (verify, do not edit for its own sake):** `amount.ts`, the quick-fare chips, the category
control, the cash/card toggle, the Add button and its flash, `AmountRule`, the hero, the trips sheet,
the trip editor's and Settings' own 38px readouts, the data layer, `firestore.rules`, the service
worker and the manifest.

---

## Phase 1 — The readout: pounds dominant, pence demoted

**Goal:** on the Today console, `£12.50` reads as a dominant `12` with small muted raised pence and a
raised middot, so the decimal place is obvious at cradle distance. Matches the mockup's switch 1. No
change to amount logic, no height change, no git.

**Scope (in):** Zone 1; the readout rules from Zone 3; the readout tests from Zone 4.

**Scope (out):** anything to do with the keypad or ⌫ (Phase 2); the trip editor's and Settings' own
readouts (out of scope for this plan entirely); git.

**Acceptance criteria:**

- The readout renders pounds at 44px in `--color-ink`, a raised middot separator and raised 26px
  pence, both in `--color-muted`, per the mockup's values. The `£` is unchanged at 30px muted.
- The empty state is unchanged (fully muted, same placeholder amount, same `min-h`), and the readout
  occupies **exactly** the height it does today — the console does not shift by a pixel.
- `formatAmount` is untouched and still the only formatter; the readout splits its output.
- The `aria-live` region still announces one plain amount string, identical to today's, with no
  middot and no separately-read parts. Proven by a test.
- Values with one, two, three, four and five typed digits all render correctly, including the
  `£125.00` versus `£12.50` pair the change exists for.
- Holds in light and dark and across every accent preset (the readout uses ink and muted, not the
  accent, so confirm nothing accidentally picked up an accent).
- Reduced motion unaffected. All checks green from `app/`, zero warnings.

**Definition of done:** the typed fare is unambiguous at arm's length. Update Status and Hand-off
Notes (how the parts are split and hidden from assistive tech, the final class names, whether the
stale doc comment was fixed), then stop.

---

## Phase 2 — The keys: lit on press, and ⌫ in red

**Goal:** pressing a key lights it up and throws a halo past its edge instead of shrinking it under
the finger, and ⌫ is the one red key on the pad. Matches the mockup's switches 2 and 3. No git.

**Scope (in):** Zone 2; the key rules from Zone 3; the keypad tests from Zone 4.

**Scope (out):** the readout (Phase 1); git.

**Acceptance criteria:**

- Pressing a digit scales the key up to 1.07, floods the cap with the current category accent, knocks
  the glyph out in `--color-heat-ink`, and throws a ~6px halo **past the key edge**, per the mockup.
  The old `scale(0.93)` sink is gone.
- **The lit state is visible on a quick tap**, holding for about 190ms, and a held finger stays lit.
  Proven by a test.
- The halo is **not clipped** by the key's own `overflow: hidden`, by the tray, or by the quick-fare
  column's hairline, and **does not overlap** a neighbouring key at either size (full-size flexing
  keys, and the `compact` 58px keys where the 9px gap is tightest).
- ⌫ rests with red ink, a red-tinted cap and a hairline red ring; it floods `--color-red` with a red
  halo and a red ripple when pressed, **never** the category accent. Switching to School Run recolours
  the digit halo to teal and leaves ⌫ red.
- With **no accent passed** (the Settings quick-fare editor) the flood and ripple fall back to amber,
  and nothing renders unstyled or transparent.
- All three keypad surfaces look and behave correctly: the Today console, the trip edit sheet and the
  Settings quick-fare editor.
- `onKey` still fires exactly once per press with the correct key; `applyKey` behaviour, the ripple,
  the haptic call and the reduced-motion guard on it are unchanged.
- Holds in light and dark and across every accent preset; ink on both the accent flood and the red
  flood stays legible in both themes. Reduced motion snaps the pressed state rather than animating it.
- All checks green from `app/`, zero warnings.

**Definition of done:** a press is visible outside the fingertip, and ⌫ is findable without reading.
Update Status and Hand-off Notes (the class hook and custom-property names, how the hold was
implemented and tested, the measured halo clearance at compact size, anything that had to deviate),
then stop.

---

## Phase 3 — Verify against the mockup

**Goal:** prove all three changes are complete, faithful to `docs/fare-distance-mockup.html`, and
non-regressing, in both themes and at both keypad sizes. No git.

**Scope (in):**

- Full run-through with `npm run dev`, plus a `npm run build` and `npm run preview` pass, with the
  mockup open side by side **at cradle scale**: type `1250` and `12500` and compare the readout
  against the mockup's comparison strip; press every key and check the lit state, the halo and the
  hold; press ⌫; switch to School Run and confirm the halo follows the accent while ⌫ stays red.
- Both themes, and a sweep of the accent presets (at minimum amber, one cool preset such as Ocean, and
  the custom hue slider) confirming the flood, the halo and the knocked-out glyph stay legible.
- All three keypad surfaces: the Today console, the trip edit sheet, and the Settings quick-fare
  editor (the one with no accent).
- Reduced-motion pass: the pressed state snaps, the readout is unaffected, nothing is left mid-animation.
- Regression sweep: the Add ✓ flash and toasts, the quick-fare chips' lit state, the category control,
  the cash/card toggle, `AmountRule`, the hero count-up, the sync indicator, the trip editor's
  amount/chips/close, Settings, both tabs' instant switch, and Stats (untouched).
- Confirm **no height change**: the console still fits on one screen with no scroll, and the tray's
  250px floor is intact.
- All automated checks green from `app/`.
- **Ask the user for an on-device pass on the driver's phone, in the cradle** — this is the only test
  that actually settles the design. Two specific questions to put to the user, both flagged in the
  mockup's footer: do the raised pence read as too small next to the `£` on a real screen at real
  distance; and now that presses are visible, is he mis-**reading** the number or mis-**hitting** keys
  (if it is the second, fewer and bigger keys becomes the next follow-up, not more feedback).

**Scope (out):** git and the PR (Phase 4). There is **no** rules deploy and **no** hosting deploy in
this plan — nothing server-side changes.

**Acceptance criteria:** every path matches the mockup relative to the codebase; both themes and the
accent presets hold; all three keypad surfaces are correct; no regression anywhere; no height change;
reduced motion snaps; all checks green.

**Definition of done:** verified and faithful. Update Status and Hand-off Notes (what was checked,
what the user reported from the on-device pass, anything left outstanding), then stop.

---

## Phase 4 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is the
**only** phase that touches git. All prose written in this phase — commit message and PR description —
is **UK English, contains no em-dashes, and is succinct plain English** a non-developer can read.

**First, check the branch and PR situation (it may have moved — do not assume):**

- The repo is `https://github.com/Protonicwave/taxi-tracker`; `gh` is authenticated as
  **Protonicwave**. At the time this plan was written the working branch was `feat/payment-method`
  with **PR #21** open.
- Determine the correct base with `git`/`gh` so the PR shows a **clean diff of only this change**.
  Check whether the current branch's three-dot diff against `origin/main` is empty (that is, whether
  the cash/card work has been merged). If it has, branch off `main`; if not, branch off the point that
  gives a clean diff, as `CASH_CARD_PLAN.md` Phase 5 did. Suggested branch: `feat/fare-readability`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. These must **not** be committed:
  `daily_logs.csv`, `daily_log.csv`, `migration/package.json`, `migration/import-new.mjs`,
  `migration/mint-token.mjs`, `migration/set-password.mjs`, `migration/package-lock.json`, `run.bat`,
  `run-prod.bat`, and the loose images (`calendar.PNG`, `circle.PNG`, `click.PNG`, `error.PNG`,
  `icon.jpeg`, `same.PNG`, `table.PNG`, `timing.PNG`, `work.PNG`). Verify `app/.env` and
  `migration/serviceAccountKey.json` stay ignored (`git check-ignore`).
- The staged diff must contain **only** this change: `app/src/features/trips/AmountDisplay.tsx`,
  `app/src/ui/Keypad.tsx`, `app/src/styles/index.css`, the test files actually added or touched,
  `docs/fare-distance-mockup.html`, and this plan doc. **Stage what was really touched, not what this
  list guesses** — if a file here was not needed, leave it out, and if another was needed, include it
  and say so in the notes.
  - Note: `docs/fare-confidence-mockup.html` and `docs/sound-effects-mockup.html` are also untracked
    explorations. `fare-confidence-mockup.html` is the brainstorm this design came out of, so include
    it if the user wants the reasoning kept in the repo; ask rather than assume.
- Commit with a clear message in UK English, no em-dashes. Suggested:
  `feat: make the typed fare and the keys readable at a distance`. Add the repo's standard co-author
  trailer (`Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`).
- Push and open the PR targeting `main`. Confirm CI runs and passes.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** Make the typed fare and the keys easier to read at a distance
>
> The phone sits in a cradle, so fares get typed at about arm's length. At that distance it was hard
> to tell what had actually been entered, and harder still to tell whether a key press had registered
> at all.
>
> Three things change on the Today screen. The pounds in the amount are now the big, dark part of the
> number and the pence are smaller and greyer, so twelve pounds fifty can no longer be mistaken for a
> hundred and twenty five pounds. Pressing a key now lights it up and puts a glow around it, instead
> of shrinking it underneath your finger where you cannot see it. And the delete key is now red, so
> the one key that undoes a mistake is easy to find without hunting for it.
>
> Nothing else changes. Fares are entered, saved and edited exactly as before, the screen is the same
> size and shape, and it all still works with no signal.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- Commit message and PR description follow the rules above (UK English, zero em-dashes, succinct,
  plain).
- No secret files and no unrelated working-tree files appear in the diff.
- CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and Hand-off
Notes with the PR URL, then stop.

---

## Reference

- **Mockup / visual source of truth:** `docs/fare-distance-mockup.html` (fully interactive, real
  tokens, `amount.ts` logic ported verbatim; three switches, an "all three on" button, and the cradle
  / no-glasses / dark view controls). The three changes inside it were each confirmed with the user.
- **Wider brainstorm (context, not scope):** `docs/fare-confidence-mockup.html` — the fuller
  exploration this was narrowed down from, including the ideas deliberately dropped. Also
  `docs/sound-effects-mockup.html`, unbuilt.
- **Files at the centre of this change:** `app/src/features/trips/AmountDisplay.tsx`,
  `app/src/ui/Keypad.tsx`, `app/src/styles/index.css`, plus new or extended tests.
- **Key facts:**
  - `AmountDisplay`'s only consumer is `TodayScreen` (its doc comment saying otherwise is stale).
  - `Keypad` has **three** consumers: `TodayScreen` (full), `TripEditSheet` (compact),
    `SettingsSheet` (compact, **no accent** — needs the amber fallback).
  - The accent currently reaches the keypad **only** as an inline ripple background, so CSS cannot see
    it until Phase 2 exposes it.
  - `.keypad-key:active` today is `scale(0.93)` plus `--shadow-key-press`; that is what changes.
  - A box-shadow halo is not clipped by the key's own `overflow: hidden`.
  - `:active` alone is too brief for a quick tap; the pressed state must be held for about 190ms.
  - `--color-red` (`#da5a44` / `#ff7e66`) and `--color-heat-ink` already exist. No new token needed.
  - Red cannot be confused with a category accent: the console only offers amber and teal.
  - `formatAmount` always returns two decimals and must not be edited.
  - There is no `AmountDisplay.test.tsx` or `Keypad.test.tsx` yet.
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, Visual Source of Truth);
  `TODAY_ONE_SCREEN_PLAN.md` (the one-screen console this sits in, and its no-scroll constraint);
  `TRIP_EDIT_SHEET_PLAN.md` (the compact keypad surface); `CASH_CARD_PLAN.md` (the meaning-colour
  reasoning the red ⌫ follows, and the Phase-5 git protocol this copies).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node v26.4.0 /
  npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 4. **No rules deploy and no hosting deploy** in
  this plan; nothing server-side changes.
- **Later follow-ups (not in this plan):**
  - The trip edit sheet's and Settings' own 38px readouts could take the same pounds/pence treatment
    for consistency. Deliberately excluded here.
  - If the on-device pass shows he is mis-**hitting** keys rather than mis-**reading** the number, the
    answer becomes fewer and bigger targets (quick fares out of their column into a row, wider digit
    keys), not more feedback.
  - The dropped ideas in `docs/fare-confidence-mockup.html` (spoken amount, preview balloon, last-fare
    strip, pounds-first entry, high-contrast day mode) if the simple version proves insufficient.
