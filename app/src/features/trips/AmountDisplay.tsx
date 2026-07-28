import { cn } from '@/lib/cn';
import { formatAmount, parseAmount } from './amount';

interface AmountDisplayProps {
  /** The in-progress pennies string, e.g. "1250" or "" for nothing entered. */
  value: string;
  className?: string;
}

/**
 * The big centred amount readout on the Today console (its only consumer).
 * It reads the pennies string card-machine style and always shows two decimals
 * (so the decimal position is visible while typing), muted until a real amount
 * is entered.
 *
 * The phone sits in a cradle, so this is read at roughly arm's length, where a
 * decimal point is too small to find. The two decimals are therefore split out
 * visually — dominant pounds, small raised muted pence — so the decimal position
 * reads by size contrast instead. That split is decoration only: the announced
 * text stays the one plain amount string it has always been.
 *
 * A live readout is painted in the driver's chosen accent, sharing its two
 * recipes with the takings meter above it (`.amount-live` / `.amount-sym` in the
 * stylesheet), so the fare being typed belongs with the total it will join.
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
