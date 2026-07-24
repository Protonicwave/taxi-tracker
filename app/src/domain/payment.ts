import { PAYMENT_METHODS, type PaymentMethod } from './transaction';

/**
 * Meaning-colour token for a payment method, mapped to a CSS colour variable by
 * the ui layer. Deliberately not an accent token: cash reads in the themed green
 * and card in neutral ink, so the payment axis never competes with the category
 * accent or any accent preset.
 */
export type PaymentColourToken = 'green' | 'ink-2';

export interface PaymentMeta {
  readonly label: string;
  readonly icon: string;
  readonly colour: PaymentColourToken;
}

/**
 * Display metadata for every payment method, keyed by its stored value. The
 * single source the toggle, its caption and the trip tag all read, parallel to
 * `CATEGORY_META`.
 */
export const PAYMENT_META: Readonly<Record<PaymentMethod, PaymentMeta>> = {
  cash: { label: 'Cash', icon: '💷', colour: 'green' },
  card: { label: 'Card', icon: '💳', colour: 'ink-2' },
};

/** The payment methods offered when logging a fare, in display order. */
export const FARE_PAYMENT_METHODS: readonly PaymentMethod[] = PAYMENT_METHODS;
