import React, { useCallback, useEffect, useMemo, useState } from 'react';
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
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  collection,
  doc,
  limit,
  onSnapshot,
  orderBy,
  query,
} from 'firebase/firestore';
import {
  auth,
  BOOTSTRAP_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  OperationType,
  signInWithGoogle,
  signOutUser,
} from './firebase';
import type {
  AccessRequest,
  AdminTab,
  ArrivalItem,
  ConfirmDialogConfig,
  LiveStockItem,
  Role,
  ToastItem,
  TransactionRecord,
  UserTab,
  WarehouseLocationDoc,
  WarehouseMember,
} from './types';
import {
  loadSavedTheme,
  parseArrivalCSV,
  parseLiveStockCSV,
  parseLocationsCSV,
  persistTheme,
} from './utils/storage';
import {
  approveAccessRequest,
  clearAllArrivalBatches,
  deleteLiveStockFromFirestore,
  ensureBootstrapAdminMember,
  importArrivalBatchesToFirestore,
  importLiveStockCsvToFirestore,
  importLocationsToFirestore,
  performInboundPutaway,
  performOutboundPick,
  rejectAccessRequest,
  removeWarehouseMember,
  resetAllOperationalData,
  saveStockEntryToFirestore,
  submitAccessRequest,
  updateMemberRoleOrStatus,
  updateOrRemoveTransactionWithStockSync,
} from './utils/firestoreSync';
import { LoginScreen } from './components/LoginScreen';
import { ConfirmModal } from './components/ConfirmModal';
import { EditReportModal, StockEntryModal } from './components/Modals';
import { UserInboundView, UserOutboundView, UserStockView } from './components/UserViews';
import {
  AdminLiveStockView,
  AdminReportsView,
  AdminUploadsView,
  AdminUsersView,
} from './components/AdminViews';

export default function App() {
  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadSavedTheme());

  // Firebase Auth & RBAC state
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [selfMember, setSelfMember] = useState<WarehouseMember | null>(null);
  const [selfRequest, setSelfRequest] = useState<AccessRequest | null>(null);
  const [memberChecked, setMemberChecked] = useState(false);

  // Real-time synced Firestore collections
  const [locationDocs, setLocationDocs] = useState<WarehouseLocationDoc[]>([]);
  const [arrivalTransit, setArrivalTransit] = useState<ArrivalItem[]>([]);
  const [liveStock, setLiveStock] = useState<LiveStockItem[]>([]);
  const [transactions, setTransactions] = useState<TransactionRecord[]>([]);
  const [members, setMembers] = useState<WarehouseMember[]>([]);
  const [accessRequests, setAccessRequests] = useState<AccessRequest[]>([]);

  // Workspace navigation state
  const [adminViewMode, setAdminViewMode] = useState<'admin' | 'user'>('admin');
  const [activeUserTab, setActiveUserTab] = useState<UserTab>('stock');
  const [activeAdminTab, setActiveAdminTab] = useState<AdminTab>('uploads');
  const [selectedStockLocation, setSelectedStockLocation] = useState<string>('ALL');

  // Modals & Toasts
  const [confirmConfig, setConfirmConfig] = useState<ConfirmDialogConfig | null>(null);
  const [stockModalOpen, setStockModalOpen] = useState(false);
  const [stockModalPresetLoc, setStockModalPresetLoc] = useState('');
  const [editingStockItem, setEditingStockItem] = useState<LiveStockItem | null>(null);
  const [editingReportTx, setEditingReportTx] = useState<TransactionRecord | null>(null);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [asyncError, setAsyncError] = useState<unknown>(null);

  if (asyncError) {
    throw asyncError;
  }

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
    persistTheme(theme);
  }, [theme]);

  const showToast = useCallback((message: string, type: 'success' | 'error' = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 2400);
  }, []);

  const toggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

  /* ------------------------------------------------------------------------ */
  /* 1. AUTHENTICATION & MEMBERSHIP SUBSCRIPTION                              */
  /* ------------------------------------------------------------------------ */
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      setAuthError(null);
      if (!user) {
        setSelfMember(null);
        setSelfRequest(null);
        setMemberChecked(false);
        setLocationDocs([]);
        setArrivalTransit([]);
        setLiveStock([]);
        setTransactions([]);
        setMembers([]);
        setAccessRequests([]);
      }
    });
    return unsub;
  }, []);

  const uid = firebaseUser?.uid ?? null;
  const userEmail = firebaseUser?.email ?? '';
  const userEmailVerified = Boolean(firebaseUser?.emailVerified);
  const userDisplayName = firebaseUser?.displayName || userEmail.split('@')[0] || 'User';

  const isBootstrapAdmin =
    Boolean(uid) &&
    userEmailVerified &&
    userEmail.toLowerCase() === BOOTSTRAP_ADMIN_EMAIL.toLowerCase();

  useEffect(() => {
    if (!authReady || !uid) return;

    const memberRef = doc(db, 'warehouse_members', uid);
    const unsubMember = onSnapshot(
      memberRef,
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as WarehouseMember;
          setSelfMember(data);
        } else {
          setSelfMember(null);
          if (isBootstrapAdmin) {
            void ensureBootstrapAdminMember({
              uid,
              email: userEmail,
              fullName: userDisplayName,
            });
          }
        }
        setMemberChecked(true);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `warehouse_members/${uid}`);
      }
    );

    const reqRef = doc(db, 'access_requests', uid);
    const unsubReq = onSnapshot(
      reqRef,
      (snap) => {
        if (snap.exists()) {
          setSelfRequest(snap.data() as AccessRequest);
        } else {
          setSelfRequest(null);
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `access_requests/${uid}`);
      }
    );

    return () => {
      unsubMember();
      unsubReq();
    };
  }, [authReady, uid, isBootstrapAdmin, userEmail, userDisplayName]);

  const effectiveRole: Role | null = useMemo(() => {
    if (!uid) return null;
    if (isBootstrapAdmin) return selfMember?.role ?? 'admin';
    if (selfMember && selfMember.active) return selfMember.role;
    return null;
  }, [uid, isBootstrapAdmin, selfMember]);

  const isAuthorized = Boolean(effectiveRole);
  const operatorId =
    selfMember?.operatorCode || userEmail.split('@')[0]?.toUpperCase() || 'OPERATOR';

  /* ------------------------------------------------------------------------ */
  /* 2. REAL-TIME FIRESTORE SYNC LISTENERS                                    */
  /* ------------------------------------------------------------------------ */
  useEffect(() => {
    if (!authReady || !uid || !isAuthorized) return;

    const unsubLocations = onSnapshot(
      query(collection(db, 'locations'), limit(500)),
      (snap) => {
        const docs: WarehouseLocationDoc[] = snap.docs
          .map((d) => ({
            id: d.id,
            code: String(d.data().code || ''),
          }))
          .filter((d) => Boolean(d.code))
          .sort((a, b) => a.code.localeCompare(b.code));
        setLocationDocs(docs);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'locations')
    );

    const unsubArrival = onSnapshot(
      query(collection(db, 'arrival_transit'), limit(500)),
      (snap) => {
        const docs: ArrivalItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            partNumber: String(data.partNumber || ''),
            description: String(data.description || ''),
            wdr: String(data.wdr || ''),
            expireDate: String(data.expireDate || ''),
            quantity: Number(data.quantity || 0),
            createdByUid: data.createdByUid ? String(data.createdByUid) : undefined,
          };
        });
        setArrivalTransit(docs);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'arrival_transit')
    );

    const unsubStock = onSnapshot(
      query(collection(db, 'live_stock'), limit(500)),
      (snap) => {
        const docs: LiveStockItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            partNumber: String(data.partNumber || ''),
            description: String(data.description || ''),
            wdr: String(data.wdr || ''),
            expireDate: String(data.expireDate || ''),
            quantity: Number(data.quantity || 0),
            location: String(data.location || ''),
            updatedByUid: data.updatedByUid ? String(data.updatedByUid) : undefined,
          };
        });
        setLiveStock(docs);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'live_stock')
    );

    const unsubTx = onSnapshot(
      query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(300)),
      (snap) => {
        const docs: TransactionRecord[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            partNumber: String(data.partNumber || ''),
            description: String(data.description || ''),
            wdr: String(data.wdr || ''),
            expireDate: String(data.expireDate || ''),
            quantity: Number(data.quantity || 0),
            location: String(data.location || ''),
            type: data.type === 'OUTBOUND' ? 'OUTBOUND' : 'INBOUND',
            userId: String(data.userId || ''),
            createdByUid: data.createdByUid ? String(data.createdByUid) : undefined,
            timestamp: String(data.timestamp || ''),
          };
        });
        setTransactions(docs);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'transactions')
    );

    return () => {
      unsubLocations();
      unsubArrival();
      unsubStock();
      unsubTx();
    };
  }, [authReady, uid, isAuthorized]);

  useEffect(() => {
    if (!authReady || !uid || effectiveRole !== 'admin') return;

    const unsubMembers = onSnapshot(
      query(collection(db, 'warehouse_members'), limit(200)),
      (snap) => {
        const docs: WarehouseMember[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            email: String(data.email || ''),
            fullName: String(data.fullName || ''),
            operatorCode: String(data.operatorCode || ''),
            role: data.role === 'admin' ? 'admin' : 'user',
            active: Boolean(data.active),
          };
        });
        setMembers(docs);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'warehouse_members')
    );

    const unsubRequests = onSnapshot(
      query(collection(db, 'access_requests'), limit(100)),
      (snap) => {
        const docs: AccessRequest[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            uid: String(data.uid || d.id),
            email: String(data.email || ''),
            fullName: String(data.fullName || ''),
            status:
              data.status === 'approved'
                ? 'approved'
                : data.status === 'rejected'
                ? 'rejected'
                : 'pending',
          };
        });
        setAccessRequests(docs);
      },
      (error) => handleFirestoreError(error, OperationType.LIST, 'access_requests')
    );

    return () => {
      unsubMembers();
      unsubRequests();
    };
  }, [authReady, uid, effectiveRole]);

  const locationCodes = useMemo(
    () => locationDocs.map((l) => l.code),
    [locationDocs]
  );

  const pendingRequestCount = useMemo(
    () => accessRequests.filter((r) => r.status === 'pending').length,
    [accessRequests]
  );

  /* ------------------------------------------------------------------------ */
  /* 3. AUTH HANDLERS                                                         */
  /* ------------------------------------------------------------------------ */
  const handleGoogleSignIn = async () => {
    setAuthLoading(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in failed.';
      if (msg.includes('auth/unauthorized-domain')) {
        setAuthError(
          `Domain "${window.location.hostname}" is not authorized in Firebase Auth yet. Add it under Firebase Console → Authentication → Settings → Authorized domains.`
        );
      } else if (!msg.includes('auth/popup-closed-by-user')) {
        setAuthError(msg);
      }
    } finally {
      setAuthLoading(false);
    }
  };

  const handleRequestAccess = async () => {
    if (!firebaseUser || !firebaseUser.email) return;
    try {
      await submitAccessRequest({
        uid: firebaseUser.uid,
        email: firebaseUser.email,
        fullName: firebaseUser.displayName || firebaseUser.email,
      });
      showToast('Access request sent to Admin');
    } catch {
      showToast('Could not send access request', 'error');
    }
  };

  const handleLogout = async () => {
    await signOutUser();
    setSelectedStockLocation('ALL');
  };

  /* ------------------------------------------------------------------------ */
  /* 4. WAREHOUSE ACTIONS                                                     */
  /* ------------------------------------------------------------------------ */
  const openAddStockModal = (presetLoc = '') => {
    setEditingStockItem(null);
    setStockModalPresetLoc(
      presetLoc || (selectedStockLocation !== 'ALL' ? selectedStockLocation : '')
    );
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
    const isEdit = Boolean(data.editId);

    setConfirmConfig({
      title: isEdit ? 'Confirm Stock Edit' : 'Confirm Add New Product',
      headerVariant: 'indigo',
      message: isEdit
        ? 'Save changes to this Live Stock item?'
        : 'Add this product to Live Stock?',
      details: [
        ['Location', data.location],
        ['Part No', data.partNumber],
        ['Description', data.description],
        ['WDR', data.wdr],
        ['Expire Date', data.expireDate],
        ['Quantity', data.quantity],
        ['User ID', operatorId],
      ],
      onConfirm: async () => {
        await saveStockEntryToFirestore({
          ...data,
          userId: operatorId,
          existingLocations: locationCodes,
          existingStock: liveStock,
        });
        setStockModalOpen(false);
        showToast(
          isEdit ? 'Live Stock updated' : `Added ${data.quantity} to ${data.location}`
        );
      },
    });
  };

  const handleRequestInbound = (params: {
    batch: ArrivalItem;
    editedWdr: string;
    editedExpire: string;
    qty: number;
    toLocation: string;
  }) => {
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
        ['User ID', operatorId],
      ],
      onConfirm: async () => {
        await performInboundPutaway({
          batchItem: batch,
          editedWdr,
          editedExpire,
          qty,
          toLocation,
          userId: operatorId,
          existingLocations: locationCodes,
          existingStock: liveStock,
        });
        showToast(`Inbound ${qty} -> ${toLocation}`);
      },
    });
  };

  const handleRequestOutbound = (stockItem: LiveStockItem, qty: number) => {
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
        ['User ID', operatorId],
      ],
      onConfirm: async () => {
        await performOutboundPick({
          stockItem,
          qty,
          userId: operatorId,
        });
        showToast(`Outbound ${qty} from ${stockItem.location}`);
      },
    });
  };

  const handleImportLocations = (rawText: string, clearPaste?: () => void) => {
    const uniqueNew = parseLocationsCSV(rawText, locationCodes);
    if (uniqueNew.length === 0) {
      showToast('No new locations found', 'error');
      return;
    }

    setConfirmConfig({
      title: 'Confirm Location Upload',
      headerVariant: 'emerald',
      message: 'Add these locations to Location Master?',
      details: [['New Locations', uniqueNew.length]],
      onConfirm: async () => {
        await importLocationsToFirestore(uniqueNew);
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
      onConfirm: async () => {
        await importArrivalBatchesToFirestore(parsedItems);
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
      details: [['Pending Arrival Lines', arrivalTransit.length]],
      onConfirm: async () => {
        await clearAllArrivalBatches(arrivalTransit);
        showToast('Arrival transit cleared');
      },
    });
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
    const tx = transactions.find((t) => t.id === updated.id);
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
      onConfirm: async () => {
        await updateOrRemoveTransactionWithStockSync({
          tx,
          isRemoval: false,
          updatedFields: updated,
          existingLocations: locationCodes,
          existingStock: liveStock,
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
      onConfirm: async () => {
        await updateOrRemoveTransactionWithStockSync({
          tx,
          isRemoval: true,
          existingLocations: locationCodes,
          existingStock: liveStock,
        });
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
      onConfirm: async () => {
        await importLiveStockCsvToFirestore({
          rows: parsedLines,
          userId: operatorId,
          existingLocations: locationCodes,
          existingStock: liveStock,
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
      onConfirm: async () => {
        await deleteLiveStockFromFirestore(item.id);
        showToast('Stock item removed');
      },
    });
  };

  const handleResetAllData = () => {
    setConfirmConfig({
      title: 'Confirm Reset Operational Data',
      headerVariant: 'rose',
      message:
        'Clear all synced locations, arrival items, live stock, and transaction history across all devices?',
      details: [
        ['Locations', locationDocs.length],
        ['Arrival Lines', arrivalTransit.length],
        ['Live Stock Rows', liveStock.length],
        ['Transactions', transactions.length],
      ],
      onConfirm: async () => {
        await resetAllOperationalData({
          locations: locationDocs,
          arrivalTransit,
          liveStock,
          transactions,
        });
        setSelectedStockLocation('ALL');
        showToast('All operational data cleared');
      },
    });
  };

  /* ------------------------------------------------------------------------ */
  /* 5. RENDER GATES                                                          */
  /* ------------------------------------------------------------------------ */
  if (!authReady || (firebaseUser && !memberChecked && !isBootstrapAdmin)) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-950 text-slate-600 dark:text-slate-300 text-xs font-semibold">
        Connecting to warehouse sync...
      </div>
    );
  }

  if (!firebaseUser || !isAuthorized) {
    return (
      <>
        <LoginScreen
          theme={theme}
          onToggleTheme={toggleTheme}
          firebaseUser={firebaseUser}
          accessRequest={selfRequest}
          authLoading={authLoading}
          authError={authError}
          onGoogleSignIn={handleGoogleSignIn}
          onRequestAccess={handleRequestAccess}
          onSignOut={handleLogout}
        />
        <ToastStack toasts={toasts} />
      </>
    );
  }

  const showAdminTabs = effectiveRole === 'admin' && adminViewMode === 'admin';

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 transition-colors">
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
          {!showAdminTabs ? (
            <nav
              aria-label="Operator navigation"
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
                  ({arrivalTransit.length})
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
                <span>
                  Users{pendingRequestCount > 0 ? ` (${pendingRequestCount})` : ''}
                </span>
              </button>
            </nav>
          )}

          {/* Zone 3: Utilities */}
          <div className="flex items-center gap-2 shrink-0">
            {effectiveRole === 'admin' && (
              <button
                type="button"
                onClick={() =>
                  setAdminViewMode((prev) => (prev === 'admin' ? 'user' : 'admin'))
                }
                className="min-h-[36px] px-2.5 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-indigo-500 text-xs font-semibold text-slate-700 dark:text-slate-200 whitespace-nowrap"
              >
                {adminViewMode === 'admin' ? 'Operator View' : 'Admin View'}
              </button>
            )}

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

            {effectiveRole === 'admin' && (
              <button
                type="button"
                onClick={handleResetAllData}
                title="Reset Operational Data"
                aria-label="Reset Operational Data"
                className="min-h-[36px] min-w-[36px] flex items-center justify-center rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:border-amber-500 transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleLogout}
              className="min-h-[36px] px-3 py-1.5 rounded-lg bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-rose-500 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5 transition-colors whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Logout</span>
            </button>
          </div>
        </div>

        {/* Mobile Compact Tab Bar */}
        <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/70">
          {!showAdminTabs ? (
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
                <span>Inbound ({arrivalTransit.length})</span>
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
                  [
                    'users',
                    pendingRequestCount > 0 ? `Users (${pendingRequestCount})` : 'Users',
                  ],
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

      <main className="flex-1 w-full max-w-6xl mx-auto px-4 py-5 pb-20">
        {!showAdminTabs ? (
          <>
            {activeUserTab === 'stock' && (
              <UserStockView
                locations={locationCodes}
                liveStock={liveStock}
                selectedLocation={selectedStockLocation}
                onSelectLocation={setSelectedStockLocation}
                onOpenAddStock={(preset) => openAddStockModal(preset)}
              />
            )}
            {activeUserTab === 'inbound' && (
              <UserInboundView
                arrivalTransit={arrivalTransit}
                locations={locationCodes}
                onRequestInbound={handleRequestInbound}
              />
            )}
            {activeUserTab === 'outbound' && (
              <UserOutboundView
                liveStock={liveStock}
                onRequestOutbound={handleRequestOutbound}
              />
            )}
          </>
        ) : (
          <>
            {activeAdminTab === 'uploads' && (
              <AdminUploadsView
                locations={locationCodes}
                arrivalCount={arrivalTransit.length}
                onImportLocationsText={handleImportLocations}
                onImportArrivalText={handleImportArrival}
                onClearArrivalReport={handleClearArrivalReport}
              />
            )}
            {activeAdminTab === 'reports' && (
              <AdminReportsView
                transactions={transactions}
                onEditTransaction={(tx) => setEditingReportTx(tx)}
                onRemoveTransaction={handleRemoveReportRecord}
              />
            )}
            {activeAdminTab === 'adminstock' && (
              <AdminLiveStockView
                liveStock={liveStock}
                onImportLiveStockText={handleImportLiveStock}
                onAddStock={() => openAddStockModal('')}
                onEditStock={openEditStockModal}
                onDeleteStock={handleDeleteLiveStock}
              />
            )}
            {activeAdminTab === 'users' && (
              <AdminUsersView
                currentUid={uid!}
                members={members}
                accessRequests={accessRequests}
                onApproveRequest={(req, role) => {
                  const defaultCode =
                    req.email.split('@')[0]?.toUpperCase().slice(0, 20) || 'USER';
                  setConfirmConfig({
                    title: 'Approve Access Request',
                    headerVariant: 'emerald',
                    message: `Grant ${role.toUpperCase()} access to ${req.email}?`,
                    details: [
                      ['Name', req.fullName],
                      ['Email', req.email],
                      ['Operator ID', defaultCode],
                    ],
                    onConfirm: async () => {
                      await approveAccessRequest(req, role, defaultCode);
                      showToast(`Approved ${req.fullName}`);
                    },
                  });
                }}
                onRejectRequest={(req) => {
                  setConfirmConfig({
                    title: 'Decline Access Request',
                    headerVariant: 'rose',
                    message: `Decline warehouse access for ${req.email}?`,
                    onConfirm: async () => {
                      await rejectAccessRequest(req.uid);
                      showToast('Request declined');
                    },
                  });
                }}
                onToggleRole={(m) => {
                  const nextRole: Role = m.role === 'admin' ? 'user' : 'admin';
                  setConfirmConfig({
                    title: 'Change Member Role',
                    headerVariant: 'indigo',
                    message: `Switch ${m.fullName} to ${nextRole.toUpperCase()}?`,
                    onConfirm: async () => {
                      await updateMemberRoleOrStatus(m, { role: nextRole });
                      showToast(`Updated role to ${nextRole}`);
                    },
                  });
                }}
                onToggleActive={(m) => {
                  const nextActive = !m.active;
                  setConfirmConfig({
                    title: nextActive ? 'Activate Member' : 'Suspend Member',
                    headerVariant: nextActive ? 'emerald' : 'amber',
                    message: `${nextActive ? 'Restore' : 'Suspend'} warehouse access for ${m.fullName}?`,
                    onConfirm: async () => {
                      await updateMemberRoleOrStatus(m, { active: nextActive });
                      showToast(nextActive ? 'Member activated' : 'Member suspended');
                    },
                  });
                }}
                onRemoveMember={(m) => {
                  setConfirmConfig({
                    title: 'Remove Member',
                    headerVariant: 'rose',
                    message: `Remove ${m.fullName} (${m.email}) from the warehouse team?`,
                    onConfirm: async () => {
                      await removeWarehouseMember(m.uid);
                      showToast('Member removed');
                    },
                  });
                }}
              />
            )}
          </>
        )}
      </main>

      <ConfirmModal
        config={confirmConfig}
        onClose={() => setConfirmConfig(null)}
        onError={(err) => setAsyncError(err)}
      />

      <StockEntryModal
        open={stockModalOpen}
        editingItem={editingStockItem}
        presetLocation={stockModalPresetLoc}
        locations={locationCodes}
        arrivalTransit={arrivalTransit}
        liveStock={liveStock}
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
