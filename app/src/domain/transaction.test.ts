import { describe, expect, it } from 'vitest';
import { PAYMENT_METHODS, transactionSchema } from './transaction';
import { PAYMENT_META } from './payment';

/** A fully-formed transaction, minus the payment method (added per test). */
function baseTransaction() {
  return {
    id: 'abc',
    date: '2026-07-24',
    amount: 12.5,
    type: 'income' as const,
    category: 'standard_fare' as const,
    createdAt: new Date(1000),
    note: '',
  };
}

describe('transactionSchema paymentMethod', () => {
  it('accepts a fare with a payment method', () => {
    const parsed = transactionSchema.safeParse({ ...baseTransaction(), paymentMethod: 'card' });
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.paymentMethod).toBe('card');
  });

  it('accepts a fare with no payment method (legacy)', () => {
    const parsed = transactionSchema.safeParse(baseTransaction());
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.paymentMethod).toBeUndefined();
  });

  it('rejects an unknown payment method', () => {
    const parsed = transactionSchema.safeParse({ ...baseTransaction(), paymentMethod: 'cheque' });
    expect(parsed.success).toBe(false);
  });
});

describe('payment metadata', () => {
  it('has meaning-colour metadata for every method', () => {
    for (const method of PAYMENT_METHODS) {
      const meta = PAYMENT_META[method];
      expect(meta.label.length).toBeGreaterThan(0);
      expect(meta.icon.length).toBeGreaterThan(0);
      expect(meta.colour).toMatch(/^(green|ink-2)$/);
    }
  });

  it('reads cash in green and card in neutral ink, never the category accent', () => {
    expect(PAYMENT_META.cash.colour).toBe('green');
    expect(PAYMENT_META.card.colour).toBe('ink-2');
  });
});
