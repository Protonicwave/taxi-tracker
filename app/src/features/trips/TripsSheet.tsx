import { useEffect, useRef, useState } from 'react';
import type { TransactionsStatus } from '@/data/transactions';
import { cn } from '@/lib/cn';
import { formatGBP } from '@/lib/currency';
import { TripList } from './TripList';
import type { TodayEntry } from './types';

/** How long the sheet's exit animation runs before the parent may unmount it. */
const EXIT_MS = 180;

/** True when the user has asked the OS to reduce motion. Guarded for SSR/jsdom. */
function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

interface TripsSheetProps {
  /**
   * What the day behind the hero is called: "Today" normally, or the weekday
   * ("Friday") while the app is still counting the night before, so the sheet
   * never says "Today" over a list of Friday's fares.
   */
  dayLabel: string;
  /** Today's fares, newest first (as the data layer provides). */
  entries: readonly TodayEntry[];
  /** The live subscription's state, driving the loading/error/empty copy. */
  status: TransactionsStatus;
  /** The subscription's failure, surfaced in dev builds only. */
  error: Error | null;
  /** Today's total takings in GBP, for the count line. */
  total: number;
  /** The fare whose amount plays the just-saved flash, if any (one-shot). */
  justSavedId: string | null;
  /**
   * True while the edit sheet is stacked above this one. The trips sheet then
   * stands down from the document — no Escape, no tab trap — so the top sheet
   * alone answers the keyboard; both resume the moment it leaves.
   */
  suspended: boolean;
  /** Open the editor for a fare. */
  onEdit: (id: string) => void;
  /** Delete a fare. */
  onDelete: (id: string) => void;
  /** Dismiss the sheet. */
  onClose: () => void;
}

/**
 * The day's trip list as a bottom sheet, opened by tapping the takings hero.
 * A floating rounded panel on the sheet surface: "Today" heading with the
 * entry count and day total, the existing compact-card list — the only thing
 * that scrolls — and a full-width Done. Tapping a card opens the trip editor
 * stacked above (this sheet stays put beneath it); swipe-to-delete keeps
 * working inside. Every way out — Done, backdrop, Escape — plays the shared
 * exit animation before the parent unmounts it; reduced motion skips it.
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
  // While true the exit animation is playing and nothing is interactable.
  const [closing, setClosing] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);

  /**
   * Play the exit animation, then run the commit — which is what unmounts the
   * sheet via the parent — once the exit ends. Under reduced motion the commit
   * runs at once. The timeout is deliberately never cleared: it carries the
   * user's action, which must still land even if the sheet is torn down early.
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

  // Kept in refs so the mount effect installs one handler that always sees the
  // latest close callback and stacking state.
  const dismissRef = useRef<() => void>(() => {});
  dismissRef.current = () => dismiss(onClose);
  const suspendedRef = useRef(suspended);
  suspendedRef.current = suspended;

  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialog?.focus();

    // Trap Tab within the sheet and close on Escape, so keyboard and
    // screen-reader users cannot wander into the inert content behind it.
    // While the edit sheet is stacked above, that sheet runs its own trap and
    // this one must not double-handle the same keystrokes.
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
    // Lock background scroll while the sheet is open.
    const { body } = document;
    const previousOverflow = body.style.overflow;
    body.style.overflow = 'hidden';

    return () => {
      document.removeEventListener('keydown', onKeyDown);
      body.style.overflow = previousOverflow;
      previouslyFocused?.focus();
    };
  }, []);

  // When the edit sheet closes, focus normally lands back on the tapped card.
  // If that card was just deleted the restore has nowhere to go, so pull focus
  // back onto the sheet to keep keyboard users inside the trap.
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
