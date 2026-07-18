import { cn } from '@/lib/cn';

interface AmountDisplayProps {
  /** The in-progress amount string, e.g. "12.50" or "" for nothing entered. */
  value: string;
  className?: string;
}

/**
 * The big centred amount readout shared by the add form and the trip editor:
 * a muted pound sign and the entered figure, greyed while empty.
 */
export function AmountDisplay({ value, className }: AmountDisplayProps) {
  return (
    <div
      aria-live="polite"
      className={cn(
        'mono min-h-[52px] text-center text-[44px] font-semibold tracking-[-0.01em]',
        value === '' ? 'text-muted' : 'text-ink',
        className,
      )}
    >
      <span className="text-[30px] text-muted">£</span>
      {value === '' ? '0' : value}
    </div>
  );
}
