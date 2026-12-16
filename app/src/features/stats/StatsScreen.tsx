import { useDayBoundary } from '@/data/day-boundary';
import { useTransactions } from '@/data/transactions';
import { SettingsGear } from '@/features/settings/SettingsGear';
import { SyncIndicator } from '@/features/trips/SyncIndicator';
import { useShiftNow } from '@/lib/useShiftNow';
import { StatsCalendar } from './StatsCalendar';

/** The Stats tab: a zoomable calendar of fare income. */
export function StatsScreen() {
  const { transactions, status, fromCache, pendingWrites, error } = useTransactions();

  // The working day, using the same clock as the Today tab so the two agree.
  // Between midnight and the day boundary, the new calendar date reads as
  // future. `today` is a string that only changes at a boundary crossing, so
  // the calendar's memoisation holds.
  const { boundaryMinutes } = useDayBoundary();
  const { day: today } = useShiftNow(boundaryMinutes);

  return (
    <>
      <header className="flex items-center justify-between px-0.5 pt-2 pb-3">
        <div className="text-[14px] font-[650] text-ink">Statistics</div>
        <div className="flex items-center gap-1.5">
          <SyncIndicator status={status} fromCache={fromCache} pendingWrites={pendingWrites} />
          <SettingsGear />
        </div>
      </header>

      {/* `my-auto` centres the waiting states in the frame's leftover height. */}
      {status === 'error' ? (
        <p className="my-auto py-[22px] text-center text-[13px] text-ink-2">
          Can’t load your figures right now. Check your connection — it will retry automatically.
          {error && import.meta.env.DEV ? (
            <span className="mt-1 block text-[11px] text-muted">{error.message}</span>
          ) : null}
        </p>
      ) : status === 'loading' ? (
        <p className="my-auto py-[22px] text-center text-[13px] text-muted">
          Working out your figures…
        </p>
      ) : (
        <StatsCalendar transactions={transactions} today={today} />
      )}
    </>
  );
}
