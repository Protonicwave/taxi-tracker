import { FARE_PAYMENT_METHODS, PAYMENT_META } from '@/domain/payment';
import type { PaymentMethod } from '@/domain/transaction';
import { Button } from '@/ui/Button';

interface AddTripActionsProps {
  /** False until the console holds a saveable amount, matching the old single Add. */
  enabled: boolean;
  /** Save the fare with the method whose half was pressed. */
  onAdd: (method: PaymentMethod) => void;
  /** The method just written, which names the confirmation; `null` when idle. */
  savedMethod: PaymentMethod | null;
}

/**
 * The console's save action: one half per payment method, so the method is the
 * button he presses rather than a setting he has to set first. Both halves wear
 * the same amber primary — they are the same action, and only the icon and the
 * word differ — and each half is roughly nine times the target the toggle it
 * replaces offered.
 *
 * The method is an argument, never state: nothing here is remembered between
 * fares. Presentational throughout, so the parent owns the amount, the write
 * and the toast.
 *
 * Built from `FARE_PAYMENT_METHODS`, so a third method needs only the domain
 * constant. Be honest about the limit: equal halves are designed for two, and
 * beyond three this row wants a visual review rather than another column.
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
            // `Button` sets `p-[17px]` for a single line of text, which is
            // too much for a stacked half and would push the row taller than
            // the single button it replaces. A plain `p-1` cannot undo it —
            // both are utilities, `cn` is a join not a merge, so source order
            // decides and the arbitrary value wins — hence the important flag.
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
      {/* Covers the halves rather than replacing them: swapping the row out for
          the flash would churn the DOM and could drop keyboard focus. Purely
          decorative — the toast is what announces the save. */}
      {saved !== null && (
        <div aria-hidden="true" className="add-split-ok add-button add-button-ok">
          ✓ Added · <span className="add-split-icon">{saved.icon}</span> {saved.label.toLowerCase()}
        </div>
      )}
    </div>
  );
}
