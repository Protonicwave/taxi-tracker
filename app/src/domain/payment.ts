import { PAYMENT_METHODS, type PaymentMethod } from './transaction';

/**
 * Not an accent token: cash uses the themed green and card neutral ink, so
 * payment never competes with the category accent or the accent presets.
 */
export type PaymentColourToken = 'green' | 'ink-2';

export interface PaymentMeta {
  readonly label: string;
  readonly icon: string;
  readonly colour: PaymentColourToken;
}

export const PAYMENT_META: Readonly<Record<PaymentMethod, PaymentMeta>> = {
  cash: { label: 'Cash', icon: '💷', colour: 'green' },
  card: { label: 'Card', icon: '💳', colour: 'ink-2' },
};

/** The payment methods offered when logging a fare, in display order. */
export const FARE_PAYMENT_METHODS: readonly PaymentMethod[] = PAYMENT_METHODS;
