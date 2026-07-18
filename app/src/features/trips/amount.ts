import type { KeypadKey } from '@/ui/Keypad';

const MAX_DIGITS = 6;
const MAX_DECIMALS = 2;

/**
 * Apply one keypad press to the in-progress amount string, enforcing the
 * mockup's rules: at most two decimal places, at most six digits, a single
 * decimal point that seeds a leading zero. Pure, so it is unit-tested.
 */
export function applyKey(current: string, key: KeypadKey): string {
  if (key === 'back') {
    return current.slice(0, -1);
  }

  if (key === '.') {
    if (current.includes('.')) return current;
    return `${current === '' ? '0' : current}.`;
  }

  const decimals = current.split('.')[1];
  if (decimals !== undefined && decimals.length >= MAX_DECIMALS) {
    return current;
  }
  if (current.replace('.', '').length >= MAX_DIGITS) {
    return current;
  }
  return current + key;
}

/**
 * Parse the amount string into a positive GBP value rounded to the penny,
 * or `null` if it is empty or not a usable amount.
 */
export function parseAmount(current: string): number | null {
  const value = Number.parseFloat(current);
  if (!Number.isFinite(value) || value <= 0) return null;
  return Math.round(value * 100) / 100;
}

/**
 * Turn a stored amount back into an editable keypad string, so an existing fare
 * can be opened in the editor: whole pounds keep no decimals, otherwise two.
 */
export function amountToInput(amount: number): string {
  return Number.isInteger(amount) ? String(amount) : amount.toFixed(2);
}
