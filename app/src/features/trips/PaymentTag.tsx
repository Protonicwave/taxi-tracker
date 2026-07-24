import type { CSSProperties } from 'react';
import { PAYMENT_META } from '@/domain/payment';
import type { PaymentMethod } from '@/domain/transaction';
import { paymentColourVar } from '@/lib/paymentColour';

interface PaymentTagProps {
  /** The fare's recorded method, or undefined for a legacy fare with none. */
  method: PaymentMethod | undefined;
}

/**
 * A quiet method tag on a trip card's meta line: icon + label in the method's
 * meaning-colour over a soft wash of it (`--mc` set inline: cash green, card
 * neutral ink — never the category accent). A legacy fare with no recorded
 * method shows a muted "—" with a hairline ring and no fill, never a guess.
 */
export function PaymentTag({ method }: PaymentTagProps) {
  if (method === undefined) {
    return (
      <span className="pay-tag pay-tag-none" title="Method not recorded" aria-label="Method not recorded">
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
