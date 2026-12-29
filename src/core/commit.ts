import { BUSINESS_COLLECTIONS, type AppState, type BaseEntity, type SyncOperation } from './types';
import { nowIso, uid as newId } from './id';
import { DomainRuleError } from './errors';

/**
 * Commit lokal tunggal: hitung candidate dari state committed, validasi kepemilikan,
 * rekam operasi pending, lalu tulis. State committed hanya berubah bila penulisan
 * persisten berhasil.
 */

export type Mutate = (state: AppState) => AppState;

export interface PlanDeps {
  uid: string;
  now?: () => string;
  nextId?: () => string;
  /** ID perangkat untuk audit operasi; tidak wajib dan tidak pernah dibaca dari platform. */
  deviceId?: string;
}

export interface CommitDeps extends PlanDeps {
  save: (state: AppState) => boolean;
}

export interface CommitResult {
  ok: boolean;
  /** State committed setelah operasi; sama dengan base bila gagal. */
  state: AppState;
  error?: string;
  appended: number;
  /** Candidate tervalidasi yang gagal ditulis; dipakai tombol coba lagi. */
  candidate?: AppState;
}

/** Hasil perencanaan commit murni: belum ada penulisan ke penyimpanan. */
export type CommitPlan = CommitResult;

export const STORAGE_ERROR = 'Belum tersimpan: penyimpanan perangkat gagal. Data lama dan isian formulir tidak diubah.';
export const NO_ACCOUNT_ERROR = 'Tidak ada akun aktif. Masuk dulu sebelum menyimpan.';

function failure(base: AppState, error: string, candidate?: AppState): CommitResult {
  return { ok: false, state: base, error, appended: 0, candidate };
}

type AnyEntity = BaseEntity & Record<string, unknown>;

function same(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

/** ID akun lain tidak boleh dibaca, diubah, dihapus, atau dipakai sebagai referensi. */
export function guardOwnership(base: AppState, next: AppState, uid: string): string | null {
  for (const [key] of BUSINESS_COLLECTIONS) {
    const before = new Map((base[key] as unknown as AnyEntity[]).map((e) => [e.id, e]));
    for (const row of next[key] as unknown as AnyEntity[]) {
      const prev = before.get(row.id);
      if (!prev) {
        if (row.ownerUid !== uid) return `Entitas ${key} baru bukan milik akun aktif`;
        continue;
      }
      if (prev.ownerUid !== uid) {
        if (!same(prev, row)) return 'Perubahan data akun lain ditolak';
        continue;
      }
      if (row.ownerUid !== uid) return 'ownerUid entitas tidak boleh diubah';
    }
    const after = new Set((next[key] as unknown as AnyEntity[]).map((e) => e.id));
    for (const prev of base[key] as unknown as AnyEntity[]) {
      if (!after.has(prev.id) && prev.ownerUid !== uid) return 'Penghapusan data akun lain ditolak';
    }
  }

  const usersBefore = new Map(base.users.map((u) => [u.id, u]));
  for (const u of next.users) {
    const prev = usersBefore.get(u.id);
    if (!prev) {
      if (u.id !== uid) return 'Pembuatan profil akun lain ditolak';
      continue;
    }
    if (prev.id !== uid && !same(prev, u)) return 'Perubahan profil akun lain ditolak';
  }

  for (const [owner, setup] of Object.entries(next.walletSetupsByOwner)) {
    if (owner === uid) continue;
    const prev = base.walletSetupsByOwner[owner];
    if (!prev || !same(prev, setup)) return 'Perubahan saldo awal akun lain ditolak';
  }
  for (const owner of Object.keys(base.walletSetupsByOwner)) {
    if (owner !== uid && !(owner in next.walletSetupsByOwner)) return 'Penghapusan saldo awal akun lain ditolak';
  }
  return null;
}

export function nextSequence(queue: SyncOperation[]): number {
  return queue.reduce((max, op) => Math.max(max, op.localSequence), 0) + 1;
}

function diffOperations(base: AppState, next: AppState, deps: PlanDeps): SyncOperation[] {
  const createId = deps.nextId ?? newId;
  const timestamp = (deps.now ?? nowIso)();
  let sequence = nextSequence(next.syncQueue);
  const ops: SyncOperation[] = [];

  const versionOf = (value: unknown): number => {
    if (typeof value !== 'object' || value === null) return 0;
    const version = (value as { version?: unknown }).version;
    return typeof version === 'number' && Number.isInteger(version) && version >= 0 ? version : 0;
  };

  // Operasi berantai dalam satu perangkat (mis. create lalu delete sebelum sync) harus
  // mengasumsikan versi hasil operasi sebelumnya yang masih pending.
  const pendingForEntity = (entityType: string, entityId: string): number =>
    next.syncQueue.filter(
      (op) =>
        op.ownerUid === deps.uid &&
        op.entityType === entityType &&
        op.entityId === entityId &&
        op.state !== 'synced',
    ).length;

  const record = (
    entityType: string,
    entityId: string,
    operationKind: SyncOperation['operationKind'],
    payload: unknown,
    baseVersion: number,
  ) => {
    ops.push({
      operationId: createId(),
      ownerUid: deps.uid,
      entityType,
      entityId,
      operationKind,
      payload,
      localSequence: sequence++,
      state: 'pending',
      retryCount: 0,
      baseVersion,
      createdAt: timestamp,
      ...(deps.deviceId ? { deviceId: deps.deviceId } : {}),
    });
  };

  for (const [key, entityType] of BUSINESS_COLLECTIONS) {
    const before = new Map((base[key] as unknown as AnyEntity[]).map((e) => [e.id, e]));
    const afterIds = new Set((next[key] as unknown as AnyEntity[]).map((e) => e.id));
    for (const row of next[key] as unknown as AnyEntity[]) {
      const prev = before.get(row.id);
      if (!prev) {
        record(entityType, row.id, 'create', row, pendingForEntity(entityType, row.id));
      } else if (!same(prev, row)) {
        record(
          entityType,
          row.id,
          row.deletedAt && !prev.deletedAt ? 'delete' : 'update',
          row,
          versionOf(prev) + pendingForEntity(entityType, row.id),
        );
      }
    }
    for (const prev of base[key] as unknown as AnyEntity[]) {
      if (!afterIds.has(prev.id)) {
        record(
          entityType,
          prev.id,
          'delete',
          { id: prev.id, deletedAt: prev.deletedAt ?? timestamp },
          versionOf(prev) + pendingForEntity(entityType, prev.id),
        );
      }
    }
  }

  for (const [owner, setup] of Object.entries(next.walletSetupsByOwner)) {
    const prev = base.walletSetupsByOwner[owner];
    if (!prev) record('walletSetup', owner, 'create', setup, pendingForEntity('walletSetup', owner));
    else if (!same(prev, setup)) record('walletSetup', owner, 'update', setup, pendingForEntity('walletSetup', owner));
  }
  for (const owner of Object.keys(base.walletSetupsByOwner)) {
    if (!(owner in next.walletSetupsByOwner)) {
      record('walletSetup', owner, 'delete', { id: owner, deletedAt: timestamp }, pendingForEntity('walletSetup', owner));
    }
  }
  return ops;
}

export function planCommit(base: AppState, mutate: Mutate, deps: PlanDeps): CommitPlan {
  if (!deps.uid) return failure(base, NO_ACCOUNT_ERROR);

  let next: AppState;
  try {
    next = mutate(base);
  } catch (error) {
    if (error instanceof DomainRuleError) return failure(base, error.message);
    return failure(base, 'Perubahan dibatalkan: data tidak dapat dihitung.');
  }
  if (!next) return failure(base, 'Perubahan dibatalkan: tidak ada data baru.');
  if (next === base || same(next, base)) return { ok: true, state: base, appended: 0 };

  const violation = guardOwnership(base, next, deps.uid);
  if (violation) return failure(base, violation);

  const ops = diffOperations(base, next, deps);
  const candidate: AppState = ops.length ? { ...next, syncQueue: [...next.syncQueue, ...ops] } : next;
  return { ok: true, state: candidate, candidate, appended: ops.length };
}

export function applyCommit(base: AppState, mutate: Mutate, deps: CommitDeps): CommitResult {
  const plan = planCommit(base, mutate, deps);
  if (!plan.ok || !plan.candidate) return plan;
  if (!deps.save(plan.candidate)) return failure(base, STORAGE_ERROR, plan.candidate);
  return { ok: true, state: plan.candidate, appended: plan.appended };
}

/** Menulis ulang candidate yang sudah divalidasi (dipakai tombol coba lagi). */
export function persistCandidate(candidate: AppState, deps: Pick<CommitDeps, 'save'>): boolean {
  return deps.save(candidate);
}

export function pendingCount(state: AppState, uid?: string): number {
  return state.syncQueue.filter((op) => op.state === 'pending' && (!uid || op.ownerUid === uid)).length;
}

/** Semua operasi yang belum diterima server: pending, in_flight, failed, conflict. */
export function unsyncedCount(state: AppState, uid?: string): number {
  return state.syncQueue.filter((op) => op.state !== 'synced' && (!uid || op.ownerUid === uid)).length;
}

export function failedCount(state: AppState, uid?: string): number {
  return state.syncQueue.filter((op) => op.state === 'failed' && (!uid || op.ownerUid === uid)).length;
}

export function conflictCount(state: AppState, uid?: string): number {
  return state.syncQueue.filter((op) => op.state === 'conflict' && (!uid || op.ownerUid === uid)).length;
}
