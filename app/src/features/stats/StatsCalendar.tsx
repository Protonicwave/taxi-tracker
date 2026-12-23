import { useMemo, useRef, useState, type MouseEvent, type ReactNode } from 'react';
import { CATEGORY_META, FARE_CATEGORIES } from '@/domain/category';
import { PAYMENT_META } from '@/domain/payment';
import type { Transaction } from '@/domain/transaction';
import { TripEditSheet } from '@/features/trips/TripEditSheet';
import { selectTodayEntries } from '@/features/trips/todaySelection';
import { useTripEditing } from '@/features/trips/useTripEditing';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { formatGBP, formatGBPWhole } from '@/lib/currency';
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
import { NextIcon, PaymentIcon } from '@/ui/icons';
import { Meter } from '@/ui/Meter';
import { Segmented, type SegmentedOption } from '@/ui/Segmented';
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
  formatWeekRange,
  listEarlierWeeks,
  shiftDay,
  summariseMonthWeeks,
  summariseUsualWeek,
  summariseWeek,
  weekStartOf,
  type CalendarWeekIndex,
} from './weekSelection';

// One panel is rendered across every level and re-targeted in place, so its
// digits roll from one period's total to the next.

type Level = 'day' | 'week' | 'month' | 'year';

const LEVELS: readonly SegmentedOption<Level>[] = [
  { value: 'day', label: 'Day' },
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

/** How the new level arrives: the matching `.cal-stage` animation. */
type Motion = 'closer' | 'further' | 'across' | 'back' | 'forward';

interface CalendarView {
  readonly level: Level;
  /** Any date inside the period shown, so changing level keeps his place. */
  readonly date: string;
  /** Absent when Stats first opens, which has no arrival of its own. */
  readonly motion?: Motion;
}

/** The first and last dates of the period a view shows. */
function periodOf({ level, date }: CalendarView): { readonly from: string; readonly to: string } {
  const year = date.slice(0, 4);
  switch (level) {
    case 'day':
      return { from: date, to: date };
    case 'week': {
      const from = weekStartOf(date);
      return { from, to: shiftDay(from, 6) };
    }
    case 'month': {
      const last = new Date(Number(year), Number(date.slice(5, 7)), 0);
      return { from: `${date.slice(0, 7)}-01`, to: toISODate(last) };
    }
    case 'year':
      return { from: `${year}-01-01`, to: `${year}-12-31` };
  }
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

  const [view, setView] = useState<CalendarView>({ level: 'week', date: today });
  const period = useMemo(() => periodOf(view), [view]);
  const { bounds } = calendar;

  const panelRef = useRef<HTMLDivElement>(null);

  const show = (level: Level, date: string, motion: Motion) => {
    setView({ level, date, motion });
    const frame = panelRef.current?.closest('.stats-frame');
    if (frame) frame.scrollTop = 0;
  };

  const switchLevel = (level: Level) => {
    if (level === view.level) return;
    const order = LEVELS.map((option) => option.value);
    show(level, view.date, order.indexOf(level) < order.indexOf(view.level) ? 'closer' : 'further');
  };

  // A tapped day, week or month grows out of the point he touched.
  const setOrigin = (event: MouseEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    event.currentTarget.style.setProperty(
      '--origin',
      `${String(event.clientX - box.left)}px ${String(event.clientY - box.top)}px`,
    );
  };

  const { editingId, setEditingId, justSavedId, saveEdit, removeTrip } = useTripEditing();
  const editingEntry =
    view.level === 'day' && editingId !== null
      ? selectTodayEntries(transactions, view.date).entries.find((e) => e.id === editingId)
      : undefined;

  const { total, sign, sub, label } = summarise(calendar, view, period.from);

  const split = useMemo(
    () => summarisePaymentSplit(calendar, period.from, period.to),
    [calendar, period],
  );

  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);

  // Rechecked on every render so a live update that removes the answer also
  // closes the sheet rather than leaving it over stale figures. Must match
  // the states in which `PaymentSplitStrip` offers the tap.
  const sheetSplit =
    (split.state === 'covered' || split.state === 'narrowed') && split.recordedTotal > 0
      ? split
      : null;

  const editingDay = parseISODate(view.date);

  return (
    <>
      <Meter
        label={sign}
        amount={total}
        sub={sub}
        revealKey="stats-hero"
        steps={{
          previous: {
            label: `Previous ${view.level}`,
            disabled: period.from <= bounds.earliestDay,
            onStep: () => {
              show(view.level, shiftDay(period.from, -1), 'back');
            },
          },
          next: {
            label: `Next ${view.level}`,
            disabled: period.to >= bounds.today,
            onStep: () => {
              show(view.level, shiftDay(period.to, 1), 'forward');
            },
          },
        }}
      >
        <PaymentSplitStrip
          split={split}
          onOpen={() => {
            setPaymentSheetOpen(true);
          }}
        />
      </Meter>
      <div className="cal-panel" ref={panelRef}>
        <Segmented ariaLabel="Period" options={LEVELS} value={view.level} onChange={switchLevel} />
        <div className="cal-window" onClickCapture={setOrigin}>
          <div
            key={`${view.level} ${period.from}`}
            className={cn('cal-stage', view.motion !== undefined && `go-${view.motion}`)}
          >
            <LevelBody
              calendar={calendar}
              weekIndex={weekIndex}
              view={view}
              show={show}
              justSavedId={justSavedId}
              onEditFare={setEditingId}
            />
          </div>
        </div>
      </div>
      {editingEntry !== undefined ? (
        <TripEditSheet
          entry={editingEntry}
          {...(view.date === today
            ? {}
            : { day: `${formatWeekday(editingDay)} ${formatDayMonth(editingDay)}` })}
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

interface LevelSummary {
  readonly total: number;
  /** The words on the lit sign. */
  readonly sign: string;
  readonly sub: string;
  /** The period in prose, for the payment sheet: `2026`, `July 2026`. */
  readonly label: string;
}

/** What the panel says about the period on screen. */
function summarise(calendar: CalendarData, view: CalendarView, from: string): LevelSummary {
  const start = parseISODate(from);
  const year = start.getFullYear();
  switch (view.level) {
    case 'day': {
      const { total, trips, isToday } = summariseDay(calendar, from);
      const label = `${formatWeekdayDay(start)} ${formatMonthShort(start)}`;
      return {
        total,
        sign: isToday ? `Today, ${label}` : label,
        sub: `${String(trips)} ${trips === 1 ? 'trip' : 'trips'}`,
        label,
      };
    }
    case 'week': {
      const summary = summariseWeek(calendar, from);
      const label = formatWeekRange(from);
      const isThisWeek = from === weekStartOf(calendar.today);
      return {
        total: summary.total,
        sign: isThisWeek ? 'This week' : label,
        sub: workedLine(summary),
        label,
      };
    }
    case 'month': {
      const summary = summariseMonth(calendar, year, start.getMonth() + 1);
      const label = formatMonthYear(start);
      return { total: summary.total, sign: label, sub: workedLine(summary), label };
    }
    case 'year': {
      const summary = summariseYear(calendar, year);
      const label = String(year);
      return { total: summary.total, sign: label, sub: workedLine(summary), label };
    }
  }
}

/** `"18 days worked, £206 a day"`. */
function workedLine({
  daysWorked,
  avgPerWorkedDay,
}: {
  daysWorked: number;
  avgPerWorkedDay: number;
}): string {
  const days = `${String(daysWorked)} ${daysWorked === 1 ? 'day' : 'days'} worked`;
  return `${days}, ${formatGBPWhole(avgPerWorkedDay)} a day`;
}

function LevelBody({
  calendar,
  weekIndex,
  view,
  show,
  justSavedId,
  onEditFare,
}: {
  calendar: CalendarData;
  weekIndex: CalendarWeekIndex;
  view: CalendarView;
  show: (level: Level, date: string, motion: Motion) => void;
  justSavedId: string | null;
  onEditFare: (id: string) => void;
}): ReactNode {
  const { from } = periodOf(view);
  const start = parseISODate(from);
  const year = start.getFullYear();
  const month = start.getMonth() + 1;
  const openDay = (date: string) => {
    show('day', date, 'closer');
  };

  switch (view.level) {
    case 'day':
      return (
        <DayBody
          summary={summariseDay(calendar, from)}
          justSavedId={justSavedId}
          onEditFare={onEditFare}
        />
      );
    case 'week':
      return (
        <WeekBody
          summary={summariseWeek(calendar, from)}
          scale={calendar.benchmarks.quartiles?.p90 ?? 0}
          usual={summariseUsualWeek(weekIndex, from)}
          earlier={listEarlierWeeks(weekIndex, from, computeWeekBounds(calendar).earliestWeek)}
          today={calendar.today}
          onOpenDay={openDay}
          onOpenWeek={(weekStart) => {
            show('week', weekStart, 'across');
          }}
        />
      );
    case 'month':
      return (
        <MonthGrid
          rows={summariseMonthWeeks(calendar, weekIndex, year, month)}
          monthName={formatMonthLong(start)}
          onOpenDay={openDay}
          onOpenWeek={(weekStart) => {
            // A first week that starts last month is opened on this month's 1st,
            // so the Month button comes back here.
            show('week', weekStart < from ? from : weekStart, 'closer');
          }}
        />
      );
    case 'year':
      return (
        <YearBody
          summary={summariseYear(calendar, year)}
          onOpenMonth={(key) => {
            show('month', `${key}-01`, 'closer');
          }}
        />
      );
  }
}

function YearBody({
  summary,
  onOpenMonth,
}: {
  summary: CalendarYearSummary;
  /** Takes the month as `YYYY-MM`. */
  onOpenMonth: (key: string) => void;
}) {
  return (
    <div className="cal-year">
      {summary.months.map((month) => (
        <MiniMonth
          key={month.key}
          month={month}
          onOpen={() => {
            onOpenMonth(month.key);
          }}
        />
      ))}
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
              cell.bin !== null && `heat b${String(cell.bin)}`,
              cell.state === 'off' && 'off',
              cell.state === 'future' && 'future',
              cell.isToday && 'today',
            )}
          />
        ))}
      </span>
      <span className="cal-mini-total mono">
        {month.total > 0 ? formatGBPWhole(month.total) : 'None'}
      </span>
    </button>
  );
}

/** Newest first, like the Today tab's list. Every fare opens the editor. */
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
  if (summary.state !== 'worked') {
    return <p className="cal-day-note">Day off. No fares.</p>;
  }

  // The category split only shows when more than one category has fares.
  const splitCategories = FARE_CATEGORIES.filter((category) => summary.byCategory[category] > 0);

  return (
    <>
      {splitCategories.length > 1 ? (
        <div className="cal-day-split">
          <div aria-hidden="true">
            {splitCategories.map((category) => (
              <span
                key={category}
                className={category}
                style={{ flexGrow: summary.byCategory[category] }}
              />
            ))}
          </div>
          <p className="cal-catkey">
            {splitCategories.map((category) => (
              <span key={category}>
                {CATEGORY_META[category].label}{' '}
                <b className="mono">{formatGBP(summary.byCategory[category])}</b>
              </span>
            ))}
          </p>
        </div>
      ) : null}
      <ol className="cal-fares">
        {[...summary.fares].reverse().map((fare) => (
          <FareRow
            key={fare.id}
            fare={fare}
            flash={fare.id === justSavedId}
            onEdit={() => {
              onEditFare(fare.id);
            }}
          />
        ))}
      </ol>
    </>
  );
}

function FareRow({
  fare,
  flash,
  onEdit,
}: {
  fare: Transaction;
  /** Play the just-saved green flash on this fare's amount. */
  flash: boolean;
  onEdit: () => void;
}) {
  const meta = CATEGORY_META[fare.category];
  const amount = formatGBP(fare.amount);
  const time = formatTime(fare.createdAt);
  return (
    <li>
      <button
        type="button"
        className="cal-fare"
        aria-label={`Edit ${meta.label} of ${amount} at ${time}`}
        onClick={onEdit}
      >
        <span className="cal-fare-time mono">{time}</span>
        <span className="cal-fare-kind">
          <span
            style={{ color: fare.category === 'school_run' ? accentVar(meta.accent) : undefined }}
          >
            {meta.label}
          </span>
          {fare.paymentMethod === undefined ? null : (
            <small>
              <PaymentIcon method={fare.paymentMethod} />
              {PAYMENT_META[fare.paymentMethod].label}
            </small>
          )}
        </span>
        <b className={cn('mono', flash && 'card-amt-flash')}>{amount}</b>
        <NextIcon />
      </button>
    </li>
  );
}
