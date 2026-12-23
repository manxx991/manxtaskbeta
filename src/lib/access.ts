import type { AppState, BaseEntity, User } from '../types';

/**
 * Satu batas akses data: seluruh tampilan memakai state yang sudah diproyeksikan ke
 * pemilik aktif. Selector, daftar, detail, saldo, dan antrean tidak pernah melihat
 * entitas milik akun lain.
 */
export function scopeState(full: AppState, uid: string | null): AppState {
  if (!uid) {
    return {
      ...full,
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
    };
  }
  const own = <T extends BaseEntity>(items: T[]): T[] => items.filter((i) => i.ownerUid === uid);
  const setup = full.walletSetupsByOwner[uid];
  return {
    ...full,
    currentUserId: uid,
    users: full.users.filter((u) => u.id === uid),
    subjects: own(full.subjects),
    tasks: own(full.tasks),
    classes: own(full.classes),
    categories: own(full.categories),
    transactions: own(full.transactions),
    budgets: own(full.budgets),
    transfers: own(full.transfers),
    walletSetupsByOwner: setup ? { [uid]: setup } : {},
    syncQueue: full.syncQueue.filter((op) => op.ownerUid === uid),
  };
}

export function activeUser(full: AppState, uid: string | null): User | null {
  if (!uid) return null;
  return full.users.find((u) => u.id === uid) ?? null;
}

/** Detail hanya boleh dibuka bila id milik akun aktif. */
export function findOwned<T extends BaseEntity>(items: T[], id: string | undefined, uid: string | null): T | undefined {
  if (!id || !uid) return undefined;
  return items.find((i) => i.id === id && i.ownerUid === uid && !i.deletedAt);
}

/** Pemilik tunggal yang dapat ditentukan tanpa ambigu dari data lama. */
export function resolveSingleOwner(state: AppState): string | null {
  const ids = new Set<string>();
  for (const u of state.users) if (u.id) ids.add(u.id);
  for (const key of ['subjects', 'tasks', 'classes', 'categories', 'transactions', 'budgets', 'transfers'] as const) {
    for (const row of state[key]) if (row.ownerUid) ids.add(row.ownerUid);
  }
  for (const op of state.syncQueue) if (op.ownerUid) ids.add(op.ownerUid);
  return ids.size === 1 ? [...ids][0] : null;
}
