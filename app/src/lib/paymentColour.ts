import type { PaymentColourToken } from '@/domain/payment';

/**
 * Resolve a payment colour token to its CSS colour variable. These are not
 * accent tokens, so payment colours never clash with the category accent.
 */
export function paymentColourVar(colour: PaymentColourToken): string {
  return `var(--color-${colour})`;
}
