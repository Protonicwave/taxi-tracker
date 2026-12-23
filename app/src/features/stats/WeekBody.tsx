import type { CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import { formatGBP, formatGBPWhole } from '@/lib/currency';
import { formatMonthLong, formatWeekday, parseISODate } from '@/lib/date';
import type {
  CalendarUsualWeek,
  CalendarWeekDay,
  CalendarWeekListItem,
  CalendarWeekSummary,
} from './weekSelection';
import { WEEKDAY_NAMES } from './weekdayNames';
import { WeekList } from './WeekList';

/**
 * Columns are scaled to the personal p90, not the week's best day, so a quiet
 * week looks quiet and the columns agree with the month grid's shading.
 */
export function WeekBody({
  summary,
  scale,
  usual,
  earlier,
  today,
  onOpenDay,
  onOpenWeek,
}: {
  summary: CalendarWeekSummary;
  /** The personal p90 in GBP, which a full column stands for. */
  scale: number;
  usual: CalendarUsualWeek | null;
  earlier: readonly CalendarWeekListItem[];
  /** The working day, which decides whether the week has finished. */
  today: string;
  onOpenDay: (date: string) => void;
  onOpenWeek: (weekStart: string) => void;
}) {
  return (
    <>
      <div className="cal-cols">
        {summary.days.map((day) => (
          <DayColumn key={day.date} day={day} scale={scale} onOpen={onOpenDay} />
        ))}
      </div>
      {/* An unworked week shows no comparison. */}
      {usual !== null && summary.daysWorked > 0 ? (
        <UsualWeekLine summary={summary} usual={usual} today={today} />
      ) : null}
      {earlier.length > 0 ? (
        <WeekList title="Earlier weeks" weeks={earlier} onOpenWeek={onOpenWeek} />
      ) : null}
    </>
  );
}

function DayColumn({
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
  const named = `${formatWeekday(date)} ${String(day.day)} ${formatMonthLong(date)}`;
  // Any worked day keeps a visible stub. `scale` is above 0 once a day is worked.
  const height = Math.max(16, Math.min(1, day.total / scale) * 120);

  return (
    <button
      type="button"
      className={cn('cal-col', !worked && 'empty', day.isToday && 'today')}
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
      <span className={cn('cal-col-amt', worked && 'mono')}>
        {worked ? formatGBPWhole(day.total) : future ? '' : 'off'}
      </span>
      <span
        className={cn('cal-col-bar', day.bin !== null && `heat b${String(day.bin)}`)}
        style={
          {
            '--column': day.weekday,
            height: worked ? `${String(height)}px` : undefined,
          } as CSSProperties
        }
      />
      <span className="cal-col-day">
        {WEEKDAY_NAMES[day.weekday]}
        <br />
        {day.day}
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
  const over = `${formatGBPWhole(usual.usual)} over the last ${String(usual.sampleSize)}`;

  return (
    <p className={cn('cal-wcompare', !running && gap > 0 && 'good')}>
      {running ? (
        <>
          Week still running: <b>{formatGBPWhole(summary.total)}</b> of a usual{' '}
          <b>{formatGBPWhole(usual.usual)}</b>.
        </>
      ) : gap === 0 ? (
        <>Level with your usual week ({over}).</>
      ) : (
        <>
          <b>
            {formatGBPWhole(Math.abs(gap))} {gap > 0 ? 'above' : 'below'}
          </b>{' '}
          your usual week ({over}).
        </>
      )}
    </p>
  );
}
