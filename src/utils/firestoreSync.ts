import {
  collection,
  deleteDoc,
  doc,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import type {
  AccessRequest,
  ArrivalItem,
  LiveStockItem,
  Role,
  TransactionRecord,
  TransactionType,
  WarehouseLocationDoc,
  WarehouseMember,
} from '../types';
import { formatTimestamp, type ParsedLiveStockRow } from './storage';

const clampStr = (val: string, maxLen: number): string => val.trim().slice(0, maxLen);

export function makeSafeDocId(prefix: string, raw?: string): string {
  if (!raw) {
    return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  }
  const slug = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '_')
    .slice(0, 64);
  let hash = 0;
  for (let i = 0; i < raw.length; i += 1) {
    hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
  }
  return `${prefix}_${slug || 'ITEM'}_${hash.toString(36)}`.slice(0, 120);
}

function getRequiredUid(): string {
  const uid = auth.currentUser?.uid;
  if (!uid) {
    throw new Error('Authentication required before modifying Firestore.');
  }
  return uid;
}

/* -------------------------------------------------------------------------- */
/* ACCESS REQUESTS & MEMBER MANAGEMENT                                        */
/* -------------------------------------------------------------------------- */
export async function ensureBootstrapAdminMember(params: {
  uid: string;
  email: string;
  fullName: string;
}): Promise<void> {
  const operatorCode = clampStr(
    params.email.split('@')[0]?.toUpperCase() || 'ADMIN',
    40
  );
  try {
    await setDoc(doc(db, 'warehouse_members', params.uid), {
      uid: params.uid,
      email: clampStr(params.email, 200),
      fullName: clampStr(params.fullName || 'Warehouse Admin', 120),
      operatorCode,
      role: 'admin',
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `warehouse_members/${params.uid}`);
  }
}

export async function submitAccessRequest(params: {
  uid: string;
  email: string;
  fullName: string;
}): Promise<void> {
  try {
    await setDoc(doc(db, 'access_requests', params.uid), {
      uid: params.uid,
      email: clampStr(params.email, 200),
      fullName: clampStr(params.fullName || params.email, 120),
      status: 'pending',
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `access_requests/${params.uid}`);
  }
}

export async function approveAccessRequest(
  req: AccessRequest,
  role: Role,
  operatorCode: string
): Promise<void> {
  const safeCode = clampStr(
    operatorCode || req.email.split('@')[0]?.toUpperCase() || 'USER',
    40
  );
  try {
    const batch = writeBatch(db);
    batch.set(doc(db, 'warehouse_members', req.uid), {
      uid: req.uid,
      email: clampStr(req.email, 200),
      fullName: clampStr(req.fullName, 120),
      operatorCode: safeCode,
      role,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'access_requests', req.uid), {
      status: 'approved',
    });
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `warehouse_members/${req.uid}`);
  }
}

export async function rejectAccessRequest(uid: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'access_requests', uid), {
      status: 'rejected',
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `access_requests/${uid}`);
  }
}

export async function updateMemberRoleOrStatus(
  member: WarehouseMember,
  updates: { role?: Role; active?: boolean; operatorCode?: string; fullName?: string }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'warehouse_members', member.uid), {
      fullName: clampStr(updates.fullName ?? member.fullName, 120),
      operatorCode: clampStr(updates.operatorCode ?? member.operatorCode, 40),
      role: updates.role ?? member.role,
      active: updates.active ?? member.active,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `warehouse_members/${member.uid}`);
  }
}

export async function removeWarehouseMember(uid: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'warehouse_members', uid));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `warehouse_members/${uid}`);
  }
}

/* -------------------------------------------------------------------------- */
/* LOCATIONS & ARRIVAL UPLOADS                                                */
/* -------------------------------------------------------------------------- */
export async function importLocationsToFirestore(codes: string[]): Promise<void> {
  const uid = getRequiredUid();
  try {
    for (let i = 0; i < codes.length; i += 400) {
      const chunk = codes.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((rawCode) => {
        const code = clampStr(rawCode.toUpperCase(), 64);
        if (!code) return;
        const locId = makeSafeDocId('loc', code);
        batch.set(doc(db, 'locations', locId), {
          code,
          createdByUid: uid,
          createdAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'locations');
  }
}

export async function importArrivalBatchesToFirestore(items: ArrivalItem[]): Promise<void> {
  const uid = getRequiredUid();
  try {
    for (let i = 0; i < items.length; i += 400) {
      const chunk = items.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((item) => {
        const arrivalId = makeSafeDocId('arr');
        batch.set(doc(db, 'arrival_transit', arrivalId), {
          partNumber: clampStr(item.partNumber.toUpperCase(), 64),
          description: clampStr(item.description, 200),
          wdr: clampStr(item.wdr.toUpperCase(), 64),
          expireDate: clampStr(item.expireDate, 20),
          quantity: Number(item.quantity),
          createdByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'arrival_transit');
  }
}

export async function clearAllArrivalBatches(items: ArrivalItem[]): Promise<void> {
  try {
    for (let i = 0; i < items.length; i += 400) {
      const chunk = items.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((item) => {
        batch.delete(doc(db, 'arrival_transit', item.id));
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'arrival_transit');
  }
}

/* -------------------------------------------------------------------------- */
/* STOCK MUTATIONS (ADD, EDIT, INBOUND, OUTBOUND, CSV IMPORT)                 */
/* -------------------------------------------------------------------------- */
function findMatchingStock(
  liveStock: LiveStockItem[],
  partNumber: string,
  wdr: string,
  expireDate: string,
  location: string
): LiveStockItem | undefined {
  const p = partNumber.trim().toUpperCase();
  const w = wdr.trim().toUpperCase();
  const l = location.trim().toUpperCase();
  return liveStock.find(
    (s) =>
      s.partNumber.toUpperCase() === p &&
      s.wdr.toUpperCase() === w &&
      s.expireDate === expireDate &&
      s.location.toUpperCase() === l
  );
}

export async function saveStockEntryToFirestore(params: {
  editId: string | null;
  partNumber: string;
  description: string;
  wdr: string;
  expireDate: string;
  quantity: number;
  location: string;
  userId: string;
  existingLocations: string[];
  existingStock: LiveStockItem[];
}): Promise<void> {
  const uid = getRequiredUid();
  const partNumber = clampStr(params.partNumber.toUpperCase(), 64);
  const description = clampStr(params.description, 200);
  const wdr = clampStr(params.wdr.toUpperCase(), 64);
  const expireDate = clampStr(params.expireDate, 20);
  const location = clampStr(params.location.toUpperCase(), 64);
  const quantity = Number(params.quantity);

  try {
    const batch = writeBatch(db);

    if (!params.existingLocations.includes(location)) {
      batch.set(doc(db, 'locations', makeSafeDocId('loc', location)), {
        code: location,
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });
    }

    if (params.editId) {
      batch.update(doc(db, 'live_stock', params.editId), {
        partNumber,
        description,
        wdr,
        expireDate,
        quantity,
        location,
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = findMatchingStock(
        params.existingStock,
        partNumber,
        wdr,
        expireDate,
        location
      );
      if (existing) {
        batch.update(doc(db, 'live_stock', existing.id), {
          quantity: existing.quantity + quantity,
          updatedByUid: uid,
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(doc(db, 'live_stock', makeSafeDocId('stk')), {
          partNumber,
          description,
          wdr,
          expireDate,
          quantity,
          location,
          updatedByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      batch.set(doc(db, 'transactions', makeSafeDocId('tx')), {
        partNumber,
        description,
        wdr,
        expireDate,
        quantity,
        location,
        type: 'INBOUND' as TransactionType,
        userId: clampStr(params.userId, 120),
        createdByUid: uid,
        timestamp: formatTimestamp(),
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'live_stock');
  }
}

export async function performInboundPutaway(params: {
  batchItem: ArrivalItem;
  editedWdr: string;
  editedExpire: string;
  qty: number;
  toLocation: string;
  userId: string;
  existingLocations: string[];
  existingStock: LiveStockItem[];
}): Promise<void> {
  const uid = getRequiredUid();
  const wdr = clampStr(params.editedWdr.toUpperCase(), 64);
  const expireDate = clampStr(params.editedExpire, 20);
  const toLocation = clampStr(params.toLocation.toUpperCase(), 64);
  const qty = Number(params.qty);

  try {
    const batch = writeBatch(db);

    if (!params.existingLocations.includes(toLocation)) {
      batch.set(doc(db, 'locations', makeSafeDocId('loc', toLocation)), {
        code: toLocation,
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });
    }

    const remaining = params.batchItem.quantity - qty;
    if (remaining <= 0) {
      batch.delete(doc(db, 'arrival_transit', params.batchItem.id));
    } else {
      batch.update(doc(db, 'arrival_transit', params.batchItem.id), {
        quantity: remaining,
        updatedAt: serverTimestamp(),
      });
    }

    const existing = findMatchingStock(
      params.existingStock,
      params.batchItem.partNumber,
      wdr,
      expireDate,
      toLocation
    );
    if (existing) {
      batch.update(doc(db, 'live_stock', existing.id), {
        quantity: existing.quantity + qty,
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    } else {
      batch.set(doc(db, 'live_stock', makeSafeDocId('stk')), {
        partNumber: clampStr(params.batchItem.partNumber.toUpperCase(), 64),
        description: clampStr(params.batchItem.description, 200),
        wdr,
        expireDate,
        quantity: qty,
        location: toLocation,
        updatedByUid: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'transactions', makeSafeDocId('tx')), {
      partNumber: clampStr(params.batchItem.partNumber.toUpperCase(), 64),
      description: clampStr(params.batchItem.description, 200),
      wdr,
      expireDate,
      quantity: qty,
      location: toLocation,
      type: 'INBOUND' as TransactionType,
      userId: clampStr(params.userId, 120),
      createdByUid: uid,
      timestamp: formatTimestamp(),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'arrival_transit');
  }
}

export async function performOutboundPick(params: {
  stockItem: LiveStockItem;
  qty: number;
  userId: string;
}): Promise<void> {
  const uid = getRequiredUid();
  const qty = Number(params.qty);

  try {
    const batch = writeBatch(db);
    const remaining = params.stockItem.quantity - qty;

    if (remaining <= 0) {
      batch.delete(doc(db, 'live_stock', params.stockItem.id));
    } else {
      batch.update(doc(db, 'live_stock', params.stockItem.id), {
        quantity: remaining,
        updatedByUid: uid,
        updatedAt: serverTimestamp(),
      });
    }

    batch.set(doc(db, 'transactions', makeSafeDocId('tx')), {
      partNumber: clampStr(params.stockItem.partNumber.toUpperCase(), 64),
      description: clampStr(params.stockItem.description, 200),
      wdr: clampStr(params.stockItem.wdr.toUpperCase(), 64),
      expireDate: clampStr(params.stockItem.expireDate, 20),
      quantity: qty,
      location: clampStr(params.stockItem.location.toUpperCase(), 64),
      type: 'OUTBOUND' as TransactionType,
      userId: clampStr(params.userId, 120),
      createdByUid: uid,
      timestamp: formatTimestamp(),
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'live_stock');
  }
}

export async function importLiveStockCsvToFirestore(params: {
  rows: ParsedLiveStockRow[];
  userId: string;
  existingLocations: string[];
  existingStock: LiveStockItem[];
}): Promise<void> {
  const uid = getRequiredUid();
  const locSet = new Set(params.existingLocations);
  const workingStock = params.existingStock.map((s) => ({ ...s }));
  const ops: Array<(batch: ReturnType<typeof writeBatch>) => void> = [];

  params.rows.forEach((row) => {
    const location = clampStr(row.location.toUpperCase(), 64);
    const partNumber = clampStr(row.partNumber.toUpperCase(), 64);
    const description = clampStr(row.description, 200);
    const wdr = clampStr(row.wdr.toUpperCase(), 64);
    const expireDate = clampStr(row.expireDate, 20);
    const quantity = Number(row.quantity);

    if (!locSet.has(location)) {
      locSet.add(location);
      ops.push((batch) => {
        batch.set(doc(db, 'locations', makeSafeDocId('loc', location)), {
          code: location,
          createdByUid: uid,
          createdAt: serverTimestamp(),
        });
      });
    }

    const match = findMatchingStock(workingStock, partNumber, wdr, expireDate, location);
    if (match) {
      match.quantity += quantity;
      const updatedQty = match.quantity;
      ops.push((batch) => {
        batch.update(doc(db, 'live_stock', match.id), {
          quantity: updatedQty,
          updatedByUid: uid,
          updatedAt: serverTimestamp(),
        });
      });
    } else {
      const newId = makeSafeDocId('stk');
      workingStock.push({
        id: newId,
        partNumber,
        description,
        wdr,
        expireDate,
        quantity,
        location,
      });
      ops.push((batch) => {
        batch.set(doc(db, 'live_stock', newId), {
          partNumber,
          description,
          wdr,
          expireDate,
          quantity,
          location,
          updatedByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      });
    }

    ops.push((batch) => {
      batch.set(doc(db, 'transactions', makeSafeDocId('tx')), {
        partNumber,
        description,
        wdr,
        expireDate,
        quantity,
        location,
        type: 'INBOUND' as TransactionType,
        userId: clampStr(params.userId, 120),
        createdByUid: uid,
        timestamp: formatTimestamp(),
        createdAt: serverTimestamp(),
      });
    });
  });

  try {
    for (let i = 0; i < ops.length; i += 400) {
      const chunk = ops.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach((fn) => fn(batch));
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'live_stock');
  }
}

export async function deleteLiveStockFromFirestore(stockId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'live_stock', stockId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `live_stock/${stockId}`);
  }
}

/* -------------------------------------------------------------------------- */
/* REPORT EDIT / REMOVE WITH LIVE STOCK ADJUSTMENT                            */
/* -------------------------------------------------------------------------- */
export async function updateOrRemoveTransactionWithStockSync(params: {
  tx: TransactionRecord;
  isRemoval: boolean;
  updatedFields?: {
    partNumber: string;
    wdr: string;
    description: string;
    expireDate: string;
    quantity: number;
    location: string;
  };
  existingLocations: string[];
  existingStock: LiveStockItem[];
}): Promise<void> {
  const uid = getRequiredUid();
  const { tx, isRemoval, updatedFields } = params;
  const newPart = clampStr((updatedFields?.partNumber ?? tx.partNumber).toUpperCase(), 64);
  const newWdr = clampStr((updatedFields?.wdr ?? tx.wdr).toUpperCase(), 64);
  const newDesc = clampStr(updatedFields?.description ?? tx.description, 200);
  const newExpire = clampStr(updatedFields?.expireDate ?? tx.expireDate, 20);
  const newLoc = clampStr((updatedFields?.location ?? tx.location).toUpperCase(), 64);
  const newQty = isRemoval ? 0 : Number(updatedFields?.quantity ?? tx.quantity);

  const oldQty = Number(tx.quantity);
  const oldSign = tx.type === 'INBOUND' ? 1 : -1;
  const newSign = isRemoval ? 0 : tx.type === 'INBOUND' ? 1 : -1;

  try {
    const batch = writeBatch(db);

    if (!isRemoval && !params.existingLocations.includes(newLoc)) {
      batch.set(doc(db, 'locations', makeSafeDocId('loc', newLoc)), {
        code: newLoc,
        createdByUid: uid,
        createdAt: serverTimestamp(),
      });
    }

    const sameBucket =
      tx.partNumber.toUpperCase() === newPart &&
      tx.wdr.toUpperCase() === newWdr &&
      tx.expireDate === newExpire &&
      tx.location.toUpperCase() === newLoc;

    if (sameBucket && !isRemoval) {
      const netDelta = newSign * newQty - oldSign * oldQty;
      if (netDelta !== 0) {
        const target = findMatchingStock(params.existingStock, newPart, newWdr, newExpire, newLoc);
        if (target) {
          const finalQty = Math.max(0, target.quantity + netDelta);
          if (finalQty === 0) {
            batch.delete(doc(db, 'live_stock', target.id));
          } else {
            batch.update(doc(db, 'live_stock', target.id), {
              quantity: finalQty,
              updatedByUid: uid,
              updatedAt: serverTimestamp(),
            });
          }
        } else if (netDelta > 0) {
          batch.set(doc(db, 'live_stock', makeSafeDocId('stk')), {
            partNumber: newPart,
            description: newDesc,
            wdr: newWdr,
            expireDate: newExpire,
            quantity: netDelta,
            location: newLoc,
            updatedByUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    } else {
      // Reverse old effect
      const reverseDelta = -(oldSign * oldQty);
      const oldTarget = findMatchingStock(
        params.existingStock,
        tx.partNumber,
        tx.wdr,
        tx.expireDate,
        tx.location
      );
      if (oldTarget) {
        const afterOld = Math.max(0, oldTarget.quantity + reverseDelta);
        if (afterOld === 0) {
          batch.delete(doc(db, 'live_stock', oldTarget.id));
        } else {
          batch.update(doc(db, 'live_stock', oldTarget.id), {
            quantity: afterOld,
            updatedByUid: uid,
            updatedAt: serverTimestamp(),
          });
        }
      } else if (reverseDelta > 0) {
        batch.set(doc(db, 'live_stock', makeSafeDocId('stk')), {
          partNumber: clampStr(tx.partNumber.toUpperCase(), 64),
          description: clampStr(tx.description, 200),
          wdr: clampStr(tx.wdr.toUpperCase(), 64),
          expireDate: clampStr(tx.expireDate, 20),
          quantity: reverseDelta,
          location: clampStr(tx.location.toUpperCase(), 64),
          updatedByUid: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }

      // Apply new effect
      if (!isRemoval) {
        const forwardDelta = newSign * newQty;
        const newTarget = findMatchingStock(params.existingStock, newPart, newWdr, newExpire, newLoc);
        if (newTarget) {
          const afterNew = Math.max(0, newTarget.quantity + forwardDelta);
          if (afterNew === 0) {
            batch.delete(doc(db, 'live_stock', newTarget.id));
          } else {
            batch.update(doc(db, 'live_stock', newTarget.id), {
              quantity: afterNew,
              updatedByUid: uid,
              updatedAt: serverTimestamp(),
            });
          }
        } else if (forwardDelta > 0) {
          batch.set(doc(db, 'live_stock', makeSafeDocId('stk')), {
            partNumber: newPart,
            description: newDesc,
            wdr: newWdr,
            expireDate: newExpire,
            quantity: forwardDelta,
            location: newLoc,
            updatedByUid: uid,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
    }

    if (isRemoval) {
      batch.delete(doc(db, 'transactions', tx.id));
    } else {
      batch.update(doc(db, 'transactions', tx.id), {
        partNumber: newPart,
        description: newDesc,
        wdr: newWdr,
        expireDate: newExpire,
        quantity: newQty,
        location: newLoc,
      });
    }

    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `transactions/${tx.id}`);
  }
}

/* -------------------------------------------------------------------------- */
/* RESET OPERATIONAL DATA (ADMIN ONLY)                                        */
/* -------------------------------------------------------------------------- */
export async function resetAllOperationalData(params: {
  locations: WarehouseLocationDoc[];
  arrivalTransit: ArrivalItem[];
  liveStock: LiveStockItem[];
  transactions: TransactionRecord[];
}): Promise<void> {
  const deletions: Array<{ col: string; id: string }> = [
    ...params.locations.map((l) => ({ col: 'locations', id: l.id })),
    ...params.arrivalTransit.map((a) => ({ col: 'arrival_transit', id: a.id })),
    ...params.liveStock.map((s) => ({ col: 'live_stock', id: s.id })),
    ...params.transactions.map((t) => ({ col: 'transactions', id: t.id })),
  ];

  try {
    for (let i = 0; i < deletions.length; i += 400) {
      const chunk = deletions.slice(i, i + 400);
      const batch = writeBatch(db);
      chunk.forEach(({ col, id }) => {
        batch.delete(doc(db, col, id));
      });
      await batch.commit();
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, 'operational_data');
  }
}

export function getLocationsCollectionRef() {
  return collection(db, 'locations');
}
