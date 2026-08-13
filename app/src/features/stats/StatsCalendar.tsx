import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { CATEGORY_META, FARE_CATEGORIES } from '@/domain/category';
import type { Transaction } from '@/domain/transaction';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { formatAmount, formatGBP, formatGBPWhole } from '@/lib/currency';
import {
  formatMonthLong,
  formatMonthShort,
  formatMonthYear,
  formatTime,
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

/**
 * The Stats tab's body: one zoomable calendar under one shared hero block
 * (breadcrumb, the period's total big and counted-up with ‹ › steppers
 * flanking it, the supporting line beneath), identical at every zoom level
 * so zooming never rearranges the screen. The month level is the landing
 * view — the hero above a full grid of the driver's days, each shaded at his
 * own quartile bins, with a rail of Monday-to-Sunday week takings down its
 * right-hand gutter (see `MonthGrid`). Steppers flick sideways through months
 * (across year boundaries, clamped first-fare → today) and the breadcrumb
 * zooms up. The year crumb swaps the grid for twelve mini heatmap months, the
 * hero's ‹ › flicking years clamped to years with data. A rail total drops
 * into the week level, which sits between month and day: the same hero over
 * the week's seven days as rows, and how the week compares with the driver's
 * usual one (see `WeekBody`). A day tap lands on the day level: the hero
 * carries the day's takings and trips count, then the category split when both
 * kinds of fare are present and the day's fares as read-only cards. Between
 * the hero and the body sits the payment split strip, rendered once and
 * re-targeted at each level's own date range, so it never mounts and unmounts
 * as the driver zooms; tapping it, where it is an answer, opens the "How it
 * was paid" sheet over the level. Everything else renders inside the stage,
 * which fills the height the Stats frame leaves between hero and tab bar — so
 * a tap never changes the screen's shape, and only the day level's fare list
 * ever scrolls, inside itself.
 */

/** Which zoom level is showing, and where in time it sits. */
type CalendarView =
  | { readonly level: 'year'; readonly year: number }
  | { readonly level: 'month'; readonly year: number; readonly month: number }
  /** Keyed by the week's Monday, `YYYY-MM-DD` — the week itself is derived. */
  | { readonly level: 'week'; readonly weekStart: string }
  | { readonly level: 'day'; readonly date: string };

/** The calendar day `delta` days away, crossing month and year boundaries. */
function shiftDay(date: string, delta: number): string {
  const day = parseISODate(date);
  day.setDate(day.getDate() + delta);
  return toISODate(day);
}

/** The last calendar date of a 1-based month, `YYYY-MM-DD`. */
function monthEnd(year: number, month: number): string {
  const last = new Date(year, month, 0).getDate();
  return `${String(year)}-${String(month).padStart(2, '0')}-${String(last).padStart(2, '0')}`;
}

/**
 * A week said in one crumb's worth of type: `20 to 26 Jul`, or `29 Jun to 5
 * Jul` where it straddles a month. The month is named once when both ends
 * share it, which is six weeks in seven and the shorter label.
 */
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
  /** The driver's local "today" as `YYYY-MM-DD`, stable across renders. */
  today: string;
}) {
  const calendar = useMemo(() => computeCalendar(transactions, today), [transactions, today]);

  // The week totals behind the month grid's rail. Memoised beside the calendar
  // it derives from, not folded into it: `computeCalendar`'s pass runs on every
  // Firestore snapshot, and this one walks worked days rather than fares.
  const weekIndex = useMemo(() => computeWeekIndex(calendar), [calendar]);

  // Stats lands on the month containing today — the driver's daily question is
  // about now, with the breadcrumb offering the year. To land on the year level
  // instead (once Phase 3 builds it), change only this initial value.
  const [view, setView] = useState<CalendarView>(() => ({
    level: 'month',
    year: Number(today.slice(0, 4)),
    month: Number(today.slice(5, 7)),
  }));

  // The hero's props, the level's date range and name, and its body derive
  // together from the view, so the one hero element and the one strip below
  // re-target in place as zooms and flicks change what they show.
  const { hero, range, label, body } = useMemo(
    () => buildLevel(calendar, weekIndex, view, setView),
    [calendar, weekIndex, view],
  );

  // Memoised beside `computeCalendar`: cheap (it walks worked days, not fares)
  // but not memoised inside, and it runs on every render of every level.
  const split = useMemo(
    () => summarisePaymentSplit(calendar, range.from, range.to),
    [calendar, range.from, range.to],
  );

  const [paymentSheetOpen, setPaymentSheetOpen] = useState(false);

  // The sheet exists only over an answer with pounds in it — the same two
  // states the strip offers the tap in, minus the covered period that happens
  // to have nothing recorded (which the strip renders as the quiet line). Read
  // here rather than trusted, so a live update that takes the answer away takes
  // the sheet with it instead of leaving it over stale figures.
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

/** What one zoom level renders: the shared hero's props, and the body below. */
interface LevelContent {
  readonly hero: CalendarHeroProps;
  /** The inclusive dates this level covers — the split strip's whole question. */
  readonly range: { readonly from: string; readonly to: string };
  /**
   * What to call the period in prose: `2026`, `July 2026`, `Wed 22 Jul`. The
   * payment sheet says it; the hero says the same thing in crumbs instead.
   */
  readonly label: string;
  readonly body: ReactNode;
}

/**
 * One branch per zoom level, each shaping the same hero — crumb trail, the
 * period's total, the supporting line, the flanking steppers with their
 * existing clamps — plus the body that renders beneath it. Pure presentation
 * over `calendarSelection`'s summaries; every navigation behaviour (which
 * taps zoom where, which steppers clamp when) lives in the handlers here,
 * exactly as it always has.
 */
function buildLevel(
  calendar: CalendarData,
  weekIndex: CalendarWeekIndex,
  view: CalendarView,
  setView: (view: CalendarView) => void,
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
    // The crumbs climb from the week's Sunday, not its Monday: a week
    // straddling a month belongs to both, and going up should land on the
    // month the driver just came down from, which is the one holding the row
    // he tapped.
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
    body: <DayBody summary={summary} />,
  };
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

/** The Stats hero's reveal key: fires its count-up once per app open. */
const REVEAL_KEY = 'stats-hero';

/** One flanking ‹ › stepper of the hero: accessible name, clamp and action. */
interface HeroStep {
  readonly label: string;
  readonly disabled: boolean;
  readonly onStep: () => void;
}

/** The one hero block's props: crumb trail, total, supporting line, steppers. */
interface CalendarHeroProps {
  crumbs: readonly CrumbItem[];
  total: number;
  /** The supporting line, e.g. days worked · rate. */
  sub: ReactNode;
  prev: HeroStep;
  next: HeroStep;
}

/**
 * The hero block all three zoom levels share: the breadcrumb trail centred on
 * top, the period's total big and amber with the pence riding smaller and the
 * ‹ › steppers flanking it, and the quiet small-caps supporting line beneath —
 * all on the Today hero's re-lit surface. The total counts up: a one-time
 * reveal the first time Stats is seen this session, then the quick on-change
 * tick as zooms and flicks retarget it (see `useCountUp`). The calendar
 * renders this element exactly once, above whichever level body is showing,
 * so a zoom never remounts it — the block holds still and only the figure
 * moves, which is also what lets the on-change tick play across levels.
 */
function CalendarHero({ crumbs, total, sub, prev, next }: CalendarHeroProps) {
  const display = useCountUp(total, { key: REVEAL_KEY, enabled: true });

  // Pounds and pence as separate elements so the pence ride smaller while the
  // pounds carry the glance; the sweep animates both, pennies live. The visual
  // pair is hidden from screen readers, which hear the one true total instead.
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

/** `"18 days worked · £206 a day"` — the hero's small-caps supporting line. */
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

/** The year level's body: the untouched twelve mini months inside the stage. */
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

/**
 * The day level's body, under the shared hero (which carries the day's
 * takings and trips count): the category split bar and swatched legend only
 * when both kinds of fare are present, then the day's fares as read-only
 * cards in a list that scrolls inside itself when long — the page holds
 * still. A day with no fares centres the day-off note in the stage instead.
 */
function DayBody({ summary }: { summary: CalendarDaySummary }) {
  const worked = summary.state === 'worked';

  // The split bar (and its legend) earns its place only when both kinds of
  // fare are present — an all-standard day gets neither.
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
              <DayFareCard key={fare.id} fare={fare} />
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
