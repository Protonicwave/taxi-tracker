import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useDayBoundary } from '@/data/day-boundary';
import { useQuickFares } from '@/data/quick-fares';
import { addFare, deleteFare, editFare, useTransactions } from '@/data/transactions';
import { CATEGORY_META } from '@/domain/category';
import type { FareCategory, PaymentMethod } from '@/domain/transaction';
import { SettingsGear } from '@/features/settings/SettingsGear';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { formatDayMonth, formatWeekday, parseISODate } from '@/lib/date';
import { playSound } from '@/lib/sfx';
import { useShiftNow } from '@/lib/useShiftNow';
import { Keypad, type KeypadKey } from '@/ui/Keypad';
import { Meter } from '@/ui/Meter';
import { Segmented } from '@/ui/Segmented';
import { useShowToast } from '@/ui/toast-context';
import { AddTripActions } from './AddTripActions';
import { AmountDisplay } from './AmountDisplay';
import { AmountRule } from './AmountRule';
import { amountToInput, applyKey, parseAmount } from './amount';
import { CATEGORY_OPTIONS } from './categoryOptions';
import { QuickFares } from './QuickFares';
import { SyncIndicator } from './SyncIndicator';
import { selectTodayEntries } from './todaySelection';
import { TripEditSheet, type FareChanges } from './TripEditSheet';
import { TripsSheet } from './TripsSheet';

/**
 * The Today tab. Writes are optimistic: feedback fires at the point of action,
 * not when a mutation resolves, because offline the promise never settles. Only
 * a rejected write is surfaced (see `addFare`). Sounds accompany the toasts for
 * when the user is not looking; `lib/sfx.ts` applies the sound settings.
 */
export function TodayScreen() {
  const { transactions, status, fromCache, pendingWrites, error } = useTransactions();
  // Defaults arrive at once while the stored presets load, so there is no
  // layout shift.
  const { amounts: quickFares } = useQuickFares();

  // The working day, not the calendar day: between midnight and the boundary,
  // fares are logged to the night before. The clock is live, so a screen left
  // open across the boundary rolls over.
  const { boundaryMinutes } = useDayBoundary();
  const { day: shiftDay, night } = useShiftNow(boundaryMinutes);
  const shiftDayDate = useMemo(() => parseISODate(shiftDay), [shiftDay]);
  const { entries, total, tripCount } = useMemo(
    () => selectTodayEntries(transactions, shiftDay),
    [transactions, shiftDay],
  );

  // In the night window the takings are labelled with the shift's weekday.
  const dayLabel = night ? formatWeekday(shiftDayDate) : 'Today';

  const [category, setCategory] = useState<FareCategory>('standard_fare');
  const [amount, setAmount] = useState('');
  // The rack focus dims the other keys and the quick fares, a sibling of the
  // keypad, so the flag goes on the shared tray. It is toggled directly rather
  // than held in state, which re-rendered the whole screen twice per digit.
  const trayRef = useRef<HTMLDivElement | null>(null);
  const setPadBusy = useCallback((busy: boolean) => {
    trayRef.current?.classList.toggle('is-busy', busy);
  }, []);

  // Stable, via the functional update, so the memoised pad is not rebuilt.
  const pressKey = useCallback((key: KeypadKey) => {
    setAmount((current) => applyKey(current, key));
  }, []);
  const [tripsOpen, setTripsOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  // Names the save confirmation only; the method never carries to the next
  // fare.
  const [savedMethod, setSavedMethod] = useState<PaymentMethod | null>(null);
  // The card whose amount is playing the just-saved flash.
  const [justSavedId, setJustSavedId] = useState<string | null>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useShowToast();

  useEffect(
    () => () => {
      clearTimeout(successTimer.current);
      clearTimeout(flashTimer.current);
    },
    [],
  );

  const editingEntry =
    editingId === null ? null : (entries.find((e) => e.id === editingId) ?? null);

  /**
   * Fire a mutation and act only on rejection. Offline the promise never
   * settles, so success must not depend on awaiting it.
   */
  const persist = (op: Promise<void>, failMessage: string) => {
    op.catch((cause: unknown) => {
      if (import.meta.env.DEV) console.error(failMessage, cause);
      show(failMessage);
      // The user may not see the toast, and would then believe an unsaved fare
      // was recorded. Covers rejected adds, edits and deletes.
      playSound('failed');
    });
  };

  // The method comes from the half pressed, so there is no default to get
  // wrong.
  const addTrip = (method: PaymentMethod) => {
    const value = parseAmount(amount);
    if (value === null) return;
    setAmount('');
    persist(
      addFare({ date: shiftDay, amount: value, category, paymentMethod: method }),
      'Could not save trip',
    );
    show('Trip added');
    // Played at the point of action, like the toast. A later rejection adds
    // the failure sound.
    playSound('saved');
    // Name the method recorded, so the user need not trust the half they hit.
    setSavedMethod(method);
    clearTimeout(successTimer.current);
    successTimer.current = setTimeout(() => setSavedMethod(null), 900);
  };

  const saveEdit = (id: string, changes: FareChanges) => {
    setEditingId(null);
    persist(editFare(id, changes), 'Could not save changes');
    show('Trip updated');
    // Silent: the user is looking at the correction. The timer matches the
    // 0.7s `amt-flash` animation; dropping the class lets the card flash again.
    setJustSavedId(id);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setJustSavedId(null), 700);
  };

  const removeTrip = (id: string) => {
    setEditingId((current) => (current === id ? null : current));
    persist(deleteFare(id), 'Could not delete trip');
    show('Deleted');
    // Both delete routes meet here, so an accidental delete is always heard.
    playSound('deleted');
  };

  const canAdd = parseAmount(amount) !== null;
  const accent = accentVar(CATEGORY_META[category].accent);

  return (
    <>
      <header className="flex items-center justify-between px-0.5 pt-1 pb-2">
        {/* Names the shift day, so it matches the day fares are saved under.
            The night variant must add no height, and is written as utilities
            because a `.night` class would lose to `text-muted`. */}
        <div className="text-[14px] font-[650] text-ink">
          {formatWeekday(shiftDayDate)}
          <small
            className={cn(
              'mt-px block text-[11px]',
              night
                ? 'font-[750] tracking-[0.01em] text-night'
                : 'font-semibold tracking-[0.02em] text-muted',
            )}
          >
            {night ? (
              <>
                <span aria-hidden="true">🌙 </span>
                {`night shift · ${formatDayMonth(shiftDayDate)}`}
              </>
            ) : (
              formatDayMonth(shiftDayDate)
            )}
          </small>
        </div>
        <div className="flex items-center gap-1.5">
          <SyncIndicator status={status} fromCache={fromCache} pendingWrites={pendingWrites} />
          <SettingsGear />
        </div>
      </header>

      <Meter
        label={`${dayLabel}’s takings`}
        amount={total}
        tripCount={tripCount}
        loading={status !== 'ready'}
        onOpen={() => setTripsOpen(true)}
      />

      {/* Fills the leftover height. Its content minimum, chiefly the tray's
          250px floor, triggers the frame's scroll guard on short viewports. */}
      <section
        aria-label="Log a fare"
        className="input-console mt-2 flex flex-1 flex-col rounded-[var(--radius-console)] px-3.5 pt-3 pb-[15px]"
      >
        <Segmented
          ariaLabel="Fare category"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={setCategory}
        />

        <AmountDisplay value={amount} className="mt-2.5 mb-1" />
        <AmountRule value={amount} category={category} />

        {/* `setPadBusy` toggles `is-busy` on this node directly, so className
            must stay constant or a render will wipe it mid-press. */}
        <div ref={trayRef} className="keypad-tray console-tray">
          <Keypad onKey={pressKey} accent={accent} onBusyChange={setPadBusy} />
          <QuickFares
            amounts={quickFares}
            value={amount}
            accent={accent}
            onPick={(preset) => setAmount(amountToInput(preset))}
          />
        </div>

        <AddTripActions
          enabled={canAdd || savedMethod !== null}
          onAdd={addTrip}
          savedMethod={savedMethod}
        />
      </section>

      {tripsOpen && (
        <TripsSheet
          dayLabel={dayLabel}
          entries={entries}
          status={status}
          error={error}
          total={total}
          justSavedId={justSavedId}
          suspended={editingEntry !== null}
          onEdit={setEditingId}
          onDelete={removeTrip}
          onClose={() => setTripsOpen(false)}
        />
      )}

      {editingEntry && (
        <TripEditSheet
          entry={editingEntry}
          onSave={(changes) => saveEdit(editingEntry.id, changes)}
          onDelete={() => removeTrip(editingEntry.id)}
          onClose={() => setEditingId(null)}
        />
      )}
    </>
  );
}
