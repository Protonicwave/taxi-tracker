# Sound: the Consequence Ladder

A focused plan to give the driver what he asked for, button sounds, without turning his earnings
app into a toy. **Four sounds, ranked by stakes, and ten interactions that stay deliberately
silent.** Each phase is executed in a **separate chat session**. This document is the single
source of truth for progress and hand-off between sessions.

The approved design is `docs/sound-consequence-mockup.html`. Read the background plans only if
you are new to the project: `KEYPAD_LATENCY_PLAN.md` (why the press path is the way it is) and
`CASH_CARD_PLAN.md` (the payment method the trips carry).

**This plan changes nothing about the data.** No Firestore field, no rules change, no migration,
no change to what a fare is or when it is written. It adds feedback on top of flows that already
work, plus two or three switches in Settings.

---

## Sizing note (read before you start a phase)

Every phase below is scoped to **one session at medium effort**. Each names the files in scope,
says what is out of scope, and lists acceptance criteria you can check without guessing. If a
phase looks like it is growing past its file list, that is a signal you have drifted, not a
signal to keep going. Stop, finish what the phase asks for, and write the rest into the hand-off
notes for the next session.

Do not read the whole codebase. Each phase names what to read.

---

## ▶ START HERE (read this first, every session)

**Protocol for each session:**

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the **Status** table below. The row marked **`→ CURRENT`** is your phase.
3. Read that phase's full section, plus the shared sections that apply to every phase:
   **Design intent and non-negotiables**, **The four sounds**, **What stays silent**,
   **How it works today**, and **What changes, by zone**. Also read the parent
   `IMPLEMENTATION_PLAN.md` sections **Engineering Standards** and **Visual Source of Truth**;
   the same bar applies here.
4. Open `docs/sound-consequence-mockup.html` in a browser **with the sound on**. Type a fare and
   press Add. Turn on "Make the next save fail" and press Add again. Open the hero and delete a
   trip. Turn on the radio and press keys. That is the target. Match it, relative to the
   codebase.
5. Do the work. Meet **every** item in the phase's **Acceptance criteria**.
6. **Before you finish:** update the **Status** table (mark the phase `DONE`, move the
   `→ CURRENT` marker to the next phase), fill in **Hand-off Notes** for that phase with anything
   the next session needs (decisions, deviations, gotchas, final names), and save this file.
7. Do **not** start the next phase. Stop, so the user can open a fresh chat.

**Golden rules:**

- **Four sounds, no fifth.** Saved, Failed, Deleted, Tick, with the backspace tick as a variant
  of the fourth. Anything else that wants a sound is out of scope and goes in the hand-off notes,
  not in the code.
- **Silence is a feature, not an omission.** The list under **What stays silent** is a
  specification. Adding a sound to a tab switch or a sheet is a regression even though nothing
  breaks.
- **Synthesised, never a file.** Oscillators, one noise buffer and gain envelopes. No `.mp3`, no
  `.wav`, no asset, nothing new for the service worker to cache and nothing that can fail to
  load. This is also what keeps the app fully working offline.
- **A sound must never delay a press, and must never gate a render.** It hangs off the pointer
  event that already fires. The keypad's press path is signed off and measured (`PR #26`); if
  your change makes it slower, the change is wrong, not the path.
- **A sound must never break a save.** Every audio call is wrapped so a thrown or blocked
  `AudioContext` is swallowed. Losing a fare because a noise failed is the worst outcome in this
  plan by a wide margin.
- **The context is created on a user gesture, never at module load.** Safari and standalone PWAs
  refuse audio otherwise, and an eagerly created context also costs battery. Create on first
  touch, resume if suspended, then reuse one context for the life of the app.
- **Mix, never duck.** He drives with the radio or a nav app playing. If a digit press interrupts
  or lowers his music, the feature is dead on arrival and he will turn it off the same day. Test
  it with real audio playing on the device.
- **Preferences are device local.** `localStorage`, keys prefixed `taxi:`, exactly as
  `lib/theme.ts` and `features/trips/lastMethod.ts` already do. Not Firestore, because this is a
  property of the phone in the cradle, not of the account.
- **Off is respected everywhere.** With the master switch off nothing makes a noise, including
  the ladder's most important sound. No "but this one matters" exception in the code.
- **No new dependency.** Web Audio is in the platform.
- **Tests cover the policy, not the waveform.** jsdom has no Web Audio, so tests prove what the
  code decides (does it play, is it gated, is it silent when off), never how it sounds.
- Keep the app fully working and all checks green at every phase boundary.
- Never commit secrets. Git and the PR happen **only** in the final phase.
- Every automated check must be green from inside `app/`: `tsc -b`, `eslint . --max-warnings 0`,
  `vitest run`, `vite build`. On the Bash tool prefix Node commands with
  `export PATH="$PATH:/c/Program Files/nodejs"` (Node v26.4.0, npm 11.17.0 on this machine).
  Note that `vitest` does not run in CI, so a red test here is only caught here.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | The sound engine, with nothing wired to it | DONE |
| 2 | The switches in Settings, and honest haptics | DONE |
| 3 | The three that matter: Saved, Failed, Deleted | DONE |
| 4 | The tick, without costing a millisecond | DONE |
| 5 | The pass: silence audit, mixing, offline, latency | DONE |
| 6 | Commit and PR | DONE |

**All six phases complete.** The feature is shipped to
[PR #33](https://github.com/Protonicwave/taxi-tracker/pull/33), CI green. Nothing is left to
build. What remains is not a phase: **five device checks in the car**, written into the PR body as
merge gates, that only the driver can answer.

**Follow-up, 2026-08-06 — the loudness pass.** Device check 3 came back **failed**: at 40mph with
the radio on, the sounds were not there. Fixed on `feat/louder-sounds` against the bench at
`docs/sound-louder-mockup.html`, which renders these voices offline and measures them. See the
note at the top of the Hand-off Notes.

**Last updated:** 2026-08-06 (the loudness pass, on top of a closed plan.)

### Hand-off Notes
_(Each session appends its notes here on completion, newest at the top.)_

#### Follow-up — the loudness pass (2026-08-06)

**The diagnosis was wrong until it was measured.** `MASTER_LEVEL` looked like the knob; it was not.
0.6 → 1.0 is +4.4dB and 1.0 is the ceiling. The real gag was that `engine()` called
`ctx.createDynamicsCompressor()` **bare**, so it ran the Web Audio defaults — threshold -24dB,
ratio 12:1 — squashing every peak of every sound all the time. Rendered offline, the shipped Saved
peaked at **-15.3 dBFS** and the tick at -44.7. That is the whole bug.

**Three levers, not one.** Master to 1.0; the compressor retuned as a limiter (-4dB, 3:1) with
`MAKEUP_LEVEL` 1.8 after it; and a re-voicing that moves energy **up** the spectrum, because a car
cabin masks low frequencies and barely touches 2kHz — the Saved thud 150→210Hz, the ticks
1900→2600Hz, Failed's lead voice a sawtooth with an octave above it. The re-voicing costs nothing
on a meter and is most of what he actually gains.

**The chosen rung clipped, so it grew a ceiling.** He picked the loudest rung on the bench; measured,
its Saved peaked at **+2.3 dBFS**, i.e. hard-clipping against the destination. A limiter with a real
attack always lets the first millisecond of a transient through, so the fix is not a smaller number
but a last node: `ceiling()`, a `tanh` waveshaper that is unity-gain for everything quiet and rolls
off the last few dB. Level kept, clipping impossible. Measured on the shipped code end-to-end
(esbuild the module, drive it from an `OfflineAudioContext` in Chrome): every voice now peaks under
-1.6 dBFS, with RMS up **~15dB** on Saved and Deleted, ~12dB on Failed, ~9dB on the two key sounds.

**The ticks scale separately and must stay that way.** `KEY_LEVEL` (1.6) is deliberately far below
`VOICE_LEVEL` (2.8): four ticks fire per fare, and matching them to Saved makes typing an amount
drown out the confirmation at the end of it. `sfx.test.ts` now holds that ordering.

#### Phase 6 — commit and PR

**PR [#33](https://github.com/Protonicwave/taxi-tracker/pull/33), CI green** (Deploy Preview,
run 31051649587, 14s). Branch `feat/sound-effects`, commit `ccf2861`, one commit, **16 files,
+3236/-12**.

**Branching was simpler than the plan feared.** PR #32 (cash/card split) merged while Phase 5 was
running, so `origin/main` was at `77a9fce` and the tree of the old `feat/cash-card-split` branch
was already identical to it — `git diff HEAD origin/main` was empty. Cutting `feat/sound-effects`
from `origin/main` therefore carried the whole working tree across with no rebase, no conflict and
nothing rewritten. The plan's warning about stale local `main` still stood: local `main` was
**91 commits behind**.

**What went in, and what was left on the floor.** The 16: the four new `lib` files (`sfx.ts`,
`sfx.test.ts`, `feedback.ts`, `feedback.test.ts`), the five touched source files (`TodayScreen.tsx`,
`Keypad.tsx`, `QuickFares.tsx`, `SettingsSheet.tsx`, `main.tsx`), their five test files, plus
`index.css`, `docs/sound-consequence-mockup.html` and this plan. Deliberately **not** staged and
still sitting in the working tree: the modified `daily_logs.csv` and `migration/package.json`, and
every untracked item — `daily_log.csv`, the nine loose `.PNG`/`.jpeg` screenshots, the four
`migration/*.mjs` scripts and `package-lock.json`, `run.bat`, `run-prod.bat`,
`docs/cash-card-split-mockup.html` and `docs/sound-effects-mockup.html` (the earlier exploration,
correctly excluded). `gh pr create` warned "21 uncommitted changes"; that is exactly this clutter
and is expected, not a problem.

**Secrets.** `git check-ignore -v` confirmed before staging: `app/.env` is caught by `.gitignore:3`
and `migration/serviceAccountKey.json` by `.gitignore:2`. Neither was ever a candidate.

**Checks, from `app/`, immediately before the commit.** `tsc -b` clean, `eslint . --max-warnings 0`
clean, `vitest run` **396 tests in 30 files**, `vite build` green with the precache still at
**20 entries (1705.16 KiB)** and no audio asset — the same count as before Phase 1, which is the
number that proves the synthesised-not-a-file rule held all the way to the build output.

**One gotcha for whoever runs the checks next.** The Bash tool's working directory persists between
calls, so a `cd app` in one call means the next call is *already* in `app/` and a second `cd app`
fails with "No such file or directory". Run the four checks with bare `npx …` after the first `cd`,
or use absolute paths.

**Nothing was changed to make this phase pass.** No source file was touched in Phase 6; the diff is
Phase 1–5's work plus this note.

**What is actually outstanding, for the user.** Only the five device gates in the PR body, in the
car, on his phone: mixing with music/nav, behaviour on silent, Saved audible and Failed distinct at
cradle distance, whether the tick survives a full shift, and whether the cold first press feels
slow. Gate 5 is the one with a fix already measured and waiting (Phase 5's finding 4 — prime via
`requestIdleCallback` on the first `pointerdown` anywhere); apply it only if he says yes, and verify
it on his phone rather than here.

#### Phase 5 — the pass

**No source file changed.** The diff for this session is this plan file and nothing else, which is
what the brief asked for. All four checks green from `app/`: `tsc -b`, `eslint . --max-warnings 0`,
`vitest run` (396 tests, 30 files) and `vite build`. Precache still **20 entries**, still no audio
asset in `dist/`.

**How it was verified, and why the method is worth reusing.** A throwaway Vite harness mounted the
**real `AuthedApp`** — both tabs, the real `Keypad`, `QuickFares`, trips sheet and Settings sheet —
wrapped in the real `AuthProvider`, with Web Audio instrumented at `AudioContext.prototype` so every
node the engine builds is recorded and each voice identified by its signature (oscillator count,
buffer count, filter type, and oscillator frequency to tell Deleted from Backspace). Firestore was
left **unauthenticated on purpose**: the rules' catch-all (`allow read, write: if false`) denies
every write, so the app runs for real, Add produces a genuine server-side rejection, and **nothing
is ever written to the driver's data**. Harness deleted; `git status` carries only the intended
files plus the pre-existing clutter.

**1. Silence audit — passed.** The inspection half is conclusive and is the stronger argument:
`sfx.ts` is the **only** file in the app that touches Web Audio at all, and `playSound` has exactly
**five call sites** — three in `TodayScreen.tsx`, one in `Keypad.tsx`, one in `QuickFares.tsx`. A
sound cannot originate anywhere else. In the browser, every one of these was confirmed to create
**zero** audio nodes: the category chips, the cash/card toggle, the hero opening the trips sheet,
closing it, the tab switch to Stats, scrolling, the tab switch back (which runs the hero count-up),
opening Settings, and all three Feedback switches.

Not reachable while unauthenticated, so covered by inspection only: the calendar zoom, the period
arrows and the Stats day cards (Stats renders its "Can't load your figures right now" state,
because reads are denied too), and the day rollover.

**One thing found that the plan never named.** The **Settings quick-fare editor's** on-demand keypad
ticks, and its ⌫ gives the backspace variant. Confirmed in the browser, not just reasoned about. It
is the same `Keypad` component, so this is by construction rather than a sixth call site or a fifth
sound. **Left as is**: a keypad that ticks wherever it appears is more consistent than one that goes
quiet inside a sheet, and Key clicks switches it off with everything else.

**2. Offline — passed, and it demonstrates the whole design in one sequence.** With the browser
offline: typing ticks normally; **Add sounds Saved and nothing else**, because offline the write
never settles and the fare is saved all the same; and on reconnect the rules reject it and **Failed
arrives on top**. That is exactly the behaviour Phase 3 argued for, observed rather than asserted.
No audio asset in the build and nothing new for the service worker to cache — the precache has been
20 entries since before Phase 1.

**3. Failure is reachable, and here is how to provoke it again without touching real data.** Run the
app unauthenticated (any harness that mounts `AuthedApp` without signing in) and press Add. The
optimistic write goes out, `transactions` requires `isAllowedUser()`, the server rejects it, and
`persist`'s catch fires for real. Observed: **`['saved', 'failed']`**, in that order, from a real
rejected write and not from a test double. Nothing is written, because the rejection is the point.

**4. First gesture, and the cold start — the real finding of this phase.**

Before any gesture the app is completely inert: **no `AudioContext` exists (`contexts: 0`), no audio
node has been built, and nothing has been thrown or logged.** The first press then makes a sound.
Both halves of the acceptance criterion hold.

But the cost of that first press is **much worse than Phase 4 recorded**, and it should not be
buried. Measured in the real app, on the real keypad, timing the whole native `pointerdown`
dispatch:

| Press | Dispatch |
|-------|---------:|
| first of the session (cold) | **244.2ms** |
| every press after it | 2.3 – 2.7ms |

Isolated, one fresh Chrome process per row, because only the **first** context in a process pays to
open the audio output device:

| What | Cost |
|------|-----:|
| first `new AudioContext` in a Chrome process | **150 – 180ms** |
| a second context in a page that already has one | 0.3ms |
| `latencyHint` `interactive` vs `playback` vs default | no difference |
| headless vs headed Chrome | no difference |

So it is not the engine's graph, not the noise buffer, and **not** `latencyHint: 'interactive'` —
there is no cheap tuning fix. It is the browser opening the audio device, once per process. Note
this **does not reconcile with Phase 4's 37.8ms**; same machine, but ~4× apart, and neither headless
mode nor the constructor options explain the gap. Since two desktop configurations disagree by that
much, **no desktop number here can be extrapolated to his iPhone X.** The magnitude on the only
device that matters is unknown.

**Priming works, and the fix is measured.** Building a context earlier drops the first tick from
~154ms to ~4.5ms. Creating one at page load with **no gesture at all** still pays the full cost at
creation (the context comes up `suspended`, and the cost is *not* deferred by the autoplay policy),
which is the key fact: a warm-up genuinely moves the cost rather than merely relocating the stall.

**Decision: not fixed here, and this needs the driver, not a quiet code change.** Three reasons.

1. **Phase 4's proposed fix does not work for the case that matters.** "Prime on the first
   `pointerdown` anywhere" assumes there is an earlier gesture. On a cold launch he lands on Today
   and his first touch *is* a digit, so priming would simply move the 244ms onto that same press.
   Measured: the gesture that primes pays ~150ms whichever gesture it is.
2. **Every variant that would actually work contradicts a signed-off golden rule** — "the context is
   created on a user gesture, never at module load" — and that rule is not mine to overturn.
3. **It cannot be validated where it counts.** iOS Safari has historically been strict about
   unlocking a context that was created outside a gesture. Shipping a blind change to the unlock
   path could cost the feature *entirely* on his phone, which is far worse than a one-off hitch.

**If he says the first press feels slow, this is the fix to apply** (a Phase 7, not a quiet patch):
on the first `pointerdown` anywhere in the app, schedule `primeSound()` via `requestIdleCallback`
rather than calling it inline. The press itself stays at ~2ms and is silent; the context is warm
well before the second digit; and it relies on sticky user activation, which both Chrome and modern
Safari honour. That is one new exported function in `sfx.ts` plus one boot-time listener, and it
must be verified on his phone rather than here.

**5. Switches — all four combinations pass, and survive a reload.** Driven through a reload each
time, pressing a digit and then asking the engine for Saved:

| `sounds` | `keyClicks` | Heard | Contexts built |
|---------|------------|-------|---------------:|
| on | on | `tick`, `saved` | 1 |
| on | off | `saved` | 1 |
| off | on | nothing | **0** |
| off | off | nothing | **0** |

Master off does not merely mute — **no `AudioContext` is ever constructed**, so an off switch costs
nothing at all. Every combination survived the reload with the stored values intact. The three
switches were also toggled through the **real Settings sheet**: each flipped its own preference,
each was silent, and turning them back on restored all three.

**6. The device gates.** Five, not four — the fifth is new, from finding 4 above. They are written
into the Phase 6 PR body below, ready to paste; Phase 6 should use that text rather than
re-deriving it.

**7. Decided not to change.** The Settings editor keypad ticking (finding 1, consistent by
construction). The `saved`-then-`failed` pair on a rejected add (Phase 3 was right; it is honest and
it matches the toasts, and gate 3 asks him whether it is confusing at cradle distance). The ambient
audio session, which mixes with his music but obeys the hardware silent switch — gate 2 is the only
way to settle that, and he cannot have both. The cold-start hitch, per finding 4.

**Notes for Phase 6.** Nothing is owed and nothing is blocked. The PR body below already carries all
five gates. `docs/sound-consequence-mockup.html` and this plan file are in scope; the loose `.PNG`
files, `daily_log.csv`, `migration/` scripts, `run*.bat` and `docs/sound-effects-mockup.html` are
not.

#### Phase 4 — the tick

**Two lines, exactly where the plan said.** One in `Keypad.tsx`'s existing `press()`, on the
pointer-down path, before `onKey`: `playSound(key === 'back' ? 'backspace' : 'tick')` — the same
call with a different name, not a second code path. One in `QuickFares.tsx`'s existing `onClick`,
before `onPick`. No listener, no effect, no state, and nothing that was already there moved. No
preference check at either site: the engine owns the gate, so Key clicks and the master both apply
without the call sites knowing. The keyboard and VoiceOver route ticks too, for free, because it
goes through the same `press()`.

**The measurement, which is the point of this phase.** Desktop Chrome via Playwright, against a
throwaway Vite harness (`harness.html` + `src/harness.tsx` + `vite.harness.config.ts`, built to the
scratchpad so the repo's own config and `dist/` were never touched) that mounted the real `Keypad`
and `QuickFares` inside a `TodayScreen`-shaped console — amount in parent state, `useCallback`ed
`onKey`, busy flag written onto the tray by hand. **Two full production builds were compared: the
shipped code, and the same tree with the two `playSound` lines stripped.** All of it is deleted;
`git status` carries only the intended files plus the pre-existing clutter.

What is timed is the whole synchronous `pointerdown` dispatch — the light, the timer, the tick, the
digit and React's flush of the parent re-render, which for a discrete event all lands inside the
`dispatchEvent` call. 41 presses 120ms apart, run in **both orders** (the first variant to run
absorbs cold-rasterisation cost):

| Variant | Cold 1st press | Median | p90 | Max |
|---------|---------------:|-------:|----:|----:|
| before (no tick) | 2.1ms | 0.20ms | 0.50ms | 0.70ms |
| after (tick) | 44.4ms | 0.50ms | 1.00ms | 1.10ms |
| after (tick), 2nd run | 7.4ms | 0.45ms | 0.90ms | 1.20ms |
| before (no tick), 2nd run | 1.5ms | 0.30ms | 0.50ms | 0.50ms |

**Warm, the tick costs about 0.2ms of a 16.7ms frame.** That is not measurably worse in any sense
the driver can feel, and the bar is met.

**The cold first press is the finding, and it is not small.** Broken down separately in the same
browser: `new AudioContext({latencyHint:'interactive'})` costs **37.8ms the first time in a Chrome
process** and 2.7ms on a later page in that same process; a *second* context in a page that already
has one costs 0.2–0.4ms. So it is not the engine's graph (0.2ms) and not the 0.4s noise buffer
(1.4ms, 19200 frames at 48kHz) — it is the browser opening the audio output device, once. Phase 1
warned to measure this press specifically; it was right to.

For the driver that is a **one-off ~40ms hitch on the very first key press after a cold launch**,
about two and a half frames, and it delays the key's light as well as the digit, because the paint
only happens once the handler returns. Every press after it is the 0.5ms row above.

**Deliberately not fixed here, because fixing it leaves this phase's file list.** The fix is to
build the context on an earlier gesture instead of on the first thing the driver actually cares
about — a `primeSound()` on the engine, called from the first `pointerdown` anywhere in the app
(unlocking, a tab, opening a sheet). That is `sfx.ts` plus a boot file, i.e. Phases 1 and 2's
territory, and the plan is explicit that a phase growing past its files is drift. **Phase 5 should
decide it**, and its step 4 ("first gesture ... cold start") is already the right place: note that
priming would be a warm-up, not a sound, so it does not breach "created on a user gesture".

**Fast entry: nothing dropped, nothing smeared.** £12.50 typed on a warm context at 40, 60 and 90ms
between digits gives five presses and **five distinct ticks** every time, spaced 40/50.7,
61.3/58.7 and 98.7/90.7ms on the audio clock — the ±5ms wobble is the 2.67ms render quantum, not
jitter in the press. The tick is 22ms long, so even at a 40ms gap they do not overlap. Counted by
instrumenting `AudioContext.prototype.createOscillator`, since one tick builds exactly one.

**One cold-start artifact worth knowing.** On the very first press the context has just been built
and `currentTime` has not started advancing yet, so a fare typed immediately schedules its first
two ticks about 10.7ms apart on the audio clock rather than at the typing gap. It affects the first
press of a session only, and priming (above) would remove it too.

**One file outside the phase's list changed, and it had to.** `TodayScreen.test.tsx`: three of
Phase 3's tests assert the exact sequence of sounds, and typing a fare to reach Add now asks for a
tick per digit. Test-only, no source change. `played()` is kept as the full record and a
`consequences()` helper drops the two key sounds for the assertions that are about Saved and
Failed; the master-switch-off test asserts **unfiltered** `['tick','tick','saved','deleted']` on
purpose, because silencing the ticks is part of what that switch has to do. The Saved test now
installs its audio-layer watcher *after* the digits are typed, so what it proves reached the
context is Saved and not a tick.

**Tests (+10, 396 total).** 7 in `Keypad.test.tsx` (a digit ticks once and reaches the audio layer;
`00` and `0` tick like any other key; ⌫ asks for `backspace`; a fare typed at speed gives one tick
per digit and never a second from the click that follows each press; the keyboard ticks too; Key
clicks off silences both while `playSound('saved')` still reaches the layer; the master off
silences everything). 3 in `QuickFares.test.tsx` (a chip ticks once and never sounds Saved, and the
two switches). Both files use Phase 3's harness pattern — `@/lib/sfx` mocked with `importOriginal`
so `playSound` is recorded and then really called, a top-level `beforeEach` restoring both switches
and calling `initFeedback()`, and an `afterEach` clearing the context factory.

**Checks.** `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (396 tests, 30 files) and
`vite build` all green from `app/`. Precache still **20 entries**, still no audio asset in `dist/`.
The engine itself weighs about 3.4 kB raw / 1.2 kB gzipped (measured as the harness delta), but it
has been in the shipping bundle since Phase 2 imported it, so this phase adds two call sites and
essentially no bytes.

**Notes for Phase 5.** Three things are owed. (1) The cold-start decision above — it is the only
open question this phase raised. (2) Phase 3 left you the two-sound `saved`-then-`failed` sequence
to judge at cradle distance. (3) All four combinations of the two sound switches now have something
to hear on both sides, so the switch matrix in step 5 is finally testable end to end.

#### Phase 3 — Saved, Failed, Deleted

**Three lines, exactly where the plan said.** `TodayScreen.tsx` only, plus its test file:
`playSound('saved')` in `addTrip` beside `show('Trip added')` and the button flash;
`playSound('failed')` in `persist`'s `catch` beside the toast, which covers a rejected add, edit
and delete with one line; `playSound('deleted')` in `removeTrip`, where both delete routes meet.
No preference check at any call site — the engine owns the gate, as Phase 2's notes required.
Nothing about the optimistic write flow, the toasts or the timings moved.

**`saveEdit` is deliberately silent** and now says so in a comment, so a later session does not
"fix" the omission. An edit is a correction he is looking straight at.

**One thing the phase brief asks for that cannot exist, and what was built instead.** Step 5 wants
a test that "a failed save produces the failure sound and not the saved sound". It cannot, and
should not: the app writes optimistically, so at the instant of Add there is nothing to know. Saved
fires at the point of action on exactly the rule the toast follows — it must, because offline the
promise never settles and the fare *is* saved — and a rejection arriving later puts Failed on top.
That is the same pair the driver already gets in the toasts today ("Trip added", then "Could not
save trip"). The acceptance criteria are met as written; the tests encode the honest behaviour:
a rejected add plays `['saved', 'failed']` in that order, and a rejected **edit** plays `['failed']`
alone, which is the case where "failed and never saved" is actually true. **Phase 5 should confirm
the two-sound sequence is not confusing at cradle distance** — if it is, the fix is a decision for
the driver, not a quiet code change.

**The test harness, and why it is not a plain stub.** `@/lib/sfx` is mocked with
`importOriginal`, so `playSound` is **recorded and then really called**. The consequence is that
these tests exercise the shipping gate rather than a mock of it: the "master switch off" case turns
the real `taxi:sounds` preference off through `setFeedbackPreference`, hands the engine a context
factory, and proves nothing reaches the audio layer — the factory is never called, so no context is
even built. The call sites still *ask* in that case, deliberately, because the gate belongs in one
place.

Two harness details worth keeping: the top-level `beforeEach` restores both sound switches and
calls `initFeedback()` (the preference cache is module level and would otherwise leak between
tests), and a top-level `afterEach` calls `setAudioContextFactory(null)` to clear the engine's
sticky "audio is impossible here" flag, which jsdom sets on the first real play. Rejections are
staged with `mockImplementationOnce`, not `mockReturnValueOnce`: a pre-built rejected promise sits
unhandled until the click reaches it and Node reports it as an error even though the test passes.

**Tests (+7, 386 total).** Saved fires once and reaches the audio layer; a rejected write sounds
Failed alongside the toast; Deleted fires once from the trips sheet and once from the edit sheet
(neither route doubles up); a successful edit is silent; a rejected edit sounds Failed and never
Saved; the master switch off silences everything and builds no context.

**Checks.** `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (386 tests, 30 files) and
`vite build` all green from `app/`. The precache is still **20 entries** and there is still no
audio asset in `dist/`. `git status` shows only the two intended files plus the pre-existing
unrelated clutter.

**Notes for Phase 4.** Nothing is owed. `playSound('tick' | 'backspace')` is ready and gated on
key clicks *and* the master. Remember Phase 1's warning when you measure: the **first**
`playSound` of a session pays for the `AudioContext` construction and a 0.4s noise buffer, and
after Phase 3 that first call may now be a *Saved*, not a key press — so measure a cold first
press specifically, with a fresh page load and no fare added first.

#### Phase 2 — the switches, and honest haptics

**The module.** `app/src/lib/feedback.ts`, with `feedback.test.ts` beside it. It owns all three
switches, not just the two sound ones, because Haptics is the same kind of thing and splitting it
would have meant two storage modules for one Settings section.

**Storage keys and defaults.** All three device local, `taxi:` prefixed, all defaulting **on**:

| Key | Governs |
|-----|---------|
| `taxi:sounds` | the master — every sound, including Failed |
| `taxi:keyClicks` | `tick` and `backspace` only |
| `taxi:haptics` | the keypad's existing `navigator.vibrate(7)` |

Values are the words `on` / `off`, so the keys read in devtools. The read is **deliberately
asymmetric**: only the exact string `off` turns something off, so missing, junk, or a value from
some future version all mean on. Being wrong in that direction gives an untouched driver the
feature and can never let a corrupted key silence the sound that stops him losing a fare.

**The API.** `readFeedbackPreferences()` (cached, stable by identity until a switch moves — it is
both the engine's per-press read and the `useSyncExternalStore` snapshot),
`setFeedbackPreference(name, value)`, `hapticsEnabled()`, `initFeedback()`, and
`useFeedbackPreferences()` for the sheet. Storage failures are swallowed at both ends; a write that
cannot persist still holds for the session.

**The seam is filled, and it needed one line outside the phase's file list.** `initFeedback()` calls
Phase 1's `setSoundPreferencesSource`, and it is called from `main.tsx` beside `initTheme()` — the
only file touched that the phase brief did not name. The alternative was registering the seam as a
module-load side effect of `feedback.ts`, which would have made the gate depend on whether anything
happened to have imported the module yet; a driver who had switched sounds off would then have got
them anyway on any screen that had not pulled it in. No second gate was added inside `sfx.ts`, as
Phase 1 asked.

**Settings.** A new **Feedback** section between Colour and Quick fares, three rows on one
`.dayblock`-style card: Sounds, Key clicks, Haptics, each with a plain label, one line of
explanation and a switch. Key clicks is visibly its own row, not a sub-setting. The rows are
`role="switch"` + `aria-checked` (not `aria-pressed` — the toggle CSS keys off `aria-checked`).

**One deliberate deviation from the mockup.** The mockup's toggle is green when on; this one is the
**accent**. Everything else in the sheet says "this is the chosen one" in the accent, a row that
stayed green while the app went Ocean would read as borrowed from another app, and green is already
spoken for here — it means cash. Rendered and eyeballed in both themes against the built
stylesheet; the off track is `--color-panel-3` in both.

**Haptics, and the iOS finding the brief asked for.** `navigator.vibrate` is **not supported by
Safari on iOS at all**, so on the driver's own phone this switch governs something that was already
doing nothing. It is kept anyway: it costs nothing, the pad has been buzzing on every press for
months with no way to stop it, and the app is installable elsewhere. **Nothing later in this plan
may depend on haptics working**, and Phase 5 must not treat a "no buzz" report as a bug. The
Haptics caption says this on screen ("iPhone does not support this, so there it does nothing")
rather than shipping a switch that silently does nothing.

The gate itself is one added condition in `Keypad.tsx`'s existing vibrate call, at the end of
`press()` where it already was. `hapticsEnabled()` is a plain cached read rather than a hook **on
purpose**: the pad is `memo`ed against the amount changing under it, and a switch nobody touches
during a shift has no business being able to re-render twelve keys. Nothing else about the press
path moved.

**Tests (+17, 379 total).** 11 in `feedback.test.ts` (defaults, per-switch reads, junk, storage
unavailable at read and at write, snapshot identity, the round trip through a simulated relaunch,
per-key writes, `hapticsEnabled`, and that `initFeedback` hands the engine a read that stays live).
4 added to `SettingsGear.test.tsx` — which is where the sheet is actually tested, so no new
`SettingsSheet.test.tsx` was created and the existing mock harness was reused; that file mocks the
theme but runs the real feedback module, resetting it in `beforeEach`. 2 added to `Keypad.test.tsx`
covering the vibrate gate (jsdom has no vibrator, so it is defined and deleted per test).

**Still nothing audible.** `grep playSound` outside `sfx.ts` returns nothing. The engine is now in
the bundle — `feedback.ts` imports it to fill the seam — but no call site exists, there is no audio
asset in `dist/`, and the precache is unchanged at 20 entries.

**Checks.** `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (379 tests, 30 files) and
`vite build` all green from `app/`. `git status` shows only the six intended files plus the
pre-existing unrelated clutter.

**Notes for Phase 3.** Nothing to fill in — `playSound('saved' | 'failed' | 'deleted')` is ready and
already gated. Do not add a preference check at the call sites; the engine does it.

#### Phase 1 — the sound engine

**The module.** `app/src/lib/sfx.ts`, with `app/src/lib/sfx.test.ts` beside it. Nothing else was
touched, and nothing in the app imports it, so it is not in the build at all yet (confirmed: the
production bundle contains none of its strings, and there is no audio asset in `dist/`).

**The API, all of it:**

- `playSound(name: SoundName): void` — the one function. Synchronous, returns nothing, and
  **never throws**: every failure path (switched off, no Web Audio, a context that will not
  start, a voice that throws, a preferences read that throws) is a silent no-op.
- `type SoundName = 'saved' | 'failed' | 'deleted' | 'tick' | 'backspace'` — the plan's names, not
  the mockup's shorter ones (`save`/`error`/`del`/`key`/`back`).
- `setSoundPreferencesSource(read: () => SoundPreferences): void` — **this is the seam Phase 2
  fills.** Call it once at boot with a cheap synchronous read of the stored flags; it runs on
  every press, so it must not touch storage on each call if that turns out to be slow (the theme
  module's cache-then-read pattern is the model).
- `interface SoundPreferences { sounds: boolean; keyClicks: boolean }` — `sounds` is the master
  and gates all five, including Failed; `keyClicks` gates only `tick` and `backspace`. Both
  default to `true` until Phase 2 fills the seam, so the engine is audible on its own.
- `setAudioContextFactory(factory | null): void` — **test seam only**, documented as such. It also
  resets the engine, which is how the tests get a fresh context per case. App code must not call it.

**Notes for Phase 2.** Only the seam function needs filling — do not add a second gate inside
`sfx.ts`. The storage keys, defaults and Settings rows are entirely Phase 2's business; the engine
does not know or care where the booleans come from.

**Notes for Phase 4 (the tick).** The context is created on the **first `playSound` call**, not at
module load, and reused for the life of the app. That means the very first key press of a session
pays for one `AudioContext` construction plus a 0.4s noise buffer — measure that press, not just
the second one. The context asks for `latencyHint: 'interactive'`, and nothing in `playSound`
awaits: `resume()` is fired and forgotten, because a sound is scheduled either way or it is lost.

**A decision that Phase 5 must put in front of the driver.** The engine sets
`navigator.audioSession.type = 'ambient'` where the browser supports it (guarded, silently ignored
where it does not). Ambient is the category that **mixes** with his radio or nav instead of
ducking or interrupting it, which the plan calls the one real risk. The price is that an ambient
session also obeys the hardware silent switch, so on a silenced phone **nothing** is heard,
including Saved and Failed — which is not what the mockup's note wanted. Mixing was treated as the
higher priority because a feature that interrupts his music gets switched off the same day. This
is exactly the trade Phase 5's device gate 2 asks him about; if he wants Saved and Failed through
the silent switch, the line to change is `requestAmbientSession()`, and he cannot have both.

**Sound design.** The five voices are ported from `docs/sound-consequence-mockup.html` with its
frequencies intact, through two shared helpers (`tone` for a struck oscillator with an optional
partial, `burst` for a filtered noise band). Master level is **0.6**, below the mockup's 0.7,
erring quiet per the phase brief. Everything routes through one gain into one
`DynamicsCompressor` so overlapping sounds cannot clip. No retuning was done on a desk — that is
the car's job and the driver's call.

**Tests (11).** Policy only, never waveform, as required. A fake `AudioContext` records which
nodes each voice builds; the tick/backspace "separately identifiable" test compares a coarse
signature (node list plus filter character) rather than any frequency, so retuning the sounds will
not break it. Covered: every sound reaches the audio layer, master off builds no context at all,
key clicks off silences the two but not Saved, one context is reused across calls, a suspended
context is resumed once, and each of the four failure paths is survived silently.

**Checks.** `tsc -b`, `eslint . --max-warnings 0`, `vitest run` (362 tests, 29 files) and
`vite build` all green from `app/`. `git status` shows only the two new files.

---

## Design intent and non-negotiables

**The thesis, in one line.** A sound is earned when he cannot see the confirmation, when
something is committed, or when something failed. Everything else stays quiet, and that silence
is what makes the four sounds mean anything.

**Loudness follows stakes, not frequency.** The sound he hears a hundred times a shift is the
quietest thing in the app. The sound he hears when a save fails is one he has never heard before
and will not mistake for anything else.

**He is driving.** Nothing shrill, nothing startling, nothing long enough to be waited out.
There may be a passenger in the back, which is why every sound has an off switch and why the
tick has its own.

**Deliberately not built.** No sound picker or theme. No volume slider in the app (the phone has
one, and the mockup's slider is a demo control, not a feature). No sound on any Stats screen. No
sound tied to a total, a milestone or a target. No speech. No background audio of any kind.

---

## The four sounds

| # | Sound | Fires when | Character | Weight |
|--:|-------|-----------|-----------|--------|
| 1 | **Saved** | a fare is added | warm, a low body under a rising pair, resolved | loudest |
| 2 | **Failed** | a write is rejected | low, slow, the only falling pair, two voices slightly apart so it beats | strong but never shrill |
| 3 | **Deleted** | a trip is removed | dark, short, falling away | medium |
| 4 | **Tick** | a keypad key or a quick fare | a few milliseconds, pitched slightly differently each press | quietest |
| 4b | **Backspace** | the ⌫ key | the tick's family, falling instead of flat | quietest |

The mockup is the reference for all five. Its synthesis notes are written into the file next to
each one and are a good starting point, not a contract: match what it sounds like, not its exact
frequency table.

**Why Failed is in the list at all**, since it is the one a reasonable person would leave out:
the app writes optimistically and reports success off the live subscription, so the only genuine
failure is a rejected write. Today that failure is a toast he may well never see, because at
that moment he is pulling away from a kerb. Silence there means he believes a fare is recorded
when it is not. This is the only sound in the app that prevents a real loss of money.

**Why Backspace is separate from Tick**: mistaking a delete for a digit is an error he cannot
see while driving. Different direction, same family, no extra concept.

---

## What stays silent

Tab switches. Sheets opening or closing. Calendar zooming. The period arrows. The hero count-up.
The cash and card toggle. The category chips. Scrolling. The day rollover. Settings itself.

All of these are look-at-it actions: the screen answers instantly and he is looking straight at
it. **A quick fare chip is the one that looks like an exception and is not.** It only fills the
amount, it does not save anything, so it gets the tick like any other key, never the Saved
sound.

---

## How it works today (the starting point)

- `app/src/features/trips/TodayScreen.tsx` owns the daily loop. `addTrip` clears the amount,
  fires `addFare` through a local `persist` helper and shows a toast. `removeTrip` and `saveEdit`
  do the same for delete and edit. **`persist` is a single place where every genuine rejection
  already lands**, in its `catch`, next to the toast. That is the hook the Failed sound wants.
- `app/src/ui/Keypad.tsx` presses on `pointerdown`, in `press()`, which lights the key, restarts
  one shared timer, then calls `onKey`. **It already calls `navigator.vibrate(7)` at the end of
  that function**, gated on reduced motion. This plan does not get to pretend haptics are new.
- `app/src/features/trips/QuickFares.tsx` sets the amount from a preset. It is a sibling of the
  keypad, not part of it, so it needs its own line.
- Deleting happens from `TripsSheet` and from `TripEditSheet`, but both route through
  `TodayScreen`'s `removeTrip`, so there is one place to hook, not three.
- `app/src/lib/theme.ts` is the model for a device local preference: a storage key, a read that
  tolerates junk and missing storage, a write, and a small hook. `features/trips/lastMethod.ts`
  is the same pattern at its simplest.
- `app/src/features/settings/SettingsSheet.tsx` renders the sections the driver already has:
  Appearance, Colour, Quick fares, Day starts at, Sign out. A new section belongs in that stack.
- `app/src/ui/toast-context.ts` exposes `useShowToast`. Sound sits beside the toast, it does not
  replace it: the toast is for when he is looking, the sound is for when he is not.
- Tests run under jsdom via vitest from `app/`. **There is no `AudioContext` there.** Anything
  that touches audio directly must be behind a seam a test can stub.

---

## What changes, by zone (no code here)

**Zone 1: the engine.** One new module in `app/src/lib/`. It owns the single `AudioContext`, the
master gain, the five voices, and the decision about whether a given sound is allowed to play
right now. Everything else in the app asks it to play something by name and never touches Web
Audio directly. It must be safe to call before the first gesture (in which case it does nothing
and waits), safe to call when audio is unavailable, and safe to call in a test.

**Zone 2: the preferences and Settings.** One small module for the stored flags plus a new
section in the Settings sheet. Two switches at minimum, Sounds and Key clicks, kept separate
because the tick is the taste call and the one most likely to come back as "turn that off".
Haptics is the third switch and is discussed in Phase 2, because it already half exists.

**Zone 3: the three consequential sounds.** Three call sites in `TodayScreen`, one of them the
existing `persist` catch. No behaviour changes: the same writes, the same toasts, the same
optimistic flow.

**Zone 4: the tick.** One line inside the keypad's existing press path, before `onKey`, plus one
in the quick fares. The risk here is not the sound, it is the press timing, so this phase carries
the measurement.

**The one real risk in the whole plan** is not any of the above. It is the **audio session**: if
the sounds interrupt or duck his music, the feature is worthless however good it sounds. That is
Phase 5, and part of it can only be answered on his phone.

---

## Phase 1: The sound engine, with nothing wired to it

**Goal.** The five voices exist, can be played by name, and obey a gate, with nothing in the app
calling them yet. When this phase ends, nothing has changed on screen or in his ears.

**Why it is separate.** Everything else in the plan is two or three lines at a call site. This is
the only phase with real design in it, and it is much easier to get right alone.

**Read first.** `docs/sound-consequence-mockup.html`, in particular the block comment at the top
and the commented synthesis notes on each of the five sounds. `app/src/lib/theme.ts` for how a
lib module in this project is written and documented. The **Golden rules** above.

**Files in scope.** One new module in `app/src/lib/` and its test file. Nothing else. Suggested
name `sfx.ts`, and if that reads as jargon in six months, `sound.ts`.

**What to do.**

1. Build the five voices from the mockup: Saved, Failed, Deleted, Tick, Backspace. Match how they
   sound rather than copying numbers blindly; the mockup is a browser toy and the app is not.
2. Create the audio context lazily, on the first call that follows a user gesture, and resume it
   if it is suspended. One context and one master gain for the life of the app. Never create it
   at module load.
3. Route every sound through the master gain and a compressor, so no combination of overlapping
   sounds can clip, and set a level that is audible in a moving car without being loud in a quiet
   room. Err quiet: the phone's own volume control is right there.
4. Expose one function that takes a sound name. It reads the current preferences (Phase 2 owns
   where those live, so for now read them through a seam you can fill in, or default everything
   to on and leave a clearly marked hook). It must be a no-op, not a throw, when audio is
   unavailable, when the context cannot start, or when the sound is disabled.
5. Wrap the whole thing so nothing it does can ever propagate an error to a caller.
6. Tests: that a disabled sound does not reach the audio layer, that an unavailable audio layer
   is survived silently, that repeated calls reuse one context, and that the tick and backspace
   are separately identifiable. Stub the audio layer; do not try to make jsdom produce sound.

**Out of scope.** Any call site. Any Settings UI. Storage. Haptics.

**Acceptance criteria.**

- [ ] One new lib module plus its test file; no other file changed.
- [ ] Nothing in the app calls it yet, and nothing on screen or in the build output changes.
- [ ] No audio file, no new dependency, no new asset in the build.
- [ ] The module is safe to import in a test environment with no `AudioContext`.
- [ ] All four checks green from `app/`.
- [ ] Hand-off notes name the module, the exported function, the sound names, and the seam Phase
      2 must fill for preferences.

---

## Phase 2: The switches in Settings, and honest haptics

**Goal.** He can turn this on and off before he has ever heard it, from the same sheet where he
sets his colour and his day start.

**Read first.** Phase 1's hand-off notes. `app/src/lib/theme.ts` and
`app/src/features/trips/lastMethod.ts` for the storage pattern.
`app/src/features/settings/SettingsSheet.tsx`, in particular the Appearance and Colour sections
and the switch and section markup already there. `app/src/ui/Keypad.tsx` around `press()`, for
the existing vibrate call.

**Files in scope.** A small preferences module in `app/src/lib/` (or beside the Phase 1 module),
its test, `SettingsSheet.tsx` and its test, the Phase 1 module where the seam gets filled,
`Keypad.tsx` for the haptics gate, and `index.css` only if the new section needs a style the
sheet does not already have.

**What to do.**

1. Store two flags, device local, `taxi:` prefixed, tolerant of missing or junk values: sounds on
   or off, key clicks on or off. Both default **on**: he asked for this, so it should work the
   first time he presses a key, and both are one tap from off.
2. Fill Phase 1's preference seam so the engine reads these.
3. Add a section to the Settings sheet in the existing visual language, above or below Colour,
   whichever reads better in the stack. Two rows, each with the plain label and one line of
   explanation, in the mockup's words. Key clicks is visibly its own switch, not a sub-setting.
4. **Haptics, honestly.** The keypad already vibrates on every press and the driver has no way to
   stop it. Add the third switch and make that existing call respect it, default on. Do not build
   any new haptics in this phase. **Write into the hand-off notes that `navigator.vibrate` is not
   supported by Safari on iOS at all**, so on his phone this switch governs something that is
   already doing nothing. Keep it anyway (it costs nothing, it is honest, and the app is
   installable elsewhere), but nothing later in this plan may depend on haptics working.
5. Tests: defaults, a round trip through storage, junk and unavailable storage survived, the
   switches rendering and toggling, and the keypad no longer vibrating when haptics are off.

**Out of scope.** Any sound actually firing anywhere. A volume control. Syncing preferences to
Firestore.

**Acceptance criteria.**

- [ ] Three switches in Settings: Sounds, Key clicks, Haptics. All default on.
- [ ] Preferences persist across a reload and survive storage being unavailable.
- [ ] The keypad's existing vibrate now respects the haptics switch and nothing else changed
      about the press path.
- [ ] Still nothing audible: no sound is wired to any action yet.
- [ ] All four checks green from `app/`.
- [ ] Hand-off notes record the storage keys, the defaults, and the iOS haptics finding.

---

## Phase 3: The three that matter: Saved, Failed, Deleted

**Goal.** The app makes a noise when money is recorded, when recording it failed, and when a trip
is taken away. This is the phase that delivers the feature.

**Read first.** Phases 1 and 2 hand-off notes. `app/src/features/trips/TodayScreen.tsx` in full,
especially `persist`, `addTrip`, `removeTrip` and `saveEdit`.

**Files in scope.** `TodayScreen.tsx` and `TodayScreen.test.tsx`. Nothing else, unless the engine
needs a fix, in which case say so in the notes.

**What to do.**

1. Saved: at the point `addTrip` already flashes the button and shows its toast. Not on a promise
   resolving, because offline that promise never settles and the fare is still saved. The sound
   follows the same rule the toast already follows.
2. Failed: in `persist`'s `catch`, beside the toast, so it covers a rejected add, a rejected edit
   and a rejected delete with one line and no new plumbing.
3. Deleted: in `removeTrip`, which is where both delete routes already meet.
4. Nothing else in this file makes a noise. Editing a fare is not a new consequence, it is a
   correction he is looking at, so it stays silent unless it fails.
5. Tests: each of the three fires once, in the right circumstances; a failed save produces the
   failure sound and not the saved sound; with the master switch off none of them reach the
   audio layer.

**Out of scope.** The keypad. Quick fares. Stats. Any change to what is written or when.

**Acceptance criteria.**

- [ ] Adding a fare makes the Saved sound once, at the same moment the button flashes.
- [ ] A rejected write makes the Failed sound once, alongside the existing toast.
- [ ] Deleting a trip makes the Deleted sound once, from either delete route.
- [ ] Editing a trip is silent when it succeeds.
- [ ] No change to the optimistic write flow, the toasts or the timings.
- [ ] All four checks green from `app/`.

---

## Phase 4: The tick, without costing a millisecond

**Goal.** The thing he actually asked for: the keys make a noise. And the press still feels
exactly as it does today.

**Read first.** Phase 1's hand-off notes. `app/src/ui/Keypad.tsx` in full, including the long
comments on `press()` and `pressOnPointerDown`, and the `--ease-launch` note in
`app/src/styles/index.css`. `KEYPAD_LATENCY_PLAN.md` for why any of that is written the way it
is. `app/src/features/trips/QuickFares.tsx`.

**Files in scope.** `Keypad.tsx`, `Keypad.test.tsx`, `QuickFares.tsx`, `QuickFares.test.tsx`.

**What to do.**

1. Play the tick inside the existing `press()`, on the pointer down path, before `onKey`. Do not
   add a listener, do not add an effect, do not add state, and do not move anything that is
   already there.
2. The ⌫ key plays the backspace variant instead. It is the same call with a different name, not
   a second code path.
3. Quick fare chips play the tick too. They fill the amount, so they are keys, not saves.
4. Both are gated on the key clicks switch, and on the master switch above it.
5. **Measure, do not assume.** Compare the press path before and after your change and record the
   numbers in the hand-off notes. The bar is that a press is not measurably slower and that fast
   entry of a four or five digit fare produces four or five distinct ticks, not a smear or a
   dropped one. Use a browser (see the `playwright-browser-available` memory). Delete any harness
   you build and confirm `git status` is clean before you finish.
6. Tests: a digit press asks for the tick, ⌫ asks for the backspace sound, a quick fare asks for
   the tick, and with key clicks off none of them do while the rest of the app still sounds.

**Out of scope.** Changing any timing, easing, or the lit key behaviour. New haptics.

**Acceptance criteria.**

- [ ] Every digit, `00`, `0` and quick fare plays the tick; ⌫ plays its own sound.
- [ ] Key clicks off silences all of these and leaves Saved, Failed and Deleted working.
- [ ] Press timing is not measurably worse, with the measurement written down.
- [ ] Fast entry does not drop or smear ticks.
- [ ] No harness files left behind; `git status` clean apart from the intended changes.
- [ ] All four checks green from `app/`.

---

## Phase 5: The pass: silence audit, mixing, offline, latency

**Goal.** Prove the feature is finished and honest, and write down exactly what only his phone
can answer.

**Read first.** All previous hand-off notes. **What stays silent** above.

**Files in scope.** Ideally none. This is a verification phase. If it finds something small and
clearly in scope, fix it and say so; if it finds something that needs a decision, write it down
for the user rather than fixing it quietly.

**What to do.**

1. **Silence audit.** Go through the silent list one by one in a browser and confirm each makes
   no sound. Confirm by inspection that nothing outside the four call sites calls the engine.
2. **Offline.** With the browser offline, adding a fare still sounds Saved (it is saved, locally),
   and nothing about the sounds needs the network. Confirm the build contains no audio asset and
   the service worker has nothing new to cache.
3. **Failure is reachable.** Verify the Failed sound on a genuinely rejected write, not only in a
   test. Note in the hand-off how you provoked it, so the next person does not have to work it out
   again.
4. **First gesture.** Confirm a cold start with the app freshly opened produces sound on the very
   first press, and that nothing is logged or thrown before that first gesture.
5. **Switches.** All four combinations of the two sound switches behave, and survive a reload.
6. **Write the device gates.** These cannot be answered on a desktop and belong in the Phase 6 PR
   body as merge gates, not as nice-to-haves:
   - With his music or nav playing through the car, do the sounds **mix** rather than duck,
     pause or interrupt it?
   - With the phone on silent, what actually happens? State the intent plainly (ticks obey the
     silent switch, Saved and Failed ideally do not) and note honestly that a PWA has limited
     control here, so his answer is the truth and the design may have to bend to it.
   - At cradle distance, over road noise, is Saved audible and is Failed unmistakably different
     from it?
   - Is the tick right, or does he want it off after a day of using it?
7. Note anything you decided not to change, and why.

**Out of scope.** New features. Retuning the sounds on a desk (the car is the only place worth
tuning them, and that is his call, not this session's).

**Acceptance criteria.**

- [ ] Every item on the silent list confirmed silent.
- [ ] Offline behaviour confirmed and no audio asset in the build.
- [ ] The Failed sound confirmed on a real rejection, with the method written down.
- [ ] First press after a cold start makes a sound; nothing thrown before the first gesture.
- [ ] The four device gates written out ready to paste into the PR.
- [ ] All four checks green from `app/`.

---

## Phase 6: Commit and PR

**Goal.** One clean commit, one PR, CI green, with the device checks the user must do before
merging written into the PR body.

**Read first.** The hand-off notes for phases 1 to 5, and `git status`.

**What to do.**

1. Branch off `origin/main`, not local `main`, which is known to go stale. Suggested branch name:
   `feat/sound-effects`.
2. Stage **only** this feature's files. The working tree carries unrelated untracked files
   (`daily_logs.csv`, `daily_log.csv`, `migration/` scripts, `run.bat`, `run-prod.bat`, loose
   `.PNG` screenshots, `icon.jpeg`, and other mockups). Do not sweep them in.
   `docs/sound-consequence-mockup.html` and this plan file **are** in scope.
   `docs/sound-effects-mockup.html` is the earlier exploration and is **not**, unless the user
   asks for it.
3. Confirm `app/.env` and `migration/serviceAccountKey.json` are still ignored before committing.
4. Run all four checks from `app/` one last time.
5. Commit with the standard co-author trailer.
6. Open the PR against `main` and wait for CI.
7. Update the Status table and hand-off notes with the PR number and the CI result.

**Commit message.**

```
feat: make the app sound when a fare is saved, fails or is deleted
```

**PR title.**

```
Sound for saving, failing and deleting a fare
```

**PR body.** Use this text as written. It is plain UK English, no em dashes, and short on
purpose.

> The app now makes a sound at the moments that matter, so a fare can be logged without looking
> at the screen.
>
> There are four sounds and nothing else in the app makes a noise:
>
> - **Saved**, when a fare is added. The warmest sound, and the one that says the money is
>   recorded.
> - **Failed**, when a save is rejected. Low and slow, and impossible to mistake for Saved. This
>   is the important one: until now a failed save only showed a message that is easy to miss
>   while driving.
> - **Deleted**, when a trip is removed, so an accidental delete is heard rather than missed.
> - **A tick** under the keypad keys and the quick fares, with its own sound for the backspace
>   key. This is the quietest sound in the app.
>
> Tabs, sheets, the calendar, the count up, the cash and card toggle and everything else stay
> silent on purpose, so the four sounds keep their meaning.
>
> Settings has a new section with three switches: Sounds, Key clicks and Haptics. All are on by
> default and all are one tap from off, for the days there is a passenger in the back. Key clicks
> has its own switch because it is the one most likely to get annoying.
>
> The sounds are generated by the app rather than played from files, so nothing is downloaded,
> nothing is cached and it all works offline. Nothing was changed about how or when a fare is
> saved.
>
> **Before merging, please check in the car:**
>
> 1. With your music or sat nav playing, do the sounds play over the top without pausing or
>    quietening it?
> 2. With the phone on silent, does it behave the way you want? Tell me what happens and I can
>    change it.
> 3. In the cradle with the engine running, can you hear Saved, and is Failed clearly different?
>    If a save is rejected you will hear Saved and then Failed a moment later, which is honest but
>    might be confusing. Tell me if it is.
> 4. After a shift of using it, is the key tick right, or would you rather it was off?
> 5. The very first key press after opening the app has to start the phone's audio, which takes a
>    moment. Does that first press feel slow or stuck? Every press after it is normal. If it does,
>    I can warm the sound up in the background so the first press is quick, and I have that change
>    ready.

**Acceptance criteria.**

- [ ] Branch cut from `origin/main`; diff contains only this feature, the mockup and this plan.
- [ ] No secrets and no unrelated files staged.
- [ ] All four checks green from `app/` before committing.
- [ ] PR open against `main` with the body above, and CI green.
- [ ] Status table and hand-off notes updated with the PR number and result.
- [ ] The five device checks are stated in the PR as merge gates for the user (Phase 5 added a
      fifth, on the cold first press).
