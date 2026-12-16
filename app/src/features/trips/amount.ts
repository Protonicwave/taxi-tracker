import type { KeypadKey } from '@/ui/Keypad';

// The amount is keyed like a card machine: digits fill in from the right as
// pennies, held as a digit string ("1400" is £14.00). Seven digits caps a fare
// at £99,999.99.
const MAX_PENNY_DIGITS = 7;

/**
 * Apply one keypad press. There is no decimal key: the last two digits are
 * always the pennies.
 */
export function applyKey(current: string, key: KeypadKey): string {
  if (key === 'back') {
    return current.slice(0, -1);
  }

  const next = (current + (key === '00' ? '00' : key)).replace(/^0+/, '');
  if (next.length > MAX_PENNY_DIGITS) return current;
  return next;
}

/**
 * Parse the pennies string into a positive pounds value, or `null` if nothing
 * usable has been entered. Firestore always stores pounds.
 */
export function parseAmount(current: string): number | null {
  const pennies = Number.parseInt(current || '0', 10);
  if (!Number.isFinite(pennies) || pennies <= 0) return null;
  return pennies / 100;
}

/** Format for display, always with two decimals ("5" becomes "0.05"). */
export function formatAmount(current: string): string {
  const pennies = Number.parseInt(current || '0', 10);
  return ((Number.isFinite(pennies) ? pennies : 0) / 100).toFixed(2);
}

/** Turn a stored pounds amount back into a pennies string (12.5 is "1250"). */
export function amountToInput(amount: number): string {
  return String(Math.round(amount * 100));
}
