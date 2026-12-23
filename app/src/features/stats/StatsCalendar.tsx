import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { CATEGORY_META, FARE_CATEGORIES } from '@/domain/category';
import type { Transaction } from '@/domain/transaction';
import { TripEditSheet } from '@/features/trips/TripEditSheet';
import { selectTodayEntries } from '@/features/trips/todaySelection';
import { useTripEditing } from '@/features/trips/useTripEditing';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { formatAmount, formatGBP, formatGBPWhole } from '@/lib/currency';
import {
  formatDayMonth,
  formatMonthLong,
  formatMonthShort,
  formatMonthYear,
  formatTime,
  formatWeekday,
  formatWeekdayDay,
  parseISODate,
  toISODate,
} from '@/lib/date';
import { useCountUp } from '@/ui/useCountUp';
import { MonthGrid } from './MonthGrid';
import { PaymentSheet } from './PaymentSheet';
import { PaymentSplitStrip } from './PaymentSplitStrip';
import { WeekBody } from './WeekBody';
import {
  computeCalendar,
  summariseDay,
  summariseMonth,
  summarisePaymentSplit,
  summariseYear,
  type CalendarData,
  type CalendarDaySummary,
  type CalendarYearMonth,
  type CalendarYearSummary,
} from './calendarSelection';
import {
  computeWeekBounds,
  computeWeekIndex,
  summariseMonthWeeks,
  summariseUsualWeek,
  summariseWeek,
  type CalendarWeekIndex,
} from './weekSelection';

// One hero and one payment strip are rendered across every zoom level and
// re-targeted in place, so zooming never remounts them or reshapes the
// screen. Only the day level's fare list scrolls, inside the stage.

type CalendarView =
  | { readonly level: 'year'; readonly year: number }
  | { readonly level: 'month'; readonly year: number; readonly month: number }
  /** Keyed by the week's Monday. */
  | { readonly level: 'week'; readonly weekStart: string }
  | { readonly level: 'day'; readonly date: string };

/** Calendar arithmetic, so it is safe across British Summer Time changes. */
function shiftDay(date: string, delta: number): string {
  const day = parseISODate(date);
  day.setDate(day.getDate() + delta);
  return toISODate(day);
}

/** The last date of a 1-based month. */
function monthEnd(year: number, month: number): string {
  const last = new Date(year, month, 0).getDate();
  return `${String(year)}-${String(month).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
}

/** `20 to 26 Jul`, or `29 Jun to 5 Jul` when the week straddles a month. */
function formatWeekRange(weekStart: string, weekEnd: string): string {
  const from = parseISODate(weekStart);
  const to = parseISODate(weekEnd);
  const lead =
    weekStart.slice(0, 7) === weekEnd.slice(0, 7)
      ? String(from.getDate())
      : `${String(from.getDate())} ${formatMonthShort(from)}`;
  return `${lead} to ${String(to.getDate())} ${formatMonthShort(to)}`;
}

export function StatsCalendar({
  transactions,
  today,
}: {
  transactions: readonly Transaction[];
  /** The working day as `YYYY-MM-DD`, stable across renders. */
  today: string;
}) {
  const calendar = useMemo(() => computeCalendar(transactions, today), [transactions, today]);

  const weekIndex = useMemo(() => computeWeekIndex(calendar), [calendar]);

  const [view, setView] = useState<CalendarView>(() => ({
    level: 'month',
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
  }));

  const { editingId, setEditingId, justSavedId, saveEdit, removeTrip } = useTripEditing();
  const editingEntry =
    view.level === 'day' && editingId !== null
      ? selectTodayEntries(transactions, view.date).entries.find((e) => e.id === editingId)
      : undefined;

  const { hero, range, label, body } = useMemo(
    () => buildLevel(calendar, weekIndex, view, setView, justSavedId, setEditingId),
    [calendar, weekIndex, view, justSavedId, setEditingId],
  );

  const split = useMemo(
    () => summarisePaymentSplit(calendar, range.from, range.to),
    [calendar, range.from, range.to],
  );

  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);

  // Rechecked on every render so a live update that removes the answer also
  // closes the sheet rather than leaving it over stale figures. Must match
  // the states in which `PaymentSplitStrip` offers the tap.
  const sheetSplit =
    (split.state === 'covered' || split.state === 'narrowed') && split.recordedTotal > 0
      ? split
      : null;

  return (
    <>
      <CalendarHero {...hero} />
      <PaymentSplitStrip
        split={split}
        onOpen={() => {
          setPaymentSheetOpen(true);
        }}
      />
      {body}
      {view.level === 'day' && editingEntry !== undefined ? (
        <TripEditSheet
          entry={editingEntry}
          day={`${formatWeekday(parseISODate(view.date))} ${formatDayMonth(parseISODate(view.date))}`}
          onSave={(changes) => {
            saveEdit(editingEntry.id, changes);
          }}
          onDelete={() => {
            removeTrip(editingEntry.id);
          }}
          onClose={() => {
            setEditingId(null);
          }}
        />
      ) : null}
      {paymentSheetOpen && sheetSplit !== null ? (
        <PaymentSheet
          split={sheetSplit}
          periodLabel={label}
          onClose={() => {
            setPaymentSheetOpen(false);
          }}
        />
      ) : null}
    </>
  );
}

interface LevelContent {
  readonly hero: CalendarHeroProps;
  /** The inclusive dates this level covers, for the payment split. */
  readonly range: { readonly from: string; readonly to: string };
  /** The period in prose, for the payment sheet: `2026`, `July 2026`. */
  readonly label: string;
  readonly body: ReactNode;
}

function buildLevel(
  calendar: CalendarData,
  weekIndex: CalendarWeekIndex,
  view: CalendarView,
  setView: (view: CalendarView) => void,
  justSavedId: string | null,
  onEditFare: (id: string) => void,
): LevelContent {
  const { bounds } = calendar;

  if (view.level === 'year') {
    const summary = summariseYear(calendar, view.year);
    return {
      hero: {
        crumbs: [{ label: String(view.year) }],
        total: summary.total,
        sub: (
          <HeroSubLine daysWorked={summary.daysWorked} avgPerWorkedDay={summary.avgPerWorkedDay} />
        ),
        prev: {
          label: 'Previous year',
          disabled: !bounds.hasData || view.year <= bounds.earliestYear,
          onStep: () => {
            setView({ level: 'year', year: view.year - 1 });
          },
        },
        next: {
          label: 'Next year',
          disabled: view.year >= bounds.currentYear,
          onStep: () => {
            setView({ level: 'year', year: view.year + 1 });
          },
        },
      },
      range: { from: `${String(view.year)}-01-01`, to: `${String(view.year)}-12-31` },
      label: String(view.year),
      body: (
        <YearBody
          summary={summary}
          onOpenMonth={(year, month) => {
            setView({ level: 'month', year, month });
          }}
        />
      ),
    };
  }

  if (view.level === 'month') {
    const summary = summariseMonth(calendar, view.year, view.month);
    const monthName = formatMonthLong(parseISODate(`${summary.key}-01`));
    // Months count as one running index so stepping crosses year boundaries.
    const step = (delta: number) => {
      const index = view.year * 12 + (view.month - 1) + delta;
      setView({
        level: 'month',
        year: Math.floor(index / 12),
        month: (((index % 12) + 12) % 12) + 1,
      });
    };
    return {
      hero: {
        crumbs: [
          {
            label: String(view.year),
            go: () => {
              setView({ level: 'year', year: view.year });
            },
          },
          { label: monthName },
        ],
        total: summary.total,
        sub: (
          <HeroSubLine daysWorked={summary.daysWorked} avgPerWorkedDay={summary.avgPerWorkedDay} />
        ),
        prev: {
          label: 'Previous month',
          disabled: !bounds.hasData || summary.key <= bounds.earliestMonth,
          onStep: () => {
            step(-1);
          },
        },
        next: {
          label: 'Next month',
          disabled: summary.key >= bounds.currentMonth,
          onStep: () => {
            step(1);
          },
        },
      },
      range: { from: `${summary.key}-01`, to: monthEnd(view.year, view.month) },
      label: formatMonthYear(parseISODate(`${summary.key}-01`)),
      body: (
        <MonthGrid
          rows={summariseMonthWeeks(calendar, weekIndex, view.year, view.month)}
          monthName={monthName}
          onOpenDay={(date) => {
            setView({ level: 'day', date });
          }}
          onOpenWeek={(weekStart) => {
            setView({ level: 'week', weekStart });
          }}
        />
      ),
    };
  }

  if (view.level === 'week') {
    const summary = summariseWeek(calendar, view.weekStart);
    const weekBounds = computeWeekBounds(calendar);
    const range = formatWeekRange(summary.weekStart, summary.weekEnd);
    // The crumbs use the week's Sunday, so a week straddling two months zooms
    // up to the later one.
    const sunday = parseISODate(summary.weekEnd);
    const year = sunday.getFullYear();
    const month = sunday.getMonth() + 1;
    return {
      hero: {
        crumbs: [
          {
            label: String(year),
            go: () => {
              setView({ level: 'year', year });
            },
          },
          {
            label: formatMonthLong(sunday),
            go: () => {
              setView({ level: 'month', year, month });
            },
          },
          { label: range },
        ],
        total: summary.total,
        sub: (
          <HeroSubLine daysWorked={summary.daysWorked} avgPerWorkedDay={summary.avgPerWorkedDay} />
        ),
        prev: {
          label: 'Previous week',
          disabled: !weekBounds.hasData || summary.weekStart <= weekBounds.earliestWeek,
          onStep: () => {
            setView({ level: 'week', weekStart: shiftDay(summary.weekStart, -7) });
          },
        },
        next: {
          label: 'Next week',
          disabled: summary.weekStart >= weekBounds.currentWeek,
          onStep: () => {
            setView({ level: 'week', weekStart: shiftDay(summary.weekStart, 7) });
          },
        },
      },
      range: { from: summary.weekStart, to: summary.weekEnd },
      label: range,
      body: (
        <WeekBody
          summary={summary}
          scale={calendar.benchmarks.quartiles?.p90 ?? 0}
          usual={summariseUsualWeek(weekIndex, summary.weekStart)}
          today={calendar.today}
          onOpenDay={(date) => {
            setView({ level: 'day', date });
          }}
        />
      ),
    };
  }

  const summary = summariseDay(calendar, view.date);
  const day = parseISODate(view.date);
  const year = Number(view.date.slice(0, 4));
  const month = Number(view.date.slice(5, 7));
  const worked = summary.state === 'worked';
  return {
    hero: {
      crumbs: [
        {
          label: String(year),
          go: () => {
            setView({ level: 'year', year });
          },
        },
        {
          label: formatMonthLong(day),
          go: () => {
            setView({ level: 'month', year, month });
          },
        },
        { label: formatWeekdayDay(day) },
      ],
      total: summary.total,
      sub: (
        <>
          <b>
            {worked
              ? `${String(summary.trips)} ${summary.trips === 1 ? 'trip' : 'trips'}`
              : 'no fares'}
          </b>
          {summary.isToday ? (
            <span className="cal-tag">
              <span aria-hidden="true">●</span> Today
            </span>
          ) : null}
        </>
      ),
      prev: {
        label: 'Previous day',
        disabled: !bounds.hasData || view.date <= bounds.earliestDay,
        onStep: () => {
          setView({ level: 'day', date: shiftDay(view.date, -1) });
        },
      },
      next: {
        label: 'Next day',
        disabled: view.date >= bounds.today,
        onStep: () => {
          setView({ level: 'day', date: shiftDay(view.date, 1) });
        },
      },
    },
    range: { from: view.date, to: view.date },
    label: `${formatWeekdayDay(day)} ${formatMonthShort(day)}`,
    body: <DayBody summary={summary} justSavedId={justSavedId} onEditFare={onEditFare} />,
  };
}

interface CrumbItem {
  readonly label: string;
  /** Zoom up to this level. Absent on the current crumb. */
  readonly go?: () => void;
}

/** The zoom trail, e.g. `2026 › July › Wed 22`. */
function Crumbs({ items }: { items: readonly CrumbItem[] }) {
  return (
    <nav className="cal-crumbs" aria-label="Calendar zoom">
      {items.map((item, index) => {
        const here = index === items.length - 1;
        return (
          <Fragment key={item.label}>
            {index > 0 ? (
              <span className="cal-crumb-sep" aria-hidden="true">
                ›
              </span>
            ) : null}
            <button
              type="button"
              className={cn('cal-crumb', here && 'here')}
              disabled={item.go === undefined}
              aria-current={here ? 'page' : undefined}
              onClick={item.go}
            >
              {item.label}
            </button>
          </Fragment>
        );
      })}
    </nav>
  );
}

/** The count-up's reveal key: the full reveal plays once per app open. */
const REVEAL_KEY = 'stats-hero';

interface HeroStep {
  readonly label: string;
  readonly disabled: boolean;
  readonly onStep: () => void;
}

interface CalendarHeroProps {
  crumbs: readonly CrumbItem[];
  total: number;
  sub: ReactNode;
  prev: HeroStep;
  next: HeroStep;
}

/**
 * Rendered once above every level body, so a zoom never remounts it and the
 * count-up can tick from one level's total to the next.
 */
function CalendarHero({ crumbs, total, sub, prev, next }: CalendarHeroProps) {
  const display = useCountUp(total, { key: REVEAL_KEY, enabled: true });

  // Screen readers hear the final total, not the animating figure.
  const amount = formatAmount(display);
  const dot = amount.indexOf('.');
  const pounds = amount.slice(0, dot);
  const pence = amount.slice(dot);

  return (
    <section className="cal-hero" aria-label="Period total">
      <Crumbs items={crumbs} />
      <div className="cal-hero-row">
        <button
          type="button"
          className="cal-step"
          aria-label={prev.label}
          disabled={prev.disabled}
          onClick={prev.onStep}
        >
          ‹
        </button>
        <div className="cal-hero-amt mono">
          <span aria-hidden="true">
            £{pounds}
            <span className="cal-hero-pence">{pence}</span>
          </span>
          <span className="sr-only">{formatGBP(total)}</span>
        </div>
        <button
          type="button"
          className="cal-step"
          aria-label={next.label}
          disabled={next.disabled}
          onClick={next.onStep}
        >
          ›
        </button>
      </div>
      <p className="cal-hero-sub">{sub}</p>
    </section>
  );
}

/** `"18 days worked · £206 a day"`. */
function HeroSubLine({
  daysWorked,
  avgPerWorkedDay,
}: {
  daysWorked: number;
  avgPerWorkedDay: number;
}) {
  return (
    <>
      <b>
        {String(daysWorked)} {daysWorked === 1 ? 'day' : 'days'} worked
      </b>
      <span className="cal-hero-dot" aria-hidden="true">
        ·
      </span>
      <b className="mono">{formatGBPWhole(avgPerWorkedDay)} a day</b>
    </>
  );
}

function YearBody({
  summary,
  onOpenMonth,
}: {
  summary: CalendarYearSummary;
  onOpenMonth: (year: number, month: number) => void;
}) {
  return (
    <div className="cal-stage year">
      <div className="cal-year">
        {summary.months.map((month) => (
          <MiniMonth
            key={month.key}
            month={month}
            onOpen={() => {
              onOpenMonth(month.year, month.month);
            }}
          />
        ))}
      </div>
    </div>
  );
}

/** The heatmap is decorative; the button carries the accessible name. */
function MiniMonth({ month, onOpen }: { month: CalendarYearMonth; onOpen: () => void }) {
  const monthStart = parseISODate(`${month.key}-01`);
  return (
    <button
      type="button"
      className={cn('cal-mini', month.isFuture && 'future')}
      disabled={month.isFuture}
      aria-label={`Open ${formatMonthLong(monthStart)} ${String(month.year)}`}
      onClick={onOpen}
    >
      <span className="cal-mini-name">{formatMonthShort(monthStart)}</span>
      <span className="cal-mini-grid" aria-hidden="true">
        {Array.from({ length: month.leadingBlanks }, (_, index) => (
          <span key={`blank-${String(index)}`} />
        ))}
        {month.cells.map((cell) => (
          <span
            key={cell.date}
            className={cn(
              'cal-mini-cell',
              cell.bin !== null && `b${String(cell.bin)}`,
              cell.state === 'off' && 'off',
              cell.state === 'future' && 'future',
              cell.isToday && 'today',
            )}
          />
        ))}
      </span>
      <span className="cal-mini-total mono">
        {month.total > 0 ? formatGBPWhole(month.total) : '—'}
      </span>
    </button>
  );
}

/** A past day's cards open the trip editor; today's are corrected on Today. */
function DayBody({
  summary,
  justSavedId,
  onEditFare,
}: {
  summary: CalendarDaySummary;
  /** The fare whose amount plays the just-saved flash, if any (one-shot). */
  justSavedId: string | null;
  onEditFare: (id: string) => void;
}) {
  const worked = summary.state === 'worked';

  // The category split only shows when more than one category has fares.
  const splitCategories = FARE_CATEGORIES.filter((category) => summary.byCategory[category] > 0);
  const showSplit = splitCategories.length > 1;

  return (
    <div className="cal-stage day">
      <div className={cn('cal-day', !worked && 'centered')}>
        {showSplit ? (
          <>
            <div className="cal-day-split" aria-hidden="true">
              {splitCategories.map((category) => (
                <span
                  key={category}
                  className="cal-day-split-seg"
                  style={{
                    flex: summary.byCategory[category],
                    background: accentVar(CATEGORY_META[category].accent),
                  }}
                />
              ))}
            </div>
            <p className="cal-catkey">
              {splitCategories.map((category) => (
                <span key={category} className="cal-catkey-key">
                  <span
                    className="cal-catkey-dot"
                    style={{ background: accentVar(CATEGORY_META[category].accent) }}
                    aria-hidden="true"
                  />
                  {CATEGORY_META[category].label}{' '}
                  <b className="mono">{formatGBP(summary.byCategory[category])}</b>
                </span>
              ))}
            </p>
          </>
        ) : null}

        {worked ? (
          <ol className="cal-day-cards">
            {summary.fares.map((fare) => (
              <DayFareCard
                key={fare.id}
                fare={fare}
                flash={fare.id === justSavedId}
                onEdit={
                  summary.isToday
                    ? undefined
                    : () => {
                        onEditFare(fare.id);
                      }
                }
              />
            ))}
          </ol>
        ) : (
          <p className="cal-day-note">Day off — no fares</p>
        )}
      </div>
    </div>
  );
}

/**
 * Reuses the Today card's classes without its swipe. With `onEdit` the whole
 * card is a button that opens the trip editor.
 */
function DayFareCard({
  fare,
  flash,
  onEdit,
}: {
  fare: Transaction;
  /** Play the just-saved green flash on this card's amount. */
  flash: boolean;
  onEdit: (() => void) | undefined;
}) {
  const meta = CATEGORY_META[fare.category];
  const amountLabel = formatGBP(fare.amount);
  const accentBar = { '--accent-bar': accentVar(meta.accent) } as CSSProperties;
  const content = (
    <>
      <span className="card-body">
        <span className="card-name">{meta.label}</span>
        <span className="card-time mono">{formatTime(fare.createdAt)}</span>
      </span>
      <span className={cn('card-amt mono', flash && 'card-amt-flash')}>{amountLabel}</span>
    </>
  );
  return (
    <li className="cal-day-card">
      {onEdit === undefined ? (
        <div className="card-row" style={accentBar}>
          {content}
        </div>
      ) : (
        <button
          type="button"
          className="card-row w-full active:bg-panel-2"
          style={accentBar}
          aria-label={`Edit ${meta.label} of ${amountLabel} at ${formatTime(fare.createdAt)}`}
          onClick={onEdit}
        >
          {content}
        </button>
      )}
    </li>
  );
}
