import { memo, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { playSound } from '@/lib/sfx';
import { usePressPop } from './usePressPop';

export type KeypadKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '00' | 'back';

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

interface KeypadProps {
  onKey: (key: KeypadKey) => void;
  /** Pressed-key colour, set as `--keypad-accent`. Falls back to amber. */
  accent?: string;
  /** Fixed 58px keys on their own tray, for the edit sheets. */
  compact?: boolean;
  /**
   * Called when a key goes up or the last one comes down, so the parent can
   * dim the shared tray. Do not route it through React state: write it onto
   * the tray element directly, as `AmountPad` does.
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
  const pressable = usePressPop(onBusyChange);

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
          {...pressable(() => {
            // `playSound` checks the switches itself and never throws.
            playSound(def.isBack ? 'backspace' : 'tick');
            onKey(def.key);
          })}
          // No `overflow-hidden`: it would add a clip layer per key and cut
          // off any pseudo-element shadow at the key's edge.
          className={cn(
            'keypad-key mono relative grid place-items-center font-semibold',
            compact ? 'h-[58px] w-[58px]' : 'min-h-0',
            // No radius or text colour utilities: Tailwind v4 utilities beat
            // `@layer components`, so they would override `.keypad-key` and
            // its lit and back states. `usePressPop` writes `is-lit`.
            def.isBack && 'is-back',
            // A gentler pop inside the edit sheet's clipping fold. Not keyed
            // off `keypad-tray`, which `AmountPad` also uses.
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
