import { describe, expect, it } from 'vitest';
import { amountToInput, applyKey, parseAmount } from './amount';

describe('applyKey', () => {
  it('appends digits', () => {
    expect(applyKey('', '1')).toBe('1');
    expect(applyKey('1', '2')).toBe('12');
  });

  it('seeds a leading zero for a leading decimal point', () => {
    expect(applyKey('', '.')).toBe('0.');
  });

  it('allows only one decimal point', () => {
    expect(applyKey('12.5', '.')).toBe('12.5');
  });

  it('caps at two decimal places', () => {
    expect(applyKey('12.50', '5')).toBe('12.50');
    expect(applyKey('12.5', '0')).toBe('12.50');
  });

  it('caps at six digits', () => {
    expect(applyKey('123456', '7')).toBe('123456');
    expect(applyKey('1234', '5')).toBe('12345');
  });

  it('counts digits excluding the decimal point towards the cap', () => {
    expect(applyKey('1234.5', '6')).toBe('1234.56');
  });

  it('deletes the last character on back', () => {
    expect(applyKey('12.5', 'back')).toBe('12.');
    expect(applyKey('', 'back')).toBe('');
  });
});

describe('parseAmount', () => {
  it('parses a positive amount rounded to the penny', () => {
    expect(parseAmount('12.5')).toBe(12.5);
    expect(parseAmount('12.509')).toBe(12.51);
  });

  it('rejects empty, zero and non-numeric input', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('0')).toBeNull();
    expect(parseAmount('.')).toBeNull();
  });
});

describe('amountToInput', () => {
  it('keeps whole pounds without decimals', () => {
    expect(amountToInput(12)).toBe('12');
  });

  it('shows two decimals for pennies', () => {
    expect(amountToInput(12.5)).toBe('12.50');
    expect(amountToInput(9.05)).toBe('9.05');
  });

  it('round-trips through parseAmount', () => {
    expect(parseAmount(amountToInput(12.5))).toBe(12.5);
    expect(parseAmount(amountToInput(7))).toBe(7);
  });
});
