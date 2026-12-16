import type { Transaction } from '@/domain/transaction';

let counter = 0;

/** A standard fare with defaults, overridable per field. */
export function fare(overrides: Partial<Transaction> = {}): Transaction {
  counter += 1;
  return {
    id: `t${String(counter)}`,
    date: '2026-07-01',
    amount: 10,
    type: 'income',
    category: 'standard_fare',
    createdAt: new Date('2026-07-01T09:00:00Z'),
    note: '',
    ...overrides,
  };
}
