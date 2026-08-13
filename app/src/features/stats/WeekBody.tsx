import { cn } from '@/lib/cn';
import { formatGBP, formatGBPWhole } from '@/lib/currency';
import { formatMonthLong, formatMonthShort, formatWeekday, parseISODate } from '@/lib/date';
import type { CalendarUsualWeek, CalendarWeekDay, CalendarWeekSummary } from './weekSelection';

/**
 * The week level's body: the week's seven days as rows — weekday and date, a
 * bar, the day's takings — then how the week compares with the driver's usual
 * one.
 *
 * The bars are drawn against the personal p90, never the week's own best day.
 * A self-scaled bar would give every week a full track and so say nothing: a
 * quiet week would look exactly like a busy one. Against the p90 a full track
 * always means the same thing — one of his top days — so weeks can be read
 * against each other, and the bars agree with the month grid's shading, which
 * comes off the same scale.
 *
 * Rows open the day level, as the grid's cells do. Days still to come are
 * faint and inert; a past day off shows an empty dashed track.
 */
export function WeekBody({
  summary,
  scale,
  usual,
  today,
  onOpenDay,
}: {
  summary: CalendarWeekSummary;
  /** The personal p90 in GBP: the takings a full bar stands for. */
  scale: number;
  /** The usual-week benchmark, or `null` where it is withheld. */
  usual: CalendarUsualWeek | null;
  /** The driver's working day, which decides whether the week has finished. */
  today: string;
  onOpenDay: (date: string) => void;
}) {
  return (
    <div className="cal-stage">
      <div className="cal-week">
        <div className="cal-wdays">
          {summary.days.map((day) => (
            <WeekDayRow key={day.date} day={day} scale={scale} onOpen={onOpenDay} />
          ))}
        </div>
        {/* Nothing to compare on a week he did not work: the seven dashed rows
            have already said it, and a figure would only labour the point. */}
        {usual !== null && summary.daysWorked > 0 ? (
          <UsualWeekLine summary={summary} usual={usual} today={today} />
        ) : null}
      </div>
    </div>
  );
}

/** Monday-first row labels, matching the selectors' week shape. */
const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/**
 * One day of the week: its name and date, the bar, and the takings flush
 * right. The three states are the grid's own — worked, past day off, still to
 * come — so a day reads the same however the driver reached it.
 */
function WeekDayRow({
  day,
  scale,
  onOpen,
}: {
  day: CalendarWeekDay;
  scale: number;
  onOpen: (date: string) => void;
}) {
  const date = parseISODate(day.date);
  const worked = day.state === 'worked';
  const future = day.state === 'future';

  // A share of the p90, clamped both ways: a day above it fills the track
  // rather than overflowing, and any worked day keeps a visible stub.
  const width = worked && scale > 0 ? Math.max(4, Math.min(100, (day.total / scale) * 100)) : 0;

  const named = `${formatWeekday(date)} ${String(day.day)} ${formatMonthLong(date)}`;

  return (
    <button
      type="button"
      className={cn('cal-wday', !worked && 'off', future && 'future', day.isToday && 'today')}
      disabled={future}
      aria-label={
        future
          ? `${named}, still to come`
          : `Open ${named}, ${worked ? formatGBP(day.total) : 'day off'}`
      }
      onClick={() => {
        onOpen(day.date);
      }}
    >
      <span className="cal-wday-name">
        {WEEKDAY_NAMES[day.weekday]}
        <span>
          {day.day} {formatMonthShort(date)}
        </span>
      </span>
      <span className="cal-wday-track">
        {worked ? (
          <span
            className={cn('cal-wday-bar', day.bin === 5 && 'hot')}
            style={{ width: `${String(width)}%` }}
          />
        ) : null}
      </span>
      <span className="cal-wday-amt mono">
        {worked ? formatGBP(day.total) : future ? '—' : 'off'}
      </span>
    </button>
  );
}

/**
 * The week against the driver's usual one. A finished week says how far above
 * or below it landed; the week he is still in says what he has so far against
 * the same figure, because a part week is not a short week and comparing them
 * would read as bad news every Monday.
 *
 * The sample size is named rather than assumed: the benchmark looks back over
 * eight worked weeks but settles for as few as four, and the line should not
 * claim more history than it has.
 */
function UsualWeekLine({
  summary,
  usual,
  today,
}: {
  summary: CalendarWeekSummary;
  usual: CalendarUsualWeek;
  today: string;
}) {
  const running = summary.weekEnd > today;
  // Compared in whole pounds, as it is written: a 40p gap is "level", not "£0
  // above", which would read as a rounding error rather than an answer.
  const gap = Math.round(usual.difference);
  const good = gap >= 0;
  const over = `${formatGBPWhole(usual.usual)} over the last ${String(usual.sampleSize)}`;

  return (
    <p className={cn('cal-wcompare', !running && good && 'good')}>
      <span className="cal-wcompare-ic" aria-hidden="true">
        {running || gap === 0 ? '●' : good ? '▲' : '▼'}
      </span>
      <span>
        {running ? (
          <>
            Week still running — <b>{formatGBPWhole(summary.total)}</b> of a usual{' '}
            <b>{formatGBPWhole(usual.usual)}</b>.
          </>
        ) : gap === 0 ? (
          <>Level with your usual week ({over}).</>
        ) : (
          <>
            <b>
              {formatGBPWhole(Math.abs(gap))} {good ? 'above' : 'below'}
            </b>{' '}
            your usual week ({over}).
          </>
        )}
      </span>
    </p>
  );
}
