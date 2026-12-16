import { beforeEach, describe, expect, it, vi } from 'vitest';

// The module under test only touches Firestore through these; the db module is
// stubbed so no Firebase app is ever initialised in the test run.
const { addDocMock, updateDocMock, serverTimestampSentinel } = vi.hoisted(() => ({
  addDocMock: vi.fn(() => Promise.resolve()),
  updateDocMock: vi.fn(() => Promise.resolve()),
  serverTimestampSentinel: { __serverTimestamp: true },
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(() => ({ path: 'transactions' })),
  doc: vi.fn((_db: unknown, collectionName: string, id: string) => ({ path: `${collectionName}/${id}` })),
  addDoc: addDocMock,
  updateDoc: updateDocMock,
  serverTimestamp: vi.fn(() => serverTimestampSentinel),
  // Referenced by the module's tolerant reader at import time only.
  onSnapshot: vi.fn(),
  deleteDoc: vi.fn(() => Promise.resolve()),
  orderBy: vi.fn(() => ({})),
  query: vi.fn((ref: unknown) => ref),
  Timestamp: class {},
}));
vi.mock('@/lib/firebase/db', () => ({ db: {} }));

const { addFare, editFare } = await import('./transactions');

beforeEach(() => {
  vi.clearAllMocks();
});

describe('addFare', () => {
  it('writes the payment method on the new document', async () => {
    await addFare({ date: '2026-07-24', amount: 12.5, category: 'standard_fare', paymentMethod: 'card' });
    expect(addDocMock).toHaveBeenCalledTimes(1);
    expect(addDocMock).toHaveBeenCalledWith(expect.anything(), {
      date: '2026-07-24',
      amount: 12.5,
      type: 'income',
      category: 'standard_fare',
      paymentMethod: 'card',
      note: '',
      createdAt: serverTimestampSentinel,
    });
  });

  it('carries a cash fare through as cash', async () => {
    await addFare({ date: '2026-07-24', amount: 8, category: 'school_run', paymentMethod: 'cash' });
    expect(addDocMock).toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ paymentMethod: 'cash' }),
    );
  });
});

describe('editFare', () => {
  it('writes the payment method when it is the only change', async () => {
    await editFare('id1', { paymentMethod: 'cash' });
    expect(updateDocMock).toHaveBeenCalledTimes(1);
    // An exact match proves no other field is written alongside it.
    expect(updateDocMock).toHaveBeenCalledWith(expect.anything(), { paymentMethod: 'cash' });
  });

  it('omits the payment method when the change does not include it', async () => {
    await editFare('id1', { amount: 20 });
    // An exact match with only `amount` proves `paymentMethod` is not written.
    expect(updateDocMock).toHaveBeenCalledWith(expect.anything(), { amount: 20 });
  });

  it('writes only the fields present, method alongside the others', async () => {
    await editFare('id1', { amount: 15, category: 'school_run', paymentMethod: 'card' });
    expect(updateDocMock).toHaveBeenCalledWith(expect.anything(), {
      amount: 15,
      category: 'school_run',
      paymentMethod: 'card',
    });
  });
});

const { addCost } = await import('./transactions');

describe('addCost', () => {
  it('writes an expense with no payment method', async () => {
    await addCost({ date: '2026-07-24', amount: 45.2, category: 'fuel' });
    expect(addDocMock).toHaveBeenCalledWith(expect.anything(), {
      date: '2026-07-24',
      amount: 45.2,
      type: 'expense',
      category: 'fuel',
      note: '',
      createdAt: serverTimestampSentinel,
    });
  });
});
