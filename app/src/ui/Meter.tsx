import { formatAmount } from '@/lib/currency';
import { useCountUp } from './useCountUp';

interface MeterProps {
  /** Eyebrow label, e.g. "Today's takings". */
  label: string;
  /** Total takings, in GBP. */
  amount: number;
  /** Number of trips behind the total. */
  tripCount: number;
}

/** The light, amber-forward takings hero, with a count-up on the total. */
export function Meter({ label, amount, tripCount }: MeterProps) {
  const display = formatAmount(useCountUp(amount));

  return (
    <section
      className="meter-card relative overflow-hidden rounded-[var(--radius-meter)] px-[22px] pt-[22px] pb-5 text-center"
      aria-label={label}
    >
      <div className="meter-glow" aria-hidden="true" />

      <p className="relative text-[11px] font-extrabold tracking-[0.22em] text-amber uppercase">
        {label}
      </p>

      <div className="meter-digits mono relative mt-[11px] text-[54px] leading-none font-bold">
        <span className="meter-symbol mr-[3px] text-[27px]">£</span>
        {display}
      </div>

      <div className="relative mt-[15px] flex justify-center">
        <span className="mono text-[13px] font-[750] text-ink-2">
          {tripCount} {tripCount === 1 ? 'trip' : 'trips'}
        </span>
      </div>
    </section>
  );
}
