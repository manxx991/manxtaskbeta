import type {
  AppState,
  BusinessCollection,
  LegacyResidue,
  SyncConflict,
  SyncOperation,
  ThemePreference,
  User,
  WalletSetup,
} from '../core/types';
import type {
  NotificationPermissionStatus,
  ReminderNotificationRequest,
} from '../core/reminderPlan';

export type { SyncConflict } from '../core/types';
export type {
  NotificationPermissionStatus,
  ReminderNotificationData,
  ReminderNotificationRequest,
} from '../core/reminderPlan';

/** Hasil pemuatan data lokal. Data rusak tidak pernah ditimpa. */
export interface LoadResult {
  state: AppState;
  source: 'empty' | 'stored' | 'migrated' | 'corrupt';
  corrupt: boolean;
  message?: string;
  raw?: string;
  /** false = data berhasil dibaca tetapi tidak berhasil ditulis ke penyimpanan persisten. */
  persisted: boolean;
  legacyAvailable: boolean;
}

/**
 * Port penyimpanan lokal. Web memakai localStorage dan membungkus operasi
 * sinkron menjadi Promise; native dapat memakai expo-sqlite/AsyncStorage.
 * `save` harus atomik: data bisnis dan antrean pending tersimpan bersama.
 */
export interface StorageRepository {
  load(): Promise<LoadResult>;
  save(state: AppState): Promise<boolean>;
  moveCorruptAside(): Promise<boolean>;
  backupText(current?: AppState): Promise<string | null>;
  corruptRaw(fallback?: string): Promise<string | null>;
}

/** Penyimpanan kunci-nilai asinkron sederhana (mis. AsyncStorage pada React Native). */
export interface KeyValueStore {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface SyncAck {
  operationId: string;
  accepted: boolean;
  error?: string;
  serverVersion?: number;
  ackedAt?: string;
  conflict?: SyncConflict;
}

export interface PullCursor {
  cursor: string | null;
  lastSyncAt?: string;
}

export interface PullResult {
  entities: Partial<Record<BusinessCollection, unknown[]>>;
  users?: User[];
  walletSetupsByOwner?: Record<string, WalletSetup>;
  legacy?: LegacyResidue;
  cursor: string | null;
  hasMore: boolean;
  conflicts: SyncConflict[];
  serverTime: string;
}

/** Transport sinkronisasi Firestore. Implementasi murni dapat diuji dengan fake transport. */
export interface SyncTransport {
  push(ownerUid: string, operations: SyncOperation[], deviceId?: string): Promise<SyncAck[]>;
  pull(ownerUid: string, cursor: PullCursor | null): Promise<PullResult>;
  ack?(ownerUid: string, operationIds: string[]): Promise<SyncAck[]>;
}

/** Sumber waktu untuk pengujian deterministik. */
export interface Clock {
  now(): Date;
  nowIso(): string;
}

/** Sumber ID untuk pengujian deterministik. */
export interface IdGenerator {
  next(): string;
}

/** Preferensi tingkat perangkat (bukan milik akun), berlaku lintas login/logout/ganti akun. */
export interface DevicePreferences {
  themePreference: ThemePreference;
}

/**
 * Port penyimpanan preferensi perangkat. Phase 6B M2 memakai adapter memory (bertahan selama
 * proses hidup); Phase 7A menggantinya dengan penyimpanan persisten.
 */
export interface DevicePreferencesRepository {
  load(): Promise<DevicePreferences>;
  save(preferences: DevicePreferences): Promise<boolean>;
}

/**
 * Port penjadwal notifikasi lokal (Phase 7C).
 * Implementasi native memakai expo-notifications; tidak ada push server/FCM.
 */
export interface NotificationScheduler {
  getPermission(): Promise<NotificationPermissionStatus>;
  requestPermission(): Promise<NotificationPermissionStatus>;
  schedule(request: ReminderNotificationRequest): Promise<string | null>;
  cancelAll(): Promise<void>;
}
