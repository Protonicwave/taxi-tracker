import { useEffect, useState } from 'react';
import { CATEGORY_META, FARE_CATEGORIES } from '@/domain/category';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { formatGBP } from '@/lib/currency';
import { useCountUp } from '@/ui/useCountUp';
import type { CategoryShare, LedgerRow, StatsSummary } from './statsSelection';

/**
 * The earnings breakdown: one stacked-bar row per sub-period, the exact pounds
 * total leading each row, a legend-and-totals line, and — on the year grain — a
 * "shape of the year" sparkline. Each bar's length is the sub-period's takings
 * (relative to the period's peak) and its split is Standard (amber) / School run
 * (teal), drawn from Phase 1's per-sub-period `byCategory` figures. Replaces the
 * old spreadsheet table and the separate "Where it came from" category card, so
 * one chart does both jobs while keeping every exact figure.
 */
export function StatsLedger({ stats }: { stats: StatsSummary }) {
  return (
    <section className="stats-ledger mt-3 mb-4 px-4 py-[15px]">
      <div className="mb-1">
        <h4 className="text-[13.5px] font-bold tracking-[-0.01em] text-ink">{stats.ledgerTitle}</h4>
        <p className="mt-0.5 text-[11.5px] font-semibold text-muted">{stats.ledgerSubtitle}</p>
      </div>

      <Legend categories={stats.categories} />

      {stats.period === 'year' ? <Sparkline rows={stats.rows} /> : null}

      {/* Remount per period so the bars re-grow from zero on each change. */}
      <LedgerRows key={`${stats.period}:${String(stats.offset)}`} rows={stats.rows} />

      <Footer trips={stats.trips} total={stats.total} />
    </section>
  );
}

/** Legend + whole-period split totals in one line (doubles as the colour key). */
function Legend({ categories }: { categories: readonly CategoryShare[] }) {
  return (
    <div className="stats-catkey">
      {categories.map((share) => {
        const meta = CATEGORY_META[share.category];
        return (
          <span key={share.category} className="kk">
            <span className="kd" style={{ background: accentVar(meta.accent) }} aria-hidden="true" />
            {meta.label} <b className="mono">{formatGBP(share.amount)}</b>{' '}
            <span className="kp">{share.percent.toFixed(0)}%</span>
          </span>
        );
      })}
    </div>
  );
}

/** The stacked-bar rows. Bars grow to length on mount; instant under reduced motion. */
function LedgerRows({ rows }: { rows: readonly LedgerRow[] }) {
  const [grown, setGrown] = useState(() => prefersReducedMotion());

  useEffect(() => {
    if (grown) return;
    const id = requestAnimationFrame(() => setGrown(true));
    return () => cancelAnimationFrame(id);
  }, [grown]);

  const max = rows.reduce((peak, row) => Math.max(peak, row.amount), 0);
  const peakIndex = max > 0 ? rows.findIndex((row) => row.amount === max) : -1;

  return (
    <div className="stats-lrows">
      {rows.map((row, index) => (
        <LedgerRowView
          key={row.label}
          row={row}
          isPeak={index === peakIndex}
          max={max || 1}
          grown={grown}
        />
      ))}
    </div>
  );
}

function LedgerRowView({
  row,
  isPeak,
  max,
  grown,
}: {
  row: LedgerRow;
  isPeak: boolean;
  max: number;
  grown: boolean;
}) {
  const off = row.trips === 0;
  const fillWidth = grown ? (row.amount / max) * 100 : 0;

  return (
    <div className={cn('stats-lrow', isPeak && 'best', off && 'off')}>
      <div className="stats-ltop">
        <span className="stats-llabel">
          {row.label}
          {isPeak ? <span className="stats-lpk">peak</span> : null}
          <span className="stats-ltrips"> · {off ? 'Day off' : plural(row.trips, 'trip')}</span>
        </span>
        <span className="stats-lamt mono">{formatGBP(row.amount)}</span>
      </div>
      <div className="stats-strack">
        {off ? null : (
          <div className="stats-sfill" style={{ width: `${String(fillWidth)}%` }}>
            {/* The first fare category fills the bar; the rest are fixed-width
                segments on the right, each with a minimum visible width (see
                `.seg-sch`) so a small category never vanishes. */}
            {FARE_CATEGORIES.map((category, index) => {
              const amount = row.byCategory[category];
              const background = accentVar(CATEGORY_META[category].accent);
              if (index === 0) {
                return <span key={category} className="seg" style={{ background }} />;
              }
              if (amount <= 0) return null;
              const percent = row.amount > 0 ? (amount / row.amount) * 100 : 0;
              return (
                <span
                  key={category}
                  className="seg seg-sch"
                  style={{ width: `${String(percent)}%`, background }}
                />
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

/** Year-only trend: an amber area-and-line "shape of the year", peak marked. */
function Sparkline({ rows }: { rows: readonly LedgerRow[] }) {
  const values = rows.map((row) => row.amount);
  if (values.length < 2) return null;

  const min = Math.min(...values);
  const max = Math.max(...values);
  const count = values.length;
  const width = 320;
  const height = 44;
  const pad = 4;
  const x = (index: number) => pad + (width - 2 * pad) * (index / (count - 1));
  const y = (value: number) => pad + (height - 2 * pad) * (1 - (value - min) / (max - min || 1));

  const line = values
    .map((value, index) => `${index ? 'L' : 'M'}${x(index).toFixed(1)} ${y(value).toFixed(1)}`)
    .join(' ');
  const area = `${line} L${x(count - 1).toFixed(1)} ${String(height)} L${x(0).toFixed(1)} ${String(height)} Z`;
  const peakIndex = values.indexOf(max);

  return (
    <div className="stats-spark">
      <svg viewBox={`0 0 ${String(width)} ${String(height)}`} preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <linearGradient id="stats-spark-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--color-amber)" stopOpacity="0.22" />
            <stop offset="1" stopColor="var(--color-amber)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#stats-spark-grad)" />
        <path
          d={line}
          fill="none"
          stroke="var(--color-amber)"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
        <circle
          cx={x(peakIndex).toFixed(1)}
          cy={y(max).toFixed(1)}
          r="3.4"
          fill="var(--color-amber)"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      <div className="cap">Shape of the year · peak in {rows[peakIndex]?.label ?? '—'}</div>
    </div>
  );
}

/** A clean summary line (the period total), counting up on change like the hero. */
function Footer({ trips, total }: { trips: number; total: number }) {
  const amount = formatGBP(useCountUp(total));
  const count = Math.round(useCountUp(trips));
  return (
    <div className="stats-btotal">
      <span>
        <span className="tlabel">Total</span>
        <span className="tsub">{plural(count, 'trip')}</span>
      </span>
      <span className="tamt mono">{amount}</span>
    </div>
  );
}

function plural(count: number, noun: string): string {
  return `${count.toLocaleString('en-GB')} ${noun}${count === 1 ? '' : 's'}`;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}
