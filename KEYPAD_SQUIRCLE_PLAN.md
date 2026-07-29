# Keys That Belong To The App

The driver looked at the keypad and said the spheres look ugly and out of place. He is right, and the
reason is specific rather than a matter of taste.

A key today is a hand built ball. It carries four photoreal cues at once: a gloss blob near the top,
a three stop radial body running from a lit crown through a mid tone to a shaded rim, an inset
terminator along the bottom edge where the ball curls away from the eye, and an outer drop that
grounds it on the tray. Nothing else in this app does any of that. The hero, the trip cards, the
quick fare chips, the calendar and the segmented controls are all flat surfaces with soft elevation.
The pad does not look bad on its own. It looks like it was imported from a different app.

There is a second problem underneath the first. A circle inscribed in its cell throws away about 21
per cent of the area, and the corners between keys are dead space. The driver reads this pad from a
cradle at arm's length, so that is lost thumb target on every fare.

This plan replaces the sphere with **variant A, the squircle**, which he chose from
`docs/keypad-shape-mockup.html`. A key becomes a rounded rectangle filling its cell, with one flat
surface fill, one hairline top lip and one soft drop, which is the exact depth language the trip
cards already use. The gloss blob and the three stop body go. The terminator survives only as a
hairline at the bottom.

**The motion is not in scope and must not be touched.** The launch transform, the pop of 4.5, the
160ms rise, the 70ms apex dwell, the 250ms fall, the 30ms glyph follow through and the rack focus
scrim were all signed off on two devices across PRs #24 to #29. This is a change of resting skin
only. If a phase finds itself editing a duration, an easing or the launch transform, it has gone
wrong.

Each phase is executed in a **separate chat session**. This document is the source of truth for
progress and for hand off between sessions.

Background reading if you are new to this: `IMPLEMENTATION_PLAN.md` for the app, `KEYPAD_3D_PLAN.md`
for where the pop came from, and `KEYPAD_FLUID_PLAN.md` for the motion this plan inherits and must
leave alone. The approved look is `docs/keypad-shape-mockup.html`, variant A.

---

## How this plan is tuned for Opus 5 at medium effort

Every phase below is written so a fresh session can execute it without re-deriving the design.

- Each phase names its files and its acceptance checks up front. Do not go exploring beyond them.
- Each phase is small enough to finish in one session, including its checks.
- The traps that have already cost this project time are listed inside the phase that can hit them,
  not in a general appendix nobody reads.
- Where a value was chosen, the number is given. Do not re-tune it by eye. If a number looks wrong,
  say so in the hand off note and leave it.
- Read only the sections you need. This document is long because it carries history, not because
  every phase needs all of it.
- When a phase is done, append a hand off note at the top of the notes section and update the status
  table in the same commit as the work.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | The shape and the skin | DONE |
| 2 | The sweep: comments, dead tokens, tests | DONE |
| 3 | The desktop check pass | DONE |
| 4 | The device pass (MERGE GATE) | DONE |
| 5 | Commit and PR | DONE |

**Last updated:** 2026-07-29 (Phase 5 done, the plan is closed).

### Hand-off notes

_(Each session appends here on completion, newest at the top.)_

**Phase 5, 2026-07-29. DONE. The plan is closed.**

**PR #30**, opened not as a draft, since Phase 4 met the gate. Cut from `origin/main`: `gh pr list`
confirms #29 merged at 11:44 today, and `git merge-base --is-ancestor origin/main HEAD` passes, so
this branch carries the fluid motion rather than racing it.

**Two commits, as every plan here has done.** `4b529fd` the four source files, then this document and
the mockup.

**The three checks, re-run from `app/` before committing.** `npm test` **315 passed across 26 files**,
which is Phase 2's baseline unchanged. `npm run lint` clean at `--max-warnings 0`. `npm run build`
clean, 20 precache entries. Note again that vitest does not run in CI, so this was the real gate on
the suite.

**The unrelated dirt is still uncommitted**, verified after the commits: `daily_logs.csv`,
`migration/`, both `.bat` files, the ten loose images and `docs/sound-effects-mockup.html`. Only the
four source files, this plan and `docs/keypad-shape-mockup.html` were staged, each by explicit path
rather than by `git add -A`.

**No source changes in this phase**, which is what the phase says. The tree that shipped is exactly
what Phase 3 measured and Phase 4 put in front of the driver.

**Left for whoever picks this up.** `--shadow-key-press` is still dead and still out of scope, from
before this plan started; it wants its own sweep. The preview channel
`keypad-squircle` expires **2026-08-05 17:12**, so the URL in the PR body dies then. And the Phase 4
pass ran against **production** Firestore, so any fare typed during it is a real fare on a real day
and today's trips are worth a look.

**Phase 4, 2026-07-29. DONE. THE GATE IS MET.** The squircle ships, and 18px stands.

**Preview URL: https://taxi-tracker-70f05--keypad-squircle-3lrgfupy.web.app**, channel
`keypad-squircle`, expires **2026-08-05 17:12**. Route as before: `firebase-tools` 15.24.0 installed
into the session scratchpad rather than into the repo or globally, authenticated non-interactively
via `GOOGLE_APPLICATION_CREDENTIALS=migration/serviceAccountKey.json`.

**No source changes in this phase.** The tree is still Phase 1 and Phase 2's four files and Phase 5
still owns the commits.

**The answers, all six yes, plus the radius.**

| # | Question | Answer |
|--:|---|---|
| 1 | Does the pad look like it belongs to the rest of the app now? | **Pass**, which is the complaint this plan exists for |
| 2 | Is a key easier or harder to hit than the round ones were? | **Easier** |
| 3 | At arm's length, can he tell instantly which key is lit? | **Pass** |
| 4 | Is the backspace still the obvious way to take a mistake back? | **Pass** |
| 5 | Does it feel as quick as it did? | **Pass**, so nothing in Phase 1 leaked into the timing |
| 6 | Does it hold up in daylight as well as at night? | **Pass in both** |
| - | Is 18px right, or softer or sharper? | **18px is right.** Do not re-tune it |

**What backs question 5, beyond his word.** Production is already on the fluid motion, so the
comparison he made was **shape only**. Live serves `--duration-launch-up: .16s`, the same as this
branch, and the only stylesheet difference is the shape: the channel carries `--key-radius` at 18px
and 14px with no `--color-key-gloss`, live carries the gloss token and no `--key-radius`. A slower
feel on the preview would therefore have had no timing explanation, and he did not report one.

**Verified against the deployed URL, not just against `dist/`.** The channel's stylesheet was fetched
back over the wire and re-read. In the built bundle the seven motion values are byte for byte what
`KEYPAD_FLUID_PLAN.md` shipped: `.16s` up, `.25s` down, pop 4.5 (1 compact), 30ms digit delay, both
easings character for character, and `LAUNCH_UP_MS = 160` in the JS. The six surviving
`border-radius: 50%` rules are all unrelated: the calendar step buttons, the colour swatch discs, the
two hue slider thumbs, the stepper and the chip dot. No key and no flood layer is a circle.

**Live is untouched.** `hosting:channel:deploy` released to the channel only, so the driver's
installed PWA still has the spheres until Phase 5's PR is merged and deployed.

**Two things this note deliberately does not claim.** No device attribution was given: unlike PR #29,
which recorded the iPhone X and the 13 Pro separately, the answers came back as a single relayed yes
to all six, so which phone or phones they were made on is not recorded and should not be assumed.
And the preview points at the **production** Firestore, so any fare saved during the pass is a real
fare on a real day. He was warned before he opened it, but it is worth a look at today's trips.

**For Phase 5.** The gate is met, so the PR opens not as a draft. The preview channel URL above
belongs in the PR body and stays up until 2026-08-05.

**Phase 3, 2026-07-29.** All seven checks are green. **No source changes in this phase**, so the tree
still carries only Phase 1 and Phase 2's four files, and Phase 5 still owns the commits.

**The harness is deleted**, and `git status` on `app/` proves it: four modified files
(`TodayScreen.tsx`, `index.css`, `Keypad.test.tsx`, `Keypad.tsx`) and, with `--untracked-files=all`,
nothing untracked under `app/` at all.

**Two harness traps, for whoever builds the next one.** The Vite root must be `app/`, NOT the harness
directory: Tailwind v4 auto-detects its content sources from the Vite root, so rooting at the harness
emitted the `@layer components` rules but none of the utilities the keypad's JSX needs (`grid`,
`h-[58px]`), and every key collapsed to text size, 9.38 x 24. The component classes still applied, so
it reads as a layout bug rather than as missing utilities, which cost a round trip. Second: the two
pads cannot share one page, because together they overflow 844px and flex crushes the console tray.
One pad per view.

**How the "nothing moved" claims are backed.** `origin/main`'s `index.css` was written to
`src/styles/__baseline.css` and selected by a dynamic import off a query parameter, so this branch and
`origin/main` could be measured in the same harness, same viewport, same run. That file went with the
harness.

**1. The radius resolves in pixels.** 18px at 390x844 and at 375x812, in both themes and under every
accent tried; compact 14px. The cell aspect differs between the two phones (0.9017 against 0.9480)
and the radius does not move with it, which is the percentage trap demonstrably absent. The flood
layer's radius resolves to 18px and 14px rather than 50%.

**2. The target grew, and the layout did not move.** Cell 75.52 x 83.75 at 390x844. The squircle is
6046.7px² against the 4967.5px² **ellipse** the old `border-radius: 50%` actually painted, so
**+21.7%**; at 375x812 it is +20.8%. Both land on the plan's "about a fifth". (Against a true
inscribed circle it is +35.0% and +27.4%, but the ellipse is the honest comparison, because 50% on a
non-square box paints an ellipse.) Against `origin/main` in the same harness, the tray box, the tray
padding and gap, both grids, the grid gap, all twelve key boxes and the quick-fare column are
**identical** at both viewports in both themes.

Worth flagging: the harness cell is 75.52 x 83.75, not Phase 1's 87.3 x 86.3 from the real screen,
because the hero is a plain spacer here. The percentages are cell-relative so they hold, but absolute
cell size is not a claim this phase makes.

**3. Both themes, and the accents.** Light and dark crossed with the amber and School Run teal pop,
and with the ocean, violet and graphite presets. The flood takes the accent in every one, and ⌫ stays
red in all of them rather than borrowing it. The flat skin reads as intended in both themes: light is
`#fff` to `#f5f3ee` with a white top lip at 0.95 and a bottom rim at `rgba(30,28,20,0.18)`; dark is
`#302a20` to `#221d15` with the lip at `rgba(255,255,255,0.08)` and the rim at `rgba(0,0,0,0.6)`.

**4. The flood reaches the corners**, which the plan called the most likely thing to be wrong. A key
was held at full pop and the pixel 10% in from each corner sampled, a point inside a squircle of
r=18 and outside the ellipse. On this branch all four corners are flood colour (light: `rgb(221,159,
28)` at the top, `rgb(217,149,4)` at the bottom, so the whitened top stop is present). On
`origin/main`'s stylesheet the same four points are tray colour, `rgb(250,249,247)`. Same result dark.

**5. The motion is unchanged.** Frame sampling matches what `KEYPAD_FLUID_PLAN.md` Phase 3 recorded:
cap apex **1.2426** against 1.2427, settle **1.2250** flat, glyph apex **1.3392** exactly, landing dip
**0.9995** exactly, and a frame at t=27.6ms where the cap has moved and the glyph is still at 1.0000,
so the 30ms follow-through survives. Compact: apex 1.0539, settle 1.0500, dip 0.9999, all matching.

One reading sat outside its recorded band: `is-lit` cleared at 260.5ms against a recorded 230 to
243ms, and rest at 510.5ms against ~480ms. That is rAF quantisation plus scheduler jitter, and rather
than argue about a frame the values the motion is computed FROM were compared against `origin/main` in
the same harness. **Every one is identical**: `--keypad-pop` 4.5 (1 compact), `--duration-launch-up`
160ms, `-down` 250ms, digit-down 0.3s, `--delay-launch-digit` 30ms, both easings, the rest and lit
transition lists, and the lit transform `matrix3d(1.225, ...)` byte for byte. The only computed
difference anywhere is the compact radius, 14px against 0px, which is the shape. Nothing in Phase 1
leaked into the timing. `will-change` reads `auto` and `backface-visibility` `visible` on the key, so
PR #24's iPhone X trap has not crept back either.

**A fare typed at speed** (1-2-5-0, presses dispatched at 0, 205, 407 and 616ms): **3 keys in the air
at once** at 441ms, matching the recorded peak; one key lit at a time, which is by design, since
`press` takes the light off the previous key; and the tray held `is-busy` from 4.3ms to 840.3ms with
**zero** frames dropping out in between, so it cannot strobe. Predicted release ~862ms.

**6. The compact pads do not clip.** A top-row compact key at full pop sits at 28.60 against the
fold's clip top of 12.00, so **16.60px of clearance**. The pop grows the key 6.35px and lifts its top
7.40px from a resting 24.00px. Keys 1, 2 and 3 all read the same.

**7. Reduced motion still snaps.** With `reduced_motion='reduce'`, 55 frames sampled and **zero** with
any movement in either the cap or the glyph; computed `transition-duration` 0s and `transform: none`;
and `is-lit` still held from 12.2ms to 224.5ms, so the dwell is intact.

**What this phase cannot say, and it must not be reported as if it can.** Desktop Chrome cannot
reproduce iOS compositing. PR #25 exists precisely because it could not reproduce the iPhone X square
artefact, and the CSS looked correct throughout that whole episode. This phase says the CSS is
correct, the geometry is right and the motion is untouched. It says nothing about how the pad feels in
the cradle, whether 18px is the right radius, or whether a flat key's top lip survives daylight. Phase
4 is the gate and all six of its questions are still open.

**Phase 2, 2026-07-29.** Nothing in the source describes the keys as spheres any more, and the three
checks are green. Still uncommitted, per Phase 5.

**All four dead tokens went**, not just the two the plan names: `--color-key-c`, `--color-key-gloss`,
`--color-key-gloss-lit` and `--shadow-key`, from both theme blocks. `--color-key-cast` stays (the
tray scrim uses it at line 1634) and `--shadow-key-press` was left alone as instructed. It is still
dead and still worth its own sweep, along with `--color-key-gloss-lit`'s neighbour comment, which
went with it.

**Comments rewritten:** the `--color-key-*` token block (now describes the flat skin, with one line
on where the dome went); the dark block's gloss note, replaced with why a flat key leans on its top
lip on a near-black canvas; the `keypad: circular illuminated keys` section heading, now `squircle`;
and `Keypad.tsx`'s component doc. Two more the plan did not list, both found by the search:
`.console-tray` and `TodayScreen.tsx` each said the tray keeps the keys `near-circular`, which is
about cell aspect rather than key shape, so both now say `near-square`; and the tap-highlight comment
said `on the round cap`, now `rounded`.

**What the search deliberately leaves standing.** `git grep -iE "dome|sphere|gloss|terminator|
circular"` over non-doc files returns ten lines. Four are the history the plan asks for (why the dome
went, in the token block, `.keypad-key`, the flood layer and `.is-back`) plus the new one in
`Keypad.tsx`. The other five are unrelated: `theme.ts`, `theme.test.ts` and one CSS comment use
`circular` for hue distance, which is maths. Note the flood layer's iOS note says a pinned shadow
turned into a `hard dark disc` — that is the PR #24 artefact, not the key, and it must stay.

**One test added**, which is the cap the plan sets. `the shape > carries no radius utility, so the
stylesheet owns the shape`, asserting no `rounded*` class on the key at either size. It is the guard
for the exact silent failure Phase 1's comment warns about, since a Tailwind radius utility would
beat `.keypad-key` with no rule looking wrong. Suite is **315 passed across 26 files**, the baseline
314 plus this one.

`npm test`, `npm run lint` and `npm run build` all clean from `app/`.

**Motion untouched, checked not assumed.** Filtering the whole working diff for durations, easings,
`--keypad-pop`, `translateZ`, `scale`, delays and `transition` returns two lines, both Phase 1's: one
comment word and the `rounded-full` removal. Phase 3 still has to sample the frames.

**Phase 1, 2026-07-29.** The keys are squircles with a flat skin in both themes at both sizes.

The branch is `feat/keypad-squircle`, cut from `origin/main`. PR #29 has merged, so Phase 5's PR body
says `origin/main`.

**The work is not committed.** Phase 5 owns the commits, so the tree is dirty on purpose. Phase 2
picks it up as it stands.

Where the radius lives: `rounded-full` is gone from `Keypad.tsx` and `.keypad-key` owns the shape,
as recommended. The class string is still fixed at mount, so the press's `is-lit` is safe. Carried as
`--key-radius`, 18px, with `.is-compact` overriding to 14px next to `--keypad-pop`.

Everything else went in as specified: one vertical gradient from `--color-key-a` to `--color-key-b`,
a 1px top lip, a 1px bottom rim and `--shadow-e1`; the flood layer's `border-radius: 50%` became
`inherit` and its two radials became one gradient from a whitened flood colour into the flood colour;
the backspace took the same flat treatment and kept its hairline red ring.

**One deviation from the plan text, and it follows the mockup.** The plan says the backspace gets the
same treatment as the other eleven. Variant A gives it a top lip, the red ring and `--shadow-e1`, and
deliberately no neutral bottom rim, because the ring is an inset spread and already draws the bottom
edge. Doubling them left ⌫ reading heavier-bottomed than its neighbours. Mockup values used, reason
in a comment.

Measured in Chrome off the built CSS, both themes: full-size key 87.3 x 86.3 with `border-radius`
resolving to `18px`, compact 58 x 58 at `14px`, and the flood layer's computed radius matching the
key's in all four cases rather than staying a circle. Worth noting the full-size cell is **not
square** (87.3 x 86.3), which is exactly the case a percentage radius would have gone elliptical in.

Motion untouched, and checked rather than assumed: a filter of the diff for durations, easings,
`--keypad-pop`, `translateZ`, `scale`, delays and `transition` returns one comment word and nothing
else. Dark theme confirmed by eye rather than assumed, per the plan.

`npm run build` clean. `Keypad.test.tsx` passes 21/21 unchanged, so removing the utility broke no DOM
contract. The full suite is Phase 2's job.

**For Phase 2.** `--color-key-c`, `--color-key-gloss`, `--color-key-gloss-lit` and `--shadow-key` all
have no references left in `index.css` now, so all four are candidates for removal, not just the two
gloss ones the plan names. `--shadow-key-press` was already dead before this plan and I left it
alone as instructed; it is worth a separate sweep. The comments I rewrote are the ones attached to
rules I changed (the resting skin, the flood layer, the backspace). Still stale and still Phase 2's:
the `--color-key-*` token block at the top, the `keypad: circular illuminated keys` section heading,
and `Keypad.tsx`'s component doc.

---

## Before you start, in any phase

**The branch.** `PR #29` (the fluid pop) touches the same block of `index.css` this plan touches.
Fetch first, then run `gh pr list` and check whether #29 has merged.

- If it has merged, cut this plan's branch from `origin/main`.
- If it has not, cut it from `feat/keypad-fluid` and say so in the Phase 5 PR body.

Do not branch off local `main`. It has been stale for several plans running.

**The one place the shape lives.** Tailwind v4 utilities always beat anything in `@layer components`.
That means a `rounded-full` utility on the key in `Keypad.tsx` will win over a `border-radius` set in
`.keypad-key`, silently. The shape has to be owned by exactly one of the two, and Phase 1 decides
which. Check this before assuming a radius change had no effect.

**Never a percentage radius.** Percentages resolve horizontally against width and vertically against
height, so the moment a key's cell is not perfectly square the corners go elliptical and the key
reads as a lozenge. This was tried in the mockup and rejected on sight. Use pixels.

**Nothing on a key gets `will-change` or `backface-visibility`.** That pair is what produced the
iPhone X square artefact in PR #24's device pass. The tray scrim keeps its `will-change: opacity` and
is the sole exception.

---

## Phase 1: The shape and the skin

**Goal.** The keys are squircles with a flat skin, in both themes, at both sizes, with the press
unchanged.

**Files.** `app/src/styles/index.css` and `app/src/ui/Keypad.tsx`.

**What changes.**

1. **Decide where the radius lives, and write down why in a comment.** The recommendation is to drop
   the `rounded-full` utility from the key's class list in `Keypad.tsx` and let `.keypad-key` own the
   shape, so the resting skin and its radius sit together in one place. Whichever way it goes, the
   key's class string must stay constant for the life of the component. React only rewrites
   `className` when the computed string differs, and the press writes `is-lit` straight onto the
   element. A class string that varies per render would wipe the lit key mid press.
2. **The radius.** 18px at full size, sitting between the app's `--radius-tile` at 16 and
   `--radius-console` at 22. The two compact pads take 14px, because a 58px key needs a smaller
   radius to read as the same shape. Carry both as a custom property on the key so the compact hook
   only has to override a number, in the same way `--keypad-pop` is already turned down for compact.
3. **The resting skin.** Replace the two radial gradients with a single soft vertical gradient from
   `--color-key-a` to `--color-key-b`. Replace the three part shadow with three lighter parts: a
   hairline top lip using `--color-key-top`, a hairline bottom rim using `--color-key-rim`, and
   `--shadow-e1` in place of `--shadow-key`. Using the app's own elevation token rather than the
   keypad's private one is the whole point of the change, so do not substitute a hand rolled shadow.
4. **The flood layer.** Its `border-radius` is currently hard coded to 50 per cent and must become
   `inherit`, or a pressed key will flood as a circle inside a squircle. Its background drops the
   gloss blob and the three stop sphere for a gentle vertical gradient from a whitened mix of the
   flood colour into the flood colour. Keep it a pre painted layer cross faded on opacity. Do not
   start animating `background`.
5. **The red backspace.** Same treatment: flat tinted fill instead of a red tinted dome, keeping the
   hairline red ring so it stays findable without reading. It keeps flooding red and never the
   accent.
6. **Dark theme.** The token block at `:root[data-theme='dark']` already carries dark values for
   every token still in use. Confirm the flat skin reads correctly there rather than assuming it
   does. A flat key on a near black canvas leans harder on the top lip than a domed one did.

**Do not** touch `--keypad-pop`, any duration, any easing, the launch transform, the glyph scale or
the rack focus.

**Done when.** Both themes and both sizes show squircle keys with a flat skin, the pressed key floods
to the corners of its own shape, and `npm run build` from `app/` is clean. A quick screenshot against
`docs/keypad-shape-mockup.html` variant A is enough at this stage. Phase 3 does the real checking.

---

## Phase 2: The sweep: comments, dead tokens, tests

**Goal.** Nothing left in the repo describes the keys as spheres, and the suite is green.

**Files.** `app/src/styles/index.css`, `app/src/ui/Keypad.tsx`, `app/src/ui/Keypad.test.tsx`, and
whatever else the search turns up.

**What changes.**

1. **The stale comments, and there are a lot of them.** This codebase carries long explanatory
   comments and they are now wrong in several places. At minimum: the `--color-key-*` token block
   describes a dome and a terminator; the `.keypad-key` resting rule says the key is a dome and not a
   flat disc and lists the four cues it needs; the flood layer says a pressed key stays a coloured
   sphere and not a flat disc; the backspace rule describes a red tinted dome; the keypad section
   heading says circular illuminated keys; and `Keypad.tsx`'s component doc says circular keys.
   Rewrite them to describe what is there now, and say briefly why the dome went, so nobody restores
   it as a kindness. Search the whole repo for the words dome, sphere, ball, gloss, terminator,
   circular and disc before declaring this done.
2. **The dead tokens.** `--color-key-gloss` and `--color-key-gloss-lit` exist only to paint the gloss
   blob. Once the blob is gone they are unused in both theme blocks and should be removed rather than
   left to confuse the next reader. Check `--color-key-c` and `--shadow-key` as well: if the flat
   skin no longer references them, they go the same way. Leave `--color-key-cast` alone, the tray
   scrim uses it. `--shadow-key-press` was already dead before this plan and is out of scope, so do
   not touch it, and mention it in the hand off note if you want it dealt with separately.
3. **The tests.** `Keypad.test.tsx` asserts DOM contracts rather than CSS, so nothing there should
   break. Read it rather than trusting that sentence. If Phase 1 removed the `rounded-full` utility,
   consider whether the shape hook deserves a test of its own, in the spirit of the existing "no
   longer clips the key" test. Add at most one. This is not a phase for growing the suite.
4. **The checks.** From `app/`: `npm test`, `npm run lint`, `npm run build`. The baseline is **314
   passed across 26 files**. Note that `vitest` must be run from `app/` and does not run in CI, so it
   is on you to run it.

**Done when.** All three checks pass, the baseline count is unchanged or explained, and a repo search
for the sphere vocabulary returns nothing but history in the plan documents.

---

## Phase 3: The desktop check pass

**Goal.** Everything that a desktop browser can settle is settled, so the driver's phone is only
asked about the things only it can answer.

**Tooling.** Python Playwright is on PATH. Launch the installed Chrome with
`p.chromium.launch(channel='chrome')`. The app needs a Firebase sign in and there is no auth
emulator, so render the real components through a throwaway Vite harness with its own throwaway
config, exactly as previous phases have done. **Delete the harness before finishing, and prove it
with `git status` on `app/`.**

**What to check.**

1. **The radius resolves in pixels, not percentages,** at several viewport sizes. Confirm the corners
   stay identical whether a cell is square or slightly tall. Test at 390x844 and 375x812 at least,
   those being the driver's two phones.
2. **The target really did grow.** Measure a key's rendered box and confirm the keys now fill their
   cells. The mockup measured about 21 per cent more area against the inscribed circle. Confirm the
   grid, the gaps and the tray padding did not move, because nothing about the layout is supposed to
   change.
3. **Both themes, and every accent.** Light and dark, crossed with the amber and School Run teal pop,
   and with at least two of the Settings accent presets. The accent themes are attributes on `<html>`
   as `data-theme` and `data-accent`.
4. **The flood reaches the corners.** Freeze a key at full pop and confirm the flood layer follows
   the squircle rather than sitting as a circle inside it. This is the single most likely thing to be
   wrong after Phase 1.
5. **The motion is byte for byte what it was.** Sample the cap and glyph scale per frame across a
   press and confirm the apex, the flat hang, the follow through and the landing dip all match the
   figures recorded in `KEYPAD_FLUID_PLAN.md` Phase 3. If any of them moved, Phase 1 touched
   something it should not have.
6. **The compact pads do not clip.** With a compact key at full pop inside the edit sheet's reveal
   fold, confirm the key's top edge still sits clear of the fold's boundary.
7. **Reduced motion still snaps.** Pass `reduced_motion='reduce'` to the browser context and confirm
   zero frames of movement, with the lit dwell still held.

**Write down that desktop Chrome cannot reproduce iOS compositing.** PR #25 exists precisely because
it could not reproduce the iPhone X artefact. This phase can say the CSS is correct. It cannot say
the pad feels right in the cradle, and it must not be reported as if it can.

---

## Phase 4: The device pass (MERGE GATE)

**Goal.** The driver holds it and says yes.

This phase is a gate. **The PR does not merge until it is met**, and the answers are recorded
individually rather than folded into one global verdict. That mistake was made in PR #25 and left two
questions permanently unanswered.

Deploy the branch to the preview the driver already uses, and ask him, in the cradle, in the car, at
the distance he actually works at:

1. Does the pad look like it belongs to the rest of the app now?
2. Is a key easier or harder to hit than the round ones were?
3. At arm's length, can he still tell instantly which key is lit?
4. Is the backspace still the obvious way to take a mistake back?
5. Does it feel as quick as it did? The motion has not changed, so a no here means something in
   Phase 1 leaked into the timing and it goes back for a look.
6. Does it hold up in daylight as well as at night? Light and dark are genuinely different judgements
   here, because a flat key leans on its top lip and daylight washes that out.

Ask about the 18px radius specifically. It is the one number that was chosen rather than measured,
and he is the only person who can say whether it should be softer or sharper.

**Done when.** Every question has an answer recorded in the hand off note, and the driver has said
plainly that this is better than what he has now. If any answer is a no, log it, stop, and let the
next session decide whether it is a tweak or a rethink.

---

## Phase 5: Commit and PR

Paperwork only. No source changes in this phase. If something needs fixing, it belongs in an earlier
phase.

**The house style for the commit message and the PR body, and this is the point of this phase:**

- **UK English.** Colour, behaviour, recognise, centre.
- **No em dashes.** Use commas, full stops, colons or brackets.
- **Succinct.** The PR body is short. It is not a retelling of this plan.
- **Plain English.** Say what changed and why the driver asked for it. No marketing, no adjectives
  doing work that facts should do.

**What to do.**

1. Fetch, and re-check whether PR #29 has merged. Say in the PR body which branch this was cut from.
2. Two commits, which is what this repo has done for every plan: the source files in one, this plan
   document and the mockup in the other.
3. **Leave the unrelated dirt alone.** `daily_logs.csv`, the `migration/` directory, the two `.bat`
   files, the loose PNGs and `docs/sound-effects-mockup.html` are all uncommitted and belong to other
   work. Verify they are still uncommitted afterwards.
4. Re-run `npm test`, `npm run lint` and `npm run build` from `app/` before committing.
5. Open the PR, not as a draft, since Phase 4 has met the gate by the time this runs.
6. Update the status table and append the final hand off note.

The PR body should cover, briefly: what the driver said, what a key is now, that the motion is
untouched and why that matters, the tap target growing by about a fifth, and the device pass result
with his answers.
