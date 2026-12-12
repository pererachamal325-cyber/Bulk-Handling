export type Role = 'admin' | 'user';
export type UserTab = 'stock' | 'inbound' | 'outbound';
export type AdminTab = 'uploads' | 'reports' | 'adminstock' | 'users';
export type TransactionType = 'INBOUND' | 'OUTBOUND';
export type ReportFilter = 'ALL' | 'INBOUND' | 'OUTBOUND';

export interface AdminAccount {
  username: string;
  fullName: string;
  password: string;
}

export interface UserAccount {
  username: string;
  fullName: string;
  password: string;
}

export interface ArrivalItem {
  id: string;
  partNumber: string;
  description: string;
  wdr: string;
  expireDate: string;
  quantity: number;
}

export interface LiveStockItem {
  id: string;
  partNumber: string;
  description: string;
  wdr: string;
  expireDate: string;
  quantity: number;
  location: string;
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
  timestamp: string;
}

export interface AppState {
  adminAccount: AdminAccount | null;
  adminPassword: string;
  users: UserAccount[];
  locations: string[];
  arrivalTransit: ArrivalItem[];
  liveStock: LiveStockItem[];
  transactions: TransactionRecord[];
}

export interface Session {
  role: Role;
  userId: string;
  fullName: string;
}

export interface ConfirmDialogConfig {
  title: string;
  headerVariant?: 'indigo' | 'emerald' | 'amber' | 'rose';
  message: string;
  details?: Array<[string, string | number]>;
  onConfirm: () => void;
}

export interface ToastItem {
  id: string;
  message: string;
  type: 'success' | 'error';
}
