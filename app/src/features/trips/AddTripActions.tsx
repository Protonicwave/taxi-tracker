import { FARE_PAYMENT_METHODS, PAYMENT_META } from '@/domain/payment';
import type { PaymentMethod } from '@/domain/transaction';
import { Button } from '@/ui/Button';

interface AddTripActionsProps {
  /** False until the console holds a saveable amount. */
  enabled: boolean;
  onAdd: (method: PaymentMethod) => void;
  /** The method just saved, named in the confirmation; `null` when idle. */
  savedMethod: PaymentMethod | null;
}

/**
 * The console's save action, one half per payment method, so the method is
 * chosen by the press rather than set beforehand. Nothing is remembered between
 * fares. The equal halves are designed for two methods; more than three needs a
 * layout review.
 */
export function AddTripActions({ enabled, onAdd, savedMethod }: AddTripActionsProps) {
  const saved = savedMethod === null ? null : PAYMENT_META[savedMethod];
  return (
    <div className="add-split-row mt-2.5">
      {FARE_PAYMENT_METHODS.map((method) => {
        const meta = PAYMENT_META[method];
        return (
          <Button
            key={method}
            // `Button` sets `p-[17px]`, too tall for a stacked half. `cn` joins
            // rather than merges classes, so a plain `p-1` loses to the
            // arbitrary value; hence the important flag.
            className="add-split-half p-1!"
            disabled={!enabled}
            aria-label={`Add trip, paid by ${meta.label.toLowerCase()}`}
            onClick={() => onAdd(method)}
          >
            <span className="add-split-kicker">Add</span>
            <span className="add-split-word">
              <span aria-hidden="true" className="add-split-icon">
                {meta.icon}
              </span>
              {meta.label}
            </span>
          </Button>
        );
      })}
      {/* Overlays the halves rather than replacing them, so keyboard focus is
          not dropped. Decorative: the toast announces the save. */}
      {saved !== null && (
        <div aria-hidden="true" className="add-split-ok add-button add-button-ok">
          ✓ Added · <span className="add-split-icon">{saved.icon}</span> {saved.label.toLowerCase()}
        </div>
      )}
    </div>
  );
}
