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
}

/**
 * The light, amber-forward takings hero, with a first-appearance count-up on
 * the total. While loading it sits softly dimmed (never a hard £0); the moment
 * the day's figures land the card settles, the glow blooms once, and the figure
 * sweeps up to today's total with the pennies rolling live. It fires once per
 * open — a tab switch back remounts the meter but does not replay it.
 */
export function Meter({ label, amount, tripCount, loading }: MeterProps) {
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

  return (
    <section
      className={cn(
        'meter-card relative overflow-hidden rounded-[var(--radius-meter)] px-[22px] pt-[22px] pb-5 text-center',
        loading && 'is-loading',
        revealing && 'arrive',
      )}
      aria-label={label}
    >
      <div className={cn('meter-glow', revealing && 'bloom')} aria-hidden="true" />

      <p className="meter-label relative text-[11px] font-extrabold tracking-[0.22em] uppercase">
        {label}
      </p>

      <div className="meter-digits mono relative mt-[11px] text-[54px] leading-none font-bold">
        <span className="meter-symbol mr-[3px] text-[27px]">£</span>
        {display}
      </div>

      <div className="meter-strip relative mt-[15px] flex justify-center">
        <span className="mono text-[13px] font-[750] text-ink-2">
          {tripCount} {tripCount === 1 ? 'trip' : 'trips'}
        </span>
      </div>
    </section>
  );
}
