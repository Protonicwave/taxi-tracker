import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/domain/transaction';
import { parseISODate, toISODate } from '@/lib/date';
import {
  BENCHMARK_WINDOW,
  binForAmount,
  computeCalendar,
  summariseDay,
  summariseMonth,
  summarisePaymentSplit,
  summariseYear,
} from './calendarSelection';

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

/** `count` consecutive dates starting at `start`, inclusive. */
function dateSequence(start: string, count: number): string[] {
  const dates: string[] = [];
  const cursor = parseISODate(start);
  for (let index = 0; index < count; index += 1) {
    dates.push(toISODate(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }
  return dates;
}

const TODAY = '2026-07-22'; // a Wednesday

describe('computeCalendar — day aggregation', () => {
  it('aggregates each worked day with its trips and category split', () => {
    const calendar = computeCalendar(
      [
        fare({ date: '2026-07-20', amount: 20, category: 'standard_fare' }),
        fare({ date: '2026-07-20', amount: 5, category: 'school_run' }),
        fare({ date: '2026-07-21', amount: 30 }),
      ],
      TODAY,
    );

    const monday = calendar.workedDays.get('2026-07-20');
    expect(monday).toMatchObject({
      total: 25,
      trips: 2,
      byCategory: { standard_fare: 20, school_run: 5 },
    });
    expect(calendar.workedDays.get('2026-07-21')).toMatchObject({ total: 30, trips: 1 });
    expect(calendar.workedDays.size).toBe(2);
  });

  it('drops legacy zero-amount day-off markers: the day is off, not worked', () => {
    const calendar = computeCalendar(
      [
        fare({ date: '2026-07-20', amount: 0 }), // legacy day-off marker
        fare({ date: '2026-07-21', amount: 0 }), // marker alongside a real fare
        fare({ date: '2026-07-21', amount: 10 }),
      ],
      TODAY,
    );

    expect(calendar.workedDays.has('2026-07-20')).toBe(false);
    expect(summariseDay(calendar, '2026-07-20').state).toBe('off');
    // The marker never counts as a trip and never enters the quartiles.
    expect(calendar.workedDays.get('2026-07-21')).toMatchObject({ total: 10, trips: 1 });
    expect(calendar.benchmarks.sampleSize).toBe(1);
  });

  it('drops negative-amount rows', () => {
    const calendar = computeCalendar([fare({ date: '2026-07-20', amount: -5 })], TODAY);
    expect(calendar.workedDays.size).toBe(0);
  });

  it('counts fare income only, excluding expenses, fuel and other income', () => {
    const calendar = computeCalendar(
      [
        fare({ date: '2026-07-20', amount: 20 }),
        fare({ date: '2026-07-20', amount: 99, type: 'expense', category: 'fuel' }),
        fare({ date: '2026-07-20', amount: 99, category: 'fuel' }),
      ],
      TODAY,
    );
    expect(calendar.workedDays.get('2026-07-20')).toMatchObject({ total: 20, trips: 1 });
  });

  it('drops fares dated after today entirely', () => {
    const calendar = computeCalendar(
      [fare({ date: '2026-07-20', amount: 10 }), fare({ date: '2026-08-01', amount: 99 })],
      TODAY,
    );
    expect(calendar.workedDays.has('2026-08-01')).toBe(false);
    expect(calendar.benchmarks.sampleSize).toBe(1);
    expect(calendar.bounds.earliestDay).toBe('2026-07-20');
    expect(summariseDay(calendar, '2026-08-01')).toMatchObject({ state: 'future', total: 0 });
  });

  it('sums in pennies without float drift', () => {
    const calendar = computeCalendar(
      faresOn([
        ['2026-07-20', 0.1],
        ['2026-07-20', 0.2],
      ]),
      TODAY,
    );
    expect(calendar.workedDays.get('2026-07-20')?.total).toBe(0.3);
  });

  it('orders a day’s fares oldest first, whatever the stream order', () => {
    const calendar = computeCalendar(
      [
        fare({ id: 'late', date: '2026-07-20', createdAt: new Date('2026-07-20T18:00:00') }),
        fare({ id: 'early', date: '2026-07-20', createdAt: new Date('2026-07-20T08:00:00') }),
        fare({ id: 'noon', date: '2026-07-20', createdAt: new Date('2026-07-20T12:00:00') }),
      ],
      TODAY,
    );
    expect(calendar.workedDays.get('2026-07-20')?.fares.map((entry) => entry.id)).toEqual([
      'early',
      'noon',
      'late',
    ]);
  });

  it('is pure: does not mutate its input and is deterministic', () => {
    const transactions = Object.freeze(
      faresOn([
        ['2026-07-21', 30],
        ['2026-07-20', 10],
      ]),
    );
    const first = computeCalendar(transactions, TODAY);
    const second = computeCalendar(transactions, TODAY);
    expect(first).toEqual(second);
    expect(transactions[0]?.date).toBe('2026-07-21');
  });
});

describe('benchmarks — personal quartiles over the last 90 worked days', () => {
  it('cuts at the nearest-rank quartiles of daily takings', () => {
    const calendar = computeCalendar(
      faresOn([
        ['2026-07-06', 10],
        ['2026-07-07', 20],
        ['2026-07-08', 30],
        ['2026-07-09', 40],
        ['2026-07-10', 50],
      ]),
      TODAY,
    );
    expect(calendar.benchmarks.sampleSize).toBe(5);
    expect(calendar.benchmarks.quartiles).toEqual({ p25: 20, median: 30, p75: 40, p90: 50 });
  });

  it('samples daily totals, not individual fares', () => {
    const calendar = computeCalendar(
      faresOn([
        ['2026-07-20', 10],
        ['2026-07-20', 15],
        ['2026-07-20', 25],
      ]),
      TODAY,
    );
    expect(calendar.benchmarks.sampleSize).toBe(1);
    expect(calendar.benchmarks.quartiles?.median).toBe(50);
  });

  it(`uses only the most recent ${String(BENCHMARK_WINDOW)} worked days`, () => {
    // Ten old outlier days, then ninety days at £10 … £99. The scale must
    // reflect only the ninety.
    const oldDays = dateSequence('2026-01-01', 10).map((date) => [date, 999] as const);
    const recentDays = dateSequence('2026-01-11', 90).map(
      (date, index) => [date, 10 + index] as const,
    );
    const calendar = computeCalendar(faresOn([...oldDays, ...recentDays]), TODAY);

    expect(calendar.benchmarks.sampleSize).toBe(90);
    expect(calendar.benchmarks.quartiles).toEqual({ p25: 32, median: 54, p75: 77, p90: 90 });
    // The outlier days still shade — in the top bin, without stretching the scale.
    expect(calendar.workedDays.get('2026-01-01')?.bin).toBe(5);
  });

  it('degrades gracefully with a single worked day: the scale collapses onto it', () => {
    const calendar = computeCalendar(faresOn([['2026-07-20', 50]]), TODAY);
    expect(calendar.benchmarks.sampleSize).toBe(1);
    expect(calendar.benchmarks.quartiles).toEqual({ p25: 50, median: 50, p75: 50, p90: 50 });
    // The day itself sits at "up to p90"; anything below reads quiet, above reads record.
    expect(binForAmount(calendar.benchmarks, 50)).toBe(4);
    expect(binForAmount(calendar.benchmarks, 49)).toBe(1);
    expect(binForAmount(calendar.benchmarks, 51)).toBe(5);
  });

  it('has no scale with no worked days: null quartiles, bin 3 as the neutral fallback', () => {
    const calendar = computeCalendar([fare({ date: '2026-07-20', amount: 0 })], TODAY);
    expect(calendar.benchmarks).toEqual({ sampleSize: 0, quartiles: null });
    expect(binForAmount(calendar.benchmarks, 123)).toBe(3);
  });
});

describe('binForAmount — boundary semantics', () => {
  // Quartiles £20 / £30 / £40 / £50 from the five-day sample above.
  const benchmarks = computeCalendar(
    faresOn([
      ['2026-07-06', 10],
      ['2026-07-07', 20],
      ['2026-07-08', 30],
      ['2026-07-09', 40],
      ['2026-07-10', 50],
    ]),
    TODAY,
  ).benchmarks;

  it('maps below p25 → 1, below median → 2, below p75 → 3, up to p90 → 4, above → 5', () => {
    expect(binForAmount(benchmarks, 19.99)).toBe(1);
    expect(binForAmount(benchmarks, 20)).toBe(2); // p25 itself is not "below p25"
    expect(binForAmount(benchmarks, 29.99)).toBe(2);
    expect(binForAmount(benchmarks, 30)).toBe(3); // the median itself
    expect(binForAmount(benchmarks, 39.99)).toBe(3);
    expect(binForAmount(benchmarks, 40)).toBe(4); // p75 itself
    expect(binForAmount(benchmarks, 50)).toBe(4); // p90 is inclusive: "up to p90"
    expect(binForAmount(benchmarks, 50.01)).toBe(5);
  });
});

describe('summariseMonth', () => {
  const calendar = computeCalendar(
    faresOn([
      ['2026-07-01', 10],
      ['2026-07-15', 20],
    ]),
    TODAY,
  );

  it('carries the header totals and one cell per day', () => {
    const month = summariseMonth(calendar, 2026, 7);
    expect(month).toMatchObject({
      year: 2026,
      month: 7,
      key: '2026-07',
      total: 30,
      daysWorked: 2,
      avgPerWorkedDay: 15,
    });
    expect(month.cells).toHaveLength(31);
    // July 2026 starts on a Wednesday: two blanks before day 1, Monday-first.
    expect(month.leadingBlanks).toBe(2);
  });

  it('gives every cell its state, bin and today flag', () => {
    const month = summariseMonth(calendar, 2026, 7);
    expect(month.cells[0]).toMatchObject({
      date: '2026-07-01',
      day: 1,
      state: 'worked',
      total: 10,
      isToday: false,
    });
    expect(month.cells[0]?.bin).not.toBeNull();
    // A past day with no fares is off; its bin is null.
    expect(month.cells[1]).toMatchObject({ state: 'off', bin: null, total: 0 });
    // Today: flagged, and off until a fare lands.
    expect(month.cells[21]).toMatchObject({ date: TODAY, state: 'off', isToday: true });
    // Every day after today is future.
    expect(month.cells.slice(22).every((cell) => cell.state === 'future')).toBe(true);
    expect(month.cells.filter((cell) => cell.isToday)).toHaveLength(1);
  });

  it('reads a month before the data as all days off', () => {
    const month = summariseMonth(calendar, 2025, 5);
    expect(month.total).toBe(0);
    expect(month.daysWorked).toBe(0);
    expect(month.avgPerWorkedDay).toBe(0);
    expect(month.cells.every((cell) => cell.state === 'off')).toBe(true);
  });

  it('reads a month after today as all future', () => {
    const month = summariseMonth(calendar, 2027, 1);
    expect(month.cells.every((cell) => cell.state === 'future')).toBe(true);
  });

  it('knows its calendar: leap February has 29 cells', () => {
    expect(summariseMonth(calendar, 2028, 2).cells).toHaveLength(29);
    expect(summariseMonth(calendar, 2026, 2).cells).toHaveLength(28);
  });
});

describe('summariseYear', () => {
  const calendar = computeCalendar(
    faresOn([
      ['2026-03-10', 100],
      ['2026-07-20', 40],
      ['2026-07-21', 20],
    ]),
    TODAY,
  );

  it('carries twelve months, January first, with the year totals', () => {
    const year = summariseYear(calendar, 2026);
    expect(year.months).toHaveLength(12);
    expect(year.months[0]?.month).toBe(1);
    expect(year.months[11]?.month).toBe(12);
    expect(year).toMatchObject({ year: 2026, total: 160, daysWorked: 3 });
    expect(year.avgPerWorkedDay).toBeCloseTo(160 / 3, 10);
    expect(year.months[2]?.total).toBe(100); // March
    expect(year.months[6]?.total).toBe(60); // July
    expect(year.months[0]?.total).toBe(0); // an empty month
  });

  it('flags only the months after today as future', () => {
    const year = summariseYear(calendar, 2026);
    expect(year.months.map((month) => month.isFuture)).toEqual([
      ...Array.from({ length: 7 }, () => false), // Jan … Jul
      ...Array.from({ length: 5 }, () => true), // Aug … Dec
    ]);
    // The today ring lives in July's mini cells too.
    expect(year.months[6]?.cells[21]?.isToday).toBe(true);
  });

  it('flags no months of a past year and all of a future year', () => {
    expect(summariseYear(calendar, 2025).months.every((month) => !month.isFuture)).toBe(true);
    expect(summariseYear(calendar, 2027).months.every((month) => month.isFuture)).toBe(true);
  });

  it('reads an empty year as zeros', () => {
    const year = summariseYear(calendar, 2024);
    expect(year).toMatchObject({ total: 0, daysWorked: 0, avgPerWorkedDay: 0 });
  });
});

describe('summariseDay', () => {
  const calendar = computeCalendar(
    [
      fare({ date: '2026-07-20', amount: 20, category: 'standard_fare' }),
      fare({ date: '2026-07-20', amount: 5, category: 'school_run' }),
      fare({ date: TODAY, amount: 12 }),
    ],
    TODAY,
  );

  it('carries the headline, split and fares for a worked day', () => {
    const day = summariseDay(calendar, '2026-07-20');
    expect(day).toMatchObject({
      state: 'worked',
      isToday: false,
      total: 25,
      trips: 2,
      byCategory: { standard_fare: 20, school_run: 5 },
    });
    expect(day.fares).toHaveLength(2);
  });

  it('flags today', () => {
    expect(summariseDay(calendar, TODAY)).toMatchObject({
      state: 'worked',
      isToday: true,
      total: 12,
    });
  });

  it('reads a day off as zeros with no fares', () => {
    expect(summariseDay(calendar, '2026-07-19')).toEqual({
      date: '2026-07-19',
      state: 'off',
      isToday: false,
      total: 0,
      trips: 0,
      byCategory: { standard_fare: 0, school_run: 0 },
      fares: [],
    });
  });

  it('reads a date after today as future', () => {
    expect(summariseDay(calendar, '2026-07-23').state).toBe('future');
  });
});

describe('payment method aggregation', () => {
  it('splits a day’s takings into cash, card and none, summing to its total', () => {
    const calendar = computeCalendar(
      [
        fare({ date: '2026-07-20', amount: 30, paymentMethod: 'cash' }),
        fare({ date: '2026-07-20', amount: 10, paymentMethod: 'card' }),
        fare({ date: '2026-07-20', amount: 5 }), // legacy: no method, never guessed
      ],
      TODAY,
    );

    const day = calendar.workedDays.get('2026-07-20');
    expect(day?.byMethod).toEqual({ cash: 30, card: 10, none: 5 });
    expect((day?.byMethod.cash ?? 0) + (day?.byMethod.card ?? 0) + (day?.byMethod.none ?? 0)).toBe(
      day?.total,
    );
  });

  it('sums each bucket in pennies without float drift', () => {
    const calendar = computeCalendar(
      [
        fare({ date: '2026-07-20', amount: 0.1, paymentMethod: 'cash' }),
        fare({ date: '2026-07-20', amount: 0.2, paymentMethod: 'cash' }),
      ],
      TODAY,
    );
    expect(calendar.workedDays.get('2026-07-20')?.byMethod.cash).toBe(0.3);
  });

  it('derives the boundary as the earliest fare carrying a method', () => {
    const calendar = computeCalendar(
      [
        fare({ date: '2026-07-05', amount: 10 }), // older, but no method
        fare({ date: '2026-07-20', amount: 10, paymentMethod: 'card' }),
        fare({ date: '2026-07-12', amount: 10, paymentMethod: 'cash' }), // earliest tagged
        fare({ date: '2026-07-21', amount: 10, paymentMethod: 'cash' }),
      ],
      TODAY,
    );
    expect(calendar.methodFrom).toBe('2026-07-12');
  });

  it('has no boundary when no fare carries a method', () => {
    const calendar = computeCalendar(faresOn([['2026-07-20', 10]]), TODAY);
    expect(calendar.methodFrom).toBeNull();
  });

  it('never lets a dropped row set the boundary', () => {
    const calendar = computeCalendar(
      [
        fare({ date: '2026-01-01', amount: 0, paymentMethod: 'cash' }), // day-off marker
        fare({ date: '2026-02-01', amount: 50, category: 'fuel', paymentMethod: 'cash' }),
        fare({ date: '2026-03-01', amount: 50, type: 'expense', paymentMethod: 'cash' }),
        fare({ date: '2026-08-01', amount: 50, paymentMethod: 'cash' }), // after today
        fare({ date: '2026-07-20', amount: 10, paymentMethod: 'cash' }),
      ],
      TODAY,
    );
    expect(calendar.methodFrom).toBe('2026-07-20');
  });
});

describe('summarisePaymentSplit', () => {
  const PAY_TODAY = '2026-08-31';

  // June and 10 July predate recording; the boundary lands on 24 July.
  const calendar = computeCalendar(
    [
      fare({ date: '2026-06-10', amount: 40 }),
      fare({ date: '2026-07-10', amount: 20 }),
      fare({ date: '2026-07-24', amount: 30, paymentMethod: 'cash' }),
      fare({ date: '2026-07-24', amount: 10, paymentMethod: 'card' }),
      fare({ date: '2026-07-28', amount: 15, paymentMethod: 'cash' }),
      fare({ date: '2026-07-28', amount: 5, paymentMethod: 'card' }),
      fare({ date: '2026-08-03', amount: 6, paymentMethod: 'cash' }),
      fare({ date: '2026-08-03', amount: 4, paymentMethod: 'card' }),
      fare({ date: '2026-08-05', amount: 2, paymentMethod: 'cash' }),
      fare({ date: '2026-08-05', amount: 8, paymentMethod: 'card' }),
    ],
    PAY_TODAY,
  );

  it('reads a range wholly after the boundary as covered', () => {
    expect(summarisePaymentSplit(calendar, '2026-08-01', '2026-08-31')).toEqual({
      state: 'covered',
      from: '2026-08-03',
      to: '2026-08-05',
      days: 2,
      cash: 8,
      card: 12,
      recordedTotal: 20,
      cashPercent: 40,
      cardPercent: 60,
    });
  });

  it('narrows a range that straddles the boundary to its covered part', () => {
    expect(summarisePaymentSplit(calendar, '2026-07-01', '2026-07-31')).toEqual({
      state: 'narrowed',
      from: '2026-07-24',
      to: '2026-07-28',
      days: 2,
      cash: 45,
      card: 15,
      recordedTotal: 60,
      cashPercent: 75,
      cardPercent: 25,
    });
  });

  it('locks a range wholly before the boundary, naming the boundary', () => {
    expect(summarisePaymentSplit(calendar, '2026-06-01', '2026-06-30')).toEqual({
      state: 'locked',
      methodFrom: '2026-07-24',
    });
  });

  it('reads a range with no worked days as absent', () => {
    expect(summarisePaymentSplit(calendar, '2026-05-01', '2026-05-31')).toEqual({
      state: 'absent',
    });
  });

  it('works at any zoom: a whole year and a single day are just ranges', () => {
    expect(summarisePaymentSplit(calendar, '2026-01-01', '2026-12-31')).toMatchObject({
      state: 'narrowed',
      from: '2026-07-24',
      to: '2026-08-05',
      days: 4,
      recordedTotal: 80,
      cashPercent: 66, // 53 / 80 = 66.25%
      cardPercent: 34,
    });
    expect(summarisePaymentSplit(calendar, '2026-08-03', '2026-08-03')).toMatchObject({
      state: 'covered',
      days: 1,
      cash: 6,
      card: 4,
      cashPercent: 60,
    });
    expect(summarisePaymentSplit(calendar, '2026-07-10', '2026-07-10')).toEqual({
      state: 'locked',
      methodFrom: '2026-07-24',
    });
  });

  it('locks every range when no fare carries a method at all', () => {
    const untagged = computeCalendar(
      faresOn([
        ['2026-07-10', 20],
        ['2026-08-03', 30],
      ]),
      PAY_TODAY,
    );
    expect(summarisePaymentSplit(untagged, '2026-08-01', '2026-08-31')).toEqual({
      state: 'locked',
      methodFrom: null,
    });
    // Still absent where nothing was worked: the boundary does not change that.
    expect(summarisePaymentSplit(untagged, '2026-05-01', '2026-05-31')).toEqual({
      state: 'absent',
    });
  });

  it('reports zero rather than dividing when the covered range records nothing', () => {
    // A day after the boundary whose fares happen to carry no method: covered,
    // but nothing is in the recorded total and none of it becomes a guessed cash.
    const sparse = computeCalendar(
      [
        fare({ date: '2026-07-24', amount: 10, paymentMethod: 'cash' }),
        fare({ date: '2026-08-03', amount: 25 }),
      ],
      PAY_TODAY,
    );
    expect(summarisePaymentSplit(sparse, '2026-08-01', '2026-08-31')).toEqual({
      state: 'covered',
      from: '2026-08-03',
      to: '2026-08-03',
      days: 1,
      cash: 0,
      card: 0,
      recordedTotal: 0,
      cashPercent: 0,
      cardPercent: 0,
    });
  });

  it('keeps the percentages summing to 100 where rounding both would give 101', () => {
    const halves = computeCalendar(
      [
        fare({ date: '2026-08-03', amount: 5.05, paymentMethod: 'cash' }),
        fare({ date: '2026-08-03', amount: 4.95, paymentMethod: 'card' }),
      ],
      PAY_TODAY,
    );
    // 50.5% and 49.5%: rounded independently these read 51 and 50.
    expect(Math.round(50.5) + Math.round(49.5)).toBe(101);
    const split = summarisePaymentSplit(halves, '2026-08-01', '2026-08-31');
    expect(split).toMatchObject({ state: 'covered', cashPercent: 51, cardPercent: 49 });
  });

  it('ignores legacy zero-amount rows entirely, whatever method they carry', () => {
    const markers = computeCalendar(
      [
        fare({ date: '2026-07-01', amount: 0, paymentMethod: 'cash' }),
        fare({ date: '2026-07-02', amount: 0 }),
        fare({ date: '2026-08-03', amount: 10, paymentMethod: 'card' }),
      ],
      PAY_TODAY,
    );
    // The marker neither creates a worked day nor drags the boundary back to July.
    expect(markers.methodFrom).toBe('2026-08-03');
    expect(summarisePaymentSplit(markers, '2026-07-01', '2026-07-31')).toEqual({
      state: 'absent',
    });
    expect(summarisePaymentSplit(markers, '2026-08-01', '2026-08-31')).toMatchObject({
      state: 'covered',
      days: 1,
      cardPercent: 100,
    });
  });

  it('is pure: repeated calls agree and nothing is mutated', () => {
    const first = summarisePaymentSplit(calendar, '2026-07-01', '2026-07-31');
    const second = summarisePaymentSplit(calendar, '2026-07-01', '2026-07-31');
    expect(first).toEqual(second);
  });
});

describe('navigation bounds', () => {
  it('clamps to the first fare and today, at every grain', () => {
    const calendar = computeCalendar(
      faresOn([
        ['2025-11-03', 10],
        ['2026-07-20', 20],
      ]),
      TODAY,
    );
    expect(calendar.bounds).toEqual({
      hasData: true,
      earliestDay: '2025-11-03',
      earliestMonth: '2025-11',
      earliestYear: 2025,
      today: TODAY,
      currentMonth: '2026-07',
      currentYear: 2026,
    });
  });

  it('collapses every bound onto today with no data', () => {
    expect(computeCalendar([], TODAY).bounds).toEqual({
      hasData: false,
      earliestDay: TODAY,
      earliestMonth: '2026-07',
      earliestYear: 2026,
      today: TODAY,
      currentMonth: '2026-07',
      currentYear: 2026,
    });
  });
});
