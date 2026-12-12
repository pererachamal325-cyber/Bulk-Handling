import React, { useMemo, useState } from 'react';
import { Check, Download, Plus, Trash2, X } from 'lucide-react';
import type {
  AccessRequest,
  LiveStockItem,
  ReportFilter,
  Role,
  TransactionRecord,
  WarehouseMember,
} from '../types';
import { exportLiveStockCsv, exportReportsCsv } from '../utils/storage';

/* -------------------------------------------------------------------------- */
/* 1. ADMIN UPLOADS                                                           */
/* -------------------------------------------------------------------------- */
interface AdminUploadsViewProps {
  locations: string[];
  arrivalCount: number;
  onImportLocationsText: (rawText: string, clearPaste?: () => void) => void;
  onImportArrivalText: (rawText: string, clearPaste?: () => void) => void;
  onClearArrivalReport: () => void;
}

export const AdminUploadsView: React.FC<AdminUploadsViewProps> = ({
  locations,
  arrivalCount,
  onImportLocationsText,
  onImportArrivalText,
  onClearArrivalReport,
}) => {
  const [pasteLocations, setPasteLocations] = useState('');
  const [pasteArrival, setPasteArrival] = useState('');

  const handleFileRead = (
    e: React.ChangeEvent<HTMLInputElement>,
    cb: (text: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = typeof ev.target?.result === 'string' ? ev.target.result : '';
      cb(content);
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <section className="space-y-4 animate-pop">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              Location Master CSV (Headerless)
            </h2>
          </div>
          <div className="text-xs font-mono text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
            Location
          </div>
          <input
            type="file"
            accept=".csv,.txt"
            onChange={(e) => handleFileRead(e, (text) => onImportLocationsText(text))}
            className="block w-full text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-emerald-600 file:text-white hover:file:bg-emerald-700 cursor-pointer"
          />
          <textarea
            rows={3}
            value={pasteLocations}
            onChange={(e) => setPasteLocations(e.target.value)}
            placeholder={'A-01-01\nA-01-02'}
            className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-emerald-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              if (!pasteLocations.trim()) return;
              onImportLocationsText(pasteLocations, () => setPasteLocations(''));
            }}
            className="w-full min-h-[40px] py-2 px-4 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition-colors"
          >
            Upload Locations
          </button>
        </div>

        <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
          <div className="flex items-center justify-between pb-2.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="font-bold text-sm text-slate-900 dark:text-slate-100">
              Arrival Report CSV (Headerless)
            </h2>
          </div>
          <div className="text-xs font-mono text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
            PartNo, Description, WDR, YYYY-MM-DD, Qty
          </div>
          <input
            type="file"
            accept=".csv,.txt"
            onChange={(e) => handleFileRead(e, (text) => onImportArrivalText(text))}
            className="block w-full text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 cursor-pointer"
          />
          <textarea
            rows={3}
            value={pasteArrival}
            onChange={(e) => setPasteArrival(e.target.value)}
            placeholder="P-1001,Product Name,WDR-01,2027-05-01,100"
            className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={() => {
              if (!pasteArrival.trim()) return;
              onImportArrivalText(pasteArrival, () => setPasteArrival(''));
            }}
            className="w-full min-h-[40px] py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
          >
            Upload Arrival Report
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-amber-300 dark:border-amber-800/80 flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="font-bold text-sm text-slate-900 dark:text-slate-100 block">
            Clear Arrival Transit Report
          </span>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Pending Arrival Lines:{' '}
            <strong className="font-mono tabular-nums text-slate-800 dark:text-slate-200">
              {arrivalCount}
            </strong>
          </span>
        </div>
        <button
          type="button"
          onClick={onClearArrivalReport}
          className="min-h-[40px] px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
        >
          <Trash2 className="w-3.5 h-3.5" />
          <span>Clear Arrival</span>
        </button>
      </div>

      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="font-semibold text-xs text-slate-600 dark:text-slate-400">
            Locations (<span className="font-mono tabular-nums">{locations.length}</span>)
          </span>
        </div>
        {locations.length === 0 ? (
          <p className="text-xs text-slate-400">No locations uploaded yet.</p>
        ) : (
          <div className="flex flex-wrap gap-2 text-xs font-mono font-semibold text-slate-700 dark:text-slate-300">
            {locations.map((loc) => (
              <span
                key={loc}
                className="px-2.5 py-1 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
              >
                {loc}
              </span>
            ))}
          </div>
        )}
      </div>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. ADMIN REPORTS                                                           */
/* -------------------------------------------------------------------------- */
interface AdminReportsViewProps {
  transactions: TransactionRecord[];
  onEditTransaction: (tx: TransactionRecord) => void;
  onRemoveTransaction: (tx: TransactionRecord) => void;
}

export const AdminReportsView: React.FC<AdminReportsViewProps> = ({
  transactions,
  onEditTransaction,
  onRemoveTransaction,
}) => {
  const [filter, setFilter] = useState<ReportFilter>('ALL');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return transactions.filter((tx) => {
      const matchType = filter === 'ALL' || tx.type === filter;
      const matchSearch =
        q === '' ||
        tx.partNumber.toLowerCase().includes(q) ||
        tx.description.toLowerCase().includes(q) ||
        tx.wdr.toLowerCase().includes(q) ||
        tx.location.toLowerCase().includes(q) ||
        tx.userId.toLowerCase().includes(q);
      return matchType && matchSearch;
    });
  }, [transactions, filter, search]);

  return (
    <section className="space-y-4 animate-pop">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-lg border border-slate-200 dark:border-slate-800">
            {(['ALL', 'INBOUND', 'OUTBOUND'] as ReportFilter[]).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setFilter(t)}
                className={`min-h-[34px] px-3 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  filter === t
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                {t === 'ALL' ? 'All' : t === 'INBOUND' ? 'Inbound' : 'Outbound'}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2 flex-1 sm:flex-initial justify-end">
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search Part, Description, WDR, Location, User..."
              aria-label="Search transaction reports"
              className="w-full sm:w-64 min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => exportReportsCsv(filtered)}
              disabled={filtered.length === 0}
              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-500 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-3 font-semibold">Part No</th>
                <th className="py-2.5 px-3 font-semibold">Description</th>
                <th className="py-2.5 px-3 font-semibold">WDR</th>
                <th className="py-2.5 px-3 font-semibold">Expire</th>
                <th className="py-2.5 px-3 font-semibold text-right">Qty</th>
                <th className="py-2.5 px-3 font-semibold">Location</th>
                <th className="py-2.5 px-3 font-semibold">Type</th>
                <th className="py-2.5 px-3 font-semibold">User ID</th>
                <th className="py-2.5 px-3 font-semibold">Timestamp</th>
                <th className="py-2.5 px-3 font-semibold text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={10} className="py-8 text-center text-slate-400">
                    No transaction records
                  </td>
                </tr>
              ) : (
                filtered.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {tx.partNumber}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                      {tx.description}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-700 dark:text-slate-300">
                      {tx.wdr}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {tx.expireDate}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-slate-900 dark:text-slate-100">
                      {tx.quantity}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      {tx.location}
                    </td>
                    <td className="py-2.5 px-3">
                      <span
                        className={`font-semibold ${
                          tx.type === 'INBOUND'
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : 'text-rose-700 dark:text-rose-400'
                        }`}
                      >
                        {tx.type}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 font-semibold text-slate-700 dark:text-slate-300">
                      {tx.userId}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                      {tx.timestamp}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEditTransaction(tx)}
                        className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold mr-1.5 hover:border-indigo-500"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveTransaction(tx)}
                        className="px-2.5 py-1 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/60"
                      >
                        Remove
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. ADMIN LIVE STOCK                                                        */
/* -------------------------------------------------------------------------- */
interface AdminLiveStockViewProps {
  liveStock: LiveStockItem[];
  onImportLiveStockText: (rawText: string, clearPaste?: () => void) => void;
  onAddStock: () => void;
  onEditStock: (item: LiveStockItem) => void;
  onDeleteStock: (item: LiveStockItem) => void;
}

export const AdminLiveStockView: React.FC<AdminLiveStockViewProps> = ({
  liveStock,
  onImportLiveStockText,
  onAddStock,
  onEditStock,
  onDeleteStock,
}) => {
  const [pasteCsv, setPasteCsv] = useState('');
  const [search, setSearch] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return liveStock.filter(
      (s) =>
        q === '' ||
        s.location.toLowerCase().includes(q) ||
        s.partNumber.toLowerCase().includes(q) ||
        s.description.toLowerCase().includes(q) ||
        s.wdr.toLowerCase().includes(q)
    );
  }, [liveStock, search]);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = typeof ev.target?.result === 'string' ? ev.target.result : '';
      onImportLiveStockText(content);
      e.target.value = '';
    };
    reader.readAsText(file);
  };

  return (
    <section className="space-y-4 animate-pop">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="pb-2 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-bold text-sm text-slate-900 dark:text-slate-100">
            Live Stock CSV (Headerless)
          </h2>
        </div>
        <div className="text-xs font-mono text-slate-600 dark:text-slate-400 bg-slate-50 dark:bg-slate-950 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-800">
          Location, PartNo, Description, WDR, YYYY-MM-DD, Qty
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-start">
          <input
            type="file"
            accept=".csv,.txt"
            onChange={handleFileUpload}
            className="block w-full text-xs text-slate-500 dark:text-slate-400 file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-600 file:text-white hover:file:bg-indigo-700 cursor-pointer"
          />
          <div className="space-y-2">
            <textarea
              rows={2}
              value={pasteCsv}
              onChange={(e) => setPasteCsv(e.target.value)}
              placeholder="A-01-01,P-1001,Product Name,WDR-01,2027-05-01,100"
              className="w-full p-2.5 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => {
                if (!pasteCsv.trim()) return;
                onImportLiveStockText(pasteCsv, () => setPasteCsv(''));
              }}
              className="w-full min-h-[38px] py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition-colors"
            >
              Upload Live Stock
            </button>
          </div>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search Live Stock..."
          aria-label="Search live stock"
          className="flex-1 min-w-[200px] sm:max-w-xs min-h-[38px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
        />
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportLiveStockCsv(filtered)}
            disabled={filtered.length === 0}
            className="min-h-[38px] px-3 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-500 disabled:opacity-50 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onAddStock}
            className="min-h-[38px] px-3.5 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Add Stock</span>
          </button>
        </div>
      </div>

      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-100 dark:bg-slate-800/80 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                <th className="py-2.5 px-3 font-semibold">Location</th>
                <th className="py-2.5 px-3 font-semibold">Part No</th>
                <th className="py-2.5 px-3 font-semibold">Description</th>
                <th className="py-2.5 px-3 font-semibold">WDR</th>
                <th className="py-2.5 px-3 font-semibold">Expire</th>
                <th className="py-2.5 px-3 font-semibold text-right">Qty</th>
                <th className="py-2.5 px-3 font-semibold text-center">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">
                    No live stock items
                  </td>
                </tr>
              ) : (
                filtered.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="py-2.5 px-3 font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                      {s.location}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {s.partNumber}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700 dark:text-slate-200">
                      {s.description}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-medium text-slate-700 dark:text-slate-300">
                      {s.wdr}
                    </td>
                    <td className="py-2.5 px-3 font-mono tabular-nums text-slate-600 dark:text-slate-300">
                      {s.expireDate}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {s.quantity}
                    </td>
                    <td className="py-2.5 px-3 text-center whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => onEditStock(s)}
                        className="px-2.5 py-1 rounded-md bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold mr-1.5 hover:border-indigo-500"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteStock(s)}
                        className="px-2.5 py-1 rounded-md bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/60"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. ADMIN USERS & ACCESS REQUESTS                                           */
/* -------------------------------------------------------------------------- */
interface AdminUsersViewProps {
  currentUid: string;
  members: WarehouseMember[];
  accessRequests: AccessRequest[];
  onApproveRequest: (req: AccessRequest, role: Role) => void;
  onRejectRequest: (req: AccessRequest) => void;
  onToggleRole: (member: WarehouseMember) => void;
  onToggleActive: (member: WarehouseMember) => void;
  onRemoveMember: (member: WarehouseMember) => void;
}

export const AdminUsersView: React.FC<AdminUsersViewProps> = ({
  currentUid,
  members,
  accessRequests,
  onApproveRequest,
  onRejectRequest,
  onToggleRole,
  onToggleActive,
  onRemoveMember,
}) => {
  const pendingRequests = useMemo(
    () => accessRequests.filter((r) => r.status === 'pending'),
    [accessRequests]
  );

  return (
    <section className="space-y-4 animate-pop">
      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="font-bold text-sm text-slate-900 dark:text-slate-100">
            Pending Access Requests
          </h2>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {pendingRequests.length} pending
          </span>
        </div>

        {pendingRequests.length === 0 ? (
          <p className="text-xs text-slate-400 py-2">
            No pending access requests. When a team member signs in with Google on another device and requests access, they will appear here live.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {pendingRequests.map((req) => (
              <div
                key={req.uid}
                className="py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                    {req.fullName}
                  </div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {req.email}
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => onApproveRequest(req, 'user')}
                    className="min-h-[34px] px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Approve User</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onApproveRequest(req, 'admin')}
                    className="min-h-[34px] px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold whitespace-nowrap"
                  >
                    Approve Admin
                  </button>
                  <button
                    type="button"
                    onClick={() => onRejectRequest(req)}
                    className="min-h-[34px] px-2.5 py-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Decline</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 space-y-2">
        <div className="flex items-center justify-between mb-2">
          <h3 className="font-bold text-sm text-slate-900 dark:text-slate-100">
            Authorized Warehouse Team
          </h3>
          <span className="text-xs font-mono tabular-nums text-slate-500 dark:text-slate-400">
            {members.length} member{members.length === 1 ? '' : 's'}
          </span>
        </div>

        {members.length === 0 ? (
          <div className="py-4 text-center text-xs text-slate-400">No members yet</div>
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {members.map((m) => {
              const isSelf = m.uid === currentUid;
              return (
                <div
                  key={m.uid}
                  className="py-3 flex flex-wrap items-center justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center gap-2 text-xs">
                      <span className="font-semibold text-slate-900 dark:text-slate-100">
                        {m.fullName}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                        {m.role.toUpperCase()}
                      </span>
                      <span aria-hidden="true" className="text-slate-300 dark:text-slate-700">
                        ·
                      </span>
                      <span
                        className={`font-semibold ${
                          m.active
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {m.active ? 'Active' : 'Suspended'}
                      </span>
                    </div>
                    <div className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                      {m.email} · ID: {m.operatorCode}
                    </div>
                  </div>

                  {!isSelf && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onToggleRole(m)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:border-indigo-500 whitespace-nowrap"
                      >
                        Make {m.role === 'admin' ? 'User' : 'Admin'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onToggleActive(m)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold hover:border-amber-500 whitespace-nowrap"
                      >
                        {m.active ? 'Suspend' : 'Activate'}
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveMember(m)}
                        className="min-h-[34px] px-2.5 py-1 rounded-lg bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-400 text-xs font-semibold hover:bg-rose-100 dark:hover:bg-rose-900/60 whitespace-nowrap"
                      >
                        Remove
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
