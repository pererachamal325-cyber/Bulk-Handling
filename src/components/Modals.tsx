import React, { useEffect, useMemo, useRef, useState } from 'react';
import { X } from 'lucide-react';
import type { ArrivalItem, LiveStockItem, TransactionRecord } from '../types';

/* -------------------------------------------------------------------------- */
/* 1. CREATE ADMIN SETUP MODAL                                                */
/* -------------------------------------------------------------------------- */
interface CreateAdminModalProps {
  open: boolean;
  initialAdminId: string;
  onSave: (adminId: string, fullName: string, password: string) => void;
}

export const CreateAdminModal: React.FC<CreateAdminModalProps> = ({
  open,
  initialAdminId,
  onSave,
}) => {
  const [adminId, setAdminId] = useState(initialAdminId);
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    if (open) {
      setAdminId(initialAdminId);
      setFullName('');
      setPassword('');
      setError(false);
    }
  }, [open, initialAdminId]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const id = adminId.trim();
    const name = fullName.trim();
    const pass = password.trim();
    if (!id || !name || !pass) {
      setError(true);
      return;
    }
    onSave(id, name, pass);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden animate-pop">
        <div className="px-4 py-3 bg-amber-600 text-white font-semibold text-sm">
          Create Admin Account
        </div>
        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Admin ID
            </label>
            <input
              type="text"
              required
              autoComplete="off"
              value={adminId}
              onChange={(e) => setAdminId(e.target.value)}
              placeholder="Admin ID"
              className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-amber-500 focus:outline-none text-sm font-medium text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Full Name
            </label>
            <input
              type="text"
              required
              autoComplete="off"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Full Name"
              className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-amber-500 focus:outline-none text-sm font-medium text-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-amber-500 focus:outline-none text-sm font-medium text-slate-900 dark:text-slate-100"
            />
          </div>
          {error && (
            <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
              Enter Admin ID, Full Name, and Password
            </div>
          )}
          <button
            type="submit"
            className="w-full min-h-[42px] py-2 px-4 rounded-lg bg-amber-600 hover:bg-amber-700 text-white font-semibold text-sm transition-colors"
          >
            Save Admin
          </button>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. RESET DATA PASSWORD MODAL                                               */
/* -------------------------------------------------------------------------- */
interface ResetPasswordModalProps {
  open: boolean;
  hasAdminAccount: boolean;
  expectedPassword: string;
  onClose: () => void;
  onVerified: () => void;
}

export const ResetPasswordModal: React.FC<ResetPasswordModalProps> = ({
  open,
  hasAdminAccount,
  expectedPassword,
  onClose,
  onVerified,
}) => {
  const [password, setPassword] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    if (open) {
      setPassword('');
      setError(false);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (password.trim() !== expectedPassword) {
      setError(true);
      return;
    }
    onClose();
    onVerified();
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-sm bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden animate-pop">
        <div className="px-4 py-3 bg-rose-600 text-white font-semibold text-sm">
          Reset Data Verification
        </div>
        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
          <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
            {hasAdminAccount
              ? 'Enter Admin password to continue.'
              : 'No Admin account set yet. Enter PIN 1234 to continue.'}
          </p>
          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Admin Password
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setError(false);
              }}
              placeholder="Password"
              className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 focus:border-rose-500 focus:outline-none text-sm font-medium text-slate-900 dark:text-slate-100"
            />
          </div>
          {error && (
            <div className="text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 rounded-lg px-3 py-2">
              Incorrect Admin password
            </div>
          )}
          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] py-2 px-4 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] py-2 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs"
            >
              Continue
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. ADD / EDIT STOCK MODAL                                                  */
/* -------------------------------------------------------------------------- */
interface StockEntryModalProps {
  open: boolean;
  editingItem: LiveStockItem | null;
  presetLocation: string;
  locations: string[];
  arrivalTransit: ArrivalItem[];
  liveStock: LiveStockItem[];
  onClose: () => void;
  onSubmitEntry: (data: {
    editId: string | null;
    partNumber: string;
    description: string;
    wdr: string;
    expireDate: string;
    quantity: number;
    location: string;
  }) => void;
}

export const StockEntryModal: React.FC<StockEntryModalProps> = ({
  open,
  editingItem,
  presetLocation,
  locations,
  arrivalTransit,
  liveStock,
  onClose,
  onSubmitEntry,
}) => {
  const [partNumber, setPartNumber] = useState('');
  const [wdr, setWdr] = useState('');
  const [description, setDescription] = useState('');
  const [expireDate, setExpireDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [location, setLocation] = useState('');
  const [selectedPreset, setSelectedPreset] = useState('');
  const [showLocMenu, setShowLocMenu] = useState(false);
  const locContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (open) {
      if (editingItem) {
        setPartNumber(editingItem.partNumber);
        setWdr(editingItem.wdr);
        setDescription(editingItem.description);
        setExpireDate(editingItem.expireDate);
        setQuantity(String(editingItem.quantity));
        setLocation(editingItem.location);
      } else {
        setPartNumber('');
        setWdr('');
        setDescription('');
        setExpireDate('');
        setQuantity('');
        setLocation(presetLocation);
      }
      setSelectedPreset('');
      setShowLocMenu(false);
    }
  }, [open, editingItem, presetLocation]);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (locContainerRef.current && !locContainerRef.current.contains(e.target as Node)) {
        setShowLocMenu(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const catalogItems = useMemo(() => {
    const combined = [...arrivalTransit, ...liveStock];
    const seen = new Set<string>();
    const result: Array<{
      key: string;
      partNumber: string;
      description: string;
      wdr: string;
      expireDate: string;
    }> = [];
    for (const item of combined) {
      const key = `${item.partNumber}|${item.wdr}|${item.expireDate}`;
      if (!seen.has(key)) {
        seen.add(key);
        result.push({
          key,
          partNumber: item.partNumber,
          description: item.description,
          wdr: item.wdr,
          expireDate: item.expireDate,
        });
      }
    }
    return result;
  }, [arrivalTransit, liveStock]);

  const locationMatches = useMemo(() => {
    const q = location.trim().toUpperCase();
    return locations.filter((l) => l.toUpperCase().includes(q));
  }, [locations, location]);

  if (!open) return null;

  const handleQuickPick = (val: string) => {
    setSelectedPreset(val);
    if (!val) return;
    const found = catalogItems.find((c) => c.key === val);
    if (found) {
      setPartNumber(found.partNumber);
      setDescription(found.description);
      setWdr(found.wdr);
      setExpireDate(found.expireDate);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseInt(quantity, 10);
    if (
      !partNumber.trim() ||
      !description.trim() ||
      !wdr.trim() ||
      !expireDate ||
      Number.isNaN(qty) ||
      qty <= 0 ||
      !location.trim()
    ) {
      return;
    }
    onSubmitEntry({
      editId: editingItem ? editingItem.id : null,
      partNumber: partNumber.trim().toUpperCase(),
      description: description.trim(),
      wdr: wdr.trim().toUpperCase(),
      expireDate,
      quantity: qty,
      location: location.trim().toUpperCase(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden animate-pop">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
            {editingItem ? 'Edit Live Stock' : 'Add New Product'}
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
          {!editingItem && (
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                From Arrival / Existing List (Optional)
              </label>
              <select
                value={selectedPreset}
                onChange={(e) => handleQuickPick(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              >
                <option value="">-- Manual Entry or Select Item --</option>
                {catalogItems.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.partNumber} — {c.description} ({c.wdr})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Part No
              </label>
              <input
                type="text"
                required
                value={partNumber}
                onChange={(e) => setPartNumber(e.target.value)}
                placeholder="Part No"
                className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold uppercase text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                WDR
              </label>
              <input
                type="text"
                required
                value={wdr}
                onChange={(e) => setWdr(e.target.value)}
                placeholder="WDR"
                className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold uppercase text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Description
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Description"
              className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Expire Date
              </label>
              <input
                type="date"
                required
                value={expireDate}
                onChange={(e) => setExpireDate(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Quantity
              </label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                placeholder="0"
                className="w-full min-h-[40px] px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div className="relative" ref={locContainerRef}>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Location
              </label>
              <input
                type="text"
                required
                autoComplete="off"
                value={location}
                onFocus={() => setShowLocMenu(true)}
                onChange={(e) => {
                  setLocation(e.target.value);
                  setShowLocMenu(true);
                }}
                placeholder="Location"
                className="w-full min-h-[40px] px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold uppercase text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
              {showLocMenu && locationMatches.length > 0 && (
                <div className="absolute left-0 right-0 mt-1 max-h-36 overflow-y-auto bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-lg shadow-lg z-30 divide-y divide-slate-100 dark:divide-slate-800">
                  {locationMatches.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => {
                        setLocation(loc);
                        setShowLocMenu(false);
                      }}
                      className="w-full text-left px-3 py-2 text-xs font-mono font-semibold text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] py-2 px-4 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. EDIT TRANSACTION REPORT MODAL (ADMIN)                                   */
/* -------------------------------------------------------------------------- */
interface EditReportModalProps {
  transaction: TransactionRecord | null;
  onClose: () => void;
  onSave: (updated: {
    id: string;
    partNumber: string;
    wdr: string;
    description: string;
    expireDate: string;
    quantity: number;
    location: string;
  }) => void;
}

export const EditReportModal: React.FC<EditReportModalProps> = ({
  transaction,
  onClose,
  onSave,
}) => {
  const [partNumber, setPartNumber] = useState('');
  const [wdr, setWdr] = useState('');
  const [description, setDescription] = useState('');
  const [expireDate, setExpireDate] = useState('');
  const [quantity, setQuantity] = useState('');
  const [location, setLocation] = useState('');

  useEffect(() => {
    if (transaction) {
      setPartNumber(transaction.partNumber);
      setWdr(transaction.wdr);
      setDescription(transaction.description);
      setExpireDate(transaction.expireDate);
      setQuantity(String(transaction.quantity));
      setLocation(transaction.location);
    }
  }, [transaction]);

  if (!transaction) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseInt(quantity, 10);
    if (
      !partNumber.trim() ||
      !wdr.trim() ||
      !description.trim() ||
      !expireDate ||
      Number.isNaN(qty) ||
      qty <= 0 ||
      !location.trim()
    ) {
      return;
    }
    onSave({
      id: transaction.id,
      partNumber: partNumber.trim().toUpperCase(),
      wdr: wdr.trim().toUpperCase(),
      description: description.trim(),
      expireDate,
      quantity: qty,
      location: location.trim().toUpperCase(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 bg-slate-950/60 backdrop-blur-xs flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="w-full max-w-md bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 rounded-xl shadow-xl overflow-hidden animate-pop">
        <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
          <span className="font-bold text-sm text-slate-900 dark:text-slate-100">
            Edit Transaction Record
          </span>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3.5">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Part No
              </label>
              <input
                type="text"
                required
                value={partNumber}
                onChange={(e) => setPartNumber(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold uppercase text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                WDR
              </label>
              <input
                type="text"
                required
                value={wdr}
                onChange={(e) => setWdr(e.target.value)}
                className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold uppercase text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
              Description
            </label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full min-h-[40px] px-3 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Expire Date
              </label>
              <input
                type="date"
                required
                value={expireDate}
                onChange={(e) => setExpireDate(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-medium text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Quantity
              </label>
              <input
                type="number"
                min={1}
                required
                value={quantity}
                onChange={(e) => setQuantity(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold tabular-nums text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 dark:text-slate-400 mb-1">
                Location
              </label>
              <input
                type="text"
                required
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                className="w-full min-h-[40px] px-2.5 py-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-300 dark:border-slate-700 text-xs font-mono font-semibold uppercase text-slate-900 dark:text-slate-100 focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2.5 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[40px] py-2 px-4 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 font-semibold text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[40px] py-2 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs"
            >
              Save Changes
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
