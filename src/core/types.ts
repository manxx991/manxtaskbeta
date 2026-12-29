export type ThemeName = 'light' | 'dark';
export type ThemePreference = ThemeName | 'system';

export type StudentType = 'siswa' | 'mahasiswa';

export type Priority = 'rendah' | 'sedang' | 'tinggi';
export type TaskStatus = 'belum' | 'selesai';

/** Penanda data contoh. Melekat pada setiap entitas seed, bukan hanya catatan transaksi. */
export interface DemoMeta {
  isDemo?: boolean;
  demoBatchId?: string;
}

export interface BaseEntity extends DemoMeta {
  id: string;
  ownerUid: string;
  createdAt: string;
  updatedAt: string;
  deletedAt?: string;
  /** Versi dokumen server terakhir yang diketahui (dipakai deteksi konflik sinkronisasi). */
  version?: number;
}

export interface User extends BaseEntity {
  displayName: string;
  email: string;
  studentType: StudentType;
  timezone: string;
  currencyCode: 'IDR';
}

export interface Subject extends BaseEntity {
  name: string;
  instructorName?: string;
  archivedAt?: string;
}

export interface Task extends BaseEntity {
  subjectId?: string;
  title: string;
  notes?: string;
  dueAt: string;
  priority: Priority;
  status: TaskStatus;
  completedAt?: string;
  reminderLeadMinutes?: number;
}

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface WeeklyClass extends BaseEntity {
  subjectId: string;
  weekday: Weekday;
  startLocalTime: string;
  endLocalTime: string;
  room?: string;
  instructorOverride?: string;
  reminderLeadMinutes?: number;
}

export type TransactionType = 'income' | 'expense';
export type PaymentType = 'cash' | 'cashless';

export interface Category extends BaseEntity {
  name: string;
  transactionType: TransactionType;
  archivedAt?: string;
}

export interface MoneyTransaction extends BaseEntity {
  type: TransactionType;
  amountMinor: number;
  currencyCode: 'IDR';
  occurredAt: string;
  categoryId: string;
  note?: string;
  paymentType: PaymentType;
}

export interface Budget extends BaseEntity {
  periodYearMonth: string;
  limitMinor: number;
  currencyCode: 'IDR';
}

/** Transfer antar-dompet: tidak mengubah saldo total, hanya pindah antar dompet. */
export interface WalletTransfer extends BaseEntity {
  fromWallet: PaymentType;
  toWallet: PaymentType;
  amountMinor: number;
  occurredAt: string;
  note?: string;
}

/** Saldo awal tiap dompet sebelum transaksi pertama dicatat. Disimpan per pemilik. */
export interface WalletSetup extends DemoMeta {
  openingCash: number;
  openingCashless: number;
  startDate?: string;
}

export type SyncState = 'pending' | 'in_flight' | 'synced' | 'failed' | 'conflict';

export type SyncConflictKind = 'edit/edit' | 'delete/edit' | 'edit/delete';

export interface SyncConflict {
  operationId: string;
  entityType: string;
  entityId: string;
  kind: SyncConflictKind;
  local: unknown;
  remote: unknown;
  remoteVersion?: number;
  remoteUpdatedAt?: string;
}

export interface SyncOperation {
  operationId: string;
  ownerUid: string;
  entityType: string;
  entityId: string;
  operationKind: 'create' | 'update' | 'delete';
  payload: unknown;
  localSequence: number;
  state: SyncState;
  retryCount: number;
  lastError?: string;
  baseVersion?: number;
  deviceId?: string;
  createdAt?: string;
  lastAttemptAt?: string;
  serverVersion?: number;
  ackedAt?: string;
  conflict?: SyncConflict;
}

/** Preferensi perangkat, bukan milik akun. */
export interface DeviceSettings {
  themePreference: ThemePreference;
  remindersEnabled: boolean;
  notificationPermission: 'granted' | 'denied' | 'default';
}

/**
 * Data lama yang tidak dapat dikaitkan ke satu pemilik tanpa ambigu. Disimpan utuh
 * sebagai bahan pemulihan, tidak dibagikan ke semua akun dan tidak dipakai menghitung saldo.
 */
export interface LegacyResidue {
  walletSetup?: WalletSetup;
  owners: string[];
  capturedAt: string;
  note: string;
}

export interface AppState {
  version: 2;
  currentUserId: string | null;
  users: User[];
  subjects: Subject[];
  tasks: Task[];
  classes: WeeklyClass[];
  categories: Category[];
  transactions: MoneyTransaction[];
  budgets: Budget[];
  transfers: WalletTransfer[];
  walletSetupsByOwner: Record<string, WalletSetup>;
  syncQueue: SyncOperation[];
  settings: DeviceSettings;
  legacy?: LegacyResidue;
}

export const emptySettings: DeviceSettings = {
  themePreference: 'system',
  remindersEnabled: false,
  notificationPermission: 'default',
};

export const emptyWalletSetup: WalletSetup = { openingCash: 0, openingCashless: 0 };

export const emptyState: AppState = {
  version: 2,
  currentUserId: null,
  users: [],
  subjects: [],
  tasks: [],
  classes: [],
  categories: [],
  transactions: [],
  budgets: [],
  transfers: [],
  walletSetupsByOwner: {},
  syncQueue: [],
  settings: emptySettings,
};

/** Koleksi bisnis yang wajib dibatasi ownerUid. */
export const BUSINESS_COLLECTIONS = [
  ['subjects', 'subject'],
  ['tasks', 'task'],
  ['classes', 'class'],
  ['categories', 'category'],
  ['transactions', 'transaction'],
  ['budgets', 'budget'],
  ['transfers', 'transfer'],
] as const;

export type BusinessCollection = (typeof BUSINESS_COLLECTIONS)[number][0];
