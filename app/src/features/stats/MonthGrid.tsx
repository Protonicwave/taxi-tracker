import { cn } from '@/lib/cn';
import { formatGBPWhole } from '@/lib/currency';
import type { CalendarWeekDay, CalendarWeekRow } from './weekSelection';
import { WEEKDAY_NAMES } from './weekdayNames';
import { WeekList } from './WeekList';

// Rows are full Monday-to-Sunday weeks, so the first and last reach into the
// neighbouring months. Those spill days are drawn faded so each week's total
// matches a row the user can see whole. Spill days are inert and hidden from
// screen readers, so tab order and announcements cover only the month's days.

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
    <>
      <div className="cal-grid">
        {WEEKDAY_NAMES.map((name) => (
          <span key={name} className="cal-dow" aria-hidden="true">
            {name}
          </span>
        ))}
        {rows.flatMap((row) =>
          row.days.map((day) => (
            <DayCell key={day.date} day={day} monthName={monthName} onOpen={onOpenDay} />
          )),
        )}
      </div>
      <WeekList title="Weeks" weeks={rows.filter((row) => !row.isFuture)} onOpenWeek={onOpenWeek} />
    </>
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
    day.bin !== null && `heat b${String(day.bin)}`,
    day.state === 'off' && 'off',
    day.state === 'future' && 'future',
    day.isToday && 'today',
  );
  const content = (
    <>
      {day.day}
      {day.state === 'worked' ? <b className="mono">{formatGBPWhole(day.total)}</b> : null}
    </>
  );

  if (!day.inMonth) {
    return (
      <span className={cn(state, 'spill')} aria-hidden="true">
        {content}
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
      {content}
    </button>
  );
}
