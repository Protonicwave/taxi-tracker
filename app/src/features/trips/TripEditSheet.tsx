import { useEffect, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import { CATEGORY_META } from '@/domain/category';
import type { FareCategory, PaymentMethod } from '@/domain/transaction';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { Button } from '@/ui/Button';
import { Keypad } from '@/ui/Keypad';
import { amountToInput, applyKey, formatAmount, parseAmount } from './amount';
import { CategoryChips } from './CategoryChips';
import { PaymentChips } from './PaymentChips';
import type { TodayEntry } from './types';

/** Must match the 0.18s sheet exit animations in `styles/index.css`. */
const EXIT_MS = 180;

/** Guarded for environments without `matchMedia`, such as jsdom. */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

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

/**
 * A bottom-sheet editor for an existing fare. The keypad stays hidden until
 * the amount is tapped, so a category fix is two taps. The sheet scrolls
 * internally so it never clips on a short viewport. Every way out plays the
 * exit animation before the parent unmounts it, except under reduced motion.
 */
export function TripEditSheet({ entry, day, onSave, onDelete, onClose }: TripEditSheetProps) {
  const [amount, setAmount] = useState(() => amountToInput(entry.amount));
  const [category, setCategory] = useState<FareCategory>(entry.category);
  // A legacy fare with no method opens on cash on Today; Save writes what is
  // shown. On a past day it opens with neither picked: the earliest fare with a
  // method decides where the Stats payment split begins, so correcting an old
  // amount must not record a guess.
  const [method, setMethod] = useState<PaymentMethod | null>(
    entry.paymentMethod ?? (day === undefined ? 'cash' : null),
  );
  // Once revealed, the keypad stays until the sheet closes.
  const [padOpen, setPadOpen] = useState(false);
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
  const canSave = value !== null;
  const accent = accentVar(CATEGORY_META[category].accent);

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
          'sheet-panel relative mx-auto max-h-[calc(100svh-40px)] w-full max-w-[440px] overflow-y-auto overscroll-contain rounded-t-[24px] bg-sheet px-[18px] pt-4 pb-6 outline-none',
          closing && 'is-closing',
        )}
      >
        <div aria-hidden="true" className="mx-auto mb-2.5 h-1 w-9 rounded-full bg-line" />

        <div className="mb-2.5 flex items-center justify-between">
          <h2 className="text-[15px] font-[750] text-ink">
            Edit trip
            {day !== undefined && <span className="block text-[24px] leading-[1.2]">{day}</span>}
          </h2>
          <button
            type="button"
            onClick={() => dismiss(onClose)}
            aria-label="Close editor"
            className="rounded-lg px-2 py-1 text-[18px] leading-none text-muted transition-colors active:bg-panel-2"
          >
            ✕
          </button>
        </div>

        <CategoryChips ariaLabel="Fare category" value={category} onChange={setCategory} />

        <span className="mt-3 mb-1.5 block px-0.5 text-[9.5px] font-extrabold tracking-[0.14em] text-muted uppercase">
          Paid by
        </span>
        <PaymentChips ariaLabel="Payment method" value={method} onChange={setMethod} />

        <button
          type="button"
          aria-label={`Amount £${formatAmount(amount)} — change amount`}
          aria-expanded={padOpen}
          onClick={() => setPadOpen(true)}
          className="block w-full pt-3.5 text-center"
        >
          <span className="amount-live mono text-[38px] leading-none font-bold tracking-[-0.015em]">
            <span className="amount-sym mr-0.5 text-[20px]">£</span>
            {formatAmount(amount)}
          </span>
          <span
            aria-hidden="true"
            className={cn('ml-[7px] align-[6px] text-[14px] text-muted', padOpen && 'invisible')}
          >
            ✎
          </span>
          <span
            aria-hidden="true"
            className={cn('edit-amt-rule block', padOpen && 'is-live')}
            style={{ '--edit-accent': accent } as CSSProperties}
          />
        </button>

        <div className={cn('edit-pad-exp', padOpen && 'is-open')}>
          <div className="edit-pad-exp-in">
            {padOpen && (
              <div className="mt-3">
                <Keypad
                  compact
                  onKey={(key) => setAmount((current) => applyKey(current, key))}
                  accent={accent}
                />
              </div>
            )}
          </div>
        </div>

        <Button className="mt-[13px]" disabled={!canSave} onClick={save}>
          Save changes
        </Button>

        <button
          type="button"
          onClick={() => dismiss(onDelete)}
          className="mt-2.5 w-full rounded-[var(--radius-btn)] py-2.5 text-[14px] font-[650] text-red transition-colors active:bg-[color-mix(in_srgb,var(--color-red)_10%,transparent)]"
        >
          Delete trip
        </button>
      </div>
    </div>
  );
}
