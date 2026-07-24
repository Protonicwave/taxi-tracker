import type { PaymentMethod } from '@/domain/transaction';

/**
 * Device-local memory of the last payment method the driver used. The console
 * toggle is sticky: it opens on this value and writes it back on every change,
 * so a normal day (one dominant method) needs no taps. Kept out of Firestore
 * deliberately, exactly like the theme — it is a per-device input preference,
 * not fare data.
 */
export const LAST_METHOD_STORAGE_KEY = 'taxi:lastMethod';

function isPaymentMethod(value: unknown): value is PaymentMethod {
  return value === 'cash' || value === 'card';
}

/** The stored last-used method; anything missing or unreadable means cash. */
export function readLastMethod(): PaymentMethod {
  try {
    const stored = window.localStorage.getItem(LAST_METHOD_STORAGE_KEY);
    return isPaymentMethod(stored) ? stored : 'cash';
  } catch {
    // Storage unavailable (private mode): fall back to the default.
    return 'cash';
  }
}

/** Remembers the chosen method for next launch; a no-op if storage is unavailable. */
export function writeLastMethod(method: PaymentMethod): void {
  try {
    window.localStorage.setItem(LAST_METHOD_STORAGE_KEY, method);
  } catch {
    // Storage unavailable: the method still holds for this session.
  }
}
