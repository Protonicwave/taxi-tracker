import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { DocumentSnapshot } from 'firebase/firestore';

type SnapshotListener = (snapshot: DocumentSnapshot) => void;
type ErrorListener = (error: Error) => void;

const { onSnapshotMock, setDocMock, unsubscribeMock } = vi.hoisted(() => ({
  onSnapshotMock: vi.fn(),
  setDocMock: vi.fn(() => Promise.resolve()),
  unsubscribeMock: vi.fn(),
}));

// The module under test may only touch Firestore through these; the db module
// is stubbed so no Firebase app is ever initialised in the test run.
vi.mock('firebase/firestore', () => ({
  doc: vi.fn(() => ({ path: 'settings/day' })),
  onSnapshot: onSnapshotMock,
  setDoc: setDocMock,
}));
vi.mock('@/lib/firebase/db', () => ({ db: {} }));

const { setDayBoundary, useDayBoundarySubscription } = await import('./day-boundary');

/** The 3:00 am default, as minutes past midnight. */
const DEFAULT_MINUTES = 180;

/** Renders the subscription hook and hands back the captured listeners. */
function subscribe() {
  let onNext: SnapshotListener = () => undefined;
  let onError: ErrorListener = () => undefined;
  onSnapshotMock.mockImplementation((_ref, next: SnapshotListener, error: ErrorListener) => {
    onNext = next;
    onError = error;
    return unsubscribeMock;
  });
  const rendered = renderHook(() => useDayBoundarySubscription());
  return {
    rendered,
    emit: (snapshot: DocumentSnapshot) => act(() => onNext(snapshot)),
    fail: (error: Error) => act(() => onError(error)),
  };
}

function docSnapshot(data: unknown): DocumentSnapshot {
  return { exists: () => true, data: () => data } as unknown as DocumentSnapshot;
}

function missingSnapshot(): DocumentSnapshot {
  return { exists: () => false, data: () => undefined } as unknown as DocumentSnapshot;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('useDayBoundarySubscription', () => {
  it('delivers the 3:00 am default immediately while the document loads', () => {
    const { rendered } = subscribe();
    expect(rendered.result.current.boundaryMinutes).toBe(DEFAULT_MINUTES);
    expect(rendered.result.current.status).toBe('loading');
  });

  it('keeps the default when no document exists yet', () => {
    const { rendered, emit } = subscribe();
    emit(missingSnapshot());
    expect(rendered.result.current.boundaryMinutes).toBe(DEFAULT_MINUTES);
    expect(rendered.result.current.status).toBe('ready');
  });

  it('delivers a stored boundary', () => {
    const { rendered, emit } = subscribe();
    emit(docSnapshot({ boundaryMinutes: 240 }));
    expect(rendered.result.current.boundaryMinutes).toBe(240);
    expect(rendered.result.current.status).toBe('ready');
  });

  it('delivers a stored midnight, which is the feature turned off', () => {
    const { rendered, emit } = subscribe();
    emit(docSnapshot({ boundaryMinutes: 0 }));
    expect(rendered.result.current.boundaryMinutes).toBe(0);
  });

  it.each([
    ['an unreadable value', { boundaryMinutes: '3am' }],
    ['a missing field', { somethingElse: 180 }],
    ['a boundary past 6:00 am', { boundaryMinutes: 420 }],
    ['a negative boundary', { boundaryMinutes: -60 }],
    ['a boundary off the half hour', { boundaryMinutes: 195 }],
  ])('falls back to the default for %s', (_label, data) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { rendered, emit } = subscribe();
    emit(docSnapshot(data));
    expect(rendered.result.current.boundaryMinutes).toBe(DEFAULT_MINUTES);
    expect(rendered.result.current.status).toBe('ready');
    warn.mockRestore();
  });

  it('surfaces a subscription error and keeps the last known boundary usable', () => {
    const { rendered, emit, fail } = subscribe();
    emit(docSnapshot({ boundaryMinutes: 120 }));
    fail(new Error('permission-denied'));
    expect(rendered.result.current.status).toBe('error');
    expect(rendered.result.current.error).toBeInstanceOf(Error);
    expect(rendered.result.current.boundaryMinutes).toBe(120);
  });

  it('stops listening on unmount', () => {
    const { rendered } = subscribe();
    rendered.unmount();
    expect(unsubscribeMock).toHaveBeenCalledTimes(1);
  });
});

describe('setDayBoundary', () => {
  it.each([0, 30, 180, 360])('writes the valid boundary %i', async (minutes) => {
    await setDayBoundary(minutes);
    expect(setDocMock).toHaveBeenCalledWith(expect.anything(), { boundaryMinutes: minutes });
  });

  it.each([-30, 390, 45, 180.5, Number.NaN])(
    'rejects the out-of-bounds value %s without writing',
    async (minutes) => {
      await expect(setDayBoundary(minutes)).rejects.toThrow(/half hour/i);
      expect(setDocMock).not.toHaveBeenCalled();
    },
  );
});
