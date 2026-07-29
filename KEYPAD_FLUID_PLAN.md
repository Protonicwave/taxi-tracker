# A Pop That Feels Fluid

The 3D keypad pop is fast, and on the driver's iPhone X it is quick enough. It still feels rigid.

The cause is not speed, it is shape. Plot a pressed key's height over time today and it is a triangle
wave: straight up for 110ms, an instant reversal at the peak, straight back down. Four things make it
read that way.

1. The rise is too short to be seen. 110ms on an overshoot curve never resolves, so it reads as a
   state change rather than a movement.
2. There is no hang at the apex. `LIT_MS` is 110 and `--duration-launch-up` is 110, so the key
   reverses direction the millisecond it arrives and full extension lasts no time at all.
3. The fall is an ease-out, which is fastest at the very start. The key is snatched off the apex and
   then creeps home. That is backwards for something with weight.
4. The cap and the digit share one duration and one easing, so they move as a single welded body.
   There is no follow-through anywhere in the press.

This plan replaces that with **ALIVE**, the springier of the two candidates the driver was shown. The
key insight, and the reason this is not a trade against responsiveness: perceived latency is set by
how fast the key leaves rest in the first 30ms or so, not by how long the animation runs. ALIVE uses
a steeper launch curve over a longer duration, so it leaves the tray about **1.9 times faster** than
what ships today while lasting longer and having room to be read.

Each phase is executed in a **separate chat session**. This document is the source of truth for
progress and for hand-off between sessions.

Background reading if you are new to this: `IMPLEMENTATION_PLAN.md` for the app, `KEYPAD_3D_PLAN.md`
for where the pop came from, and `KEYPAD_LATENCY_PLAN.md` for the press-on-pointerdown work that made
it quick. Read the conflict warning below before touching anything.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | The motion tokens and the launch rules | **DONE** |
| 2 | The hold, and the tests that measure it | **DONE** |
| 3 | The check pass, the rack focus and the sweep | **DONE** |
| 4 | The device pass (MERGE GATE) | **DONE — GATE MET** |
| 5 | Commit and PR | **DONE — PR #29 open** |

**Last updated:** 2026-07-29 (Phase 5 done, PR #29 open, all phases complete).

### Hand-off notes

_(Each session appends here on completion, newest at the top.)_

**Phase 5 — 2026-07-29. DONE. THE PLAN IS COMPLETE. PR: https://github.com/Protonicwave/taxi-tracker/pull/29**

Paperwork only, no source change. Opened not as a draft, since Phase 4 met the gate.

Fetched first. `origin/main` is **still `1c23521`** — nothing has landed since Phase 1 cut this
branch, and `git merge-base` confirms the branch is already off it, so it was not re-cut. `gh pr
list` confirms **#27 and #28 are both MERGED**, so the Phase 1 hand-off note stands and the plan's
own **The conflict with PR #27** section is the out-of-date one. The user was **not** asked to close
#27 and the PR body does **not** claim to supersede it — it says this builds on it, which is the
truth now.

Two commits, as this repo has done for every plan:

- `5b5f947` — the four source files;
- the plan document and its three mockups, separately.

The unrelated dirt was left alone and verified as such: `daily_logs.csv`, `migration/`, the two
`.bat` files and the nine loose PNGs are all still uncommitted. `docs/sound-effects-mockup.html` is
also untracked and was **deliberately not** committed — it belongs to a different piece of work, not
to this plan's three mockups.

`npm test` re-run from `app/` before committing: **314 passed / 26 files**, the PR #28 baseline,
unchanged from Phase 3.

The PR body carries what the plan asked for: the seven values as a table, the rise-got-longer-but-
leaves-faster claim with both slope figures (12.5 against 4.6, ~1.9×) called out as the line most
likely to be "fixed" later, the rack focus decision with the four measured opacities and the 0.0000
delta, and the Phase 4 answers as a table attributed by device with a note on why 3, 5 and 6 were
answered individually. The preview channel URL is in it and stays up until **2026-08-05**.

**Nothing is left. The merge is the user's.**

**Phase 4 — 2026-07-29. DONE. THE GATE IS MET.** ALIVE ships.

Route: **Firebase Hosting preview channel**, as the plan preferred. The CLI was not installed and there
is no stored login, both as warned; installed `firebase-tools` 15.24.0 into the session scratchpad (not
into the repo, and not globally) and authenticated non-interactively via
`GOOGLE_APPLICATION_CREDENTIALS=migration/serviceAccountKey.json`.

**Preview URL: https://taxi-tracker-70f05--keypad-fluid-uuqmuiqk.web.app** — channel `keypad-fluid`,
expires **2026-08-05**.

Verified before handing it over, rather than assumed:

- all seven ALIVE values are in the **built** bundle that was uploaded — CSS reads
  `--duration-launch-up: .16s`, `--duration-launch-down: .25s`,
  `--ease-launch: cubic-bezier(.12, 1.5, .3, 1)`, `--ease-launch-down: cubic-bezier(.42, 0, .28, 1.06)`,
  `--duration-launch-digit-down: .3s`, `--delay-launch-digit: 30ms`; JS reads `LAUNCH_UP_MS = 160`,
  `APEX_DWELL_MS = 70`, `LIT_MS` derived;
- the same values were re-fetched **from the deployed channel URL**, not just from `dist/`;
- **live is untouched.** `taxi-tracker-70f05.web.app` still serves `--duration-launch-up: .11s` and the
  old `--ease-launch: cubic-bezier(.34, 1.56, .5, 1)` with no digit delay. `hosting:channel:deploy`
  released to the channel only; the driver's installed PWA is unaffected.

`npm run build` clean.

**The answers, from the cradle.** Checked on the **iPhone X (iOS 16.7)** and the **iPhone 13 Pro**.

| # | Question | Answer | Device |
|--:|---|---|---|
| 1 | Does the pop still feel immediate? | **Pass** | iPhone X + 13 Pro |
| 2 | Fluid now rather than rigid? | **Pass** — the complaint this plan exists for is fixed | iPhone X + 13 Pro |
| 3 | Landing dip: weight or wobble? | **Reads as weight** | iPhone X + 13 Pro |
| 4 | A fare typed at speed, three keys in the air | **Pass**, no smearing | iPhone X + 13 Pro |
| 5 | Frame rate during fast entry | **Holds, no dropped frames** | iPhone X + 13 Pro |
| 6 | Tray dim behind the pressed key | **Fine as it is** — leave 0.22 | iPhone X + 13 Pro |
| 7 | Compact pad / dark mode | **Pass**, nothing worse | iPhone X + 13 Pro |

Questions 1, 2, 4 and 7 came back as a global pass. **3, 5 and 6 were pushed for and answered
individually**, as this plan asked, because a single global verdict covering all seven is the failure
mode that let the iPhone X artifact behind PR #25 through. Q5 in particular was asked about fast entry
specifically rather than at idle, and answered against the iPhone X — the constraint device, not just
the 13 Pro.

Q6 was put as a yes/no on **what is already live** rather than as a change this branch makes, which is
the accurate framing Phase 3 established: the measured delta from this branch is 0.0000. 0.22 stands,
and no change was made to it.

No failures, so nothing to write up against LIQUID or an ALIVE retune. **Nothing committed yet** —
branch is still `feat/keypad-fluid` off `1c23521`, four source files modified.

**For Phase 5:** PR #27 and PR #28 have **both already merged** (`origin/main` is `1c23521`, which is
the base this branch was cut from). Do **not** ask the user to close PR #27 and do **not** say this
supersedes it — the plan's original text on both points is out of date. Say the PR builds on #27
instead. Re-fetch and confirm nothing else has landed since. The preview channel above stays up until
2026-08-05 and can go in the PR body.

**Phase 3 — 2026-07-29. DONE.** No source change except one comment. Nothing found on the sweep.

Four checks from `app/`, run before and again after the comment edit, identical both times: `npm run
lint` clean; `npm run build` clean; `npm test` **314 passed / 26 files** — still the PR #28 baseline;
`npm run format:check` **16 files**, the baseline exactly.

One correction to the plan's `format:check` instruction, which says to verify that no file this plan
touches is among the 16. **`src/ui/Keypad.tsx` is among them.** It is pre-existing, not ours: piping
`git show origin/main:app/src/ui/Keypad.tsx` through `prettier --check --stdin-filepath` flags the
baseline version too. The other three touched files are absent from the list entirely, and the count
never moved off 16. Nothing was fixed, per the plan.

**THE RACK FOCUS: ACCEPTED (option 1), and the premise it rested on was already out of date.**

The plan says a tap today only reaches part way up the 220ms fade because `is-lit` is released after
110ms, so the longer hold would newly deepen the dim. That was true when it was written, but PR #27
merged in between and took the hold to 220. Measured in real Chrome, driving `is-busy` directly so
the scrim is isolated from the keypad entirely, sampling `getComputedStyle(tray, '::before').opacity`
per frame:

| Hold | Peak scrim opacity (light) | Peak (dark) |
|---|---|---|
| 110ms — pre-#27, what the comment was written against | 0.2046 | 0.1849 |
| 220ms — `origin/main` today, PR #27 merged | **0.2200** | **0.2200** |
| 230ms — this branch | **0.2200** | **0.2200** |
| 2000ms — the ceiling, for reference | 0.2200 | 0.2200 |

**This plan changes the rack focus by 0.0000.** The deeper dim is real, but it shipped with PR #27
and is already live on the driver's phone; 230 against a 220ms fade is 10ms past a fade that has
already finished. There is nothing here to accept or reject that is not already merged, and lowering
0.22 now would be a regression against a value that has been in his hands and undiscussed.

Judged on screen as well, not only in numbers: the pad frozen at full 0.22 with a key at settle,
screenshotted in both themes. The pressed key separates cleanly and every other key and every quick
fare stays legible in both. Not too dark.

The comment at `.console-tray.is-busy::before` was rewritten rather than patched, since the honest
version is longer than the wrong one: it now carries all four measured figures, says the hold is what
sets the depth, and tells the next reader to lower 0.22 if it is ever too dark rather than shorten
the hold to get at it sideways.

**The sweep**, in desktop Chrome against the **built** CSS (throwaway Vite harness rendering the real
`Keypad` and `QuickFares` on a real `.console-tray`, with `is-busy` wired by hand exactly as
`TodayScreen` wires it, plus a compact pad inside a real `.edit-pad-exp.is-open` fold). **Harness
deleted — `git status` on `app/` shows only the four intended files.**

Eight single-press runs, light and dark × amber and ocean accents × amber and School Run teal pop.
Every run agreed to within sampling jitter:

- cap apex **1.2427**, settling to **1.2250** and sitting flat there until `is-lit` clears at
  **230–243ms** — the hang, present in every run;
- digit apex **1.3392**, and in every single run there is a frame where the cap has moved and the
  digit has not. The 30ms follow-through survives at every theme and accent;
- landing dip **0.9995** at ~480ms, tap ends ~480ms, matching Phase 2 exactly;
- the compact pad reads the same shape at `--keypad-pop: 1`: apex 1.0539, settle 1.0500 flat to
  236ms, dip 0.9999.

- **A fare typed at speed** (1-2-5-0, 200ms apart): **3 keys in the air at once** at the peak, which
  is what the plan predicted. No smearing and, more importantly, **zero `is-busy` dropouts** between
  the first and last press — the tray cannot strobe. Released at 862ms against a predicted 830 (last
  press + 230 + a frame). Amount came out `1250`.
- **The same key twice, 300ms apart**: the first hold clears at 230 and the key has fallen only from
  1.2250 to **1.1991** by 300ms — the new fall really is slow at the start, so the second press
  catches it near the top and relaunches to 1.2289. A shorter second overshoot off a shorter
  remaining travel is correct, and it reads as one continuous movement rather than two.
- **The reveal fold does not clip.** With the compact pad's top-row key at full pop, the key's top
  edge sits **16.6px below** the fold's `overflow: hidden` boundary. Consistent with no geometry
  having changed, but checked properly rather than assumed, as Phase 1 asked.
- **Reduced motion still snaps**: `transition-duration: 0s`, `transform: none`, **zero** frames with
  any movement at all across a whole press, and the lit dwell still held to ~224ms.

**Desktop Chrome is not the driver's phone and none of the above stands in for Phase 4.** It cannot
reproduce iOS compositing — PR #25 exists because it could not reproduce the iPhone X square/disc
artifact — and it renders all of this at a comfortable 60fps on hardware the iPhone X does not have.
Everything above says the CSS and the timing are correct. It says nothing about how it feels in the
cradle, and nothing about frame rate on an iOS 16.7 device.

**For Phase 4:** question 6 (the tray dim) can be put to him as a plain yes/no on what is already
live rather than as a change this branch makes — that is now the accurate framing, and the answer
should still be recorded separately rather than folded into a global verdict.

**Phase 2 — 2026-07-29. DONE.** The hang exists now.

`Keypad.tsx`: `LAUNCH_UP_MS` 110 → **160**, `APEX_DWELL_MS` 110 → **70**, so the derived `LIT_MS` is
**230**. No literal 230 was written and nothing else in the file changed — the press logic, the single
restarted timer, the busy reporting and the unmount cleanup all inherit it. Three doc comments
rewritten: `LAUNCH_UP_MS` now carries the slope figures (12.5 against 4.6, ~1.9× faster off rest) so
nobody shortens the rise back to "restore responsiveness"; `APEX_DWELL_MS` no longer says "kept equal
to the rise", which was PR #27's reasoning and is now the thing being corrected; `LIT_MS` had two
stale numbers from the old 200ms fall (a tap runs **480ms** now, of which ~230 is at or near full
pop).

The four failing tests in `Keypad.test.tsx` were calibrated against 220, exactly as the Phase 1 note
warned, so the waits were **210/230, not 110/120**. All moved past 230, and every one asserts the
same thing at the right moment: 220 → still lit/busy, +20 → gone. Note 230 was avoided as a wait
value on purpose — the timer fires *at* 230, so `wait(230)` sits exactly on the boundary and would
assert the wrong side of it.

| Test | Was | Now |
|---|---|---|
| holds the lit state well past the press | `wait(210)` + `wait(20)` | `wait(220)` + `wait(20)` |
| lights ⌫ like any other key | `wait(230)` | `wait(240)` |
| reports the pad busy while a key is up | `wait(210)` + `wait(20)` | `wait(220)` + `wait(20)` |
| stays busy right through a fare typed at speed | `wait(230)` | `wait(240)` |

One deviation from the plan, deliberate: the fifth test, "lights one key at a time", was listed as
comment-only. Its `wait(120)` lands at t=220 from the first press, which used to be just past that
key's expiry and is now just *before* it — leaving the assertion true for the wrong reason and the
comment unfixable. Moved to `wait(140)` (t=240, past the first key's hold, second key still up on its
own until 330). Same assertion, same intent, restored rather than weakened.

Also rewritten, as the plan asked: the "at speed" comment, since the no-strobe window widening from
110ms to 230ms is an improvement worth stating; and the stale hold figure in
`TodayScreen.test.tsx` (220 → 230, number only, the test still passes on real timers).

Checks from `app/`: `npm test` **314 passed / 26 files** — the PR #28 baseline, unchanged; `npm run
lint` clean; `npm run build` clean.

Verified in real Chrome (Playwright, installed channel) with a throwaway Vite harness rendering the
real `Keypad` — **harness deleted, `git status` on `app/` shows only the four intended files**.
Per-frame sampling of one press:

- `is-lit` cleared at **246ms** wall (the 230ms timer plus a frame of rAF quantisation);
- the cap reaches its settle of 1.225 by **~164ms** and sits flat there through 246 — that flat
  stretch is the hang, and it is the thing that did not exist before this phase;
- at t=164, with the cap already parked, the **digit is still at 1.317** and coming down. The
  follow-through survives the longer hold;
- the fall then runs to a landing dip of **0.9996** at ~475ms before settling, so the whole tap is
  ~480ms end to end, matching the rewritten `LIT_MS` comment;
- rise/fall tokens read back 160ms/250ms from the live element, so Phase 1's CSS and this phase's JS
  agree.

Nothing committed yet. Branch is still `feat/keypad-fluid` off `1c23521`.

**For Phase 3:** the rack focus question is now live, not theoretical — the hold is 230 and the
scrim's fade is `--duration-base` at 220ms, so it completes on every keystroke. Decide it, and fix
the comment at ~line 1633 of `index.css` that still says a tap lands part way up the curve.

**Phase 1 — 2026-07-29. DONE.**

**PR #27 AND PR #28 HAVE BOTH MERGED. The route question is settled, and not the way the plan
assumed.** `origin/main` is now `1c23521`, which contains both. Superseding PR #27 is no longer
possible, so this work sits on top of it — the second route described in **The conflict with PR #27**,
taken because there was no longer a choice to ask about. Two consequences:

- Phase 5 must NOT ask the user to close PR #27. It is merged. Say in the PR body that this builds on
  it instead.
- **Phase 2's change is not "`LIT_MS` 110 → 230".** PR #27 already split the hold, so `Keypad.tsx`
  now reads `LAUNCH_UP_MS = 110`, `APEX_DWELL_MS = 110`, `LIT_MS = LAUNCH_UP_MS + APEX_DWELL_MS`
  (= 220, not 110). Phase 2 sets **`LAUNCH_UP_MS = 160` and `APEX_DWELL_MS = 70`**, leaving the
  derived `LIT_MS` at 230 exactly as intended. The four test waits still move from ~110/120 to past
  230 as written, but note they are calibrated against a hold of **220** today, not 110, so re-read
  each one before assuming which number is stale. PR #27 also rewrote some of those comments already.

Work done, all in `app/src/styles/index.css`: the six tokens (two retuned, three added, plus
`--ease-launch-down`), the return rule now on `--ease-launch-down`, the digit's fall on
`--duration-launch-digit-down`, and `--delay-launch-digit` added to the lit digit rule. The attack
rule needed no change — confirmed by reading it, it already consumed `--duration-launch-up` and
`--ease-launch`. Four comments rewritten: the token block, the return at ~1374, THE LAUNCH's "do not
lengthen the attack" paragraph (PR #27's, now inverted), and THE ATTACK's "Short".

Checks from `app/`: `npm run lint` clean, `npm run build` clean, `npm test` **314 passed / 26 files**
— the PR #28 baseline exactly, and no test was touched, which is what Phase 1 wanted.

Verified in real Chrome (Playwright, installed channel) against the **built** CSS, not just the
source, using a two-key probe (one console key, one `is-compact`). Computed values on both: rise
0.16s `cubic-bezier(0.12, 1.5, 0.3, 1)`; fall 0.25s `cubic-bezier(0.42, 0, 0.28, 1.06)`; digit fall
0.3s on the same easing; lit digit delay 0.03s. Per-frame transform sampling of a press:

- the cap goes 1.000 → **1.175 in the first sampled frame of movement** and is at the apex ~50ms in,
  so it does leave rest fast;
- the digit is **still at 1.0000 in that frame** and only starts after it — the follow-through is
  real and visible in the numbers, not just in theory;
- the cap passes **0.9995 on the way in** before settling to 1.000 — the landing dip exists, and it
  is genuinely slight;
- overshoot is intact: cap peaks 1.2423 and settles to 1.2250, digit peaks 1.3391 and settles to
  1.3150, which are the pop-4.5 values, so the launch transform was not disturbed;
- reduced motion: durations 0s, `transform: none`, no movement in any frame.

The compact pad reads identical timings at `--keypad-pop: 1`. **Clipping at the reveal fold was NOT
visually checked** — no geometry changed (the pop distance and the transform are untouched, only
timing), so it cannot newly clip, but Phase 3's sweep should still look at it properly.

One thing left for Phase 3, unchanged by this phase but now certain: the rack focus scrim will
complete its 220ms fade once the hold reaches 230, so every keystroke will dim the tray deeper than
today. The comment at what is now ~line 1633 still tells the reader a tap lands part way up the
curve.

Branch: `feat/keypad-fluid`, cut from `origin/main` at `1c23521`. Cut now rather than at Phase 5,
because the previous branch predated both merges and would have been the wrong base to edit. Nothing
committed yet.

---

## ▶ START HERE, every session

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the row marked **CURRENT** in the Status table. That is your phase.
3. Read that phase in full, plus **The conflict with PR #27**, **The decision**, **What changes** and
   **Golden rules** below.
4. Open `docs/keypad-alive-iphonex-mockup.html` in a browser. That is the approved target, locked to
   ALIVE at iPhone X geometry. Press keys, and use the **Type £12.50** button, which fires four
   digits 200ms apart and is the case that actually matters.
   `docs/keypad-fluid-console-mockup.html` has the same pad with SHIPPED and LIQUID beside ALIVE if
   you need the comparison. `docs/keypad-fluid-mockup.html` is the bare pad, kept only as the working
   sketch.
5. Do the work. Meet every acceptance criterion.
6. Before you finish: update the Status table, mark your phase DONE, move the CURRENT marker, and
   write your hand-off notes.
7. Stop. Do not start the next phase.

---

## The conflict with PR #27, read this first

**PR #27 (`feat/keypad-apex-dwell`) is open, unmerged, and solves part of this problem already.** It
reached the same diagnosis about the missing hang and adds `APEX_DWELL_MS = 110` alongside a new
`LAUNCH_UP_MS = 110`, giving a hold of 220. It also adds a comment to `index.css` saying the rise
"must stay short" and "do not lengthen the attack".

ALIVE lengthens the rise from 110 to 160. That is deliberate and it is not a regression, because the
new curve leaves rest faster in absolute terms, but it does directly contradict PR #27's note, in the
same lines of the same two files. The two cannot both land as written.

**The recommended route, and what this plan assumes:** branch off `origin/main`, which is at
`405d58f` and contains neither PR #27 nor PR #28. This work then **supersedes PR #27** entirely,
because ALIVE includes the dwell PR #27 was adding and goes further. Phase 5 asks the user to close
PR #27 rather than merge it.

**If the user would rather merge PR #27 first**, then this work rebases on top of it and Phases 1 and
2 change shape: `LIT_MS` will already have been split into `LAUNCH_UP_MS` and `APEX_DWELL_MS`, so the
change becomes 160 and 70 against those two names rather than a single 230, and the "do not lengthen
the attack" comment must be rewritten rather than replaced. Ask the user before assuming this route.

Also note **PR #28 is unmerged** and the working tree may be sitting on `feat/amount-accent`. Local
`main` is stale at `3330909`. Always branch off `origin/main` after a fetch, never off local `main`
and never off whatever branch you find yourself on.

---

## The decision

ALIVE, as signed off in `docs/keypad-alive-iphonex-mockup.html`. Seven values, and that is the whole
change.

| What | Today | ALIVE |
|---|---|---|
| Rise duration | 110ms | 160ms |
| Rise easing | `cubic-bezier(0.34, 1.56, 0.5, 1)` | `cubic-bezier(0.12, 1.5, 0.3, 1)` |
| Hang at the apex | none | 70ms |
| Fall duration | 200ms | 250ms |
| Fall easing | `cubic-bezier(0.22, 0.61, 0.36, 1)` | `cubic-bezier(0.42, 0, 0.28, 1.06)` |
| Digit fall duration | 200ms | 300ms |
| Digit start delay | none | 30ms |
| `LIT_MS` (the hold) | 110 | 230 |

**Why each one matters.**

- The **rise curve** has an initial slope of 12.5 against today's 4.6. Over 160ms that is 0.078 of
  the travel per millisecond against today's 0.042, so the key leaves the tray faster than it does
  now despite the longer duration. This is the single most important line in the plan. If anyone
  later "restores responsiveness" by shortening the rise back, they will make it slower off the mark.
- The **hang** is the fix for the triangle wave. `LIT_MS` becomes 230, which is the 160 rise plus the
  70 hold, so the key is at full extension for a real, visible moment.
- The **fall easing ends at 1.06**, past its endpoint. The cap therefore dips very slightly into the
  tray on landing and settles back out. That is the impact, and it is the part most likely to wear
  badly over a shift. Phase 4 asks about it directly.
- The **digit delay of 30ms** is the only structural addition. The number leaves after the cap and
  catches up during the hang, so the cap and the glyph stop being one rigid body. This does more for
  the feel than any of the timing changes.

**What was rejected.** LIQUID, the heavier option, with the overshoot taken out and a longer,
accelerating fall. It is in `docs/keypad-fluid-console-mockup.html` if ALIVE fails on the phone. The
squash and stretch option is also in that mockup, behind the SQ button, and is **not** being built:
it needs the transform driven by WAAPI keyframes rather than a CSS transition, which is a real
architecture change for a refinement.

**The pop distance does not change.** `--keypad-pop` stays 4.5 and the launch transform itself is
untouched. This plan changes only how the key gets there and back.

---

## What changes

Two source files, plus two test files. Nothing else.

| File | Change |
|---|---|
| `app/src/styles/index.css` | retune three motion tokens, add three new ones, rewire the four launch rules, and correct the comments that describe the old timings |
| `app/src/ui/Keypad.tsx` | `LIT_MS` 110 to 230, and its doc comment |
| `app/src/ui/Keypad.test.tsx` | four tests measure the old hold and will fail |
| `app/src/features/trips/TodayScreen.test.tsx` | one stale comment, no assertion change |

The three motion tokens are used by the keypad and by nothing else. This has been checked:
`--duration-launch-up`, `--duration-launch-down` and `--ease-launch` appear only at `index.css` lines
1359, 1471, 1488 and 1493, all inside the keypad block. There is no collateral damage anywhere in the
app.

---

## Golden rules

- **Presentation only.** No change to stored data, the domain types, the data layer,
  `firestore.rules`, or anything in `app/src/features/trips/amount.ts`. No behaviour changes: the
  press still fires on pointerdown, still commits to the key the thumb landed on, still fires exactly
  once.
- **Do not touch the launch transform.** `--keypad-pop` stays 4.5 and the
  `perspective / translateZ / translateY / scale` line stays exactly as it is. Only durations,
  easings and the hold change.
- **Transform and opacity only.** Nothing here may start animating `background`, `box-shadow` or
  `filter`. That is what made the first draft of this pad stutter on the driver's phone, and the
  comments in `index.css` say so at length. Do not add `will-change` or `backface-visibility` to the
  keys "for smoothness" either; both were removed deliberately.
- **No `linear()` easing.** It is the modern way to express a spring, it is Safari 17.4 and later,
  and the iPhone X tops out at iOS 16.7. It would be dead on the phone this is for.
- **The hold and the rise are no longer the same number.** They have been equal since PR #26, which
  is the bug. Anything that assumes they match is now wrong.
- **`is-lit` is written straight onto the element, not rendered.** Do not make any key's `className`
  depend on state. React would then rewrite the attribute and wipe the lit key mid-press. The comment
  at the top of `Keypad.tsx` explains this.
- Run all checks from `app/`, not the repo root. Vitest does not run in CI, so a broken test will not
  be caught for you.

---

## Phase 1: The motion tokens and the launch rules

All in `app/src/styles/index.css`. After this phase the pop moves correctly but has no hang at the
apex yet, because the hold is still 110. That is expected and the app is perfectly usable in between.

**The token block, around lines 167 to 184.** Retune two, add three.

| Token | Action | Value |
|---|---|---|
| `--ease-launch` | change | `cubic-bezier(0.12, 1.5, 0.3, 1)` |
| `--duration-launch-up` | change | `160ms` |
| `--duration-launch-down` | change | `250ms` |
| `--ease-launch-down` | add | `cubic-bezier(0.42, 0, 0.28, 1.06)` |
| `--duration-launch-digit-down` | add | `300ms` |
| `--delay-launch-digit` | add | `30ms` |

The long comment above these tokens describes the old asymmetry, including a paragraph explaining
that the fall runs on `--ease-standard` "with no overshoot". That is no longer true and must be
rewritten. Say in the new comment: that the rise is steeper and therefore leaves rest faster despite
being longer, with the two slope figures so nobody has to re-derive them; that the fall now has its
own easing which deliberately ends past 1 so the cap lands with a dip; and that the time the key
spends up is `LIT_MS` in `Keypad.tsx` and is no longer equal to the rise.

**The four rules that consume them.**

| Rule, around line | Change |
|---|---|
| `.keypad-key` base, 1358 | the `transform` entry swaps `--ease-standard` for `--ease-launch-down`. This is the return, and it lives on the resting state because coming down is a move to that state. Leave the `color` entry alone. |
| `.keypad-key.is-lit, :active`, 1470 | no change needed, it already reads `--duration-launch-up` and `--ease-launch`. Confirm this rather than assuming it. |
| `.keypad-digit`, 1488 | duration becomes `--duration-launch-digit-down`, easing becomes `--ease-launch-down` |
| `.keypad-key.is-lit .keypad-digit`, 1493 | add `var(--delay-launch-digit)` as the fourth part of the transition shorthand, after the easing |

**Three comments elsewhere in the file now describe the old behaviour and must be corrected.**

- Around line 1445, "the launch spring overshoots and settles" and "`is-lit` holds it for LIT_MS".
  Still broadly true, but it should now say the hold is longer than the rise on purpose.
- Around line 1464, the comment headed THE ATTACK says the rise is "Short". It is no longer short in
  duration. Rewrite it to say it is short at the start, which is what responsiveness actually is.
- Around line 1352, the comment on the return says it runs on `--ease-standard` "so the key sinks
  home without the overshoot bouncing it through the tray". The fall now has a deliberate dip past
  its endpoint, so this needs to say so.

**Do not touch** the `@media (prefers-reduced-motion: reduce)` block around line 2595. It kills the
transform outright and keeps the flood and the hold, which is still exactly right. Its comment
already calls the hold "dwell rather than motion", which becomes more accurate after this plan, not
less.

**Acceptance criteria**

- `npm run build`, `npm run lint` and `npm test` are clean from `app/`. No test should change in this
  phase. If one fails, stop and say so in the hand-off notes.
- With the dev server running, a pressed key visibly leaves the tray faster than before and takes
  longer to settle, and the number lags the cap on the way up.
- The landing dip is visible if you look for it.
- The compact pads in the trip editor and the Settings quick-fare editor still work and are still not
  clipped at the reveal fold. They share these tokens and take the new timing at `--keypad-pop: 1`.
- Reduced motion still snaps with no movement at all.

---

## Phase 2: The hold, and the tests that measure it

Phase 1 must be DONE. This is the phase that adds the hang.

> **Read the Phase 1 hand-off note first.** PR #27 merged, so `LIT_MS` is already derived from
> `LAUNCH_UP_MS + APEX_DWELL_MS` and stands at 220. Set those two to **160 and 70**; do not write a
> literal 230. The rest of this phase stands, but every "110" below may be a 220 in the file you open.

**In `app/src/ui/Keypad.tsx`**, change `LIT_MS` from 110 to 230 and rewrite its doc comment. The
current comment says the hold "matches `--duration-launch-up` on purpose" and that once the key is at
the top the hold "has nothing left to add". That reasoning is the bug this plan exists to fix. The
new comment should say the hold is the rise of 160 plus a hang of 70, that the hang is the whole
point, and that the two numbers are no longer meant to match.

Nothing else in this file changes. The press logic, the single restarted timer, the busy reporting
and the unmount cleanup are all correct as they stand and inherit the new duration for free.

**Four tests in `app/src/ui/Keypad.test.tsx` will fail**, all in the `describe('the lit key')` block,
all because their waits are calibrated to a 110ms hold. The fix in every case is to move the wait
past 230 rather than past 110.

| Test | What breaks | Fix |
|---|---|---|
| "holds the lit state well past the press, then clears it" | `wait(100)` then `wait(20)` expects the light gone at 120 | still lit at 220, gone at 240 |
| "lights ⌫ like any other key, keeping its own red hook" | `wait(120)` expects the light gone | `wait(240)` |
| "reports the pad busy while a key is up, so the tray can fall away behind it" | `wait(100)` then `wait(20)` expects busy false at 120 | true at 220, false at 240 |
| "stays busy right through a fare typed at speed, so the pad cannot strobe" | four presses 100ms apart, then `wait(120)` expects false at 420. The last press now holds until 530 | `wait(240)` after the last press |

A fifth test, "lights one key at a time as presses follow each other", still passes, but its comment
claims that 200ms in "the first key's hold is long expired". Update it.

Two comments in that file also carry the old number and should be corrected while you are there: the
one in the "well past the press" test explaining that the hold only has to see the key to the top of
its 110ms rise, and the one in the speed test saying the at-speed window "is now the hold itself,
110ms". That second one is worth rewriting rather than patching, because the change is an
improvement: the window in which fast typing cannot strobe the tray goes from 110ms to 230ms, so the
pad is now far more forgiving of a slow digit.

**In `app/src/features/trips/TodayScreen.test.tsx`**, around line 289, the rack focus test carries a
comment ending "and the hold is only 110ms". The test itself still passes, because it uses `waitFor`
with real timers and the default timeout is well past 230. Correct the number only.

**Acceptance criteria**

- `npm test` passes from `app/`. Record the test and file counts in the hand-off notes; the baseline
  from PR #28 was 314 passed across 26 files.
- `npm run build` and `npm run lint` are clean.
- No test was weakened. Every changed wait still asserts the same thing, just at the right moment.
- On the dev server, a quick tap now visibly holds at the top before falling.

---

## Phase 3: The check pass, the rack focus and the sweep

Phases 1 and 2 must be DONE. No new code unless something is found.

Run all four checks from `app/` and record the numbers:

- `npm run lint`
- `npm run build`
- `npm test`
- `npm run format:check`

`format:check` already flags a number of files on `origin/main`. Do not fix them here. Verify against
`origin/main` that neither file this plan touches is among them, and say so in the notes. The
baseline was 16 files.

**The rack focus needs a decision, and it is the one real design consequence of the longer hold.**
The tray scrim at `.console-tray.is-busy::before` fades to 0.22 over `--duration-base`, which is
220ms. Its comment at line 1587 explains that the dim looks "deeper than it looks in the source"
because `is-lit` was released after 110ms, so a quick tap only ever reached part way up that curve.
With the hold at 230 the fade now completes, so **every keystroke dims the tray more than it does
today**. Nobody has approved that; it is a side effect.

Look at it on the dev server, in both themes, and decide one of three things. Record which, and why.

1. Accept it. The deeper dim suits a longer pop and the mockups were built with the same scrim.
2. Lower the 0.22, so the dim at full fade matches what a tap used to reach.
3. Leave it for the phone to judge in Phase 4, and note it as an open question there.

Whichever you pick, the comment at line 1587 is now factually wrong and must be corrected, because it
tells the next reader that a tap lands part way up the curve.

**Then sweep in desktop Chrome**, in both themes and in at least amber and one other accent, plus
School Run for the teal pop:

- single presses, watching the rise, the hang, the landing dip and the digit lag;
- a fare typed at speed, which is where overlapping animations show up. ALIVE runs 480ms per press
  against a gap of roughly 200ms between digits, so three keys are commonly in the air at once;
- the same key pressed twice quickly, which restarts the hold mid-fall;
- both compact pads, in the trip editor and the Settings quick-fare editor, checking nothing is
  clipped at the reveal fold;
- reduced motion, which must still snap.

State plainly in the notes that desktop Chrome is not the driver's phone. It cannot reproduce iOS
compositing, it renders every variant at 60fps regardless, and it could not reproduce the iPhone X
artifact that PR #25 was about. It cannot stand in for Phase 4.

---

## Phase 4: The device pass (MERGE GATE)

**This phase gates the merge.** Phase 3 must be DONE.

Get the branch onto the driver's phone. A Firebase Hosting preview channel is the route the last two
plans used, and it is preferred: it keeps unmerged work off his live app and he judges it as a real
installed PWA rather than in Safari's chrome. Note that the Firebase CLI is not installed on this
machine and there is no stored login, so authenticate non-interactively with
`migration/serviceAccountKey.json`. Say in the notes which route was used.

Then answer these on the phone, in the cradle, at arm's length, not in the hand:

1. Does the pop still feel immediate? This is the one that matters most, because the rise got longer
   and the whole claim of this plan is that it nonetheless feels faster off the mark.
2. Is it fluid now, rather than rigid? That was the complaint. Is it fixed?
3. Does the landing dip read as weight, or as a wobble that will annoy by the fortieth fare?
4. Type a real fare at speed. Does it hold up with three keys in the air, or does it smear?
5. Does the frame rate hold on the iPhone X? Watch for dropped frames during fast entry specifically.
6. Is the tray dim behind the pressed key acceptable, or is it now too dark? See the Phase 3 note.
7. Anything worse in the trip editor's compact pad, or in dark mode?

Record each answer, attributed to the device it was checked on. If more than one device is available,
say which answer came from which. Prior plans have been caught out by a single global "it's perfect"
verdict standing in for several separate questions, so please push for individual answers on 3, 5 and
6 at minimum.

If question 1, 2 or 5 fails, do not patch it in this phase. Write it up, stop, and let the user
choose between LIQUID and a retune of ALIVE.

---

## Phase 5: Commit and PR

Paperwork only. No source changes. Phase 4 must be DONE with the gate met.

- Fetch, then branch off `origin/main`. Not local `main`, which is stale, and not whatever branch the
  tree is sitting on. Confirm the base commit in the notes.
- Check whether PR #27 or PR #28 have merged in the meantime. If PR #27 has, stop and re-read **The
  conflict with PR #27**, because the shape of the change is then different from what Phases 1 and 2
  built.
- Commit the source changes. Keep this plan document and the three mockups in their own separate
  commit, as every plan in this repo has.
- Leave the unrelated dirt in the repo alone. `daily_logs.csv`, `migration/`, the `.bat` files and
  the loose PNGs in the root are not part of this and must not be committed.
- Open the PR, not as a draft, since the gate was met. The body should say what changed and why in
  plain terms, give the seven values as a table, state plainly that the rise got longer but leaves
  rest faster and give the two slope figures, note the rack focus decision from Phase 3, and carry
  the Phase 4 answers as a table attributed by device.
- **Ask the user to close PR #27**, and say in the PR body that this work supersedes it. Do not close
  it yourself.
- Update the Status table and write the final hand-off note.
- Leave the merge to the user.
