import { formatGBPWhole } from '@/lib/currency';
import { formatMonthLong, parseISODate } from '@/lib/date';
import { formatWeekRange, type CalendarWeekListItem } from './weekSelection';

/** Week totals as full-width lines, with bars against the best week listed. */
export function WeekList({
  title,
  weeks,
  onOpenWeek,
}: {
  title: string;
  weeks: readonly CalendarWeekListItem[];
  onOpenWeek: (weekStart: string) => void;
}) {
  const best = Math.max(...weeks.map((week) => week.total));
  return (
    <section className="cal-weeks" aria-label={title}>
      <h3>{title}</h3>
      {weeks.map(({ weekStart, total }) => {
        const start = parseISODate(weekStart);
        return (
          <button
            key={weekStart}
            type="button"
            className="cal-weekline"
            aria-label={`Open week of ${String(start.getDate())} ${formatMonthLong(start)}`}
            onClick={() => {
              onOpenWeek(weekStart);
            }}
          >
            <span>{formatWeekRange(weekStart)}</span>
            <span>
              {total > 0 ? (
                <span
                  className="cal-weekline-bar"
                  style={{ width: `${String(Math.max(4, (total / best) * 100))}%` }}
                />
              ) : null}
            </span>
            <b className="mono">{total > 0 ? formatGBPWhole(total) : 'None'}</b>
          </button>
        );
      })}
    </section>
  );
}
