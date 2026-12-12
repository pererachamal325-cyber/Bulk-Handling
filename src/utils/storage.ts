import type {
  AppState,
  ArrivalItem,
  LiveStockItem,
  TransactionRecord,
  TransactionType,
} from '../types';

export const STORAGE_KEY = 'bulk_handling_state_v3';
export const THEME_KEY = 'bulk_handling_theme';

export function getDefaultState(): AppState {
  return {
    adminAccount: null,
    adminPassword: '1234',
    users: [],
    locations: [],
    arrivalTransit: [],
    liveStock: [],
    transactions: [],
  };
}

export function loadState(): AppState {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return { ...getDefaultState(), ...parsed };
    }
  } catch {
    // ignore storage errors
  }
  const initial = getDefaultState();
  saveState(initial);
  return initial;
}

export function saveState(stateObj: AppState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(stateObj));
  } catch {
    // ignore storage errors
  }
}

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

export function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
}

export function addOrMergeLiveStock(
  stock: LiveStockItem[],
  entry: {
    partNumber: string;
    description: string;
    wdr: string;
    expireDate: string;
    quantity: number;
    location: string;
  }
): LiveStockItem[] {
  const part = entry.partNumber.trim().toUpperCase();
  const wdr = entry.wdr.trim().toUpperCase();
  const location = entry.location.trim().toUpperCase();
  const qty = Number(entry.quantity);

  const existingIndex = stock.findIndex(
    (s) =>
      s.partNumber.toUpperCase() === part &&
      s.wdr.toUpperCase() === wdr &&
      s.expireDate === entry.expireDate &&
      s.location.toUpperCase() === location
  );

  if (existingIndex !== -1) {
    return stock.map((item, idx) =>
      idx === existingIndex ? { ...item, quantity: item.quantity + qty } : item
    );
  }

  return [
    ...stock,
    {
      id: createId('stk'),
      partNumber: part,
      description: entry.description.trim(),
      wdr,
      expireDate: entry.expireDate,
      quantity: qty,
      location,
    },
  ];
}

export function createTransactionRecord(params: {
  partNumber: string;
  description: string;
  wdr: string;
  expireDate: string;
  quantity: number;
  location: string;
  type: TransactionType;
  userId: string;
}): TransactionRecord {
  return {
    id: createId('tx'),
    partNumber: params.partNumber.toUpperCase(),
    description: params.description,
    wdr: params.wdr.toUpperCase(),
    expireDate: params.expireDate,
    quantity: params.quantity,
    location: params.location.toUpperCase(),
    type: params.type,
    userId: params.userId,
    timestamp: formatTimestamp(),
  };
}

export function applyStockAdjustmentForTransaction(
  liveStock: LiveStockItem[],
  tx: TransactionRecord,
  newPart: string,
  newWdr: string,
  newExpire: string,
  newLoc: string,
  newQty: number,
  isRemoval: boolean
): LiveStockItem[] {
  let nextStock = liveStock.map((item) => ({ ...item }));
  const oldQty = Number(tx.quantity);
  const oldSign = tx.type === 'INBOUND' ? 1 : -1;
  const newSign = isRemoval ? 0 : tx.type === 'INBOUND' ? 1 : -1;
  const effectiveNewQty = isRemoval ? 0 : Number(newQty);

  const sameBucket =
    tx.partNumber.toUpperCase() === newPart.toUpperCase() &&
    tx.wdr.toUpperCase() === newWdr.toUpperCase() &&
    tx.expireDate === newExpire &&
    tx.location.toUpperCase() === newLoc.toUpperCase();

  if (sameBucket && !isRemoval) {
    const netDelta = newSign * effectiveNewQty - oldSign * oldQty;
    if (netDelta !== 0) {
      const targetIdx = nextStock.findIndex(
        (s) =>
          s.partNumber.toUpperCase() === newPart.toUpperCase() &&
          s.wdr.toUpperCase() === newWdr.toUpperCase() &&
          s.expireDate === newExpire &&
          s.location.toUpperCase() === newLoc.toUpperCase()
      );
      if (netDelta > 0) {
        nextStock = addOrMergeLiveStock(nextStock, {
          partNumber: newPart,
          description: tx.description,
          wdr: newWdr,
          expireDate: newExpire,
          quantity: netDelta,
          location: newLoc,
        });
      } else if (targetIdx !== -1) {
        nextStock[targetIdx].quantity = Math.max(0, nextStock[targetIdx].quantity + netDelta);
        if (nextStock[targetIdx].quantity === 0) {
          nextStock = nextStock.filter((_, idx) => idx !== targetIdx);
        }
      }
    }
    return nextStock;
  }

  // Reverse old transaction impact
  const reverseQty = oldSign * oldQty;
  if (reverseQty > 0) {
    const oldIdx = nextStock.findIndex(
      (s) =>
        s.partNumber.toUpperCase() === tx.partNumber.toUpperCase() &&
        s.wdr.toUpperCase() === tx.wdr.toUpperCase() &&
        s.expireDate === tx.expireDate &&
        s.location.toUpperCase() === tx.location.toUpperCase()
    );
    if (oldIdx !== -1) {
      nextStock[oldIdx].quantity = Math.max(0, nextStock[oldIdx].quantity - reverseQty);
      if (nextStock[oldIdx].quantity === 0) {
        nextStock = nextStock.filter((_, idx) => idx !== oldIdx);
      }
    }
  } else if (reverseQty < 0) {
    nextStock = addOrMergeLiveStock(nextStock, {
      partNumber: tx.partNumber,
      description: tx.description,
      wdr: tx.wdr,
      expireDate: tx.expireDate,
      quantity: Math.abs(reverseQty),
      location: tx.location,
    });
  }

  // Apply new transaction impact if not removing
  if (!isRemoval) {
    const forwardQty = newSign * effectiveNewQty;
    if (forwardQty > 0) {
      nextStock = addOrMergeLiveStock(nextStock, {
        partNumber: newPart,
        description: tx.description,
        wdr: newWdr,
        expireDate: newExpire,
        quantity: forwardQty,
        location: newLoc,
      });
    } else if (forwardQty < 0) {
      const newIdx = nextStock.findIndex(
        (s) =>
          s.partNumber.toUpperCase() === newPart.toUpperCase() &&
          s.wdr.toUpperCase() === newWdr.toUpperCase() &&
          s.expireDate === newExpire &&
          s.location.toUpperCase() === newLoc.toUpperCase()
      );
      if (newIdx !== -1) {
        nextStock[newIdx].quantity = Math.max(0, nextStock[newIdx].quantity - Math.abs(forwardQty));
        if (nextStock[newIdx].quantity === 0) {
          nextStock = nextStock.filter((_, idx) => idx !== newIdx);
        }
      }
    }
  }

  return nextStock;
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
