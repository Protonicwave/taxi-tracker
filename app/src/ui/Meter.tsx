import { useContext, useState } from 'react';
import { cn } from '@/lib/cn';
import { formatAmount } from '@/lib/currency';
import { RevealContext } from './reveal-context';
import { useCountUp } from './useCountUp';

/** The Today total's reveal key: fires its count-up once per app open. */
const REVEAL_KEY = 'today-total';

interface MeterProps {
  /** Eyebrow label, e.g. "Today's takings". */
  label: string;
  /** Total takings, in GBP. */
  amount: number;
  /** Number of trips behind the total. */
  tripCount: number;
  /** True until the day's figures are ready — drives the dim → reveal moment. */
  loading: boolean;
  /**
   * When set, the whole card becomes a button that opens the day's trip list:
   * the trips line gains a chevron and the card presses down on tap. Without
   * it the meter stays the plain presentational card.
   */
  onOpen?: () => void;
}

/**
 * The light, amber-forward takings hero, with a first-appearance count-up on
 * the total. While loading it sits softly dimmed (never a hard £0); the moment
 * the day's figures land the card settles, the glow blooms once, and the figure
 * sweeps up to today's total with the pennies rolling live. It fires once per
 * open — a tab switch back remounts the meter but does not replay it, and
 * neither does opening or closing the trips sheet (the meter never unmounts).
 */
export function Meter({ label, amount, tripCount, loading, onOpen }: MeterProps) {
  const revealStore = useContext(RevealContext);

  // Whether THIS mount owes the reveal, captured once before the hook marks the
  // key, so the chrome rides exactly the same moment as the count-up sweep. On a
  // remount after the reveal has played the store already holds the key, so this
  // is false and the card simply rests — no dim wake-up, no bloom.
  const [owesReveal] = useState(() => revealStore !== null && !revealStore.has(REVEAL_KEY));

  const display = formatAmount(useCountUp(amount, { key: REVEAL_KEY, enabled: !loading }));

  // The settle + bloom start when the data lands, then stay on: `hero-arrive`
  // holds the card settled and the glow resumes its breathing after the bloom.
  const revealing = owesReveal && !loading;

  // `shrink-0` matters in the Today tab's fixed flex column: `overflow-hidden`
  // zeroes a flex item's automatic minimum height, so without it a short
  // viewport silently crushes and clips the hero instead of tripping the
  // frame's scroll guard.
  const className = cn(
    'meter-card relative shrink-0 overflow-hidden rounded-[var(--radius-meter)] px-[22px] pt-4 pb-3.5 text-center',
    loading && 'is-loading',
    revealing && 'arrive',
  );

  // Spans throughout (with explicit display classes) so the same markup is
  // valid inside the interactive variant's <button>.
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
