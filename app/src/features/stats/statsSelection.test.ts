import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/domain/transaction';
import { computeStats } from './statsSelection';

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

/** One fare on each given date, all £10 unless an amount map says otherwise. */
function faresOn(dates: readonly string[], amounts: Record<string, number> = {}): Transaction[] {
  return dates.map((date) => fare({ date, amount: amounts[date] ?? 10 }));
}

describe('computeStats — week', () => {
  it('summarises the last seven active days and compares to the prior seven', () => {
    // Nine active days; the last seven are the current week, the first two the prior.
    const dates = [
      '2026-07-01',
      '2026-07-02',
      '2026-07-03',
      '2026-07-04',
      '2026-07-05',
      '2026-07-06',
      '2026-07-07',
      '2026-07-08',
      '2026-07-09',
    ];
    const stats = computeStats(faresOn(dates), 'week');

    expect(stats.rows).toHaveLength(7);
    expect(stats.rows[0]?.label).toContain('Jul'); // chronological, oldest current day first
    expect(stats.trips).toBe(7);
    expect(stats.total).toBe(70);
    expect(stats.avgPerDay).toBe(10);
    // Current 7 days = £70, prior 2 days = £20 → +250%.
    expect(stats.comparison).toBe(250);
    expect(stats.comparisonLabel).toBe('prev. 7 days');
  });

  it('finds the best day by takings', () => {
    const stats = computeStats(
      faresOn(['2026-07-01', '2026-07-02', '2026-07-03'], { '2026-07-02': 45 }),
      'week',
    );
    expect(stats.bestDay.date).toBe('2026-07-02');
    expect(stats.bestDay.amount).toBe(45);
  });

  it('reports no prior data when there is only one week of activity', () => {
    const stats = computeStats(faresOn(['2026-07-01', '2026-07-02']), 'week');
    expect(stats.comparison).toBeNull();
    expect(stats.rows).toHaveLength(2);
  });
});

describe('computeStats — month', () => {
  it('picks the most recent month with real activity and splits it into weeks', () => {
    // June: 12 fares spread across the month. May: 4 fares (the prior month).
    const june = faresOn([
      '2026-06-02',
      '2026-06-05',
      '2026-06-09',
      '2026-06-12',
      '2026-06-16',
      '2026-06-19',
      '2026-06-23',
      '2026-06-26',
      '2026-06-29',
      '2026-06-30',
      '2026-06-01',
      '2026-06-08',
    ]);
    const may = faresOn(['2026-05-10', '2026-05-11', '2026-05-12', '2026-05-13']);
    const stats = computeStats([...june, ...may], 'month');

    expect(stats.ledgerTitle).toBe('June 2026');
    expect(stats.ledgerSubtitle).toBe('Weekly takings');
    expect(stats.trips).toBe(12);
    expect(stats.total).toBe(120);
    expect(stats.rows).toHaveLength(5); // 1–7, 8–14, 15–21, 22–28, 29–30
    expect(stats.rows[0]?.label).toBe('1–7 Jun');
    expect(stats.rows.at(-1)?.label).toBe('29–30 Jun');
    // Trip counts across the buckets reconcile with the total.
    expect(stats.rows.reduce((sum, row) => sum + row.trips, 0)).toBe(12);
    // June £120 vs May £40 → +200%.
    expect(stats.comparison).toBe(200);
    expect(stats.comparisonLabel).toBe('last month');
  });
});

describe('computeStats — year', () => {
  it('summarises the last twelve months, one row each', () => {
    const months = [
      '2025-08-15',
      '2025-09-15',
      '2025-10-15',
      '2025-11-15',
      '2025-12-15',
      '2026-01-15',
      '2026-02-15',
      '2026-03-15',
      '2026-04-15',
      '2026-05-15',
      '2026-06-15',
      '2026-07-15',
    ];
    // Add a thirteenth, earlier month that must fall into the prior period.
    const stats = computeStats(faresOn([...months, '2025-07-15']), 'year');

    expect(stats.ledgerTitle).toBe('Last 12 months');
    expect(stats.rows).toHaveLength(12);
    expect(stats.rows.at(-1)?.label).toBe('Jul 26'); // ends at the anchor month
    expect(stats.trips).toBe(12); // the 13th month is excluded from the current period
    expect(stats.total).toBe(120);
    // Current 12 months £120 vs the single prior month £10 → +1100%.
    expect(stats.comparison).toBe(1100);
    expect(stats.comparisonLabel).toBe('prev. 12 months');
  });
});

describe('computeStats — filtering and edges', () => {
  it('counts fare income only, excluding expenses, fuel and other income', () => {
    const stats = computeStats(
      [
        fare({ date: '2026-07-01', amount: 20 }),
        fare({ date: '2026-07-01', amount: 5, category: 'school_run' }),
        fare({ date: '2026-07-01', amount: 99, type: 'expense', category: 'fuel' }),
        fare({ date: '2026-07-01', amount: 99, category: 'fuel' }),
      ],
      'week',
    );
    expect(stats.total).toBe(25);
    expect(stats.trips).toBe(2);
  });

  it('splits takings by category as amount and percentage', () => {
    const stats = computeStats(
      [
        fare({ date: '2026-07-01', amount: 60 }),
        fare({ date: '2026-07-01', amount: 40, category: 'school_run' }),
      ],
      'week',
    );
    const [standard, school] = stats.categories;
    expect(standard).toMatchObject({ category: 'standard_fare', amount: 60, percent: 60 });
    expect(school).toMatchObject({ category: 'school_run', amount: 40, percent: 40 });
  });

  it('returns a safe empty summary when there is no data', () => {
    for (const period of ['week', 'month', 'year'] as const) {
      const stats = computeStats([], period);
      expect(stats.total).toBe(0);
      expect(stats.trips).toBe(0);
      expect(stats.avgPerDay).toBe(0);
      expect(stats.bestDay).toEqual({ date: null, amount: 0 });
      expect(stats.comparison).toBeNull();
      expect(stats.rows).toEqual([]);
      expect(stats.categories.map((c) => c.amount)).toEqual([0, 0]);
    }
  });

  it('sums in pennies without float drift', () => {
    const stats = computeStats(
      [
        fare({ date: '2026-07-01', amount: 0.1 }),
        fare({ date: '2026-07-01', amount: 0.2 }),
      ],
      'week',
    );
    expect(stats.total).toBe(0.3);
  });
});
