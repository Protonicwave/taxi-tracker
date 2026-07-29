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
  /** Today's fares, in the data layer's order (newest first). */
  entries: readonly TodayEntry[];
  /** The fare whose amount plays the just-saved flash, if any (one-shot). */
  justSavedId?: string | null;
  /** Open the editor for a fare. */
  onEdit: (id: string) => void;
  /** Delete a fare. */
  onDelete: (id: string) => void;
}

/** How far a card is pushed to reveal the delete behind it. */
const DELETE_WIDTH = 76;
/** Drag past this to count as a swipe (open) rather than a tap (edit). */
const OPEN_THRESHOLD = 38;
/** Ignore sub-pixel jitter so a plain tap still opens the editor. */
const TAP_SLOP = 4;

interface CardRow {
  entry: TodayEntry;
  /** Position in the first-load cascade, or `null` after the first paint. */
  staggerIndex: number | null;
  /** Whether this card plays the spring entrance this render. */
  animate: boolean;
}

/**
 * Today's fares as a dense single column of compact cards, newest first. Each
 * card is a filled tile with a slim category-accent bar down its left edge, the
 * category and time on the left and the fare amount flush right. Cards spring in
 * (a staggered cascade on first load, a single spring for a newly added fare).
 * Swipe a card left to reveal delete, or tap it to edit; both controls stay in
 * the DOM with their labels so keyboard and screen-reader users can still
 * operate them. Motion degrades under the global reduced-motion guard.
 */
export function TripList({ entries, justSavedId, onEdit, onDelete }: TripListProps) {
  // Ids we have already shown. `null` until the first commit, so the first paint
  // staggers every card and afterwards only a genuinely new fare springs in.
  const seenIds = useRef<Set<string> | null>(null);
  const firstLoad = seenIds.current === null;

  // The data layer already hands us today's fares newest first, so render them
  // in order; we only tag each with its entrance state.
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
  /** Play the just-saved green flash on this card's amount. */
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

  // The accent bar's colour rides on the surface, so it slides with the card.
  const surfaceStyle = { '--accent-bar': accent } as CSSProperties;
  // The entrance plays on the track, never on the surface: the surface is the
  // opaque lid over the delete button, so fading *it* in would show the red
  // through every card on open. Fading the whole track brings both layers up
  // together. The staggered delay rides along with the animation.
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
