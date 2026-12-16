import type { CSSProperties } from 'react';
import { PAYMENT_META } from '@/domain/payment';
import type { PaymentMethod } from '@/domain/transaction';
import { paymentColourVar } from '@/lib/paymentColour';

interface PaymentTagProps {
  /** The fare's recorded method, or undefined for a legacy fare with none. */
  method: PaymentMethod | undefined;
}

/**
 * The payment method tag on a trip card, in the method's colour (`--mc`). A
 * legacy fare with no recorded method shows a muted dash rather than a guess.
 */
export function PaymentTag({ method }: PaymentTagProps) {
  if (method === undefined) {
    return (
      <span
        className="pay-tag pay-tag-none"
        title="Method not recorded"
        aria-label="Method not recorded"
      >
        —
      </span>
    );
  }
  const meta = PAYMENT_META[method];
  return (
    <span className="pay-tag" style={{ '--mc': paymentColourVar(meta.colour) } as CSSProperties}>
      <span aria-hidden="true" className="pay-tag-icon">
        {meta.icon}
      </span>
      {meta.label}
    </span>
  );
}
