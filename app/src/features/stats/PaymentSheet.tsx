import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { PAYMENT_META } from '@/domain/payment';
import type { PaymentMethod } from '@/domain/transaction';
import { cn } from '@/lib/cn';
import { formatAmount, formatGBP } from '@/lib/currency';
import { formatDayMonthShort, parseISODate } from '@/lib/date';
import { paymentColourVar } from '@/lib/paymentColour';
import type { PaymentSplitAnswer } from './calendarSelection';

/** Exit animation length before the parent may unmount the sheet. */
const EXIT_MS = 180;

/** Guarded for jsdom, which has no `matchMedia`. */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/** `"24 Jul"` for an ISO date. */
function shortDate(iso: string): string {
  return formatDayMonthShort(parseISODate(iso));
}

interface PaymentSheetProps {
  /** A covered period with nothing recorded never opens the sheet. */
  split: PaymentSplitAnswer;
  /** The period on screen: `2026`, `July 2026` or `Wed 22 Jul`. */
  periodLabel: string;
  onClose: () => void;
}

/**
 * A bottom sheet with the same panel, animation, Escape, backdrop and focus
 * behaviour as the trips sheet. It leads with the covered range's recorded
 * total, which differs from the hero's period total on a narrowed period.
 */
export function PaymentSheet({ split, periodLabel, onClose }: PaymentSheetProps) {
  const [closing, setClosing] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  /**
   * Run `action` after the exit animation, or at once under reduced motion.
   * The timeout is never cleared on purpose: the user's action must still land
   * if the sheet unmounts early.
   */
  const dismiss = (action: () => void) => {
    if (closing) return;
    if (prefersReducedMotion()) {
      action();
      return;
    }
    setClosing(true);
    setTimeout(action, EXIT_MS);
  };

  // A ref, so the mount effect's single handler sees the latest callback.
  const dismissRef = useRef<() => void>(() => {});
  dismissRef.current = () => {
    dismiss(onClose);
  };

  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialog?.focus();

    // Trap Tab within the sheet and close on Escape. No other sheet can stack
    // above this one on Stats.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        dismissRef.current();
        return;
      }
      if (event.key !== 'Tab' || dialog === null) return;
      const focusable = dialog.querySelectorAll<HTMLElement>(
        'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])',
      );
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (first === undefined || last === undefined) return;
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', onKeyDown);
    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, []);

  const narrowed = split.state === 'narrowed';
  const range = narrowed
    ? `${shortDate(split.from)} – ${shortDate(split.to)} · ${String(split.days)} ${
        split.days === 1 ? 'day' : 'days'
      }`
    : periodLabel;

  return (
    <div
      className={cn(
        'fixed inset-0 z-40 flex flex-col justify-end',
        closing && 'pointer-events-none',
      )}
    >
      <button
        type="button"
        aria-label="Close how it was paid"
        onClick={() => {
          dismiss(onClose);
        }}
        className={cn('sheet-backdrop absolute inset-0 cursor-default', closing && 'is-closing')}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="How it was paid"
        tabIndex={-1}
        className={cn(
          'pay-panel relative mx-auto mb-2.5 flex w-[calc(100%-20px)] max-w-[420px] flex-col rounded-[28px] px-4 pt-3 pb-4 outline-none',
          closing && 'is-closing',
        )}
      >
        <div
          aria-hidden="true"
          className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-muted opacity-45"
        />

        <h2 className="text-[11px] font-extrabold tracking-[0.16em] text-ink-2 uppercase">
          How it was paid
        </h2>
        <p className="mt-[3px] text-[12.5px] font-bold text-muted">{range}</p>

        <div className="pay-tot mono mt-2.5 mb-3">
          <span aria-hidden="true">
            <span className="pay-tot-p">£</span>
            {formatAmount(split.recordedTotal)}
          </span>
          <span className="sr-only">{formatGBP(split.recordedTotal)} recorded</span>
        </div>

        <div className="pay-bar" aria-hidden="true">
          <span
            className="pay-bar-seg"
            style={
              {
                flex: `0 0 ${String((split.cash / split.recordedTotal) * 100)}%`,
                '--mc': paymentColourVar(PAYMENT_META.cash.colour),
              } as CSSProperties
            }
          />
          <span
            className="pay-bar-seg"
            style={{ flex: 1, '--mc': paymentColourVar(PAYMENT_META.card.colour) } as CSSProperties}
          />
        </div>

        <div className="mt-3 flex flex-col">
          <MethodRow method="cash" percent={split.cashPercent} amount={split.cash} />
          <MethodRow method="card" percent={split.cardPercent} amount={split.card} />
        </div>

        <p className="mt-[11px] px-0.5 text-[11px] leading-[1.5] text-muted">
          {narrowed ? (
            <>
              {periodLabel} began before cash and card were recorded, so this covers{' '}
              <b className="text-ink-2">{shortDate(split.from)} onwards</b> — every fare in it, none
              of them guessed.
            </>
          ) : (
            <>Every fare in {periodLabel} has a method recorded.</>
          )}
        </p>

        <button
          type="button"
          onClick={() => {
            dismiss(onClose);
          }}
          className="pay-done mt-[13px] w-full rounded-[100px] p-3 text-[14px] font-extrabold text-ink"
        >
          Done
        </button>
      </div>
    </div>
  );
}

function MethodRow({
  method,
  percent,
  amount,
}: {
  method: PaymentMethod;
  percent: number;
  amount: number;
}) {
  const meta = PAYMENT_META[method];
  return (
    <div
      className="pay-row flex items-center gap-2.5 px-0.5 py-[9px]"
      style={{ '--mc': paymentColourVar(meta.colour) } as CSSProperties}
    >
      <span className="pay-sw" aria-hidden="true" />
      <span className="text-[13px] font-bold text-ink">
        <span aria-hidden="true">{meta.icon} </span>
        {meta.label}
      </span>
      <span className="mono ml-auto text-[12px] font-bold text-muted">{percent}%</span>
      <span className="mono min-w-[82px] text-right text-[15px] font-bold text-ink">
        {formatGBP(amount)}
      </span>
    </div>
  );
}
