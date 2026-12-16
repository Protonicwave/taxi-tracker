import { useEffect, useRef, useState } from 'react';
import type { TransactionsStatus } from '@/data/transactions';
import { cn } from '@/lib/cn';
import { formatGBP } from '@/lib/currency';
import { TripList } from './TripList';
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

interface TripsSheetProps {
  /** "Today", or the shift's weekday during the night window. */
  dayLabel: string;
  /** Today's fares, newest first. */
  entries: readonly TodayEntry[];
  status: TransactionsStatus;
  /** The subscription's failure, surfaced in dev builds only. */
  error: Error | null;
  /** Today's total takings in GBP. */
  total: number;
  /** The fare whose amount plays the just-saved flash, if any. */
  justSavedId: string | null;
  /**
   * True while the edit sheet is stacked above. This sheet then ignores Escape
   * and Tab so only the top sheet handles the keyboard.
   */
  suspended: boolean;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
  onClose: () => void;
}

/**
 * The day's trip list as a bottom sheet, opened from the takings meter. The
 * trip editor stacks above it. Every way out plays the exit animation before
 * the parent unmounts the sheet, except under reduced motion.
 */
export function TripsSheet({
  dayLabel,
  entries,
  status,
  error,
  total,
  justSavedId,
  suspended,
  onEdit,
  onDelete,
  onClose,
}: TripsSheetProps) {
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

  // Refs let the mount effect install one handler that sees the latest props.
  const dismissRef = useRef<() => void>(() => {});
  dismissRef.current = () => dismiss(onClose);
  const suspendedRef = useRef(suspended);
  suspendedRef.current = suspended;

  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialog?.focus();

    // Trap Tab and close on Escape. While the edit sheet is stacked above, it
    // runs its own trap and this one must not double-handle keystrokes.
    const onKeyDown = (event: KeyboardEvent) => {
      if (suspendedRef.current) return;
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

  // If the edit sheet closes after deleting its card, focus has nowhere to
  // return, so pull it back onto this sheet to keep it inside the trap.
  useEffect(() => {
    if (!suspended && document.activeElement === document.body) {
      dialogRef.current?.focus();
    }
  }, [suspended]);

  return (
    <div
      className={cn(
        'fixed inset-0 z-40 flex flex-col justify-end',
        closing && 'pointer-events-none',
      )}
    >
      <button
        type="button"
        aria-label="Close trip list"
        onClick={() => dismiss(onClose)}
        className={cn('sheet-backdrop absolute inset-0 cursor-default', closing && 'is-closing')}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${dayLabel}’s trips`}
        tabIndex={-1}
        className={cn(
          'trips-panel relative mx-auto mb-2.5 flex max-h-[min(560px,calc(100svh-40px))] w-[calc(100%-20px)] max-w-[420px] flex-col rounded-[28px] px-3 pt-3 pb-3.5 outline-none',
          closing && 'is-closing',
        )}
      >
        <div aria-hidden="true" className="mx-auto mb-2 h-1 w-9 rounded-full bg-muted opacity-45" />

        <div className="flex items-baseline justify-between px-1.5 pb-2">
          <h2 className="text-[11px] font-extrabold tracking-[0.16em] text-ink-2 uppercase">
            {dayLabel}
          </h2>
          {status === 'ready' && (
            <span className="text-[11px] font-bold text-muted">
              {entries.length} {entries.length === 1 ? 'entry' : 'entries'} · {formatGBP(total)}
            </span>
          )}
        </div>

        <div className="trips-scroll min-h-0 flex-1 overflow-y-auto overscroll-contain px-0.5 pt-0.5 pb-1.5">
          {status === 'error' ? (
            <p className="py-[26px] text-center text-[13px] text-ink-2">
              Can’t load your trips right now. Check your connection — it will retry
              automatically.
              {error && import.meta.env.DEV ? (
                <span className="mt-1 block text-[11px] text-muted">{error.message}</span>
              ) : null}
            </p>
          ) : status === 'loading' ? (
            <p className="py-[26px] text-center text-[13px] text-muted">Loading today’s trips…</p>
          ) : entries.length === 0 ? (
            <p className="py-[26px] text-center text-[13px] text-muted">
              No trips yet. Tap a number, then Add.
            </p>
          ) : (
            <TripList
              entries={entries}
              justSavedId={justSavedId}
              onEdit={onEdit}
              onDelete={onDelete}
            />
          )}
        </div>

        <button
          type="button"
          onClick={() => dismiss(onClose)}
          className="trips-done mt-2 w-full rounded-[100px] p-3 text-[14px] font-extrabold text-ink"
        >
          Done
        </button>
      </div>
    </div>
  );
}
