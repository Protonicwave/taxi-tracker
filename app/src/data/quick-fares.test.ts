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
  doc: vi.fn(() => ({ path: 'settings/quickFares' })),
  onSnapshot: onSnapshotMock,
  setDoc: setDocMock,
}));
vi.mock('@/lib/firebase/db', () => ({ db: {} }));

const {
  QUICK_FARE_DEFAULTS,
  addQuickFare,
  removeQuickFare,
  updateQuickFare,
  useQuickFaresSubscription,
} = await import('./quick-fares');

/** Renders the subscription hook and hands back the captured listeners. */
function subscribe() {
  let onNext: SnapshotListener = () => undefined;
  let onError: ErrorListener = () => undefined;
  onSnapshotMock.mockImplementation((_ref, next: SnapshotListener, error: ErrorListener) => {
    onNext = next;
    onError = error;
    return unsubscribeMock;
  });
  const rendered = renderHook(() => useQuickFaresSubscription());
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

describe('useQuickFaresSubscription', () => {
  it('delivers the default presets immediately while the document loads', () => {
    const { rendered } = subscribe();
    expect(rendered.result.current.amounts).toEqual([5, 10, 15]);
    expect(rendered.result.current.status).toBe('loading');
  });

  it('keeps the defaults when no document exists yet', () => {
    const { rendered, emit } = subscribe();
    emit(missingSnapshot());
    expect(rendered.result.current.amounts).toEqual(QUICK_FARE_DEFAULTS);
    expect(rendered.result.current.status).toBe('ready');
  });

  it('delivers the stored presets in their stored order', () => {
    const { rendered, emit } = subscribe();
    emit(docSnapshot({ amounts: [20, 3, 7.5, 40] }));
    expect(rendered.result.current.amounts).toEqual([20, 3, 7.5, 40]);
    expect(rendered.result.current.status).toBe('ready');
  });

  it('falls back to the defaults for an unreadable document', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { rendered, emit } = subscribe();
    emit(docSnapshot({ amounts: ['five', 10] }));
    expect(rendered.result.current.amounts).toEqual(QUICK_FARE_DEFAULTS);
    expect(rendered.result.current.status).toBe('ready');
    warn.mockRestore();
  });

  it('surfaces a subscription error and keeps the last known amounts usable', () => {
    const { rendered, emit, fail } = subscribe();
    emit(docSnapshot({ amounts: [4, 8] }));
    fail(new Error('permission-denied'));
    expect(rendered.result.current.status).toBe('error');
    expect(rendered.result.current.error).toBeInstanceOf(Error);
    expect(rendered.result.current.amounts).toEqual([4, 8]);
  });

  it('stops listening on unmount', () => {
    const { rendered } = subscribe();
    rendered.unmount();
    expect(unsubscribeMock).toHaveBeenCalledTimes(1);
  });
});

describe('addQuickFare', () => {
  it('appends the new preset and writes the whole list', async () => {
    await addQuickFare([5, 10, 15], 7.5);
    expect(setDocMock).toHaveBeenCalledWith(expect.anything(), {
      amounts: [5, 10, 15, 7.5],
    });
  });

  it('rejects at the cap of four without writing', async () => {
    await expect(addQuickFare([5, 10, 15, 20], 25)).rejects.toThrow(/no more than four/i);
    expect(setDocMock).not.toHaveBeenCalled();
  });

  it.each([0, -3, Number.NaN, Number.POSITIVE_INFINITY])(
    'rejects the invalid amount %s without writing',
    async (amount) => {
      await expect(addQuickFare([5], amount)).rejects.toThrow(/more than £0\.00/);
      expect(setDocMock).not.toHaveBeenCalled();
    },
  );
});

describe('updateQuickFare', () => {
  it('replaces the preset at the index, keeping the order', async () => {
    await updateQuickFare([5, 10, 15], 1, 12.5);
    expect(setDocMock).toHaveBeenCalledWith(expect.anything(), {
      amounts: [5, 12.5, 15],
    });
  });

  it('rejects a £0 value without writing', async () => {
    await expect(updateQuickFare([5, 10], 0, 0)).rejects.toThrow(/more than £0\.00/);
    expect(setDocMock).not.toHaveBeenCalled();
  });

  it.each([-1, 3, 1.5])('rejects the out-of-range index %s without writing', async (index) => {
    await expect(updateQuickFare([5, 10, 15], index, 20)).rejects.toThrow(/no quick fare/i);
    expect(setDocMock).not.toHaveBeenCalled();
  });
});

describe('removeQuickFare', () => {
  it('writes the list without the removed preset', async () => {
    await removeQuickFare([5, 10, 15], 0);
    expect(setDocMock).toHaveBeenCalledWith(expect.anything(), {
      amounts: [10, 15],
    });
  });

  it('rejects removing the last remaining preset without writing', async () => {
    await expect(removeQuickFare([5], 0)).rejects.toThrow(/last quick fare/i);
    expect(setDocMock).not.toHaveBeenCalled();
  });

  it('rejects an out-of-range index without writing', async () => {
    await expect(removeQuickFare([5, 10], 2)).rejects.toThrow(/no quick fare/i);
    expect(setDocMock).not.toHaveBeenCalled();
  });
});
