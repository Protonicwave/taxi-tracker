import type { SegmentedOption } from '@/ui/Segmented';
import type { StatsPeriod } from './statsSelection';

/** The Stats periods as segmented-control options, in display order. */
export const PERIOD_OPTIONS: readonly SegmentedOption<StatsPeriod>[] = [
  { value: 'week', label: 'Week' },
  { value: 'month', label: 'Month' },
  { value: 'year', label: 'Year' },
];

/** The headline label for each period, e.g. "This week". */
export const PERIOD_LABEL: Record<StatsPeriod, string> = {
  week: 'This week',
  month: 'This month',
  year: 'This year',
};
