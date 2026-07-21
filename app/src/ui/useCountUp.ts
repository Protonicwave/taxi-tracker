import { useContext, useEffect, useRef, useState } from 'react';
import { RevealContext } from './reveal-context';

/**
 * A one-time reveal for a figure the first time it is seen this session.
 *
 * `key` is unique to the figure (e.g. `today-total`); `enabled` means "the data
 * is now ready to reveal". The first time a figure is enabled and its key has
 * not yet been recorded, the hook sweeps it up from `0` over the reveal timing
 * and records the key. Thereafter that figure behaves exactly as it always has.
 */
export interface CountUpIntro {
  readonly key: string;
  readonly enabled: boolean;
}

/** First-appearance reveal: a longer, deliberate sweep, ease-out expo. */
const REVEAL_DURATION_MS = 1050;
/** On-change tick: the quicker reward for a real change, ease-out cubic. */
const CHANGE_DURATION_MS = 420;

/** Ease-out expo, matching the mockup's reveal. Snaps to 1 at the end. */
const easeOutExpo = (p: number): number => (p >= 1 ? 1 : 1 - Math.pow(2, -10 * p));
/** Ease-out cubic, matching the mockup's on-change tick. */
const easeOutCubic = (p: number): number => 1 - Math.pow(1 - p, 3);

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Animate a number to its current value. By default the real value is shown
 * immediately on first render (so first paint and tests see the exact figure)
 * and the count-up only plays on a later change, ease-out cubic over 420ms — a
 * reward for a real change, not a distraction on load.
 *
 * Pass an {@link CountUpIntro} to opt a figure into a one-time reveal: the first
 * time it is enabled for a key not yet recorded in the {@link RevealContext}
 * store, it sweeps from `0` to the target over 1050ms ease-out expo, then marks
 * the key so it never replays this session (including across a tab remount).
 * With no store above it, the intro is inert and behaviour is unchanged.
 *
 * Returns the raw display number; callers format it (pounds, whole pounds, a
 * plain count), so the pennies count live. Reduced motion snaps straight to the
 * final value, for both the reveal and the tick.
 */
export function useCountUp(target: number, intro?: CountUpIntro): number {
  const revealStore = useContext(RevealContext);
  const introKey = intro?.key;
  const introEnabled = intro?.enabled ?? false;

  // A figure still owes its reveal when it has an intro key that the store has
  // not yet recorded. Until then it starts at 0 so the sweep has somewhere to
  // come from; otherwise it shows the real value at once, exactly as before.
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
