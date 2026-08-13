import { Fragment } from 'react';
import { cn } from '@/lib/cn';
import { formatGBPWhole } from '@/lib/currency';
import { formatMonthLong, formatMonthShort, parseISODate } from '@/lib/date';
import type { CalendarWeekDay, CalendarWeekRow } from './weekSelection';

/**
 * The month level's body: the driver's days as a seven-column grid, each shaded
 * at his own quartile bins, with a slim rail of Monday-to-Sunday week takings
 * down an eighth gutter column.
 *
 * The rows are true weeks, so the first and last reach into the neighbouring
 * month. Those spill days are drawn faded rather than left blank, and that is
 * the whole explanation of the rail: the total beside a row lines up with a row
 * the driver can see all of. It also means the rail does not sum to the month,
 * which is correct — the rail answers "what did that week earn".
 *
 * Spill days are decoration. They carry their shade or day-off dash but are not
 * buttons, not focusable and hidden from screen readers, so the grid's tab order
 * and its announcements are exactly the month's own days, as before.
 */

/** Monday-first column headers, matching the selectors' week shape. */
const WEEKDAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function MonthGrid({
  rows,
  monthName,
  onOpenDay,
  onOpenWeek,
}: {
  /** Every week touching the month, from the selectors, Monday first. */
  rows: readonly CalendarWeekRow[];
  /** The month's long name, for the day cells' accessible labels. */
  monthName: string;
  onOpenDay: (date: string) => void;
  onOpenWeek: (weekStart: string) => void;
}) {
  return (
    <div className="cal-stage">
      <div className="cal-grid railed">
        {WEEKDAY_HEADERS.map((letter, index) => (
          <span key={`dow-${String(index)}`} className="cal-dow" aria-hidden="true">
            {letter}
          </span>
        ))}
        <span className="cal-dow rail" aria-hidden="true">
          WK
        </span>

        {rows.map((row) => (
          <Fragment key={row.weekStart}>
            {row.days.map((day) => (
              <DayCell key={day.date} day={day} monthName={monthName} onOpen={onOpenDay} />
            ))}
            <RailCell row={row} onOpen={onOpenWeek} />
          </Fragment>
        ))}
      </div>
    </div>
  );
}

/**
 * One day of the grid. Days of the month keep exactly the four states they
 * always had — worked shades at bins b1–b5, past day off dashed, future faint
 * and disabled, today's ring over whichever holds. A spill day wears the same
 * states at low opacity as an inert span.
 */
function DayCell({
  day,
  monthName,
  onOpen,
}: {
  day: CalendarWeekDay;
  monthName: string;
  onOpen: (date: string) => void;
}) {
  const state = cn(
    'cal-cell',
    day.bin !== null && `b${String(day.bin)}`,
    day.state === 'off' && 'off',
    day.state === 'future' && 'future',
    day.isToday && 'today',
  );

  if (!day.inMonth) {
    return (
      <span className={cn(state, 'spill')} aria-hidden="true">
        {day.day}
      </span>
    );
  }

  return (
    <button
      type="button"
      className={state}
      disabled={day.state === 'future'}
      aria-label={`Open ${String(day.day)} ${monthName}`}
      onClick={() => {
        onOpen(day.date);
      }}
    >
      {day.day}
    </button>
  );
}

/**
 * One week's takings in the rail: whole pounds over the week's start date, text
 * in the gutter with no tile of its own so it costs the day cells as little
 * width as possible. A week the driver did not work shows an em dash, matching
 * the year level's empty months; a week entirely still to come shows nothing at
 * all and holds its place silently.
 */
function RailCell({ row, onOpen }: { row: CalendarWeekRow; onOpen: (weekStart: string) => void }) {
  if (row.isFuture) return <span aria-hidden="true" />;

  const start = parseISODate(row.weekStart);
  const startDay = start.getDate();

  return (
    <button
      type="button"
      className={cn('cal-rail', row.total === 0 && 'empty')}
      aria-label={`Open week of ${String(startDay)} ${formatMonthLong(start)}`}
      onClick={() => {
        onOpen(row.weekStart);
      }}
    >
      <span className="cal-rail-amt mono">{row.total > 0 ? formatGBPWhole(row.total) : '—'}</span>
      <span className="cal-rail-date">
        {startDay} {formatMonthShort(start)}
      </span>
    </button>
  );
}
