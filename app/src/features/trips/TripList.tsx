import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, PointerEvent as ReactPointerEvent } from 'react';
import { CATEGORY_META } from '@/domain/category';
import { accentVar } from '@/lib/accent';
import { cn } from '@/lib/cn';
import { formatGBP } from '@/lib/currency';
import { formatTime } from '@/lib/date';
import { PaymentTag } from './PaymentTag';
import type { TodayEntry } from './types';

interface TripListProps {
  /** Today's fares, newest first. */
  entries: readonly TodayEntry[];
  /** The fare whose amount plays the just-saved flash, if any. */
  justSavedId?: string | null;
  onEdit: (id: string) => void;
  onDelete: (id: string) => void;
}

/** How far a card is pushed to reveal the delete behind it. */
const DELETE_WIDTH = 76;
/** Drag past this to count as a swipe (open) rather than a tap (edit). */
const OPEN_THRESHOLD = 38;
/** Movement below this still counts as a tap. */
const TAP_SLOP = 4;

interface CardRow {
  entry: TodayEntry;
  /** Position in the first-load cascade, or `null` after the first paint. */
  staggerIndex: number | null;
  /** Whether this card plays the spring entrance this render. */
  animate: boolean;
}

/**
 * Today's fares as compact cards. Swipe left to reveal delete, tap to edit.
 * Both controls stay in the DOM with labels so keyboard and screen-reader
 * users can reach them.
 */
export function TripList({ entries, justSavedId, onEdit, onDelete }: TripListProps) {
  // `null` until the first commit, so the first paint staggers every card and
  // afterwards only a new fare animates in.
  const seenIds = useRef<Set<string> | null>(null);
  const firstLoad = seenIds.current === null;

  const rows = useMemo<CardRow[]>(
    () =>
      entries.map((entry, index) => ({
        entry,
        staggerIndex: firstLoad ? index : null,
        animate: firstLoad || !seenIds.current?.has(entry.id),
      })),
    [entries, firstLoad],
  );

  useEffect(() => {
    seenIds.current = new Set(entries.map((entry) => entry.id));
  }, [entries]);

  return (
    <ol className="trip-list">
      {rows.map((row) => (
        <SwipeRow
          key={row.entry.id}
          row={row}
          flash={row.entry.id === justSavedId}
          onEdit={() => onEdit(row.entry.id)}
          onDelete={() => onDelete(row.entry.id)}
        />
      ))}
    </ol>
  );
}

interface SwipeRowProps {
  row: CardRow;
  flash: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

function SwipeRow({ row, flash, onEdit, onDelete }: SwipeRowProps) {
  const { entry, staggerIndex, animate } = row;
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
  // `null` until the gesture's axis is known. A vertical gesture is left to
  // the browser to scroll; a horizontal one is a swipe.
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

    // Decide the axis once. A vertical scroll must never be captured.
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

    delta.current = Math.min(0, Math.max(-90, travel + (open ? -DELETE_WIDTH : 0)));
    setSurface(`translateX(${delta.current}px)`, 'none');
  };

  const endDrag = () => {
    if (!dragging.current) return;
    dragging.current = false;
    // Hand the transform back to CSS so it animates to rest.
    setSurface('', '');
    setOpen(delta.current < -OPEN_THRESHOLD);
  };

  const onClick = () => {
    if (moved.current) {
      moved.current = false;
      return;
    }
    setOpen(false);
    onEdit();
  };

  // Set on the surface so the accent bar slides with the card.
  const surfaceStyle = { '--accent-bar': accent } as CSSProperties;
  // The entrance plays on the track, not the surface: the surface covers the
  // delete button, so fading it alone would show the red through.
  const trackStyle =
    animate && staggerIndex !== null
      ? ({ animationDelay: `${staggerIndex * 35}ms` } as CSSProperties)
      : undefined;

  return (
    <li>
      <div
        className={cn('swipe-track', open && 'is-open', animate && 'row-enter')}
        style={trackStyle}
      >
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
          className="swipe-surface card-row"
          style={surfaceStyle}
          aria-label={`Edit ${meta.label} of ${amountLabel}`}
          onClick={onClick}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
        >
          <span className="card-body">
            <span className="card-name">{meta.label}</span>
            <span className="card-meta">
              <span className="card-time mono">{formatTime(entry.createdAt)}</span>
              <PaymentTag method={entry.paymentMethod} />
            </span>
          </span>
          <span className={cn('card-amt mono', flash && 'card-amt-flash')}>{amountLabel}</span>
        </button>
      </div>
    </li>
  );
}
