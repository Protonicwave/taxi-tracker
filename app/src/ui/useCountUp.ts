import { useEffect, useRef, useState } from 'react';

/**
 * Animate a number from its previous value to the current one, ease-out cubic
 * over 420ms. The real value is shown immediately on first render (so first
 * paint and tests see the exact figure); the count-up only plays on later
 * changes — a reward for a real change, not a distraction on load. Reduced
 * motion jumps straight to the final value.
 *
 * Returns the raw display number; callers format it (pounds, whole pounds, a
 * plain count). Shared by the Today Meter hero and the Stats tab's hero/tiles.
 */
export function useCountUp(target: number): number {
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

  return display;
}
