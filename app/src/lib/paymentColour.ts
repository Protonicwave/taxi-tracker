import type { PaymentColourToken } from '@/domain/payment';

/**
 * Resolve a payment meaning-colour token to its CSS colour variable. Cash reads
 * in the themed green and card in neutral ink — deliberately not an accent
 * token, so the payment axis never competes with the category accent or any
 * accent preset. Mirrors `accentVar` for the category axis.
 */
export function paymentColourVar(colour: PaymentColourToken): string {
  return `var(--color-${colour})`;
}
