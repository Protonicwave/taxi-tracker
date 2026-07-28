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
   */
  onBusyChange?: (busy: boolean) => void;
}

/**
 * A 3x4 numeric keypad: circular illuminated keys that pop out of the pad in 3D
 * when pressed, in the active category's accent, with a light haptic.
 * Presentational — the parent owns the amount and its rules. Full size renders
 * the bare digit grid for the add console's shared card-machine tray (the
 * recessed finish comes from the parent), with keys that flex to the available
 * height; `compact` keeps its own recessed tray with fixed 58px keys for the
 * edit sheets.
 *
 * The phone lives in a cradle, so a press has to read at arm's length: the key
 * launches off the tray towards the eye and floods with the accent, and does
 * nothing else — it used to throw a halo past its own edge too, and that came
 * off deliberately on 2026-07-28. ⌫ is the one red key, so the only way to take
 * a mispress back is findable without reading.
 * All of it is styled from `index.css` off the `is-lit`, `is-back` and
 * `is-compact` hooks below, plus the `is-busy` flag this reports upward so the
 * rest of the tray can drop out of focus behind the key that is up.
 */
export function Keypad({ onKey, accent, compact = false, onBusyChange }: KeypadProps) {
  // The key currently lit. Held for LIT_MS after the press so a quick tap is
  // actually seen; a finger left down stays lit through `:active` in the
  // stylesheet.
  const [lit, setLit] = useState<KeypadKey | null>(null);
  const litTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (litTimer.current !== null) clearTimeout(litTimer.current);
    },
    [],
  );

  // Armed while a key is up, released once none is. Derived from `lit` rather
  // than tracked separately, which is what keeps it steady through fast entry:
  // a press on the next key replaces `lit` and restarts the one timer, so the
  // flag never drops out and back in between the digits of a fare.
  const busy = lit !== null;
  useEffect(() => {
    onBusyChange?.(busy);
  }, [busy, onBusyChange]);

  const press = (key: KeypadKey) => {
    onKey(key);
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
      {KEYS.map((def) => (
        <button
          key={def.key}
          type="button"
          aria-label={def.ariaLabel}
          onClick={() => press(def.key)}
          // No `overflow-hidden`: nothing inside the key needs clipping now
          // that the tap ripple is gone, and a clip would only cost a rounded
          // clip layer per key. It also has to stay off if the halo layer is
          // ever restored — a pseudo-element is a descendant, so a clip here
          // would slice its ring and cast shadow off at the key's edge.
          className={cn(
            'keypad-key mono relative grid place-items-center rounded-full font-semibold',
            compact ? 'h-[58px] w-[58px]' : 'min-h-0',
            // Ink lives in the stylesheet, not in a utility: the lit and red
            // treatments have to be able to override it, and Tailwind's
            // utilities layer would always beat a component class.
            def.isBack && 'is-back',
            lit === def.key && 'is-lit',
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
}
