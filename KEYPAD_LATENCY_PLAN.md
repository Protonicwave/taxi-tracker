# Making the keypad feel instant

The 3D pop shipped (PR #24) and the rendering defect was fixed (PR #25, merged). The pad still does
not feel snappy. On the driver's iPhone 13 Pro there is a small but noticeable delay on every press.
On his iPhone X it is much worse.

**The 3D effect is not the cause, and nothing in this plan reduces it.** The pop is one transform on
one element, which is cheap on any phone. Four other things are the cause:

1. The press starts when the finger lifts, not when it lands.
2. A single tap animates for about 450ms, and springs on the way back down.
3. Eighteen elements transition per press, not one.
4. The whole console re-renders three times per digit.

This plan fixes those four, checks the result on both phones, and ships it. Each phase runs in a
**separate chat session**. This document is the single source of truth for progress and hand-off.

Read `KEYPAD_3D_PLAN.md` and `KEYPAD_3D_DEVICE_PASS_PLAN.md` first. Their **Design intent and
non-negotiables** and **Performance rules** still bind here in full.

---

## START HERE (read this first, every session)

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table. The row marked `→ CURRENT` is your phase.
3. Read that phase in full, plus **Golden rules**, **Non-goals** and **What we know and what we are
   guessing**. Then read the parent `IMPLEMENTATION_PLAN.md` **Engineering Standards**. The same bar
   applies.
4. Open `docs/keypad-latency-mockup.html` and press a key on both phones, especially press and hold.
   The gap between the two panes is the whole job.
5. Do the work. Meet every item in the phase's **Acceptance criteria**.
6. Before you finish: update the **Status** table, fill in **Hand-off notes**, save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Start the press on touch-down | DONE |
| 2 | Fast attack, soft return | DONE |
| 3 | One scrim instead of fifteen transitions | DONE |
| 4 | Stop re-rendering the console on every digit | DONE |
| 5 | The device pass (MERGE GATE) | DONE — GATE MET |
| 6 | Commit and PR | DONE |

**PR: https://github.com/Protonicwave/taxi-tracker/pull/26** — out of draft, CI green, **device gate
met on both phones**. **THIS PLAN IS COMPLETE.** Nothing is open. What is left is the user's to do:
merge it.

**Last updated:** 2026-07-28 (Phase 6 done, plan complete).

### Hand-off notes
_(Each session appends here on completion, newest at the top.)_

**Phase 6, 2026-07-28. Commit and PR. DONE. THE PLAN IS COMPLETE.**

Phase 5 had already done most of this phase's list, because it had to push to get a build onto the
phones at all. This phase did the remainder and nothing else. **The four source changes were not
touched — no code was written in Phase 6.** Everything here is git and paperwork.

- **PR #26 is out of draft and its body has been rewritten.** The old body opened with "Draft, open
  for the device pass. Do not merge until the questions below are answered on both phones", and its
  "What this does not establish" section said nothing had run on either iPhone. **Both were true when
  written and both are now false**, which is precisely the kind of stale instruction that gets a PR
  merged for the wrong reason or left unmerged for no reason. The body now carries the seven answers
  from Phase 5 as a table, attributed by device, and says plainly that the gate is met. The
  "measured in desktop Chrome, not on a phone" caveat is **kept**, because it is still true of the
  numbers; what changed is that it is no longer the last word.
- **Two commits, both markdown, no source files.** `319e49f` for the previous plan's document (see
  below) and this one for this document.
- **All four checks run from `app/` immediately before the push**, as the golden rules require.
  Lint clean, build clean, **314 tests pass in 26 files**, matching Phases 4 and 5. `format:check`
  flags the same **16 pre-existing files** it flags on `main`, `Keypad.tsx` among them; Phase 5
  verified that one against `git show origin/main:app/src/ui/Keypad.tsx` rather than taking it on
  trust, and nothing has been added to it since. Nothing new is unformatted.
- **No secret scan was needed on this phase's own diff and one was done anyway.** Both commits are
  markdown. `app/.env` and `migration/serviceAccountKey.json` re-confirmed ignored by
  `git check-ignore -v`. The device-pass diff was grepped for key, token, password, credential,
  bearer, `AIza` and private-key patterns: every hit is prose, either the word "keypad", or a CSS
  custom property called a token, or that plan's own security instructions.
- **The working tree is unchanged otherwise, and deliberately so.** Still uncommitted and still out:
  `daily_logs.csv`, `migration/package.json`, the four migration scripts, `migration/package-lock.json`,
  the two batch files, `daily_log.csv`, `docs/sound-effects-mockup.html` and the ten screenshots.
  None of them are ours.

**The loose end, and the judgment call I made on it.** `KEYPAD_3D_DEVICE_PASS_PLAN.md` had been
sitting modified in the working tree since before this plan started. Its content is the Phase 4
hand-off notes and status flip for PR #25 — **the record of a device gate that was met on the iPhone
X and then never committed.** This plan's instruction was to deal with it "separately and
deliberately" and not to bundle it in "without saying so".

**What I did: committed it on this branch, in its own commit (`319e49f`), touching no other file, and
said so in the PR body.** The alternative was a second PR for a documentation-only remnant of an
already-merged plan, which is more ceremony than the change is worth. Leaving it uncommitted for a
fourth plan to inherit was the worst of the three.

**I also flipped that plan's own Phase 5 row from `→ CURRENT` to `DONE` and added a note recording
why.** Committing the file as it stood would have put a stale "current phase" marker for a finished,
merged plan onto `main`. That is housekeeping on a completed plan, not a change to it: no design
decision, no code, no re-opening of anything.

**Raised, not actioned.** PR #25's body still carries its **⚠️ Before merging** section telling the
reader not to merge, on a PR that is merged and whose gate is met. Editing the body of someone else's
merged PR is outside this plan. It is now written into that plan's own status block so it is findable.

**Also raised, not actioned, and all of it inherited.** The `actions/checkout@v4` and
`actions/setup-node@v4` Node 20 deprecation warnings on the CI preview job are on `main` already.
The 16 pre-existing prettier deviations in `app/` are on `main` already. The line numbers quoted
throughout this document's **diagnosis** section are stale and have been since Phase 2 — grep, do not
trust them. The preview channel from Phase 5 expires **Tue 4 August 2026**; after that any push to
the branch mints a fresh one.

**What is left, and it is the user's, not a session's: merge PR #26.** The gate that governs that
merge is met and recorded.

**Phase 5, 2026-07-28. The device pass. DONE. THE GATE IS MET on both phones.**

Tested by the user on the driver's own iPhone X and iPhone 13 Pro, against the preview build below.
Every one of the seven questions is answered and every answer is a pass. **This is the gate PR #24
skipped, and it is now closed properly rather than by assertion.**

- **Branch.** `feat/keypad-device-pass` was the branch PR #25 already merged from, so reusing it
  would have muddled two plans. `origin/main` was fetched first as Phase 6 instructs and turned out
  to be one merge commit ahead with an **identical tree**, so `feat/keypad-latency` was cut from the
  up-to-date `origin/main` and the working tree carried across untouched.
- **One commit, 3b23c5b, seven files.** The five source files this plan touched, plus this document
  and `docs/keypad-latency-mockup.html`. Deliberately left out and still sitting in the working tree:
  `KEYPAD_3D_DEVICE_PASS_PLAN.md` (the previous plan's loose end, Phase 6 deals with it separately),
  `daily_logs.csv`, `migration/package.json`, the four migration scripts, the two batch files,
  `daily_log.csv`, `docs/sound-effects-mockup.html` and the ten screenshots.
- **`app/.env` and `migration/serviceAccountKey.json` confirmed ignored** by `git check-ignore`. The
  staged diff was grepped for key, token, password, credential, bearer, `AIza` and private-key
  patterns: every hit is a CSS motion token or this plan's own text. Nothing sensitive.
- **Draft PR #26**, https://github.com/Protonicwave/taxi-tracker/pull/26. Draft on purpose: the
  preview channel fires on `pull_request`, which draft PRs raise, so this buys the build without
  implying it is ready to merge.
- **Preview URL, live and reachable from the phones:**
  https://taxi-tracker-70f05--pr26-feat-keypad-latency-zbyjrx5a.web.app
  **It expires Tue 4 August 2026, 15:08 GMT.** If the device pass slips past that, push any commit to
  the branch to mint a fresh channel.
- **All four checks green from `app/` immediately before the push, zero warnings. 314 tests pass**,
  matching Phase 4's count. `prettier --check` flags `Keypad.tsx` only, and that was **verified
  pre-existing rather than taken on trust**: `git show origin/main:app/src/ui/Keypad.tsx` fails the
  same check, on the same two spots (the `KeypadKey` union and the `navigator.vibrate` condition).
  Nothing this plan added is unformatted.
- **The CI preview job is green** (run 30371835775, deployed in 12s). Its one annotation is the
  repo-wide Node 20 deprecation notice on `actions/checkout` and `actions/setup-node`, which is on
  `main` already and is not ours. **Raised, not actioned.**

**The answers. Nothing is OPEN.**

| # | Question | iPhone X (arbiter) | iPhone 13 Pro | How answered |
|--:|---|---|---|---|
| 1 | Does the key light while his thumb is still down? | **Yes** | **Yes** | asked separately |
| 2 | Does the 13 Pro feel instant? | n/a | **Yes** | global verdict |
| 3 | Is the iPhone X acceptable in normal use? | **Yes** | n/a | global verdict |
| 4 | Does the key still read as popping, or flat? | **Still pops** | **Still pops** | asked separately |
| 5 | With only the scrim, can he tell which key he pressed? | **Yes, clearly** | **Yes, clearly** | asked separately |
| 6 | Does anything else on Today feel worse? | **No** | **No** | global verdict |
| 7 | Typing a four-digit fare at his speed, does it shimmer? | **No, steady** | **No, steady** | asked separately |

**Read the last column, because it is the honest bit.** The user's first reply was a single global
verdict, "tested on both phones, it's perfect for both" — which is precisely the thing this phase was
written to refuse, since that is how three of PR #24's answers went missing. It was **not** recorded as
seven passes. Rows 2, 3 and 6 are the three questions that verdict genuinely does answer, because they
ask about overall feel and nothing else; they are marked as such rather than dressed up. Rows 1, 4, 5
and 7 ask about specific observables that "perfect" does not entail — a pad can feel fast while the
key still waits for the lift, or while the tray pulses mid-fare — so those four were **put back
individually and answered individually.**

**Question 1 is the one that mattered and it came back yes on both phones.** The whole diagnosis rested
on a guess, written down in "What we know and what we are guessing", that iOS was never applying
`:active` to the keys and that all the down-stroke feedback was therefore missing. **That guess is now
confirmed on the driver's own hardware.** Phase 1 is the change that fixed it, and the guess can be
promoted to known.

**Question 7 was not in the original six.** Phase 3 measured the busy flag dropping between digits
typed more than 110ms apart and asked for it to go to the driver as its own question. Answered no
shimmer at his own typing speed, so the pulsation Phases 2 and 3 both flagged is a measurement
artefact at the speeds a human actually types a fare, not something he sees. **That thread is now
closed**; no busy-hold change is needed and `LIT_MS` stays at 110.

**Nothing needed retuning.** The three remedies the phase pre-authorised — lengthen the attack, deepen
the scrim, lower `--keypad-pop` — were all left unused. `--keypad-pop` is still 4.5 and the scrim is
still 0.22.

**What Phase 6 inherits, so it does not redo this.** Phase 5 had to push and open a PR to get a build
onto the phone at all, so some of Phase 6's list is already done. **Already done:** the branch cut
from an up-to-date `origin/main`, commit 3b23c5b with the correct seven files and nothing extra, the
secret scan, the ignore check, all four checks green before the push, and PR #26 opened against `main`
with CI green. **Still Phase 6's:** take PR #26 **out of draft**, since it is still marked draft and
the body still says "open for the device pass" and lists the gate as unmet — that body now needs the
seven answers above and needs to say plainly that the gate is met; commit this document's Phase 5
update; add the `MEMORY.md` pointer line; and deal with `KEYPAD_3D_DEVICE_PASS_PLAN.md`, which is
**still sitting modified in the working tree, still not staged, and still not ours** — separately and
deliberately, as this plan has said since the start.

**Raised, not actioned.** The preview channel
(https://taxi-tracker-70f05--pr26-feat-keypad-latency-zbyjrx5a.web.app) **expires Tue 4 August 2026**.
It has served its purpose, so this only matters if someone wants to hold the build again before then;
after that, any push to the branch mints a fresh one. Also the CI preview job carries a repo-wide
`actions/checkout@v4` and `actions/setup-node@v4` Node 20 deprecation warning; it is on `main` already
and is nothing to do with this plan.

**Phase 4, 2026-07-28. Stop re-rendering the console on every digit. Done, measured in Chrome
against the old mechanism side by side, not on a phone.**

Two files, `app/src/ui/Keypad.tsx` and `app/src/features/trips/TodayScreen.tsx`, plus
`Keypad.test.tsx`. **No CSS was touched**, which is the point: `is-lit` and `is-busy` are the same
hooks driving the same rules, just written by a different hand.

- **The lit key is no longer React state.** The press adds `is-lit` straight to the element it got
  from `event.currentTarget`, and a ref remembers which element has it so the next press or the hold
  timer can take it off. Nothing about which key is glowing is data, so React was holding it for
  nothing and rebuilding twelve buttons to say so.
- **The busy flag is no longer React state either, and `TodayScreen` owns it.** The phase said to
  pick one owner and write down which and why: **the screen owns it, because the screen renders the
  tray**. The pad cannot — the chips are its sibling — and having the pad reach up through
  `closest('.console-tray')` would hand a shared UI component knowledge of one screen's layout. So
  the prop stays exactly as it was and only its nature changes: `onBusyChange` is now an imperative
  report, not a render signal, and the screen puts the class on a ref'd node.
- **It reports on change only, and there is no longer a report on mount.** The change-only part is
  what keeps fast typing steady and it is preserved exactly — one timer, restarted rather than
  stacked. The mount report was an artifact of reporting from an effect; it told the parent the tray
  was unarmed, which the parent had just drawn. Two tests asserted it and were updated.
- **`Keypad` is now `memo`, and `onKey`/`onBusyChange` are `useCallback`ed in `TodayScreen`.** This
  is the other half of the win and it is not decoration: the amount lives in the screen and changes
  on every digit, so without it all twelve keys reconcile inside the frame of each tap for a
  component whose output does not depend on the amount at all. `applyKey` was already called through
  the functional `setAmount` form, so `onKey` needs no deps — that is what makes the memo hold.

**THE ONE FRAGILE THING, and it is written at the top of both files.** An imperatively-added class
survives React only because React skips writing `className` when the string it computed has not
changed. Every key's string is fixed at mount, and the tray's is now a constant. **Make either of
them vary per render and React will silently wipe the lit key or the rack focus mid-press** — no
error, no test failure unless you look for it. There is now a test that looks for it.

**Measured in desktop Chrome via Playwright, against a throwaway Vite harness that has since been
deleted** (`harness.html`, `src/harness.tsx`, `vite.harness.config.ts`, `dist-harness/`; `git status`
is clean of all four). This harness mounted **both mechanisms in the same page** — the shipped one,
and the pre-phase one reconstructed from the old code — so everything below is an A/B against the
thing it replaces rather than against numbers from a harness that no longer exists.

- **Renders per digit: the console 3 → 1, the pad 4 → 0.** Counted in the components' own bodies,
  one press, counted 400ms out so the release is included. Three was exactly what the diagnosis
  predicted. The pad's zero is the memo bailout: the amount changes, the pad is not rebuilt at all.
- **The busy flag behaves identically at every typing speed.** Sampled with a `MutationObserver` on
  the tray's class rather than per frame, because the drop between fast digits is shorter than a
  frame and frame sampling misses it. Two runs of each variant, interleaved:

| Gap | Flips (new / old) | Scrim peak | Lowest between digits | Flag down between (ms) |
|---|---|---|---|---|
| 120ms | 8 / 6 | 0.220 | 0.211 / 0.168–0.205 | 21–24 / 15–21 |
| 180ms | 8 / 8 | 0.220 | 0.071 / 0.036–0.054 | 198–200 / 196–198 |
| 260ms | 8 / 8 | 0.200–0.205 | 0.004 / 0.001–0.002 | 436–438 / 440–452 |
| 400ms | 8 / 8 | 0.205 | 0.000 / 0.000 | 848–856 / 863–875 |

- **Read the 120ms row carefully, because it corrects Phase 3's table.** Phase 3 reported one rise
  and one clear at 120ms and "it never drops". Exactly observed, the flag *does* drop between digits
  at 120ms — for about 20ms, in **both** mechanisms, because the 110ms hold is simply shorter than a
  120ms gap. Phase 3's frame sampler could not see a sub-frame gap. Perceptually its conclusion still
  stands: the scrim only falls from 0.220 to 0.211 in that window, which is nothing. **This is not
  something this phase changed** — the old mechanism does it too, and where the two differ at all the
  new one dips *less*. The flips differing (8 vs 6) is the one real behavioural difference found:
  React's batching sometimes swallows a sub-frame drop-and-rise that the direct write commits. It
  costs 3ms more flag-down time and 0.006 of scrim opacity. Nothing on screen.
- **The press itself is unchanged.** Peak scale **1.2447 new / 1.2454 old**, against Phase 2's 1.2457
  — same curve, same overshoot, never dipping below 1.0000 on the way home. `is-lit` comes off at
  **124ms new / 136ms old**: the new one is 12ms earlier because releasing no longer waits for a
  React render.
- **A re-render mid-press does not disturb it**, which is the trap above, checked in a real browser
  as well as in jsdom: switching category with a key still up re-renders the pad for real (the accent
  lands as teal), and the key holds its class and its motion — peak 1.2465 @ 73ms with the switch,
  1.2431 @ 92ms without, the same curve within run-to-run noise.
- **Reduced motion is intact:** mid-hold, `is-lit` lands, the flood is at opacity 1, the key's scale
  deviates by 0.00000 and the digit's transform is `none`.

All four checks green from `app/`, zero warnings. **314 tests pass, up from 311.** Three added — the
busy flag being handed back if the pad unmounts mid-press, `is-lit` surviving a re-render that
reconciles every key, and the pad not being rebuilt when the amount changes under it. Two updated,
both for the dropped mount report. `prettier --check` on the two source files shows only the two
pre-existing deviations in `Keypad.tsx` that Phase 2 already named (the `KeypadKey` union and the
`navigator.vibrate` condition); everything added here is clean, confirmed by diffing against
prettier's own output.

**A note on the third test, because the first attempt was wrong and it is a trap worth naming.**
React's own `Profiler` fires `onRender` on a memo **bail-out** as well as on a render, with an
`actualDuration` of a few microseconds rather than zero — so it cannot tell "rebuilt" from "skipped"
without a timing threshold, which is no basis for a test. The test counts `cn` calls instead (the pad
calls it once per key), with the positive control in the test above it.

**Incidentally fixed, and it was raised in Phase 1.** The React `act(...)` warning from
"lights one key at a time as presses follow each other" is gone. It was there because a `setTimeout`
was setting React state outside `act`; there is no state left for it to set. The whole suite now runs
with no console output at all.

**What this does NOT establish.** Nothing ran on either iPhone. Renders removed is not the same
claim as frames gained, and desktop Chrome cannot say what an iPhone X's compositor does with what is
left. The four changes are now all in: Phase 5 is what says whether the driver feels them.

**Raised, not actioned.** The line numbers in this plan have drifted again — the diagnosis section's
`Keypad.tsx:144`, `Keypad.tsx:42` and `TodayScreen.tsx:71`/`217` are all stale now, as are the CSS
ones. Grep. Also still not mine and still there: the sixteen pre-existing prettier deviations
elsewhere in `app/`, and `KEYPAD_3D_DEVICE_PASS_PLAN.md` sitting modified in the working tree from
the previous plan, which Phase 6 already knows to deal with separately.

**Phase 3, 2026-07-28. One scrim instead of fifteen transitions. Done, measured and looked at in
Chrome, not on a phone.**

One file, `app/src/styles/index.css`, presentation only.

- **Both rack-focus rules deleted.** `.console-tray.is-busy .keypad-key:not(.is-lit):not(:active)`
  and `.console-tray.is-busy .qf-chip:not(:active)`, with the `translateZ(-6px)` recede and the
  `:not(:active)` guard that went with them. Their reduced-motion counterpart went too.
- **The scrim carries the whole dim, at 0.22.** `.console-tray.is-busy::before`, one element fading
  one property, unchanged otherwise.
- **The big rack-focus comment moved rather than died.** The design (nothing moves, why that beat
  shoving the neighbours aside, why the flag lives on the shared tray, why this is console-only) now
  sits above `.console-tray::before`, which is where the treatment lives. A four-line stub is left
  where the rules were, pointing at it, so nobody greps for the rack focus and concludes it was lost.
  The record that the blur came off on the driver's iPhone X, and must not go back, is folded in.

**Two orphans this deletion created, and I actioned both rather than leaving them.** Both are in the
rules the phase edits and were put there by the rack focus, so they are this phase's mess, not a
finding to raise:

- **`will-change: transform` off `.qf-chip`.** The plan asked for a decision and a reason. It is
  **removed**. The previous audit kept it explicitly because the chips receded on every keypress —
  that is exactly what this phase deletes, so all a chip animates now is its own `:active`
  press-scale. That is a permanently retained texture on each of four elements in exchange for a
  transition that fires when the chip itself is tapped, which is the same case that took the hint off
  `.swipe-surface`. **Nothing in the tray is pinned any more**; the whole stylesheet is down to one
  `will-change`, the scrim's.
- **The dead `opacity` transitions.** `.keypad-key` (base *and* the restated lit list) and `.qf-chip`
  each carried `opacity` in their transition lists. The only thing that ever changed a key's or a
  chip's opacity was the rack-focus dim, so all three entries were left describing a state those
  elements can no longer be in. Removed. `.keypad-key` is now `transform, color`; `.qf-chip` is
  `transform, box-shadow, background, color`. No behaviour rides on this — it is what makes the
  three-elements claim below true in the stylesheet and not merely true by accident.

**Measured, in desktop Chrome via Playwright, against a throwaway Vite harness that has since been
deleted** (`harness.html`, `src/harness.tsx`, `vite.harness.config.ts`, `dist-harness/`; `git status`
is clean of all four). The harness mounted the real `Keypad`, `QuickFares`, `AmountDisplay`,
`AmountRule`, `Segmented`, `PaymentToggle` and `Button` on the real `.console-tray` inside the real
`.today-frame`, with a tunable spacer standing in for the header and hero so the tray landed at
279px against the mockup's 288px — near enough that the keys are the right shape, which the previous
phases' harnesses were not.

- **Eighteen to three, counted off the DOM rather than asserted.** Every element and pseudo-element
  in the tray was snapshotted for `transform`, `opacity` and `colour` at rest and again 800ms into a
  press, and the ones that differ counted. **HEAD: 19. Now: 4.** The four are
  `console-tray::before`, `key[5]`, `key[5]::after` and `keypad-digit` — the scrim, the pressed key,
  its flood layer and its glyph. Nothing else in the tray moves. The mockup's own counter excludes
  the flood layer from both sides, which is where its 18 and 3 come from; the fifteen that went are
  exactly the eleven keys and the four chips.
- **The scrim reads 0.22 settled, in both themes** — identical to the mockup's FIX pane, measured the
  same way with the class held open by hand.
- **What a real tap actually reaches is 0.195, at 131ms, not 0.22.** The fade is `--duration-base`
  (220ms) and `LIT_MS` releases at 110ms, so a quick press turns round part way up the curve and is
  back at zero by ~350ms. That is not a defect and it is not a deviation: the mockup's FIX pane holds
  for the same 110ms on the same 220ms transition, so it does the same thing, and matching it is what
  the acceptance criterion asked for. Worth knowing because the number in the source is not the
  number on screen. (For scale: the old 0.12 peaked at about 0.107 the same way.)
- **Side by side against the mockup's FIX pane, dark and light: the same.** Shot at matched tray
  sizes. Nothing to separate them beyond the different quick-fare presets.
- **A/B against HEAD, matched in the same harness** (the deleted rules re-injected with
  `addStyleTag`, so the two frames differ in nothing else). **Dark: reads the same at a glance** —
  the pressed key is the bright subject and the pad has visibly stepped back; the difference is that
  the other digits are now full-opacity and full-size, so they are crisper, which is the same
  direction the blur removal went. **Light: the two are near-indistinguishable**, and the honest
  reason is that `opacity: 0.84` on near-white keys over a near-white tray was barely doing anything
  in light theme to begin with — this phase loses less there than the arithmetic suggests. Light
  separation is thin, but it is no thinner than it was; the flag Phase 2 of the device-pass plan
  raised is unchanged, not made worse.
- **Reduced motion is right:** scrim opacity `0` with `transition-property: none`, lit key
  `transform: none` at 61.47px against a 61.45px neighbour (no launch), digit `transform: none`,
  flood opacity still `1` so the press still reads, every other key and chip level and fully lit.
- **Confirmed in `dist/` after a clean build:** zero `.console-tray.is-busy .keypad-key` or
  `.qf-chip` rules; `.console-tray.is-busy:before{opacity:.22}` in the layered CSS and
  `{opacity:0}` inside `@media (prefers-reduced-motion:reduce)`, which now contains exactly two rules
  and names no deleted selector; `will-change` appears **once** in the whole stylesheet, down from
  two; `.keypad-key`'s transition is `transform, color`.

All four checks green from `app/`, zero warnings. **311 tests pass, none touched** — no test asserts
any of this, which is the point: a failure here would have meant something unintended moved.
`prettier --check` is clean on `index.css` (it was already, unlike `Keypad.tsx`).

**THE FINDING FOR PHASE 4, and it is the thing Phase 2 predicted.** Phase 2 asked whether the shorter
110ms busy window would let the tray pulse between digits now that the scrim is deeper. It does, and
here is the shape of it, sampled every frame while typing `1,2,5,0` at four speeds:

| Gap between digits | `is-busy` flips | Scrim peak | Lowest point between digits |
|---|---|---|---|
| 120ms | 2 (one rise, one clear) | 0.220 | — it never drops |
| 180ms | 8 | 0.217 | 0.095 |
| 260ms | 8 | 0.200 | 0.005 |
| 400ms | 8 | 0.205 | 0.000 |

Read it this way: **faster than the hold and it is rock steady** — one rise, one clear, exactly the
no-strobe behaviour the existing tests assert. Slower than the hold and the flag drops between every
digit, which it also did before this phase; what changed is that the tray now visibly breathes with
it instead of barely. At a realistic 180ms it ripples between roughly 0.10 and 0.22, which is a
breath rather than a flicker; by 260ms each digit is simply its own separate dim, which is arguably
the correct reading of a per-press cue rather than a bug. **I have not changed anything about it** —
Phase 4 owns the flag, is told to keep the no-strobe behaviour exactly, and the documented fix if it
is unwanted is a busy hold longer than the lit hold, not a shorter fade and not `LIT_MS` back at 190.
**Put it to the driver in Phase 5 as its own question:** typing a four-digit fare at his own speed,
does the pad shimmer?

**What this does NOT establish.** Nothing ran on either iPhone. Whether removing fifteen elements
from the frame of the tap is what he feels, and whether a single scrim still tells him which key he
hit at cradle distance with his thumb on it, are Phase 5's to answer. Desktop Chrome can say the
design survived and the elements are gone; it cannot say the phone is faster.

**Raised, not actioned.** The line numbers in this plan have drifted again — the scrim is now
`index.css:1548`, its busy rule `:1565`, `.qf-chip` `:1596`, the reduced-motion block `:2573`. Phase
4 should grep, as Phase 2 said. Also unchanged and still not mine: the `act(...)` warning in
`Keypad.test.tsx`, and the sixteen pre-existing prettier deviations elsewhere in `app/`.

**Phase 2, 2026-07-28. Fast attack, soft return. Done, measured in Chrome, not on a phone.**

What changed:

- Two tokens replace `--duration-launch`: `--duration-launch-up: 110ms` and
  `--duration-launch-down: 200ms`. `--ease-launch` is untouched and still carries the attack.
- The **return** lives on the base `.keypad-key` rule, at 200ms on `--ease-standard`. The **attack**
  lives on the `.is-lit, :active` rule, at 110ms on `--ease-launch`. A transition is read off the
  state being moved to, so coming back down is a move to the base rule — that is why round this way.
- The lit rule restates the whole `transition` list, not just the transform. The shorthand replaces
  the base list outright, so declaring only the transform would silently drop the opacity and colour
  transitions for the duration of the press. Opacity and colour are the base values verbatim; only
  the transform timing differs.
- `.keypad-digit` splits the same way, so the glyph is not still shrinking after the cap has settled.
- `LIT_MS` 190 → 110, matching the attack. Its job is to see the key all the way up; past that it
  adds nothing, and the 200ms return is still on screen after it.

**The plan's premise about the tokens did not hold, so read this.** Phase 2 says `--ease-launch` and
`--duration-launch` "are used elsewhere and must not move". `--duration-launch` was consumed by
exactly two rules, both keypad, both replaced here — nothing else in `app/src` referenced it, so
keeping it would have left a dead token. It is gone. `--ease-launch` genuinely is still in use and
was not touched. The mockups define their own copies and are unaffected.

Measured in desktop Chrome via Playwright, against a temporary Vite harness that has since been
deleted (`harness.html`, `harness.tsx`, `vite.harness.config.ts`, `dist-harness`):

- declared, off `getComputedStyle`: base transform `0.2s cubic-bezier(0.22, 0.61, 0.36, 1)`, lit
  transform `0.11s cubic-bezier(0.34, 1.56, 0.5, 1)`, and the same split on the digit. That is the
  right way round, which is the trap this phase names;
- the attack peaks at scale **1.2457 at ~49ms** and settles to **1.225 at 114ms** — the overshoot is
  intact and the resting pop is unchanged (1 + 4.5 × 0.05 = 1.225);
- the return settles at **185ms** and never dips below **1.0000** — sampled every frame, monotonic,
  so the key sinks home rather than springing down through the tray;
- a real `pointerdown` lights the key **6ms** in and clears `is-lit` at **123ms**;
- so **~310ms from lift to still**, against roughly 450 before, which is the number the mockup
  predicts;
- under `prefers-reduced-motion`, every transition on the key and the digit resolves to `none`,
  `transform` is `none` in both states, and the flood still lands at opacity 1.

All four checks green from `app/`, zero warnings. 311 tests pass. Four hold-timing assertions were
retuned to the new number with the assertions kept (`Keypad.test.tsx`), and the 190ms comment in
`TodayScreen.test.tsx` was corrected.

**What this does NOT establish.** Nothing was run on either iPhone. Whether 110ms of hold still reads
from the cradle, and whether the faster return makes the pop look flat, are judgements only Phase 5
can make — the geometry is unchanged, so what changed is how long he has to see it, not its shape.

**Raised, not actioned, and Phase 3 and 4 both need it.** The busy window narrowed from 190ms to
110ms. The tray's rack-focus flag is derived from `lit`, so digits typed more than 110ms apart now
drop the flag and take it back between them, where 190ms used to cover a fare typed at any plausible
speed. Nothing visibly strobed in the harness, but Phase 3 deepens the scrim from 0.12 to 0.22, which
makes any pulsation more visible, and Phase 4 owns the flag and is told to keep the no-strobe
behaviour exactly. If it does show up, the fix is a busy hold longer than the lit hold, which is a
Phase 4 decision and not a reason to put `LIT_MS` back. Worth a Phase 5 question of its own.

**Also noticed.** The line numbers quoted throughout this plan are stale and have drifted again with
this phase — the scrim, the rack-focus rules and the reduced-motion block are all findable by grep,
which is what Phase 3 should use rather than the numbers in its own text. `KEYPAD_3D_PLAN.md` and the
older mockups still quote 190ms and 260ms; they are the record of a shipped plan and were left alone.
The two pre-existing prettier deviations in `Keypad.tsx` are still there, confirmed unrelated by
diffing the file against prettier's own output — everything added here is clean.

**Phase 1, 2026-07-28. Start the press on touch-down. Done, not on a phone.**

What changed:

- `Keypad.tsx` fires the press from `onPointerDown`. The click still reaches the button but only
  fires a press when nothing pointed at it, which is the keyboard and VoiceOver. `isSyntheticClick`
  makes that call on two signals and needs both to say synthetic: `detail === 0` and a `pointerType`
  that is not touch, mouse or pen. One signal was not enough to bet on, because being wrong in the
  pointer direction enters every digit twice and no desktop check would show it.
- `.keypad-key` gains `cursor: pointer`, `touch-action: manipulation` and a transparent
  `-webkit-tap-highlight-color`. `.qf-chip` next door already had the first, which is some evidence
  for the diagnosis that the keys never got `:active` on iOS.

Two rules written down deliberately, per the phase:

- **The press commits to the key the finger LANDS on.** Lifting on a neighbour neither cancels it nor
  enters a second digit. Card machine behaviour, which is what this pad is.
- **A non-primary button does not press.** The guard is `event.button > 0`, not `!== 0`, because
  jsdom has no `PointerEvent` and hands the tests a bare `Event` with no `button` at all.

Verified in desktop Chrome via Playwright, against a temporary harness that has since been deleted:

- held with the mouse down, the key is still popped 750ms in, long past `LIT_MS` — so `:active`
  carries the hold — and drops back to `transform: none` on release;
- `onKey` fires within 50ms of pointer-down with no click at all;
- one emulated touch tap gives exactly one `onKey`, and a real tap's click there carries
  `detail: 1, pointerType: 'touch'`, which is both signals the guard reads;
- keyboard Enter and Space each fire once, and Tab still reaches the keys;
- under `prefers-reduced-motion`, the key does not move, the flood still lands, one press.

Both compact pads still save, on the existing tests rather than by eye: the trip edit sheet
(`TodayScreen.test.tsx`) and the Settings quick-fare editor (`SettingsGear.test.tsx`) type their
amounts through `userEvent.click`, which drives the whole pointer sequence, and both still pass
untouched.

All four checks green from `app/`, zero warnings. 311 tests pass. Tests updated: the `fireEvent.click`
presses became `fireEvent.pointerDown` (including the rack-focus one in `TodayScreen.test.tsx`), and
four new tests cover firing on the down-stroke, the land-on/lift-off rule, the right-click guard and
the keyboard path.

**What this does NOT establish.** Nothing was run on either iPhone. Chrome's touch emulation is not
WebKit, and the claim that iOS was not applying `:active` at all is still a guess — Phase 5 is what
can confirm the driver feels the difference.

**Raised, not actioned.** `Keypad.test.tsx` emits a React `act(...)` warning from
"lights one key at a time as presses follow each other". It is on `main` already, it predates this
work, and the suite passes. Left alone.

**Also noticed.** `npm run format:check` fails on 16 files on `main`, `Keypad.tsx` among them
(its `KeypadKey` union and the `navigator.vibrate` condition). Everything added in this phase is
prettier-clean; the pre-existing deviations were left untouched.

---

## The diagnosis

**Where the dead time comes from.** `Keypad.tsx:144` fires the press on `onClick`, so `is-lit` lands
after touchend. `:active` is meant to cover the down-stroke, but iOS Safari only applies it reliably
when the element has a directly bound touch handler or `cursor: pointer`. React binds at the root,
and `.keypad-key` (`index.css:1252`) sets neither. The likely truth is that there is no down-stroke
feedback at all on the phone. That is fixed dead time, which is why a fast phone feels it too.

**Where the sluggishness comes from.** `LIT_MS` is 190ms (`Keypad.tsx:42`) and `--duration-launch` is
260ms (`index.css:172`). The return reuses `--ease-launch`, an overshoot curve, so the key springs
back down through the tray. That is about 450ms of motion still running after the thumb has gone.

**Where the frame cost comes from.** The rack focus (`index.css:1612` to `1624`) fades and transforms
eleven keys and four chips on every press. With `will-change` correctly removed from the keys, Safari
promotes, rasterises and discards roughly fifteen layers inside the frame of the tap, in both
directions. On top of that, `setAmount`, `setLit` and `onBusyChange` rebuild the console three to
four times per digit (`TodayScreen.tsx:71`, `217` to `222`).

---

## What we know and what we are guessing

**Known, read off the code:** the press fires on click; the key sets no `touch-action` and no
`cursor: pointer`; the launch runs 260ms in both directions with an overshoot on the return; the lit
hold is 190ms; eighteen elements transition per press; three renders happen per digit;
`navigator.vibrate` (`Keypad.tsx:122`) is a silent no-op on every iPhone.

**Guessed:** that iOS is not applying `:active`, that this is what the driver is feeling, and how
much each of the four changes is worth on its own. The device profiles in the mockup are estimates
chosen to match his report. Nothing has been measured on either phone.

**Verification, which is different from the desktop.** Phases 1 to 4 change how the browser
composites and when it reacts. Desktop Chrome cannot reproduce iOS input or compositing behaviour,
which is exactly how PR #24 shipped looking fine. A green browser check proves you did not break the
desktop. Only Phase 5 can say the phone is fixed. Write hand-off notes accordingly: claim what you
verified, not what you inferred.

---

## Visual source of truth

`docs/keypad-latency-mockup.html`. Both phones there run the same launch, the same transform, the
same `--keypad-pop: 4.5` and the same gradients, lifted from `index.css`. The right-hand pane is the
target. The ladder toggles turn each of the four changes off so you can see what each one buys.

The device simulation in that page is estimates, not measurements, and it says so. Do not quote its
numbers as evidence in a PR body.

---

## Golden rules

- **The 3D does not change.** `--keypad-pop` stays at 4.5. No ring, no glow, no cast shadow, no halo.
- **No `will-change` on the keys.** Twelve pinned layers caused the iPhone X artifact.
- **Compositor only.** Transform and opacity. No `filter`, and no transitions on `background` or
  `box-shadow`.
- **One phase per chat.** Update the status table and hand-off notes before you stop.
- **All four checks from `app/`** before any push. Note that vitest must be run from `app/` and does
  not run in CI, so running it is on you.
- **Raise, do not action.** If you find something outside this plan, name it in the hand-off notes
  and leave it alone.

---

## Non-goals

- **The halo stays deleted.** It came off on the user's explicit call. Do not restore it.
- **Haptics.** `navigator.vibrate` does nothing on iOS and the only web route is the label and switch
  input trick, which is a hack. It is worth one experiment later, on its own. Not here.
- **The unlimited `transactions` subscription** (`app/src/data/transactions.ts:132`). It is the likely
  cause of slow launch, not of keypad stutter, and it belongs to `INCREMENTAL_PARSE_PLAN.md`.
- **The tab bar backdrop blur.** Already cut to 10px. Leave it.
- **The popped top-row key overlapping the amount.** Open since #24, never complained about. Do not
  fix it without asking.

---

## Phase 1: Start the press on touch-down

**Goal.** The key lights the instant the thumb lands, not when it lifts.

**What changes.** The press fires on pointer down instead of click. The key gains
`touch-action: manipulation`, `cursor: pointer` and a transparent tap highlight, so Safari stops
hesitating and stops painting its own grey box.

**Files.** `app/src/ui/Keypad.tsx`, `app/src/styles/index.css`, `app/src/ui/Keypad.test.tsx`.

**Watch out for.**

- **Keyboard access must survive.** Enter and Space reach the key through the click handler today. Do
  not lose them, and do not let a pointer press fire twice.
- **Decide what happens when the finger lands on one key and lifts on another,** and write the rule
  down. Firing on the way down is what a card machine does, which is what we want, but say so
  deliberately rather than inheriting it by accident.
- **The tests use both `userEvent.click` and `fireEvent.click`.** The `fireEvent` ones will stop
  working. Update them, do not delete them. The test that asserts exactly one `onKey` per press is
  the important one and must still pass.
- **The two compact pads share this component,** so the trip editor and the Settings quick-fare
  editor get the same behaviour. Check both still save.

**Acceptance criteria.**

- Held down in a browser, the key lights and stays lit until release.
- Keyboard entry still works.
- One `onKey` per press, no double fire.
- Reduced motion still behaves.
- All four checks green from `app/`, zero warnings.

---

## Phase 2: Fast attack, soft return

**Goal.** The press is over quickly instead of floating back down.

**What changes.** The rise and the fall get separate timings. Up is roughly 110ms and keeps the
overshoot, which is what makes the key read as thrown rather than eased. Down is roughly 200ms on the
standard ease with no overshoot. The lit hold drops from 190ms to match the attack.

**Files.** `app/src/styles/index.css`, `app/src/ui/Keypad.tsx`, `app/src/ui/Keypad.test.tsx`.

**Watch out for.**

- **Add new tokens rather than retuning the shared ones.** `--ease-launch` and `--duration-launch`
  are used elsewhere and must not move.
- **The down timing lives on the base rule and the up timing on the lit rule.** The wrong way round
  gives a slow rise and a fast snap back, which is worse than what we have now.
- **The reduced-motion block (`index.css:2543`) must still kill both.**
- **The lit-hold test asserts the 190ms behaviour.** Update it to the new number, keep the assertion.
- **The compact pads inherit the timing.** Check the edit sheet still feels right close up.

**Acceptance criteria.**

- Motion still running after release is about 310ms, matching the mockup.
- The pop still reads as a pop. If it now looks flat, say so in the notes rather than quietly
  raising the pop.
- Reduced motion snaps with no jolt.
- All four checks green from `app/`.

---

## Phase 3: One scrim instead of fifteen transitions

**Goal.** The same rack focus, at one fifteenth of the cost.

**What changes.** Delete the two rack-focus rules (`index.css:1612` to `1624`) which fade and
transform eleven keys and four chips. The tray scrim that carries the dim already exists at
`.console-tray::before` (`index.css:1464`), is already one element and already has
`will-change: opacity`. Deepen it from 0.12 to roughly 0.22 so it carries the whole dim on its own.

The `translateZ(-6px)` recede on the other keys goes with the rules. It is sub-pixel at that scale,
so nothing visible is lost.

**Files.** `app/src/styles/index.css` only.

**Watch out for.**

- **The reduced-motion block at `index.css:2572` names the deleted selectors.** Clean it up. Keep the
  scrim at zero under reduced motion, which preserves today's intent that the pad stays level and
  fully lit.
- **`will-change: transform` on `.qf-chip` (`index.css:1537`)** now serves only the `:active` press.
  The previous plan already named it as the safe next thing to remove. Decide, and record why.
- **Check the dim still reads at cradle distance in both themes.** The scrim covers the tray only,
  which is already true today, so nothing outside the tray will dim.

**Acceptance criteria.**

- Elements transitioned per press drops from eighteen to three.
- Side by side against the mockup, the dim reads the same at a glance, in both themes.
- Reduced motion unchanged in behaviour.
- All four checks green from `app/`.

---

## Phase 4: Stop re-rendering the console on every digit

**Goal.** A keypress touches one piece of state, the amount, and nothing else.

**What changes.** The lit key and the busy flag stop being React state and become classes applied
directly. Today `setLit` re-renders all twelve keys and `onBusyChange` re-renders the whole Today
screen, twice per press, landing on top of the animation.

**Files.** `app/src/ui/Keypad.tsx`, `app/src/features/trips/TodayScreen.tsx`, and their tests.

**Watch out for.**

- **The busy flag has to reach the tray,** which is the parent of both the keypad and the quick
  fares. Pick one owner, and write down which and why.
- **Fast typing must not strobe the tray.** Today the flag is derived from `lit` on purpose, so a
  press on the next key restarts one timer and the flag never drops out between digits. Keep that
  behaviour exactly.
- **Timer cleanup on unmount must survive.**
- **The accent, the compact flag and the reduced-motion path must all still work.**
- **The tests read `is-lit` off the DOM,** which still works, but some may depend on a React render
  happening. Check rather than assume.

**Acceptance criteria.**

- One render per digit.
- The tray flag behaves identically when a four-digit fare is typed at speed.
- All existing keypad and Today tests pass, updated where they asserted the old mechanism.
- All four checks green from `app/`.

---

## Phase 5: The device pass (MERGE GATE)

**Goal.** Establish on the driver's own phones that this worked. This is the gate PR #24 skipped.

**Getting the build onto the phone.** Firebase CLI is not installed locally and interactive login is
not available. The only route is the preview channel, which is triggered by opening a pull request.
So this phase pushes the branch and opens the PR as a draft. That is delivery, not paperwork. Phase 6
still owns the real commit hygiene and the PR body.

**Ask each question separately and record each answer.** Last time a single global verdict was
accepted in place of eight answers, and three of them are still formally open. Do not repeat that.

1. Does the key light while his thumb is still down, before he lifts it?
2. On the iPhone 13 Pro, does it now feel instant?
3. On the iPhone X, is it acceptable in normal use?
4. Does the key still read as popping out, or does the faster return make it look flat?
5. With the dim now carried by the scrim, can he still tell which key he pressed?
6. Does anything else on the Today tab feel worse than before?

**The iPhone X is the arbiter.** The 13 Pro is the second opinion. Record which phone gave which
answer.

**If it fails, in this order, and do not improvise a fifth option.** Lengthen the attack slightly if
the pop now looks flat. Deepen the scrim if he cannot tell which key he pressed. Lower
`--keypad-pop`, which is one token in one place, if the pop is too much at cradle distance. If it is
still slow after all four changes, stop and report, because the next suspect is launch cost and that
belongs to `INCREMENTAL_PARSE_PLAN.md`, not here.

**Acceptance criteria.** Six recorded answers, each attributed to a named device. Anything not
answered is written down as still open, not as passed.

---

## Phase 6: Commit and PR

**Goal.** Ship it, and leave an honest record.

**Style, and it is a requirement of this phase.** UK English, no em-dashes, succinct, plain English.
That applies to the commit messages and the PR body.

**Before branching.** `origin/main` is stale locally. Fetch first. PR #25 is already merged, so branch
from an up-to-date `origin/main`.

**A loose end that is not ours.** `KEYPAD_3D_DEVICE_PASS_PLAN.md` has uncommitted changes left over
from the previous plan, whose PR is already merged. Deal with it separately and deliberately. Do not
bundle it into this branch without saying so.

**What to do.**

- Stage only the files this plan touched, plus this document and `docs/keypad-latency-mockup.html`.
  The untracked screenshots, `daily_log.csv`, the migration scripts, the batch files and
  `docs/sound-effects-mockup.html` all stay out.
- Confirm `app/.env` and `migration/serviceAccountKey.json` are ignored. Grep the staged diff for
  key, token, password and credential patterns.
- Run all four checks from `app/` immediately before pushing. All green, zero warnings.
- Open the PR against `main`. The body says what changed, what was measured and what was judged, and
  states plainly that the device gate is met, with the recorded answers from Phase 5.
- Add the pointer line to `MEMORY.md`.
- Mark this plan complete and move the `→ CURRENT` marker off the table.

**Acceptance criteria.** CI green. PR body reflects what was actually verified on which phone.
`MEMORY.md` updated. No unrelated files in the diff.
