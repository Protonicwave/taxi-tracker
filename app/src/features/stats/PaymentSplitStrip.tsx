import type { CSSProperties } from 'react';
import { PAYMENT_META } from '@/domain/payment';
import { formatDayMonthShort, parseISODate } from '@/lib/date';
import { paymentColourVar } from '@/lib/paymentColour';
import type { PaymentSplit, PaymentSplitAnswer } from './calendarSelection';

/**
 * The cash/card split of the period on screen. `summarisePaymentSplit` decides
 * the state; this only renders it. Every state keeps the same height so
 * changing months never shifts the calendar, and only an answer is tappable.
 */
export function PaymentSplitStrip({
  split,
  onOpen,
}: {
  split: PaymentSplit;
  onOpen: () => void;
}) {
  if (split.state === 'absent') {
    // `visibility: hidden` keeps the height without the line.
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
    <p className="cal-split locked">
      <span className="cal-split-lock" aria-hidden="true">
        🔒
      </span>
      {methodFrom === null
        ? 'Cash and card not recorded yet'
        : `Cash/card recorded from ${shortDate(methodFrom)}`}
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
      {from === null ? null : <span className="cal-split-from">From {from}</span>}
      <span className="cal-split-pair" aria-hidden="true">
        <Lot method="cash" percent={split.cashPercent} />
        <span className="cal-split-sep" />
        <Lot method="card" percent={split.cardPercent} />
      </span>
      <span className="cal-split-chev" aria-hidden="true">
        ›
      </span>
    </button>
  );
}

function Lot({ method, percent }: { method: 'cash' | 'card'; percent: number }) {
  const meta = PAYMENT_META[method];
  return (
    <span
      className="cal-split-lot"
      style={{ '--mc': paymentColourVar(meta.colour) } as CSSProperties}
    >
      <span className="cal-split-glyph">{meta.icon}</span>
      {percent}%
    </span>
  );
}
