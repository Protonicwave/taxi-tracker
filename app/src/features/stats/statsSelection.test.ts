import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/domain/transaction';
import { computeBounds, computeStats, offsetOfKey, periodKeyAt } from './statsSelection';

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

/** One £10 standard fare on each given date. */
function faresOn(dates: readonly string[], amounts: Record<string, number> = {}): Transaction[] {
  return dates.map((date) => fare({ date, amount: amounts[date] ?? 10 }));
}

describe('computeStats — week (Monday to Sunday)', () => {
  // Wednesday. The calendar week is Mon 13 Jul … Sun 19 Jul.
  const today = '2026-07-15';

  it('covers the whole calendar week with rest days shown as zero', () => {
    const stats = computeStats(
      [
        fare({ date: '2026-07-13', amount: 10 }), // Mon, in week
        fare({ date: '2026-07-15', amount: 20 }), // Wed, in week
        fare({ date: '2026-07-19', amount: 30 }), // Sun, in week
        fare({ date: '2026-07-12', amount: 99 }), // Sun of the previous week — excluded
        fare({ date: '2026-07-20', amount: 99 }), // Mon of the next week — excluded
      ],
      'week',
      { today },
    );

    expect(stats.rows).toHaveLength(7);
    expect(stats.rows[0]?.label).toMatch(/^Mon/);
    expect(stats.rows[0]?.label).toContain('13');
    expect(stats.rows[6]?.label).toMatch(/^Sun/);
    expect(stats.rows[6]?.label).toContain('19');
    // Tuesday is a rest day: present, but zero.
    expect(stats.rows[1]?.label).toMatch(/^Tue/);
    expect(stats.rows[1]).toMatchObject({ trips: 0, amount: 0 });

    expect(stats.key).toBe('2026-07-13');
    expect(stats.total).toBe(60);
    expect(stats.trips).toBe(3);
    expect(stats.avgPerDay).toBe(20); // £60 over 3 working days
    expect(stats.bestDay).toEqual({ date: '2026-07-19', amount: 30 });
    expect(stats.ledgerTitle).toBe('13–19 Jul');
    expect(stats.ledgerSubtitle).toBe('Daily takings');
  });

  it('labels a week that spans two months across the boundary', () => {
    // Wed 1 Jul → week is Mon 29 Jun … Sun 5 Jul.
    const stats = computeStats([], 'week', { today: '2026-07-01' });
    expect(stats.ledgerTitle).toBe('29 Jun – 5 Jul');
    expect(stats.rows[0]?.label).toMatch(/^Mon/);
    expect(stats.rows[6]?.label).toMatch(/^Sun/);
  });

  it('splits each row by fare category', () => {
    const stats = computeStats(
      [
        fare({ date: '2026-07-15', amount: 20, category: 'standard_fare' }),
        fare({ date: '2026-07-15', amount: 5, category: 'school_run' }),
      ],
      'week',
      { today },
    );
    const wednesday = stats.rows[2];
    expect(wednesday?.label).toMatch(/^Wed/);
    expect(wednesday?.amount).toBe(25);
    expect(wednesday?.byCategory).toEqual({ standard_fare: 20, school_run: 5 });
    // Per-row splits sum to the period's category totals.
    expect(stats.categories).toEqual([
      { category: 'standard_fare', amount: 20, percent: 80 },
      { category: 'school_run', amount: 5, percent: 20 },
    ]);
  });

  it('compares the current week to the same weekday span last week (to date)', () => {
    const stats = computeStats(
      [
        fare({ date: '2026-07-13', amount: 40 }), // this week, Mon
        fare({ date: '2026-07-06', amount: 20 }), // last week Mon — within Mon…Wed span
        fare({ date: '2026-07-07', amount: 5 }), //  last week Tue — within span
        fare({ date: '2026-07-08', amount: 5 }), //  last week Wed — within span
        fare({ date: '2026-07-09', amount: 100 }), // last week Thu — AFTER today's weekday, excluded
      ],
      'week',
      { today },
    );
    // This week £40 vs last week to Wed £30 → +33%. Thursday's £100 is not counted.
    expect(stats.comparison).toBeCloseTo(100 / 3, 5);
    expect(stats.comparisonLabel).toBe('last week');
  });

  it('compares a past week full-to-full (no to-date truncation)', () => {
    // Offset 1 from Wed 15 Jul → the week Mon 6 … Sun 12 Jul; its previous is Mon 29 Jun … Sun 5 Jul.
    const stats = computeStats(
      [
        fare({ date: '2026-07-06', amount: 30 }), // offset-1 week, Mon
        fare({ date: '2026-07-12', amount: 20 }), // offset-1 week, Sun
        fare({ date: '2026-07-03', amount: 40 }), // previous week, Fri — a late day
        fare({ date: '2026-07-05', amount: 10 }), // previous week, Sun — a late day
      ],
      'week',
      { today, offset: 1 },
    );
    expect(stats.key).toBe('2026-07-06');
    expect(stats.total).toBe(50);
    // Previous week counted in full (£50) despite being all late-week days → 0% change, not null.
    expect(stats.comparison).toBe(0);
  });

  it('returns no prior data when the previous span is empty', () => {
    const stats = computeStats(faresOn(['2026-07-13', '2026-07-15']), 'week', { today });
    expect(stats.comparison).toBeNull();
  });
});

describe('computeStats — month (calendar month)', () => {
  it('splits a calendar month into weekly buckets', () => {
    // End of month so every bucket is in the past.
    const stats = computeStats(
      faresOn([
        '2026-07-03', // 1–7
        '2026-07-10', // 8–14
        '2026-07-20', // 15–21
        '2026-07-25', // 22–28
        '2026-07-31', // 29–31
        '2026-06-15', // previous month — excluded
      ]),
      'month',
      { today: '2026-07-31' },
    );

    expect(stats.key).toBe('2026-07');
    expect(stats.ledgerTitle).toBe('July 2026');
    expect(stats.ledgerSubtitle).toBe('Weekly takings');
    expect(stats.rows.map((row) => row.label)).toEqual([
      '1–7 Jul',
      '8–14 Jul',
      '15–21 Jul',
      '22–28 Jul',
      '29–31 Jul',
    ]);
    expect(stats.total).toBe(50);
    expect(stats.trips).toBe(5);
    expect(stats.rows.reduce((sum, row) => sum + row.trips, 0)).toBe(5);
  });

  it('compares the current month to the same day span last month (to date)', () => {
    const stats = computeStats(
      [
        fare({ date: '2026-07-05', amount: 30 }), // this month, day 5
        fare({ date: '2026-06-05', amount: 10 }), // last month, day 5 — within span
        fare({ date: '2026-06-20', amount: 100 }), // last month, day 20 — after today's day 15, excluded
      ],
      'month',
      { today: '2026-07-15' },
    );
    // £30 vs £10 (June to the 15th) → +200%.
    expect(stats.comparison).toBe(200);
    expect(stats.comparisonLabel).toBe('last month');
  });
});

describe('computeStats — year (January to December)', () => {
  it('shows the current year to date, one row per elapsed month', () => {
    const stats = computeStats(
      [
        fare({ date: '2026-01-15', amount: 10 }),
        fare({ date: '2026-03-15', amount: 10 }),
        fare({ date: '2026-07-15', amount: 10 }),
        fare({ date: '2025-12-15', amount: 99 }), // previous year — excluded
      ],
      'year',
      { today: '2026-07-15' },
    );

    expect(stats.key).toBe('2026');
    expect(stats.ledgerTitle).toBe('2026');
    expect(stats.ledgerSubtitle).toBe('Monthly takings');
    expect(stats.rows).toHaveLength(7); // Jan … Jul
    expect(stats.rows[0]?.label).toBe('Jan');
    expect(stats.rows.at(-1)?.label).toBe('Jul');
    expect(stats.total).toBe(30);
    expect(stats.trips).toBe(3);
  });

  it('shows a past year in full, all twelve months', () => {
    const stats = computeStats(
      faresOn(['2025-02-15', '2025-11-15']),
      'year',
      { today: '2026-07-15', offset: 1 },
    );
    expect(stats.key).toBe('2025');
    expect(stats.rows).toHaveLength(12);
    expect(stats.rows[0]?.label).toBe('Jan');
    expect(stats.rows.at(-1)?.label).toBe('Dec');
    expect(stats.total).toBe(20);
  });

  it('compares the current year to the same month span last year (to date)', () => {
    const stats = computeStats(
      [
        fare({ date: '2026-03-15', amount: 60 }), // this year, month 3
        fare({ date: '2025-02-15', amount: 20 }), // last year, month 2 — within span
        fare({ date: '2025-10-15', amount: 100 }), // last year, month 10 — after today's month 7, excluded
      ],
      'year',
      { today: '2026-07-15' },
    );
    expect(stats.comparison).toBe(200);
    expect(stats.comparisonLabel).toBe('last year');
  });
});

describe('computeStats — filtering and edges', () => {
  const today = '2026-07-15';

  it('counts fare income only, excluding expenses, fuel and other income', () => {
    const stats = computeStats(
      [
        fare({ date: '2026-07-15', amount: 20 }),
        fare({ date: '2026-07-15', amount: 5, category: 'school_run' }),
        fare({ date: '2026-07-15', amount: 99, type: 'expense', category: 'fuel' }),
        fare({ date: '2026-07-15', amount: 99, category: 'fuel' }),
      ],
      'week',
      { today },
    );
    expect(stats.total).toBe(25);
    expect(stats.trips).toBe(2);
  });

  it('returns a safe, all-zero summary when there is no data', () => {
    for (const period of ['week', 'month', 'year'] as const) {
      const stats = computeStats([], period, { today });
      expect(stats.total).toBe(0);
      expect(stats.trips).toBe(0);
      expect(stats.avgPerDay).toBe(0);
      expect(stats.bestDay).toEqual({ date: null, amount: 0 });
      expect(stats.comparison).toBeNull();
      expect(stats.categories.map((share) => share.amount)).toEqual([0, 0]);
      // Calendar windows still render their rows, all reading as rest.
      expect(stats.rows.every((row) => row.amount === 0 && row.trips === 0)).toBe(true);
    }
    expect(computeStats([], 'week', { today }).rows).toHaveLength(7);
  });

  it('sums in pennies without float drift', () => {
    const stats = computeStats(
      [fare({ date: '2026-07-15', amount: 0.1 }), fare({ date: '2026-07-15', amount: 0.2 })],
      'week',
      { today },
    );
    expect(stats.total).toBe(0.3);
  });
});

describe('period keys and offsets', () => {
  const today = '2026-07-15'; // Wednesday

  it('maps an offset to a canonical period key per grain', () => {
    expect(periodKeyAt('week', 0, today)).toBe('2026-07-13'); // this week's Monday
    expect(periodKeyAt('week', 2, today)).toBe('2026-06-29');
    expect(periodKeyAt('month', 0, today)).toBe('2026-07');
    expect(periodKeyAt('month', 8, today)).toBe('2025-11');
    expect(periodKeyAt('year', 0, today)).toBe('2026');
    expect(periodKeyAt('year', 3, today)).toBe('2023');
  });

  it('inverts a key back to its offset per grain', () => {
    expect(offsetOfKey('week', '2026-06-29', today)).toBe(2);
    expect(offsetOfKey('month', '2025-11', today)).toBe(8);
    expect(offsetOfKey('year', '2023', today)).toBe(3);
    // Round-trips with periodKeyAt.
    for (const offset of [0, 1, 5]) {
      expect(offsetOfKey('week', periodKeyAt('week', offset, today), today)).toBe(offset);
      expect(offsetOfKey('month', periodKeyAt('month', offset, today), today)).toBe(offset);
      expect(offsetOfKey('year', periodKeyAt('year', offset, today), today)).toBe(offset);
    }
  });
});

describe('computeBounds', () => {
  const today = '2026-07-15';
  const transactions = [
    fare({ date: '2026-07-15' }), // this week / month / year
    fare({ date: '2026-07-01' }), // week of Mon 29 Jun; June; 2026
    fare({ date: '2026-06-30' }), // week of Mon 29 Jun; June; 2026
  ];

  it('lists the periods with data and the earliest reachable offset, per grain', () => {
    const week = computeBounds(transactions, 'week', today);
    expect(week.periodsWithData).toEqual(['2026-06-29', '2026-07-13']);
    expect(week.maxOffset).toBe(2); // Mon 29 Jun is two weeks back from Mon 13 Jul

    const month = computeBounds(transactions, 'month', today);
    expect(month.periodsWithData).toEqual(['2026-06', '2026-07']);
    expect(month.maxOffset).toBe(1);

    const year = computeBounds(transactions, 'year', today);
    expect(year.periodsWithData).toEqual(['2026']);
    expect(year.maxOffset).toBe(0);
  });

  it('is empty and non-navigable with no data', () => {
    expect(computeBounds([], 'week', today)).toEqual({ maxOffset: 0, periodsWithData: [] });
  });
});
