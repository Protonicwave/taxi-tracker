import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { playSound } from '@/lib/sfx';
import { amountToInput, formatAmount } from './amount';

interface QuickFaresProps {
  /** Preset amounts in pounds, ordered as displayed. */
  amounts: readonly number[];
  /** The console's in-progress pennies string; a chip is lit while it equals its preset. */
  value: string;
  /** CSS colour for the lit state, e.g. the active category accent. */
  accent: string;
  /** Fill the amount with the tapped preset (pounds) — Add stays the confirm. */
  onPick: (amount: number) => void;
}

/** Chip label: whole pounds bare ("5"), otherwise two decimals ("7.50"). */
function chipLabel(input: string): string {
  const pennies = Number.parseInt(input, 10);
  return pennies % 100 === 0 ? String(pennies / 100) : formatAmount(input);
}

/**
 * One-tap quick fares: a column of flat amber preset pills beside the digit
 * grid on the console's shared card-machine tray, behind a hairline — visibly
 * not digit keys. Tapping a chip only fills the amount — the Add button stays
 * the single confirm — and the chip fills solid in the active category's
 * accent (via `--qf-accent`) while the amount equals its preset, letting go
 * the moment keypad input diverges the value. Presentational — the parent
 * owns the amount and the presets.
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
        // One pounds → pennies conversion feeds the label, the lit comparison
        // and the accessible name, so all three always agree.
        const input = amountToInput(amount);
        const lit = value === input;
        return (
          <button
            // Presets may repeat and reorder wholesale, so position is the key.
            key={index}
            type="button"
            aria-label={`Set amount to £${formatAmount(input)}`}
            aria-pressed={lit}
            // The tick, the same one the digits get. A chip looks like the one
            // exception to that and is not: it only fills the amount, it saves
            // nothing, so it is a key and it never gets the Saved sound. Gated
            // inside `playSound` on Key clicks and the master above it.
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
