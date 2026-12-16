import { cn } from '@/lib/cn';
import { formatGBP, formatGBPWhole } from '@/lib/currency';
import { formatMonthLong, formatMonthShort, formatWeekday, parseISODate } from '@/lib/date';
import type { CalendarUsualWeek, CalendarWeekDay, CalendarWeekSummary } from './weekSelection';

/**
 * Bars are scaled to the personal p90, not the week's best day, so a quiet
 * week looks quiet and the bars agree with the month grid's shading.
 */
export function WeekBody({
  summary,
  scale,
  usual,
  today,
  onOpenDay,
}: {
  summary: CalendarWeekSummary;
  /** The personal p90 in GBP, which a full bar stands for. */
  scale: number;
  usual: CalendarUsualWeek | null;
  /** The working day, which decides whether the week has finished. */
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
        {/* An unworked week shows no comparison. */}
        {usual !== null && summary.daysWorked > 0 ? (
          <UsualWeekLine summary={summary} usual={usual} today={today} />
        ) : null}
      </div>
    </div>
  );
}

const WEEKDAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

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

  // Clamped so a day above p90 fills the track and any worked day keeps a
  // visible stub.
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
 * A week still running shows its total so far rather than a gap, which would
 * read as a shortfall every Monday. The sample size is shown because it can
 * be as few as four weeks.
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
  // Compared in whole pounds as displayed, so a 40p gap reads as level rather
  // than "£0 above".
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
