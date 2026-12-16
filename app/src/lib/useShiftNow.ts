import { useEffect, useState } from 'react';
import { isNightWindow, shiftDate } from './date';

/**
 * Floor for re-arming, so a timer that fires slightly early cannot spin on a
 * 1 ms delay.
 */
const MIN_RESCHEDULE_MS = 1000;

export interface ShiftNow {
  /** The working day the current instant counts towards, as `YYYY-MM-DD`. */
  readonly day: string;
  /** True while the clock is past midnight but still before the boundary. */
  readonly night: boolean;
}

/**
 * Only midnight (night window opens) and the boundary (day rolls over) change
 * the answer. Built as local calendar times so `Date` handles the 23 and 25
 * hour days at the British Summer Time changeovers.
 */
function msUntilNextCrossing(instant: Date, boundaryMinutes: number): number {
  const year = instant.getFullYear();
  const month = instant.getMonth();
  const date = instant.getDate();
  const now = instant.getTime();
  const upcoming = [
    new Date(year, month, date, 0, boundaryMinutes).getTime(),
    new Date(year, month, date + 1).getTime(),
    new Date(year, month, date + 1, 0, boundaryMinutes).getTime(),
  ].filter((crossing) => crossing > now);
  return Math.min(...upcoming) - now;
}

/**
 * The current working day, updated at each crossing and whenever the app
 * returns to the foreground, since mobile browsers throttle timers while the
 * screen is off. Both fields are primitives, so callers can memoise on them.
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

  // Derived rather than stored, so a boundary change applies on the next
  // render.
  return {
    day: shiftDate(instant, boundaryMinutes),
    night: isNightWindow(instant, boundaryMinutes),
  };
}
