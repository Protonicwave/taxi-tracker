import type { CSSProperties } from 'react';
import { FARE_PAYMENT_METHODS, PAYMENT_META } from '@/domain/payment';
import type { PaymentMethod } from '@/domain/transaction';
import { paymentColourVar } from '@/lib/paymentColour';

interface PaymentToggleProps {
  /** The current method; the sticky state is owned by the parent. */
  value: PaymentMethod;
  onChange: (method: PaymentMethod) => void;
}

/**
 * The inline cash/card toggle that rides beside the amount on the console: two
 * icon buttons on a recessed track with a live caption naming the current
 * method. The selected option lifts onto a panel pill outlined in its
 * meaning-colour (`--mc`: cash green, card neutral ink, set inline) — a second
 * axis that never borrows the category accent. Purely presentational; the
 * parent holds and persists the choice.
 */
export function PaymentToggle({ value, onChange }: PaymentToggleProps) {
  const current = PAYMENT_META[value];
  return (
    <div className="pay-zone">
      <div role="group" aria-label="Payment method" className="pay-seg">
        {FARE_PAYMENT_METHODS.map((method) => {
          const meta = PAYMENT_META[method];
          return (
            <button
              key={method}
              type="button"
              aria-pressed={value === method}
              aria-label={meta.label}
              onClick={() => onChange(method)}
              className="pay-seg-btn"
              style={{ '--mc': paymentColourVar(meta.colour) } as CSSProperties}
            >
              <span aria-hidden="true">{meta.icon}</span>
            </button>
          );
        })}
      </div>
      <div className="pay-cap" style={{ '--mc': paymentColourVar(current.colour) } as CSSProperties}>
        {current.label}
      </div>
    </div>
  );
}
