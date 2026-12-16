import { useContext, useState } from 'react';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/currency';
import { RevealContext } from './reveal-context';
import { useCountUp } from './useCountUp';

const REVEAL_KEY = 'today-total';

interface MeterProps {
  label: string;
  /** In GBP. */
  amount: number;
  tripCount: number;
  /** Dims the card until the figures land, then triggers the reveal. */
  loading: boolean;
  /** Makes the whole card a button with a chevron on the trips line. */
  onOpen?: () => void;
}

/**
 * The takings hero. Its count-up, settle and glow bloom play once per app
 * open, not on a tab remount.
 */
export function Meter({ label, amount, tripCount, loading, onOpen }: MeterProps) {
  const revealStore = useContext(RevealContext);

  // Captured before useCountUp marks the key, so the card chrome and the
  // count-up reveal together.
  const [owesReveal] = useState(() => revealStore !== null && !revealStore.has(REVEAL_KEY));

  const display = formatAmount(useCountUp(amount, { key: REVEAL_KEY, enabled: !loading }));

  const revealing = owesReveal && !loading;

  // `overflow-hidden` zeroes a flex item's automatic minimum height, so without
  // `shrink-0` a short viewport clips the hero instead of scrolling.
  const className = cn(
    'meter-card relative shrink-0 overflow-hidden rounded-[var(--radius-meter)] px-[22px] pt-4 pb-3.5 text-center',
    loading && 'is-loading',
    revealing && 'arrive',
  );

  // Spans only, so the markup is valid inside the <button> variant.
  const content = (
    <>
      <span className={cn('meter-glow', revealing && 'bloom')} aria-hidden="true" />

      <span className="meter-label relative block text-[11px] font-extrabold tracking-[0.22em] uppercase">
        {label}
      </span>

      <span className="meter-digits mono relative mt-2 block text-[54px] leading-none font-bold">
        <span className="meter-symbol mr-[3px] text-[27px]">£</span>
        {display}
      </span>

      <span className="meter-strip relative mt-2 flex items-baseline justify-center text-[11.5px]">
        <span className="mono font-[750] text-ink-2">
          {tripCount} {tripCount === 1 ? 'trip' : 'trips'}
        </span>
        {onOpen !== undefined && (
          <span aria-hidden="true" className="ml-0.5 font-extrabold text-muted">
            ›
          </span>
        )}
      </span>
    </>
  );

  if (onOpen !== undefined) {
    return (
      <button type="button" onClick={onOpen} className={cn(className, 'meter-tap')}>
        {content}
      </button>
    );
  }

  return (
    <section className={className} aria-label={label}>
      {content}
    </section>
  );
}
