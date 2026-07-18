import { describe, expect, it } from 'vitest';
import { formatAmount, formatGBP, formatGBPWhole } from './currency';

describe('formatGBP', () => {
  it('formats with the symbol, thousands and two decimals', () => {
    expect(formatGBP(1234.5)).toBe('£1,234.50');
    expect(formatGBP(8)).toBe('£8.00');
  });

  it('shows magnitude only', () => {
    expect(formatGBP(-5)).toBe('£5.00');
  });
});

describe('formatAmount', () => {
  it('formats without the symbol', () => {
    expect(formatAmount(1234.5)).toBe('1,234.50');
  });
});

describe('formatGBPWhole', () => {
  it('rounds to whole pounds', () => {
    expect(formatGBPWhole(1234.5)).toBe('£1,235');
    expect(formatGBPWhole(12.4)).toBe('£12');
  });
});
