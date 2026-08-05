import {
  memo,
  useEffect,
  useRef,
  type CSSProperties,
  type MouseEvent as ReactMouseEvent,
  type PointerEvent as ReactPointerEvent,
} from 'react';
import { cn } from '@/lib/cn';
import { hapticsEnabled } from '@/lib/feedback';
import { playSound } from '@/lib/sfx';

export type KeypadKey =
  | '0'
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '00'
  | 'back';

interface KeyDef {
  key: KeypadKey;
  label: string;
  ariaLabel: string;
  isBack?: boolean;
}

const KEYS: readonly KeyDef[] = [
  ...(['1', '2', '3', '4', '5', '6', '7', '8', '9'] as const).map((digit) => ({
    key: digit,
    label: digit,
    ariaLabel: digit,
  })),
  { key: '00', label: '00', ariaLabel: 'Double zero' },
  { key: '0', label: '0', ariaLabel: '0' },
  { key: 'back', label: '⌫', ariaLabel: 'Delete last digit', isBack: true },
];

/**
 * The rise, in step with `--duration-launch-up` in `index.css`. A key is at the
 * top of its launch this long after the thumb lands on it. Change one and this
 * has to move with it.
 *
 * It was 110. Longer is not slower here: the curve it runs on starts at a slope
 * of 12.5 against the old 4.6, so the key leaves the tray about 1.9 times faster
 * than it used to despite taking longer to arrive. Responsiveness is the first
 * 30ms, not the total. Shortening this back would cost the very thing it looks
 * like it would buy.
 */
const LAUNCH_UP_MS = 160;

/**
 * How long the key STAYS at the top once it gets there, before it is let go.
 *
 * This is the whole answer to "the pop is too short on a quick press"
 * (2026-07-28). The hold used to be 110ms measured from touchdown, i.e. exactly
 * the rise, on the reasoning that once the key is up the hold has nothing left
 * to add. It has one thing left to add: time at the top. With no dwell a tap is
 * a triangle — the key reaches its apex at the exact millisecond it starts
 * falling again — so the launch only ever read properly when the thumb stayed
 * down and `:active` held it up. At normal typing speed the thumb is gone in
 * ~60ms and the pop was over before the driver, reading from the cradle rather
 * than from his hand, could look up at it.
 *
 * NOT equal to the rise, and no longer meant to be. It was 110 against a rise of
 * 110 because even thirds sounded right on paper; what that actually bought was
 * a hang as long as the launch, which reads as a second pause rather than as the
 * top of one movement. 70 against a rise of 160 is the hang alone — long enough
 * to see the key at full extension, short enough that the fall still feels like
 * the same gesture continuing.
 */
const APEX_DWELL_MS = 70;

/**
 * How long a key stays lit after a tap: up, then held at the top. `:active`
 * alone lasts only as long as the finger is down, so a quick press would light
 * the cap for a few dozen milliseconds and be missed entirely.
 *
 * The key is not gone the instant this expires — the 250ms return is still on
 * screen after it — so a tap runs 480ms from touchdown, of which ~230 is the
 * key at or near full pop. It is deliberately NOT back at the old 190+260ms:
 * that was the same total, but half of it was a symmetrical overshooting launch
 * still bouncing after the thumb had gone, which is the floatiness the latency
 * pass removed. The extra time here is all dwell at the top, none of it motion.
 */
const LIT_MS = LAUNCH_UP_MS + APEX_DWELL_MS;

/** True when the user has asked the OS to reduce motion. Guarded for SSR/jsdom. */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * A click with no pointer behind it: the keyboard's Enter and Space, and
 * VoiceOver activating the button, which WebKit delivers as a simulated click
 * and no pointer events at all. Those are now the only clicks that still have
 * to fire a press, because a real tap has already fired one on the way down.
 *
 * It takes BOTH signals to call a click synthetic, because being wrong in the
 * other direction enters every digit twice and no desktop check would show it.
 * `detail` is the click count, which is 0 when no pointer counted; `pointerType`
 * is empty or absent on a simulated click and 'touch', 'mouse' or 'pen' on a
 * real one. Safari has dispatched click as a PointerEvent since 13, so the
 * second signal is live on the driver's phone even if the first is not.
 */
function isSyntheticClick(event: ReactMouseEvent<HTMLButtonElement>): boolean {
  const { pointerType } = event.nativeEvent as PointerEvent;
  return (
    event.detail === 0 &&
    pointerType !== 'touch' &&
    pointerType !== 'mouse' &&
    pointerType !== 'pen'
  );
}

interface KeypadProps {
  onKey: (key: KeypadKey) => void;
  /**
   * CSS colour the pressed key floods with — normally the active category
   * accent. Exposed to the stylesheet as `--keypad-accent`; when
   * omitted (the Settings quick-fare editor passes no accent) every rule falls
   * back to amber.
   */
  accent?: string;
  /** Compact presentation for the edit sheet: fixed 58px keys on a tighter tray. */
  compact?: boolean;
  /**
   * Reports whether any key is still in the air, so the parent can pull the pad
   * out of focus behind it. The quick fares are a *sibling* of this component,
   * not a child, so the flag cannot stay in here — it has to reach the tray they
   * share. The console passes this; the two compact pads do not.
   *
   * Called only when the answer CHANGES, straight out of the press and the hold
   * timer. It is not a render signal and the parent must not make it one: put
   * the result on the tray element by hand, the way `TodayScreen` does. There is
   * deliberately no report on mount — the tray renders unarmed, so it was only
   * ever telling the parent what it had just drawn.
   */
  onBusyChange?: (busy: boolean) => void;
}

/**
 * A 3x4 numeric keypad: squircle illuminated keys that pop out of the pad in 3D
 * when pressed, in the active category's accent, with a light haptic. A key
 * fills its cell — it was a sphere until 2026-07-29, which read as imported from
 * another app and threw away about a fifth of the thumb target. The shape and
 * the skin both live in `index.css`; there is deliberately no radius utility on
 * the key here, or it would silently beat them.
 * Presentational — the parent owns the amount and its rules. Full size renders
 * the bare digit grid for the add console's shared card-machine tray (the
 * recessed finish comes from the parent), with keys that flex to the available
 * height; `compact` keeps its own recessed tray with fixed 58px keys for the
 * edit sheets.
 *
 * The phone lives in a cradle, so a press has to read at arm's length: the key
 * launches off the tray towards the eye the moment the thumb lands on it — not
 * when it lifts, see `pressOnPointerDown` — and floods with the accent, and does
 * nothing else — it used to throw a halo past its own edge too, and that came
 * off deliberately on 2026-07-28. ⌫ is the one red key, so the only way to take
 * a mispress back is findable without reading.
 *
 * All of it is styled from `index.css` off the `is-back` and `is-compact` hooks
 * in the JSX below, the `is-lit` hook the press writes on by hand, and the
 * `is-busy` flag this reports upward so the rest of the tray can drop out of
 * focus behind the key that is up.
 *
 * `memo`, and it is load-bearing rather than decoration: the amount lives in the
 * parent and changes on every digit, so without it all twelve keys reconcile
 * inside the frame of each tap for a component whose output does not depend on
 * the amount at all. It only holds while the console keeps `onKey` and
 * `onBusyChange` stable, which is why they are `useCallback`ed there.
 */
export const Keypad = memo(function Keypad({
  onKey,
  accent,
  compact = false,
  onBusyChange,
}: KeypadProps) {
  /**
   * THE LIT KEY AND THE BUSY FLAG ARE NOT REACT STATE, deliberately (2026-07-28).
   * They used to be, and between them a single digit cost three to four renders:
   * `setLit` rebuilt all twelve keys, and the busy flag went up through
   * `onBusyChange` into the console's own state and rebuilt the entire Today
   * screen, twice — all of it landing on top of the press animation it was
   * describing. None of it is data. It is which key is glowing, which the DOM
   * can hold on its own, so it does.
   *
   * WHY THIS IS SAFE AGAINST REACT, and read this before making a key's
   * `className` depend on anything: React only writes `className` when the
   * string it computed differs from the last one. Every key's string is fixed at
   * mount (it reads only `def` and `compact`), so React never touches the
   * attribute again and the class added here survives. Make that string vary per
   * render and React will silently wipe the lit key mid-press.
   */
  const litEl = useRef<HTMLButtonElement | null>(null);
  const litTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);

  // Held in a ref so the hold timer cannot report to a reporter the parent has
  // since replaced.
  const report = useRef(onBusyChange);
  useEffect(() => {
    report.current = onBusyChange;
  }, [onBusyChange]);

  /** Armed while a key is up, released once none is. Reported on change only. */
  const setBusy = (next: boolean) => {
    if (busy.current === next) return;
    busy.current = next;
    report.current?.(next);
  };

  useEffect(
    // Refs only, so the cleanup needs no deps and cannot go stale.
    () => () => {
      if (litTimer.current !== null) clearTimeout(litTimer.current);
      // The tray the flag lands on is the parent's and outlives this component,
      // so an unmount mid-press has to hand it back or it stays dimmed.
      if (busy.current) {
        busy.current = false;
        report.current?.(false);
      }
    },
    [],
  );

  /** Take the light off whichever key has it, and stand the tray back up. */
  const release = () => {
    litEl.current?.classList.remove('is-lit');
    litEl.current = null;
    setBusy(false);
  };

  const press = (key: KeypadKey, element: HTMLButtonElement) => {
    // Light first, then report the digit. Nothing measurable rides on the order
    // — both land in the same task, so the browser paints them together — but a
    // pad whose feedback cannot be held up by whatever the parent does with the
    // press is the right way round for a thing that is meant to feel immediate.
    if (litEl.current !== null && litEl.current !== element) {
      litEl.current.classList.remove('is-lit');
    }
    element.classList.add('is-lit');
    litEl.current = element;
    setBusy(true);

    // One timer, restarted rather than stacked. That is what holds the flag
    // steady through fast entry: a press on the next key before this one expires
    // cancels the pending release, so the tray never drops out and back in
    // between the digits of a fare. Slower than the hold and it does let go
    // between digits, which is a per-press cue behaving as one.
    if (litTimer.current !== null) clearTimeout(litTimer.current);
    litTimer.current = setTimeout(() => {
      litTimer.current = null;
      release();
    }, LIT_MS);

    // The tick, and ⌫'s falling variant of it — the same call with a different
    // name, not a second code path, because mistaking a delete for a digit is
    // an error he cannot see while driving. `playSound` owns the switches (the
    // master, and Key clicks above these two), so there is no preference read
    // here, and it is synchronous, swallows everything and schedules against
    // the audio clock rather than the frame, so it cannot hold up the digit
    // below it or fail a fare. Before `onKey` deliberately: this is the pad's
    // own feedback, in the same task as the light, and neither should be
    // waiting on whatever the parent does with the press.
    playSound(key === 'back' ? 'backspace' : 'tick');

    onKey(key);

    // The pad has buzzed on every press since long before Settings had a
    // switch for it; `hapticsEnabled()` is that switch, and it is a cached
    // synchronous read rather than a hook precisely so it cannot re-render the
    // twelve keys mid-press. Last on purpose: the digit is already reported.
    if (
      hapticsEnabled() &&
      !prefersReducedMotion() &&
      typeof navigator !== 'undefined' &&
      typeof navigator.vibrate === 'function'
    ) {
      navigator.vibrate(7);
    }
  };

  /**
   * The press fires on the way DOWN, which is what a card machine does and what
   * this pad is meant to be. It is deliberate that the key which takes the
   * press is the key the thumb LANDED on: lifting on a neighbour neither
   * cancels it nor enters a second digit, so a thumb that slides while it
   * presses still enters what it aimed at.
   *
   * It used to fire on `click`, which cost the whole gap between touchdown and
   * touchend before anything happened at all — fixed dead time, and the reason
   * even a fast phone felt it.
   */
  const pressOnPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, key: KeypadKey) => {
    // Primary contact only, so a right-click cannot type a digit. `> 0` rather
    // than `!== 0` deliberately: jsdom has no PointerEvent, so `fireEvent` gives
    // the tests a bare Event with no `button` on it at all, and a strict check
    // would turn every test press into a no-op while the phone carried on
    // working.
    if (event.button > 0) return;
    // `currentTarget` is the key the listener is on, read while the event is
    // still being dispatched — which is the only place it is valid.
    press(key, event.currentTarget);
  };

  return (
    <div
      role="group"
      aria-label="Amount keypad"
      style={accent ? ({ '--keypad-accent': accent } as CSSProperties) : undefined}
      className={cn(
        'grid grid-cols-3',
        compact
          ? 'keypad-tray justify-items-center gap-[9px] rounded-[18px] p-3'
          : 'min-h-0 flex-1 grid-rows-4 gap-[9px]',
      )}
    >
      {KEYS.map((def) => (
        <button
          key={def.key}
          type="button"
          aria-label={def.ariaLabel}
          onPointerDown={(event) => pressOnPointerDown(event, def.key)}
          // Keyboard and VoiceOver only. A tap has already pressed on the way
          // down and its click arrives here afterwards, so this has to let that
          // one through untouched or every digit is entered twice.
          onClick={(event) => {
            if (isSyntheticClick(event)) press(def.key, event.currentTarget);
          }}
          // No `overflow-hidden`: nothing inside the key needs clipping now
          // that the tap ripple is gone, and a clip would only cost a rounded
          // clip layer per key. It also has to stay off if the halo layer is
          // ever restored — a pseudo-element is a descendant, so a clip here
          // would slice its ring and cast shadow off at the key's edge.
          className={cn(
            'keypad-key mono relative grid place-items-center font-semibold',
            compact ? 'h-[58px] w-[58px]' : 'min-h-0',
            // NO `rounded-full`, and no radius utility at all: the shape is the
            // stylesheet's, so it sits with the skin it belongs to and the
            // compact pad can turn it down off one token. A Tailwind radius
            // utility here would beat `.keypad-key`'s `border-radius`
            // silently — utilities always win over `@layer components` in v4 —
            // and the key would go back to being round with no rule looking
            // wrong anywhere.
            // Ink lives in the stylesheet, not in a utility: the lit and red
            // treatments have to be able to override it, and Tailwind's
            // utilities layer would always beat a component class.
            // `is-lit` is NOT here on purpose — the press writes it straight
            // onto the element. See the note at the top of the component.
            def.isBack && 'is-back',
            // The two compact pads sit inside the edit sheet's clipping reveal
            // fold, so they take a gentler pop; the stylesheet turns the token
            // down off this hook. The tray class cannot serve as it, because
            // `TodayScreen` puts `keypad-tray` on the console tray too.
            compact && 'is-compact',
            compact
              ? def.isBack
                ? 'text-[18px]'
                : 'text-[19px]'
              : def.isBack
                ? 'text-[20px]'
                : 'text-[22px]',
          )}
        >
          {/* The glyph carries its own scale on top of the cap's, so the number
              outruns the button it sits on — he asked for the *number* to jump
              out. It also has to sit above both pressed layers. */}
          <span className="keypad-digit">{def.label}</span>
        </button>
      ))}
    </div>
  );
});
