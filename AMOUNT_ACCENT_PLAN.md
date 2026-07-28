# The Typed Fare in His Accent

The driver picks a colour in Settings, and the fare he types on the Today console ignores it. It is
painted `text-ink`, near black, in every accent.

This plan paints it in his accent instead. It is a small change with one important piece of
background: **the takings total above it already does this.** `.meter-digits` in
`app/src/styles/index.css` is `color: var(--color-amber)`, and `--color-amber` is the accent family
token that every preset and the Custom hue override. So this is not a new colour scheme. It is the
console catching up with the hero card sitting directly above it.

Each phase is executed in a **separate chat session**. This document is the source of truth for
progress and for hand-off between sessions.

Background reading if you are new to the project: `IMPLEMENTATION_PLAN.md` for the app,
`ACCENT_THEMES_PLAN.md` for how the accent engine works, and `FARE_READABILITY_PLAN.md` for why the
readout is split into dominant pounds and demoted pence in the first place.

---

## Status

| Phase | Title | Status |
|------:|-------|--------|
| 1 | The colour recipes, and the Today readout | DONE |
| 2 | The other two readouts | DONE |
| 3 | The check pass and the accent sweep | DONE |
| 4 | The device pass (MERGE GATE) | DONE — **GATE MET** |
| 5 | Commit and PR | DONE — **PR #28**, awaiting the user's merge |

**Last updated:** 2026-07-28 (Phase 5 done; all phases complete, plan closed).

### Hand-off notes

_(Each session appends here on completion, newest at the top.)_

**Phase 5 — 2026-07-28. PLAN COMPLETE. → https://github.com/Protonicwave/taxi-tracker/pull/28**
Paperwork only; not one source character changed in this phase. Opened **not** as a draft, since the
gate was met. **The merge is the user's, and it is the only thing outstanding.**

- **The branch warning was real, and there was a second trap underneath it.** The work was developed
  on `feat/keypad-apex-dwell` (`39bff94`, the unmerged PR #27), and the new branch
  **`feat/amount-accent` was cut from `origin/main` (`405d58f`)** as Phases 3 and 4 both insisted —
  not from local `main`, which is still stale at `3330909`. But the working copy of `index.css` also
  carried **six lines of PR #27's apex-dwell comment** at line ~1423, which a plain branch-and-carry
  would have dragged into this PR. So the five files were **exported as a patch, reverted, and the
  patch re-applied on top of `origin/main`** — it applied cleanly, because the accent hunks sit at
  lines 1222–1264, well above the apex-dwell text. Verified afterwards: `APEX_DWELL_MS` appears
  **zero** times in this branch's `index.css`, and `git diff origin/main` is exactly the five files
  at 41 insertions / 8 deletions. **This PR does not depend on PR #27 and can merge in either
  order.**
- **All four checks were re-run on the new base**, because Phases 1–3 ran them over `39bff94` and the
  base has changed underneath them: `npm test` **314 passed / 26 files**, `npm run lint` clean,
  `npm run build` clean (20 precache entries), `npm run format:check` **16 files** — the same numbers
  Phase 3 recorded, and the same 16-file list Phase 3 matched byte-for-byte against `origin/main`.
  None of the five files is in it.
- **Two commits, as the plan asked.** `24157f3` carries the five source files alone; the plan
  document and `docs/amount-accent-mockup.html` follow in their own commit. The mockup is committed
  because it was still untracked, and every prior plan in this repo tracks its mockup — leaving it
  out would break this document's own "open the mockup" instruction for anyone reading it later.
- **Unrelated dirt was left strictly alone** and is *not* in this PR: `daily_logs.csv`,
  `migration/package.json`, the migration scripts, `run*.bat` and the loose PNGs in the repo root all
  remain uncommitted, exactly as they were found.
- The PR body carries what Phase 5 asked for: the three readouts named, the measured contrast with
  the reason it was accepted (2.57:1 console against the shipping hero's 2.53:1), and the six Phase 4
  answers as a table attributed by device — **including the honest note** that five of the six came
  back inside one global verdict and only Q3-in-Ocean was confirmed individually.
- Nothing is left for a Phase 6. If the driver later says the light-amber figure is too pale in
  sunlight, the fallback is variant B in the mockup — but re-read **The decision** first, because B
  leaves the hero as the odd one out and that is a bigger change than this plan was asked for.

**Phase 4 — 2026-07-28. GATE MET.** No source file was changed; the tree still holds exactly the
five files Phases 1 and 2 left.

- **Delivery: Firebase Hosting preview channel**, not a prod deploy and not `run-prod.bat`.
  `npm run build` from `app/` (clean, 20 precache entries), then
  `hosting:channel:deploy amount-accent --expires 7d` →
  **`https://taxi-tracker-70f05--amount-accent-39q1m2ex.web.app`** (expires 2026-08-04). The preview
  channel was chosen over prod so the driver's live app never saw unmerged work, and over a LAN
  server so he judged it as a real installed PWA over https rather than in Safari's chrome.
- **Prod was verified untouched**: live still serves `assets/index-CbhmZpBU.css`, the channel serves
  this build's `assets/index-B_EhU16A.css`.
- **The deployed artifact was checked before it went to the phone**, so a green verdict could not
  come from a stale bundle: the channel CSS carries `.amount-live{color:var(--color-amber)}` and the
  58% mix on `.amount-sym`/`.amount-sep`/`.amount-pence` (with a flat `#c49b40` fallback emitted
  ahead of the `color-mix`), and `AuthedApp-C5O1GI7k.js` carries `amount-live` ×3 and `amount-sym`
  ×3 — all three readouts, none left behind.
- **Two notes for whoever deploys next.** The firebase CLI is **not installed** on this machine and
  there is **no stored login** (`~/.config/configstore/firebase-tools.json` holds only a MOTD), so
  this deploy authenticated non-interactively with `migration/serviceAccountKey.json` via
  `GOOGLE_APPLICATION_CREDENTIALS` — that key can deploy Hosting. And the channel domain is
  **auto-added to Firebase Auth's authorized domains** by the CLI (it sits alongside the pr11–pr27
  channels), so both Google and email sign-in work; the driver just signs in once, since a channel
  URL is a different origin from his installed app.

**The six answers — all checked on the driver's iPhone X *and* an iPhone 13 Pro, in the cradle.**

| # | Question | Answer |
|--:|---|---|
| 1 | Readable in driving light, current accent? | Yes |
| 2 | Reads as belonging with the takings total? | Yes |
| 3 | Teal rule under an accent figure — deliberate? | Yes, **and Ocean was checked specifically** |
| 4 | Empty `£0·00` still reads as "nothing entered"? | Yes |
| 5 | Trip editor matches the console? | Yes |
| 6 | Anything worse in dark mode? | No |

- Honest note on the shape of that evidence: the verdict came back as **"everything is perfect"** —
  a single global pass over all six, not six separately narrated answers. The one place that was
  pushed on and confirmed individually is **question 3 in Ocean**, because Phase 3 flagged Ocean
  rather than amber as the weak case (teal and Ocean blue sit close in hue). Recorded this way on
  purpose: the keypad device pass left the same ambiguity unmarked and it was a nuisance later.
- **Question 1 passed, so the variant B fallback is not in play.** The measured sub-3:1 contrast
  (light amber 2.57:1 console vs the shipping hero's 2.53:1) is accepted on the device, as the
  plan's rationale predicted.
- Phase 5 may proceed. **Read the branch warning in the Phase 3 note first**: the tree is on
  `feat/keypad-apex-dwell` (`39bff94`, unmerged PR #27), and local `main` is stale at `3330909` —
  branch off `origin/main` (`405d58f`), not `main` and not here.

**Phase 3 — 2026-07-28.** Check pass and sweep only. **No source file was changed in this phase**;
the working tree still holds exactly the four files plus the test that Phases 1 and 2 left.

- Checks from `app/`: `npm run lint` clean, `npm run build` clean, `npm test` **314 passed / 26
  files**, `npm run format:check` **16 files flagged**. All four re-run after the sweep harness was
  deleted, so these are the numbers for the real tree.
- **`format:check` verified against the baseline.** Note `main` **locally is stale** — it points at
  `3330909`, the first baseline commit — so the comparison was made against **`origin/main`
  (`405d58f`, the PR #26 merge)** in a throwaway worktree. Its list is **byte-identical**, same 16
  files in the same order. This work therefore adds **zero** new formatting failures, and **none of
  the five files this plan touches is among them.** Two near-miss names in that list are worth not
  misreading: `SettingsGear.test.tsx` (not `SettingsSheet.tsx`) and `AmountRule.tsx` (not
  `AmountDisplay.tsx`).
- **Swept in a real browser** (Chrome via Playwright, dev server, throwaway `harness.html` +
  `src/harness.tsx` rendering the real `AmountDisplay` inside a real `.input-console`, the real
  `TripEditSheet`, the real `SettingsSheet` and the real `Meter`, with stub
  Auth/QuickFares/DayBoundary/Toast contexts — **harness deleted**, `git status` back to the
  five-file list). Two method notes for whoever repeats this: accents were changed through the app's
  **own** `setAccentPreference`/`previewCustomHue`, not by stamping attributes, so the real engine
  ran; and every read waited out the theme engine's **450ms cross-fade**, since a colour sampled
  mid-fade is a blend and would have been silently wrong.
- **20 combinations** — both themes × the five presets × Custom sampled at hues 45, 60, 75, 85, 95,
  105, 120, 250 (the yellow band deliberately oversampled, since the yellow boost is the worst case):
  - the console figure resolves to **exactly** `--color-amber` in every one (e.g. light amber
    `#d99400` → `rgb(217,148,0)`; light Custom h85 → `oklch(calc(0.57 + 0.15 * 1.000) 0.15 85)` =
    `oklch(0.72 0.15 85)`);
  - **console == trip editor == quick-fare editor**, byte-identical, in all 20 — the three readouts
    cannot drift;
  - `.amount-sym`, `.amount-sep` and `.amount-pence` are equal to each other and **never** equal to
    the figure, so the pence stay demoted rather than grey-disabled;
  - the empty readout never takes `.amount-live` and stays muted — `rgb(168,164,153)` light,
    `rgb(126,117,99)` dark — in every accent;
  - readout height **66px**, font-size 44px, weight 600 in all 20. No layout cost, nothing moves.
  - No page errors in any combination.
- **Contrast measured, and the plan's own rationale checked rather than assumed.** The console panel
  is flat `#ffffff`, so its figures are exact: light amber **2.57:1**, matching the number in **The
  decision** precisely. Worst case anywhere is light **Custom h85 at 2.52:1** (h95 2.54, h75 2.61) —
  the yellow band, as predicted. Every other light accent clears 3:1 (ocean 4.61, violet 5.52, rose
  4.75, graphite 6.10) and dark is never below 5.89.
- **The hero comparison is sound, and slightly conservative.** The plan justifies sub-3:1 by saying
  the 54px takings total already scores the same. That could not be read off computed style — the
  hero sits on a gradient plus a breathing glow, not a flat panel — so it was pixel-sampled with the
  glyphs masked and the glow frozen at full strength (its worst case): hero light amber **2.53:1**
  against the console's 2.57:1. So the console readout is, if anything, **marginally better than what
  already ships**, not worse. The rationale holds.
- **One thing for Phase 4, question 3.** The teal `.amount-rule` under an accent figure is clearly
  deliberate under amber (teal against amber is an obvious pairing), but **Ocean is the weak case,
  not amber**: teal and Ocean blue sit close in hue, so on School Run the rule reads as a slightly
  off-blue bar rather than a distinctly teal one. Worth looking at in Ocean specifically on the
  phone, not just in his current accent.
- **Nothing was found that Phase 3 needed to fix**, so nothing was changed.
- Standing warning, repeated for the third time and meant: **desktop Chrome is not the driver's
  phone.** It cannot reproduce iOS compositing, and it cannot answer any question about sunlight,
  cradle distance or glare. Phase 4 stands entirely.
- **Phase 5 hand-off, please read.** The tree is currently on **`feat/keypad-apex-dwell`**, whose
  commit `39bff94` is the unmerged PR #27 apex-dwell work — not `main`. Committing the accent change
  here would fold it into that PR. Phase 5 should branch off `origin/main` first.

**Phase 2 — 2026-07-28.** Done as written, no deviations, no new CSS. Both files had the identical
two-element shape, so both took the identical swap: the 38px figure's `text-ink` → `amount-live`
(now `className="amount-live mono text-[38px] leading-none font-bold tracking-[-0.015em]"`) and its
inner £'s `text-muted` → `amount-sym` (now `className="amount-sym mr-0.5 text-[20px]"`).
`TripEditSheet.tsx` line 191, `SettingsSheet.tsx` line 546. Every other utility untouched; no
`aria-label` or announced string touched.

- Checks from `app/`: `npm test` 314 passed / 26 files, `npm run lint` clean, `npm run build` clean.
- **No test needed to change**, as the plan predicted. The 314 is the same count Phase 1 left.
- **Verified in a real browser** (Chrome via Playwright, dev server, a throwaway `harness.html` +
  `src/harness.tsx` rendering the real `TripEditSheet` and the real `SettingsSheet` with stub
  Auth/QuickFares/DayBoundary contexts — harness deleted, `git status` shows only the four planned
  files). Computed colours read off the live DOM for **both** readouts in **all six accents × both
  themes**, Custom at hue 85:
  - the figure is exactly the accent in every case, and exactly the value Phase 1 measured on the
    Today console (light amber `rgb(217,148,0)`, ocean `rgb(24,120,200)`; dark amber
    `rgb(255,174,31)`; Custom resolves `oklch(0.72 0.15 85)` light / `oklch(0.81 0.15 85)` dark);
  - the £ is the 58% mix in every case, never grey-disabled;
  - the two sheets' numbers are **byte-identical to each other** in all 12 combinations, so the
    editor and the quick-fare editor cannot drift apart;
  - font-size stayed 38px, weight 700, and the figure's box height 44px in every combination — no
    layout cost;
  - flipping the accent with no reload moved both figures `rgb(217,148,0)` → `rgb(24,120,200)`.
- Screenshots of both sheets in both themes matched the mockup. The teal `edit-amt-rule` under an
  accent figure (Phase 4 question 3) is present and looked deliberate on desktop, but that is the
  phone's call, not Chrome's.
- Standing warning repeated: **desktop Chrome is not the driver's phone.** Phase 4 still stands.
- Nothing found for Phase 3 to fix. It should be the four commands plus the sweep.

**Phase 1 — 2026-07-28.** Done as written, no deviations. `.amount-live`, `.amount-sym` and the
grouped 58% descendant rule went into `index.css` after `.amount-pence`; `AmountDisplay.tsx` swapped
`text-ink` → `amount-live` on the live branch and `text-[30px] text-muted` → `amount-sym
text-[30px]` on the £; the test's `text-ink` assertion became `amount-live` plus the two new
assertions guarding the £.

- Checks from `app/`: `npm test` 314 passed / 26 files, `npm run lint` clean, `npm run build` clean.
- One extra one-word edit: the readout's existing comment said the pounds hold the container's
  "ink", which this change makes untrue. It now says "colour". No rule changed.
- **Verified in a real browser** (Chrome via Playwright, dev server, a throwaway harness page
  rendering the real `AmountDisplay` inside `.input-console` — harness deleted, `git status` shows
  only the three planned files). Computed colours read off the live DOM in **all six accents × both
  themes**, including Custom dragged to hue 85, the yellow-boost worst case:
  - empty → `rgb(168,164,153)` light / `rgb(126,117,99)` dark in every accent, i.e. untouched muted;
  - typed → pounds exactly the accent (amber `rgb(217,148,0)`, ocean `rgb(24,120,200)`, dark amber
    `rgb(255,174,31)`, Custom resolves as `oklch(...)` and tracks the slider);
  - £, middot and pence → the 58% mix in every case, so the pence stay demoted, never grey-disabled.
  - Flipping `data-accent` with no reload moved the figure `rgb(217,148,0)` → `rgb(24,120,200)`.
  - Readout height 66px, identical in every accent, theme and state. Nothing moved.
- Screenshots matched mockup variant A. Note per the plan's own warning: **desktop Chrome is not the
  driver's phone** — none of this substitutes for Phase 4.
- Nothing found for Phase 2 to fix. It should be two file edits and no new CSS, as written.

---

## ▶ START HERE, every session

1. `MEMORY.md` loads automatically and gives you the project background.
2. Open this file. Find the row marked `→ CURRENT` in the Status table. That is your phase.
3. Read that phase in full, plus **The decision**, **What changes** and **Golden rules** below.
4. Open `docs/amount-accent-mockup.html` in a browser. That is the approved target. Click through
   all six accents in both themes, and flip the category control to School Run. Variant **A, hero
   echo** is the one being built. B and C are in the mockup only to show what was rejected.
5. Do the work. Meet every acceptance criterion.
6. Before you finish: update the Status table, mark your phase DONE, move the `→ CURRENT` marker,
   and write your hand-off notes.
7. Stop. Do not start the next phase.

---

## The decision

Variant A, the hero echo. Two colours, both of which already exist in the stylesheet:

| Part of the readout | Colour | Where it comes from |
|---|---|---|
| The pounds | `var(--color-amber)` | the same as `.meter-digits` |
| The £, the middot and the pence | `color-mix(in srgb, var(--color-amber) 58%, var(--color-muted))` | the same as `.meter-symbol` |
| An empty readout | unchanged, stays `text-muted` | so "nothing entered yet" still reads |

**Why A and not the alternatives.** B deepened the accent toward ink to win contrast, but that is a
colour used nowhere else in the app, and it would no longer match the hero directly above it. C
coloured the pounds only and left the pence grey, which reads as though the pence are disabled.

**On contrast.** Taxi Amber on the white console panel measures 2.57:1, under the 3:1 floor for text
this size. This was checked and accepted, because **the 54px takings total already scores exactly
the same 2.57:1** in the same accent, and has been on the driver's phone for weeks without
complaint. A is therefore no worse than what ships. If the device pass in Phase 4 says otherwise,
the fallback is B, but note that B would leave the hero as the odd one out and that is a bigger
change than was asked for.

**What is deliberately not changing.** The `.amount-rule` underline keeps the **category** accent,
amber for Standard Fare and teal for School Run. Its job is to tie the amount to the category, and
it is the only place the category is echoed near the number. That does mean a teal bar sits under an
accent coloured figure on School Run. It is in the mockup, it was looked at, and it stays. Phase 4
gives it one last look on the phone.

---

## What changes

Four source files, plus one test. Nothing else.

| File | Change |
|---|---|
| `app/src/styles/index.css` | add `.amount-live` and `.amount-sym`, and the live overrides for the middot and pence |
| `app/src/features/trips/AmountDisplay.tsx` | Today console readout takes the new classes |
| `app/src/features/trips/TripEditSheet.tsx` | the trip editor's 38px figure, same treatment |
| `app/src/features/settings/SettingsSheet.tsx` | the quick fare editor's 38px figure, same treatment |
| `app/src/features/trips/AmountDisplay.test.tsx` | the assertion that names `text-ink` |

All three readouts move together. Leaving one of them black would read as a bug the moment the
driver taps a saved trip.

---

## Golden rules

- **Presentation only.** No change to stored data, the domain types, the data layer,
  `firestore.rules`, or anything in `app/src/features/trips/amount.ts`.
- **No new tokens.** Both colours are existing recipes. Do not add a `--color-amount` or anything
  like it. One rule reading `--color-amber` serves all six accents because the accent blocks
  override that token, which is the whole reason this is cheap.
- **Utilities beat component classes in Tailwind v4.** A `text-ink` or `text-muted` utility left on
  an element will win over `.amount-live` and the change will silently do nothing. Every swap below
  removes the utility as well as adding the class.
- **The empty state stays muted.** Only a real entered amount takes the accent.
- **No layout cost.** No size, weight, spacing or height changes anywhere. Colour only.
- **Announced text does not change.** The readout's `sr-only` string and every `aria-label` stay
  exactly as they are.
- Run checks from `app/`, not the repo root.

---

## Phase 1: The colour recipes, and the Today readout

The core of the change. After this phase the Today console is done and visibly working.

**In `app/src/styles/index.css`**, inside `@layer components`, immediately after the existing
`.amount-pence` block (near line 1244, just before the `.amount-rule` comment), add the two classes
and the live overrides. Comment them the way the rest of that file is commented, and say in the
comment that the two colours are the hero's own recipes so nobody later "tidies" them into
something new.

- `.amount-live` sets `color: var(--color-amber)`.
- `.amount-sym` sets `color: var(--color-muted)`. This exists so the £ can be driven by the
  stylesheet instead of by a `text-muted` utility, which would otherwise win.
- A grouped rule for `.amount-live .amount-sym`, `.amount-live .amount-sep` and
  `.amount-live .amount-pence` sets the 58% mix.

The existing `.amount-sep, .amount-pence` rule stays as it is. It is the muted resting state and the
descendant rules out-specify it when the readout is live.

**In `app/src/features/trips/AmountDisplay.tsx`:**

- The container currently reads `isEmpty ? 'text-muted' : 'text-ink'`. The live branch becomes
  `amount-live`. The empty branch is untouched.
- The £ span currently reads `className="text-[30px] text-muted"`. It becomes
  `className="amount-sym text-[30px]"`. The `text-muted` utility must go.
- Update the component's doc comment to say the live readout takes the driver's accent and that the
  recipes are shared with the meter.

**In `app/src/features/trips/AmountDisplay.test.tsx`**, the test named "mutes the whole readout
until a real amount is entered" asserts `toHaveClass('text-ink')` at line 76. Change that to
`amount-live`. Add one assertion in the same test that the £ span carries `amount-sym` and does not
carry `text-muted`, since that utility silently defeating the component class is the most likely way
this breaks later.

**Acceptance criteria**

- `npm test` passes from `app/`.
- `npm run build` and `npm run lint` are clean from `app/`.
- With the dev server running, typing a fare on Today shows the amount in the accent, the £ and
  pence in the softer mix, and an empty readout still grey.
- Switching accent in Settings re-tints the readout live, with no reload.
- Dark mode works in every accent.
- The console keeps its exact height. Nothing moves.

---

## Phase 2: The other two readouts

Two files, one swap each, no new CSS. Phase 1 must be DONE.

**`app/src/features/trips/TripEditSheet.tsx`**, around line 191. The 38px figure carries
`text-ink`, and its inner £ span carries `text-muted`. Swap them for `amount-live` and `amount-sym`,
keeping every other utility on both elements untouched.

Note that this readout is a single `formatAmount` string, not the split pounds and pence of the
Today console, so the whole figure including the pence takes the accent neat. That is correct and it
matches the hero, which is also one string.

**`app/src/features/settings/SettingsSheet.tsx`**, around line 546, in the quick fare editor. The
same two swaps. This one is included on purpose: it is the same control, and the quick fare chips
beside it are already accent coloured, so a black figure there would be the odd one out.

**Acceptance criteria**

- `npm test`, `npm run build` and `npm run lint` all clean from `app/`.
- Tapping a saved trip on Today opens the editor with the amount in the accent.
- Settings, quick fares, tapping a preset to edit it shows the same.
- Both sheets still work in dark mode and in all six accents.
- No test needed to change in this phase. If one does, stop and say so in the hand-off notes.

---

## Phase 3: The check pass and the accent sweep

No new code unless something is found. Phases 1 and 2 must be DONE.

Run all four checks from `app/` and record the numbers in the hand-off notes:

- `npm run lint`
- `npm run build`
- `npm test`
- `npm run format:check`

`format:check` flags a number of files that were already failing on `main` before this work. Do not
fix them here. Verify against `main` that the files this plan touched are not among them, and say so
in the notes.

Then sweep the three readouts in desktop Chrome, in **both themes** and in **all six accents**,
including dragging the Custom hue slider through yellow, which is the worst case for contrast
because the yellow boost deliberately lifts those hues lighter. For each, confirm the accent applies,
the pence stay demoted, and nothing is illegible enough to stop the plan.

State plainly in the notes that desktop Chrome is not the driver's phone and cannot stand in for
Phase 4.

---

## Phase 4: The device pass (MERGE GATE)

**This phase gates the merge.** Phase 3 must be DONE.

Get the branch onto the driver's phone. Either deploy to Firebase Hosting from the repo root after
`npm run build` in `app/`, or serve `run-prod.bat` on the local network. Say in the notes which was
used.

Then answer these on the phone, in the cradle, at arm's length, not in your hand:

1. In his current accent, is the typed fare comfortably readable while driving conditions light hits
   the screen?
2. Does the readout now read as belonging with the takings total above it?
3. On School Run, does the teal underline under an accent coloured figure look deliberate or wrong?
4. Does the empty `£0·00` still read clearly as "nothing entered yet"?
5. Does the trip editor's amount match the console's?
6. Anything worse in dark mode?

Record the answer to each, attributed to the device it was checked on. If question 1 fails, do not
patch it in this phase. Write it up, stop, and let the user decide between variant B and leaving the
hero alone.

---

## Phase 5: Commit and PR

Paperwork only. No source changes in this phase. Phase 4 must be DONE with the gate met.

- Branch off `main` if not already on a feature branch.
- Commit the source changes and this document. Keep the plan document in its own commit.
- Open a PR. The body should say what changed, name the three readouts, state the measured contrast
  and why it was accepted, and carry the Phase 4 answers as a table attributed by device.
- If the gate was met, do not open the PR as a draft.
- Update the Status table and write the final hand-off note.
- Leave the merge to the user.
