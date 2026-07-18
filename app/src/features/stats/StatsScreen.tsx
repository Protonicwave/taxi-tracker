import { useMemo, useState } from 'react';
import { useTransactions } from '@/data/transactions';
import { CATEGORY_META } from '@/domain/category';
import { AccountMenu } from '@/features/auth/AccountMenu';
import { SyncIndicator } from '@/features/trips/SyncIndicator';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { formatGBP, formatGBPWhole } from '@/lib/currency';
import { formatDayShort, parseISODate } from '@/lib/date';
import { Ledger } from '@/ui/Ledger';
import { Segmented } from '@/ui/Segmented';
import { PERIOD_LABEL, PERIOD_OPTIONS } from './periodOptions';
import { computeStats, type CategoryShare, type StatsPeriod, type StatsSummary } from './statsSelection';

/**
 * The Stats tab: weekly, monthly and yearly takings as figures and a ledger
 * table (no charts), with a comparison against the previous period. Reads live
 * from Firestore and runs all maths as pure, memoised functions over fare
 * income only. Sign-out lives in this header's account menu, mirroring Today.
 */
export function StatsScreen({ initialPeriod = 'week' }: { initialPeriod?: StatsPeriod } = {}) {
  const { transactions, status, fromCache, pendingWrites, error } = useTransactions();
  const [period, setPeriod] = useState<StatsPeriod>(initialPeriod);

  const stats = useMemo(() => computeStats(transactions, period), [transactions, period]);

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

      <div className="mt-0.5 mb-4">
        <Segmented
          ariaLabel="Stats period"
          options={PERIOD_OPTIONS}
          value={period}
          onChange={setPeriod}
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
        <StatsBody stats={stats} />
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
      <section className="mb-4 rounded-[var(--radius-tile)] border border-line bg-panel p-[14px]">
        <p className="text-[11px] font-bold tracking-[0.1em] text-muted uppercase">
          {PERIOD_LABEL[stats.period]} · total takings
        </p>
        <p className="mono mt-1.5 text-[36px] font-bold tracking-[-0.02em] text-ink">
          {formatGBP(stats.total)}
        </p>
        <div className="mt-[9px]">
          <Comparison value={stats.comparison} label={stats.comparisonLabel} />
        </div>
      </section>

      <div className="mb-4 grid grid-cols-3 gap-2.5">
        <Kpi label="Trips" value={String(stats.trips)} />
        <Kpi label="Avg / day" value={formatGBPWhole(stats.avgPerDay)} />
        <Kpi label="Best day" value={formatGBPWhole(stats.bestDay.amount)} caption={bestDayLabel} />
      </div>

      <section className="mb-4 rounded-[var(--radius-tile)] border border-line bg-panel px-[14px] pt-4 pb-2">
        <h4 className="mb-0.5 text-[13.5px] font-bold text-ink">{stats.ledgerTitle}</h4>
        <p className="mb-3 text-[11.5px] font-semibold text-muted">{stats.ledgerSubtitle}</p>
        <Ledger
          rows={stats.rows}
          totalTrips={stats.trips}
          totalAmount={stats.total}
        />
      </section>

      <section className="mb-4 rounded-[var(--radius-tile)] border border-line bg-panel px-[14px] py-1.5">
        {stats.categories.map((share, index) => (
          <CategoryRow
            key={share.category}
            share={share}
            divided={index < stats.categories.length - 1}
          />
        ))}
      </section>
    </>
  );
}

function Kpi({ label, value, caption }: { label: string; value: string; caption?: string }) {
  return (
    <div className="rounded-[var(--radius-tile)] border border-line bg-panel px-[11px] pt-3 pb-[13px]">
      <p className="text-[10px] font-bold tracking-[0.1em] text-muted uppercase">{label}</p>
      <p className="mono mt-[5px] text-[19px] font-bold tracking-[-0.02em] text-ink">{value}</p>
      {caption ? <p className="mt-[3px] text-[10.5px] font-semibold text-muted">{caption}</p> : null}
    </div>
  );
}

function Comparison({ value, label }: { value: number | null; label: string }) {
  const base = 'inline-flex items-center gap-[5px] rounded-full px-2.5 py-1 text-[12px] font-bold';
  if (value === null) {
    return <span className={cn(base, 'bg-panel-2 text-ink-2')}>— no prior data</span>;
  }
  const up = value >= 0;
  return (
    <span
      className={cn(
        base,
        up
          ? 'bg-[color-mix(in_srgb,var(--color-green)_13%,transparent)] text-green'
          : 'bg-[color-mix(in_srgb,var(--color-red)_13%,transparent)] text-red',
      )}
    >
      {up ? '▲' : '▼'} {Math.abs(value).toFixed(0)}% vs {label}
    </span>
  );
}

function CategoryRow({ share, divided }: { share: CategoryShare; divided: boolean }) {
  const meta = CATEGORY_META[share.category];
  return (
    <div className={cn('flex items-center gap-[11px] py-3', divided && 'border-b border-line')}>
      <span
        className="h-[11px] w-[11px] shrink-0 rounded-[3px]"
        style={{ background: accentVar(meta.accent) }}
        aria-hidden="true"
      />
      <div>
        <div className="text-[14px] font-semibold text-ink">{meta.label}</div>
        <div className="mt-px text-[11.5px] font-medium text-muted">
          {share.percent.toFixed(0)}% of takings
        </div>
      </div>
      <span className="mono ml-auto text-[15px] font-bold text-ink">{formatGBP(share.amount)}</span>
    </div>
  );
}
