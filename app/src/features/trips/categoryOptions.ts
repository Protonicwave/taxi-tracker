import { CATEGORY_META, FARE_CATEGORIES } from '@/domain/category';
import type { FareCategory } from '@/domain/transaction';
import type { SegmentedOption } from '@/ui/Segmented';

/** The fare categories as segmented-control options, in display order. */
export const CATEGORY_OPTIONS: readonly SegmentedOption<FareCategory>[] = FARE_CATEGORIES.map(
  (category) => ({ value: category, label: CATEGORY_META[category].label }),
);
