import type { KeypadKey } from '@/ui/Keypad';

// The amount is keyed like a card machine: digits fill in from the right as
// pennies, so the internal representation is a pennies digit string (e.g. "1400"
// for £14.00). Seven digits caps a fare at £99,999.99, matching the mockup.
const MAX_PENNY_DIGITS = 7;

/**
 * Apply one keypad press to the in-progress pennies string, card-machine style:
 * a digit (or the `00` key) is appended on the right, leading zeros are stripped,
 * and the length is capped. There is no decimal key — the last two digits are
 * always the pennies. Pure, so it stays unit-tested.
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
 * Parse the pennies string into a positive GBP **pounds** value for persistence,
 * or `null` if nothing usable has been entered. This is the single pennies →
 * pounds conversion at the input boundary; Firestore always stores pounds.
 */
export function parseAmount(current: string): number | null {
  const pennies = Number.parseInt(current || '0', 10);
  if (!Number.isFinite(pennies) || pennies <= 0) return null;
  return pennies / 100;
}

/**
 * Format the in-progress pennies string for display, always with two decimals
 * (e.g. "" → "0.00", "5" → "0.05", "1400" → "14.00") so the decimal position is
 * visible as the driver types.
 */
export function formatAmount(current: string): string {
  const pennies = Number.parseInt(current || '0', 10);
  return ((Number.isFinite(pennies) ? pennies : 0) / 100).toFixed(2);
}

/**
 * Turn a stored **pounds** amount back into an editable pennies string, so an
 * existing fare can be opened in the editor (e.g. 12.5 → "1250").
 */
export function amountToInput(amount: number): string {
  return String(Math.round(amount * 100));
}
