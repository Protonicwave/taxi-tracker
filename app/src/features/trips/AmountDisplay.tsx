import { cn } from '@/lib/cn';
import { formatAmount, parseAmount } from './amount';

interface AmountDisplayProps {
  /** The in-progress pennies string, e.g. "1250" or "" for nothing entered. */
  value: string;
  className?: string;
}

/**
 * The big centred amount readout shared by the add form and the trip editor.
 * It reads the pennies string card-machine style and always shows two decimals
 * (so the decimal position is visible while typing), muted until a real amount
 * is entered.
 */
export function AmountDisplay({ value, className }: AmountDisplayProps) {
  const isEmpty = parseAmount(value) === null;
  return (
    <div
      aria-live="polite"
      className={cn(
        'mono min-h-[52px] text-center text-[44px] font-semibold tracking-[-0.01em]',
        isEmpty ? 'text-muted' : 'text-ink',
        className,
      )}
    >
      <span className="text-[30px] text-muted">£</span>
      {formatAmount(value)}
    </div>
  );
}
