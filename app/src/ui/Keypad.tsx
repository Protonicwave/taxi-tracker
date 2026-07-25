import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';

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
 * How long a key stays lit after a tap. `:active` alone lasts only as long as
 * the finger is down, so a quick press would light the cap for a few dozen
 * milliseconds and the driver — reading from the cradle, not from his hand —
 * would miss it entirely. Lifted from the mockup.
 */
const LIT_MS = 190;

/** True when the user has asked the OS to reduce motion. Guarded for SSR/jsdom. */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

interface KeypadProps {
  onKey: (key: KeypadKey) => void;
  /**
   * CSS colour the pressed key floods with, and its ripple and halo — normally
   * the active category accent. Exposed to the stylesheet as `--keypad-accent`;
   * when omitted (the Settings quick-fare editor passes no accent) every rule
   * falls back to amber.
   */
  accent?: string;
  /** Compact presentation for the edit sheet: fixed 58px keys on a tighter tray. */
  compact?: boolean;
}

/**
 * A 3x4 numeric keypad: circular illuminated keys with a tap ripple in the
 * active category's accent and a light haptic. Presentational — the parent owns
 * the amount and its rules. Full size renders the bare digit grid for the add
 * console's shared card-machine tray (the recessed finish comes from the
 * parent), with keys that flex to the available height; `compact` keeps its own
 * recessed tray with fixed 58px keys for the edit sheets.
 *
 * A press lights the cap up rather than shrinking it, so the feedback lands
 * outside the fingertip covering it; ⌫ is the one red key, so the only way to
 * take a mispress back is findable without reading. Both are styled from
 * `index.css` off the `is-lit` and `is-back` hooks below.
 */
export function Keypad({ onKey, accent, compact = false }: KeypadProps) {
  // The last-pressed key plus a nonce; the nonce changes the ripple span's key so
  // it remounts and the animation replays even on repeat presses of the same key.
  const [ripple, setRipple] = useState<{ key: KeypadKey; nonce: number } | null>(null);
  // The key currently lit. Held for LIT_MS after the press so a quick tap is
  // actually seen; a finger left down stays lit through `:active` in the
  // stylesheet. Kept apart from `ripple`, which is never cleared (clearing it
  // would pop the faded-out ripple dot back to its resting opacity).
  const [lit, setLit] = useState<KeypadKey | null>(null);
  const litTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (litTimer.current !== null) clearTimeout(litTimer.current);
    },
    [],
  );

  const press = (key: KeypadKey) => {
    onKey(key);
    setRipple((prev) => ({ key, nonce: (prev?.nonce ?? 0) + 1 }));
    setLit(key);
    if (litTimer.current !== null) clearTimeout(litTimer.current);
    litTimer.current = setTimeout(() => {
      litTimer.current = null;
      setLit(null);
    }, LIT_MS);
    if (!prefersReducedMotion() && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(7);
    }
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
      {KEYS.map((def) => {
        const isRippling = ripple?.key === def.key;
        return (
          <button
            key={def.key}
            type="button"
            aria-label={def.ariaLabel}
            onClick={() => press(def.key)}
            className={cn(
              'keypad-key mono relative grid place-items-center overflow-hidden rounded-full font-semibold',
              compact ? 'h-[58px] w-[58px]' : 'min-h-0',
              // Ink lives in the stylesheet, not in a utility: the lit and red
              // treatments have to be able to override it, and Tailwind's
              // utilities layer would always beat a component class.
              def.isBack && 'is-back',
              lit === def.key && 'is-lit',
              compact
                ? def.isBack
                  ? 'text-[18px]'
                  : 'text-[19px]'
                : def.isBack
                  ? 'text-[20px]'
                  : 'text-[22px]',
            )}
          >
            <span
              key={isRippling ? ripple.nonce : 0}
              aria-hidden="true"
              className={cn('keypad-ripple', isRippling && 'is-rippling')}
            />
            {def.label}
          </button>
        );
      })}
    </div>
  );
}
