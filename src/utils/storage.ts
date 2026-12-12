import type { ArrivalItem, LiveStockItem, TransactionRecord } from '../types';

export const THEME_KEY = 'bulk_handling_theme';

export function loadSavedTheme(): 'light' | 'dark' {
  try {
    return localStorage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function persistTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    // ignore storage errors
  }
}

export function formatTimestamp(date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

export function compareFefo(a: { expireDate: string }, b: { expireDate: string }): number {
  const ta = new Date(a.expireDate).getTime();
  const tb = new Date(b.expireDate).getTime();
  if (Number.isNaN(ta) && Number.isNaN(tb)) return 0;
  if (Number.isNaN(ta)) return 1;
  if (Number.isNaN(tb)) return -1;
  return ta - tb;
}

export function parseLocationsCSV(rawText: string, existingLocations: string[]): string[] {
  const lines = rawText
    .split(/[\r\n,]+/)
    .map((l) => l.trim().toUpperCase())
    .filter(Boolean);
  return Array.from(new Set(lines)).filter((loc) => !existingLocations.includes(loc));
}

export function parseArrivalCSV(rawText: string): ArrivalItem[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const parsed: ArrivalItem[] = [];

  lines.forEach((line, idx) => {
    const cols = line.split(',').map((c) => c.trim());
    if (cols.length >= 5) {
      const [partNumber, description, wdr, expireDate, qtyStr] = cols;
      const quantity = parseInt(qtyStr, 10);
      if (partNumber && description && wdr && expireDate && !Number.isNaN(quantity) && quantity > 0) {
        parsed.push({
          id: `arr-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          partNumber: partNumber.toUpperCase(),
          description,
          wdr: wdr.toUpperCase(),
          expireDate,
          quantity,
        });
      }
    }
  });

  return parsed;
}

export interface ParsedLiveStockRow {
  location: string;
  partNumber: string;
  description: string;
  wdr: string;
  expireDate: string;
  quantity: number;
}

export function parseLiveStockCSV(rawText: string): ParsedLiveStockRow[] {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const parsed: ParsedLiveStockRow[] = [];

  lines.forEach((line) => {
    const cols = line.split(',').map((c) => c.trim());
    if (cols.length >= 6) {
      const [location, partNumber, description, wdr, expireDate, qtyStr] = cols;
      const quantity = parseInt(qtyStr, 10);
      if (
        location &&
        partNumber &&
        description &&
        wdr &&
        expireDate &&
        !Number.isNaN(quantity) &&
        quantity > 0
      ) {
        parsed.push({
          location: location.toUpperCase(),
          partNumber: partNumber.toUpperCase(),
          description,
          wdr: wdr.toUpperCase(),
          expireDate,
          quantity,
        });
      }
    }
  });

  return parsed;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

export function exportReportsCsv(transactions: TransactionRecord[]): void {
  const header = ['Part No', 'Description', 'WDR', 'Expire', 'Qty', 'Location', 'Type', 'User ID', 'Timestamp'];
  const rows = transactions.map((tx) =>
    [
      tx.partNumber,
      tx.description,
      tx.wdr,
      tx.expireDate,
      tx.quantity,
      tx.location,
      tx.type,
      tx.userId,
      tx.timestamp,
    ]
      .map(escapeCsvCell)
      .join(',')
  );
  downloadTextFile(
    `bulk-handling-reports-${new Date().toISOString().slice(0, 10)}.csv`,
    [header.join(','), ...rows].join('\n'),
    'text/csv;charset=utf-8;'
  );
}

export function exportLiveStockCsv(liveStock: LiveStockItem[]): void {
  const header = ['Location', 'Part No', 'Description', 'WDR', 'Expire', 'Qty'];
  const rows = liveStock.map((item) =>
    [item.location, item.partNumber, item.description, item.wdr, item.expireDate, item.quantity]
      .map(escapeCsvCell)
      .join(',')
  );
  downloadTextFile(
    `bulk-handling-live-stock-${new Date().toISOString().slice(0, 10)}.csv`,
    [header.join(','), ...rows].join('\n'),
    'text/csv;charset=utf-8;'
  );
}
