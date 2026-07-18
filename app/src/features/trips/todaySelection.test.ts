import { describe, expect, it } from 'vitest';
import type { Transaction } from '@/domain/transaction';
import { selectTodayEntries } from './todaySelection';

const TODAY = '2026-07-18';

function tx(overrides: Partial<Transaction> & Pick<Transaction, 'id'>): Transaction {
  return {
    date: TODAY,
    amount: 10,
    type: 'income',
    category: 'standard_fare',
    createdAt: new Date('2026-07-18T09:00:00'),
    note: '',
    ...overrides,
  };
}

describe('selectTodayEntries', () => {
  it('keeps only today’s income fares and preserves order', () => {
    const transactions = [
      tx({ id: 'b', amount: 12.5, createdAt: new Date('2026-07-18T10:00:00') }),
      tx({ id: 'a', amount: 8, category: 'school_run' }),
    ];
    const { entries, total, tripCount } = selectTodayEntries(transactions, TODAY);

    expect(entries.map((e) => e.id)).toEqual(['b', 'a']);
    expect(total).toBe(20.5);
    expect(tripCount).toBe(2);
  });

  it('excludes other days, expenses, fuel and non-fare income', () => {
    const transactions = [
      tx({ id: 'yesterday', date: '2026-07-17' }),
      tx({ id: 'expense', type: 'expense' }),
      tx({ id: 'fuel', category: 'fuel' }),
      tx({ id: 'keep', amount: 5 }),
    ];
    const { entries, total } = selectTodayEntries(transactions, TODAY);

    expect(entries.map((e) => e.id)).toEqual(['keep']);
    expect(total).toBe(5);
  });

  it('sums in pennies without float drift', () => {
    const transactions = [tx({ id: '1', amount: 0.1 }), tx({ id: '2', amount: 0.2 })];
    expect(selectTodayEntries(transactions, TODAY).total).toBe(0.3);
  });

  it('returns an empty selection when nothing matches', () => {
    expect(selectTodayEntries([], TODAY)).toEqual({ entries: [], total: 0, tripCount: 0 });
  });
});
