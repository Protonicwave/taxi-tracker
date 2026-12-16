import { useContext, useEffect, useRef, useState } from 'react';
import { RevealContext } from './reveal-context';

/**
 * Opts a figure into a one-time sweep up from 0. `key` identifies the figure
 * (e.g. `today-total`); `enabled` means its data is ready.
 */
export interface CountUpIntro {
  readonly key: string;
  readonly enabled: boolean;
}

const REVEAL_DURATION_MS = 1050;
const CHANGE_DURATION_MS = 420;

// The exact formula never reaches 1, hence the snap.
const easeOutExpo = (p: number): number => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
const easeOutCubic = (p: number): number => 1 - Math.pow(1 - p, 3);

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Animate a number towards `target`. The first render shows the exact value,
 * so first paint and tests see it; only later changes animate. With `intro`,
 * the figure instead sweeps from 0 once per session, tracked in
 * {@link RevealContext}. Returns the raw number for the caller to format.
 */
export function useCountUp(target: number, intro?: CountUpIntro): number {
  const revealStore = useContext(RevealContext);
  const introKey = intro?.key;
  const introEnabled = intro?.enabled ?? false;

  // A figure owing its reveal starts at 0 so the sweep has somewhere to start.
  const owesReveal =
    introKey !== undefined && revealStore !== null && !revealStore.has(introKey);

  const [display, setDisplay] = useState(() => (owesReveal ? 0 : target));
  const previous = useRef(owesReveal ? 0 : target);
  const played = useRef(false);
  const frame = useRef<number | undefined>(undefined);

  useEffect(() => {
    const wantReveal =
      introKey !== undefined &&
      introEnabled &&
      !played.current &&
      revealStore !== null &&
      !revealStore.has(introKey);

    const from = wantReveal ? 0 : previous.current;
    const to = target;
    previous.current = to;

    if (wantReveal && revealStore !== null && introKey !== undefined) {
      played.current = true;
      revealStore.mark(introKey);
    } else if (from === to) {
      return;
    }

    if (prefersReducedMotion()) {
      setDisplay(to);
      return;
    }

    const duration = wantReveal ? REVEAL_DURATION_MS : CHANGE_DURATION_MS;
    const ease = wantReveal ? easeOutExpo : easeOutCubic;
    let start: number | null = null;
    const step = (ts: number) => {
      if (start === null) start = ts;
      const p = Math.min((ts - start) / duration, 1);
      setDisplay(from + (to - from) * ease(p));
      if (p < 1) frame.current = requestAnimationFrame(step);
    };
    frame.current = requestAnimationFrame(step);

    return () => {
      if (frame.current !== undefined) cancelAnimationFrame(frame.current);
    };
  }, [target, introKey, introEnabled, revealStore]);

  return display;
}
