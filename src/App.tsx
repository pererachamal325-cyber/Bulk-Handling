import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Boxes,
  FileText,
  Layers,
  LogOut,
  Moon,
  RotateCcw,
  Sun,
  Upload,
  Users,
  Warehouse,
} from 'lucide-react';
import type {
  AdminTab,
  AppState,
  ArrivalItem,
  ConfirmDialogConfig,
  LiveStockItem,
  Role,
  Session,
  ToastItem,
  TransactionRecord,
  UserTab,
} from './types';
import {
  addOrMergeLiveStock,
  applyStockAdjustmentForTransaction,
  createId,
  createTransactionRecord,
  downloadTextFile,
  getDefaultState,
  loadSavedTheme,
  loadState,
  parseArrivalCSV,
  parseLiveStockCSV,
  parseLocationsCSV,
  persistTheme,
  saveState,
} from './utils/storage';
import { LoginScreen } from './components/LoginScreen';
import { ConfirmModal } from './components/ConfirmModal';
import {
  CreateAdminModal,
  EditReportModal,
  ResetPasswordModal,
  StockEntryModal,
} from './components/Modals';
import { UserInboundView, UserOutboundView, UserStockView } from './components/UserViews';
import {
  AdminLiveStockView,
  AdminReportsView,
  AdminUploadsView,
  AdminUsersView,
} from './components/AdminViews';

export default function App() {
  const [appState, setAppState] = useState<AppState>(() => loadState());
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadSavedTheme());
  const [session, setSession] = useState<Session | null>(null);
  const [activeUserTab, setActiveUserTab] = useState<UserTab>('stock');
  const [activeAdminTab, setActiveAdminTab] = useState<AdminTab>('uploads');

  const [selectedStockLocation, setSelectedStockLocation] = useState<string>('ALL');

  // Modals
  const [confirmConfig, setConfirmConfig] = useState<ConfirmDialogConfig | null>(null);
  const [createAdminOpen, setCreateAdminOpen] = useState(false);
  const [initialAdminId, setInitialAdminId] = useState('');
  const [resetModalOpen, setResetModalOpen] = useState(false);

  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [stockModalPresetLoc, setStockModalPresetLoc] = useState('');
  const [editingStockItem, setEditingStockItem] = useState<LiveStockItem | null>(null);

  const [editingReportTx, setEditingReportTx] = useState<TransactionRecord | null>(null);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    persistTheme(theme);
  }, [theme]);

  const updateAndPersist = useCallback((updater: (prev: AppState) => AppState) => {
    setAppState((prev) => {
      const next = updater(prev);
      saveState(next);
      return next;
    });
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = createId('toast');
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2400);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  /* ------------------------------------------------------------------------ */
  /* AUTHENTICATION                                                           */
  /* ------------------------------------------------------------------------ */
  const handleLoginSubmit = (role: Role, idVal: string, pass: string): boolean => {
    if (role === 'admin') {
      if (!appState.adminAccount) {
        setSession({
          role: 'admin',
          userId: idVal || 'admin',
          fullName: idVal || 'Admin',
        });
        setActiveAdminTab('uploads');
        setInitialAdminId(idVal);
        setCreateAdminOpen(true);
        return true;
      }

      if (
        idVal.toLowerCase() === appState.adminAccount.username.toLowerCase() &&
        pass === appState.adminAccount.password
      ) {
        setSession({
          role: 'admin',
          userId: appState.adminAccount.username,
          fullName: appState.adminAccount.fullName || appState.adminAccount.username,
        });
        setActiveAdminTab('uploads');
        return true;
      }
      return false;
    }

    const foundUser = appState.users.find(
      (u) => u.username.toLowerCase() === idVal.toLowerCase() && u.password === pass
    );
    if (foundUser) {
      setSession({
        role: 'user',
        userId: foundUser.username,
        fullName: foundUser.fullName,
      });
      setActiveUserTab('stock');
      return true;
    }
    return false;
  };

  const handleSaveAdminSetup = (adminId: string, fullName: string, password: string) => {
    updateAndPersist((prev) => ({
      ...prev,
      adminAccount: { username: adminId, fullName, password },
      adminPassword: password,
    }));
    setSession({ role: 'admin', userId: adminId, fullName });
    setCreateAdminOpen(false);
    showToast('Admin created');
  };

  const handleLogout = () => {
    setSession(null);
    setCreateAdminOpen(false);
  };

  /* ------------------------------------------------------------------------ */
  /* RESET DATA                                                               */
  /* ------------------------------------------------------------------------ */
  const handleResetVerified = () => {
    setConfirmConfig({
      title: 'Confirm Reset Data',
      headerVariant: 'rose',
      message: 'Clear all locations, arrival items, live stock, and transaction history?',
      details: [
        ['Locations', appState.locations.length],
        ['Arrival Lines', appState.arrivalTransit.length],
        ['Live Stock Rows', appState.liveStock.length],
        ['Transactions', appState.transactions.length],
      ],
      onConfirm: () => {
        updateAndPersist((prev) => ({
          ...getDefaultState(),
          adminAccount: prev.adminAccount,
          users: prev.users,
          adminPassword: prev.adminPassword,
        }));
        setSelectedStockLocation('ALL');
        showToast('All operational data cleared');
      },
    });
  };

  /* ------------------------------------------------------------------------ */
  /* STOCK ENTRY (ADD / EDIT)                                                 */
  /* ------------------------------------------------------------------------ */
  const openAddStockModal = (presetLoc = '') => {
    setEditingStockItem(null);
    setStockModalPresetLoc(presetLoc || (selectedStockLocation !== 'ALL' ? selectedStockLocation : ''));
    setStockModalOpen(true);
  };

  const openEditStockModal = (item: LiveStockItem) => {
    setEditingStockItem(item);
    setStockModalPresetLoc(item.location);
    setStockModalOpen(true);
  };

  const handleStockEntrySubmit = (data: {
    editId: string | null;
    partNumber: string;
    description: string;
    wdr: string;
    expireDate: string;
    quantity: number;
    location: string;
  }) => {
    if (!session) return;
    const isEdit = Boolean(data.editId);

    setConfirmConfig({
      title: isEdit ? 'Confirm Stock Edit' : 'Confirm Add New Product',
      headerVariant: 'indigo',
      message: isEdit ? 'Save changes to this Live Stock item?' : 'Add this product to Live Stock?',
      details: [
        ['Location', data.location],
        ['Part No', data.partNumber],
        ['Description', data.description],
        ['WDR', data.wdr],
        ['Expire Date', data.expireDate],
        ['Quantity', data.quantity],
        ['User ID', session.userId],
      ],
      onConfirm: () => {
        updateAndPersist((prev) => {
          const nextLocations = prev.locations.includes(data.location)
            ? prev.locations
            : [...prev.locations, data.location].sort();

          if (isEdit && data.editId) {
            return {
              ...prev,
              locations: nextLocations,
              liveStock: prev.liveStock.map((s) =>
                s.id === data.editId
                  ? {
                      id: data.editId,
                      partNumber: data.partNumber,
                      description: data.description,
                      wdr: data.wdr,
                      expireDate: data.expireDate,
                      quantity: data.quantity,
                      location: data.location,
                    }
                  : s
              ),
            };
          }

          const nextStock = addOrMergeLiveStock(prev.liveStock, {
            partNumber: data.partNumber,
            description: data.description,
            wdr: data.wdr,
            expireDate: data.expireDate,
            quantity: data.quantity,
            location: data.location,
          });
          const tx = createTransactionRecord({
            partNumber: data.partNumber,
            description: data.description,
            wdr: data.wdr,
            expireDate: data.expireDate,
            quantity: data.quantity,
            location: data.location,
            type: 'INBOUND',
            userId: session.userId,
          });

          return {
            ...prev,
            locations: nextLocations,
            liveStock: nextStock,
            transactions: [tx, ...prev.transactions],
          };
        });

        setStockModalOpen(false);
        showToast(isEdit ? 'Live Stock updated' : `Added ${data.quantity} to ${data.location}`);
      },
    });
  };

  /* ------------------------------------------------------------------------ */
  /* USER INBOUND & OUTBOUND                                                  */
  /* ------------------------------------------------------------------------ */
  const handleRequestInbound = (params: {
    batch: ArrivalItem;
    editedWdr: string;
    editedExpire: string;
    qty: number;
    toLocation: string;
  }) => {
    if (!session) return;
    const { batch, editedWdr, editedExpire, qty, toLocation } = params;

    if (
      !editedWdr ||
      !editedExpire ||
      Number.isNaN(qty) ||
      qty <= 0 ||
      qty > batch.quantity ||
      !toLocation
    ) {
      showToast('Enter valid WDR, Expire, Quantity, and Location', 'error');
      return;
    }

    setConfirmConfig({
      title: 'Confirm Inbound',
      headerVariant: 'emerald',
      message: 'Move quantity from Arrival to Live Stock?',
      details: [
        ['Part No', batch.partNumber],
        ['Description', batch.description],
        ['WDR', editedWdr],
        ['Expire Date', editedExpire],
        ['Quantity', qty],
        ['Location', toLocation],
        ['User ID', session.userId],
      ],
      onConfirm: () => {
        updateAndPersist((prev) => {
          const nextLocations = prev.locations.includes(toLocation)
            ? prev.locations
            : [...prev.locations, toLocation].sort();

          const nextArrival = prev.arrivalTransit
            .map((b) => (b.id === batch.id ? { ...b, quantity: b.quantity - qty } : b))
            .filter((b) => b.quantity > 0);

          const nextStock = addOrMergeLiveStock(prev.liveStock, {
            partNumber: batch.partNumber,
            description: batch.description,
            wdr: editedWdr,
            expireDate: editedExpire,
            quantity: qty,
            location: toLocation,
          });

          const tx = createTransactionRecord({
            partNumber: batch.partNumber,
            description: batch.description,
            wdr: editedWdr,
            expireDate: editedExpire,
            quantity: qty,
            location: toLocation,
            type: 'INBOUND',
            userId: session.userId,
          });

          return {
            ...prev,
            locations: nextLocations,
            arrivalTransit: nextArrival,
            liveStock: nextStock,
            transactions: [tx, ...prev.transactions],
          };
        });
        showToast(`Inbound ${qty} -> ${toLocation}`);
      },
    });
  };

  const handleRequestOutbound = (stockItem: LiveStockItem, qty: number) => {
    if (!session) return;
    if (Number.isNaN(qty) || qty <= 0 || qty > stockItem.quantity) {
      showToast('Enter valid outgoing quantity', 'error');
      return;
    }

    setConfirmConfig({
      title: 'Confirm Outbound',
      headerVariant: 'rose',
      message: 'Deduct quantity from Live Stock?',
      details: [
        ['Location', stockItem.location],
        ['Part No', stockItem.partNumber],
        ['Description', stockItem.description],
        ['WDR', stockItem.wdr],
        ['Expire Date', stockItem.expireDate],
        ['Out Qty', qty],
        ['User ID', session.userId],
      ],
      onConfirm: () => {
        updateAndPersist((prev) => {
          const nextStock = prev.liveStock
            .map((s) => (s.id === stockItem.id ? { ...s, quantity: s.quantity - qty } : s))
            .filter((s) => s.quantity > 0);

          const tx = createTransactionRecord({
            partNumber: stockItem.partNumber,
            description: stockItem.description,
            wdr: stockItem.wdr,
            expireDate: stockItem.expireDate,
            quantity: qty,
            location: stockItem.location,
            type: 'OUTBOUND',
            userId: session.userId,
          });

          return {
            ...prev,
            liveStock: nextStock,
            transactions: [tx, ...prev.transactions],
          };
        });
        showToast(`Outbound ${qty} from ${stockItem.location}`);
      },
    });
  };

  /* ------------------------------------------------------------------------ */
  /* ADMIN ACTIONS                                                            */
  /* ------------------------------------------------------------------------ */
  const handleImportLocations = (rawText: string, clearPaste?: () => void) => {
    const uniqueNew = parseLocationsCSV(rawText, appState.locations);
    if (uniqueNew.length === 0) {
      showToast('No new locations found', 'error');
      return;
    }

    setConfirmConfig({
      title: 'Confirm Location Upload',
      headerVariant: 'emerald',
      message: 'Add these locations to Location Master?',
      details: [['New Locations', uniqueNew.length]],
      onConfirm: () => {
        updateAndPersist((prev) => ({
          ...prev,
          locations: Array.from(new Set([...prev.locations, ...uniqueNew])).sort(),
        }));
        clearPaste?.();
        showToast(`Added ${uniqueNew.length} locations`);
      },
    });
  };

  const handleImportArrival = (rawText: string, clearPaste?: () => void) => {
    const parsedItems = parseArrivalCSV(rawText);
    if (parsedItems.length === 0) {
      showToast('Invalid Arrival CSV format', 'error');
      return;
    }

    setConfirmConfig({
      title: 'Confirm Arrival Upload',
      headerVariant: 'indigo',
      message: 'Add these lines to Arrival Report?',
      details: [
        ['Lines', parsedItems.length],
        ['Total Qty', parsedItems.reduce((a, b) => a + b.quantity, 0)],
      ],
      onConfirm: () => {
        updateAndPersist((prev) => ({
          ...prev,
          arrivalTransit: [...prev.arrivalTransit, ...parsedItems],
        }));
        clearPaste?.();
        showToast(`Uploaded ${parsedItems.length} arrival lines`);
      },
    });
  };

  const handleClearArrivalReport = () => {
    setConfirmConfig({
      title: 'Clear Arrival Report',
      headerVariant: 'amber',
      message: 'Clear pending Arrival transit list only? Live Stock and Reports will be kept.',
      details: [['Pending Arrival Lines', appState.arrivalTransit.length]],
      onConfirm: () => {
        updateAndPersist((prev) => ({ ...prev, arrivalTransit: [] }));
        showToast('Arrival transit cleared');
      },
    });
  };

  const handleExportBackupJson = () => {
    downloadTextFile(
      `bulk-handling-backup-${new Date().toISOString().slice(0, 10)}.json`,
      JSON.stringify(appState, null, 2),
      'application/json'
    );
    showToast('Backup JSON exported');
  };

  const handleImportBackupJson = (file: File) => {
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const raw = typeof ev.target?.result === 'string' ? ev.target.result : '';
        const parsed = JSON.parse(raw) as Partial<AppState>;
        if (!Array.isArray(parsed.locations) || !Array.isArray(parsed.liveStock)) {
          showToast('Invalid backup JSON file', 'error');
          return;
        }
        setConfirmConfig({
          title: 'Restore Workspace Backup',
          headerVariant: 'amber',
          message: 'Replace current warehouse data with this backup file?',
          details: [
            ['Locations', parsed.locations.length],
            ['Arrival Lines', Array.isArray(parsed.arrivalTransit) ? parsed.arrivalTransit.length : 0],
            ['Live Stock Rows', parsed.liveStock.length],
            ['Transactions', Array.isArray(parsed.transactions) ? parsed.transactions.length : 0],
          ],
          onConfirm: () => {
            updateAndPersist(() => ({
              ...getDefaultState(),
              ...parsed,
            }));
            showToast('Backup restored');
          },
        });
      } catch {
        showToast('Failed to read backup JSON', 'error');
      }
    };
    reader.readAsText(file);
  };

  const handleSaveReportEdit = (updated: {
    id: string;
    partNumber: string;
    wdr: string;
    description: string;
    expireDate: string;
    quantity: number;
    location: string;
  }) => {
    const tx = appState.transactions.find((t) => t.id === updated.id);
    if (!tx) return;

    setConfirmConfig({
      title: 'Confirm Report Edit',
      headerVariant: 'indigo',
      message: 'Update transaction record and adjust Live Stock?',
      details: [
        ['Type', tx.type],
        ['Part No', updated.partNumber],
        ['WDR', updated.wdr],
        ['Expire Date', updated.expireDate],
        ['Quantity', updated.quantity],
        ['Location', updated.location],
      ],
      onConfirm: () => {
        updateAndPersist((prev) => {
          const currentTx = prev.transactions.find((t) => t.id === updated.id);
          if (!currentTx) return prev;
          const nextLocations = prev.locations.includes(updated.location)
            ? prev.locations
            : [...prev.locations, updated.location].sort();
          const nextStock = applyStockAdjustmentForTransaction(
            prev.liveStock,
            currentTx,
            updated.partNumber,
            updated.wdr,
            updated.expireDate,
            updated.location,
            updated.quantity,
            false
          );
          const nextTxList = prev.transactions.map((t) =>
            t.id === updated.id
              ? {
                  ...t,
                  partNumber: updated.partNumber,
                  wdr: updated.wdr,
                  description: updated.description,
                  expireDate: updated.expireDate,
                  quantity: updated.quantity,
                  location: updated.location,
                }
              : t
          );
          return {
            ...prev,
            locations: nextLocations,
            liveStock: nextStock,
            transactions: nextTxList,
          };
        });
        setEditingReportTx(null);
        showToast('Report updated');
      },
    });
  };

  const handleRemoveReportRecord = (tx: TransactionRecord) => {
    setConfirmConfig({
      title: 'Remove Transaction Record',
      headerVariant: 'rose',
      message: 'Remove this transaction record and reverse its Live Stock effect?',
      details: [
        ['Type', tx.type],
        ['Part No', tx.partNumber],
        ['WDR', tx.wdr],
        ['Quantity', tx.quantity],
        ['Location', tx.location],
        ['User ID', tx.userId],
      ],
      onConfirm: () => {
        updateAndPersist((prev) => ({
          ...prev,
          liveStock: applyStockAdjustmentForTransaction(
            prev.liveStock,
            tx,
            tx.partNumber,
            tx.wdr,
            tx.expireDate,
            tx.location,
            tx.quantity,
            true
          ),
          transactions: prev.transactions.filter((t) => t.id !== tx.id),
        }));
        showToast('Transaction removed');
      },
    });
  };

  const handleImportLiveStock = (rawText: string, clearPaste?: () => void) => {
    const parsedLines = parseLiveStockCSV(rawText);
    if (parsedLines.length === 0) {
      showToast('Invalid Live Stock CSV format', 'error');
      return;
    }

    setConfirmConfig({
      title: 'Confirm Live Stock CSV',
      headerVariant: 'indigo',
      message: 'Import these rows into Live Stock?',
      details: [
        ['Rows', parsedLines.length],
        ['Total Qty', parsedLines.reduce((a, b) => a + b.quantity, 0)],
      ],
      onConfirm: () => {
        updateAndPersist((prev) => {
          let nextLocations = [...prev.locations];
          let nextStock = [...prev.liveStock];
          const newTx: TransactionRecord[] = [];

          parsedLines.forEach((row) => {
            if (!nextLocations.includes(row.location)) {
              nextLocations.push(row.location);
            }
            nextStock = addOrMergeLiveStock(nextStock, row);
            newTx.unshift(
              createTransactionRecord({
                ...row,
                type: 'INBOUND',
                userId: session?.userId || 'admin',
              })
            );
          });

          nextLocations = Array.from(new Set(nextLocations)).sort();

          return {
            ...prev,
            locations: nextLocations,
            liveStock: nextStock,
            transactions: [...newTx, ...prev.transactions],
          };
        });
        clearPaste?.();
        showToast(`Imported ${parsedLines.length} stock rows`);
      },
    });
  };

  const handleDeleteLiveStock = (item: LiveStockItem) => {
    setConfirmConfig({
      title: 'Remove Live Stock',
      headerVariant: 'rose',
      message: 'Remove this stock entry?',
      details: [
        ['Location', item.location],
        ['Part No', item.partNumber],
        ['WDR', item.wdr],
        ['Quantity', item.quantity],
      ],
      onConfirm: () => {
        updateAndPersist((prev) => ({
          ...prev,
          liveStock: prev.liveStock.filter((s) => s.id !== item.id),
        }));
        showToast('Stock item removed');
      },
    });
  };

  const handleCreateUser = (
    fullName: string,
    username: string,
    password: string,
    resetForm: () => void
  ) => {
    if (!fullName || !username || !password) return;
    if (
      (appState.adminAccount &&
        username.toLowerCase() === appState.adminAccount.username.toLowerCase()) ||
      appState.users.some((u) => u.username.toLowerCase() === username.toLowerCase())
    ) {
      showToast('User ID already exists', 'error');
      return;
    }

    setConfirmConfig({
      title: 'Confirm Create User',
      headerVariant: 'indigo',
      message: 'Create this user account?',
      details: [
        ['Full Name', fullName],
        ['User ID', username],
      ],
      onConfirm: () => {
        updateAndPersist((prev) => ({
          ...prev,
          users: [...prev.users, { username, password, fullName }],
        }));
        resetForm();
        showToast('User created');
      },
    });
  };

  const handleDeleteUser = (username: string) => {
    setConfirmConfig({
      title: 'Remove User',
      headerVariant: 'rose',
      message: 'Delete this user account?',
      details: [['User ID', username]],
      onConfirm: () => {
        updateAndPersist((prev) => ({
          ...prev,
          users: prev.users.filter((u) => u.username !== username),
        }));
        showToast('User removed');
      },
    });
  };

  const handleChangeAdminPassword = (
    newPass: string,
    confirmPass: string,
    resetForm: () => void
  ) => {
    if (!newPass || newPass !== confirmPass) {
      showToast('Passwords do not match', 'error');
      return;
    }

    setConfirmConfig({
      title: 'Update Admin Password',
      headerVariant: 'amber',
      message: 'Change Admin password?',
      details: [['Admin ID', appState.adminAccount ? appState.adminAccount.username : 'admin']],
      onConfirm: () => {
        updateAndPersist((prev) => ({
          ...prev,
          adminAccount: prev.adminAccount
            ? { ...prev.adminAccount, password: newPass }
            : null,
          adminPassword: newPass,
        }));
        resetForm();
        showToast('Admin password updated');
      },
    });
  };

  const expectedResetPassword =
    appState.adminAccount?.password || appState.adminPassword || '1234';

  /* ------------------------------------------------------------------------ */
  /* RENDER                                                                   */
  /* ------------------------------------------------------------------------ */
  if (!session) {
    return (
      <>
        <LoginScreen
          hasAdminAccount={Boolean(appState.adminAccount)}
          theme={theme}
          onToggleTheme={toggleTheme}
          onLoginSubmit={handleLoginSubmit}
        />
        <ToastStack toasts={toasts} />
      </>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
      {/* Sticky Top Bar */}
      <header className="sticky top-0 z-30 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-6xl mx-auto px-4 h-14 flex items-center justify-between gap-4">
          {/* Zone 1: Brand Wordmark */}
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center shrink-0">
              <Boxes className="w-4 h-4" />
            </div>
            <span className="font-bold text-base tracking-tight whitespace-nowrap">
              Bulk Handling
            </span>
          </div>

          {/* Zone 2: Desktop Navigation Tabs */}
          {session.role === 'user' ? (
            <nav
              aria-label="User navigation"
              className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-lg border border-slate-200 dark:border-slate-800"
            >
              <button
                type="button"
                onClick={() => setActiveUserTab('stock')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activeUserTab === 'stock'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Warehouse className="w-3.5 h-3.5" />
                <span>Stock</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveUserTab('inbound')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activeUserTab === 'inbound'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                <span>Inbound</span>
                <span className="font-mono tabular-nums text-[11px] opacity-85">
                  ({appState.arrivalTransit.length})
                </span>
              </button>
              <button
                type="button"
                onClick={() => setActiveUserTab('outbound')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activeUserTab === 'outbound'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <ArrowUpFromLine className="w-3.5 h-3.5" />
                <span>Outbound</span>
              </button>
            </nav>
          ) : (
            <nav
              aria-label="Admin navigation"
              className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-950 p-1 rounded-lg border border-slate-200 dark:border-slate-800"
            >
              <button
                type="button"
                onClick={() => setActiveAdminTab('uploads')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activeAdminTab === 'uploads'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Uploads</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveAdminTab('reports')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activeAdminTab === 'reports'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Reports</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveAdminTab('adminstock')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activeAdminTab === 'adminstock'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Live Stock</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveAdminTab('users')}
                className={`px-3.5 py-1.5 rounded-md text-xs font-semibold inline-flex items-center gap-1.5 transition-colors whitespace-nowrap shrink-0 ${
                  activeAdminTab === 'users'
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-100'
                }`}
              >
                <Users className="w-3.5 h-3.5" />
                <span>Users</span>
              </button>
            </nav>
          )}

          {/* Zone 3: Session Info & Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden lg:inline text-xs text-slate-500 dark:text-slate-400 whitespace-nowrap">
              {session.role === 'admin' ? 'Admin' : 'User'} ·{' '}
              <strong className="font-mono text-slate-800 dark:text-slate-200">
                {session.userId}
              </strong>
            </span>

            <button
              type="button"
              onClick={toggleTheme}
              title="Toggle Dark / Light Mode"
              aria-label="Toggle Dark / Light Mode"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-indigo-500 transition-colors"
            >
              {theme === 'dark' ? (
                <Sun className="w-4 h-4 text-amber-400" />
              ) : (
                <Moon className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setResetModalOpen(true)}
              title="Reset Data"
              aria-label="Reset Data"
              className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-500 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-rose-500 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Logout</span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Tab Bar */}
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70">
          {session.role === 'user' ? (
            <div className="max-w-6xl mx-auto px-3 py-1.5 grid grid-cols-3 gap-1.5">
              <button
                type="button"
                onClick={() => setActiveUserTab('stock')}
                className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeUserTab === 'stock'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Warehouse className="w-3.5 h-3.5" />
                <span>Stock</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveUserTab('inbound')}
                className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeUserTab === 'inbound'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <ArrowDownToLine className="w-3.5 h-3.5" />
                <span>Inbound ({appState.arrivalTransit.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveUserTab('outbound')}
                className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap ${
                  activeUserTab === 'outbound'
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <ArrowUpFromLine className="w-3.5 h-3.5" />
                <span>Outbound</span>
              </button>
            </div>
          ) : (
            <div className="max-w-6xl mx-auto px-3 py-1.5 grid grid-cols-4 gap-1.5">
              {(
                [
                  ['uploads', 'Uploads'],
                  ['reports', 'Reports'],
                  ['adminstock', 'Stock'],
                  ['users', 'Users'],
                ] as Array<[AdminTab, string]>
              ).map(([tabKey, label]) => (
                <button
                  key={tabKey}
                  type="button"
                  onClick={() => setActiveAdminTab(tabKey)}
                  className={`min-h-[38px] px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center whitespace-nowrap ${
                    activeAdminTab === tabKey
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-5 pb-20">
        {session.role === 'user' && (
          <>
            {activeUserTab === 'stock' && (
              <UserStockView
                locations={appState.locations}
                liveStock={appState.liveStock}
                selectedLocation={selectedStockLocation}
                onSelectLocation={setSelectedStockLocation}
                onOpenAddStock={(preset) => openAddStockModal(preset)}
              />
            )}
            {activeUserTab === 'inbound' && (
              <UserInboundView
                arrivalTransit={appState.arrivalTransit}
                locations={appState.locations}
                onRequestInbound={handleRequestInbound}
              />
            )}
            {activeUserTab === 'outbound' && (
              <UserOutboundView
                liveStock={appState.liveStock}
                onRequestOutbound={handleRequestOutbound}
              />
            )}
          </>
        )}

        {session.role === 'admin' && (
          <>
            {activeAdminTab === 'uploads' && (
              <AdminUploadsView
                locations={appState.locations}
                arrivalCount={appState.arrivalTransit.length}
                appState={appState}
                onImportLocationsText={handleImportLocations}
                onImportArrivalText={handleImportArrival}
                onClearArrivalReport={handleClearArrivalReport}
                onExportBackupJson={handleExportBackupJson}
                onImportBackupJson={handleImportBackupJson}
              />
            )}
            {activeAdminTab === 'reports' && (
              <AdminReportsView
                transactions={appState.transactions}
                onEditTransaction={(tx) => setEditingReportTx(tx)}
                onRemoveTransaction={handleRemoveReportRecord}
              />
            )}
            {activeAdminTab === 'adminstock' && (
              <AdminLiveStockView
                liveStock={appState.liveStock}
                onImportLiveStockText={handleImportLiveStock}
                onAddStock={() => openAddStockModal('')}
                onEditStock={openEditStockModal}
                onDeleteStock={handleDeleteLiveStock}
              />
            )}
            {activeAdminTab === 'users' && (
              <AdminUsersView
                users={appState.users}
                onCreateUser={handleCreateUser}
                onDeleteUser={handleDeleteUser}
                onChangeAdminPassword={handleChangeAdminPassword}
              />
            )}
          </>
        )}
      </main>

      {/* Modals */}
      <ConfirmModal config={confirmConfig} onClose={() => setConfirmConfig(null)} />

      <CreateAdminModal
        open={createAdminOpen}
        initialAdminId={initialAdminId}
        onSave={handleSaveAdminSetup}
      />

      <ResetPasswordModal
        open={resetModalOpen}
        hasAdminAccount={Boolean(appState.adminAccount?.password)}
        expectedPassword={expectedResetPassword}
        onClose={() => setResetModalOpen(false)}
        onVerified={handleResetVerified}
      />

      <StockEntryModal
        open={stockModalOpen}
        editingItem={editingStockItem}
        presetLocation={stockModalPresetLoc}
        locations={appState.locations}
        arrivalTransit={appState.arrivalTransit}
        liveStock={appState.liveStock}
        onClose={() => setStockModalOpen(false)}
        onSubmitEntry={handleStockEntrySubmit}
      />

      <EditReportModal
        transaction={editingReportTx}
        onClose={() => setEditingReportTx(null)}
        onSave={handleSaveReportEdit}
      />

      <ToastStack toasts={toasts} />
    </div>
  );
}

function ToastStack({ toasts }: { toasts: ToastItem[] }) {
  if (toasts.length === 0) return null;
  return (
    <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 pointer-events-none w-[90%] max-w-sm flex flex-col gap-1.5">
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className={`${
            toast.type === 'error'
              ? 'bg-rose-600 text-white'
              : 'bg-slate-900 dark:bg-slate-800 text-white'
          } px-4 py-2.5 rounded-lg shadow-lg text-xs font-semibold text-center border border-white/10 animate-pop`}
        >
          {toast.message}
        </div>
      ))}
    </div>
  );
}
