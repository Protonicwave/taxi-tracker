import { describe, expect, it } from 'vitest';
import { amountToInput, applyKey, formatAmount, parseAmount } from './amount';

describe('applyKey', () => {
  it('fills digits in from the right, as pennies', () => {
    expect(applyKey('', '1')).toBe('1'); // £0.01
    expect(applyKey('1', '4')).toBe('14'); // £0.14
    expect(applyKey('14', '00')).toBe('1400'); // £14.00
  });

  it('appends two zeros for the 00 key', () => {
    expect(applyKey('5', '00')).toBe('500'); // £5.00
  });

  it('strips leading zeros so there is no misplaced decimal', () => {
    expect(applyKey('', '0')).toBe(''); // still nothing entered
    expect(applyKey('', '00')).toBe('');
    expect(applyKey('', '5')).toBe('5'); // £0.05
    expect(applyKey('5', '0')).toBe('50'); // £0.50
  });

  it('caps at seven digits (£99,999.99)', () => {
    expect(applyKey('9999999', '9')).toBe('9999999');
    expect(applyKey('9999999', '00')).toBe('9999999');
    expect(applyKey('123456', '7')).toBe('1234567');
  });

  it('deletes the last digit on back', () => {
    expect(applyKey('1400', 'back')).toBe('140');
    expect(applyKey('', 'back')).toBe('');
  });
});

describe('parseAmount', () => {
  it('converts the pennies string to a positive pounds value', () => {
    expect(parseAmount('1400')).toBe(14);
    expect(parseAmount('5')).toBe(0.05);
    expect(parseAmount('50')).toBe(0.5);
    expect(parseAmount('1250')).toBe(12.5);
  });

  it('rejects empty and zero input', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('0')).toBeNull();
  });
});

describe('formatAmount', () => {
  it('always shows two decimals so the decimal position is visible', () => {
    expect(formatAmount('')).toBe('0.00');
    expect(formatAmount('5')).toBe('0.05');
    expect(formatAmount('50')).toBe('0.50');
    expect(formatAmount('1400')).toBe('14.00');
  });
});

describe('amountToInput', () => {
  it('turns a stored pounds amount into a pennies string', () => {
    expect(amountToInput(14)).toBe('1400');
    expect(amountToInput(12.5)).toBe('1250');
    expect(amountToInput(9.05)).toBe('905');
  });

  it('round-trips through parseAmount', () => {
    expect(parseAmount(amountToInput(12.5))).toBe(12.5);
    expect(parseAmount(amountToInput(7))).toBe(7);
  });
});
