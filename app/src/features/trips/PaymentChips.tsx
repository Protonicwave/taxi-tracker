import type { CSSProperties } from 'react';
import { FARE_PAYMENT_METHODS, PAYMENT_META } from '@/domain/payment';
import type { PaymentMethod } from '@/domain/transaction';
import { cn } from '@/lib/cn';
import { paymentColourVar } from '@/lib/paymentColour';

interface PaymentChipsProps {
  /** `null` when the fare has no method recorded. */
  value: PaymentMethod | null;
  onChange: (value: PaymentMethod) => void;
  /** Describes the choice for screen readers, e.g. "Payment method". */
  ariaLabel: string;
}

/**
 * The edit sheet's payment method picker. It mirrors `CategoryChips` but uses
 * the method's own colour (`--mc`), never the category accent.
 */
export function PaymentChips({ value, onChange, ariaLabel }: PaymentChipsProps) {
  return (
    <div role="group" aria-label={ariaLabel} className="flex gap-2">
      {FARE_PAYMENT_METHODS.map((method) => {
        const meta = PAYMENT_META[method];
        const selected = method === value;
        return (
          <button
            key={method}
            type="button"
            aria-pressed={selected}
            onClick={() => onChange(method)}
            className={cn('pay-chip', selected && 'is-selected')}
            style={{ '--mc': paymentColourVar(meta.colour) } as CSSProperties}
          >
            <span aria-hidden="true" className="pay-chip-icon">
              {meta.icon}
            </span>
            {meta.label}
          </button>
        );
      })}
    </div>
  );
}
