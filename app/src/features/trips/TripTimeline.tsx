import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { CATEGORY_META } from '@/domain/category';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { formatGBP } from '@/lib/currency';
import { formatTime } from '@/lib/date';
import type { TodayEntry } from './types';

interface TripTimelineProps {
  /** Today's fares, in the data layer's order (newest first). */
  entries: readonly TodayEntry[];
  /** Open the editor for a fare. */
  onEdit: (id: string) => void;
  /** Delete a fare. */
  onDelete: (id: string) => void;
}

/** How far a row is pushed from the one above it, when the delete is revealed. */
const DELETE_WIDTH = 76;
/** Drag past this to count as a swipe (open) rather than a tap (edit). */
const OPEN_THRESHOLD = 38;
/** Ignore sub-pixel jitter so a plain tap still opens the editor. */
const TAP_SLOP = 4;

/**
 * Minutes between two fares -> pixels of rail between their rows, clamped so a
 * burst of quick fares clusters tight and a quiet spell stretches the rail.
 * Mirrors the mockup's `gapPx`.
 */
function gapPx(minutes: number): number {
  return Math.round(Math.max(8, Math.min(40, 6 + minutes * 0.6)));
}

interface TimelineRow {
  entry: TodayEntry;
  /** Running takings up to and including this fare, in GBP. */
  cumulative: number;
  /** Gap to the row above (newer), in px; `null` for the newest row. */
  marginTop: number | null;
  /** Position in the first-load cascade, or `null` after the first paint. */
  staggerIndex: number | null;
  /** Whether this row plays the spring entrance this render. */
  animate: boolean;
}

/**
 * Today's fares as a time-proportional timeline: rows are spaced by the real
 * minutes between fares, a running total climbs the rail, and each node takes
 * its category's accent. Rows spring in (a staggered cascade on first load, a
 * single spring for a newly added fare). Swipe a row left to reveal delete, or
 * tap it to edit; both controls stay in the DOM with their labels so keyboard
 * and screen-reader users can still operate them. Motion degrades under the
 * global reduced-motion guard.
 */
export function TripTimeline({ entries, onEdit, onDelete }: TripTimelineProps) {
  // Ids we have already shown. `null` until the first commit, so the first paint
  // staggers every row and afterwards only a genuinely new fare springs in.
  const seenIds = useRef<Set<string> | null>(null);
  const firstLoad = seenIds.current === null;

  const rows = useMemo<TimelineRow[]>(() => {
    // Oldest first for the running total and the between-fare gaps.
    const asc = [...entries].sort(
      (a, b) => a.createdAt.getTime() - b.createdAt.getTime() || (a.id < b.id ? -1 : 1),
    );
    const cumulativeById = new Map<string, number>();
    let pennies = 0;
    for (const entry of asc) {
      pennies += Math.round(entry.amount * 100); // sum in pennies to avoid float drift
      cumulativeById.set(entry.id, pennies / 100);
    }

    // Newest first for display; space each row by the gap to the one above it.
    const desc = asc.slice().reverse();
    return desc.map((entry, index) => {
      const newer = desc[index - 1];
      const marginTop =
        newer === undefined
          ? null
          : gapPx((newer.createdAt.getTime() - entry.createdAt.getTime()) / 60_000);
      return {
        entry,
        cumulative: cumulativeById.get(entry.id) ?? entry.amount,
        marginTop,
        staggerIndex: firstLoad ? index : null,
        animate: firstLoad || !seenIds.current?.has(entry.id),
      };
    });
  }, [entries, firstLoad]);

  useEffect(() => {
    seenIds.current = new Set(entries.map((entry) => entry.id));
  }, [entries]);

  return (
    <ol className="timeline">
      {rows.map((row) => (
        <SwipeRow
          key={row.entry.id}
          row={row}
          onEdit={() => onEdit(row.entry.id)}
          onDelete={() => onDelete(row.entry.id)}
        />
      ))}
    </ol>
  );
}

interface SwipeRowProps {
  row: TimelineRow;
  onEdit: () => void;
  onDelete: () => void;
}

function SwipeRow({ row, onEdit, onDelete }: SwipeRowProps) {
  const { entry, cumulative, marginTop, staggerIndex, animate } = row;
  const meta = CATEGORY_META[entry.category];
  const accent = accentVar(meta.accent);
  const amountLabel = formatGBP(entry.amount);

  const [open, setOpen] = useState(false);
  const surfaceRef = useRef<HTMLButtonElement>(null);
  const startX = useRef(0);
  const startY = useRef(0);
  const delta = useRef(0);
  const dragging = useRef(false);
  const moved = useRef(false);
  // Which way the gesture committed: `null` until the finger has moved far
  // enough to tell a horizontal swipe from a vertical scroll. Once `'v'`, we
  // let go entirely so the browser scrolls the list; once `'h'`, we own it.
  const axis = useRef<'h' | 'v' | null>(null);

  const setSurface = (transform: string, transition: string) => {
    const surface = surfaceRef.current;
    if (!surface) return;
    surface.style.transform = transform;
    surface.style.transition = transition;
  };

  const onPointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    dragging.current = true;
    moved.current = false;
    axis.current = null;
    startX.current = event.clientX;
    startY.current = event.clientY;
    setSurface(`translateX(${open ? -DELETE_WIDTH : 0}px)`, 'none');
  };

  const onPointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (!dragging.current) return;
    const travel = event.clientX - startX.current;
    const rise = event.clientY - startY.current;

    // Decide the gesture's axis once, on the first meaningful movement, by
    // comparing horizontal against vertical travel. If it's a vertical scroll,
    // bail out and hand the touch back to the browser — never capture it. Only
    // a clearly-horizontal drag becomes a swipe.
    if (axis.current === null && Math.max(Math.abs(travel), Math.abs(rise)) > TAP_SLOP) {
      if (Math.abs(travel) > Math.abs(rise)) {
        axis.current = 'h';
        moved.current = true;
        surfaceRef.current?.setPointerCapture(event.pointerId);
      } else {
        axis.current = 'v';
        dragging.current = false;
        setSurface('', '');
        return;
      }
    }
    if (axis.current !== 'h') return;

    // Clamp between fully open and a touch of overscroll to the right.
    delta.current = Math.min(0, Math.max(-90, travel + (open ? -DELETE_WIDTH : 0)));
    setSurface(`translateX(${delta.current}px)`, 'none');
  };

  const endDrag = () => {
    if (!dragging.current) return;
    dragging.current = false;
    // Hand transform back to the CSS class so it animates to its resting state.
    setSurface('', '');
    setOpen(delta.current < -OPEN_THRESHOLD);
  };

  const onClick = () => {
    // A swipe that moved the surface must not also trigger the editor.
    if (moved.current) {
      moved.current = false;
      return;
    }
    setOpen(false);
    onEdit();
  };

  const surfaceStyle: CSSProperties | undefined =
    animate && staggerIndex !== null ? { animationDelay: `${staggerIndex * 35}ms` } : undefined;

  return (
    <li className="tl-item" style={marginTop === null ? undefined : { marginTop }}>
      <span className="tl-node" aria-hidden="true" style={{ '--node': accent } as CSSProperties} />
      <div className={cn('swipe-track', open && 'is-open')}>
        <button
          type="button"
          className="swipe-delete"
          aria-label={`Delete ${meta.label} of ${amountLabel}`}
          onClick={onDelete}
        >
          Delete
        </button>
        <button
          ref={surfaceRef}
          type="button"
          className={cn('swipe-surface tl-row', animate && 'row-enter')}
          style={surfaceStyle}
          aria-label={`Edit ${meta.label} of ${amountLabel}`}
          onClick={onClick}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <span className="tl-body">
            <span className="tl-name">{meta.label}</span>
            <span className="tl-time mono">{formatTime(entry.createdAt)}</span>
          </span>
          <span className="tl-right">
            <span className="tl-amt mono">{amountLabel}</span>
            <span className="tl-cum mono">{formatGBP(cumulative)}</span>
          </span>
        </button>
      </div>
    </li>
  );
}
