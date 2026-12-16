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
 * Keep in step with `--duration-launch-up` in `index.css`. The launch curve is
 * steep at the start, so shortening this would not make the key feel faster.
 */
const LAUNCH_UP_MS = 160;

/**
 * Time held at the top, so a quick tap still shows the full pop after the
 * thumb has lifted. Longer than this reads as a second pause.
 */
const APEX_DWELL_MS = 70;

/** `:active` ends when the finger lifts, which is too brief on a quick tap. */
const LIT_MS = LAUNCH_UP_MS + APEX_DWELL_MS;

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * A click with no pointer behind it: Enter, Space, or VoiceOver, which WebKit
 * delivers as a click with no pointer events. A real tap has already pressed
 * on pointer-down. Both signals are required, because a false positive enters
 * every digit twice. Safari has sent click as a PointerEvent since 13.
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
  /** Pressed-key colour, set as `--keypad-accent`. Falls back to amber. */
  accent?: string;
  /** Fixed 58px keys on their own tray, for the edit sheets. */
  compact?: boolean;
  /**
   * Called when a key goes up or the last one comes down, so the parent can
   * dim the shared tray. Do not route it through React state: write it onto
   * the tray element directly, as `TodayScreen` does.
   */
  onBusyChange?: (busy: boolean) => void;
}

/**
 * A 3x4 numeric keypad whose keys pop out on press. Styled from `index.css`
 * via the `is-back`, `is-compact` and `is-lit` classes. Full size renders a
 * bare grid for the parent's tray; `compact` brings its own tray.
 *
 * `memo` keeps the twelve keys from re-rendering on every digit. It relies on
 * the parent keeping `onKey` and `onBusyChange` stable.
 */
export const Keypad = memo(function Keypad({
  onKey,
  accent,
  compact = false,
  onBusyChange,
}: KeypadProps) {
  /**
   * The lit key and busy flag live in the DOM, not React state, so a press
   * does not re-render the keypad or the screen around it. This works only
   * because each key's `className` never changes after mount. If it varies
   * per render, React will overwrite `is-lit` mid-press.
   */
  const litEl = useRef<HTMLButtonElement | null>(null);
  const litTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const busy = useRef(false);

  // A ref, so the hold timer always calls the latest callback.
  const report = useRef(onBusyChange);
  useEffect(() => {
    report.current = onBusyChange;
  }, [onBusyChange]);

  const setBusy = (next: boolean) => {
    if (busy.current === next) return;
    busy.current = next;
    report.current?.(next);
  };

  useEffect(
    () => () => {
      if (litTimer.current !== null) clearTimeout(litTimer.current);
      // The parent's tray outlives this component, so an unmount mid-press
      // must clear the flag or the tray stays dimmed.
      if (busy.current) {
        busy.current = false;
        report.current?.(false);
      }
    },
    [],
  );

  const release = () => {
    litEl.current?.classList.remove('is-lit');
    litEl.current = null;
    setBusy(false);
  };

  const press = (key: KeypadKey, element: HTMLButtonElement) => {
    if (litEl.current !== null && litEl.current !== element) {
      litEl.current.classList.remove('is-lit');
    }
    element.classList.add('is-lit');
    litEl.current = element;
    setBusy(true);

    // Restarting one timer keeps the busy flag steady through fast entry.
    if (litTimer.current !== null) clearTimeout(litTimer.current);
    litTimer.current = setTimeout(() => {
      litTimer.current = null;
      release();
    }, LIT_MS);

    // `playSound` checks the switches itself and never throws.
    playSound(key === 'back' ? 'backspace' : 'tick');

    onKey(key);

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
   * Pressing on pointer-down, like a card machine, avoids the touchdown to
   * click delay. The key the thumb lands on takes the press, so sliding off
   * it does not cancel or add a digit.
   */
  const pressOnPointerDown = (event: ReactPointerEvent<HTMLButtonElement>, key: KeypadKey) => {
    // `> 0` rather than `!== 0`: jsdom has no PointerEvent, so test events
    // have no `button` at all.
    if (event.button > 0) return;
    // `currentTarget` is only valid during dispatch.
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
          // Keyboard and VoiceOver only. A tap's click must be ignored here or
          // every digit is entered twice.
          onClick={(event) => {
            if (isSyntheticClick(event)) press(def.key, event.currentTarget);
          }}
          // No `overflow-hidden`: it would add a clip layer per key and cut
          // off any pseudo-element shadow at the key's edge.
          className={cn(
            'keypad-key mono relative grid place-items-center font-semibold',
            compact ? 'h-[58px] w-[58px]' : 'min-h-0',
            // No radius or text colour utilities: Tailwind v4 utilities beat
            // `@layer components`, so they would override `.keypad-key` and
            // its lit and back states. `is-lit` is written by `press`.
            def.isBack && 'is-back',
            // A gentler pop inside the edit sheet's clipping fold. Not keyed
            // off `keypad-tray`, which `TodayScreen` also uses.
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
          {/* Scaled on top of the key's own scale, above both pressed
              layers. */}
          <span className="keypad-digit">{def.label}</span>
        </button>
      ))}
    </div>
  );
});
