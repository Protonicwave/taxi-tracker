import { PAYMENT_METHODS, type PaymentMethod } from './transaction';

/**
 * Not an accent token: cash uses the themed green and card neutral ink, so
 * payment never competes with the category accent or the accent presets.
 */
export type PaymentColourToken = 'green' | 'ink-2';

export interface PaymentMeta {
  readonly label: string;
  /** SVG path data on the 24px line-icon grid, drawn by `PaymentIcon`. */
  readonly icon: string;
  readonly colour: PaymentColourToken;
}

export const PAYMENT_META: Readonly<Record<PaymentMethod, PaymentMeta>> = {
  cash: {
    label: 'Cash',
    icon: 'M5 6h14a2.5 2.5 0 0 1 2.5 2.5v7a2.5 2.5 0 0 1-2.5 2.5H5a2.5 2.5 0 0 1-2.5-2.5v-7A2.5 2.5 0 0 1 5 6zM14.6 12a2.6 2.6 0 1 1-5.2 0 2.6 2.6 0 0 1 5.2 0zM6 12h.01M18 12h.01',
    colour: 'green',
  },
  card: {
    label: 'Card',
    icon: 'M5 5h14a2.5 2.5 0 0 1 2.5 2.5v9a2.5 2.5 0 0 1-2.5 2.5H5a2.5 2.5 0 0 1-2.5-2.5v-9A2.5 2.5 0 0 1 5 5zM2.5 10h19M6 15h4',
    colour: 'ink-2',
  },
};

/** The payment methods offered when logging a fare, in display order. */
export const FARE_PAYMENT_METHODS: readonly PaymentMethod[] = PAYMENT_METHODS;
