import { useEffect, useState } from 'react';
import { isNightWindow, shiftDate } from './date';

/**
 * A timer that fires a hair early (clock skew, or a browser rounding the delay
 * down) would otherwise re-arm for a millisecond and spin. Re-check no sooner
 * than this instead.
 */
const MIN_RESCHEDULE_MS = 1000;

export interface ShiftNow {
  /** The working day the current instant counts towards, as `YYYY-MM-DD`. */
  readonly day: string;
  /** True while the clock is past midnight but still before the boundary. */
  readonly night: boolean;
}

/**
 * When the answer next changes, in milliseconds from `instant`. Only two
 * moments in a day matter: midnight, where the night window opens, and the
 * boundary, where it closes and the working day rolls over. With a boundary of
 * 0 they are the same moment.
 *
 * Built as local calendar times — `new Date(y, m, d, 0, boundaryMinutes)` — so
 * the British Summer Time changeovers, where a local day is 23 or 25 hours
 * long, are handled by the `Date` constructor rather than by us.
 */
function msUntilNextCrossing(instant: Date, boundaryMinutes: number): number {
  const year = instant.getFullYear();
  const month = instant.getMonth();
  const date = instant.getDate();
  const now = instant.getTime();
  // Tomorrow's boundary is always still ahead, so this is never empty.
  const upcoming = [
    new Date(year, month, date, 0, boundaryMinutes).getTime(),
    new Date(year, month, date + 1).getTime(),
    new Date(year, month, date + 1, 0, boundaryMinutes).getTime(),
  ].filter((crossing) => crossing > now);
  return Math.min(...upcoming) - now;
}

/**
 * The live "what working day is it now": the shift day the app should be
 * logging to, and whether it is still counting the night before.
 *
 * `TodayScreen` used to freeze `new Date()` on mount, which meant a phone left
 * open across the boundary kept filing fares under the finished shift. This
 * re-reads the clock at the only two moments it can change the answer, and
 * again whenever the app comes back to the foreground — where a mobile browser
 * will have throttled or deferred the timer while the screen was off. No
 * polling: one timeout at a time, re-armed after each fire.
 *
 * Both returned fields are primitives, so callers can memoise on them directly
 * even though the object itself is new each render.
 */
export function useShiftNow(boundaryMinutes: number): ShiftNow {
  const [instant, setInstant] = useState(() => new Date());

  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') setInstant(new Date());
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, []);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const schedule = () => {
      const delay = Math.max(msUntilNextCrossing(new Date(), boundaryMinutes), MIN_RESCHEDULE_MS);
      timer = setTimeout(() => {
        setInstant(new Date());
        schedule();
      }, delay);
    };
    schedule();
    return () => clearTimeout(timer);
  }, [boundaryMinutes]);

  // Derived rather than stored, so a boundary changed in Settings takes effect
  // on the very next render instead of waiting for the next crossing.
  return {
    day: shiftDate(instant, boundaryMinutes),
    night: isNightWindow(instant, boundaryMinutes),
  };
}
