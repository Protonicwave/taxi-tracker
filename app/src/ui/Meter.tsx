import { useEffect, useRef, useState } from 'react';
import { formatAmount } from '@/lib/currency';

interface MeterProps {
  /** Eyebrow label, e.g. "Today's takings". */
  label: string;
  /** Total takings, in GBP. */
  amount: number;
  /** Number of trips behind the total. */
  tripCount: number;
}

/**
 * Animate the total from its previous value to the current one, ease-out over
 * 420ms. The real value is shown immediately on first render (so first paint and
 * tests see the exact figure); the count-up only plays on later changes — a
 * reward for adding a fare, not a distraction on load. Reduced motion jumps
 * straight to the final value.
 */
function useCountUp(target: number): string {
  const [display, setDisplay] = useState(target);
  const previous = useRef(target);
  const frame = useRef<number | undefined>(undefined);

  useEffect(() => {
    const from = previous.current;
    const to = target;
    previous.current = target;
    if (from === to) return;

    const prefersReduced =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setDisplay(to);
      return;
    }

    const duration = 420;
    let start: number | null = null;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      const eased = 1 - Math.pow(1 - p, 3); // ease-out cubic, matches the mockup
      setDisplay(from + (to - from) * eased);
      if (p < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);

    return () => {
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
  }, [target]);

  return formatAmount(display);
}

/** The light, amber-forward takings hero, with a count-up on the total. */
export function Meter({ label, amount, tripCount }: MeterProps) {
  const display = useCountUp(amount);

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
