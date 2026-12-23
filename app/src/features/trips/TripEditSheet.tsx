import { useCallback, useEffect, useRef, useState } from 'react';
import { CATEGORY_META } from '@/domain/category';
import { FARE_PAYMENT_METHODS, PAYMENT_META } from '@/domain/payment';
import type { FareCategory, PaymentMethod } from '@/domain/transaction';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { formatGBP } from '@/lib/currency';
import { formatTime } from '@/lib/date';
import { prefersReducedMotion } from '@/lib/motion';
import { Button } from '@/ui/Button';
import { CloseIcon, PaymentIcon } from '@/ui/icons';
import type { KeypadKey } from '@/ui/Keypad';
import { Segmented, type SegmentedOption } from '@/ui/Segmented';
import { amountToInput, applyKey, parseAmount } from './amount';
import { AmountDisplay } from './AmountDisplay';
import { AmountPad } from './AmountPad';
import { CATEGORY_OPTIONS } from './categoryOptions';
import type { TodayEntry } from './types';

/** Must match the 0.18s sheet exit animations in `styles/index.css`. */
const EXIT_MS = 180;

export interface FareChanges {
  readonly amount: number;
  readonly category: FareCategory;
  /** Absent when a past fare had no method recorded and none was picked. */
  readonly paymentMethod?: PaymentMethod;
}

interface TripEditSheetProps {
  entry: TodayEntry;
  /** The past day the trip belongs to, e.g. `Friday 18 December`; absent on Today. */
  day?: string;
  onSave: (changes: FareChanges) => void;
  onDelete: () => void;
  onClose: () => void;
}

const PAYMENT_OPTIONS: readonly SegmentedOption<PaymentMethod>[] = FARE_PAYMENT_METHODS.map(
  (method) => ({
    value: method,
    label: PAYMENT_META[method].label,
    icon: <PaymentIcon method={method} />,
  }),
);

/**
 * The editor for an existing fare. It takes the amount on the same full-size
 * pad as the Today tab, so it can be used with the phone in its cradle. It
 * scrolls internally so it never clips on a short viewport. Every way out plays
 * the exit animation before the parent unmounts it, except under reduced motion.
 */
export function TripEditSheet({ entry, day, onSave, onDelete, onClose }: TripEditSheetProps) {
  const original = amountToInput(entry.amount);
  // Null until the amount is touched, so the first digit starts a new amount
  // rather than adding to the old one.
  const [draft, setDraft] = useState<string | null>(null);
  const amount = draft ?? original;
  const [category, setCategory] = useState<FareCategory>(entry.category);
  // A legacy fare with no method opens on cash on Today; Save writes what is
  // shown. On a past day it opens with neither picked: the earliest fare with a
  // method decides where the Stats payment split begins, so correcting an old
  // amount must not record a guess.
  const [method, setMethod] = useState<PaymentMethod | null>(
    entry.paymentMethod ?? (day === undefined ? 'cash' : null),
  );
  // True while the exit animation plays; nothing is interactive.
  const [closing, setClosing] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  /**
   * Run the action after the exit animation. The timeout is never cleared: the
   * action must land even if the sheet is torn down early.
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

  // The parent passes a fresh callback each render; the ref keeps the mount
  // effect from re-running.
  const dismissRef = useRef<() => void>(() => {});
  dismissRef.current = () => dismiss(onClose);

  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialog?.focus();

    // Trap Tab and close on Escape.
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

  const value = parseAmount(amount);

  // Stable, so the memoised pad is not rebuilt. Delete corrects the old amount
  // where a digit replaces it.
  const pressKey = useCallback(
    (key: KeypadKey) => {
      setDraft((current) => applyKey(current ?? (key === 'back' ? original : ''), key));
    },
    [original],
  );

  const save = () => {
    if (value === null) return;
    dismiss(() =>
      onSave({ amount: value, category, ...(method !== null ? { paymentMethod: method } : {}) }),
    );
  };

  return (
    <div
      className={cn(
        'fixed inset-0 z-50 flex flex-col justify-end',
        closing && 'pointer-events-none',
      )}
    >
      <button
        type="button"
        aria-label="Close editor"
        onClick={() => dismiss(onClose)}
        className={cn('sheet-backdrop absolute inset-0 cursor-default', closing && 'is-closing')}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={day === undefined ? 'Edit trip' : `Edit trip, ${day}`}
        tabIndex={-1}
        className={cn(
          'sheet-panel edit-sheet relative mx-auto flex w-full max-w-[440px] flex-col overflow-x-hidden overflow-y-auto overscroll-contain rounded-t-[26px] bg-sheet px-[18px] pt-3.5 outline-none',
          closing && 'is-closing',
        )}
      >
        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[20px] leading-[1.2] font-bold text-ink">
            Edit trip
            <small className="mt-[3px] block text-[14px] font-semibold text-ink-2">
              {day === undefined ? 'Logged at' : `${day},`} {formatTime(entry.createdAt)}
            </small>
          </h2>
          <button
            type="button"
            onClick={() => dismiss(onClose)}
            aria-label="Close editor"
            className="-mr-2 grid size-11 place-items-center text-ink-2 [&>svg]:w-[22px]"
          >
            <CloseIcon />
          </button>
        </div>

        <Segmented
          ariaLabel="Fare category"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={setCategory}
        />

        <AmountDisplay value={amount} className="mt-2" />
        <p className="mb-2.5 text-center text-[13px] leading-5 text-ink-2">
          {draft === null ? 'Type the new amount' : `Was ${formatGBP(entry.amount)}`}
        </p>

        <AmountPad
          value={amount}
          accent={accentVar(CATEGORY_META[category].accent)}
          onKey={pressKey}
          onPick={(preset) => setDraft(amountToInput(preset))}
        />

        <div className="mt-[11px]">
          <Segmented
            ariaLabel="Payment method"
            options={PAYMENT_OPTIONS}
            value={method}
            onChange={setMethod}
          />
        </div>

        <Button className="mt-[11px] shrink-0" disabled={value === null} onClick={save}>
          Save changes
        </Button>

        <button
          type="button"
          onClick={() => dismiss(onDelete)}
          className="edit-delete mt-0.5 min-h-[46px] w-full shrink-0 rounded-[var(--radius-btn)] text-[15px] font-[650]"
        >
          Delete trip
        </button>
      </div>
    </div>
  );
}
