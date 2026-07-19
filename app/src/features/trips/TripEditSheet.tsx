import { useEffect, useRef, useState } from 'react';
import { CATEGORY_META } from '@/domain/category';
import type { FareCategory } from '@/domain/transaction';
import { accentVar } from '@/lib/accent';
import { Button } from '@/ui/Button';
import { Keypad } from '@/ui/Keypad';
import { Segmented } from '@/ui/Segmented';
import { AmountDisplay } from './AmountDisplay';
import { AmountRule } from './AmountRule';
import { amountToInput, applyKey, parseAmount } from './amount';
import { CATEGORY_OPTIONS } from './categoryOptions';
import type { TodayEntry } from './types';

export interface FareChanges {
  readonly amount: number;
  readonly category: FareCategory;
}

interface TripEditSheetProps {
  /** The trip being edited. */
  entry: TodayEntry;
  /** Persist the edited amount/category. */
  onSave: (changes: FareChanges) => void;
  /** Remove this trip. */
  onDelete: () => void;
  /** Dismiss without changes. */
  onClose: () => void;
}

/**
 * A bottom-sheet editor for an existing fare. It reuses the same category
 * control, amount readout and keypad as the add form, so correcting a mistake
 * feels identical to logging one. This overlay is not in the mockup — it is the
 * on-brand home for the "tap a row to edit" behaviour Phase 3 requires.
 */
export function TripEditSheet({ entry, onSave, onDelete, onClose }: TripEditSheetProps) {
  const [amount, setAmount] = useState(() => amountToInput(entry.amount));
  const [category, setCategory] = useState<FareCategory>(entry.category);
  const dialogRef = useRef<HTMLDivElement>(null);

  // Keep the latest onClose without re-running the mount effect (the parent
  // passes a fresh callback each render), so we set up the trap exactly once.
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  useEffect(() => {
    const dialog = dialogRef.current;
    const previouslyFocused = document.activeElement as HTMLElement | null;
    dialog?.focus();

    // Trap Tab within the sheet and close on Escape, so keyboard and
    // screen-reader users cannot wander into the inert content behind it.
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onCloseRef.current();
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

  const value = parseAmount(amount);
  const canSave = value !== null;

  const save = () => {
    if (value === null) return;
    onSave({ amount: value, category });
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col justify-end">
      <button
        type="button"
        aria-label="Close editor"
        onClick={onClose}
        className="sheet-backdrop absolute inset-0 cursor-default"
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Edit trip"
        tabIndex={-1}
        className="sheet-panel relative mx-auto w-full max-w-[440px] rounded-t-[24px] bg-screen px-[18px] pt-4 pb-6 outline-none"
      >
        <div className="mb-2 flex items-center justify-between">
          <h2 className="text-[15px] font-[750] text-ink">Edit trip</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="rounded-lg px-2 py-1 text-[18px] leading-none text-muted transition-colors active:bg-panel-2"
          >
            ✕
          </button>
        </div>

        <section className="input-console rounded-[var(--radius-console)] p-3.5 pb-[15px]">
          <Segmented
            ariaLabel="Fare category"
            options={CATEGORY_OPTIONS}
            value={category}
            onChange={setCategory}
          />

          <AmountDisplay value={amount} className="mt-4 mb-1" />
          <AmountRule value={amount} category={category} />

          <Keypad
            onKey={(key) => setAmount((current) => applyKey(current, key))}
            accent={accentVar(CATEGORY_META[category].accent)}
          />

          <Button className="mt-[11px]" disabled={!canSave} onClick={save}>
            Save changes
          </Button>
        </section>

        <button
          type="button"
          onClick={onDelete}
          className="mt-2.5 w-full rounded-[var(--radius-btn)] py-2.5 text-[14px] font-[650] text-red transition-colors active:bg-[color-mix(in_srgb,var(--color-red)_10%,transparent)]"
        >
          Delete trip
        </button>
      </div>
    </div>
  );
}
