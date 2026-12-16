import { Fragment } from 'react';
import { cn } from '@/lib/cn';
import { formatGBPWhole } from '@/lib/currency';
import { formatMonthLong, formatMonthShort, parseISODate } from '@/lib/date';
import type { CalendarWeekDay, CalendarWeekRow } from './weekSelection';

// Rows are full Monday-to-Sunday weeks, so the first and last reach into the
// neighbouring months. Those spill days are drawn faded so each rail total
// matches a row the user can see whole. Spill days are inert and hidden from
// screen readers, so tab order and announcements cover only the month's days.

const WEEKDAY_HEADERS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export function MonthGrid({
  rows,
  monthName,
  onOpenDay,
  onOpenWeek,
}: {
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
 * An unworked week shows a dash, matching the year level's empty months. A
 * week entirely in the future renders an empty placeholder.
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
