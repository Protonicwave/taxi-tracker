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
import { Button } from '@/ui/Button';
import { Keypad, type KeypadKey } from '@/ui/Keypad';
import { Meter } from '@/ui/Meter';
import { Segmented } from '@/ui/Segmented';
import { useShowToast } from '@/ui/toast-context';
import { AmountDisplay } from './AmountDisplay';
import { AmountRule } from './AmountRule';
import { amountToInput, applyKey, parseAmount } from './amount';
import { CATEGORY_OPTIONS } from './categoryOptions';
import { readLastMethod, writeLastMethod } from './lastMethod';
import { PaymentToggle } from './PaymentToggle';
import { QuickFares } from './QuickFares';
import { SyncIndicator } from './SyncIndicator';
import { selectTodayEntries } from './todaySelection';
import { TripEditSheet, type FareChanges } from './TripEditSheet';
import { TripsSheet } from './TripsSheet';

/**
 * The Today tab: the driver's daily logging loop. Reads live from Firestore
 * through the data layer, projects out today's fares, and writes optimistically.
 *
 * Feedback is driven off the live subscription, not off awaiting a mutation:
 * a new row appears the instant the local cache updates (even offline), so the
 * toast fires immediately and a rejected write — the only real failure — is
 * caught and surfaced. See the data layer's `addFare` note.
 *
 * The three consequential sounds hang off exactly those points, beside the
 * toasts rather than instead of them: the toast is for when he is looking at
 * the screen, the sound is for when he is not. They are fire-and-forget and
 * gated inside the engine, so nothing here checks a preference or waits on a
 * noise (see `lib/sfx.ts`).
 */
export function TodayScreen() {
  const { transactions, status, fromCache, pendingWrites, error } = useTransactions();
  // Defaults arrive immediately while the shared doc loads, so the chips
  // render at once with no layout shift when the stored presets land.
  const { amounts: quickFares } = useQuickFares();

  // The working day, not the calendar day: past midnight and before the
  // boundary the screen is still counting — and still logging to — the night
  // before. The clock is live, so a phone left open across the boundary rolls
  // over instead of quietly filing fares under the finished shift.
  const { boundaryMinutes } = useDayBoundary();
  const { day: shiftDay, night } = useShiftNow(boundaryMinutes);
  const shiftDayDate = useMemo(() => parseISODate(shiftDay), [shiftDay]);
  const { entries, total, tripCount } = useMemo(
    () => selectTodayEntries(transactions, shiftDay),
    [transactions, shiftDay],
  );

  // What the driver's own money is called on screen. If it is going to Friday,
  // the hero and the trips sheet say Friday; outside the night window nothing
  // changes and it is plain "Today".
  const dayLabel = night ? formatWeekday(shiftDayDate) : 'Today';

  const [category, setCategory] = useState<FareCategory>('standard_fare');
  const [amount, setAmount] = useState('');
  // The payment method is sticky: it opens on the last method used and is
  // written back on every change, so a normal day needs no taps. Add clears
  // the amount but never the method.
  const [method, setMethodState] = useState<PaymentMethod>(readLastMethod);
  // The rack focus is about everything the pressed key is *not*: the other keys
  // and the quick fares, which are a sibling of the keypad rather than a child
  // of it. So the flag lives on the tray they share, and this screen owns it,
  // because this screen is what renders that tray. The pad only reports.
  //
  // It is a class written by hand and NOT state, deliberately (2026-07-28). As
  // state it re-rendered this entire screen twice per digit — header, hero,
  // segmented control, keypad, chips, the lot — to set one class on one div, and
  // it landed mid-press every time. Nothing else reads it and nothing derives
  // from it, so React holding it bought nothing at all.
  const trayRef = useRef<HTMLDivElement | null>(null);
  const setPadBusy = useCallback((busy: boolean) => {
    trayRef.current?.classList.toggle('is-busy', busy);
  }, []);

  // Stable, so the memoised pad is not rebuilt by the amount changing under it.
  // The functional update is what makes that possible: this needs no deps
  // because it never reads the current amount, it asks for it.
  const pressKey = useCallback((key: KeypadKey) => {
    setAmount((current) => applyKey(current, key));
  }, []);
  // The day's trip list lives behind the hero, in a bottom sheet.
  const [tripsOpen, setTripsOpen] = useState(false);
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
      // The only sound in the app that prevents a real loss of money. At this
      // moment he is pulling away from a kerb, so a toast he never sees means
      // he believes a fare is recorded when it is not. One line here covers a
      // rejected add, edit and delete alike — this is where they all land.
      playSound('failed');
    });
  };

  // Set the method and remember it for next launch (sticky across relaunches).
  const setMethod = (next: PaymentMethod) => {
    setMethodState(next);
    writeLastMethod(next);
  };

  const addTrip = () => {
    const value = parseAmount(amount);
    if (value === null) return;
    // Clear only the amount; the method stays put so the next fare inherits it.
    setAmount('');
    persist(
      addFare({ date: shiftDay, amount: value, category, paymentMethod: method }),
      'Could not save trip',
    );
    show('Trip added');
    // Said out loud at the point of action, on exactly the rule the toast
    // already follows: not when the promise resolves, because offline it never
    // settles and the fare is saved all the same. A rejection arriving later
    // adds the failure sound on top; it cannot retract this one, just as it
    // cannot retract the toast.
    playSound('saved');
    // Flash the button green with a tick at the point of action, then reset.
    setJustAdded(true);
    clearTimeout(successTimer.current);
    successTimer.current = setTimeout(() => setJustAdded(false), 900);
  };

  const saveEdit = (id: string, changes: FareChanges) => {
    setEditingId(null);
    persist(editFare(id, changes), 'Could not save changes');
    show('Trip updated');
    // Deliberately silent: an edit is a correction he is looking straight at,
    // not a new consequence. It only makes a noise if it is rejected.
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
    // Both delete routes — the trips sheet and the edit sheet — meet here, so
    // one line covers them and an accidental delete announces itself.
    playSound('deleted');
  };

  const canAdd = parseAmount(amount) !== null;
  const accent = accentVar(CATEGORY_META[category].accent);

  return (
    <>
      <header className="flex items-center justify-between px-0.5 pt-1 pb-2">
        {/* The header names the shift day, so the figure on screen and the day
            it is saved under always agree. In the night window the small line
            becomes the night marker in the same slot: only the colour, weight
            and tracking change, and the moon rides inside the existing line
            box, so it adds no height. Both variants are utilities rather than
            a component class — a `.night` class would lose to `text-muted`. */}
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

      {/* Flexes to fill the frame's leftover height (the tray inside soaks it
          up, keeping the key cells near-square); its content minimum — chiefly
          the tray's 250px floor — is what trips the frame's scroll guard on
          very short viewports. */}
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

        {/* Three columns keep the amount optically centred while the sticky
            method toggle rides in the right cell (zero added height). */}
        <div className="mt-2.5 mb-1 grid grid-cols-[1fr_auto_1fr] items-center">
          <AmountDisplay value={amount} className="col-start-2" />
          <div className="col-start-3 justify-self-end">
            <PaymentToggle value={method} onChange={setMethod} />
          </div>
        </div>
        <AmountRule value={amount} category={category} />

        {/* The card-machine: digit grid and quick-fare column on one recessed tray. */}
        {/* `is-busy` is added and removed on this node by hand — see `setPadBusy`
            — so this className has to stay constant. Give it anything that
            varies per render and the next render will wipe the rack focus
            mid-press. */}
        <div ref={trayRef} className="keypad-tray console-tray">
          <Keypad onKey={pressKey} accent={accent} onBusyChange={setPadBusy} />
          <QuickFares
            amounts={quickFares}
            value={amount}
            accent={accent}
            onPick={(preset) => setAmount(amountToInput(preset))}
          />
        </div>

        <Button
          className={cn('mt-2.5', justAdded && 'add-button-ok')}
          disabled={!canAdd && !justAdded}
          onClick={addTrip}
        >
          {justAdded ? '✓ Added' : 'Add trip'}
        </Button>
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
