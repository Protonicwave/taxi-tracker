import { describe, expect, it } from 'vitest';
import {
  DAY_BOUNDARY_DEFAULT_MINUTES,
  DAY_BOUNDARY_MAX_MINUTES,
  DAY_BOUNDARY_MIN_MINUTES,
  DAY_BOUNDARY_STEP_MINUTES,
  formatDayBoundary,
  isDayBoundaryMinutes,
  isNightWindow,
  shiftDate,
  toISODate,
} from './date';

/** 3:00 am, the default and the boundary most of these cases use. */
const THREE_AM = DAY_BOUNDARY_DEFAULT_MINUTES;

/**
 * The wrong implementation this rule exists to avoid: shift the *timestamp*
 * back by the boundary and read off the calendar day. It agrees with
 * {@link shiftDate} on every ordinary day, which is exactly why it is
 * dangerous — it only parts company on the two British Summer Time changeover
 * mornings, when a local day is 23 or 25 hours long. The changeover cases below
 * assert that it gives a *different*, wrong answer, so those tests can never
 * silently start passing against a millisecond-offset rewrite.
 */
function naiveMillisecondOffset(instant: Date, boundaryMinutes: number): string {
  return toISODate(new Date(instant.getTime() - boundaryMinutes * 60_000));
}

describe('the test clock', () => {
  it('runs in Europe/London, so the changeover cases below mean something', () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe('Europe/London');
    // GMT in midwinter, BST in midsummer. getTimezoneOffset is minutes *behind*
    // UTC, so British Summer Time reads -60.
    expect(new Date(2026, 0, 15, 12).getTimezoneOffset()).toBe(0);
    expect(new Date(2026, 6, 15, 12).getTimezoneOffset()).toBe(-60);
  });
});

describe('shiftDate', () => {
  it('is indistinguishable from toISODate when the boundary is midnight', () => {
    for (const day of [new Date(2026, 6, 24), new Date(2026, 1, 28), new Date(2026, 11, 31)]) {
      for (let hour = 0; hour < 24; hour += 1) {
        for (const minute of [0, 29, 30, 59]) {
          const instant = new Date(day.getFullYear(), day.getMonth(), day.getDate(), hour, minute);
          expect(shiftDate(instant, 0)).toBe(toISODate(instant));
        }
      }
    }
  });

  it('keeps the evening on its own day', () => {
    expect(shiftDate(new Date(2026, 6, 24, 23, 59), THREE_AM)).toBe('2026-07-24');
    expect(shiftDate(new Date(2026, 6, 24, 18, 5), THREE_AM)).toBe('2026-07-24');
  });

  it('counts the small hours towards the night before', () => {
    expect(shiftDate(new Date(2026, 6, 25, 0, 0), THREE_AM)).toBe('2026-07-24');
    expect(shiftDate(new Date(2026, 6, 25, 0, 40), THREE_AM)).toBe('2026-07-24');
    expect(shiftDate(new Date(2026, 6, 25, 2, 59), THREE_AM)).toBe('2026-07-24');
  });

  it('rolls over at the boundary itself', () => {
    expect(shiftDate(new Date(2026, 6, 25, 3, 0), THREE_AM)).toBe('2026-07-25');
    expect(shiftDate(new Date(2026, 6, 25, 3, 1), THREE_AM)).toBe('2026-07-25');
  });

  it('follows a boundary other than the default', () => {
    expect(shiftDate(new Date(2026, 6, 25, 3, 30), DAY_BOUNDARY_MAX_MINUTES)).toBe('2026-07-24');
    expect(shiftDate(new Date(2026, 6, 25, 6, 0), DAY_BOUNDARY_MAX_MINUTES)).toBe('2026-07-25');
    expect(shiftDate(new Date(2026, 6, 25, 0, 29), 30)).toBe('2026-07-24');
    expect(shiftDate(new Date(2026, 6, 25, 0, 30), 30)).toBe('2026-07-25');
  });

  it('steps back across a month, a year and a leap day', () => {
    expect(shiftDate(new Date(2026, 3, 1, 1, 15), THREE_AM)).toBe('2026-03-31');
    expect(shiftDate(new Date(2026, 6, 1, 1, 15), THREE_AM)).toBe('2026-06-30');
    expect(shiftDate(new Date(2027, 0, 1, 0, 30), THREE_AM)).toBe('2026-12-31');
    expect(shiftDate(new Date(2028, 2, 1, 2, 45), THREE_AM)).toBe('2028-02-29');
    expect(shiftDate(new Date(2026, 2, 1, 2, 45), THREE_AM)).toBe('2026-02-28');
  });

  describe('across the British Summer Time changeovers', () => {
    it('handles the morning the clocks go forward (29 March 2026, a 23-hour day)', () => {
      // 01:00 to 02:00 never happens: this local time normalises to 02:30 BST,
      // which is still before the boundary, so it counts for the night before.
      const nonexistent = new Date(2026, 2, 29, 1, 30);
      expect(nonexistent.getHours()).toBe(2);
      expect(shiftDate(nonexistent, THREE_AM)).toBe('2026-03-28');

      // The discriminating case: 03:30 is past the boundary and belongs to the
      // 29th, but three hours of real time earlier is 23:30 on the 28th.
      const afterBoundary = new Date(2026, 2, 29, 3, 30);
      expect(shiftDate(afterBoundary, THREE_AM)).toBe('2026-03-29');
      expect(naiveMillisecondOffset(afterBoundary, THREE_AM)).toBe('2026-03-28');
    });

    it('handles the morning the clocks go back (25 October 2026, a 25-hour day)', () => {
      // 01:30 happens twice; both are before the boundary either way.
      expect(shiftDate(new Date(2026, 9, 25, 1, 30), THREE_AM)).toBe('2026-10-24');

      // The discriminating case: 02:30 is before the boundary and belongs to
      // the night of the 24th, but three hours of real time earlier is already
      // 00:30 on the 25th, because the hour before it was lived twice.
      const beforeBoundary = new Date(2026, 9, 25, 2, 30);
      expect(shiftDate(beforeBoundary, THREE_AM)).toBe('2026-10-24');
      expect(naiveMillisecondOffset(beforeBoundary, THREE_AM)).toBe('2026-10-25');
    });
  });
});

describe('isNightWindow', () => {
  it('is true only before the boundary', () => {
    expect(isNightWindow(new Date(2026, 6, 25, 0, 0), THREE_AM)).toBe(true);
    expect(isNightWindow(new Date(2026, 6, 25, 2, 59), THREE_AM)).toBe(true);
    expect(isNightWindow(new Date(2026, 6, 25, 3, 0), THREE_AM)).toBe(false);
    expect(isNightWindow(new Date(2026, 6, 24, 23, 59), THREE_AM)).toBe(false);
  });

  it('is never true when the boundary is midnight, so the feature reads as off', () => {
    for (let hour = 0; hour < 24; hour += 1) {
      expect(isNightWindow(new Date(2026, 6, 25, hour, 30), 0)).toBe(false);
    }
  });
});

describe('isDayBoundaryMinutes', () => {
  it('accepts every half hour from midnight to 6:00 am', () => {
    for (
      let minutes = DAY_BOUNDARY_MIN_MINUTES;
      minutes <= DAY_BOUNDARY_MAX_MINUTES;
      minutes += DAY_BOUNDARY_STEP_MINUTES
    ) {
      expect(isDayBoundaryMinutes(minutes)).toBe(true);
    }
  });

  it.each([-30, 390, 45, 180.5, Number.NaN, Number.POSITIVE_INFINITY, '180', null, undefined])(
    'rejects %s',
    (value) => {
      expect(isDayBoundaryMinutes(value)).toBe(false);
    },
  );
});

describe('formatDayBoundary', () => {
  it('names the off setting', () => {
    expect(formatDayBoundary(0)).toBe('Midnight');
  });

  it.each([
    [30, '12:30 am'],
    [150, '2:30 am'],
    [180, '3:00 am'],
    [360, '6:00 am'],
  ])('formats %i as %s', (minutes, expected) => {
    expect(formatDayBoundary(minutes)).toBe(expected);
  });
});
