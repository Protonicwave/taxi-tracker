import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { QueryDocumentSnapshot, QuerySnapshot } from 'firebase/firestore';

// A stand-in for Firestore's `Timestamp`, shared through `vi.hoisted` so the
// same class reference reaches both the mocked module (where the tolerant
// reader's `z.instanceof(Timestamp)` checks against it) and these tests (which
// construct the stored `createdAt` values). Defined here, not at module scope,
// because a `vi.mock` factory may only reference hoisted values.
const { onSnapshotMock, unsubscribeMock, FakeTimestamp } = vi.hoisted(() => {
  class FakeTimestampImpl {
    private readonly millis: number;
    constructor(millis: number) {
      this.millis = millis;
    }
    toDate(): Date {
      return new Date(this.millis);
    }
  }
  return {
    onSnapshotMock: vi.fn(),
    unsubscribeMock: vi.fn(),
    FakeTimestamp: FakeTimestampImpl,
  };
});

// The module under test only touches Firestore through these; the db module is
// stubbed so no Firebase app is ever initialised in the test run.
vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({})),
  query: vi.fn((ref: unknown) => ref),
  orderBy: vi.fn(() => ({})),
  onSnapshot: onSnapshotMock,
  addDoc: vi.fn(() => Promise.resolve()),
  updateDoc: vi.fn(() => Promise.resolve()),
  deleteDoc: vi.fn(() => Promise.resolve()),
  doc: vi.fn(() => ({})),
  serverTimestamp: vi.fn(() => ({})),
  Timestamp: FakeTimestamp,
}));
vi.mock('@/lib/firebase/db', () => ({ db: {} }));

const { useTransactionsSubscription } = await import('./transactions');

type SnapshotListener = (snapshot: QuerySnapshot) => void;
type ErrorListener = (error: Error) => void;
type DocChange = { type: 'added' | 'modified' | 'removed'; doc: QueryDocumentSnapshot };

/**
 * A stored document with its own `data` spy, so a test can count exactly how
 * many times that one document was parsed (the reader calls `data()` once per
 * parse).
 */
function makeDoc(id: string, data: Record<string, unknown> | null) {
  const spy = vi.fn(() => data);
  const doc = { id, data: spy } as unknown as QueryDocumentSnapshot;
  return { id, doc, spy };
}

/** A readable fare document with a resolvable `createdAt`. */
function validFare(id: string, overrides: Record<string, unknown> = {}) {
  return makeDoc(id, {
    date: '2026-07-24',
    amount: 12.5,
    type: 'income',
    category: 'standard_fare',
    note: '',
    createdAt: new FakeTimestamp(1000),
    ...overrides,
  });
}

function makeSnapshot(opts: {
  docs: QueryDocumentSnapshot[];
  changes: DocChange[];
  fromCache?: boolean;
  pendingWrites?: boolean;
}): QuerySnapshot {
  return {
    docs: opts.docs,
    size: opts.docs.length,
    docChanges: () => opts.changes,
    metadata: {
      fromCache: opts.fromCache ?? false,
      hasPendingWrites: opts.pendingWrites ?? false,
    },
  } as unknown as QuerySnapshot;
}

/** Renders the subscription hook and hands back the captured listeners. */
function subscribe() {
  let onNext: SnapshotListener = () => undefined;
  let onError: ErrorListener = () => undefined;
  // Real signature: onSnapshot(query, options, onNext, onError). Read the two
  // listeners positionally so no unused parameters are named.
  onSnapshotMock.mockImplementation((...capturedArgs: unknown[]) => {
    onNext = capturedArgs[2] as SnapshotListener;
    onError = capturedArgs[3] as ErrorListener;
    return unsubscribeMock;
  });
  const rendered = renderHook(() => useTransactionsSubscription());
  return {
    rendered,
    emit: (snapshot: QuerySnapshot) => act(() => onNext(snapshot)),
    fail: (error: Error) => act(() => onError(error)),
  };
}

function ids(result: { transactions: readonly { id: string }[] }): string[] {
  return result.transactions.map((t) => t.id);
}

beforeEach(() => {
  vi.restoreAllMocks();
  vi.clearAllMocks();
  // The dev-only timing and dropped-row diagnostics run under vitest; silence
  // them so the run stays clean.
  vi.spyOn(console, 'info').mockImplementation(() => undefined);
  vi.spyOn(console, 'debug').mockImplementation(() => undefined);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useTransactionsSubscription', () => {
  it('parses every stored fare once on the first snapshot, newest first', () => {
    const a = validFare('a');
    const b = validFare('b');
    const { rendered, emit } = subscribe();

    emit(
      makeSnapshot({
        docs: [a.doc, b.doc],
        changes: [
          { type: 'added', doc: a.doc },
          { type: 'added', doc: b.doc },
        ],
      }),
    );

    expect(rendered.result.current.status).toBe('ready');
    expect(ids(rendered.result.current)).toEqual(['a', 'b']);
    expect(rendered.result.current.droppedCount).toBe(0);
    expect(a.spy).toHaveBeenCalledTimes(1);
    expect(b.spy).toHaveBeenCalledTimes(1);
  });

  it('reports ready with an empty list for an empty collection', () => {
    const { rendered, emit } = subscribe();
    emit(makeSnapshot({ docs: [], changes: [] }));
    expect(rendered.result.current.status).toBe('ready');
    expect(rendered.result.current.transactions).toEqual([]);
    expect(rendered.result.current.droppedCount).toBe(0);
  });

  it('adds one fare by parsing only that one document', () => {
    const a = validFare('a');
    const b = validFare('b');
    const { rendered, emit } = subscribe();
    emit(
      makeSnapshot({
        docs: [a.doc, b.doc],
        changes: [
          { type: 'added', doc: a.doc },
          { type: 'added', doc: b.doc },
        ],
      }),
    );
    expect(a.spy).toHaveBeenCalledTimes(1);
    expect(b.spy).toHaveBeenCalledTimes(1);

    const c = validFare('c');
    emit(
      makeSnapshot({
        docs: [c.doc, a.doc, b.doc],
        changes: [{ type: 'added', doc: c.doc }],
      }),
    );

    expect(ids(rendered.result.current)).toEqual(['c', 'a', 'b']);
    expect(c.spy).toHaveBeenCalledTimes(1);
    // The unchanged documents are read from the cache, not re-parsed.
    expect(a.spy).toHaveBeenCalledTimes(1);
    expect(b.spy).toHaveBeenCalledTimes(1);
  });

  it('ignores a metadata-only fire: parses nothing and keeps the state reference', () => {
    const a = validFare('a');
    const { rendered, emit } = subscribe();
    emit(makeSnapshot({ docs: [a.doc], changes: [{ type: 'added', doc: a.doc }] }));
    const previous = rendered.result.current;
    expect(a.spy).toHaveBeenCalledTimes(1);

    // Same documents, no changes, identical served flags: a pure no-op.
    emit(makeSnapshot({ docs: [a.doc], changes: [] }));

    expect(rendered.result.current).toBe(previous);
    expect(a.spy).toHaveBeenCalledTimes(1);
  });

  it('moves only the served flags on a metadata fire, reusing the transactions array', () => {
    const a = validFare('a');
    const { rendered, emit } = subscribe();
    emit(
      makeSnapshot({ docs: [a.doc], changes: [{ type: 'added', doc: a.doc }], fromCache: true }),
    );
    const previousState = rendered.result.current;
    const previousArray = previousState.transactions;
    expect(previousState.fromCache).toBe(true);

    // Server confirms the read: only fromCache flips, no document changed.
    emit(makeSnapshot({ docs: [a.doc], changes: [], fromCache: false }));

    expect(rendered.result.current).not.toBe(previousState);
    expect(rendered.result.current.fromCache).toBe(false);
    expect(rendered.result.current.transactions).toBe(previousArray);
    expect(a.spy).toHaveBeenCalledTimes(1);
  });

  it('tracks pendingWrites straight from the snapshot metadata', () => {
    const a = validFare('a');
    const { rendered, emit } = subscribe();
    emit(makeSnapshot({ docs: [a.doc], changes: [{ type: 'added', doc: a.doc }], pendingWrites: true }));
    expect(rendered.result.current.pendingWrites).toBe(true);

    emit(makeSnapshot({ docs: [a.doc], changes: [], pendingWrites: false }));
    expect(rendered.result.current.pendingWrites).toBe(false);
  });

  it('drops a removed document from the list and keeps droppedCount right', () => {
    const a = validFare('a');
    const b = validFare('b');
    const { rendered, emit } = subscribe();
    emit(
      makeSnapshot({
        docs: [a.doc, b.doc],
        changes: [
          { type: 'added', doc: a.doc },
          { type: 'added', doc: b.doc },
        ],
      }),
    );
    expect(ids(rendered.result.current)).toEqual(['a', 'b']);

    emit(makeSnapshot({ docs: [a.doc], changes: [{ type: 'removed', doc: b.doc }] }));
    expect(ids(rendered.result.current)).toEqual(['a']);
    expect(rendered.result.current.droppedCount).toBe(0);

    // A later no-op fire must not resurrect the removed document.
    const stable = rendered.result.current;
    emit(makeSnapshot({ docs: [a.doc], changes: [] }));
    expect(rendered.result.current).toBe(stable);
    expect(ids(rendered.result.current)).toEqual(['a']);
  });

  it('upgrades createdAt from the estimate to the server value, re-parsing only that document', () => {
    const a = validFare('a', { createdAt: new FakeTimestamp(1000) });
    const b = validFare('b');
    const { rendered, emit } = subscribe();
    emit(
      makeSnapshot({
        docs: [a.doc, b.doc],
        changes: [
          { type: 'added', doc: a.doc },
          { type: 'added', doc: b.doc },
        ],
        pendingWrites: true,
      }),
    );
    expect(rendered.result.current.transactions.find((t) => t.id === 'a')?.createdAt.getTime()).toBe(
      1000,
    );

    // The server resolves the timestamp: a real data change on that one doc.
    const aResolved = validFare('a', { createdAt: new FakeTimestamp(5000) });
    emit(
      makeSnapshot({
        docs: [aResolved.doc, b.doc],
        changes: [{ type: 'modified', doc: aResolved.doc }],
        pendingWrites: false,
      }),
    );

    expect(rendered.result.current.transactions.find((t) => t.id === 'a')?.createdAt.getTime()).toBe(
      5000,
    );
    expect(rendered.result.current.pendingWrites).toBe(false);
    expect(aResolved.spy).toHaveBeenCalledTimes(1);
    // The other document was not touched by this fire.
    expect(b.spy).toHaveBeenCalledTimes(1);
  });

  it('validates an unreadable row once and never re-checks it', () => {
    const good = validFare('good');
    const bad = makeDoc('bad', { amount: 'not-a-number' });
    const { rendered, emit } = subscribe();
    emit(
      makeSnapshot({
        docs: [good.doc, bad.doc],
        changes: [
          { type: 'added', doc: good.doc },
          { type: 'added', doc: bad.doc },
        ],
      }),
    );
    expect(ids(rendered.result.current)).toEqual(['good']);
    expect(rendered.result.current.droppedCount).toBe(1);
    expect(bad.spy).toHaveBeenCalledTimes(1);

    // A later data-change fire rebuilds the list; the bad row must be read from
    // the cache as "unreadable", never validated a second time.
    const c = validFare('c');
    emit(
      makeSnapshot({
        docs: [c.doc, good.doc, bad.doc],
        changes: [{ type: 'added', doc: c.doc }],
      }),
    );
    expect(ids(rendered.result.current)).toEqual(['c', 'good']);
    expect(rendered.result.current.droppedCount).toBe(1);
    expect(bad.spy).toHaveBeenCalledTimes(1);
  });

  it('keeps droppedCount correct when an unreadable row is later removed', () => {
    const good = validFare('good');
    const bad = makeDoc('bad', {});
    const { rendered, emit } = subscribe();
    emit(
      makeSnapshot({
        docs: [good.doc, bad.doc],
        changes: [
          { type: 'added', doc: good.doc },
          { type: 'added', doc: bad.doc },
        ],
      }),
    );
    expect(rendered.result.current.droppedCount).toBe(1);

    emit(makeSnapshot({ docs: [good.doc], changes: [{ type: 'removed', doc: bad.doc }] }));
    expect(ids(rendered.result.current)).toEqual(['good']);
    expect(rendered.result.current.droppedCount).toBe(0);
  });

  it('passes a stored payment method through to the mapped fare', () => {
    const a = validFare('a', { paymentMethod: 'card' });
    const { rendered, emit } = subscribe();
    emit(makeSnapshot({ docs: [a.doc], changes: [{ type: 'added', doc: a.doc }] }));
    expect(rendered.result.current.transactions[0]?.paymentMethod).toBe('card');
  });

  it('maps a fare with no stored method to an undefined method (no guess)', () => {
    // `validFare` writes no `paymentMethod`, mirroring a legacy/imported row.
    const a = validFare('a');
    const { rendered, emit } = subscribe();
    emit(makeSnapshot({ docs: [a.doc], changes: [{ type: 'added', doc: a.doc }] }));
    expect(rendered.result.current.transactions[0]?.paymentMethod).toBeUndefined();
  });

  it('surfaces a subscription error while keeping the last known list', () => {
    const a = validFare('a');
    const { rendered, emit, fail } = subscribe();
    emit(makeSnapshot({ docs: [a.doc], changes: [{ type: 'added', doc: a.doc }] }));
    fail(new Error('permission-denied'));

    expect(rendered.result.current.status).toBe('error');
    expect(rendered.result.current.error).toBeInstanceOf(Error);
    expect(ids(rendered.result.current)).toEqual(['a']);
  });

  it('stops listening on unmount', () => {
    const { rendered } = subscribe();
    rendered.unmount();
    expect(unsubscribeMock).toHaveBeenCalledTimes(1);
  });
});
