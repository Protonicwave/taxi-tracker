import { useContext, useMemo, useState } from 'react';
import { useTransactions } from '@/data/transactions';
import { SettingsGear } from '@/features/settings/SettingsGear';
import { SyncIndicator } from '@/features/trips/SyncIndicator';
import { cn } from '@/lib/cn';
import { formatAmount, formatGBPWhole } from '@/lib/currency';
import { formatDayShort, parseISODate, toISODate } from '@/lib/date';
import { RevealContext } from '@/ui/reveal-context';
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
 * memoised functions over fare income only. Settings (and sign out) live
 * behind this header's gear, mirroring Today.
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
          <SettingsGear />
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
  const bestDayLabel = stats.bestDay.date ? formatDayShort(parseISODate(stats.bestDay.date)) : '—';

  return (
    <>
      <TakingsHero
        total={stats.total}
        comparison={stats.comparison}
        comparisonLabel={stats.comparisonLabel}
      />

      <div className="mt-3 grid grid-cols-3 gap-2.5">
        <Kpi label="Trips" value={stats.trips} format={formatCount} revealKey="stats-trips" />
        <Kpi
          label="Avg / day"
          value={stats.avgPerDay}
          format={formatGBPWhole}
          revealKey="stats-avg"
        />
        <Kpi
          label="Best day"
          value={stats.bestDay.amount}
          format={formatGBPWhole}
          caption={bestDayLabel}
          revealKey="stats-best"
        />
      </div>

      <StatsLedger stats={stats} />
    </>
  );
}

/** The Stats total's reveal key: counts up once the first time Stats is opened. */
const HERO_REVEAL_KEY = 'stats-total';

/**
 * The calm amber money-hero: a static "Total takings" label, the period total in
 * amber, and the comparison chip beneath. A quieter sibling of the live Today
 * Meter — a static glow, no breathing. The first time Stats is opened the figure
 * counts up from 0, the card settles once (no glow bloom), and the chip fades in;
 * thereafter it shows the total straight away and only ticks on a period change.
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
  const revealStore = useContext(RevealContext);

  // Whether THIS mount owes the reveal, captured once before the hook marks the
  // key. The Stats body only mounts with ready data, so the reveal fires on
  // first open; a tab switch back remounts with the key already recorded, so the
  // card simply rests — no settle, no chip fade, no replay.
  const [owesReveal] = useState(() => revealStore !== null && !revealStore.has(HERO_REVEAL_KEY));

  const display = formatAmount(useCountUp(total, { key: HERO_REVEAL_KEY, enabled: true }));
  return (
    <section
      className={cn(
        'stats-hero relative mt-3.5 overflow-hidden rounded-[var(--radius-meter)] px-[22px] pt-5 pb-[18px] text-center',
        owesReveal && 'arrive',
      )}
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
      <div className={cn('relative mt-3.5 flex justify-center', owesReveal && 'stats-cmp-reveal')}>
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
  revealKey,
}: {
  label: string;
  value: number;
  format: (value: number) => string;
  caption?: string;
  /** Per-tile reveal key so the tile counts up once, alongside the hero. */
  revealKey: string;
}) {
  const display = format(useCountUp(value, { key: revealKey, enabled: true }));
  return (
    <div className="kpi-tile px-[11px] pt-3 pb-[13px]">
      <p className="text-[10px] font-extrabold tracking-[0.1em] text-muted uppercase">{label}</p>
      <p className="mono mt-[5px] text-[19px] font-extrabold tracking-[-0.02em] text-ink">
        {display}
      </p>
      {caption ? (
        <p className="mt-[3px] text-[10.5px] font-semibold text-muted">{caption}</p>
      ) : null}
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
