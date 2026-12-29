import type { AppState, LegacyResidue, SyncConflict, SyncConflictKind, SyncOperation, SyncState, User, WalletSetup } from './types';
import { emptySettings, emptyState, emptyWalletSetup } from './types';
import {
  TOTAL_BALANCE_OVERFLOW_ERROR,
  financialAggregateError,
  walletBalances,
} from './finance';

/**
 * Migrasi data lokal ke schema v2 (dompet per pemilik). Fungsi murni dan idempoten:
 * menjalankannya dua kali pada data yang sama menghasilkan state yang identik.
 *
 * Keputusan yang disengaja:
 * - ID, ownerUid, transaksi, transfer, status hapus, anggaran, dan antrean dipertahankan.
 * - Saldo awal global hanya ditempelkan ke akun bila pemiliknya tunggal dan jelas.
 *   Bila ada beberapa pemilik, saldo disimpan sebagai residue untuk pemulihan manual.
 * - Data yang tidak lolos validasi dilaporkan corrupt; pemanggil wajib mempertahankan
 *   salinan mentah dan tidak menimpanya dengan data kosong.
 */

type Row = Record<string, unknown>;

export interface MigrationOutcome {
  state: AppState;
  changed: boolean;
  corrupt: boolean;
  message?: string;
  legacyAttachedTo?: string;
}

const BUSINESS_KEYS = ['subjects', 'tasks', 'classes', 'categories', 'transactions', 'budgets', 'transfers'] as const;

function isRecord(value: unknown): value is Row {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isMoney(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isSafeInteger(value) && value >= 0;
}

function isNonNegativeInteger(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isSafeInteger(value) && value >= 0;
}

const ISO_TIMESTAMP_PATTERN = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

function isIsoTimestamp(value: unknown): value is string {
  return (
    typeof value === 'string' &&
    ISO_TIMESTAMP_PATTERN.test(value) &&
    Number.isFinite(Date.parse(value))
  );
}

const CONFLICT_KINDS: readonly SyncConflictKind[] = ['edit/edit', 'delete/edit', 'edit/delete'];

function normalizeConflict(
  raw: unknown,
  operation: { operationId: string; entityType: string; entityId: string; operationKind: SyncOperation['operationKind'] },
): SyncConflict | null {
  if (isRecord(raw)) {
    const kind = CONFLICT_KINDS.find((item) => item === raw.kind);
    if (kind) {
      return {
        operationId:
          typeof raw.operationId === 'string' && raw.operationId
            ? raw.operationId
            : operation.operationId,
        entityType:
          typeof raw.entityType === 'string' && raw.entityType
            ? raw.entityType
            : operation.entityType,
        entityId:
          typeof raw.entityId === 'string' && raw.entityId ? raw.entityId : operation.entityId,
        kind,
        local: raw.local ?? null,
        remote: raw.remote ?? null,
        ...(isNonNegativeInteger(raw.remoteVersion) ? { remoteVersion: raw.remoteVersion } : {}),
        ...(isIsoTimestamp(raw.remoteUpdatedAt) ? { remoteUpdatedAt: raw.remoteUpdatedAt } : {}),
      };
    }
  }
  if (operation.operationKind === 'delete') {
    return null;
  }
  return null;
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

function fail(message: string): MigrationOutcome {
  return { state: structuredClone(emptyState), changed: false, corrupt: true, message };
}

function hasRows(state: AppState): boolean {
  return BUSINESS_KEYS.some((key) => state[key].length > 0);
}

function sanitizeWallet(value: unknown): WalletSetup | null {
  if (!isRecord(value)) return null;
  if (!isMoney(value.openingCash) || !isMoney(value.openingCashless)) return null;
  const setup: WalletSetup = { openingCash: value.openingCash, openingCashless: value.openingCashless };
  if (typeof value.startDate === 'string' && value.startDate) setup.startDate = value.startDate;
  if (value.isDemo === true) {
    setup.isDemo = true;
    if (typeof value.demoBatchId === 'string') setup.demoBatchId = value.demoBatchId;
  }
  return setup;
}

function validateRows(state: AppState): string | null {
  for (const key of BUSINESS_KEYS) {
    for (const row of state[key] as unknown as Array<Record<string, unknown>>) {
      if (typeof row.id !== 'string' || !row.id) return `Entri ${key} tanpa id yang sah`;
      if (typeof row.ownerUid !== 'string') return `Entri ${key} tanpa ownerUid`;
    }
  }
  for (const row of state.tasks) if (typeof row.title !== 'string') return 'Entri tugas tanpa judul';
  for (const row of state.categories) if (typeof row.name !== 'string') return 'Entri kategori tanpa nama';
  for (const row of state.subjects) if (typeof row.name !== 'string') return 'Entri pelajaran tanpa nama';
  for (const row of state.transactions) {
    if (!isMoney(row.amountMinor)) return 'Nominal transaksi tidak valid';
    if (!isRecord(row) || (row.type !== 'income' && row.type !== 'expense')) return 'Jenis transaksi tidak valid';
  }
  for (const row of state.transfers) {
    if (!isMoney(row.amountMinor)) return 'Nominal transfer tidak valid';
    if (row.fromWallet === row.toWallet) return 'Transfer dengan dompet asal sama dengan tujuan';
  }
  for (const row of state.budgets) if (!isMoney(row.limitMinor)) return 'Batas anggaran tidak valid';
  return null;
}

function normalizeUser(raw: Row): User | null {
  if (typeof raw.id !== 'string' || !raw.id) return null;
  return {
    id: raw.id,
    ownerUid: typeof raw.ownerUid === 'string' && raw.ownerUid ? raw.ownerUid : raw.id,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : '',
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : '',
    displayName: typeof raw.displayName === 'string' ? raw.displayName : '',
    email: typeof raw.email === 'string' ? raw.email : '',
    studentType: raw.studentType === 'siswa' ? 'siswa' : 'mahasiswa',
    timezone: typeof raw.timezone === 'string' ? raw.timezone : 'Asia/Jakarta',
    currencyCode: 'IDR',
  };
}

function normalizeOperation(raw: Row): SyncOperation | null {
  if (typeof raw.operationId !== 'string' || typeof raw.entityId !== 'string') return null;
  const kinds = ['create', 'update', 'delete'] as const;
  const kind = kinds.find((k) => k === raw.operationKind);
  if (!kind) return null;

  // in_flight tidak pernah bertahan antar load: proses pengiriman lama sudah berakhir.
  const state: SyncState =
    raw.state === 'in_flight'
      ? 'pending'
      : raw.state === 'pending' ||
          raw.state === 'synced' ||
          raw.state === 'failed' ||
          raw.state === 'conflict'
        ? raw.state
        : 'pending';

  const operation: SyncOperation = {
    operationId: raw.operationId,
    ownerUid: typeof raw.ownerUid === 'string' ? raw.ownerUid : '',
    entityType: typeof raw.entityType === 'string' ? raw.entityType : 'unknown',
    entityId: raw.entityId,
    operationKind: kind,
    payload: raw.payload ?? null,
    localSequence: typeof raw.localSequence === 'number' && Number.isFinite(raw.localSequence) ? raw.localSequence : 0,
    state,
    retryCount: typeof raw.retryCount === 'number' && Number.isFinite(raw.retryCount) ? raw.retryCount : 0,
    baseVersion: isNonNegativeInteger(raw.baseVersion) ? raw.baseVersion : 0,
  };
  if (typeof raw.lastError === 'string') operation.lastError = raw.lastError;
  if (typeof raw.deviceId === 'string' && raw.deviceId.trim()) operation.deviceId = raw.deviceId.trim();
  if (isIsoTimestamp(raw.createdAt)) operation.createdAt = raw.createdAt;
  if (isIsoTimestamp(raw.lastAttemptAt)) operation.lastAttemptAt = raw.lastAttemptAt;
  if (isNonNegativeInteger(raw.serverVersion)) operation.serverVersion = raw.serverVersion;
  if (isIsoTimestamp(raw.ackedAt)) operation.ackedAt = raw.ackedAt;

  const conflict = normalizeConflict(raw.conflict, operation);
  if (state === 'conflict') {
    operation.conflict =
      conflict ?? {
        operationId: operation.operationId,
        entityType: operation.entityType,
        entityId: operation.entityId,
        kind: operation.operationKind === 'delete' ? 'delete/edit' : 'edit/edit',
        local: operation.payload,
        remote: null,
      };
  }
  return operation;
}

/** Bagian yang tidak bergantung pada versi; mengembalikan state v2 tanpa mengarang data. */
function baseFrom(raw: Row): AppState {
  const settingsRaw = isRecord(raw.settings) ? raw.settings : {};
  const theme = settingsRaw.themePreference;
  const permission = settingsRaw.notificationPermission;
  return {
    version: 2,
    currentUserId: typeof raw.currentUserId === 'string' ? raw.currentUserId : null,
    users: asArray(raw.users)
      .map((u) => (isRecord(u) ? normalizeUser(u) : null))
      .filter((u): u is User => u !== null),
    subjects: asArray(raw.subjects).filter(isRecord) as unknown as AppState['subjects'],
    tasks: asArray(raw.tasks).filter(isRecord) as unknown as AppState['tasks'],
    classes: asArray(raw.classes).filter(isRecord) as unknown as AppState['classes'],
    categories: asArray(raw.categories).filter(isRecord) as unknown as AppState['categories'],
    transactions: asArray(raw.transactions).filter(isRecord) as unknown as AppState['transactions'],
    budgets: asArray(raw.budgets).filter(isRecord) as unknown as AppState['budgets'],
    transfers: asArray(raw.transfers).filter(isRecord) as unknown as AppState['transfers'],
    walletSetupsByOwner: {},
    syncQueue: asArray(raw.syncQueue)
      .map((op) => (isRecord(op) ? normalizeOperation(op) : null))
      .filter((op): op is SyncOperation => op !== null),
    settings: {
      themePreference: theme === 'light' || theme === 'dark' ? theme : emptySettings.themePreference,
      remindersEnabled: settingsRaw.remindersEnabled === true,
      notificationPermission:
        permission === 'granted' || permission === 'denied' || permission === 'default'
          ? permission
          : emptySettings.notificationPermission,
    },
  };
}

function arrayLengthMismatch(raw: Row, state: AppState): boolean {
  for (const key of BUSINESS_KEYS) {
    const original = raw[key];
    if (original !== undefined && (!Array.isArray(original) || original.length !== state[key].length)) return true;
  }
  if (raw.users !== undefined && (!Array.isArray(raw.users) || raw.users.length !== state.users.length)) return true;
  return false;
}

export function migrateState(input: unknown, opts: { now?: string } = {}): MigrationOutcome {
  if (input === null || input === undefined) return { state: structuredClone(emptyState), changed: false, corrupt: false };
  if (!isRecord(input)) return fail('Data tersimpan bukan objek JSON yang sah');
  if (input.version !== 1 && input.version !== 2) return fail(`Versi data ${String(input.version)} tidak dikenal`);

  const version = input.version;
  const state = baseFrom(input);

  // Baris tanpa ownerUid pada data lama: hanya diisi bila pemiliknya tunggal dan jelas.
  const ownerIds = new Set<string>();
  for (const u of state.users) ownerIds.add(u.id);
  for (const key of BUSINESS_KEYS) for (const row of state[key]) if (row.ownerUid) ownerIds.add(row.ownerUid);
  for (const op of state.syncQueue) if (op.ownerUid) ownerIds.add(op.ownerUid);
  const fallbackOwner = state.users.length === 1 ? state.users[0].id : ownerIds.size === 1 ? [...ownerIds][0] : null;
  if (fallbackOwner) {
    for (const key of BUSINESS_KEYS) {
      for (const row of state[key]) if (!row.ownerUid) row.ownerUid = fallbackOwner;
    }
    for (const op of state.syncQueue) if (!op.ownerUid) op.ownerUid = fallbackOwner;
  }

  if (version === 1) {
    const legacySetup = sanitizeWallet(input.walletSetup);
    // Ambigu bila data dimiliki lebih dari satu uid, walau daftar user hanya satu.
    const walletOwner = ownerIds.size === 1 ? [...ownerIds][0] : null;
    if (legacySetup && (legacySetup.openingCash !== 0 || legacySetup.openingCashless !== 0 || legacySetup.startDate)) {
      if (walletOwner) {
        state.walletSetupsByOwner[walletOwner] = legacySetup;
      } else {
        const residue: LegacyResidue = {
          walletSetup: legacySetup,
          owners: [...ownerIds],
          capturedAt: opts.now ?? new Date().toISOString(),
          note: 'Saldo awal lama tidak dapat dikaitkan ke satu akun tanpa ambigu. Data disimpan untuk pemulihan manual, tidak dipakai menghitung saldo akun mana pun.',
        };
        state.legacy = residue;
      }
    }
  } else {
    const rawSetups = input.walletSetupsByOwner;
    if (rawSetups !== undefined && rawSetups !== null && !isRecord(rawSetups)) return fail('Saldo awal per akun tidak valid');
    const setups = isRecord(rawSetups) ? rawSetups : {};
    for (const [uid, value] of Object.entries(setups)) {
      const setup = sanitizeWallet(value);
      if (!setup) return fail('Saldo awal per akun tidak valid');
      state.walletSetupsByOwner[uid] = setup;
    }
    if (isRecord(input.legacy)) {
      const residueWallet = sanitizeWallet(input.legacy.walletSetup);
      const owners = Array.isArray(input.legacy.owners) ? input.legacy.owners.filter((o): o is string => typeof o === 'string') : [];
      if (residueWallet) {
        state.legacy = {
          walletSetup: residueWallet,
          owners,
          capturedAt: typeof input.legacy.capturedAt === 'string' ? input.legacy.capturedAt : '',
          note: typeof input.legacy.note === 'string' ? input.legacy.note : 'Saldo awal lama menunggu pemulihan manual.',
        };
      }
    }
  }

  // Dompet tanpa nilai tidak perlu disimpan sebagai entri kosong.
  for (const [uid, setup] of Object.entries(state.walletSetupsByOwner)) {
    if (setup.openingCash === 0 && setup.openingCashless === 0 && !setup.startDate && !setup.isDemo) {
      delete state.walletSetupsByOwner[uid];
    }
  }

  const invalid = validateRows(state);
  if (invalid) return fail(invalid);

  // Aggregate overflow guard on load: persisted rows may each be valid yet their
  // totals exceed Number.MAX_SAFE_INTEGER. Refuse to show silently rounded money.
  const owners = new Set<string>();
  for (const owner of Object.keys(state.walletSetupsByOwner)) owners.add(owner);
  for (const key of BUSINESS_KEYS) for (const row of state[key]) if (row.ownerUid) owners.add(row.ownerUid);
  for (const owner of owners) {
    const wallets = walletBalances(state, owner);
    if (!Number.isSafeInteger(wallets.cash) || !Number.isSafeInteger(wallets.cashless)) {
      return fail('Saldo dompet melebihi batas angka yang didukung');
    }
    if (!Number.isSafeInteger(wallets.cash + wallets.cashless)) {
      return fail(TOTAL_BALANCE_OVERFLOW_ERROR);
    }
    const aggregateError = financialAggregateError(state, owner);
    if (aggregateError) return fail(aggregateError);
  }

  if (arrayLengthMismatch(input, state)) return fail('Ada entri data yang tidak dapat dibaca');
  if (hasRows(state) === false && state.syncQueue.length === 0 && state.users.length === 0 && Object.keys(state.walletSetupsByOwner).length === 0 && !state.legacy) {
    return { state, changed: false, corrupt: false };
  }

  return {
    state,
    changed: version === 1 || JSON.stringify(state) !== JSON.stringify(input),
    corrupt: false,
    ...(version === 1 && ownerIds.size === 1 && state.walletSetupsByOwner[[...ownerIds][0]]
      ? { legacyAttachedTo: [...ownerIds][0] }
      : {}),
  };
}

export function walletSetupFor(state: AppState, uid: string | null | undefined): WalletSetup {
  if (!uid) return emptyWalletSetup;
  return state.walletSetupsByOwner[uid] ?? emptyWalletSetup;
}
