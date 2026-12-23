import { PAYMENT_META } from '@/domain/payment';
import type { PaymentMethod } from '@/domain/transaction';
import { formatDayMonthShort, parseISODate } from '@/lib/date';
import { PaymentIcon } from '@/ui/icons';
import type { PaymentSplit, PaymentSplitAnswer } from './calendarSelection';

/**
 * The cash/card split of the period on screen, inside the takings panel.
 * `summarisePaymentSplit` decides the state; this only renders it. Only an
 * answer is tappable.
 */
export function PaymentSplitStrip({ split, onOpen }: { split: PaymentSplit; onOpen: () => void }) {
  if (split.state === 'absent') {
    // Keeps the height, so the panel never jumps between periods.
    return <div className="cal-split gone" aria-hidden="true" />;
  }

  if (split.state === 'locked') {
    return <LockedLine methodFrom={split.methodFrom} />;
  }

  // A covered period can still have no fare with a method. Show the undated
  // locked line rather than printing 0% / 0%.
  if (split.recordedTotal === 0) {
    return <LockedLine methodFrom={null} />;
  }

  return <AnswerLine split={split} onOpen={onOpen} />;
}

/** `"24 Jul"` for an ISO date. */
function shortDate(iso: string): string {
  return formatDayMonthShort(parseISODate(iso));
}

function LockedLine({ methodFrom }: { methodFrom: string | null }) {
  return (
    <p className="cal-split-locked">
      {methodFrom === null
        ? 'Cash and card not recorded yet'
        : `Cash and card recorded from ${shortDate(methodFrom)}`}
    </p>
  );
}

/** The accessible name carries the figures in words; the glyphs are hidden. */
function AnswerLine({ split, onOpen }: { split: PaymentSplitAnswer; onOpen: () => void }) {
  const from = split.state === 'narrowed' ? shortDate(split.from) : null;
  const figures = `${String(split.cashPercent)}% cash, ${String(split.cardPercent)}% card`;

  return (
    <button
      type="button"
      className="cal-split"
      aria-label={
        from === null ? `How it was paid: ${figures}` : `How it was paid, from ${from}: ${figures}`
      }
      onClick={onOpen}
    >
      <span className="cal-split-bar" aria-hidden="true">
        <span className="cash" style={{ flexGrow: split.cashPercent }} />
        <span className="card" style={{ flexGrow: split.cardPercent }} />
      </span>
      <span className="cal-split-text" aria-hidden="true">
        <Lot method="cash" percent={split.cashPercent} />
        {from === null ? null : <span>from {from}</span>}
        <Lot method="card" percent={split.cardPercent} />
      </span>
    </button>
  );
}

function Lot({ method, percent }: { method: PaymentMethod; percent: number }) {
  return (
    <span className={`cal-split-lot ${method}`}>
      <PaymentIcon method={method} />
      {PAYMENT_META[method].label} {percent}%
    </span>
  );
}
