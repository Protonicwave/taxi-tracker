import { useMemo, useState } from 'react';
import { useTransactions } from '@/data/transactions';
import { AccountMenu } from '@/features/auth/AccountMenu';
import { SyncIndicator } from '@/features/trips/SyncIndicator';
import { cn } from '@/lib/cn';
import { formatAmount, formatGBPWhole } from '@/lib/currency';
import { formatDayShort, parseISODate, toISODate } from '@/lib/date';
import { Segmented } from '@/ui/Segmented';
import { useCountUp } from '@/ui/useCountUp';
import { PeriodNav } from './PeriodNav';
import { PERIOD_LABEL, PERIOD_OPTIONS } from './periodOptions';
import { StatsLedger } from './StatsLedger';
import { computeBounds, computeStats, type StatsPeriod, type StatsSummary } from './statsSelection';

/**
 * The Stats tab: weekly, monthly and yearly takings as an amber money-hero, stat
 * tiles and a stacked-bar ledger split by fare type, with a comparison against
 * the previous period. Reads live from Firestore and runs all maths as pure,
 * memoised functions over fare income only. Sign-out lives in this header's
 * account menu, mirroring Today.
 */
export function StatsScreen({ initialPeriod = 'week' }: { initialPeriod?: StatsPeriod } = {}) {
  const { transactions, status, fromCache, pendingWrites, error } = useTransactions();
  const [period, setPeriod] = useState<StatsPeriod>(initialPeriod);
  const [offset, setOffset] = useState(0);

  // A stable "today" so the calendar windows and memoisation don't drift per render.
  const today = useMemo(() => toISODate(new Date()), []);
  const stats = useMemo(
    () => computeStats(transactions, period, { offset, today }),
    [transactions, period, offset, today],
  );
  const bounds = useMemo(
    () => computeBounds(transactions, period, today),
    [transactions, period, today],
  );

  // Switching grain always snaps back to the current period.
  const changePeriod = (next: StatsPeriod) => {
    setPeriod(next);
    setOffset(0);
  };

  // Offset 0 reads as "This week/month/year"; any past period names itself.
  const stepLabel = offset === 0 ? PERIOD_LABEL[period] : stats.ledgerTitle;

  return (
    <>
      <header className="flex items-center justify-between px-0.5 pt-2 pb-3">
        <div className="text-[14px] font-[650] text-ink">
          Statistics
          <small className="mt-px block text-[11px] font-semibold tracking-[0.02em] text-muted">
            Earnings overview
          </small>
        </div>
        <div className="flex items-center gap-1.5">
          <SyncIndicator status={status} fromCache={fromCache} pendingWrites={pendingWrites} />
          <AccountMenu />
        </div>
      </header>

      <div className="mt-0.5">
        <Segmented
          ariaLabel="Stats period"
          options={PERIOD_OPTIONS}
          value={period}
          onChange={changePeriod}
        />
      </div>

      {status === 'error' ? (
        <p className="py-[22px] text-center text-[13px] text-ink-2">
          Can’t load your figures right now. Check your connection — it will retry automatically.
          {error && import.meta.env.DEV ? (
            <span className="mt-1 block text-[11px] text-muted">{error.message}</span>
          ) : null}
        </p>
      ) : status === 'loading' ? (
        <p className="py-[22px] text-center text-[13px] text-muted">Working out your figures…</p>
      ) : (
        <>
          <PeriodNav
            period={period}
            offset={offset}
            label={stepLabel}
            maxOffset={bounds.maxOffset}
            periodsWithData={bounds.periodsWithData}
            today={today}
            transactions={transactions}
            onOffsetChange={setOffset}
          />
          <StatsBody stats={stats} />
        </>
      )}
    </>
  );
}

function StatsBody({ stats }: { stats: StatsSummary }) {
  const bestDayLabel = stats.bestDay.date
    ? formatDayShort(parseISODate(stats.bestDay.date))
    : '—';

  return (
    <>
      <TakingsHero
        total={stats.total}
        comparison={stats.comparison}
        comparisonLabel={stats.comparisonLabel}
      />

      <div className="mt-3 grid grid-cols-3 gap-2.5">
        <Kpi label="Trips" value={stats.trips} format={formatCount} />
        <Kpi label="Avg / day" value={stats.avgPerDay} format={formatGBPWhole} />
        <Kpi
          label="Best day"
          value={stats.bestDay.amount}
          format={formatGBPWhole}
          caption={bestDayLabel}
        />
      </div>

      <StatsLedger stats={stats} />
    </>
  );
}

/**
 * The calm amber money-hero: a static "Total takings" label, the period total in
 * amber counting up on change, and the comparison chip beneath. A quieter
 * sibling of the live Today Meter — a static glow, no breathing.
 */
function TakingsHero({
  total,
  comparison,
  comparisonLabel,
}: {
  total: number;
  comparison: number | null;
  comparisonLabel: string;
}) {
  const display = formatAmount(useCountUp(total));
  return (
    <section
      className="stats-hero relative mt-3.5 overflow-hidden rounded-[var(--radius-meter)] px-[22px] pt-5 pb-[18px] text-center"
      aria-label="Total takings"
    >
      <div className="stats-hero-glow" aria-hidden="true" />
      <p className="relative text-[11px] font-extrabold tracking-[0.18em] text-amber uppercase">
        Total takings
      </p>
      <div className="mono relative mt-2.5 text-[50px] leading-none font-bold tracking-[-0.015em] text-amber">
        <span className="stats-hero-symbol mr-[3px] text-[26px]">£</span>
        {display}
      </div>
      <div className="relative mt-3.5 flex justify-center">
        <Comparison value={comparison} label={comparisonLabel} />
      </div>
    </section>
  );
}

/** Trip counts: a plain grouped integer, e.g. 1859 -> "1,859". */
function formatCount(value: number): string {
  return Math.round(value).toLocaleString('en-GB');
}

function Kpi({
  label,
  value,
  format,
  caption,
}: {
  label: string;
  value: number;
  format: (value: number) => string;
  caption?: string;
}) {
  const display = format(useCountUp(value));
  return (
    <div className="kpi-tile px-[11px] pt-3 pb-[13px]">
      <p className="text-[10px] font-extrabold tracking-[0.1em] text-muted uppercase">{label}</p>
      <p className="mono mt-[5px] text-[19px] font-extrabold tracking-[-0.02em] text-ink">
        {display}
      </p>
      {caption ? <p className="mt-[3px] text-[10.5px] font-semibold text-muted">{caption}</p> : null}
    </div>
  );
}

function Comparison({ value, label }: { value: number | null; label: string }) {
  if (value === null) {
    return <span className="stats-cmp stats-cmp-flat">— no prior data</span>;
  }
  const up = value >= 0;
  return (
    <span className={cn('stats-cmp', up ? 'stats-cmp-up' : 'stats-cmp-down')}>
      {up ? '▲' : '▼'} {Math.abs(value).toFixed(0)}% vs {label}
    </span>
  );
}
