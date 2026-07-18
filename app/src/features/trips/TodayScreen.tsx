import { useMemo, useState } from 'react';
import { addFare, deleteFare, editFare, useTransactions } from '@/data/transactions';
import { CATEGORY_META } from '@/domain/category';
import type { FareCategory } from '@/domain/transaction';
import { AccountMenu } from '@/features/auth/AccountMenu';
import { accentVar } from '@/lib/accent';
import { formatGBP } from '@/lib/currency';
import { formatDayMonth, formatTime, formatWeekday, toISODate } from '@/lib/date';
import { Button } from '@/ui/Button';
import { Keypad } from '@/ui/Keypad';
import { Meter } from '@/ui/Meter';
import { Segmented } from '@/ui/Segmented';
import { useShowToast } from '@/ui/toast-context';
import { AmountDisplay } from './AmountDisplay';
import { applyKey, parseAmount } from './amount';
import { CATEGORY_OPTIONS } from './categoryOptions';
import { SyncIndicator } from './SyncIndicator';
import { selectTodayEntries } from './todaySelection';
import { TripEditSheet, type FareChanges } from './TripEditSheet';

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

  const now = useMemo(() => new Date(), []);
  const todayISO = useMemo(() => toISODate(now), [now]);
  const { entries, total, tripCount } = useMemo(
    () => selectTodayEntries(transactions, todayISO),
    [transactions, todayISO],
  );

  const [category, setCategory] = useState<FareCategory>('standard_fare');
  const [amount, setAmount] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const show = useShowToast();

  const editingEntry = editingId === null ? null : (entries.find((e) => e.id === editingId) ?? null);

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
  };

  const saveEdit = (id: string, changes: FareChanges) => {
    setEditingId(null);
    persist(editFare(id, changes), 'Could not save changes');
    show('Trip updated');
  };

  const removeTrip = (id: string) => {
    setEditingId((current) => (current === id ? null : current));
    persist(deleteFare(id), 'Could not delete trip');
    show('Deleted');
  };

  const canAdd = parseAmount(amount) !== null;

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
          <AccountMenu />
        </div>
      </header>

      <Meter label="Today's takings" flag="On duty" amount={total} tripCount={tripCount} />

      <div className="mt-4 mb-1">
        <Segmented
          ariaLabel="Fare category"
          options={CATEGORY_OPTIONS}
          value={category}
          onChange={setCategory}
        />
      </div>

      <AmountDisplay value={amount} className="mt-3.5 mb-2.5" />

      <Keypad onKey={(key) => setAmount((current) => applyKey(current, key))} />

      <Button className="mt-[11px]" disabled={!canAdd} onClick={addTrip}>
        Add trip
      </Button>

      <section className="mt-5">
        <h3 className="mb-2 text-[11.5px] font-bold tracking-[0.14em] text-muted uppercase">
          Today · {tripCount} {tripCount === 1 ? 'entry' : 'entries'}
        </h3>

        {status === 'error' ? (
          <p className="py-[22px] text-center text-[13px] text-ink-2">
            Can’t load your trips right now. Check your connection — it will retry automatically.
            {error && import.meta.env.DEV ? (
              <span className="mt-1 block text-[11px] text-muted">{error.message}</span>
            ) : null}
          </p>
        ) : status === 'loading' ? (
          <p className="py-[22px] text-center text-[13px] text-muted">Loading today’s trips…</p>
        ) : entries.length === 0 ? (
          <p className="py-[22px] text-center text-[13px] text-muted">
            No trips yet. Tap a number, then Add.
          </p>
        ) : (
          entries.map((entry) => {
            const meta = CATEGORY_META[entry.category];
            return (
              <div
                key={entry.id}
                className="row-enter flex items-center gap-[11px] border-b border-line px-1 py-[11px]"
              >
                <button
                  type="button"
                  onClick={() => setEditingId(entry.id)}
                  aria-label={`Edit ${meta.label} of ${formatGBP(entry.amount)}`}
                  className="flex flex-1 items-center gap-[11px] rounded-lg text-left transition-colors active:bg-panel-2"
                >
                  <span
                    className="h-[9px] w-[9px] shrink-0 rounded-full"
                    style={{ background: accentVar(meta.accent) }}
                    aria-hidden="true"
                  />
                  <span>
                    <span className="block text-[14px] font-semibold text-ink">{meta.label}</span>
                    <span className="mono block text-[11.5px] font-medium text-muted">
                      {formatTime(entry.createdAt)}
                    </span>
                  </span>
                  <span className="mono ml-auto text-[15px] font-bold text-ink">
                    {formatGBP(entry.amount)}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => removeTrip(entry.id)}
                  aria-label={`Delete ${meta.label} of ${formatGBP(entry.amount)}`}
                  className="rounded-lg px-1.5 py-0.5 text-[19px] leading-none text-muted transition-colors hover:bg-[color-mix(in_srgb,var(--color-red)_10%,transparent)] hover:text-red"
                >
                  ✕
                </button>
              </div>
            );
          })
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
