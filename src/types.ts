export type Role = 'admin' | 'user';
export type UserTab = 'stock' | 'inbound' | 'outbound';
export type AdminTab = 'uploads' | 'reports' | 'adminstock' | 'users';
export type TransactionType = 'INBOUND' | 'OUTBOUND';
export type ReportFilter = 'ALL' | 'INBOUND' | 'OUTBOUND';

export interface WarehouseMember {
  uid: string;
  email: string;
  fullName: string;
  operatorCode: string;
  role: Role;
  active: boolean;
}

export interface AccessRequest {
  uid: string;
  email: string;
  fullName: string;
  status: 'pending' | 'approved' | 'rejected';
}

export interface WarehouseLocationDoc {
  id: string;
  code: string;
}

export interface ArrivalItem {
  id: string;
  partNumber: string;
  description: string;
  wdr: string;
  expireDate: string;
  quantity: number;
  createdByUid?: string;
}

export interface LiveStockItem {
  id: string;
  partNumber: string;
  description: string;
  wdr: string;
  expireDate: string;
  quantity: number;
  location: string;
  updatedByUid?: string;
}

export interface TransactionRecord {
  id: string;
  partNumber: string;
  description: string;
  wdr: string;
  expireDate: string;
  quantity: number;
  location: string;
  type: TransactionType;
  userId: string;
  createdByUid?: string;
  timestamp: string;
}

export interface Session {
  uid: string;
  email: string;
  role: Role;
  userId: string;
  fullName: string;
}

export interface ConfirmDialogConfig {
  title: string;
  headerVariant?: 'indigo' | 'emerald' | 'amber' | 'rose';
  message: string;
  details?: Array<[string, string | number]>;
  onConfirm: () => void | Promise<void>;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error';
}
