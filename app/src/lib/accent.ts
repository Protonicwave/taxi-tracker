import type { AccentToken } from '@/domain/category';

/** Resolve a domain accent token to its CSS colour variable. */
export function accentVar(accent: AccentToken): string {
  return `var(--color-${accent})`;
}
