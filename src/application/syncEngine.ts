import {
  BUSINESS_COLLECTIONS,
  type AppState,
  type BusinessCollection,
  type SyncConflict,
  type SyncConflictKind,
  type SyncOperation,
  type WalletSetup,
} from '../core/types';
import type { PullCursor, PullResult, SyncAck, SyncTransport } from './ports';
import {
  classifySyncError,
  friendlySyncMessage,
  syncMessageForCode,
} from './syncErrors';

export const PUSH_BATCH_SIZE = 100;
export const MAX_SYNC_ATTEMPTS = 5;
export const SYNC_BACKOFF_MS = [2000, 4000, 8000, 16000, 32000] as const;
export const MAX_SYNC_BACKOFF_MS = 5 * 60 * 1000;
export const SYNC_RETENTION_DAYS = 7;
export const SYNC_MAX_OPERATIONS = 500;
export const MAX_PULL_PAGES = 1000;
export const CONFLICT_MESSAGE = 'Konflik sinkronisasi. Pilih versi lokal atau server.';

export type InitialDownloadState = 'not_started' | 'in_progress' | 'complete' | 'failed';
export const INITIAL_DOWNLOAD_STATES: readonly InitialDownloadState[] = [
  'not_started',
  'in_progress',
  'complete',
  'failed',
];

const COLLECTION_BY_ENTITY_TYPE: Record<string, BusinessCollection> = Object.fromEntries(
  BUSINESS_COLLECTIONS.map(([collection, entityType]) => [entityType, collection]),
) as Record<string, BusinessCollection>;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

export function collectionForEntityType(entityType: string): BusinessCollection | null {
  return COLLECTION_BY_ENTITY_TYPE[entityType] ?? null;
}

export function snapshotEntity(state: AppState, entityType: string, entityId: string): unknown {
  if (entityType === 'walletSetup') return state.walletSetupsByOwner[entityId] ?? null;
  const collection = collectionForEntityType(entityType);
  if (!collection) return null;
  const rows = state[collection] as unknown[];
  return rows.find((row) => isRecord(row) && row.id === entityId) ?? null;
}

export function nextBackoffMs(retryCount: number): number {
  const index = Math.min(
    SYNC_BACKOFF_MS.length - 1,
    Math.max(0, Math.max(1, retryCount) - 1),
  );
  return Math.min(MAX_SYNC_BACKOFF_MS, SYNC_BACKOFF_MS[index]);
}

export interface SyncStateAccess {
  getState(): AppState;
  applyState(
    mutate: (state: AppState) => AppState,
  ): Promise<{ ok: boolean; state: AppState; error?: string }>;
}

export interface SyncSession {
  uid: string | null;
  generation: number;
}

export interface SyncCursorStore {
  read(ownerUid: string): Promise<PullCursor | null>;
  write(ownerUid: string, cursor: PullCursor, serverTime: string): Promise<void>;
  getInitialDownloadState(ownerUid: string): Promise<InitialDownloadState>;
  setInitialDownloadState(ownerUid: string, state: InitialDownloadState): Promise<void>;
}

export interface SyncEngineOptions {
  transport: SyncTransport;
  state: SyncStateAccess;
  getSession: () => SyncSession;
  cursorStore?: SyncCursorStore;
  deviceId?: () => string | undefined;
  now?: () => string;
  wait?: (ms: number) => Promise<void>;
  pushBatchSize?: number;
  maxAttempts?: number;
  retentionDays?: number;
  maxOperations?: number;
  onProgress?: (event: string) => void;
}

export interface SyncRunResult {
  ok: boolean;
  ownerUid: string | null;
  sessionChanged: boolean;
  pushedBatches: number;
  pushedOperations: number;
  ackedOperations: number;
  failedOperations: number;
  conflicts: number;
  pulledPages: number;
  pulledEntities: number;
  pruned: number;
  initialDownloadComplete: boolean;
  errors: string[];
  cursor: PullCursor | null;
  serverTime: string | null;
}

function createEmptyResult(ownerUid: string | null): SyncRunResult {
  return {
    ok: true,
    ownerUid,
    sessionChanged: false,
    pushedBatches: 0,
    pushedOperations: 0,
    ackedOperations: 0,
    failedOperations: 0,
    conflicts: 0,
    pulledPages: 0,
    pulledEntities: 0,
    pruned: 0,
    initialDownloadComplete: false,
    errors: [],
    cursor: null,
    serverTime: null,
  };
}

function countPullEntities(pull: PullResult): number {
  let count = 0;
  for (const rows of Object.values(pull.entities ?? {})) {
    if (Array.isArray(rows)) count += rows.length;
  }
  if (pull.users) count += pull.users.length;
  if (pull.walletSetupsByOwner) count += Object.keys(pull.walletSetupsByOwner).length;
  return count;
}

function markConflict(
  op: SyncOperation,
  remoteRow: Record<string, unknown>,
  localOverride?: unknown,
): SyncOperation {
  const kind: SyncConflictKind =
    op.operationKind === 'delete'
      ? 'delete/edit'
      : remoteRow.deletedAt
        ? 'edit/delete'
        : 'edit/edit';
  const local = localOverride !== undefined ? localOverride : op.payload;
  const remoteVersion =
    typeof remoteRow.version === 'number' &&
    Number.isInteger(remoteRow.version) &&
    remoteRow.version >= 0
      ? remoteRow.version
      : undefined;
  const remoteUpdatedAt =
    typeof remoteRow.serverUpdatedAt === 'string'
      ? remoteRow.serverUpdatedAt
      : typeof remoteRow.updatedAt === 'string'
        ? remoteRow.updatedAt
        : undefined;
  const conflict: SyncConflict = {
    operationId: op.operationId,
    entityType: op.entityType,
    entityId: op.entityId,
    kind,
    local,
    remote: remoteRow,
    ...(remoteVersion !== undefined ? { remoteVersion } : {}),
    ...(remoteUpdatedAt !== undefined ? { remoteUpdatedAt } : {}),
  };
  return { ...op, state: 'conflict', lastError: CONFLICT_MESSAGE, conflict };
}

export interface MergePullResult {
  state: AppState;
  conflicts: SyncConflict[];
}

/**
 * Menggabungkan satu halaman pull tanpa menimpa entitas yang memiliki operasi lokal
 * non-synced (SYNC-08). Bila remote dan lokal berselisih, kedua versi disimpan sebagai konflik.
 */
export function mergePullPage(
  state: AppState,
  ownerUid: string,
  pull: PullResult,
  _nowIso: string,
): MergePullResult {
  const next: AppState = structuredClone(state);
  const conflicts: SyncConflict[] = [];

  for (const [collection, rows] of Object.entries(pull.entities ?? {})) {
    if (!Array.isArray(rows)) continue;
    const entityType = BUSINESS_COLLECTIONS.find(([key]) => key === collection)?.[1];
    if (!entityType) continue;
    const list = next[collection as BusinessCollection] as unknown as Array<
      Record<string, unknown>
    >;
    for (const candidate of rows) {
      if (!isRecord(candidate) || typeof candidate.id !== 'string') continue;
      if (candidate.ownerUid !== ownerUid) continue;
      const localOps = next.syncQueue.filter(
        (op) =>
          op.ownerUid === ownerUid &&
          op.entityType === entityType &&
          op.entityId === candidate.id &&
          op.state !== 'synced',
      );
      if (localOps.length > 0) {
        const maxBaseVersion = Math.max(
          ...localOps.map((op) => (typeof op.baseVersion === 'number' ? op.baseVersion : 0)),
        );
        const remoteVersion =
          typeof candidate.version === 'number' &&
          Number.isInteger(candidate.version) &&
          candidate.version >= 0
            ? candidate.version
            : 0;
        const diverged = remoteVersion > maxBaseVersion;
        if (diverged) {
          const localSnapshot = snapshotEntity(next, entityType, candidate.id);
          for (const op of localOps) {
            const index = next.syncQueue.findIndex((item) => item.operationId === op.operationId);
            const marked = markConflict(op, candidate, localSnapshot ?? undefined);
            if (index >= 0) next.syncQueue[index] = marked;
            if (marked.conflict) conflicts.push(marked.conflict);
          }
        }
        continue;
      }
      const remoteRow = { ...candidate, ownerUid };
      const index = list.findIndex((item) => item.id === candidate.id);
      if (index >= 0) list[index] = remoteRow;
      else list.push(remoteRow);
    }
  }

  if (pull.walletSetupsByOwner) {
    for (const [owner, setup] of Object.entries(pull.walletSetupsByOwner)) {
      if (owner !== ownerUid) continue;
      const localOps = next.syncQueue.filter(
        (op) =>
          op.ownerUid === ownerUid &&
          op.entityType === 'walletSetup' &&
          op.entityId === ownerUid &&
          op.state !== 'synced',
      );
      if (localOps.length > 0) {
        for (const op of localOps) {
          const index = next.syncQueue.findIndex((item) => item.operationId === op.operationId);
          const marked = markConflict(op, setup as unknown as Record<string, unknown>);
          if (index >= 0) next.syncQueue[index] = marked;
          if (marked.conflict) conflicts.push(marked.conflict);
        }
        continue;
      }
      next.walletSetupsByOwner[ownerUid] = setup;
    }
  }

  if (pull.users) {
    for (const user of pull.users) {
      if (!user || user.id !== ownerUid) continue;
      const index = next.users.findIndex((item) => item.id === ownerUid);
      const remoteUser = { ...user, ownerUid };
      if (index >= 0) next.users[index] = remoteUser;
      else next.users.push(remoteUser);
    }
  }
  if (pull.legacy) next.legacy = pull.legacy;

  for (const incoming of pull.conflicts ?? []) {
    if (!isRecord(incoming)) continue;
    const incomingType = typeof incoming.entityType === 'string' ? incoming.entityType : '';
    const incomingId = typeof incoming.entityId === 'string' ? incoming.entityId : '';
    const op =
      next.syncQueue.find(
        (item) => item.ownerUid === ownerUid && item.operationId === incoming.operationId,
      ) ??
      next.syncQueue.find(
        (item) =>
          item.ownerUid === ownerUid &&
          item.state !== 'synced' &&
          item.entityType === incomingType &&
          item.entityId === incomingId,
      );
    if (!op) continue;
    const kind: SyncConflictKind =
      incoming.kind === 'edit/edit' ||
      incoming.kind === 'delete/edit' ||
      incoming.kind === 'edit/delete'
        ? incoming.kind
        : op.operationKind === 'delete'
          ? 'delete/edit'
          : 'edit/edit';
    const conflict: SyncConflict = {
      operationId: op.operationId,
      entityType: op.entityType,
      entityId: op.entityId,
      kind,
      local: isRecord(incoming) && incoming.local !== undefined ? incoming.local : op.payload,
      remote: isRecord(incoming) && incoming.remote !== undefined ? incoming.remote : null,
      ...(typeof incoming.remoteVersion === 'number'
        ? { remoteVersion: incoming.remoteVersion }
        : {}),
      ...(typeof incoming.remoteUpdatedAt === 'string'
        ? { remoteUpdatedAt: incoming.remoteUpdatedAt }
        : {}),
    };
    const index = next.syncQueue.findIndex((item) => item.operationId === op.operationId);
    next.syncQueue[index] = {
      ...op,
      state: 'conflict',
      lastError: CONFLICT_MESSAGE,
      conflict,
    };
    conflicts.push(conflict);
  }

  const unique = new Map<string, SyncConflict>();
  for (const conflict of conflicts) unique.set(conflict.operationId, conflict);
  return { state: next, conflicts: [...unique.values()] };
}

export interface PruneOptions {
  now: string;
  pullSucceeded: boolean;
  retentionDays?: number;
  maxOperations?: number;
}

/**
 * Memangkas hanya operasi berstatus synced. Operasi pending/in_flight/failed/conflict
 * tidak pernah dipangkas. Setelah pull sukses, operasi synced dari run sebelumnya aman dipangkas
 * karena cursor server sudah melewati ack tersebut; tanpa pull sukses dipakai retensi umur/jumlah.
 */
export function pruneSyncedOperations(
  state: AppState,
  ownerUid: string,
  options: PruneOptions,
): { state: AppState; pruned: number } {
  const retentionDays = options.retentionDays ?? SYNC_RETENTION_DAYS;
  const maxOperations = options.maxOperations ?? SYNC_MAX_OPERATIONS;
  const ownerOps = state.syncQueue.filter((op) => op.ownerUid === ownerUid);
  const synced = ownerOps
    .filter((op) => op.state === 'synced')
    .sort((a, b) => a.localSequence - b.localSequence);
  if (synced.length === 0) return { state, pruned: 0 };

  const pruneIds = new Set<string>();
  if (options.pullSucceeded) {
    for (const op of synced) pruneIds.add(op.operationId);
  } else {
    const nowMs = Date.parse(options.now);
    const cutoff = nowMs - retentionDays * 86400000;
    for (const op of synced) {
      const ackedMs = op.ackedAt ? Date.parse(op.ackedAt) : NaN;
      if (Number.isFinite(ackedMs) && Number.isFinite(cutoff) && ackedMs <= cutoff) {
        pruneIds.add(op.operationId);
      }
    }
    let remaining = ownerOps.filter((op) => !pruneIds.has(op.operationId)).length;
    if (remaining > maxOperations) {
      let need = remaining - maxOperations;
      for (const op of synced) {
        if (need <= 0) break;
        if (!pruneIds.has(op.operationId)) {
          pruneIds.add(op.operationId);
          need -= 1;
        }
      }
    }
  }

  if (pruneIds.size === 0) return { state, pruned: 0 };
  return {
    state: {
      ...state,
      syncQueue: state.syncQueue.filter((op) => !pruneIds.has(op.operationId)),
    },
    pruned: pruneIds.size,
  };
}

export function retryFailedOperations(
  state: AppState,
  ownerUid: string,
): { state: AppState; count: number } {
  let count = 0;
  const syncQueue = state.syncQueue.map((op) => {
    if (op.ownerUid !== ownerUid || op.state !== 'failed') return op;
    count += 1;
    const next: SyncOperation = { ...op, state: 'pending', retryCount: 0 };
    delete next.lastError;
    delete next.lastAttemptAt;
    return next;
  });
  if (count === 0) return { state, count: 0 };
  return { state: { ...state, syncQueue }, count };
}

export function recoverInFlightOperations(state: AppState, ownerUid: string): AppState {
  let changed = false;
  const syncQueue = state.syncQueue.map((op) => {
    if (op.ownerUid !== ownerUid || op.state !== 'in_flight') return op;
    changed = true;
    return { ...op, state: 'pending' as const };
  });
  return changed ? { ...state, syncQueue } : state;
}

export function resolveSyncConflict(
  state: AppState,
  ownerUid: string,
  operationId: string,
  choice: 'local' | 'server',
  nowIso: string,
): { state: AppState; ok: boolean; error?: string } {
  const opIndex = state.syncQueue.findIndex(
    (op) => op.ownerUid === ownerUid && op.operationId === operationId && op.state === 'conflict',
  );
  if (opIndex < 0) return { state, ok: false, error: 'Konflik tidak ditemukan.' };
  const op = state.syncQueue[opIndex];
  const conflict = op.conflict;
  if (!conflict) return { state, ok: false, error: 'Detail konflik tidak tersedia.' };

  let next = state;
  let updatedOp: SyncOperation;

  if (choice === 'local') {
    const baseVersion =
      typeof conflict.remoteVersion === 'number' && conflict.remoteVersion >= 0
        ? conflict.remoteVersion
        : (op.baseVersion ?? 0);
    updatedOp = { ...op, state: 'pending', baseVersion };
    delete updatedOp.conflict;
    delete updatedOp.lastError;
    delete updatedOp.lastAttemptAt;
  } else {
    if (!isRecord(conflict.remote)) {
      return { state, ok: false, error: 'Versi server tidak tersedia.' };
    }
    const remote = conflict.remote;
    if (op.entityType === 'walletSetup') {
      next = {
        ...next,
        walletSetupsByOwner: {
          ...next.walletSetupsByOwner,
          [ownerUid]: remote as unknown as WalletSetup,
        },
      };
    } else {
      const collection = collectionForEntityType(op.entityType);
      if (!collection) return { state, ok: false, error: 'Jenis data konflik tidak dikenal.' };
      const rows = [...(next[collection] as unknown[])] as Array<Record<string, unknown>>;
      const remoteRow: Record<string, unknown> = { ...remote, ownerUid };
      if (typeof conflict.remoteVersion === 'number') {
        remoteRow.version = conflict.remoteVersion;
      }
      const index = rows.findIndex((row) => row.id === op.entityId);
      if (index >= 0) rows[index] = remoteRow;
      else rows.push(remoteRow);
      next = { ...next, [collection]: rows } as AppState;
    }
    updatedOp = { ...op, state: 'synced', ackedAt: nowIso };
    if (typeof conflict.remoteVersion === 'number') {
      updatedOp.serverVersion = conflict.remoteVersion;
    }
    delete updatedOp.conflict;
    delete updatedOp.lastError;
    delete updatedOp.lastAttemptAt;
  }

  const syncQueue = [...next.syncQueue];
  syncQueue[opIndex] = updatedOp;
  return { state: { ...next, syncQueue }, ok: true };
}

function withEntityVersion(state: AppState, op: SyncOperation, serverVersion: number): AppState {
  const collection = collectionForEntityType(op.entityType);
  if (!collection) return state;
  const rows = state[collection] as unknown as Array<Record<string, unknown>>;
  const index = rows.findIndex((row) => row.id === op.entityId);
  if (index < 0) return state;
  const nextRows = rows.slice();
  nextRows[index] = { ...rows[index], version: serverVersion };
  return { ...state, [collection]: nextRows } as AppState;
}

interface AckBatchOutcome {
  state: AppState;
  acked: number;
  failed: number;
  conflicts: number;
  errors: string[];
  retryDelayMs: number | null;
}

function conflictFromAck(
  op: SyncOperation,
  ack: SyncAck,
  state: AppState,
): SyncConflict {
  const local = snapshotEntity(state, op.entityType, op.entityId) ?? op.payload;
  const incoming = ack.conflict;
  if (incoming && isRecord(incoming)) {
    return {
      operationId: op.operationId,
      entityType: op.entityType,
      entityId: op.entityId,
      kind: incoming.kind,
      local: incoming.local ?? local,
      remote: incoming.remote ?? null,
      ...(typeof incoming.remoteVersion === 'number'
        ? { remoteVersion: incoming.remoteVersion }
        : {}),
      ...(typeof incoming.remoteUpdatedAt === 'string'
        ? { remoteUpdatedAt: incoming.remoteUpdatedAt }
        : {}),
    };
  }
  return {
    operationId: op.operationId,
    entityType: op.entityType,
    entityId: op.entityId,
    kind: op.operationKind === 'delete' ? 'delete/edit' : 'edit/edit',
    local,
    remote: null,
  };
}

function applyAckBatch(
  state: AppState,
  batch: SyncOperation[],
  acks: Map<string, SyncAck>,
  nowIso: string,
  maxAttempts: number,
): AckBatchOutcome {
  const updates = new Map<string, SyncOperation>();
  const errors: string[] = [];
  let acked = 0;
  let failed = 0;
  let conflicts = 0;
  let retryDelayMs: number | null = null;
  let next = state;

  for (const op of batch) {
    const ack = acks.get(op.operationId);
    if (!ack) {
      const retryCount = op.retryCount + 1;
      const message = syncMessageForCode('unavailable');
      errors.push(message);
      if (retryCount >= maxAttempts) {
        updates.set(op.operationId, {
          ...op,
          state: 'failed',
          retryCount,
          lastAttemptAt: nowIso,
          lastError: message,
        });
        failed += 1;
      } else {
        updates.set(op.operationId, {
          ...op,
          state: 'pending',
          retryCount,
          lastAttemptAt: nowIso,
          lastError: message,
        });
        retryDelayMs = Math.max(retryDelayMs ?? 0, nextBackoffMs(retryCount));
      }
      continue;
    }

    if (ack.accepted) {
      const updated: SyncOperation = {
        ...op,
        state: 'synced',
        lastAttemptAt: nowIso,
        ackedAt: typeof ack.ackedAt === 'string' && ack.ackedAt ? ack.ackedAt : nowIso,
      };
      if (typeof ack.serverVersion === 'number' && Number.isInteger(ack.serverVersion) && ack.serverVersion >= 0) {
        updated.serverVersion = ack.serverVersion;
      }
      delete updated.lastError;
      delete updated.conflict;
      updates.set(op.operationId, updated);
      acked += 1;
      if (typeof updated.serverVersion === 'number') {
        next = withEntityVersion(next, op, updated.serverVersion);
      }
      continue;
    }

    if (ack.conflict || ack.error === 'conflict') {
      const conflict = conflictFromAck(op, ack, state);
      updates.set(op.operationId, {
        ...op,
        state: 'conflict',
        lastAttemptAt: nowIso,
        lastError: CONFLICT_MESSAGE,
        conflict,
      });
      conflicts += 1;
      continue;
    }

    const error = new Error(ack.error || 'unknown');
    (error as Error & { code?: string }).code = ack.error || 'unknown';
    const kind = classifySyncError(error);
    const message = friendlySyncMessage(error);
    const retryCount = op.retryCount + 1;
    errors.push(message);
    if (kind === 'transient' && retryCount < maxAttempts) {
      updates.set(op.operationId, {
        ...op,
        state: 'pending',
        retryCount,
        lastAttemptAt: nowIso,
        lastError: message,
      });
      retryDelayMs = Math.max(retryDelayMs ?? 0, nextBackoffMs(retryCount));
    } else {
      updates.set(op.operationId, {
        ...op,
        state: 'failed',
        retryCount,
        lastAttemptAt: nowIso,
        lastError: message,
      });
      failed += 1;
    }
  }

  next = {
    ...next,
    syncQueue: next.syncQueue.map((op) => updates.get(op.operationId) ?? op),
  };
  return { state: next, acked, failed, conflicts, errors, retryDelayMs };
}

function applyPushFailure(
  state: AppState,
  batch: SyncOperation[],
  kind: 'transient' | 'permanent',
  message: string,
  nowIso: string,
  maxAttempts: number,
): AckBatchOutcome {
  const updates = new Map<string, SyncOperation>();
  let failed = 0;
  let retryDelayMs: number | null = null;
  for (const op of batch) {
    const retryCount = op.retryCount + 1;
    if (kind === 'transient' && retryCount < maxAttempts) {
      updates.set(op.operationId, {
        ...op,
        state: 'pending',
        retryCount,
        lastAttemptAt: nowIso,
        lastError: message,
      });
      retryDelayMs = Math.max(retryDelayMs ?? 0, nextBackoffMs(retryCount));
    } else {
      updates.set(op.operationId, {
        ...op,
        state: 'failed',
        retryCount,
        lastAttemptAt: nowIso,
        lastError: message,
      });
      failed += 1;
    }
  }
  return {
    state: {
      ...state,
      syncQueue: state.syncQueue.map((op) => updates.get(op.operationId) ?? op),
    },
    acked: 0,
    failed,
    conflicts: 0,
    errors: [message],
    retryDelayMs,
  };
}

const activeWorkers = new Map<string, Promise<SyncRunResult>>();

export function createSyncEngine(options: SyncEngineOptions) {
  const wait =
    options.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));
  const now = options.now ?? (() => new Date().toISOString());
  const batchSize = Math.max(1, options.pushBatchSize ?? PUSH_BATCH_SIZE);
  const maxAttempts = Math.max(1, options.maxAttempts ?? MAX_SYNC_ATTEMPTS);
  const retentionDays = options.retentionDays ?? SYNC_RETENTION_DAYS;
  const maxOperations = options.maxOperations ?? SYNC_MAX_OPERATIONS;

  const sessionIsCurrent = (ownerUid: string, generation: number): boolean => {
    const session = options.getSession();
    return session.uid === ownerUid && session.generation === generation;
  };

  const execute = async (ownerUid: string, generation: number): Promise<SyncRunResult> => {
    const result = createEmptyResult(ownerUid);
    options.onProgress?.('start');

    // Pulihkan sisa in_flight milik akun ini sebelum memulai run baru.
    const recovered = await options.state.applyState((state) =>
      recoverInFlightOperations(state, ownerUid),
    );
    if (!recovered.ok) {
      if (!sessionIsCurrent(ownerUid, generation)) {
        result.sessionChanged = true;
        result.ok = false;
        return result;
      }
      result.errors.push(recovered.error ?? 'Gagal memulihkan antrean sinkronisasi.');
      result.ok = false;
      return result;
    }

    // Pull halaman demi halaman sampai hasMore false.
    let cursor: PullCursor | null = null;
    let pullSucceeded = false;
    if (options.cursorStore) {
      cursor = await options.cursorStore.read(ownerUid);
    }
    if (!sessionIsCurrent(ownerUid, generation)) {
      result.sessionChanged = true;
      result.ok = false;
      return result;
    }
    let hasMore = true;
    let pages = 0;
    let previousDownloadState: InitialDownloadState = 'not_started';
    if (options.cursorStore) {
      previousDownloadState = await options.cursorStore.getInitialDownloadState(ownerUid);
      if (previousDownloadState !== 'complete') {
        await options.cursorStore.setInitialDownloadState(ownerUid, 'in_progress');
      }
    }
    try {
      while (hasMore) {
        pages += 1;
        if (pages > MAX_PULL_PAGES) {
          throw Object.assign(new Error('Terlalu banyak halaman pull'), {
            code: 'failed-precondition',
          });
        }
        if (!sessionIsCurrent(ownerUid, generation)) {
          result.sessionChanged = true;
          result.ok = false;
          return result;
        }
        const page = await options.transport.pull(ownerUid, cursor);
        if (!sessionIsCurrent(ownerUid, generation)) {
          result.sessionChanged = true;
          result.ok = false;
          return result;
        }
        let pageConflicts = 0;
        const applied = await options.state.applyState((current) => {
          const merged = mergePullPage(current, ownerUid, page, now());
          pageConflicts = merged.conflicts.length;
          return merged.state;
        });
        if (!applied.ok) {
          throw Object.assign(new Error(applied.error ?? 'Gagal menggabungkan data server'), {
            code: 'internal',
          });
        }
        result.pulledPages += 1;
        result.pulledEntities += countPullEntities(page);
        result.conflicts += pageConflicts;
        cursor = { cursor: page.cursor, lastSyncAt: page.serverTime };
        result.cursor = cursor;
        result.serverTime = page.serverTime;
        if (options.cursorStore) {
          await options.cursorStore.write(ownerUid, cursor, page.serverTime);
        }
        if (!sessionIsCurrent(ownerUid, generation)) {
          result.sessionChanged = true;
          result.ok = false;
          return result;
        }
        if (!page.hasMore) {
          hasMore = false;
          pullSucceeded = true;
          result.initialDownloadComplete = true;
          if (options.cursorStore) {
            await options.cursorStore.setInitialDownloadState(ownerUid, 'complete');
          }
        }
      }
    } catch (error) {
      const message = friendlySyncMessage(error);
      result.errors.push(message);
      if (options.cursorStore) {
        await options.cursorStore.setInitialDownloadState(ownerUid, 'failed');
      }
    }

    // Pruning operasi synced dari run sebelumnya (sebelum push run ini).
    if (sessionIsCurrent(ownerUid, generation)) {
      const pruneAt = now();
      await options.state.applyState((current) => {
        const outcome = pruneSyncedOperations(current, ownerUid, {
          now: pruneAt,
          pullSucceeded,
          retentionDays,
          maxOperations,
        });
        result.pruned += outcome.pruned;
        return outcome.state;
      });
    }

    // Push batch berurutan berdasarkan localSequence.
    while (true) {
      if (!sessionIsCurrent(ownerUid, generation)) {
        result.sessionChanged = true;
        result.ok = false;
        return result;
      }
      const current = options.state.getState();
      const batch = current.syncQueue
        .filter((op) => op.ownerUid === ownerUid && op.state === 'pending')
        .sort((a, b) => a.localSequence - b.localSequence)
        .slice(0, batchSize);
      if (batch.length === 0) break;

      const batchIds = new Set(batch.map((op) => op.operationId));
      const attemptAt = now();
      const marked = await options.state.applyState((state) => ({
        ...state,
        syncQueue: state.syncQueue.map((op) =>
          batchIds.has(op.operationId) && op.ownerUid === ownerUid
            ? { ...op, state: 'in_flight' as const, lastAttemptAt: attemptAt }
            : op,
        ),
      }));
      if (!marked.ok) {
        if (!sessionIsCurrent(ownerUid, generation)) {
          result.sessionChanged = true;
          result.ok = false;
          return result;
        }
        result.errors.push(marked.error ?? 'Gagal menandai operasi sedang dikirim.');
        break;
      }
      if (!sessionIsCurrent(ownerUid, generation)) {
        result.sessionChanged = true;
        result.ok = false;
        return result;
      }

      let acks: SyncAck[] | null = null;
      let pushError: unknown = null;
      try {
        acks = await options.transport.push(ownerUid, batch, options.deviceId?.());
      } catch (error) {
        pushError = error;
      }
      if (!sessionIsCurrent(ownerUid, generation)) {
        // Buang ack/pull; operasi dibiarkan in_flight dan dipulihkan ke pending pada run berikutnya.
        result.sessionChanged = true;
        result.ok = false;
        return result;
      }

      if (pushError) {
        const kind = classifySyncError(pushError);
        const message = friendlySyncMessage(pushError);
        const failureAt = now();
        const outcomeBox: AckBatchOutcome[] = [];
        const applied = await options.state.applyState((state) => {
          const outcome = applyPushFailure(state, batch, kind, message, failureAt, maxAttempts);
          outcomeBox.push(outcome);
          return outcome.state;
        });
        result.errors.push(message);
        const failureOutcome = outcomeBox[0];
        if (applied.ok && failureOutcome) {
          result.failedOperations += failureOutcome.failed;
        }
        if (failureOutcome && failureOutcome.retryDelayMs !== null) {
          await wait(failureOutcome.retryDelayMs);
          if (!sessionIsCurrent(ownerUid, generation)) {
            result.sessionChanged = true;
            result.ok = false;
            return result;
          }
          continue;
        }
        break;
      }

      const ackMap = new Map<string, SyncAck>();
      for (const ack of acks ?? []) {
        if (ack && typeof ack.operationId === 'string') ackMap.set(ack.operationId, ack);
      }
      const ackAt = now();
      const outcomeBox: AckBatchOutcome[] = [];
      const applied = await options.state.applyState((state) => {
        const outcome = applyAckBatch(state, batch, ackMap, ackAt, maxAttempts);
        outcomeBox.push(outcome);
        return outcome.state;
      });
      if (!applied.ok) {
        if (!sessionIsCurrent(ownerUid, generation)) {
          result.sessionChanged = true;
          result.ok = false;
          return result;
        }
        result.errors.push(applied.error ?? 'Gagal menyimpan hasil sinkronisasi.');
        break;
      }
      result.pushedBatches += 1;
      result.pushedOperations += batch.length;
      const ackOutcome = outcomeBox[0];
      if (ackOutcome) {
        result.ackedOperations += ackOutcome.acked;
        result.failedOperations += ackOutcome.failed;
        result.conflicts += ackOutcome.conflicts;
        result.errors.push(...ackOutcome.errors);
        if (ackOutcome.retryDelayMs !== null) {
          await wait(ackOutcome.retryDelayMs);
          if (!sessionIsCurrent(ownerUid, generation)) {
            result.sessionChanged = true;
            result.ok = false;
            return result;
          }
        }
      }
    }

    result.ok = result.errors.length === 0 && !result.sessionChanged;
    options.onProgress?.('complete');
    return result;
  };

  return {
    isRunning(ownerUid?: string | null): boolean {
      if (ownerUid) return activeWorkers.has(ownerUid);
      return activeWorkers.size > 0;
    },
    run(): Promise<SyncRunResult> {
      const session = options.getSession();
      const ownerUid = session.uid;
      if (!ownerUid) return Promise.resolve(createEmptyResult(null));
      const existing = activeWorkers.get(ownerUid);
      if (existing) return existing;
      const promise = execute(ownerUid, session.generation).finally(() => {
        if (activeWorkers.get(ownerUid) === promise) activeWorkers.delete(ownerUid);
      });
      activeWorkers.set(ownerUid, promise);
      return promise;
    },
  };
}

export type SyncEngine = ReturnType<typeof createSyncEngine>;
