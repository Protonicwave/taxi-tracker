import type { Transaction } from '@/domain/transaction';

const HEADER = ['date', 'amount', 'type', 'category', 'payment', 'note', 'created_at', 'id'];

function quote(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

/** A note starting with `=`, `+`, `-` or `@` would run as a spreadsheet formula. */
function text(value: string): string {
  return quote(/^[=+\-@]/.test(value) ? `'${value}` : value);
}

/** RFC 4180 CSV of every record, oldest first, with CRLF line endings. */
export function toCsv(transactions: readonly Transaction[]): string {
  const rows = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.getTime() - b.createdAt.getTime())
    .map((t) =>
      [
        t.date,
        t.amount.toFixed(2),
        t.type,
        t.category,
        t.paymentMethod ?? '',
        text(t.note),
        t.createdAt.toISOString(),
        quote(t.id),
      ].join(','),
    );
  return [HEADER.join(','), ...rows].join('\r\n') + '\r\n';
}

/**
 * Opens the share sheet where the browser can share files, as an iPhone
 * home-screen app can, and downloads the file elsewhere. Cancelling the
 * share sheet is not an error.
 */
export async function saveCsv(filename: string, csv: string): Promise<void> {
  const file = new File([csv], filename, { type: 'text/csv' });
  if (typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      throw error;
    }
    return;
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}
