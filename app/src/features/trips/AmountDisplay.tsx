import { cn } from '@/lib/cn';
import { formatAmount, parseAmount } from './amount';

interface AmountDisplayProps {
  /** The in-progress pennies string, e.g. "1250" or "" for nothing entered. */
  value: string;
  className?: string;
}

/**
 * The Today console's amount readout. It is read at arm's length, where a
 * decimal point is too small to find, so the pence are drawn small and raised.
 * The split is visual only: screen readers get one plain amount string.
 */
export function AmountDisplay({ value, className }: AmountDisplayProps) {
  const isEmpty = parseAmount(value) === null;
  const formatted = formatAmount(value);
  const [pounds, pence] = formatted.split('.');
  return (
    <div
      aria-live="polite"
      className={cn(
        'mono min-h-[52px] text-center text-[44px] font-semibold tracking-[-0.01em]',
        isEmpty ? 'text-muted' : 'amount-live',
        className,
      )}
    >
      <span aria-hidden="true">
        <span className="amount-sym text-[30px]">£</span>
        <span className="amount-pounds">{pounds}</span>
        <span className="amount-sep">·</span>
        <span className="amount-pence">{pence}</span>
      </span>
      <span className="sr-only">£{formatted}</span>
    </div>
  );
}
