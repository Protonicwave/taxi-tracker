import type { CSSProperties } from 'react';
import { PAYMENT_META } from '@/domain/payment';
import { formatDayMonthShort, parseISODate } from '@/lib/date';
import { paymentColourVar } from '@/lib/paymentColour';
import type { PaymentSplit, PaymentSplitAnswer } from './calendarSelection';

/**
 * The split strip: one line between the Stats hero and the calendar stage,
 * saying how much of the period on screen came in as cash and how much on card.
 *
 * The gate is a date, never a threshold (see `summarisePaymentSplit`), and this
 * component decides none of it — it renders whichever of the four states it is
 * handed:
 *
 * - `covered` — the two percentages, a real button; tapping opens the sheet.
 * - `narrowed` — the same answer over the part of the period that is recorded,
 *   with `From 24 Jul` said on the line itself, also a button.
 * - `locked` — a quiet grey line naming when recording began. Not a button:
 *   there is nothing to tap and be disappointed by. It keeps the same seat and
 *   height so flicking months never shifts the calendar.
 * - `absent` — no worked days at all, so the seat is held silently.
 *
 * Cash reads in the themed green and card in neutral ink, through
 * `paymentColourVar` — deliberately not the category accent, so the payment
 * axis never moves with an accent preset. The mix lives here; the pounds are
 * one tap away in the sheet.
 */
export function PaymentSplitStrip({
  split,
  onOpen,
}: {
  split: PaymentSplit;
  /** Opens the "How it was paid" sheet. Only reachable from an answer. */
  onOpen: () => void;
}) {
  if (split.state === 'absent') {
    // The seat, held. `visibility: hidden` keeps the height without the line.
    return <div className="cal-split gone" aria-hidden="true" />;
  }

  if (split.state === 'locked') {
    return <LockedLine methodFrom={split.methodFrom} />;
  }

  // A period after the boundary can still have nothing recorded in it — every
  // fare carrying no method — and `0% / 0%` is exactly the caveated percentage
  // this design refuses to print. It reads as the quiet line instead, with the
  // undated wording, because "not recorded" is what is true of it.
  if (split.recordedTotal === 0) {
    return <LockedLine methodFrom={null} />;
  }

  return <AnswerLine split={split} onOpen={onOpen} />;
}

/** `"24 Jul"` for an ISO date, as the strip and its label both say it. */
function shortDate(iso: string): string {
  return formatDayMonthShort(parseISODate(iso));
}

/**
 * The quiet, inert state: a lock glyph and when recording began. `methodFrom`
 * is `null` before any fare anywhere carries a method, and there is no date to
 * name then — so it says so plainly rather than printing an empty one.
 */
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

/**
 * The answer: the range label when narrowed, then the two percentages either
 * side of a hairline, then the chevron. The whole line is one button, whose
 * accessible name carries the figures in words — the emoji are decoration and
 * never the meaning.
 */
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

/** One side of the mix: the method's glyph and its whole percent, in its ink. */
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
