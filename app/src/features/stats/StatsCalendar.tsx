import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { CATEGORY_META, FARE_CATEGORIES } from '@/domain/category';
import type { Transaction } from '@/domain/transaction';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { formatGBP, formatGBPWhole } from '@/lib/currency';
import {
  formatDayShort,
  formatMonthLong,
  formatMonthShort,
  formatMonthYear,
  formatTime,
  formatWeekdayDay,
  parseISODate,
  toISODate,
} from '@/lib/date';
import {
  computeCalendar,
  summariseDay,
  summariseMonth,
  summariseYear,
  type CalendarData,
  type CalendarYearMonth,
} from './calendarSelection';

/**
 * The Stats tab's body: one zoomable calendar. The month level is the landing
 * view — a full grid of the driver's days, each shaded at his own quartile
 * bins — with ‹ › steppers flicking sideways through months (across year
 * boundaries, clamped first-fare → today) and the breadcrumb zooming up. The
 * year crumb opens twelve mini heatmap months with their own ‹ › steppers,
 * clamped to years with data. A day tap lands on the day level: the headline
 * amount flanked by ‹ › day steppers, the category split when both kinds of
 * fare are present, and the day's fares as read-only cards. Everything renders
 * inside a fixed-height stage so a tap never changes the card's size.
 */

/** Which zoom level is showing, and where in time it sits. */
type CalendarView =
  | { readonly level: 'year'; readonly year: number }
  | { readonly level: 'month'; readonly year: number; readonly month: number }
  | { readonly level: 'day'; readonly date: string };

/** Monday-first column headers, matching the selectors' week shape. */
const WEEKDAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

/** The calendar day `delta` days away, crossing month and year boundaries. */
function shiftDay(date: string, delta: number): string {
  const day = parseISODate(date);
  day.setDate(day.getDate() + delta);
  return toISODate(day);
}

export function StatsCalendar({
  transactions,
  today,
}: {
  transactions: readonly Transaction[];
  /** The driver's local "today" as `YYYY-MM-DD`, stable across renders. */
  today: string;
}) {
  const calendar = useMemo(() => computeCalendar(transactions, today), [transactions, today]);

  // Stats lands on the month containing today — the driver's daily question is
  // about now, with the breadcrumb offering the year. To land on the year level
  // instead (once Phase 3 builds it), change only this initial value.
  const [view, setView] = useState<CalendarView>(() => ({
    level: 'month',
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
  }));

  return view.level === 'year' ? (
    <YearLevel
      calendar={calendar}
      year={view.year}
      onOpenMonth={(year, month) => {
        setView({ level: 'month', year, month });
      }}
      onStep={(delta) => {
        setView({ level: 'year', year: view.year + delta });
      }}
    />
  ) : view.level === 'month' ? (
    <MonthLevel
      calendar={calendar}
      year={view.year}
      month={view.month}
      onOpenYear={() => {
        setView({ level: 'year', year: view.year });
      }}
      onOpenDay={(date) => {
        setView({ level: 'day', date });
      }}
      onStep={(delta) => {
        // Months count as one running index so stepping crosses year boundaries.
        const index = view.year * 12 + (view.month - 1) + delta;
        setView({
          level: 'month',
          year: Math.floor(index / 12),
          month: ((index % 12) + 12) % 12 + 1,
        });
      }}
    />
  ) : (
    <DayLevel
      calendar={calendar}
      date={view.date}
      onStep={(delta) => {
        setView({ level: 'day', date: shiftDay(view.date, delta) });
      }}
      onOpenYear={(year) => {
        setView({ level: 'year', year });
      }}
      onOpenMonth={(year, month) => {
        setView({ level: 'month', year, month });
      }}
    />
  );
}

/** A level's title and totals line, above the breadcrumb. */
function LevelHeading({
  title,
  sub,
  tag,
}: {
  title: string;
  sub?: ReactNode;
  /** A live status pill beside the title (the day level's "Today"). */
  tag?: string | undefined;
}) {
  return (
    <div className="mt-3">
      <h3 className="text-[13.5px] font-extrabold tracking-[-0.01em] text-ink">
        {title}
        {tag !== undefined ? (
          <span className="cal-tag">
            <span aria-hidden="true">●</span> {tag}
          </span>
        ) : null}
      </h3>
      {sub !== undefined ? (
        <p className="mt-0.5 text-[11.5px] font-semibold text-muted">{sub}</p>
      ) : null}
    </div>
  );
}

interface CrumbItem {
  readonly label: string;
  /** Zoom up to this level. Absent on the current crumb. */
  readonly go?: () => void;
}

/** The zoom trail, e.g. `2026 › July › Wed 22`. Buttons, because it navigates. */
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

/** `"£3,706.95 · 18 days worked · £206 a day"` — a month's (or year's) totals line. */
function TotalsLine({
  total,
  daysWorked,
  avgPerWorkedDay,
}: {
  total: number;
  daysWorked: number;
  avgPerWorkedDay: number;
}) {
  return (
    <>
      <b className="mono">{formatGBP(total)}</b>
      {` · ${String(daysWorked)} ${daysWorked === 1 ? 'day' : 'days'} worked · `}
      <b className="mono">{formatGBPWhole(avgPerWorkedDay)}</b> a day
    </>
  );
}

/** The year level: title, totals, breadcrumb, ‹ › steppers and twelve mini months. */
function YearLevel({
  calendar,
  year,
  onStep,
  onOpenMonth,
}: {
  calendar: CalendarData;
  year: number;
  onStep: (delta: number) => void;
  onOpenMonth: (year: number, month: number) => void;
}) {
  const summary = useMemo(() => summariseYear(calendar, year), [calendar, year]);
  const { bounds } = calendar;

  return (
    <>
      <LevelHeading
        title={String(year)}
        sub={
          <TotalsLine
            total={summary.total}
            daysWorked={summary.daysWorked}
            avgPerWorkedDay={summary.avgPerWorkedDay}
          />
        }
      />
      <Crumbs items={[{ label: String(year) }]} />

      <div className="cal-stage">
        <div className="cal-steppers">
          <button
            type="button"
            className="cal-step"
            aria-label="Previous year"
            disabled={!bounds.hasData || year <= bounds.earliestYear}
            onClick={() => {
              onStep(-1);
            }}
          >
            ‹
          </button>
          <button
            type="button"
            className="cal-step"
            aria-label="Next year"
            disabled={year >= bounds.currentYear}
            onClick={() => {
              onStep(1);
            }}
          >
            ›
          </button>
        </div>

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
    </>
  );
}

/**
 * One mini month of the year grid: name, a tiny heatmap of the month's days
 * (decorative — the button itself carries the accessible name) and the month's
 * takings, an em dash when empty. Future months are faint and not tappable.
 */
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

/** The month level: title, totals, breadcrumb, ‹ › steppers and the day grid. */
function MonthLevel({
  calendar,
  year,
  month,
  onStep,
  onOpenYear,
  onOpenDay,
}: {
  calendar: CalendarData;
  year: number;
  /** 1-based month (Jan = 1). */
  month: number;
  onStep: (delta: number) => void;
  onOpenYear: () => void;
  onOpenDay: (date: string) => void;
}) {
  const summary = useMemo(() => summariseMonth(calendar, year, month), [calendar, year, month]);
  const monthStart = parseISODate(`${summary.key}-01`);
  const monthName = formatMonthLong(monthStart);
  const { bounds } = calendar;

  return (
    <>
      <LevelHeading
        title={formatMonthYear(monthStart)}
        sub={
          <TotalsLine
            total={summary.total}
            daysWorked={summary.daysWorked}
            avgPerWorkedDay={summary.avgPerWorkedDay}
          />
        }
      />
      <Crumbs items={[{ label: String(year), go: onOpenYear }, { label: monthName }]} />

      <div className="cal-stage">
        <div className="cal-steppers">
          <button
            type="button"
            className="cal-step"
            aria-label="Previous month"
            disabled={!bounds.hasData || summary.key <= bounds.earliestMonth}
            onClick={() => {
              onStep(-1);
            }}
          >
            ‹
          </button>
          <button
            type="button"
            className="cal-step"
            aria-label="Next month"
            disabled={summary.key >= bounds.currentMonth}
            onClick={() => {
              onStep(1);
            }}
          >
            ›
          </button>
        </div>

        <div className="cal-grid">
          {WEEKDAY_HEADERS.map((letter, index) => (
            <span key={`dow-${String(index)}`} className="cal-dow" aria-hidden="true">
              {letter}
            </span>
          ))}
          {Array.from({ length: summary.leadingBlanks }, (_, index) => (
            <span key={`blank-${String(index)}`} aria-hidden="true" />
          ))}
          {summary.cells.map((cell) => (
            <button
              key={cell.date}
              type="button"
              className={cn(
                'cal-cell',
                cell.bin !== null && `b${String(cell.bin)}`,
                cell.state === 'off' && 'off',
                cell.state === 'future' && 'future',
                cell.isToday && 'today',
              )}
              disabled={cell.state === 'future'}
              aria-label={`Open ${String(cell.day)} ${monthName}`}
              onClick={() => {
                onOpenDay(cell.date);
              }}
            >
              {cell.day}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}

/**
 * The day level: the headline — the day's takings large and centred, flanked
 * by ‹ › day steppers (crossing month boundaries, clamped first-fare → today)
 * with the trips count beneath — then the category split bar and swatched
 * legend only when both kinds of fare are present, then the day's fares as
 * read-only cards in natural page flow. A past day with no fares centres the
 * hero and the day-off note in the stage instead; the current day's heading
 * wears the live "Today" tag.
 */
function DayLevel({
  calendar,
  date,
  onStep,
  onOpenYear,
  onOpenMonth,
}: {
  calendar: CalendarData;
  date: string;
  onStep: (delta: number) => void;
  onOpenYear: (year: number) => void;
  onOpenMonth: (year: number, month: number) => void;
}) {
  const summary = useMemo(() => summariseDay(calendar, date), [calendar, date]);
  const day = parseISODate(date);
  const year = Number(date.slice(0, 4));
  const month = Number(date.slice(5, 7));
  const { bounds } = calendar;
  const worked = summary.state === 'worked';

  // The split bar (and its legend) earns its place only when both kinds of
  // fare are present — an all-standard day gets neither.
  const splitCategories = FARE_CATEGORIES.filter((category) => summary.byCategory[category] > 0);
  const showSplit = splitCategories.length > 1;

  return (
    <>
      <LevelHeading title={formatDayShort(day)} tag={summary.isToday ? 'Today' : undefined} />
      <Crumbs
        items={[
          {
            label: String(year),
            go: () => {
              onOpenYear(year);
            },
          },
          {
            label: formatMonthLong(day),
            go: () => {
              onOpenMonth(year, month);
            },
          },
          { label: formatWeekdayDay(day) },
        ]}
      />

      <div className="cal-stage">
        <div className={cn('cal-day', !worked && 'centered')}>
          <div className="cal-day-hero">
            <button
              type="button"
              className="cal-step"
              aria-label="Previous day"
              disabled={!bounds.hasData || date <= bounds.earliestDay}
              onClick={() => {
                onStep(-1);
              }}
            >
              ‹
            </button>
            <div className="cal-day-mid">
              <div className="cal-day-amt mono">{formatGBP(summary.total)}</div>
              <p className="cal-day-sub">
                {worked
                  ? `${String(summary.trips)} ${summary.trips === 1 ? 'trip' : 'trips'}`
                  : 'no fares'}
              </p>
            </div>
            <button
              type="button"
              className="cal-step"
              aria-label="Next day"
              disabled={date >= bounds.today}
              onClick={() => {
                onStep(1);
              }}
            >
              ›
            </button>
          </div>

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
                <DayFareCard key={fare.id} fare={fare} />
              ))}
            </ol>
          ) : (
            <p className="cal-day-note">Day off — no fares</p>
          )}
        </div>
      </div>
    </>
  );
}

/**
 * One fare of the day, read-only: the Today card's anatomy (accent edge,
 * category name, time, amount flush right) with none of its swipe or edit
 * behaviour.
 */
function DayFareCard({ fare }: { fare: Transaction }) {
  const meta = CATEGORY_META[fare.category];
  return (
    <li className="cal-day-card">
      <div className="card-row" style={{ '--accent-bar': accentVar(meta.accent) } as CSSProperties}>
        <span className="card-body">
          <span className="card-name">{meta.label}</span>
          <span className="card-time mono">{formatTime(fare.createdAt)}</span>
        </span>
        <span className="card-amt mono">{formatGBP(fare.amount)}</span>
      </div>
    </li>
  );
}
