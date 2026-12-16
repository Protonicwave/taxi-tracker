import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fare } from '@/test/fare';
import { saveCsv, toCsv } from './recordsCsv';

describe('toCsv', () => {
  it('writes a header and one CRLF row per record, oldest first', () => {
    const csv = toCsv([
      fare({
        id: 'b',
        date: '2026-07-02',
        amount: 12.5,
        paymentMethod: 'card',
        createdAt: new Date('2026-07-02T08:00:00Z'),
      }),
      fare({ id: 'c', date: '2026-07-01', createdAt: new Date('2026-07-01T10:00:00Z') }),
      fare({
        id: 'a',
        date: '2026-07-01',
        amount: 40,
        type: 'expense',
        category: 'fuel',
        createdAt: new Date('2026-07-01T09:00:00Z'),
      }),
    ]);
    expect(csv).toBe(
      'date,amount,type,category,payment,note,created_at,id\r\n' +
        '2026-07-01,40.00,expense,fuel,,,2026-07-01T09:00:00.000Z,a\r\n' +
        '2026-07-01,10.00,income,standard_fare,,,2026-07-01T10:00:00.000Z,c\r\n' +
        '2026-07-02,12.50,income,standard_fare,card,,2026-07-02T08:00:00.000Z,b\r\n',
    );
  });

  it('quotes commas, quotes and line breaks', () => {
    const csv = toCsv([fare({ id: 'x,y', note: 'Airport, "return"\nlate' })]);
    expect(csv.split('\r\n')[1]).toContain(',"Airport, ""return""\nlate",');
    expect(csv.split('\r\n')[1]).toMatch(/,"x,y"$/);
  });

  it('stops a note running as a spreadsheet formula', () => {
    for (const note of ['=SUM(A1)', '+1', '-1', '@x']) {
      expect(toCsv([fare({ note })]).split('\r\n')[1]).toContain(`,'${note},`);
    }
  });

  it('writes a refund correction as a negative amount', () => {
    expect(toCsv([fare({ amount: -5 })]).split('\r\n')[1]).toContain(',-5.00,');
  });
});

describe('saveCsv', () => {
  const share = vi.fn<(data: ShareData) => Promise<void>>();
  const createObjectURL = vi.fn(() => 'blob:records');
  const revokeObjectURL = vi.fn();

  beforeEach(() => {
    share.mockReset().mockResolvedValue(undefined);
    vi.stubGlobal('URL', { createObjectURL, revokeObjectURL });
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'canShare');
    Reflect.deleteProperty(navigator, 'share');
  });

  function allowSharing(canShare: boolean) {
    Object.assign(navigator, { canShare: () => canShare, share });
  }

  it('opens the share sheet with the file where files can be shared', async () => {
    allowSharing(true);
    await saveCsv('taxi.csv', 'a,b\r\n');
    const file = share.mock.calls[0]?.[0].files?.[0];
    expect(file?.name).toBe('taxi.csv');
    expect(file?.type).toBe('text/csv');
    const reader = new FileReader();
    const read = new Promise((resolve) => reader.addEventListener('load', resolve));
    reader.readAsText(file as File);
    await read;
    expect(reader.result).toBe('a,b\r\n');
    expect(createObjectURL).not.toHaveBeenCalled();
  });

  it('treats a cancelled share sheet as done', async () => {
    allowSharing(true);
    share.mockRejectedValue(new DOMException('Cancelled', 'AbortError'));
    await expect(saveCsv('taxi.csv', '')).resolves.toBeUndefined();
  });

  it('passes on any other share failure', async () => {
    allowSharing(true);
    share.mockRejectedValue(new DOMException('Denied', 'NotAllowedError'));
    await expect(saveCsv('taxi.csv', '')).rejects.toThrow('Denied');
  });

  it.each([
    ['cannot share files', () => allowSharing(false)],
    ['has no share API', () => undefined],
  ])('downloads the file when the browser %s', async (_name, setUp) => {
    vi.useFakeTimers();
    setUp();
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    await saveCsv('taxi.csv', 'a\r\n');
    const link = click.mock.contexts[0] as HTMLAnchorElement;
    expect(link.download).toBe('taxi.csv');
    expect(link.href).toBe('blob:records');
    expect(share).not.toHaveBeenCalled();
    expect(revokeObjectURL).not.toHaveBeenCalled();
    vi.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:records');
  });
});
