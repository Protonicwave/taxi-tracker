# The Keypad on the Driver's Actual Phone — Fixing What the Device Pass Found

`KEYPAD_3D_PLAN.md` shipped the 3D pop (PR #24, now **merged** into `main`). It left **one** thing
open, and it was named as a **merge gate**: the on-device cradle pass. That pass has now happened, on
the driver's **iPhone X**, and it failed on both counts it was there to catch:

1. **It renders wrong.** The pressed key is surrounded by a hard-edged pale **square** and a large
   solid **dark disc**, neither of which is in the design. Evidence: `issue.png` in the repo root.
2. **It is slow.** Confirmed by the driver in normal use, not measured.

There is also a third thing the screenshot makes obvious that nobody had looked at on a real screen:
at pop 4.5 the rack-focus blur leaves the **other eleven keys unreadable** while a key is in the air.

**And then a fourth thing, which is a design decision and not a defect.** Looking at the mockup, the
user called for the pressed key's whole decoration to come off, in three steps: the accent **ring**,
then the accent **glow**, then the **cast shadow**. What is left is a key that floods and launches and
does nothing else — *"it should just pop out."* That is now the target, and it changes this plan
materially, because **the layer all three of those lived on (`.keypad-key::before`) is the same layer
the rendering defect is about**. Deleting it is a bigger change than re-baking it would have been, and
a simpler one. See **The halo decision** below, which is where the consequences are worked through.

This plan fixes those three defects and lands that one design change, and nothing else. Each phase is
executed in a **separate chat session**. This document is the single source of truth for progress and
hand-off between sessions.

Read `KEYPAD_3D_PLAN.md` first — it is the direct parent, and its **Design intent &
non-negotiables**, **Performance rules** and **The two hard constraints** sections still bind here in
full. `FARE_READABILITY_PLAN.md` (the flood, the halo, the red ⌫) and `TODAY_ONE_SCREEN_PLAN.md` (the
no-scroll console) are the next most useful background.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase: **The
   diagnosis**, **What we know and what we are guessing**, **Golden rules** and **Non-goals**. Then
   read `KEYPAD_3D_PLAN.md`'s **Design intent & non-negotiables** and **Performance rules**, and the
   parent `IMPLEMENTATION_PLAN.md`'s **Engineering Standards**. The same bar applies.
4. Look at `issue.png` in the repo root. That is the defect, photographed. Then open
   **`docs/keypad-device-pass-mockup.html`** — see **Visual source of truth** below — and press a key
   on both phones. The gap between the two panes is the whole job.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the `→ CURRENT`
   marker), fill in **Hand-off Notes** with anything the next session needs, and save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**A note on verification that is different from the parent plan.** Phases 1–3 change how the browser
*composites*, and **desktop Chrome will not reproduce the bug** — it re-rasterises promoted layers on
scale, which is precisely why this shipped looking fine. A green browser check here proves you did
not break the desktop; it does **not** prove you fixed the phone. Only Phase 4 can say that, and only
on the device. Write your hand-off notes accordingly: claim what you verified, not what you inferred.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | Delete the halo layer, and un-pin the keys | DONE |
| 2 | Drop the rack-focus blur, keep the dim | DONE |
| 3 | The app-wide compositing tax | DONE |
| 4 | On-device pass and the pop re-tune | DONE |
| 5 | Commit and PR | DONE |

**PR: https://github.com/Protonicwave/taxi-tracker/pull/25** — merged, CI green, preview deployed,
**device gate met**. **THIS PLAN IS COMPLETE.**

**Last updated:** 2026-07-28 (Phase 4 done: **it works on the iPhone X**. The square and the disc are
gone and the pad is no longer slow, confirmed by the user on the same phone that produced
`issue.png`. `--keypad-pop` stays at **4.5** — no re-tune was asked for. Phase 5's git ran early, out
of order and deliberately, because the preview build *was* how Phase 4 reached the phone; what is
left of Phase 5 is the `MEMORY.md` pointer and the final status flip.)

**Phase 5's remainder was closed on 2026-07-28 by `KEYPAD_LATENCY_PLAN.md` Phase 6**, which inherited
this file sitting modified and uncommitted in the working tree. It committed it unchanged apart from
this note and the row above, in its own commit, on `feat/keypad-latency`. The `MEMORY.md` pointer was
updated at the same time. **One thing was left alone deliberately:** PR #25's body still carries its
**⚠️ Before merging** section saying do not merge, which is wrong now that it is merged and the gate
is met. Editing a merged PR belongs to whoever owns this plan, not to the plan that found it.

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

#### Phase 4 — done 2026-07-28

**It works on the phone.** The build went onto the driver's **iPhone X** — the same device that
produced `issue.png` — and the user's verdict was that the keypad is fine: the square and the dark
disc are gone and it is no longer slow. **Phases 1–3 are confirmed on the arbiter, which is the thing
this whole plan existed to establish.** `--keypad-pop` is **unchanged at 4.5**; no re-tune was asked
for, so nothing moved and the compact override (`1` regardless) never came into question.

**Recorded verbatim, because that is all there is.** The user's words, in full: *"Yep it is good,
checked it on my phone so all is well"*, and when asked which device, *"On iphone X"*.

**What that does and does not cover, stated plainly so nobody over-reads it later.** The phase asked
for eight items and got one global verdict. The two pass/fail ones are answered by it and are the
ones that mattered most — **the artifact is dead (Q2)** and **it holds up in use (Q3)** — and both
were verified on the right hardware, which is exactly what #24 failed to do. The three *judgment*
questions were put to the user and were not answered individually:

- **Q1 — can he tell which key he pressed with his thumb on it?** The riskiest question in the plan,
  since the halo was deleted precisely because it was the part his thumb could not cover. Covered
  only by the global "it is good". **If this ever comes back as a complaint, the retreat is
  unchanged and is written down: Phase 1 → *If the halo has to come back*, in order, starting with
  baking the halo at popped size. `docs/keypad-device-pass-mockup.html` has it on a toggle. Do not
  improvise a third option.**
- **Q4 — is 4.5 right at cradle distance?** Not judged separately. It stays at 4.5 by default rather
  than by decision. It is one token in one place (`index.css:124`) if he ever wants it lower.
- **Q5 — does the popped top-row key cover the amount?** The measured 12.3px overshoot across
  `.amount-rule` into `.amount-pounds`. **Open since #24 and still formally open** — it did not come
  back as a complaint, which is weak evidence it does not bother him in practice, but it is not an
  answer. Left as-is deliberately; do not "fix" it without asking.

The three carried over from Phase 3's notes — the trip-card swipe, the tab bar, and light-theme
separation — were likewise put to the user and are covered only by the same global verdict. None
came back as a problem. The documented next moves for each survive untouched in Phase 3's notes if
any of them ever does: pointerdown-scoped `will-change` for the swipe; drop `backdrop-filter`
entirely and let the `@supports` fallback become the bar; and the scrim or the dim — **not** the
filter — for light-theme depth.

**A note on the concern that was raised and overruled, so the record is complete.** The user first
reported the pass as "checked it on my phone", which is not the same claim as the iPhone X; that was
queried once, on the grounds that a device without the bug cannot demonstrate the fix, and the
answer was that it *was* the iPhone X. The gate is therefore met on its own terms. What is not
claimed is a measurement: nothing here was profiled, and "no longer slow" is a driver's judgment,
which is the standard this plan set for itself from the start.

**How it got onto the phone, and why Phase 5 ran early.** Firebase CLI is not installed locally and
an interactive `firebase login` was not available, so the delivery route was the one the repo already
has: open the PR and let `firebase-hosting-pull-request.yml` deploy a preview channel. That inverted
the phase order on purpose, with the user's explicit choice between three options. **The
consequence is that all of Phase 5's git is already done** — see below — and Phase 5 is now a
paperwork remainder rather than a phase.

**What Phase 5 already did (2026-07-28), so the next session does not redo it:**

- `origin/main` re-checked: still `1f8f374`, tree identical to the local branch. It had **not** moved.
- Branch `feat/keypad-device-pass` cut **from `origin/main`**, one commit `5603bf3`.
- **Exactly six files staged**, and the untracked pile the plan lists is untouched and still
  untracked: `app/src/styles/index.css`, `app/src/ui/Keypad.tsx`, `app/src/ui/Keypad.test.tsx`,
  `KEYPAD_3D_PLAN.md` (the warning banner pointing here), this document, and
  `docs/keypad-device-pass-mockup.html` (every other plan's mockup is tracked;
  `docs/sound-effects-mockup.html` stays out, as instructed).
- `git check-ignore` confirmed on `app/.env` and `migration/serviceAccountKey.json`; the staged diff
  was grepped for key/token/password/credential patterns — **every hit was prose about CSS custom
  properties or this plan's own security instructions.**
- **All four checks run from `app/` immediately before pushing**, all green, zero warnings, **307
  tests pass (26 files)**.
- PR **#25** opened against `main`. Both CI checks green (`build_and_preview`, `Deploy Preview`).
  Preview: `https://taxi-tracker-70f05--pr25-feat-keypad-device-p-ckrl130t.web.app` (expires
  2026-08-04).

**What is left for Phase 5:** commit and push *this* update, replace the PR body's **⚠️ Before
merging** section with the fact that the gate is met (it currently says do not merge, which is now
wrong and actively misleading), and add the `MEMORY.md` pointer.

**The non-goal, raised as the plan requires.** `app/src/data/transactions.ts:132` still subscribes to
the whole `transactions` collection with `orderBy('createdAt','desc')` and **no `limit`**. Untouched
here, deliberately. It is the likeliest cause of slow *launch* as distinct from keypad stutter, and
it belongs to `INCREMENTAL_PARSE_PLAN.md`. **Flagged to the user; not actioned.**

#### Phase 3 — done 2026-07-28

**What changed.** One file, `app/src/styles/index.css`, presentation only. Two declarations and four
comments.

- **The tab bar (`:565`).** `blur(22px) saturate(1.7)` → **`blur(10px)`**, on both the `-webkit-`
  and unprefixed properties. The `@supports not` fallback at what is now **:604** was not touched.
- **`will-change: transform` deleted from `.swipe-surface`.** The only removal the audit made.
- Comments added or rewritten at all four sites, so every kept `will-change` records that it was
  audited and why it survived, rather than looking overlooked.

**THE FINDING, and it is the important part of this phase: nothing is ever behind the tab bar.**

This was not what the diagnosis assumed, and it changes what the bar's blur is worth. Shot over real
Stats content at 375×812 @3x in both themes, **every radius from 22px down to 0 was pixel-identical**
(max channel difference 0). The reason is structural, not a harness artifact:

- `.today-frame` and `.stats-frame` both reserve `padding-bottom: calc(59px + max(24px,
  env(safe-area-inset-bottom)))` ≈ **83px** against a bar measuring **81.5px**. Content stops flush
  at the bar's top edge by construction — that is the one-screen design working exactly as
  `TODAY_ONE_SCREEN_PLAN.md` and `STATS_HERO_PLAN.md` specified it.
- **Probed at 812 / 700 / 667 / 600 / 560 / 500px viewport heights.** The Stats frame is not even
  scrollable until below ~560px (`scrollHeight === clientHeight` at 560 and above; at 500 it scrolls
  by 38px). At *every* height, including fully scrolled at 500px, the count of content elements whose
  box overlaps the bar's rect was **zero** — the only overlapping element is the frame container
  itself, which is `background: rgba(0,0,0,0)`.
- Same result at the calendar **day** level, where the fare list visually runs right up to the bar:
  the list is clipped by its own scroll container at the bar's top edge. Content boxes overlapping
  the bar: **0**, in both themes.
- The trips sheet is `z-40`, the bar `z-30` — the sheet paints *over* the bar, so its cards are never
  its backdrop either.

So the backdrop being blurred, in every state reachable on this machine, is the flat page background.

**Why the blur was kept anyway rather than deleted.** Two reasons, and the second is the one that
decided it. First, deleting `backdrop-filter` outright is a larger call than the phase authorised
("cut the radius substantially"). Second and more importantly, **iOS rubber-band overscroll drags
real content under a fixed bar, and no desktop browser reproduces that** — which is precisely the
class of thing that got this plan written in the first place. Claiming "the backdrop is flat, delete
it" on desktop evidence would repeat PR #24's mistake in a new place. 10px at 3× is 30 device pixels
of blur, far more than enough to reduce 12–16px text to a smear behind a 66–68% tint, at roughly half
the cost of 22px.

`saturate(1.7)` went as instructed. Measured, it was worth **0.18/255 mean** across the whole bar —
it was saturating the flat background, not a picture.

**Verified after the edit, with the shipped stylesheet (not an override):** the new bar differs from
`HEAD`'s `blur(22px) saturate(1.7)` by **max 1/255 in dark, 2/255 in light** over the bar plus 70px
of content above it. Visually indistinguishable, in both themes. The `@supports` fallback was
force-applied and shot too — still a legible, near-solid bar with the amber active tab and its rule
clearly readable.

**Confirmed in `dist/` after a clean `vite build`:**

- `backdrop-filter: blur(10px)` ×2 (prefixed + unprefixed). No `blur(22px)` anywhere.
- The `@supports not ((-webkit-backdrop-filter:blur(1px)) or (backdrop-filter:blur(1px)))` query is
  intact with its `#ffffffeb` bar.
- **Zero `saturate()` filters.** The four textual hits are Tailwind's inert `--tw-saturate` custom
  property plumbing, not a filter on anything.
- The only other `blur()` is `.blur{--tw-blur:blur(8px)}`, a Tailwind utility class **no element
  uses** (grepped `src/`). Phase 2's "zero blur outside `backdrop-filter`" still holds in substance.
- **`will-change` now appears exactly twice**, down from three: `.console-tray::before` (opacity) and
  `.qf-chip` (transform). Both rules dumped verbatim to confirm.

**The `will-change` audit in full — one removed, two kept.**

| Selector | Count | Animates | Verdict |
|---|---|---|---|
| `.swipe-surface` | one per fare, unbounded | rarely (a swipe-to-delete) | **REMOVED** |
| `.console-tray::before` | 1 | every keypress | KEPT |
| `.qf-chip` | 4 | every keypress | KEPT — the marginal one |

- **`.swipe-surface` — removed.** It was a permanent hint on **every card in the list**, one retained
  texture per fare, held for as long as the trips sheet is open, and all of them inside a scrolling
  container that then has to move each separately per scroll frame. Exactly one card is ever dragged
  and dragging one is rare — the plan's criterion ("permanent hints on elements that animate
  rarely") fits it exactly. The counter-argument is real and is recorded in the CSS: the drag *is*
  finger-tracked (`TripList.tsx:151` writes `translateX` per `pointermove`), and that is the case
  where a first-frame raster hitch shows. It is bounded, though — `TripList` writes nothing until
  `TAP_SLOP` is exceeded, which leaves a frame of slack, and the browser promotes for a transform
  transition with or without the hint. **If Phase 4 reports a swipe catching on its first frame, the
  documented fix is to set the hint on pointerdown and clear it on pointerup — not to put a permanent
  hint back on every row.**
- **`.console-tray::before` — kept.** One element, fading one property, on every keypress: the case
  the hint is actually for. One retained texture is not the anti-pattern twelve were, and it carries
  no transform, so it is nowhere near the magnification path that produced the artifact.
- **`.qf-chip` — kept, and I want to flag it rather than bury it.** Four chips, and they *do* recede
  on every keypress, so by the phase's own stated criterion they are "animated often" and stay. But
  the keys beside them make the same move and lost theirs in Phase 1, so **this is the one place the
  tray is now inconsistent.** I left it because four is not twelve and the chips carry no launch, so
  nothing here can stretch a pinned texture the way the keys did — i.e. it cannot cause the visual
  defect, only cost. Per the phase's "unsure → keep and say so", it stays. **If the device pass wants
  the tray uniform, this is the safe next thing to take**, and it is a one-line deletion.

**What was verified in a real browser, and how.** Rebuilt the throwaway Vite harness to Phase 1/2's
recipe (`harness.html` + `src/harness.tsx` + `vite.harness.config.ts`), this time mounting the
**real** `TabBar` over the **real** `StatsCalendar` fed a synthetic year of fares — so the bar was
judged over the actual Stats hero, month grid and day fare list, not over a mock. Driven with
Playwright + installed Chrome at 375×812 @3x, dark and light, plus a `reduced_motion='reduce'` pass
and the six-viewport probe above. **All three harness files deleted afterwards** — `git status` under
`app/` is clean apart from `index.css` and Phases 1–2's two comment-only files.

**What this does NOT prove.** The same limit as Phases 1 and 2, and it bites hardest here.
Backdrop-filter cost is a GPU/compositor property and **desktop Chrome cannot measure the A11**. What
is proven is that the change is visually free (1–2/255) and that the blur has no picture to draw on
this machine. Whether cutting it helps the driver's phone is **unconfirmed until Phase 4**. It is
also worth saying plainly: since nothing is behind the bar, **this phase's saving may be much smaller
than the diagnosis assumed** — the diagnosis called it "a live blur pass every frame anything under
it moves", and nothing under it moves. Phases 1 and 2 remain the substantive fixes.

**For Phase 4.** Line numbers moved again — `index.css` is +58/−6 against Phase 2, all of it above
the keypad block, so **the rack-focus rules are now ≈+52 from Phase 2's numbers**. Grep, do not trust
numbers. Three things to carry into the cradle pass beyond the plan's own five questions:

1. **Swipe a trip card to delete** in the trips sheet and see whether it catches on the first frame.
   That is the one behaviour this phase could plausibly have made worse, and the fix is written down.
2. **The tab bar** — if it is still expensive, the next move is already decided: drop
   `backdrop-filter` entirely and let the `@supports` fallback become the only bar. It is proven
   legible and the measurement says he would not see the difference.
3. **Light theme separation**, which Phase 2 flagged and this phase did nothing about.

The **non-goal** is still live and is worth raising with the user at the end, per the plan: the
unbounded Firestore subscription at `app/src/data/transactions.ts:132`. It is the likeliest cause of
slow *launch*, it is untouched, and it belongs to `INCREMENTAL_PARSE_PLAN.md`.

All four checks green from `app/`, zero warnings, **307 tests pass** (26 files) — none loosened, none
edited.

#### Phase 2 — done 2026-07-28

**What changed.** One file, `app/src/styles/index.css`, presentation only:

- **`filter` deleted from both rack-focus rules.** `blur(calc(var(--keypad-pop) * 0.55px))
  saturate(0.85)` off the keys and `blur(… * 0.45px) saturate(0.85)` off the chips. `saturate` went
  with the blur rather than surviving alone, per the phase brief — same property, same raster pass.
  `opacity: 0.84` / `0.86` and both `transform` recedes are untouched.
- **`filter: none` deleted from the reduced-motion reset**, which was there only to clamp a blur that
  the blanket `transition: none` guard could not reach. `transform: none` and `opacity: 1` stay.
- **Three comments rewritten** so nothing describes a layer that is gone: the big rack-focus block
  (now records that the retreat was **taken on 2026-07-28 because of the driver's iPhone X**, names
  the parent plan's prediction and its desktop-Chrome false negative, and says outright *"do not put
  it back"*); the reduced-motion note (explains what the `filter: none` was for and why it is no
  longer needed); and the `.qf-chip` PERF note, which claimed the rack-focus blur "rasterises once
  rather than every frame" — now true in the stronger sense that a keypress costs the chips no
  raster at all.

**Line numbers as left:** the two rack-focus rules are now **:1560** and **:1571**, the reduced-motion
reset **:2500**. Phase 1's warning still applies — grep, don't trust numbers.

**Item 4 of the brief, confirmed rather than assumed:** `filter` was never in the transition list of
either `.keypad-key` (:1264) or `.qf-chip` (:1485). Nothing to remove; both lists are unchanged.

**Confirmed in `dist/` after a clean `vite build`:**

- `filter` appears in **no** `.console-tray.is-busy` rule. All five built rules dumped verbatim; they
  now carry only `opacity` and `transform` (plus the scrim's `opacity:.12` / `0`).
- **Zero `blur()` anywhere in the built CSS outside `backdrop-filter`** — so the only blur left in the
  app is Phase 3's tab bar.
- The only selectors whose transition list names `filter` are exactly the three the phase predicted:
  `.add-button`, `.pay-chip-icon`, `.pay-seg-btn`. None is on the console tray.

**What was verified in a real browser, and how.** Rebuilt Phase 1's throwaway Vite harness to the
same recipe (`harness.html` + `src/harness.tsx` + `vite.harness.config.ts`, the **real** `Keypad`,
`QuickFares`, `AmountDisplay` and `AmountRule` on the real `.console-tray`), drove it with Playwright
+ installed Chrome at 375×812 @3x, and **deleted all three files afterwards** — `git status` under
`app/` is clean apart from `index.css` and Phase 1's two comment-only files. `is-lit` and `is-busy`
were applied to the DOM directly so the 190ms hold could not expire mid-shot, and geometry was read
after a 700ms settle.

The **A/B is real, not a memory of one**: the old blur was re-injected via `page.addStyleTag` to shoot
a matched "before" from the identical harness, so the two frames differ in nothing but that one
declaration. Measured on the dimmed keys — before `blur(2.475px) saturate(0.85)`, after `none`; the
2.475px lands exactly where the diagnosis said it would. Chips: `blur(2.025px)` → `none`. The recede
survives in both (`matrix3d(0.946 … translateZ(-27px))` = `1 − 4.5×0.012` and `4.5 × −6px`), as does
the dim.

- **The readability half is unambiguous and is the headline.** In the "before" the other eleven
  digits are genuinely unreadable and the quick fares read as `£5 / £7.50 / £10 / £20` mush; in the
  "after" every digit and every chip is crisp, and ⌫ is still legibly red. This is the thing the
  driver will actually notice, and it is fixed.
- **Reduced motion:** `filter: none`, `transform: none`, `opacity: 1`, and the lit key measures
  63.44px against a 63px layout width — no launch. Scrim `::before` opacity **0**. Pad sharp, level,
  fully lit, key still floods.
- **Scrim in normal motion:** `0.12` while busy, as before. (First probe reported `1` everywhere —
  that was a bug in the probe, a helper that dropped its pseudo-element argument, not in the CSS.
  Re-read directly. Same helper is why the notes below quote `::before` content from a second pass.)
- **Phase 1 still holds:** `getComputedStyle(key, '::before').content === 'none'`. The halo has not
  crept back.
- Shot in **dark and light**, mid-pad key, top-row key, and ⌫.

**Does the depth still read? Honestly: yes in dark, and it is thinner than it was.** The pressed key
is unmistakable — it is the only bright, large, saturated thing on a pad that has visibly stepped
back — but the blur was carrying more of the *"everything behind it went soft"* half of the rack
focus than the phase brief implies. **In light theme it is thinnest**: `opacity: 0.84` on near-white
keys over a near-white tray barely changes anything, so there the depth rests almost entirely on the
recede and on the pressed key's own contrast. I am **not** re-adding blur to compensate — the brief
is explicit that is the user's call, not the session's — but Phase 4 should look at the light theme
specifically, and if he wants more separation the cheap lever is the scrim or the dim, **not** the
filter.

**One harness caveat, so nobody over-reads the screenshots.** The harness gives the tray the whole
screen height, so the keys render as tall ovals rather than the near-circles of the real console
(which has the category segmented control, the amount and the Add button competing for that space).
It does not affect the blur question — both frames of the A/B share it — but the *shape* in these
shots is not the shipped shape.

**What this does NOT prove.** The same limit as Phase 1, and it is the important one here: the
frame-rate half of this fix **cannot be measured on this machine**. Removing a raster + GPU blur pass
across fifteen elements per keypress is a large, well-understood saving on an A11, but "the pad no
longer stutters" is **unconfirmed until Phase 4 runs on the driver's iPhone X**. Only the readability
half is proven.

**For Phase 3.** Its audit list is unchanged from Phase 1's: `will-change` now appears exactly three
times in the built CSS — `.console-tray::before` (opacity), `.qf-chip` (transform) and
`.swipe-surface` (transform). The tab bar is still `blur(22px) saturate(1.7)` at **:567**, with its
`@supports not` fallback at **:574**. Neither was touched here.

`is-busy` still rises once and clears once through a fare typed at speed — the existing tests cover
the DOM contract and were **not edited or loosened**. All four checks green from `app/`, zero
warnings, **307 tests pass**.

#### Phase 1 — done 2026-07-28

**What changed.** Three files, all presentation:

- `app/src/styles/index.css` — `.keypad-key::before` deleted outright (the block, its `is-lit` /
  `:active` rule, and its clause in the reduced-motion guard). `will-change` removed from
  `.keypad-key` and `.keypad-key::after`; `backface-visibility: hidden` removed from `.keypad-key`.
  Comments rewritten where they described a layer that no longer exists, including an explicit
  "do not add these back" note on the flood layer recording *why* the pinning went, and a note on
  the launch block recording that the decoration came off on the user's call and is not a casualty
  of the perf work.
- `app/src/ui/Keypad.tsx` — **comments only**, no code. Three doc comments described the halo; they
  now describe what the key actually does. The `overflow-hidden` note now says why the clip stays
  off on its own merits *and* that it must stay off if the halo is ever restored.
- `app/src/ui/Keypad.test.tsx` — **one test name**, no assertion. "…so the halo layer can reach past
  its edge" → "…so a layer can reach past its edge". No test was loosened or deleted.

`--color-key-cast` was kept — the tray scrim still uses it. The scrim's own `will-change: opacity`
was left alone, as the phase specified.

**The new maximum magnification, with the arithmetic.** At pop 4.5 the launch is
`(1 + 4.5 × 0.05) × 560 / (560 − 4.5 × 30)` = `1.225 × 1.317647` = **1.6141×**, down from 2.34×.
Nothing multiplies on top of it: the flood layer (`::after`) carries no transform of its own, so it
rides exactly that and no more. **Measured, not just computed** — a lit key's rendered width is
115.939px against a 72px layout width = **1.6103×**, which is the same number to three figures.

One honest caveat that the phase's arithmetic did not cover: **the digit glyph reaches ~2.12×**
(`1.61 × 1.315`, its own `scale(1 + 4.5 × 0.07)`). That is by design and is not new. It is called out
because it is now the only thing on the pad above 1.61× — but it is a glyph re-rendered by the text
rasteriser, not a pre-painted shadow texture, and with nothing pinned there is no retained layer for
iOS to stretch. If Phase 4 finds anything still soft or blocky on the device, **the digit is the
place to look first**, and the fix would be the digit's own scale, not the launch.

**What was verified, and how.** Built a throwaway Vite harness (`harness.html` + `src/harness.tsx` +
`vite.harness.config.ts`) mounting the **real** `Keypad`, `QuickFares`, `AmountDisplay` and
`AmountRule` on the real `.console-tray`, drove it with Playwright + installed Chrome at 375×812 @3x,
and **deleted all three files afterwards** (`git status` under `app/` is clean apart from the three
files above). Per case, `is-lit` was applied to the DOM directly so the 190ms hold could not expire
mid-screenshot, and geometry was read after a 700ms settle.

- `getComputedStyle(key, '::before').content === 'none'` in **all** cases — the layer is not
  generated, which is what "deleted" means here.
- `willChange: auto`, `backfaceVisibility: visible` on the key; `willChange: auto` on `::after`.
- Cases shot: dark+amber, light+amber, dark+ocean, dark+rose, light+graphite, dark+custom (hue 250),
  plus ⌫ in both themes, plus a reduced-motion pass. **⌫ still floods red** in both themes; the
  digits still flood the accent and the accent presets all resolve. The ring, the glow and the cast
  shadow are gone and nothing else changed — a before/after A/B was shot by temporarily restoring
  `HEAD`'s `index.css`, and the two differ *only* in that decoration.
- **Reduced motion:** lit key width 71.83px against a 72px base — no launch; digit transform `none`;
  flood opacity still 1 (the press still reads); tray scrim opacity 0. The guard parses and applies.

**Confirmed in `dist/` after a clean `vite build`:** zero occurrences of `.keypad-key:before`, zero
occurrences of `backface-visibility` anywhere in the built CSS, and exactly three `will-change`
declarations left in the whole stylesheet — `.console-tray::before` (opacity, left alone by
instruction), `.qf-chip` (transform) and `.swipe-surface` (transform). **Those last two are Phase 3's
audit list**; neither was touched here.

**What this does NOT prove.** Desktop Chrome re-rasterises on scale, so it never had the bug and
cannot show the fix. Everything above is structural plus desktop-visual. **The square and the disc
are still unconfirmed-dead until Phase 4 runs on the driver's iPhone X.**

**For Phase 2.** Line numbers have moved — `index.css` is 35 insertions / 51 deletions against
`HEAD`, net −16 lines, all of it above the rack-focus block, so **every line number the plan quotes
for Phase 2 and Phase 3 is now roughly 16 lower**. Grep, do not trust the numbers. Also: Defect C is
plainly visible in the Phase 1 screenshots — with the pressed key up, the other eleven digits are
illegible, exactly as the diagnosis says. The harness screenshots live in this session's scratchpad
and will not survive; rebuild them with the recipe above if Phase 2 wants a "before".

All four checks green from `app/`, zero warnings, **307 tests pass**.

---

## The diagnosis

Read this before touching anything. All line numbers are `app/src/styles/index.css` as of `main` at
`1f8f374`.

### Defect A — the square and the dark disc (the screenshot)

The halo layer, `.keypad-key::before` (**:1277**), is painted **once at resting size and then only
scaled** — a deliberate performance trick from the parent plan, so that re-tuning the pop never
repaints twelve shadow layers. Its shadows are therefore fixed-size and carry no `calc()` on the
token, by design.

The problem is how far that fixed-size paint gets stretched. Two magnifications multiply:

| Source | Factor at pop 4.5 |
|---|---|
| The key's own launch: `scale(1 + 4.5 × 0.05)` (**:1375**) | 1.225 |
| Its perspective: `translateZ(135px)` through `perspective(560px)` | 1.318 |
| The halo's **own** extra `scale(1 + 4.5 × 0.1)` (**:1383**) | 1.450 |
| **Total magnification of a texture painted at rest size** | **≈ 2.34×** |

Desktop Chrome re-rasterises on scale, so it looks right. **iOS Safari stretches the existing
texture**, and at 2.3× you stop seeing the design and start seeing the texture: soft 18–21px shadows
with negative spread go hard and near-opaque (the dark disc), and the layer's rectangular backing
store shows up as the pale square. `will-change` (**:1265**, **:1293**, **:1319**) and
`backface-visibility: hidden` (**:1266**) make this worse and more likely — they pin the element into
a promoted layer permanently rather than letting Safari re-raster.

Measured off `issue.png` for corroboration: a resting key is ~120px on screen, the popped one ~260px
(≈2.2×), and the dark disc ~330px — far larger than any 21px shadow should ever paint.

### Defect B — the frame rate

Three things stack, in descending order of cost:

1. **Every keypress toggles `filter: blur()` on fifteen elements at once** — eleven keys (**:1564**)
   and four quick-fare chips (**:1574**). Each needs a fresh raster plus a GPU blur pass, inside the
   frame of the tap. The A11 is a 2017 part with 3GB of RAM.
2. **~36 permanently promoted compositing layers on the pad alone** — twelve keys × (`will-change:
   transform` on the button + `will-change: opacity, transform` on `::before` + `will-change:
   opacity` on `::after`). `will-change` never releases its backing store; it is held the whole time
   the Today tab is open.
3. **A permanent full-width `backdrop-filter: blur(22px) saturate(1.7)` on the tab bar** (**:567**) —
   a live blur pass every frame anything under it moves. That is a constant tax on the whole app, not
   just the keypad.

The parent plan predicted (1) exactly, at `KEYPAD_3D_PLAN.md`'s **Performance rules**, and named the
retreat: *"drop the blur, keep the dim."* Phase 4 of that plan then measured ~60fps in **desktop
Chrome** and declined to take the retreat, while correctly writing down that *"the driver's phone
remains the arbiter."* The arbiter has now spoken. **Take the retreat.**

### Defect C — the pad is unreadable while typing

`blur(4.5 × 0.55px)` = **2.475px** on a key that is ~54pt across. On the mockup's default pop that is
a whisper; at 4.5 it wipes out the digits, which is visible in `issue.png`. The driver types four
digits by feel and **glances down to confirm** — the glance currently lands on a blurred pad. Fixed
by Phase 2 as a side effect, which is the main reason Phase 2 is a deletion rather than a re-tune.

---

## The halo decision

**What was decided.** The pressed key keeps its **flood**, its **dome**, its **launch** and the
**digit's own extra scale**. It loses the accent **ring**, the accent **glow** and the **cast
shadow** — everything carried by `.keypad-key::before`. With all three gone that pseudo-element
carries nothing, so it is **deleted outright**, not left in place painting nothing.

**Why this is recorded so prominently rather than folded quietly into Phase 1.** It contradicts a
standing non-negotiable. `KEYPAD_3D_PLAN.md` and `FARE_READABILITY_PLAN.md` (PR #22) both list the
halo as untouchable, on this reasoning: the phone is in a cradle, the driver presses with his thumb,
**his thumb covers the key** — so the ring past the key's edge was the one part of the feedback he
could still see. That argument was good when it was made. It is now overridden by the user's explicit
call, made twice, with the mockup in front of them. **That is their decision to make and it is
made.** But it must not look, six months from now, like it drifted in by accident.

**What it changes about the defect.**

- **It removes the worst-magnified layer entirely.** The 2.34× in the table below is `::before`. With
  it gone, the most-magnified thing left in a pressed key is the flood layer (`::after`), which
  carries **no transform of its own** and so rides the launch's **1.61×** and no more. Under the
  stated hypothesis that is very likely enough on its own to kill the square and the disc.
- **It does not make the rest of Phase 1 unnecessary.** `will-change` and `backface-visibility` still
  pin twelve keys and their flood layers into permanent composited layers, still at 1.61×, and that
  pinning is what stops Safari re-rasterising at the settled scale. Un-pinning stays in scope.
- **It makes the fix simpler and lower-risk than the original plan.** Deleting a layer cannot get the
  bake arithmetic wrong. The whole "paint it at popped size and scale down" manoeuvre, and the
  literal-vs-`calc()` trap that came with it, are **gone from Phase 1**.
- **It changes what Phase 4 has to ask.** The most important cradle question is no longer only "is
  the square gone" — it is now **"can he still tell which key he pressed, with his thumb on it?"**
  That is a question about the design, and only he can answer it.

**The retreat, if he cannot.** Put the halo back — `docs/keypad-device-pass-mockup.html` has it on a
toggle for exactly this reason — and re-take Phase 1's original approach, which is preserved in
**Phase 1 → If the halo has to come back**. Do not improvise a third option.

---

## What we know and what we are guessing

Being explicit, because a later session will otherwise over-trust this document.

**Known, first-hand:**

- The screenshot. The square and the disc are real and are on the driver's phone.
- The CSS above, and the arithmetic on the magnification factors.
- That desktop Chrome does not reproduce it (Phase 4 of the parent plan looked hard and saw nothing).

**Inferred, and not directly measurable from this machine:**

- **That the mechanism is a stretched pre-rasterised layer.** It is the explanation that fits every
  feature of the screenshot, but it has not been confirmed in a profiler. **There is no Mac here, so
  Safari Web Inspector cannot be attached to the phone.** Playwright drives desktop Chrome only (see
  `MEMORY.md` → *Playwright browser available*), and desktop Chrome does not have the bug.
- Which of the four contributing factors (the halo's own scale, the parent's magnification,
  `will-change`, `backface-visibility`) is load-bearing. **Phase 1 therefore removes all four rather
  than bisecting**, because each round-trip to test a hypothesis costs a session and a deploy to the
  driver's phone. Bisecting is the wrong trade here.

**The consequence for Phase 1's acceptance:** its criteria are structural, and the real gate is
Phase 4 on the device. If Phase 4 finds the artifact survives, the documented next move is in
**Phase 1 → If it does not work**, not a fresh guess.

---

## Visual source of truth

**`docs/keypad-device-pass-mockup.html`** — the defect and the fix side by side, on two
375 × 812 iPhone X screens. Both phones are generated from **one template string**, so the only
difference between them is which CSS block applies (`.now` vs `.fix`); if they differed in markup or
script, a difference between them would prove nothing. Built on the app's real tokens, as every
mockup in `docs/` is. It opens in **dark**, because that is what the driver's phone and `issue.png`
show.

What it gives you:

- **It opens on the agreed design: no ring, no glow, no cast shadow.** The `::before` layer is not
  generated at all — confirm with `getComputedStyle(key, '::before').content === 'none'`, which is
  what "deleted" means here and what Phase 1 has to reproduce in the app.
- **A live magnification readout above each phone**, computed from the same expressions the
  stylesheet uses: key + perspective, the halo layer's own scale, and the product. On the default
  view both panes read **1.61× / no layer / 1.61×** — that is Phase 1's target number, and the fact
  that both panes agree is the point: with the halo gone the two differ only in pinning and blur.
- **The `FIX` pane is Phase 1 + Phase 2, implemented** — nothing pinned, no rack-focus blur. Lift the
  CSS from it.
- **A `Halo layer` toggle, defaulting to *Removed*.** Switch it to *As shipped (#24)* and PR #24's
  halo comes back: `NOW` jumps to **1.61 / 1.45 / 2.34×** and the simulated square and disc appear;
  `FIX` shows the baked-and-scaled-down version at **1.61 / 1.00 / 1.61×**. This is the only state in
  which the rendering defect can be demonstrated, because **the deleted layer is the layer the defect
  is about** — and it is also how to evaluate **Phase 1 → If the halo has to come back** without
  writing any code.
- **The bake invariant, visible in that state.** `--bake` is a fixed `1.45` (the halo's own growth at
  pop 4.5) because the shipped rule must use literals, not `calc()` on the pop token. Push the dial
  past 4.5 and the `FIX` readout goes **red** — the bake no longer covers the pop. That is the
  constraint the fallback would have to respect, not a bug in the mockup.
- **The fallback ladder's step 2**, as the *Fix ladder* toggle: the halo keeping no transform of its
  own, switchable and lookable-at before anyone commits to it on the device.
- **A real frame-rate test.** *Raster load* clones the digit grid behind the tray (×6 = 72 keys per
  pane, genuinely rendered and rasterised) and *Stress both* types 24 digits at 140ms per pane and
  counts long frames. Panes run **sequentially with a discarded warm-up burst each**, because the
  parent plan's Phase 4 got a false reading from exactly that ordering artifact.

**The one thing it cannot do, stated on the page itself in a red panel:** the square and the disc are
**drawn from `issue.png`, not reproduced**. No desktop browser can reproduce them — re-rasterising on
scale instead of stretching the texture *is* the difference in question. The artifact is gated on the
magnification factor the diagnosis blames, which means **the page encodes the hypothesis rather than
testing it**. Note also that turning the pop dial down makes the artifact fade in the `NOW` pane too
— which is precisely why "just lower the pop" is a documented non-fix: it hides the symptom below the
visible threshold and leaves it for the next device.

Also still relevant: `docs/keypad-3d-chosen-mockup.html`, the signed-off design this is not allowed
to break.

---

## Golden rules

- **Presentation only.** No change to stored data, the domain types, the data layer,
  `firestore.rules`, or the amount logic. `applyKey` / `parseAmount` / `formatAmount` /
  `amountToInput` in `app/src/features/trips/amount.ts` are **not edited**.
- **No layout cost.** The console keeps its exact height, the tray its 250px floor, and the Add
  button does not move. Everything here happens in the paint and composite layers.
- **Two changes, kept apart.** The *rendering* fix (Phases 1–3) must not quietly become a redesign,
  and the *design* change (the halo decision above) must not be used to justify skipping the
  rendering fix. The pressed key still launches, still floods with the category accent, ⌫ still
  floods red, and the 190ms hold is untouched. What goes is the halo layer, deliberately and on the
  record, plus the rack-focus blur that Phase 2 trades away — both stated, neither slipped in.
- **Do not "fix" the artifact by turning the pop down.** That hides it below the threshold where it
  is obvious and leaves it waiting for the next device. Fix the stretch; *then* choose the pop on
  looks alone, in Phase 4.
- **Everything still holds in both themes and every accent preset**, on all three keypad surfaces
  (console, trip edit sheet, Settings quick-fare editor — the last one passes **no accent**, so the
  amber fallback must keep working).
- **Reduced motion stays correct.** The unlayered guard at the end of `index.css` (**:2482**) is
  load-bearing and is edited by Phase 2. Anything you delete from the layered rules, check whether
  its reduced-motion counterpart is now dead.
- No new dependency. All checks green from inside `app/` at every phase boundary: `tsc -b`,
  `eslint . --max-warnings 0`, `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"`. **`vitest` does not run in CI**, so a broken test is
  only ever caught locally.
- Never commit secrets. Git and the PR happen **only** in Phase 5. The repo root has a pile of
  untracked images, `migration/` scripts, CSVs and `.bat` files that must stay untracked — see
  `KEYPAD_3D_PLAN.md`'s Phase 5 notes for the exact list that was checked last time.

---

## Non-goals (note them, do not build them)

- **The unbounded Firestore subscription.** `app/src/data/transactions.ts:132` queries the whole
  `transactions` collection with `orderBy('createdAt','desc')` and **no `limit`**, so the entire
  history comes down and is held. That is real, and it is the likely cause of slow *launch* as
  distinct from keypad stutter — but it is a data-layer change with its own risks (Stats needs the
  history; the calendar spans years), and it belongs with `INCREMENTAL_PARSE_PLAN.md`, not here.
  **Do not touch it in this plan.** Raise it with the user at the end.
- Any change to the amount readout, the quick fares' behaviour, the Add ritual, the trips sheet, the
  hero count-up, Stats, or the service worker.
- The four rejected mockup variants in `docs/keypad-3d-mockup.html`. C was chosen. Still true.
- A "low-power device" auto-detection heuristic. User-agent and `deviceMemory` sniffing is
  unreliable and ages badly. If a switch is needed it is a **user-visible setting** — see Phase 4.

---

## Phase 1 — Delete the halo layer, and un-pin the keys

**Goal:** the pressed key floods and launches and does nothing else, and nothing in the keypad is
pinned into a permanent composited layer. This lands the design decision **and** removes the
worst-magnified layer, which is the fix for the square and the dark disc. No git.

**Scope (in):** `app/src/styles/index.css`, the `.keypad-key` block and its two pseudo-elements only.

**Scope (out):** the rack-focus blur (Phase 2), the tab bar (Phase 3), the value of `--keypad-pop`
(Phase 4), `Keypad.tsx` (no component change is needed — the pseudo-element has no markup), git.

**What to change, and in this order:**

1. **Delete `.keypad-key::before` (`:1277`) and its lit rule (`:1380`) outright.** The ring, the glow
   and the cast shadow all lived there and all three are going, so the layer has nothing left to
   paint. Delete it rather than leaving it with an empty `box-shadow` — an invisible layer is still a
   layer, and still gets composited.
   - Check what else references it before deleting. At minimum the reduced-motion rule (`:2498`) names
     `.keypad-key.is-lit::before`; that clause goes with it.
   - **`--color-key-cast` is still used by the tray scrim (`:1450`)** — do not delete the token.
2. **Remove `will-change` from the key (`:1265`) and the flood (`:1319`)**, and the halo's (`:1293`)
   disappears with the layer. Thirty-six permanently retained textures is a cost, not an optimisation,
   on a 3GB device, and pinning is what stops Safari re-rasterising at the settled scale. The
   transform and opacity animations still get composited without it — `will-change` only pre-promotes.
3. **Remove `backface-visibility: hidden` from `.keypad-key` (`:1266`).** No backface is ever shown
   here; it is a flicker-guard that is not guarding anything, and it forces the same pinning.
4. **Leave the scrim's `will-change: opacity` (`:1454`) alone.** One element, fading one property, not
   in the magnification path, and Phase 3 will look at it in its own sweep.

**Acceptance criteria:**

- `.keypad-key::before` does not exist in the source **or in `dist/`** after a build. Grep both.
- `will-change` and `backface-visibility` are gone from `.keypad-key` and `::after`. Confirm in
  `dist/`, not just in the source.
- The pressed key still **floods** with the category accent, still **launches**, the **digit still
  carries its own extra scale**, and **⌫ still floods red**. Screenshot a pressed key in both themes
  and across the accent presets. What must be gone is the ring, the glow and the cast shadow —
  nothing else.
- **State the new maximum magnification in the hand-off notes with the arithmetic.** It should be the
  launch's own factor and nothing more: at pop 4.5, `(1 + 4.5×.05) × 560/(560−4.5×30)` = **1.61×**,
  down from 2.34×. If you compute something else, say so — that is a finding, not a rounding error.
- **Reduced motion:** the `::before` clause is gone from the guard at `:2496` and the rule still
  parses and still applies to the remaining selectors. Under reduced motion the key must still flood
  (opacity-driven, so it survives) and must **not** launch.
- Pressing behaves identically: 190ms hold, one `onKey` per press, amber fallback with no accent, no
  sideways drift on the corner keys.
- No height change. All checks green from `app/`, zero warnings. **307 tests still pass** — none of
  them assert CSS, so a failure here means something unintended moved.

**If the halo has to come back** (Phase 4 finds the press no longer reads at cradle distance with his
thumb on the key — the real risk of this change) — the original approach, preserved, in order:

1. **Bake the halo at its popped size and scale it *down* at rest.** It currently rested at
   `scale(0.8)` and landed at `scale(1 + pop × .1)` — painted small, stretched large. Invert it: paint
   the shadows at the size they need when lit, land the lit state at `scale(1)` or below, never above.
   Minification never hardens edges or exposes backing-store bounds; magnification is the problem. The
   shadows must stay **fixed-size with no `calc()` on the pop token**, which is why this is a scale
   inversion and not a re-parameterisation. `docs/keypad-device-pass-mockup.html` has this implemented
   in its `FIX` pane behind the **Halo layer** toggle — lift it from there.
2. **Give the halo no transform of its own at all** — fade it in on opacity, let the parent's launch
   supply all its growth. Costs the "shadow slides" nuance, kills one whole multiplication. The
   mockup's *Fix ladder* toggle.
3. **Move the halo onto the key itself** as a `box-shadow` on `.keypad-key`, no pseudo-element. A
   shadow on the transformed element rasterises with that element's layer rather than as a
   separately-scaled child. Costs the parent plan's "painted once, never repainted" property and would
   need re-measuring, which is why it is last.

**Definition of done:** the pressed key just pops out, and nothing is pinned. Update Status and
Hand-off Notes (the new magnification arithmetic, what `dist/` confirmed, before/after screenshots of
a pressed key in both themes), then stop.

---

## Phase 2 — Drop the rack-focus blur, keep the dim

**Goal:** take the retreat the parent plan documented. The other keys still dim and fall back; they
no longer blur. This is the frame-rate fix **and** the readability fix, in one deletion. No git.

**Scope (in):** `app/src/styles/index.css` — the two rack-focus rules (**:1564**, **:1574**) and
their reduced-motion counterpart (**:2510**).

**Scope (out):** everything else. In particular do **not** re-tune the blur to a smaller radius — the
cost is the raster pass, not the radius, and a 1px blur on eleven keys costs nearly what 2.5px does.
It is a deletion.

**What to change:**

1. **Remove `filter` from both rack-focus rules.** Keep `opacity: 0.84` / `0.86` and keep both
   `transform` recedes — those are compositor-only and free. Keep `saturate(0.85)`? **No**: it is the
   same `filter` property and the same raster pass. It goes with the blur.
2. **Remove the now-dead `filter: none` from the reduced-motion rule (`:2512`)**, and update that
   rule's comment — it currently explains at length why the blur needed an explicit reset, and that
   reason will no longer exist. `transform: none` and `opacity: 1` stay.
3. **Rewrite the big explanatory comment above the rack-focus block (`:1525`–`:1563`).** It currently
   describes a four-cue design including the blur, and names the retreat as hypothetical. It must now
   record that **the retreat was taken, on 2026-07-28, because of the driver's iPhone X**, so the
   next person to read it does not "restore" the blur thinking it was lost by accident.
4. **Check the `qf-chip` transition list (`:1498`) and the key's (`:1261`)** — `filter` was never in
   either, so nothing to remove, but confirm rather than assume.

**Acceptance criteria:**

- `filter` appears nowhere in any `.console-tray.is-busy` rule. Confirm in `dist/`, and confirm the
  only remaining `filter` transitions in the built CSS are the three pre-existing ones the parent
  plan identified (`.add-button`, `.pay-chip-icon`, `.pay-seg-btn`) — none of which are on this tray.
- Pressing a key still visibly pushes the rest of the pad back and dims it. Screenshot it: the depth
  should still read. If it reads flat, say so in the notes rather than quietly re-adding blur —
  that is a decision for the user, not for the session.
- **The other eleven digits are legible while a key is in the air.** This is the readability half of
  the fix and is the easier one to confirm; it is also the one the driver will actually notice.
- Reduced motion still holds the pad sharp, level and fully lit, with the scrim at `opacity: 0`.
- `is-busy` still rises once and clears once through a fare typed at speed — the existing tests in
  `Keypad.test.tsx` and `TodayScreen.test.tsx` cover this and must stay green **without being
  loosened**. They assert the DOM contract, not CSS, so they should be untouched by this phase; if
  one breaks, something unintended changed.
- All checks green from `app/`, zero warnings.

**Definition of done:** the blur is gone and the depth still reads. Update Status and Hand-off Notes
(what the pad looks like without it, and whether you think it holds up), then stop.

---

## Phase 3 — The app-wide compositing tax

**Goal:** the constant per-frame cost the whole app pays regardless of the keypad. Smaller than
Phases 1–2 and deliberately conservative. No git.

**Scope (in):** the tab bar's backdrop blur, and a `will-change` audit across `index.css`.

**Scope (out):** the Firestore subscription (**non-goal**, see above), any layout or colour change,
anything that alters what a surface looks like on a desktop screenshot beyond the blur radius.

**What to change:**

1. **The tab bar (`:565`).** `blur(22px) saturate(1.7)` is a full-width live pass every frame
   anything scrolls under it. Backdrop-blur cost scales with radius, so **cut the radius
   substantially and drop the `saturate`.** Judge the new value against the two things the bar exists
   to do: stay legible over scrolling Stats content, and look like frosted glass rather than a solid
   slab. Note the value chosen and why.
   - The `@supports not (...)` fallback at **:574** already defines a near-solid bar. Leave it — it
     is the escape hatch if Phase 4 says the bar is still too expensive.
2. **Audit every other `will-change` in `index.css`.** Grep for it. For each, ask: is this element
   animated *often*, and is the hint buying anything a transform/opacity transition would not get
   anyway? Remove the ones that are permanent hints on elements that animate rarely. **Be
   conservative** — this phase should not be a sweep of the whole stylesheet, and anything on the
   sheets, the hero or the toasts is out of scope unless it is obviously a permanent hint on a
   rarely-animated element. List every one you removed and every one you kept, with the reason.

**Acceptance criteria:**

- The tab bar still reads as frosted glass in both themes and stays legible over scrolled Stats
  content. Screenshot both themes, over content, before and after.
- The `@supports` fallback is intact and still produces a legible bar.
- Every `will-change` removal is listed in the hand-off notes with its justification. Any you were
  unsure about, keep and say so.
- Nothing moves, resizes or recolours. All checks green from `app/`, zero warnings.

**Definition of done:** the constant cost is lower and nothing looks different. Update Status and
Hand-off Notes, then stop.

---

## Phase 4 — On-device pass and the pop re-tune

**Goal:** the only phase that can actually close this out. Get the build onto the driver's iPhone X,
confirm the artifact is dead and the frame rate holds, and **then** decide what `--keypad-pop` should
be. No git for the app change until Phase 5, but this phase may need a preview deploy.

**Scope (in):** verification on the device, and — if the answer is that 4.5 is too much — a change to
the single `--keypad-pop` token, in the one place it is declared.

**Scope (out):** any structural change. If Phases 1–3 did not fix it, this phase does **not**
improvise: it records what it saw and hands back to Phase 1's **If it does not work** list.

**How to get it onto the phone.** The repo deploys previews from CI on a PR
(`build_and_preview` / `Deploy Preview`, both seen green on #24). Coordinate with the user — they own
the phone and the Firebase console. Do not assume a URL; ask.

**The questions to put to the driver, phone in the cradle:**

1. **Can he still tell which key he pressed — with his thumb on it?** Ask this **first**, and ask it
   before mentioning the square, so the answer is not contaminated. The halo existed precisely because
   his thumb covers the key at cradle distance; it is gone, and the flood plus the launch now carry
   the whole press on their own. **This is the question this plan is most likely to get wrong**, and
   the only person who can answer it is the man holding the phone. If the answer is no, go to
   **Phase 1 → If the halo has to come back** and do not improvise.
2. **Is the square gone?** Press a key in the middle of the pad and one in the top row. Compare
   against `issue.png`. Pass/fail, and the reason for Phases 1 and 3.
3. **Does it hold frame rate during fast entry?** Type a four-digit fare at speed, several times.
   The parent plan's Phase 4 measured this in desktop Chrome and it proved nothing.
4. **Is 4.5 still right on a real screen at real distance?** It was signed off from a mockup on a
   desktop. It has never been judged on the target device with the rendering correct — and it now has
   to carry more of the message than it did, with the halo gone.
5. **Does the popped top-row key get in the way of reading the amount?** Measured in the parent plan
   as a real 12.3px overshoot that crosses `.amount-rule` and overlaps `.amount-pounds` — and the
   mockup does the same, so this is a genuine design question, not a bug. It has been open since
   PR #24 and is still open. Get an answer.

**If it is still slow after all three phases** — the contingency, and it is a real one, not a
formality. The driver is on a 2017 phone; there is a floor. The move is a **user-visible setting**,
not more micro-tuning: a "reduced effects" switch in the Settings sheet (which already houses the
accent presets and the quick-fare editor, so there is a home for it) that turns `--keypad-pop` down
and drops the scrim. **Do not build it speculatively.** Build it only if Phase 4 says it is needed,
and if it is needed, it is its own phase or its own plan — bring it back to the user rather than
extending this one silently.

**Acceptance criteria:**

- All four questions above have an answer from the driver, recorded verbatim in the hand-off notes.
- If `--keypad-pop` changes, it changes in **one place** and the new value is justified in the notes.
  Both compact surfaces still clear `.edit-pad-exp-in`'s fold at whatever the new number is —
  re-check, since the compact override is `1` regardless and the console value is what moved.
- If anything is still wrong, the notes say exactly what, with a photograph, and point at the
  specific documented next move rather than proposing a new theory.
- All checks green from `app/`, zero warnings.

**Definition of done:** the driver has used it and it is right, or the notes say precisely how it is
still wrong. Update Status and Hand-off Notes, then stop.

---

## Phase 5 — Commit and PR

**Goal:** one clean branch, one PR, nothing else swept in.

**Scope (in):** git only.

**Before you start:** `main` is at `1f8f374` (the #24 merge). Fetch and check whether it has moved
again — it did between Phases 4 and 5 of the parent plan, which is why that plan's Phase 5 notes read
the way they do. **Cut the branch from `origin/main`**, not from whatever is checked out.

**Acceptance criteria:**

- Branch off current `origin/main`, one commit, a clear message describing the *fix* rather than the
  mechanism.
- **Only the files this plan touched are staged**, plus this document. Everything else in the repo
  root stays untracked: `daily_logs.csv`, `daily_log.csv`, `issue.png` and the other loose images,
  every `migration/` file, `run.bat`, `run-prod.bat`, `docs/sound-effects-mockup.html`. Confirm
  `app/.env` and `migration/serviceAccountKey.json` are still ignored via `git check-ignore`, and
  grep the staged diff for key/token/password patterns before pushing.
- **All four checks run locally from `app/` immediately before pushing**, all green, zero warnings.
  CI proves the app builds and deploys; it does **not** run the tests.
- The PR body states plainly what was wrong on the phone, what was traded away (the rack-focus blur)
  and why, and — if Phase 4 left anything open — carries it under a "Before merging" heading. The
  parent plan did exactly this and the gate still got missed, so if there is an open gate, **say so
  to the user in the chat as well as in the PR.**
- Update `MEMORY.md` with a one-line pointer to this plan, per the memory convention.

**Definition of done:** PR open, CI green, URL recorded in this document. Update Status and Hand-off
Notes, then stop.
