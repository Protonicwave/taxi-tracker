import { useMemo } from 'react';
import { useTransactions } from '@/data/transactions';
import { SettingsGear } from '@/features/settings/SettingsGear';
import { SyncIndicator } from '@/features/trips/SyncIndicator';
import { toISODate } from '@/lib/date';
import { StatsCalendar } from './StatsCalendar';

/**
 * The Stats tab: one zoomable calendar of the driver's days, shaded at his own
 * quartiles over the last 90 worked days (see `calendarSelection`). Reads live
 * from Firestore and runs all maths as pure, memoised functions over fare
 * income only. Settings (and sign out) live behind this header's gear,
 * mirroring Today.
 */
export function StatsScreen() {
  const { transactions, status, fromCache, pendingWrites, error } = useTransactions();

  // A stable "today" so the calendar and its memoisation don't drift per render.
  const today = useMemo(() => toISODate(new Date()), []);

  return (
    <>
      <header className="flex items-center justify-between px-0.5 pt-2 pb-3">
        {/* One compact row — the old "Earnings overview" sub-line is retired;
            the hero below now says what the screen is about. */}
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
