import { useEffect, useMemo, useRef, useState } from 'react';
import { useQuickFares } from '@/data/quick-fares';
import { addFare, deleteFare, editFare, useTransactions } from '@/data/transactions';
import { CATEGORY_META } from '@/domain/category';
import type { FareCategory } from '@/domain/transaction';
import { SettingsGear } from '@/features/settings/SettingsGear';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { formatDayMonth, formatWeekday, toISODate } from '@/lib/date';
import { Button } from '@/ui/Button';
import { Keypad } from '@/ui/Keypad';
import { Meter } from '@/ui/Meter';
import { Segmented } from '@/ui/Segmented';
import { useShowToast } from '@/ui/toast-context';
import { AmountDisplay } from './AmountDisplay';
import { AmountRule } from './AmountRule';
import { amountToInput, applyKey, parseAmount } from './amount';
import { CATEGORY_OPTIONS } from './categoryOptions';
import { QuickFares } from './QuickFares';
import { SyncIndicator } from './SyncIndicator';
import { selectTodayEntries } from './todaySelection';
import { TripEditSheet, type FareChanges } from './TripEditSheet';
import { TripList } from './TripList';

/**
 * The Today tab: the driver's daily logging loop. Reads live from Firestore
 * through the data layer, projects out today's fares, and writes optimistically.
 *
 * Feedback is driven off the live subscription, not off awaiting a mutation:
 * a new row appears the instant the local cache updates (even offline), so the
 * toast fires immediately and a rejected write — the only real failure — is
 * caught and surfaced. See the data layer's `addFare` note.
 */
export function TodayScreen() {
  const { transactions, status, fromCache, pendingWrites, error } = useTransactions();
  // Defaults arrive immediately while the shared doc loads, so the chips
  // render at once with no layout shift when the stored presets land.
  const { amounts: quickFares } = useQuickFares();

  const now = useMemo(() => new Date(), []);
  const todayISO = useMemo(() => toISODate(now), [now]);
  const { entries, total, tripCount } = useMemo(
    () => selectTodayEntries(transactions, todayISO),
    [transactions, todayISO],
  );

  const [category, setCategory] = useState<FareCategory>('standard_fare');
  const [amount, setAmount] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [justAdded, setJustAdded] = useState(false);
  // The card whose amount is playing the just-saved flash, cleared one-shot.
  const [justSavedId, setJustSavedId] = useState<string | null>(null);
  const successTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const flashTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const show = useShowToast();

  // Clear the pending flash timers if the screen unmounts mid-flash.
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
   * Fire a mutation and forget it: the subscription reflects the change at once,
   * so we only act on a genuine rejection. While offline the promise never
   * settles, which is exactly why success must not depend on awaiting it.
   */
  const persist = (op: Promise<void>, failMessage: string) => {
    op.catch((cause: unknown) => {
      if (import.meta.env.DEV) console.error(failMessage, cause);
      show(failMessage);
    });
  };

  const addTrip = () => {
    const value = parseAmount(amount);
    if (value === null) return;
    setAmount('');
    persist(addFare({ date: todayISO, amount: value, category }), 'Could not save trip');
    show('Trip added');
    // Flash the button green with a tick at the point of action, then reset.
    setJustAdded(true);
    clearTimeout(successTimer.current);
    successTimer.current = setTimeout(() => setJustAdded(false), 900);
  };

  const saveEdit = (id: string, changes: FareChanges) => {
    setEditingId(null);
    persist(editFare(id, changes), 'Could not save changes');
    show('Trip updated');
    // Flash the saved card's amount green at the point of action, then drop
    // the class so a later save of the same card can flash again.
    setJustSavedId(id);
    clearTimeout(flashTimer.current);
    flashTimer.current = setTimeout(() => setJustSavedId(null), 700);
  };

  const removeTrip = (id: string) => {
    setEditingId((current) => (current === id ? null : current));
    persist(deleteFare(id), 'Could not delete trip');
    show('Deleted');
  };

  const canAdd = parseAmount(amount) !== null;
  const accent = accentVar(CATEGORY_META[category].accent);

  return (
    <>
      <header className="flex items-center justify-between px-0.5 pt-2 pb-3">
        <div className="text-[14px] font-[650] text-ink">
          {formatWeekday(now)}
          <small className="mt-px block text-[11px] font-semibold tracking-[0.02em] text-muted">
            {formatDayMonth(now)}
          </small>
        </div>
        <div className="flex items-center gap-1.5">
          <SyncIndicator status={status} fromCache={fromCache} pendingWrites={pendingWrites} />
          <SettingsGear />
        </div>
      </header>

      <Meter
        label="Today's takings"
        amount={total}
        tripCount={tripCount}
        loading={status !== 'ready'}
      />

      <section
        aria-label="Log a fare"
        className="input-console mt-3.5 rounded-[var(--radius-console)] p-3.5 pb-[15px]"
      >
        <Segmented
          ariaLabel="Fare category"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={setCategory}
        />

        <AmountDisplay value={amount} className="mt-4 mb-1" />
        <AmountRule value={amount} category={category} />

        <QuickFares
          amounts={quickFares}
          value={amount}
          accent={accent}
          onPick={(preset) => setAmount(amountToInput(preset))}
        />

        <Keypad onKey={(key) => setAmount((current) => applyKey(current, key))} accent={accent} />

        <Button
          className={cn('mt-[11px]', justAdded && 'add-button-ok')}
          disabled={!canAdd && !justAdded}
          onClick={addTrip}
        >
          {justAdded ? '✓ Added' : 'Add trip'}
        </Button>
      </section>

      <section className="mt-[22px]">
        <div className="mb-3 flex items-baseline justify-between px-1">
          <h3 className="text-[11.5px] font-extrabold tracking-[0.16em] text-ink-2 uppercase">
            Today
          </h3>
          <span className="text-[11.5px] font-bold text-muted">
            {tripCount} {tripCount === 1 ? 'entry' : 'entries'}
          </span>
        </div>

        {status === 'error' ? (
          <p className="py-[26px] text-center text-[13px] text-ink-2">
            Can’t load your trips right now. Check your connection — it will retry automatically.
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
            onEdit={setEditingId}
            onDelete={removeTrip}
          />
        )}
      </section>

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
