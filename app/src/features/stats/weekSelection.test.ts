import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/domain/transaction';
import { computeCalendar } from './calendarSelection';
import {
  EARLIER_WEEKS,
  USUAL_WEEK_MINIMUM,
  USUAL_WEEK_WINDOW,
  computeWeekBounds,
  computeWeekIndex,
  formatWeekRange,
  listEarlierWeeks,
  summariseMonthWeeks,
  summariseUsualWeek,
  summariseWeek,
  weekStartOf,
} from './weekSelection';

let counter = 0;

/** Build a fare transaction; sensible defaults, overridable per field. */
function fare(overrides: Partial<Transaction>): Transaction {
  counter += 1;
  return {
    id: `t${String(counter)}`,
    date: '2026-07-01',
    amount: 10,
    type: 'income',
    category: 'standard_fare',
    createdAt: new Date('2026-07-01T09:00:00'),
    note: '',
    ...overrides,
  };
}

/** One standard fare per date, with the given amount. */
function faresOn(days: ReadonlyArray<readonly [string, number]>): Transaction[] {
  return days.map(([date, amount]) => fare({ date, amount }));
}

/** The calendar for a set of dated fares, at the given working day. */
function calendarFor(days: ReadonlyArray<readonly [string, number]>, today: string) {
  return computeCalendar(faresOn(days), today);
}

const TODAY = '2026-07-22'; // a Wednesday, in the week of Monday 20 July

describe('weekStartOf', () => {
  it('answers the Monday of the week owning a date', () => {
    expect(weekStartOf('2026-07-20')).toBe('2026-07-20'); // a Monday
    expect(weekStartOf('2026-07-22')).toBe('2026-07-20'); // midweek
    expect(weekStartOf('2026-07-26')).toBe('2026-07-20'); // the Sunday
  });

  it('steps back across a month and a year boundary', () => {
    expect(weekStartOf('2026-07-01')).toBe('2026-06-29');
    expect(weekStartOf('2026-01-01')).toBe('2025-12-29');
  });

  it('is not fooled by either British Summer Time changeover', () => {
    // Clocks go forward on Sunday 29 March 2026 and back on Sunday 25 October.
    expect(weekStartOf('2026-03-29')).toBe('2026-03-23');
    expect(weekStartOf('2026-10-25')).toBe('2026-10-19');
  });
});

describe('computeWeekIndex', () => {
  it('buckets worked days into their weeks, in ascending Monday order', () => {
    const index = computeWeekIndex(
      calendarFor(
        [
          ['2026-07-20', 100],
          ['2026-07-22', 50],
          ['2026-07-13', 40],
        ],
        TODAY,
      ),
    );

    expect([...index.keys()]).toEqual(['2026-07-13', '2026-07-20']);
    expect(index.get('2026-07-20')).toEqual({
      weekStart: '2026-07-20',
      total: 150,
      daysWorked: 2,
    });
  });

  it('keeps a straddling week whole: the total spans both months', () => {
    // Monday 29 June to Sunday 5 July, either side of the month boundary.
    const index = computeWeekIndex(
      calendarFor(
        [
          ['2026-06-29', 30],
          ['2026-07-02', 70],
        ],
        TODAY,
      ),
    );
    expect(index.get('2026-06-29')).toMatchObject({ total: 100, daysWorked: 2 });
  });

  it('keeps a week whole across the year boundary', () => {
    // Monday 29 December 2025 to Sunday 4 January 2026.
    const index = computeWeekIndex(
      calendarFor(
        [
          ['2025-12-31', 20],
          ['2026-01-02', 25],
        ],
        TODAY,
      ),
    );
    expect([...index.keys()]).toEqual(['2025-12-29']);
    expect(index.get('2025-12-29')).toMatchObject({ total: 45, daysWorked: 2 });
  });

  it('keeps a week whole across both British Summer Time changeovers', () => {
    const index = computeWeekIndex(
      calendarFor(
        [
          ['2026-03-23', 10], // the Monday before the clocks go forward
          ['2026-03-29', 20], // the Sunday they do
          ['2026-10-19', 30], // the Monday before they go back
          ['2026-10-25', 40], // the Sunday they do
        ],
        '2026-12-31',
      ),
    );
    expect(index.get('2026-03-23')).toMatchObject({ total: 30, daysWorked: 2 });
    expect(index.get('2026-10-19')).toMatchObject({ total: 70, daysWorked: 2 });
  });

  it('never counts a legacy zero-amount day-off marker as a worked day', () => {
    const index = computeWeekIndex(
      calendarFor(
        [
          ['2026-07-20', 0],
          ['2026-07-21', 0],
          ['2026-07-22', 60],
        ],
        TODAY,
      ),
    );
    expect(index.get('2026-07-20')).toMatchObject({ total: 60, daysWorked: 1 });
  });

  it('omits weeks with no worked days entirely rather than holding a zero', () => {
    const index = computeWeekIndex(
      calendarFor(
        [
          ['2026-07-06', 10],
          ['2026-07-20', 10],
        ],
        TODAY,
      ),
    );
    expect(index.has('2026-07-13')).toBe(false);
    expect(index.size).toBe(2);
  });

  it('sums in pennies without float drift', () => {
    const index = computeWeekIndex(
      calendarFor(
        [
          ['2026-07-20', 0.1],
          ['2026-07-21', 0.2],
        ],
        TODAY,
      ),
    );
    expect(index.get('2026-07-20')?.total).toBe(0.3);
  });

  it('is empty but valid with no transactions at all', () => {
    expect(computeWeekIndex(computeCalendar([], TODAY)).size).toBe(0);
  });
});

describe('summariseWeek', () => {
  const calendar = calendarFor(
    [
      ['2026-07-20', 100],
      ['2026-07-22', 50],
    ],
    TODAY,
  );

  it('carries seven days Monday first, with the header totals', () => {
    const week = summariseWeek(calendar, '2026-07-20');
    expect(week).toMatchObject({
      weekStart: '2026-07-20',
      weekEnd: '2026-07-26',
      total: 150,
      daysWorked: 2,
      avgPerWorkedDay: 75,
    });
    expect(week.days.map((day) => day.date)).toEqual([
      '2026-07-20',
      '2026-07-21',
      '2026-07-22',
      '2026-07-23',
      '2026-07-24',
      '2026-07-25',
      '2026-07-26',
    ]);
    expect(week.days.map((day) => day.weekday)).toEqual([0, 1, 2, 3, 4, 5, 6]);
  });

  it('gives every day its state, bin, trips and today flag', () => {
    const week = summariseWeek(calendar, '2026-07-20');
    expect(week.days[0]).toMatchObject({
      date: '2026-07-20',
      day: 20,
      state: 'worked',
      total: 100,
      trips: 1,
      isToday: false,
      inMonth: true,
    });
    expect(week.days[0]?.bin).not.toBeNull();
    // A past day with no fares is off, with no bin.
    expect(week.days[1]).toMatchObject({ state: 'off', bin: null, total: 0, trips: 0 });
    // Today: flagged, and worked here.
    expect(week.days[2]).toMatchObject({ date: TODAY, state: 'worked', isToday: true });
    expect(week.days.filter((day) => day.isToday)).toHaveLength(1);
  });

  it('shows only the days that have happened in the current week', () => {
    const week = summariseWeek(calendar, '2026-07-20');
    expect(week.days.slice(3).every((day) => day.state === 'future')).toBe(true);
    // Future days contribute nothing to the week's figures.
    expect(week.days.slice(3).every((day) => day.total === 0 && day.trips === 0)).toBe(true);
    expect(week.total).toBe(150);
  });

  it('carries the right seven days across a month, a year and both clock changes', () => {
    const wide = calendarFor([['2026-01-02', 10]], '2026-12-31');
    expect(summariseWeek(wide, '2025-12-29').days.map((day) => day.date)).toEqual([
      '2025-12-29',
      '2025-12-30',
      '2025-12-31',
      '2026-01-01',
      '2026-01-02',
      '2026-01-03',
      '2026-01-04',
    ]);
    expect(summariseWeek(wide, '2026-03-23').days.at(-1)?.date).toBe('2026-03-29');
    expect(summariseWeek(wide, '2026-10-19').days.at(-1)?.date).toBe('2026-10-25');
  });

  it('reads a week before the data as seven days off, and one ahead as all future', () => {
    const past = summariseWeek(calendar, '2025-05-05');
    expect(past).toMatchObject({ total: 0, daysWorked: 0, avgPerWorkedDay: 0 });
    expect(past.days.every((day) => day.state === 'off' && day.bin === null)).toBe(true);
    expect(summariseWeek(calendar, '2026-08-03').days.every((day) => day.state === 'future')).toBe(
      true,
    );
  });

  it('reads calmly with no transactions at all', () => {
    const empty = summariseWeek(computeCalendar([], TODAY), '2026-07-20');
    expect(empty).toMatchObject({ total: 0, daysWorked: 0, avgPerWorkedDay: 0 });
    expect(empty.days).toHaveLength(7);
  });
});

describe('summariseMonthWeeks', () => {
  const calendar = calendarFor(
    [
      ['2026-06-29', 30], // the spill Monday of July's first row
      ['2026-07-02', 70],
      ['2026-07-20', 100],
    ],
    TODAY,
  );
  const index = computeWeekIndex(calendar);

  it('covers every week touching the month, Monday first', () => {
    const rows = summariseMonthWeeks(calendar, index, 2026, 7);
    expect(rows.map((row) => row.weekStart)).toEqual([
      '2026-06-29',
      '2026-07-06',
      '2026-07-13',
      '2026-07-20',
      '2026-07-27',
    ]);
    expect(rows.every((row) => row.days.length === 7)).toBe(true);
  });

  it('flags the spill days of the neighbouring months', () => {
    const rows = summariseMonthWeeks(calendar, index, 2026, 7);
    const first = rows[0];
    expect(first?.days.map((day) => day.inMonth)).toEqual([
      false, // 29 June
      false, // 30 June
      true, // 1 July
      true,
      true,
      true,
      true,
    ]);
    // A spill day still carries its own state and shade.
    expect(first?.days[0]).toMatchObject({ date: '2026-06-29', state: 'worked', total: 30 });
    expect(first?.days[0]?.bin).not.toBeNull();
    // The trailing row spills into August.
    expect(rows.at(-1)?.days.map((day) => day.inMonth)).toEqual([
      true,
      true,
      true,
      true,
      true,
      false, // 1 August
      false, // 2 August
    ]);
  });

  it('gives the rail each week’s true total, not the part inside the month', () => {
    const rows = summariseMonthWeeks(calendar, index, 2026, 7);
    // 29 June (£30) plus 2 July (£70): the row reads £100, though July's own
    // total for those days is £70. Weeks deliberately do not sum to the month.
    expect(rows[0]).toMatchObject({ total: 100, daysWorked: 2 });
    expect(rows[3]).toMatchObject({ weekStart: '2026-07-20', total: 100, daysWorked: 1 });
  });

  it('reads a week with no worked days as zero, and a wholly future week as future', () => {
    const rows = summariseMonthWeeks(calendar, index, 2026, 7);
    expect(rows[2]).toMatchObject({ weekStart: '2026-07-13', total: 0, daysWorked: 0 });
    expect(rows.map((row) => row.isFuture)).toEqual([false, false, false, false, true]);
  });

  it('handles a month starting on a Monday, one starting on a Sunday, and a leap February', () => {
    // June 2026 starts on a Monday: no leading spill at all.
    const june = summariseMonthWeeks(calendar, index, 2026, 6);
    expect(june[0]?.weekStart).toBe('2026-06-01');
    expect(june[0]?.days.every((day) => day.inMonth)).toBe(true);
    expect(june).toHaveLength(5);

    // March 2026 starts on a Sunday: six rows, the first all but one spill.
    const march = summariseMonthWeeks(calendar, index, 2026, 3);
    expect(march).toHaveLength(6);
    expect(march[0]?.weekStart).toBe('2026-02-23');
    expect(march[0]?.days.filter((day) => day.inMonth)).toHaveLength(1);

    // February 2028 is a leap February; 29 February must be inside it.
    const february = summariseMonthWeeks(calendar, index, 2028, 2);
    const inMonth = february.flatMap((row) => row.days).filter((day) => day.inMonth);
    expect(inMonth).toHaveLength(29);
    expect(inMonth.at(-1)?.date).toBe('2028-02-29');
  });

  it('reads a month before any data as zero rows of days off', () => {
    const rows = summariseMonthWeeks(calendar, index, 2025, 5);
    expect(rows.every((row) => row.total === 0 && row.daysWorked === 0)).toBe(true);
    expect(rows.flatMap((row) => row.days).every((day) => day.state === 'off')).toBe(true);
  });

  it('is valid with no transactions at all', () => {
    const empty = computeCalendar([], TODAY);
    const rows = summariseMonthWeeks(empty, computeWeekIndex(empty), 2026, 7);
    expect(rows).toHaveLength(5);
    expect(rows.every((row) => row.total === 0)).toBe(true);
  });
});

describe('summariseUsualWeek', () => {
  /** One £`amount` fare on the Monday of each given week. */
  function weeksOf(mondays: ReadonlyArray<readonly [string, number]>, today: string) {
    return computeWeekIndex(calendarFor(mondays, today));
  }

  // Eight consecutive worked weeks, £100 … £800, then the week on screen.
  const RUN = [
    ['2026-05-04', 100],
    ['2026-05-11', 200],
    ['2026-05-18', 300],
    ['2026-05-25', 400],
    ['2026-06-01', 500],
    ['2026-06-08', 600],
    ['2026-06-15', 700],
    ['2026-06-22', 800],
    ['2026-06-29', 50],
  ] as const;

  it('is the median of the last eight worked weeks before the one on screen', () => {
    const index = weeksOf(RUN, TODAY);
    // £100 … £800, nearest-rank median: the fourth smallest, £400.
    expect(summariseUsualWeek(index, '2026-06-29')).toEqual({
      usual: 400,
      sampleSize: 8,
      difference: -350,
    });
  });

  it('excludes the week on screen and everything after it', () => {
    // Dropping the two oldest weeks leaves six behind 29 June: £300 … £800.
    const index = weeksOf(RUN.slice(2), TODAY);
    expect(summariseUsualWeek(index, '2026-06-29')).toMatchObject({
      usual: 500, // the third of six, nearest-rank
      sampleSize: 6,
    });
    // Judged from an earlier week, only the weeks before that one count.
    expect(summariseUsualWeek(index, '2026-06-15')).toMatchObject({ sampleSize: 4, usual: 400 });
  });

  it(`looks back over at most ${String(USUAL_WEEK_WINDOW)} weeks`, () => {
    // A tenth-of-the-usual run of early weeks must not drag the median down.
    const index = weeksOf(
      [['2026-03-02', 1], ['2026-03-09', 2], ['2026-03-16', 3], ['2026-03-23', 4], ...RUN],
      TODAY,
    );
    expect(summariseUsualWeek(index, '2026-06-29')).toMatchObject({ usual: 400, sampleSize: 8 });
  });

  it('ignores weeks with no worked days when counting back to eight', () => {
    // Four worked weeks, each a fortnight apart: the idle weeks between them
    // neither fill the window nor enter the median.
    const index = weeksOf(
      [
        ['2026-05-04', 100],
        ['2026-05-18', 200],
        ['2026-06-01', 300],
        ['2026-06-15', 400],
      ],
      TODAY,
    );
    expect(summariseUsualWeek(index, '2026-06-29')).toMatchObject({ usual: 200, sampleSize: 4 });
  });

  it(`withholds itself below ${String(USUAL_WEEK_MINIMUM)} worked weeks`, () => {
    const index = weeksOf(RUN.slice(5), TODAY); // three weeks before 29 June
    expect(summariseUsualWeek(index, '2026-06-29')).toBeNull();
    expect(summariseUsualWeek(weeksOf([], TODAY), '2026-06-29')).toBeNull();
  });

  it('answers for a week the driver did not work: the whole week is below usual', () => {
    const index = weeksOf(RUN.slice(0, 8), TODAY); // nothing in the week of 29 June
    expect(summariseUsualWeek(index, '2026-06-29')).toMatchObject({
      usual: 400,
      difference: -400,
    });
  });

  it('keeps the difference in pennies, without float drift', () => {
    const index = weeksOf(
      [
        ['2026-05-04', 0.1],
        ['2026-05-11', 0.1],
        ['2026-05-18', 0.1],
        ['2026-05-25', 0.1],
        ['2026-06-29', 0.4],
      ],
      TODAY,
    );
    expect(summariseUsualWeek(index, '2026-06-29')).toMatchObject({ difference: 0.3 });
  });
});

describe('computeWeekBounds', () => {
  it('clamps to the week of the first fare and the week containing today', () => {
    expect(
      computeWeekBounds(
        calendarFor(
          [
            ['2025-11-05', 10],
            ['2026-07-20', 20],
          ],
          TODAY,
        ),
      ),
    ).toEqual({
      hasData: true,
      earliestWeek: '2025-11-03',
      currentWeek: '2026-07-20',
    });
  });

  it('collapses both bounds onto this week with no data', () => {
    expect(computeWeekBounds(computeCalendar([], TODAY))).toEqual({
      hasData: false,
      earliestWeek: '2026-07-20',
      currentWeek: '2026-07-20',
    });
  });
});

describe('listEarlierWeeks', () => {
  const index = computeWeekIndex(
    calendarFor(
      [
        ['2026-07-08', 40],
        ['2026-07-22', 50],
      ],
      '2026-07-22',
    ),
  );

  it('lists newest first, zero weeks included, and stops at the earliest week', () => {
    expect(listEarlierWeeks(index, '2026-07-20', '2026-07-06')).toEqual([
      { weekStart: '2026-07-13', total: 0 },
      { weekStart: '2026-07-06', total: 40 },
    ]);
    expect(listEarlierWeeks(index, '2026-07-06', '2026-07-06')).toEqual([]);
  });

  it('stops after its limit when the record runs further back', () => {
    expect(listEarlierWeeks(index, '2026-07-20', '2025-01-06')).toHaveLength(EARLIER_WEEKS);
  });
});

describe('formatWeekRange', () => {
  it('names the month once, or both when the week straddles two', () => {
    expect(formatWeekRange('2026-07-20')).toBe('20 to 26 Jul');
    expect(formatWeekRange('2026-06-29')).toBe('29 Jun to 5 Jul');
  });
});
