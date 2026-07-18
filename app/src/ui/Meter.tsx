import { formatAmount } from '@/lib/currency';

interface MeterProps {
  /** Eyebrow label, e.g. "Today's takings". */
  label: string;
  /** Optional status flag shown top-right, e.g. "On duty". */
  flag?: string;
  /** Total takings, in GBP. */
  amount: number;
  /** Number of trips behind the total. */
  tripCount: number;
}

/** The dark, glowing taxi-meter hero card. */
export function Meter({ label, flag, amount, tripCount }: MeterProps) {
  return (
    <section className="meter-card relative overflow-hidden rounded-[var(--radius-meter)] px-[22px] pt-[22px] pb-5">
      <p className="text-[11px] font-bold tracking-[0.22em] text-meter-dim uppercase">{label}</p>

      {flag ? (
        <span className="absolute top-[18px] right-5 rounded-md bg-meter-glow px-[9px] py-1 text-[11px] font-bold tracking-[0.12em] text-meter-flag-ink uppercase">
          {flag}
        </span>
      ) : null}

      <div className="meter-digits mono relative mt-[10px] text-[52px] leading-none font-semibold">
        <span className="mr-0.5 text-[26px] text-meter-dim [text-shadow:none]">£</span>
        {formatAmount(amount)}
      </div>

      <div className="relative mt-3 flex gap-3.5 text-[12.5px] font-semibold text-meter-sub">
        <span className="mono">
          {tripCount} {tripCount === 1 ? 'trip' : 'trips'}
        </span>
      </div>
    </section>
  );
}
