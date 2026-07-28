# The Keypad in 3D — Keys That Pop Out at You

The driver's phone is **mounted**, so he types fares at roughly arm's length. Today a pressed key
grows 7% and floods with colour. It reads, but it is flat. He asked for the pressed number to
**jump out at him, like watching a 3D movie**.

This plan builds that, and only that:

1. **The keys become domes at rest**, instead of flat discs with a gradient on them.
2. **The pressed key launches off the tray towards him**, on real per-key perspective, with a cast
   shadow that grows and slides as it leaves.
3. **Everything else on the tray drops out of focus behind it** — the other keys and the quick fares
   blur, dim and fall back, so there is real distance between the popped key and the pad.

Nothing else changes. No new data, no new settings, no new dependency, no layout height, no sound,
and nothing the driver has to learn. Each phase is executed in a **separate chat session**. This
document is the single source of truth for progress and hand-off between sessions.

This is a follow-up to the shipped app (`IMPLEMENTATION_PLAN.md`) and its follow-ups. The most
relevant background is `FARE_READABILITY_PLAN.md`, which built the lit-key treatment this replaces
and whose rules about the flood, the halo and the red ⌫ still apply in full. Also useful:
`TODAY_ONE_SCREEN_PLAN.md` (the no-scroll console this sits in) and `TRIP_EDIT_SHEET_PLAN.md` (the
compact keypad surface, which turns out to be the awkward one here). Read those for background if
you are new to the project.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase:
   **Design intent & non-negotiables**, **Visual source of truth**, **How it works today (the
   starting point)**, **The two hard constraints**, and **What changes, by zone (no code here)**.
   Also read the parent `IMPLEMENTATION_PLAN.md` sections **Engineering Standards** and **Visual
   Source of Truth** — the same bar applies here.
4. Open the approved mockup, `docs/keypad-3d-chosen-mockup.html`, in a browser. The pop dial is
   already set to the signed-off **4.5**. Press some digits. Press **▶ Type £12.50** and watch what
   happens when several keys are in the air at once. Press ⌫ and check it floods red. Flip to
   **School run** and confirm the pop follows the accent. Flip to **Dark**. Flip to **Cradle view**.
   That is the exact target. Match it, relative to the codebase.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the `→ CURRENT`
   marker to the next phase), fill in **Hand-off Notes** for that phase with anything the next
   session needs (decisions, deviations, gotchas, final names), and save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **Presentation only.** No change to stored data, the domain types, the data layer,
  `firestore.rules`, or the amount logic. `applyKey` / `parseAmount` / `formatAmount` /
  `amountToInput` in `app/src/features/trips/amount.ts` are **not edited**.
- **No layout cost.** The console keeps its exact height. The tray keeps its 250px floor, the keypad
  keeps every pixel it has, and the Add button does not move. The pop happens in the transform layer,
  so it must not push a single element around. If any change costs height, it is wrong.
- **Pop is 4.5. That number is signed off.** Build it as a single token so it can be re-tuned later
  in one place, but ship 4.5.
- **Only `transform` and `opacity` may be animated.** This is a hard rule, not a preference. The
  first draft of the mockup transitioned `filter`, `box-shadow` and two multi-stop gradients on
  fifteen elements at once and it stuttered. Everything expensive is painted **once** and then moved
  or faded. See **Performance rules** below, which are as binding as the visual ones.
- **The flood and the halo must survive.** They are what `FARE_READABILITY_PLAN.md` bought: the
  pressed key floods with the category accent and throws a ring **past its own edge**, which is the
  one part of the feedback a fingertip cannot cover. The 3D work adds to that, it does not replace it.
- **The lit key must survive a quick tap.** The existing `LIT_MS = 190` hold in `Keypad.tsx` stays.
  `:active` alone lasts only as long as the finger is down. This is dwell, not motion, so it also
  survives reduced motion — correctly.
- **Removing is not the category axis.** ⌫ floods **red** (`--color-red`), never the category accent.
  Unchanged from today.
- **The accent may be absent.** `SettingsSheet` renders `Keypad` with **no `accent` prop**. Anything
  accent-driven must fall back to amber when unset, exactly as it does today.
- **Themed tokens only, no raw hex.** Everything must hold in **both themes** and across **every
  accent preset**.
- **Three keypad surfaces, not one.** `Keypad` is used by the Today console (full size), the trip
  edit sheet (`compact`) and the Settings quick-fare editor (`compact`, no accent). The two compact
  ones live inside a container that clips — see **The two hard constraints**.
- No new dependency. Keep the app fully working and all checks green at every phase boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on this machine). Note
  **vitest does not run in CI**, so a broken test will only ever be caught locally.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Tokens and the dome at rest | DONE |
| 2 | The pop: the two layers and the launch | DONE |
| 3 | Rack focus: the pad falls away behind it | DONE |
| 4 | Verify against the mockup | DONE |
| 5 | Commit and PR | DONE |

**All five phases complete. PR: https://github.com/Protonicwave/taxi-tracker/pull/24**

> ⚠️ **The on-device cradle pass — this plan's merge gate — was NOT met before #24 was merged, and it
> has since FAILED on the driver's iPhone X.** The pressed key renders with a hard-edged square and a
> solid dark disc around it (photo: `issue.png` in the repo root), and the pad is slow. Root cause is
> the halo layer being painted once at rest size and then magnified ~2.34× at pop 4.5 — desktop
> Chrome re-rasterises on scale, iOS Safari stretches the texture. **The fix is planned in
> `KEYPAD_3D_DEVICE_PASS_PLAN.md`. Start there, not here.** Nothing below is wrong as a record of
> what was built; it is just incomplete as a record of whether it worked.

**Last updated:** 2026-07-28 (Phase 5 done; #24 merged; device gate subsequently failed — see the
warning above).

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

**Phase 5 — Commit and PR (done).** **PR #24:
https://github.com/Protonicwave/taxi-tracker/pull/24** — "Make the pressed key pop out of the keypad",
base `main`, head `feat/keypad-3d`, commit `49d8fc4`.

- **The base had moved, exactly as the plan warned.** `feat/day-rollover` **PR #23 was merged**
  (2026-07-25), and the branch's three-dot diff against `origin/main` was empty, so per the plan's own
  rule the new branch was cut from **`origin/main`** (which had advanced `d39da85..d42b453`). The PR
  therefore shows a clean diff of only this change.
- **Eight files staged, nothing else.** `app/src/ui/Keypad.tsx`, `app/src/ui/Keypad.test.tsx`,
  `app/src/styles/index.css`, `app/src/features/trips/TodayScreen.tsx`,
  `app/src/features/trips/TodayScreen.test.tsx`, `docs/keypad-3d-chosen-mockup.html`,
  `docs/keypad-3d-mockup.html`, and this plan doc.
- **The explorer mockup was included, on the user's explicit call.** The plan said to ask rather than
  assume; the deciding evidence was that **every other mockup in `docs/` is already tracked**,
  explorers included, so leaving this one out would have broken the convention. The record of what
  variant C was chosen over now lives in the repo.
- **Nothing forbidden went in.** `daily_logs.csv`, `daily_log.csv`, every `migration/` file,
  `run.bat`, `run-prod.bat`, all nine loose images and `docs/sound-effects-mockup.html` all remain
  unstaged and untracked. `app/.env` and `migration/serviceAccountKey.json` confirmed still ignored
  via `git check-ignore`. The staged diff was also grepped for key/token/password patterns: the only
  hits were this document's own prose about not committing secrets.
- **All four checks were run locally from `app/` immediately before pushing, all green, zero
  warnings:** `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (**307 tests, 26 files**),
  `vite build`. This matters because **vitest does not run in CI**, so the green tick on the PR is not
  evidence the tests pass.
- **CI is green:** both checks on #24 passed — `build_and_preview` (54s) and `Deploy Preview` (11s).
  Restating the caveat above because it is the one that bites: CI proves the app builds and deploys,
  **not** that the 307 tests pass. Those were run locally.
- **The PR body carries the outstanding gate**, in plain English under a "Before merging" heading, so
  it cannot be lost between sessions: the three on-device cradle questions from Phase 4, including the
  honest note that a pressed top-row key covers part of the amount on screen and that this is how the
  agreed design behaves.

**Phase 4 — Verify against the mockup (done).** **No app file was changed in this phase.** The
working tree is byte-identical to the end of Phase 3, apart from this document.

- **This was the first session with a browser.** Phases 1–3 were all handed off unverified ("no
  browser or screenshot tool in this session"). Playwright 1.62 drives the real Chrome at
  `C:\Program Files\Google\Chrome\Application\chrome.exe`, so everything below was actually looked at
  and measured, not reasoned about. **Worth knowing for any future phase: a browser IS available here.**
- **How it was driven, and the one caveat.** The app needs a Firebase sign-in and no auth emulator is
  wired, so rather than use the driver's live credentials I mounted the **real `Keypad` and
  `QuickFares`** against the **real `index.css`** in a throwaway harness that reproduced
  `TodayScreen`'s console markup and `AuthedApp`'s frame classes exactly, plus the real
  `.edit-pad-exp > .edit-pad-exp-in` fold for the compact pads. **The harness was deleted**
  (`app/harness.html`, `app/src/harness.tsx`, `app/vite.harness.config.ts`, `dist-harness/`);
  `git status` is clean of it. **Consequence, stated plainly: the CSS/press verification is
  first-hand and thorough, but the in-app regression sweep was NOT done in a browser** — see
  "outstanding" below.

**What was verified, with numbers:**

- **Per-key perspective is correct — this was the biggest risk and it passed.** Holding each of the
  twelve keys to settle and comparing centres against rest: **drift_x = 0.00px on every key**,
  corners `1`, `3`, `7` and `⌫` included. No sideways swing. The rejected shared-tray perspective is
  definitively not what shipped.
- **Nothing clips the console pad.** The only clipping ancestor between a key and the root is the
  frame (`overflow-x:hidden; overflow-y:auto`). A launched corner key reaches x=277.5 against a frame
  edge at 390, and `scrollWidth == clientWidth` while lit, so **no horizontal clip and no scrollbar is
  introduced**. On a console-only page `scrollHeight == clientHeight == 844` — **the one-screen,
  no-scroll requirement holds** and the tray keeps its 250px floor.
- **Overshoot: the top row does cross the amount rule and reach the readout — and that is faithful.**
  Measured spring overshoot is **12.3px past the settled point**; a top-row key rises ~60px above the
  tray, crosses `.amount-rule`, and its box overlaps `.amount-pounds`. Forcing the same state in
  `docs/keypad-3d-chosen-mockup.html` shows **the mockup does exactly the same** — its popped key also
  covers the `£` and the leading digit. The mockup's own notes call this out ("At high pop the top row
  can reach the amount rule — worth a look before picking a number"). **Not a defect, but it is
  precisely the third on-device question below.**
- **Ellipse caps are expected.** The keys are ellipses, not circles, at full size. The mockup's notes
  say so explicitly ("**The caps are ellipses, not circles** — they always have been … faithful here
  on purpose"). Pre-existing tray geometry, untouched by this plan. Do not "fix" it.
- **Rack focus matches the spec exactly.** Computed while busy: non-lit keys
  `blur(2.475px) saturate(0.85)`, opacity `0.84`; chips `blur(2.025px) saturate(0.85)`. Those are
  `4.5 × 0.55` and `4.5 × 0.45` to the pixel. Scrim `opacity: 0.12`, `z-index: 0` — **behind** the lit
  key's `z-index: 5`, confirmed visually.
- **No strobe during fast entry, confirmed in a real browser.** A `MutationObserver` on
  `.console-tray` while typing `1,2,5,0` from inside the page: at **100ms** and at **140ms** intervals
  (both faster than the 190ms hold) `is-busy` records **exactly two transitions — one rise, one
  clear**. *Method note for anyone repeating this: Playwright's `locator.click()` carries ~300ms of
  actionability overhead, which spaces presses ~460ms apart and produces a false strobe. Drive the
  clicks from inside the page with `setTimeout`.*
- **Frame rate: no retreat taken, and the evidence says none is needed.** First measurement suggested
  the blur cost ~5 dropped frames per burst, but that was an **ordering artifact** — the full-3D
  variant always ran first and absorbed the cold-rasterisation cost. Re-running with the order
  reversed, `noblur` came out *slightly worse* (mean 1.7 dropped frames vs 1.3; 58.8 vs 59.3 fps).
  Over 40-press bursts at 140ms on the production build, both variants sit at **median 16.7ms / ~60fps**,
  with drops confined to the first burst after a cold load and affecting both equally. **The blur
  stays in, at the mockup's full `pop × .55px` / `pop × .45px`.** This is desktop Chrome, so the
  driver's phone remains the arbiter.
- **Both themes, and the accent sweep.** Light, dark, Ocean and Custom (hue 200) all hold: the flood,
  the halo and the knocked-out glyph stay legible, the chips follow the accent, and **⌫ floods red in
  every one of them**, never the category accent.
- **No-accent fallback works.** On the Settings pad (no `accent` prop) `--key-flood` computes to
  `#d99400` — amber. Nothing renders unstyled or transparent.
- **Reduced motion is right.** The key floods amber and keeps its halo, but does **not** launch; no
  blur (`filter: none`), no dim (`opacity: 1`), no recede, scrim at `opacity: 0`. Nothing left
  mid-flight.
- **The launched key paints over the quick fares**, halo included (clearly visible in the Ocean
  capture) — the stacking advantage Phase 3 claimed over the mockup is real and survived.
- **All four checks green from `app/`, before and after the harness was removed:** `tsc -b`,
  `eslint . --max-warnings 0`, `vitest run` (**307 tests, 26 files**), `vite build`.

**Decisions taken this phase:**

- **Compact-pad glow clipping: looked at, and accepted — user's call, on the record.** The key box
  itself clears the fold by **12px** (`overflowBelow: -12` on both pads), so the ball and its ring are
  **fully intact**; what the fold slices is the diffuse outer tail of the glow, leaving a faint
  straight edge that is only apparent at ~3× magnification. Presented to the user with the zoomed
  evidence and the alternative (a smaller **fixed** shadow set on `.keypad-key.is-compact::before`);
  **the user chose to accept it and ship as is.** Phase 2's flag is now closed. If it is ever
  revisited, the fix must stay a fixed shadow — no `calc()` on the pop token.

**Outstanding, and it is now the whole of what is left:**

1. **The on-device cradle pass — a MERGE GATE, not a nicety.** Put these three to the driver, phone in
   the cradle, as the plan specifies: (a) does it hold frame rate during fast entry; (b) is **4.5**
   still right on a real screen at real distance, or does it want backing off (one token,
   `--keypad-pop`, one place); (c) **does the popped top-row key get in the way of reading the amount**
   — measured above as a real overlap that the mockup shares, so this is a genuine design question and
   not a bug.
2. **The in-app regression sweep was not run in a browser** (no credentials). Covered indirectly by
   **307 passing tests**, including `TodayScreen`'s 29 (add/edit/delete, method persistence,
   quick-fare pick, trips sheet, the shift-day rollover). Still unlooked-at in a live app: the Add ✓
   flash and toasts, the hero count-up, the sync indicator, both tabs' instant switch, and Stats. All
   are untouched by this change, but say so honestly rather than claim a sweep that did not happen.

**Phase 3 — Rack focus: the pad falls away behind it (done).** Touched
`app/src/ui/Keypad.tsx`, `app/src/features/trips/TodayScreen.tsx`, `app/src/styles/index.css`,
`app/src/ui/Keypad.test.tsx` and `app/src/features/trips/TodayScreen.test.tsx`. No other file.

- **The new prop is `onBusyChange?: (busy: boolean) => void`**, on `Keypad`. Only `TodayScreen`
  passes it (as `setPadBusy` — a `useState` setter, so its identity is stable and the effect only
  re-runs when the flag actually flips). Neither compact consumer passes it, so nothing changed in
  `TripEditSheet` or `SettingsSheet`. The flag lands as **`is-busy` on the shared
  `.keypad-tray.console-tray` div**.
- **The flag is derived, not tracked, and that is what kills the strobe.** `const busy = lit !== null`
  plus one effect. `lit` already holds a single key and a fresh press clears the old timer before
  setting a new one, so through a four-digit fare typed at speed `busy` is continuously true and the
  effect never fires in between. Covered by a test that types `1`,`2`,`5`,`0` at 100ms intervals and
  asserts the callback's whole call list is exactly `[[true]]`.
- **Stacking: the mockup's `.digits` rule was NOT copied, per Phase 2's warning, and the scrim is a
  `::before` because of it.** The mockup lifts `.digits` and `.qf-col` to `z-index: 1` over a
  `.tray::after`; that traps the launched key inside the digit grid and lets the quick fares paint
  over it. The app instead:
  - `.console-tray` gets `position: relative` and **no `z-index`**, so it is still not a stacking
    context and the launched key's `z-index: 5` still resolves at the root.
  - the scrim is **`.console-tray::before`**, not `::after`. Every key carries Tailwind's `relative`,
    so keys and scrim share the same paint layer (positioned, `z-index` auto/0) where **tree order**
    breaks the tie — as the first child the scrim loses it and sits behind, which is exactly the job.
    An `::after` would have painted **over** the keys.
  - `.qf-col` takes the mockup's `position: relative; z-index: 1`, which it needs to clear the scrim
    (the chips are unpositioned). Safe: the launched key is not inside that column, and 5 > 1, so it
    still paints over the chips. The keypad grid root was left untouched.
  - Worth knowing for Phase 4: the blur makes each non-lit key a stacking context of its own, but at
    `z-index: auto` it stays in the same layer, so none of the above shifts while busy.
- **`:not(:active)` as well as `:not(.is-lit)`, on both rack-focus rules — an app-only problem the
  mockup never had.** `is-lit` only lands on release, so a finger going down on the next key while
  the last is still in the air is `:active` but not yet `is-lit`. Without the guard the busy rule
  (`0,4,0`) out-specifies the launch (`0,2,0`) and the key would **sink away under the thumb pressing
  it**. The mockup has no `:active` treatment at all, so it never had to answer this. The chip rule
  carries the same guard so a chip tapped mid-press still gets its own 0.94 press-scale.
- **Console only, by construction.** Both rules are anchored on `.console-tray`, which the two compact
  pads never sit inside, and neither compact consumer passes `onBusyChange`. So no rack focus reaches
  inside `.edit-pad-exp-in`'s clip and there is nothing new to slice there. Defensible on design
  grounds too: the cradle problem is the console; the sheets are opened deliberately and read close up.
- **`filter` is in no transition list on the keys or the chips** — verified in `dist/`. The only three
  rules in the built CSS that transition `filter` are `.add-button`, `.pay-chip-icon` and
  `.pay-seg-btn`, all pre-existing and none of them on this tray. The blur therefore rasterises once
  on press and once on release; the dim and the fall-back ease on `opacity` and `transform`.
- **One deliberate deviation from the mockup's values.** The mockup gives `.qf` a **260ms** transform
  transition; the app keeps the chip's existing `--duration-fast`. The mockup's chips have **no
  `:active` press-scale**, which is why 260ms was free there — the app's do, and stretching it to
  260ms would have left a ~100ms tap only part-way to `scale(.94)`, weakening a shipped interaction.
  What was added is `opacity var(--duration-base)` (the chips had no opacity transition, so the dim
  would have snapped) and `will-change: transform`, both per the mockup.
- **Reduced motion needed its own rule again, for the same reason as Phase 2.** The global guard only
  kills `animation` and `transition`, and the blur was never in a transition, so it would have clamped
  on and off in a single frame. Added to that same unlayered block: `filter/transform/opacity` reset
  on both rack-focus selectors, and the scrim held at `opacity: 0`. Verified in `dist/` that all three
  sit inside `@media(prefers-reduced-motion:reduce)`, after the layered rules.
- **Scrim details:** `background: var(--color-key-cast)` (the Phase 1 token), `opacity: 0 → .12`,
  `border-radius: inherit` rather than a second literal `18px`, `pointer-events: none`,
  `will-change: opacity`. It paints over the tray's own inset `--shadow-tray`, as it does in the
  mockup.
- **Tests: three added, none loosened or deleted.** `Keypad.test.tsx` gains the busy-rises-and-clears
  case and the fast-entry no-strobe case (both under the existing fake-timer `describe`);
  `TodayScreen.test.tsx` gains one asserting `is-busy` lands on `.console-tray` and clears — real
  timers and `fireEvent` there, since `userEvent` deadlocks against a fake clock in this project and
  the hold is only 190ms. **307 tests in 26 files, all passing** (304 before).
- **Checks, all green from `app/`, zero warnings:** `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`.
- **Not verified by me, and this is now the whole of what is left:** no browser or screenshot tool in
  this session, so none of Phases 1–3 has been looked at. Everything above is structural, plus reading
  the built CSS. Specifically outstanding for Phase 4, roughly in the order I would check it:
  1. **Frame rate during fast entry on the driver's phone.** Phase 3's own criterion, and the only one
     I could not test at all. **No perf retreat was taken** — the blur is in, at the mockup's full
     `pop × .55px` / `pop × .45px`. If it drops frames, the documented retreat is to drop the blur and
     keep the dim, and that decision has to be recorded rather than quietly shipped.
  2. That the scrim really is behind the keys and the chips in a browser, and that the launched key
     still paints over the quick fares (the corner-column overlap Phase 2 flagged).
  3. The compact-pad shadow clipping Phase 2 flagged and did not fix — untouched by this phase.
  4. Both themes, the accent sweep, and the overshoot clearance above the top row.

**Phase 2 — The pop: the two layers and the launch (done).** Touched
`app/src/ui/Keypad.tsx`, `app/src/styles/index.css` and `app/src/ui/Keypad.test.tsx`. No other file.

- **The ripple is gone, deleted not weakened.** Removed the `ripple` state and its nonce, the
  `isRippling` local, the span, `.keypad-ripple`, `.keypad-ripple.is-rippling`,
  `@keyframes keypad-ripple` and `.keypad-key.is-back .keypad-ripple`. `overflow-hidden` came off the
  key button with it, which is what lets the glow pseudo-element throw its halo past the key's edge.
  **Both ripple tests were deleted, not loosened** — "no longer paints the ripple inline, so the red ⌫
  ripple can win" and "still replays the ripple on a repeat press of the same key". Both asserted
  behaviour that no longer exists. Nothing else in the suite was touched or relaxed. The only
  surviving mentions of the word in `app/src/` are the new absence test and one code comment;
  `FARE_READABILITY_PLAN.md` still refers to it as history, correctly.
- **`--key-flood` killed the specificity trap, and the rule order changed on purpose.**
  `.keypad-key` declares `--key-flood: var(--key-accent)`; `.keypad-key.is-back` overrides it to
  `var(--color-red)` at `(0,2,0)`, so red wins on specificity regardless of source order. There is now
  **one** lit rule (`.keypad-key.is-lit, .keypad-key:active`) and **no** `.is-back.is-lit` rule at all.
  Consequence worth knowing: the resting `.is-back` block now sits **before** the lit block, which is
  the reverse of the old file. That is required — both are `(0,2,0)` and both set `color`, so the lit
  rule must come second for the glyph to knock out to `--color-heat-ink` when ⌫ is pressed.
  **`FARE_READABILITY_PLAN.md` Phase 3's "do not reorder that block" warning no longer applies**; the
  new ordering rule is the one above. Verified in `dist/`: the four `.is-back` rules all precede the
  launch rule.
- **Three new tokens.** `--ease-launch: cubic-bezier(0.34, 1.56, 0.5, 1)` and
  `--duration-launch: 260ms`, both in the motion block. The existing `--ease-spring` is
  `cubic-bezier(0.34, 1.4, 0.5, 1)` — a softer overshoot than the mockup's launch, and used by other
  components, so it was **not** repurposed or edited. Also `--color-key-gloss-lit:
  rgba(255,255,255,.6)`, the specular blob on a flooded key. Like `--keypad-pop` it sits **once** in
  `@theme static` with no dark variant, because it lands on a saturated accent fill rather than on the
  surface; the mockup uses the same literal in both themes. Keeps "no raw hex outside the token blocks"
  literally true. `white` and `black` inside `color-mix` are mixing primitives, per Phase 1's
  precedent.
- **Final names:** the compact hook is **`is-compact`** on the key (matching `is-back` / `is-lit`),
  and `.keypad-key.is-compact { --keypad-pop: 1 }` is the whole of it — the token is overridden on the
  element, so the key and both its pseudo-elements inherit the gentler number from one declaration.
  The glyph wrapper is **`.keypad-digit`**. Confirmed in `dist/`: `--keypad-pop:4.5` at root,
  `--keypad-pop:1` on the compact hook.
- **Layer structure, matching the mockup exactly.** `::before` is the glow (halo + cast shadow) at
  `z-index: 0`, fixed-size shadows with **no `calc()` on the pop token**, resting at
  `opacity:0; scale(.8)` and lit at `scale(1 + pop*.1) translateY(pop*2.5px)`. `::after` is the
  flooded sphere at `z-index: 1`, cross-fading on opacity only over 140ms (faster than the launch on
  purpose, so the colour arrives while the key is still travelling). `.keypad-digit` is `z-index: 2`.
  The launch itself is one transform with `perspective(560px)` first, plus `z-index: 5`.
- **The key's transition list is now `transform, opacity, color` only.** `background` and `box-shadow`
  are out of it, so the resting dome is never repainted from press to release. Verified in the built
  CSS. `will-change` is on the key (`transform`), the glow (`opacity, transform`) and the flood
  (`opacity`), and nothing else.
- **Reduced motion needed an explicit rule and did not have one.** The global guard only kills
  `animation` and `transition`, so the launch transform would have **snapped** the key 4.5 pops out of
  the pad in a single frame — the exact jolt the setting exists to prevent. Added a second rule inside
  that same unlayered `@media (prefers-reduced-motion: reduce)` block setting `transform: none` on the
  lit key, its glow layer and its digit. The flood and the halo still appear (both are opacity-driven),
  and the 190ms hold is untouched, being dwell rather than motion.
- **Stacking: the app already behaves better than the mockup here, and Phase 3 can easily break it.**
  At pop 4.5 a full-size key grows from about 70px to about 113px, so the right-hand column (3, 6, 9,
  ⌫) genuinely overlaps the quick-fare pills. In the app the popped key paints **above** them, because
  the Keypad's grid root and `.qf-col` are both unpositioned with no `z-index`, so the lit key's
  `z-index: 5` resolves in the root stacking context. **The mockup is the worse one:** it gives
  `.digits` and `.qf-col` both `position:relative; z-index:1`, which traps the popped key inside
  `.digits` and lets the quick fares paint over it. **Phase 3 must not copy the mockup's `.digits`
  rule.** The tray scrim needs to sit behind the keys and the chips without creating a stacking
  context around the keypad grid — putting `z-index` on the scrim and on `.qf-col` alone is enough;
  giving the grid root a `z-index` would regress this.
- **Known residual clipping on the two compact pads — flagged, not fixed.** The key body clears
  comfortably: at pop 1 a 58px key reaches about 64px and its top edge rises about 7px, inside the
  compact tray's 12px padding. But **the glow layer's shadows are fixed-size by design** (the perf
  rule forbids scaling them with the pop token), so they do **not** shrink on compact. The soft cast
  shadow extends roughly 28px below the key before the parent transform, so on the bottom row
  (`00`, `0`, `⌫`) its tail is cut by `.edit-pad-exp-in`'s fold; the hard 5px halo ring lands right at
  the fold edge. What is sliced is the diffuse tail of a shadow, not the key or its ring, and it may
  well be invisible. **Phase 4 must look at this specifically.** If it reads badly, the fix that
  respects the perf rule is a smaller **fixed** shadow set on `.keypad-key.is-compact::before` — still
  painted once, still no `calc()` on the pop token. Do not scale it with the token.
- **Tests:** two deleted, four added under a new "the 3D press" describe — the glyph wrapper exists and
  carries the label, `is-compact` is present when compact and absent at full size, the key no longer
  carries `overflow-hidden`, and no `.keypad-ripple` node remains. **304 tests in 26 files, all
  passing** (302 before: −2 ripple, +4 new).
- **Checks, all green from `app/`, zero warnings:** `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`.
- **Not verified by me:** no browser or screenshot tool in this session, so none of this has been
  looked at. The side-by-side against the mockup, the corner-key drift check, both themes, the accent
  sweep and the compact clipping above are all still outstanding. Phase 4 covers them; the compact
  clipping is the one I would look at first.

**Phase 1 — Tokens and the dome at rest (done).** Only `app/src/styles/index.css` was touched.
`Keypad.tsx` was not opened for editing, as scoped.

- **Final token names** (four colours in both theme blocks, alongside the existing `--color-key-*`
  family):
  - `--color-key-c` — the shaded rim, the third body stop. Light `#e5e0d3`, dark `#15110b`.
  - `--color-key-gloss` — the specular blob. Light `rgba(255,255,255,.92)`, dark
    `rgba(255,255,255,.14)`.
  - `--color-key-rim` — the terminator, the bottom-edge inset. Light `rgba(30,28,20,.18)`, dark
    `rgba(0,0,0,.6)`.
  - `--color-key-cast` — the shadow cast once the key leaves the tray. Light `rgba(30,28,20,.42)`,
    dark `rgba(0,0,0,.78)`. **Defined but not yet used**; Phase 2's glow layer is its first consumer.
  - Values are the mockup's `--key-c` / `--gloss` / `--rim` / `--cast` unchanged.
- **The pop token is `--keypad-pop`, and it is `4.5`.** Named to match the existing `--keypad-accent`
  rather than the `--color-*` family, because it is a unitless number and not a colour. It sits
  **once** in `@theme static` next to the key colours, **not** duplicated into the dark block: it has
  no theme variant, and duplicating it would create two places to re-tune. Deliberate deviation from
  the literal reading of "both theme blocks", which is about the colours. Also unused as of this
  phase. Phase 2 consumes it and overrides it to `1` on the compact key hook.
- **The dark crown landed at `#59554d`.** The crown is not a token: it is
  `color-mix(in srgb, var(--color-key-a) 80%, white)` inline, which is what lets one declaration dome
  in both themes. Light's `--color-key-a` is already `#ffffff`, so the crown stays white there; dark's
  `#302a20` lifts to `#59554d`. (The mockup's comment estimates "~#5F5A53" — the expression is
  identical and both files share the same `--key-a`, so the app matches the mockup exactly; the
  comment was just approximate.) `white` is used as a mixing primitive, not a design colour, and is
  noted as such in a CSS comment. No raw hex outside the two token blocks.
- **`.keypad-key.is-back` mixes red through all three body stops, crown included** (7% / 11% / 15%),
  so the tint reaches the lit top of the ball and not only its shaded underside. It keeps its red ink
  and its `inset 0 0 0 1px` red-at-22% hairline ring, with the terminator inset added above
  `--shadow-key`.
- **The press is byte-for-byte unchanged this phase.** The `.is-lit` / `:active` rules, the halo, the
  red ⌫ flood, the 190ms hold and the ripple were not touched. The transition list on `.keypad-key`
  still contains `background` and `box-shadow` — that is **Phase 2's** job (Zone 4), and changing it
  here would have altered press behaviour, which Phase 1 forbids.
- **Gotcha for Phase 2 and worth knowing: Lightning CSS emits a static fallback declaration before
  every `color-mix` one, and it bakes the light-theme value in.** The compiled CSS therefore has a
  `#fff` crown and `#fcf3f2 / #f2e2db / #e3ccbe` for ⌫ ahead of the real rules. The `color-mix`
  declaration follows and wins in every browser that supports it, so this only affects browsers with
  no `color-mix` at all — which already could not render this app (`--color-veil`,
  `--color-hero-line`, `--color-qf-on-pound`, `--color-tab-frost` and the old ⌫ ring all depend on it,
  in the dark block too). Pre-existing pattern, not a regression, but do not be alarmed by it when
  grepping `dist/`.
- **No layout touched.** Only `background` and `box-shadow` changed; no size, padding, border or
  radius. The `inset 0 1px 0` top light became `inset 0 1.5px 0` per the mockup — a shadow, so still
  no layout cost.
- **Checks, all green from `app/`, zero warnings:** `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run` (302 tests, 26 files), `vite build`. Verified in `dist/` that all four new colour
  tokens are emitted for both themes and that `--keypad-pop: 4.5` survives `@theme static` as a plain
  custom property (it is not in a Tailwind namespace, so it generates no utilities — as intended).
- **Not verified by me, and worth the user's eye before Phase 2:** the dome has only been confirmed
  structurally, not looked at. There is no browser or screenshot tool in this session. The
  side-by-side against `docs/keypad-3d-chosen-mockup.html` in both themes, and the sweep of the accent
  presets and the three keypad surfaces, is still outstanding for Phase 1's visual criteria; Phase 4
  covers it in full regardless.

---

## Design intent & non-negotiables

**The problem being fixed.** Nothing is broken. The lit key works. This is the driver asking for
something better: he wants the key he just pressed to come off the screen at him, the way a card
machine button feels under a thumb, so that from the cradle there is no doubt at all which key
registered.

**Why size alone does not do it.** Making the key bigger reads as a zoom, not as depth. Four cues
have to stack, and the mockup has all four. Skip any one and it falls flat:

1. **A dome at rest.** A gloss blob where the light is, a body gradient running lit crown to shaded
   rim, an inner shadow at the **bottom** edge (the terminator, where the sphere curls away from
   you), and an outer drop shadow grounding the ball on the tray.
2. **Real perspective, per key.** The key travels on `translateZ`, so it gets **nearer** rather than
   merely bigger.
3. **A cast shadow** that grows, softens and slides down as the key leaves the tray. This is the cue
   that says "not touching any more", and it is the one usually left out.
4. **Rack focus.** The rest of the tray blurs, dims and falls back. This buys more apparent depth
   than any amount of extra scale, and it costs nothing in aim because **nothing moves position**.

Plus an overshoot spring so the key launches rather than eases, and the **digit carries its own extra
scale on top of the cap's** — he said the *number* should jump out, so the glyph outruns the button
it sits on.

**The perspective must be per key, not on the tray.** This was got wrong first and then fixed, and it
is the single most likely thing for an implementer to get wrong again. A `perspective` declared on
the tray gives all twelve keys **one shared vanishing point at the tray's centre**, so the corner
keys swing out sideways as they rise and only the middle one comes straight at you. The user
specifically rejected that. Each key instead carries its own `perspective(560px)` **first in its own
transform list**, so its vanishing point is its own centre and it pops dead centre on itself wherever
it sits on the pad.

**Non-negotiable (must survive unchanged):** the single **Add trip** ritual and its green ✓ flash;
the amount helpers; the pennies-from-the-right entry model; the 190ms lit hold; the accent flood and
the halo; the red ⌫; the quick-fare chips and their lit state; the category segmented control and
both accents; the cash/card toggle; the hero count-up; the sync indicator; the toasts; the trip edit
sheet's amount, chips and exit-then-commit close; the Settings sheet; both tabs' instant switching;
the service worker, manifest and icons.

**Deliberately out of scope (note it, do not build it):** the other four variants in
`docs/keypad-3d-mockup.html` (launch without rack focus, the anaglyph fringe, the shockwave that
shoves neighbours aside). All were shown to the user and **C was chosen**. In particular the
shockwave was ruled out on purpose: it moves the targets, and he types four digits without looking.
Do not reintroduce them.

---

## Performance rules (as binding as the visual ones)

The mockup was optimised after the first draft stuttered. Copy the optimised structure, not the
naive one. The rules:

- **Animate `transform` and `opacity` only.** They are the pair the compositor moves without
  repainting. Nothing else goes in a `transition` list on the keys.
- **The flood is a pre-painted layer that cross-fades on opacity.** Do not transition `background`
  between two multi-stop radial gradients. The resting dome underneath is then never repainted at
  all.
- **The halo and cast shadow are a second pre-painted layer that scales and fades.** Its shadows must
  carry **no `calc()` on the pop token**, deliberately: the pop is applied as a transform, so
  changing the token later does not repaint twelve shadow layers.
- **The blur steps, it does not ramp.** Animating `filter: blur()` re-rasterises the element on every
  frame. Keep `filter` out of the transition list so it rasterises once on press and once on release.
  The dim and the fall-back still ease, on `opacity` and `transform`, and the eye reads the ramp from
  those.
- **The tray scrim fades a fixed-colour overlay.** Do not animate the `background` of the tray, which
  is the largest box in the console.
- **`will-change` on the animated layers only**, so they are promoted once and not thrashed.
- If it still drops frames on the driver's phone, the documented retreat is **drop the blur, keep the
  dim**. That keeps most of the depth for none of the raster cost. The mockup has a **Dim only**
  toggle so this can be tested before deciding.

---

## The two hard constraints

These are real findings from reading the codebase, not hypotheticals. Both must be solved.

**Constraint 1 — the key's own `overflow: hidden` will clip the glow layer, and it is there for the
ripple.**

`Keypad.tsx` puts `overflow-hidden` on every key button, because the tap ripple is a child span that
has to be clipped to the circle. A box-shadow on the key itself is *not* clipped by that (which is
why today's halo works), but the glow layer is a **pseudo-element**, and a pseudo-element is a
descendant, so its shadow **would** be clipped.

**The resolution: remove the ripple.** Once the key floods solid and throws a glow, the ripple is an
8px dot at 35% opacity of the accent, drawn on top of a background that is now that same accent. It
is invisible. The mockup dropped it and the design was signed off without it. Removing it lets
`overflow-hidden` come off the key, which is what the glow layer needs.

This means deleting the ripple span, the `ripple` state and its nonce, the `.keypad-ripple` rules,
the `@keyframes keypad-ripple`, and `.keypad-key.is-back .keypad-ripple`. **Two existing tests in
`app/src/ui/Keypad.test.tsx` assert ripple behaviour** ("no longer paints the ripple inline" and
"still replays the ripple on a repeat press"). Those cover behaviour that no longer exists, so they
go with it. Deleting a test for deleted behaviour is fine; **loosening a test to accommodate a change
is not**. Say which you did in the hand-off notes.

**Constraint 2 — the two compact keypads live inside a container that clips.**

Both `TripEditSheet` and `SettingsSheet` mount their compact `Keypad` inside
`.edit-pad-exp > .edit-pad-exp-in`, which has `overflow: hidden` (see `index.css`, the "edit sheet:
keypad reveal" block). That clip is load-bearing: it is what makes the `0fr → 1fr` grid-rows reveal
animate smoothly. It cannot simply be removed.

At pop 4.5 a compact 58px key grows to roughly 93px and lifts 18px. That comfortably exceeds the
compact tray's 12px padding, so on those two surfaces the popped key would be **sliced off** at the
fold edge.

**The resolution: make the pop a token and turn it down on the compact surfaces.** One set of rules,
one number that differs. The console pad gets the signed-off **4.5**; the compact pads get **1**,
which lands at roughly today's 1.07 growth with a slight dome to it and stays inside the fold. This
is deliberate and defensible on design grounds too: the cradle problem is the console. The edit
sheets are opened on purpose and read close up.

This needs a class hook for compact on the key itself. `Keypad` already takes a `compact` prop, but
the container's existing `keypad-tray` class is **not** usable as the hook, because `TodayScreen`
puts `keypad-tray` and `console-tray` on the *same* div. Add an explicit class to the key.

---

## Visual source of truth

`docs/keypad-3d-chosen-mockup.html` — the whole Today console, live and interactive, built on the
app's real tokens. The pop dial ships set to **4.5**. Alongside it: a theme toggle, a cradle view, a
**Dim only** toggle (the documented perf retreat) and an **fps** readout.

`docs/keypad-3d-mockup.html` is the earlier five-variant explorer, kept as the record of what C was
chosen over. **Context, not scope.** Note its variants still use the rejected shared-tray perspective;
only the chosen mockup has the per-key fix.

The exact values to lift (mockup CSS names in brackets):

- **Dome at rest (`.k`)** — two stacked backgrounds: a gloss blob
  `radial-gradient(42% 34% at 50% 14%, <gloss>, transparent 72%)` over a body
  `radial-gradient(118% 118% at 50% 4%, <crown> 10%, <mid> 60%, <rim> 100%)`, where the crown is the
  existing key top colour **mixed 80% toward white**. That single expression domes correctly in both
  themes: light's key top is already white, dark's lifts to about `#5F5A53`. Box-shadow:
  `inset 0 1.5px 0 <key-top>`, `inset 0 -5px 8px -4px <rim>` (the terminator), then the existing
  `--shadow-key`.
- **⌫ at rest (`.k.bk`)** — the same dome with red mixed into the three body stops at 7% / 11% / 15%,
  plus the existing `inset 0 0 0 1px` red ring at 22%.
- **The glow layer (`.k::before`)** — `inset: 0`, `border-radius: 50%`, no background, and a
  three-part box-shadow at **fixed** size: `0 0 0 5px` flood at 26%, `0 10px 18px -6px` flood at 55%,
  `0 14px 21px -7px` the cast colour. Rest `opacity: 0; transform: scale(.8)`. Lit
  `opacity: 1; transform: scale(1 + pop × .10) translateY(pop × 2.5px)`.
- **The flood layer (`.k::after`)** — `inset: 0`, `border-radius: 50%`, the flooded sphere gradient
  (same geometry as the rest dome, stops `flood 72% toward white` / `flood` / `flood 74% toward
  black`, with a brighter `rgba(255,255,255,.6)` gloss). Rest `opacity: 0`, lit `opacity: 1`, 140ms.
- **The launch (`.k.lit`)** —
  `transform: perspective(560px) translateZ(pop × 30px) translateY(pop × -4px) scale(1 + pop × .05)`,
  `color: <heat-ink>`, `z-index: 5`. `perspective()` **first**. Spring easing
  `cubic-bezier(.34,1.56,.5,1)` over 260ms.
- **The digit (`.d`)** — `scale(1 + pop × .07)` on the glyph span, same spring, above both layers.
- **Rack focus (`.digits.busy .k:not(.lit)`)** — `filter: blur(pop × .55px) saturate(.85)` (**not**
  transitioned), `opacity: .84`,
  `transform: perspective(560px) translateZ(pop × -6px) scale(1 - pop × .012)`.
- **Quick fares while busy (`.qf-col.busy .qf`)** — `filter: blur(pop × .45px) saturate(.85)` (not
  transitioned), `opacity: .86`, `transform: scale(1 - pop × .01)`.
- **The tray scrim (`.tray::after`)** — fixed cast colour, `opacity: 0 → .12`, behind the keys.
- The mockup holds the lit class for **190ms**, matching the app's `LIT_MS`.

---

## How it works today (the starting point)

Read the real files before touching them; this is the current behaviour to build on.

- **`app/src/ui/Keypad.tsx`** — the 3×4 pad. A `KEYS` array of `1`–`9`, `00`, `0`, `back`. Two pieces
  of state: `ripple` (`{ key, nonce }`, never cleared, the nonce remounts the span so a repeat press
  replays) and `lit` (`KeypadKey | null`, cleared by a `setTimeout` after `LIT_MS = 190`, with a
  `useEffect` cleanup on unmount). `press()` calls `onKey`, sets both, and calls
  `navigator.vibrate(7)` unless reduced motion is set. The accent arrives as `--keypad-accent` set on
  the container. Each key button carries
  `keypad-key mono relative grid place-items-center overflow-hidden rounded-full font-semibold`, plus
  `is-back` on ⌫ and `is-lit` on the held key. `compact` switches to fixed 58px keys on their own
  `keypad-tray`; full size flexes to the available height in a `grid-cols-3 grid-rows-4`.
- **Keypad consumers (all three matter):** `TodayScreen.tsx` (full size, accent passed, inside
  `<div className="keypad-tray console-tray">` next to `QuickFares`), `TripEditSheet.tsx` (compact,
  accent passed, inside the clipping fold), `SettingsSheet.tsx` (compact, **no accent**, also inside
  the clipping fold).
- **`app/src/features/trips/QuickFares.tsx`** — a **sibling** of `Keypad` under the shared
  `.console-tray`, not a child of it. This matters for Phase 3: `Keypad` cannot reach the chips, so
  the busy state has to be lifted.
- **`app/src/styles/index.css`**, in `@layer components`:
  - `.keypad-key` — the flat cap gradient (`--color-key-a` → `--color-key-b`), the inset rim light,
    `--shadow-key`, a local `--key-accent: var(--keypad-accent, var(--color-amber))`, and a
    transition on transform, box-shadow, background and color.
  - `.keypad-key.is-lit, .keypad-key:active` — today's lit treatment: `scale(1.07)`, accent flood,
    knocked-out glyph, a 6px ring at 28% plus a soft drop at 55%.
  - `.keypad-key.is-back` and `.keypad-key.is-back.is-lit, .keypad-key.is-back:active` — the red
    resting cap and the red flood. The back-lit rule is `(0,3,0)` so it beats the accent flood at
    `(0,2,0)` regardless of source order. **`FARE_READABILITY_PLAN.md` Phase 3 warns not to reorder
    that block.** This plan replaces it with a `--key-flood` custom property instead, which removes
    the ordering trap entirely.
  - `.keypad-ripple`, `.keypad-ripple.is-rippling`, `@keyframes keypad-ripple` — being deleted.
  - `.keypad-tray`, `.console-tray` (flex, gap 10px, `min-height: 250px`, padding 11px), `.qf-col`
    (26% flex basis behind a 1px left border).
  - `.edit-pad-exp` / `.edit-pad-exp-in` — the clipping fold from **Constraint 2**.
  - Tokens present today: `--color-key-a`, `--color-key-b`, `--color-key-top`, `--shadow-key`,
    `--shadow-key-press` (**already unused**, left alone), `--shadow-tray`, `--color-red`,
    `--color-heat-ink`, `--duration-fast`, `--ease-standard`.
  - The global `@media (prefers-reduced-motion: reduce)` guard sits **unlayered at the end of the
    file** and kills all animation and transition with `!important`.
- **Tests today:** `app/src/ui/Keypad.test.tsx`, 10 cases. Two of them are about the ripple (see
  **Constraint 1**). The lit-state tests use `fireEvent` + `act`, **not** `userEvent` — `userEvent`
  under `vi.useFakeTimers()` deadlocks in this project.

---

## What changes, by zone (no code here)

**Zone 1 — tokens (`index.css`, both theme blocks).** Four new colour tokens for the dome and the
cast shadow, and one number token for the pop. Named consistently with the existing `--color-key-*`
family. No raw hex anywhere else.

**Zone 2 — the resting dome (`index.css`).** Replace the flat cap on `.keypad-key` and
`.keypad-key.is-back` with the two-layer dome per **Visual source of truth**. Nothing moves, nothing
animates, no height changes.

**Zone 3 — the key component (`Keypad.tsx`).** Three changes, no behaviour change to `onKey` or the
hold:
- **Remove the ripple** entirely (span, state, nonce) and drop `overflow-hidden` from the key, per
  **Constraint 1**.
- **Wrap the label in a span** so the glyph can carry its own scale.
- **Add a compact class hook** on the key so the pop token can be turned down there, per
  **Constraint 2**.

**Zone 4 — the pop (`index.css`).** Introduce `--key-flood` (the accent for digits, red for ⌫) so one
lit rule serves both and the specificity trap goes away. Add the glow layer and the flood layer as
pseudo-elements. Replace the lit rule with the transform-only launch, per-key `perspective()` first.
Keep the transition list to transform, opacity and colour only.

**Zone 5 — rack focus (`Keypad.tsx`, `TodayScreen.tsx`, `index.css`).** A busy flag while any key is
lit, which has to reach both the keypad grid and the quick-fare column. Because `QuickFares` is a
**sibling** of `Keypad`, `Keypad` must report its lit state upward and `TodayScreen` must put the
flag on the shared tray. Then: the other keys blur, dim and fall back; the chips do the same more
gently; the tray darkens behind a scrim. The blur is a step, everything else eases.

**Zone 6 — tests.** CSS cannot be asserted in jsdom, so test the DOM contract: the compact hook is
present when compact and absent otherwise; the label span exists; the busy flag appears while a key
is lit and clears with it; the ripple is gone; `onKey` still fires exactly once per press with the
right key; the 190ms hold still behaves. Existing suites stay green with **no assertion loosened**.

**Unchanged (verify, do not edit for its own sake):** `amount.ts`, `AmountDisplay`, the quick-fare
pick behaviour, the category control, the cash/card toggle, the Add button and its flash,
`AmountRule`, the hero, the trips sheet, the data layer, `firestore.rules`, the service worker and
the manifest.

---

## Phase 1 — Tokens and the dome at rest

**Goal:** the keys stop being flat discs and become domes sitting in the tray, in both themes. No
motion change at all: pressing a key still does exactly what it does today. No git.

**Scope (in):** Zone 1 and Zone 2.

**Scope (out):** the pop, the pseudo-element layers, the ripple removal, rack focus, `Keypad.tsx`
(untouched this phase), git.

**Acceptance criteria:**

- New tokens exist in **both** theme blocks with consistent names, and are the only place the new
  colours are defined. No raw hex outside the token blocks.
- `.keypad-key` renders the dome per **Visual source of truth**: gloss blob, three-stop body
  gradient, the bottom-edge terminator inset, and the existing `--shadow-key` still grounding it.
- The crown expression works in **both** themes from one declaration, rather than a light value and a
  separate dark override.
- `.keypad-key.is-back` gets the same dome with red mixed in, and keeps its 22% red hairline ring and
  its red ink.
- Pressing a key behaves **exactly** as it does today. The lit rule, the halo, the 190ms hold, the
  ripple and the red ⌫ flood are all untouched in this phase.
- No height change anywhere. The console still fits on one screen with no scroll and the tray keeps
  its 250px floor.
- Holds in light and dark and across every accent preset. All three keypad surfaces still look right,
  including the Settings editor with no accent.
- All checks green from `app/`, zero warnings.

**Definition of done:** the pad reads as twelve balls in a recess. Update Status and Hand-off Notes
(final token names, anything that had to deviate, how the dark crown landed), then stop.

---

## Phase 2 — The pop: the two layers and the launch

**Goal:** a pressed key launches off the tray straight at the viewer, floods, throws its halo and
casts a shadow beneath itself, and the digit outruns the cap. Pop 4.5 on the console, 1 on the two
compact pads. No git.

**Scope (in):** Zone 3 and Zone 4, plus the tests from Zone 6 that cover them.

**Scope (out):** rack focus and the tray scrim (Phase 3); git.

**Acceptance criteria:**

- **The ripple is gone** — span, state, nonce, CSS rules and keyframes — and `overflow-hidden` is off
  the key. The two ripple tests are **deleted, not weakened**, and the hand-off notes say so
  explicitly.
- `--key-flood` resolves to the category accent on digits and to `--color-red` on ⌫, so **one** lit
  rule serves both and the old `.is-back.is-lit` specificity trap no longer exists.
- The glow layer carries the halo and the cast shadow at a **fixed** size and only scales and fades.
  Its shadows contain no `calc()` on the pop token.
- The flood layer cross-fades on opacity over the resting dome. `background` is **not** in any
  transition list on the keys.
- The launch is a **single transform** with `perspective(560px)` **first**, so every key pops dead
  centre on itself. Verify the corner keys specifically: **no sideways drift**. A shared `perspective`
  on the tray is wrong and was explicitly rejected.
- The digit carries its own extra scale on top of the cap's.
- The pop token is **4.5** on the full-size console pad and **1** on both compact pads, driven by a
  class hook on the key. Confirm by opening the trip edit sheet and the Settings quick-fare editor
  that **no part of a pressed key is sliced off** by `.edit-pad-exp-in`'s clip.
- With **no accent passed** (Settings) everything falls back to amber and nothing renders unstyled or
  transparent.
- The 190ms hold still works, a held finger stays lit, and `onKey` still fires exactly once per press
  with the correct key.
- Reduced motion: the transforms are suppressed, and the **flood and the halo still appear**, because
  under that setting they carry the entire message on their own.
- No height change. All checks green from `app/`, zero warnings.

**Definition of done:** the pressed key comes off the screen at him. Update Status and Hand-off Notes
(final class and property names, what happened to the ripple tests, the compact pop value and how it
is scoped, any clipping found), then stop.

---

## Phase 3 — Rack focus: the pad falls away behind it

**Goal:** while a key is up, the other eleven keys and the quick fares blur, dim and fall back, and
the tray darkens behind them. Nothing changes position. No git.

**Scope (in):** Zone 5, plus its tests from Zone 6.

**Scope (out):** git.

**Acceptance criteria:**

- A busy flag is set while **any** key is lit and cleared when nothing is lit any more. During fast
  entry the next press lands before the previous one has settled, so the flag must **not** strobe off
  and on between keys.
- The flag reaches **both** the keypad grid and the quick-fare column. Since `QuickFares` is a sibling
  of `Keypad`, `Keypad` reports its lit state upward and `TodayScreen` puts the flag on the shared
  tray. Say in the notes what the new prop is called.
- The other keys blur, dim and fall back per **Visual source of truth**; the chips do the same more
  gently; the tray darkens behind a fixed-colour scrim that fades on opacity only.
- **The blur is a step, not a transition.** `filter` is absent from every transition list on the keys
  and the chips. The dim and the fall-back still ease.
- **Nothing moves position.** No key and no chip changes where it sits. This is the whole reason C was
  chosen over the shockwave variant.
- The scrim sits **behind** the keys and the chips, never over them, including over the popped key.
- Rack focus applies to the **console pad only**, or is proven harmless on the two compact surfaces.
  State which, and why, in the notes.
- Frame rate holds on a real device. If it does not, apply the documented retreat (drop the blur, keep
  the dim) and **record that decision in the notes** rather than quietly shipping something slower.
- Reduced motion: no blur, no scrim, no recede. The flood and halo still carry the press.
- All checks green from `app/`, zero warnings.

**Definition of done:** there is real distance between the popped key and the pad behind it. Update
Status and Hand-off Notes (the prop name, where the flag lives, whether compact got rack focus, any
perf retreat taken), then stop.

---

## Phase 4 — Verify against the mockup

**Goal:** prove the whole thing is complete, faithful to `docs/keypad-3d-chosen-mockup.html` at pop
4.5, non-regressing, and fast enough on the driver's actual phone. No git.

**Scope (in):**

- Full run-through with `npm run dev`, plus a `npm run build` and `npm run preview` pass, with the
  mockup open side by side. Type `1250`. Press every key including the corners and confirm each pops
  dead centre with no sideways drift. Press ⌫ and confirm it floods red, not the accent. Switch to
  School Run and confirm the pop follows the accent while ⌫ stays red.
- **Fast entry specifically.** Type a four-digit fare at speed, matching the mockup's **▶ Type
  £12.50**. Two or three keys will be in the air at once, because the 190ms hold and the 260ms spring
  overlap. Confirm it reads as deliberate and not as a fault, and that the rack focus does not strobe.
- **Overshoot clearance.** The spring carries the key *past* its target. At pop 4.5 a top-row key
  rises a long way above its cell. Confirm it does not collide with the amount rule or the readout,
  and that nothing clips it (check the computed overflow on the scrolling frame wrapper, not just the
  console).
- Both themes, and a sweep of the accent presets (at minimum amber, one cool preset such as Ocean,
  and the custom hue slider), confirming the flood, the glow and the knocked-out glyph stay legible.
- All three keypad surfaces: the Today console, the trip edit sheet, and the Settings quick-fare
  editor. On the two compact ones, confirm again that nothing is sliced by the fold.
- Reduced-motion pass: everything snaps, the flood and halo still appear, nothing is left mid-flight.
- Regression sweep: the Add ✓ flash and toasts, the quick-fare chips' lit state, the category control,
  the cash/card toggle, `AmountRule`, the hero count-up, the sync indicator, the trip editor's
  amount/chips/close, Settings, both tabs' instant switch, and Stats (untouched).
- Confirm **no height change**: the console still fits on one screen with no scroll and the tray's
  250px floor is intact.
- All automated checks green from `app/`.
- **Ask the user for an on-device pass on the driver's phone, in the cradle.** This is the only test
  that settles it. Three things to put to the user: does it hold frame rate during fast entry; is 4.5
  still right on a real screen at real distance, or does it want backing off; and does the pop ever
  get in the way of seeing the amount he has typed.

**Scope (out):** git and the PR (Phase 5). There is **no** rules deploy and **no** hosting deploy in
this plan; nothing server-side changes.

**Acceptance criteria:** every path matches the mockup relative to the codebase; both themes and the
accent presets hold; all three keypad surfaces are correct; no regression anywhere; no height change;
reduced motion snaps; frame rate holds; all checks green.

**Definition of done:** verified and faithful. Update Status and Hand-off Notes (what was checked,
what the user reported from the on-device pass, anything left outstanding), then stop.

---

## Phase 5 — Commit and PR

**Goal:** the change is committed with a clear message and opened as a pull request. This is the
**only** phase that touches git. All prose written in this phase — commit message and PR description
— is **UK English, contains no em-dashes, and is succinct plain English** a non-developer can read.

**First, check the branch and PR situation (it may have moved — do not assume):**

- The repo is `https://github.com/Protonicwave/taxi-tracker`; `gh` is authenticated as
  **Protonicwave**. At the time this plan was written the working branch was `feat/day-rollover` with
  **PR #23** open.
- Determine the correct base with `git`/`gh` so the PR shows a **clean diff of only this change**.
  Check whether the current branch's three-dot diff against `origin/main` is empty (that is, whether
  the day-rollover work has been merged). If it has, branch off `main`; if not, branch off the point
  that gives a clean diff, as `FARE_READABILITY_PLAN.md` Phase 4 did. Suggested branch:
  `feat/keypad-3d`.

**Scope (in):**

- Confirm no secrets or unrelated working-tree files are staged. These must **not** be committed:
  `daily_logs.csv`, `daily_log.csv`, `migration/package.json`, `migration/import-new.mjs`,
  `migration/mint-token.mjs`, `migration/set-password.mjs`, `migration/package-lock.json`, `run.bat`,
  `run-prod.bat`, and the loose images (`calendar.PNG`, `circle.PNG`, `click.PNG`, `error.PNG`,
  `icon.jpeg`, `same.PNG`, `table.PNG`, `timing.PNG`, `work.PNG`). Verify `app/.env` and
  `migration/serviceAccountKey.json` stay ignored (`git check-ignore`).
- The staged diff must contain **only** this change: `app/src/ui/Keypad.tsx`,
  `app/src/styles/index.css`, `app/src/features/trips/TodayScreen.tsx`, the test files actually
  touched, `docs/keypad-3d-chosen-mockup.html`, and this plan doc. **Stage what was really touched,
  not what this list guesses.**
  - `docs/keypad-3d-mockup.html` is the five-variant explorer C was chosen from. Include it if the
    user wants the reasoning kept in the repo; **ask rather than assume**.
  - `docs/sound-effects-mockup.html` is a separate untracked exploration. Leave it out.
- Commit with a clear message in UK English, no em-dashes. Suggested:
  `feat: make the pressed key pop out of the keypad`. Add the repo's standard co-author trailer
  (`Co-Authored-By: Claude Opus 5 (1M context) <noreply@anthropic.com>`).
- Push and open the PR targeting `main`. Confirm CI runs and passes. Note **vitest does not run in
  CI**, so green CI is not evidence the tests pass; run them locally before pushing.

**PR description (use as is — plain UK English, zero em-dashes, succinct, understandable by a
non-developer):**

> **Title:** Make the pressed key pop out of the keypad
>
> The phone sits in a cradle, so fares get typed at about arm's length. The keys already light up
> when pressed, but they are flat, and at that distance a flat key that changes colour is easy to
> miss.
>
> The keys now look like rounded buttons sitting in a tray, the way they do on a card machine. When
> one is pressed it lifts up out of the pad towards you, casts a shadow underneath itself, and the
> number on it grows. At the same time the rest of the pad goes slightly soft and dark behind it, so
> the key you just pressed is the only sharp thing on screen. Nothing on the pad moves position, so
> the keys are still exactly where your thumb expects them.
>
> The delete key still turns red rather than taking the fare colour, so it stays easy to find. Fares
> are entered, saved and edited exactly as before, the screen is the same size and shape, and it all
> still works with no signal.

**Acceptance criteria:**

- The commit is on the correct branch with a clear message; the PR shows **only** this change.
- Commit message and PR description follow the rules above (UK English, zero em-dashes, succinct,
  plain).
- No secret files and no unrelated working-tree files appear in the diff.
- All four checks were run locally and were green before pushing; CI checks pass.

**Definition of done:** committed, on the PR, CI green. Update Status (all phases done) and Hand-off
Notes with the PR URL, then stop.

---

## Reference

- **Mockup / visual source of truth:** `docs/keypad-3d-chosen-mockup.html`, the full Today console,
  live, with the pop dial set to the signed-off 4.5, a theme toggle, a cradle view, a **Dim only**
  perf retreat toggle and an fps readout.
- **Explorer (context, not scope):** `docs/keypad-3d-mockup.html`, the five variants C was chosen
  over. Its variants still use the rejected shared-tray perspective.
- **Files at the centre of this change:** `app/src/ui/Keypad.tsx`, `app/src/styles/index.css`,
  `app/src/features/trips/TodayScreen.tsx`, plus `app/src/ui/Keypad.test.tsx`.
- **Key facts:**
  - Pop is **4.5** on the console and **1** on the two compact pads.
  - `perspective()` goes **on each key, first in its own transform**. A `perspective` on the tray
    gives one shared vanishing point and makes the corner keys drift sideways. That was rejected.
  - The key's `overflow: hidden` exists for the ripple and would clip the glow pseudo-element. The
    ripple is removed, which is what frees it.
  - Both compact keypads sit inside `.edit-pad-exp-in`, which has `overflow: hidden` and cannot lose
    it without breaking the reveal animation. That is why the pop is turned down there.
  - `QuickFares` is a **sibling** of `Keypad`, not a child, so the busy state has to be lifted to
    `TodayScreen`.
  - Only `transform` and `opacity` may be animated. `filter` steps. Nothing else transitions.
  - `Keypad` has **three** consumers: `TodayScreen` (full), `TripEditSheet` (compact),
    `SettingsSheet` (compact, **no accent** — needs the amber fallback).
  - `LIT_MS = 190` stays. It is dwell, not motion, so it correctly survives reduced motion.
  - `--shadow-key-press` was already unused before this plan. Leave it alone.
  - **vitest does not run in CI.** Green CI does not mean the tests pass.
- **Parent plans:** `IMPLEMENTATION_PLAN.md` (Engineering Standards, Visual Source of Truth);
  `FARE_READABILITY_PLAN.md` (the lit key, the halo and the red ⌫ this builds on, and the Phase 4 git
  protocol this copies); `TODAY_ONE_SCREEN_PLAN.md` (the no-scroll console); `TRIP_EDIT_SHEET_PLAN.md`
  (the compact keypad surface and its reveal fold).
- **App root:** all commands run from inside `app/` (`npm run dev|build|lint|test`). Node v26.4.0 /
  npm 11.17.0 at `C:\Program Files\nodejs`; on the Bash tool prefix with
  `export PATH="$PATH:/c/Program Files/nodejs"`.
- **Repo / auth:** `https://github.com/Protonicwave/taxi-tracker`; `gh` authenticated as
  **Protonicwave**. Git and the PR happen only in Phase 5. **No rules deploy and no hosting deploy**
  in this plan; nothing server-side changes.
- **Later follow-ups (not in this plan):**
  - If 4.5 proves too much in the car, the retreat is one number in one token, not a redesign.
  - The compact pads sit at pop 1 only because their container clips. If the edit sheet's reveal is
    ever reworked to animate height without `overflow: hidden`, they could take the full treatment.
  - The four rejected variants in `docs/keypad-3d-mockup.html`, if the chosen one ever proves
    insufficient. The shockwave stays rejected regardless: it moves the targets.
