import { useState } from 'react';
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
  /** CSS colour for the tap ripple, e.g. the active category accent. */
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
 */
export function Keypad({ onKey, accent, compact = false }: KeypadProps) {
  // The last-pressed key plus a nonce; the nonce changes the ripple span's key so
  // it remounts and the animation replays even on repeat presses of the same key.
  const [ripple, setRipple] = useState<{ key: KeypadKey; nonce: number } | null>(null);

  const press = (key: KeypadKey) => {
    onKey(key);
    setRipple((prev) => ({ key, nonce: (prev?.nonce ?? 0) + 1 }));
    if (!prefersReducedMotion() && typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(7);
    }
  };

  return (
    <div
      role="group"
      aria-label="Amount keypad"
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
              def.isBack ? 'text-ink-2' : 'text-ink',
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
              style={accent ? { background: accent } : undefined}
            />
            {def.label}
          </button>
        );
      })}
    </div>
  );
}
