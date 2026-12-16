import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { playSound } from '@/lib/sfx';
import { amountToInput, formatAmount } from './amount';

interface QuickFaresProps {
  /** Preset amounts in pounds, ordered as displayed. */
  amounts: readonly number[];
  /** The in-progress pennies string; a chip is lit while it matches. */
  value: string;
  /** CSS colour for the lit state. */
  accent: string;
  /** Fill the amount with the preset in pounds. It does not save. */
  onPick: (amount: number) => void;
}

/** Chip label: whole pounds bare ("5"), otherwise two decimals ("7.50"). */
function chipLabel(input: string): string {
  const pennies = Number.parseInt(input, 10);
  return pennies % 100 === 0 ? String(pennies / 100) : formatAmount(input);
}

/**
 * Preset fare chips beside the keypad. A tap only fills the amount; Add is
 * still the confirm.
 */
export function QuickFares({ amounts, value, accent, onPick }: QuickFaresProps) {
  return (
    <div
      role="group"
      aria-label="Quick fares"
      className="qf-col"
      style={{ '--qf-accent': accent } as CSSProperties}
    >
      {amounts.map((amount, index) => {
        // One conversion feeds the label, the lit state and the accessible
        // name, so they always agree.
        const input = amountToInput(amount);
        const lit = value === input;
        return (
          <button
            // Presets may repeat and reorder wholesale, so position is the key.
            key={index}
            type="button"
            aria-label={`Set amount to £${formatAmount(input)}`}
            aria-pressed={lit}
            // A chip saves nothing, so it gets the key tick, not the Saved
            // sound. `playSound` applies the sound settings.
            onClick={() => {
              playSound('tick');
              onPick(amount);
            }}
            className={cn('qf-chip mono', lit && 'is-on')}
          >
            <span className="qf-pound" aria-hidden="true">
              £
            </span>
            {chipLabel(input)}
          </button>
        );
      })}
    </div>
  );
}
