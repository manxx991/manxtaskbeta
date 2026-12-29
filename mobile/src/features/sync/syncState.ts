import type { SyncConflict, SyncOperation } from '@manxtask/core/types';

export const SYNC_MODE_NONE_LABEL = 'Sinkronisasi cloud belum tersedia.';
export const SYNC_STATUS_SYNCING = 'Sedang sinkronisasi';
export const SYNC_STATUS_SYNCED = 'Tersinkron';
export const SYNC_STATUS_NOT_SYNCED = 'Belum sinkron';
/** Interval retry periodik selama aplikasi terbuka (ms); event AppState tetap memicu lebih cepat. */
export const SYNC_PERIODIC_RETRY_MS = 5 * 60 * 1000;

export type SyncUiMode = 'none' | 'fake' | 'firebase';

export interface SyncStatusInput {
  mode: SyncUiMode;
  running: boolean;
  unsynced: number;
  failed: number;
  conflicts: number;
  syncedOnce: boolean;
  hasError?: boolean;
}

export function syncStatusLabel(input: SyncStatusInput): string {
  if (input.mode === 'none') return SYNC_MODE_NONE_LABEL;
  if (input.running) return SYNC_STATUS_SYNCING;
  if (input.conflicts > 0) return `Ada ${input.conflicts} konflik menunggu pilihan`;
  if (input.failed > 0) return `Ada ${input.failed} operasi gagal`;
  if (input.unsynced > 0) return `Menunggu sinkronisasi (${input.unsynced})`;
  if (input.hasError) return 'Sinkronisasi gagal';
  if (input.syncedOnce) return SYNC_STATUS_SYNCED;
  return SYNC_STATUS_NOT_SYNCED;
}

export function conflictKindLabel(kind: SyncConflict['kind']): string {
  if (kind === 'delete/edit') return 'hapus/edit (lokal menghapus, server mengubah)';
  if (kind === 'edit/delete') return 'edit/hapus (lokal mengubah, server menghapus)';
  return 'edit/edit (kedua sisi mengubah)';
}

export function summarizeConflictSnapshot(snapshot: unknown): string {
  if (snapshot === null || snapshot === undefined) return 'Tidak ada data di sisi ini';
  if (typeof snapshot !== 'object') return String(snapshot);
  const record = snapshot as Record<string, unknown>;
  const parts: string[] = [];
  for (const key of ['title', 'name', 'amountMinor', 'type', 'note', 'status', 'deletedAt', 'version']) {
    const value = record[key];
    if (value !== undefined && value !== null && value !== '') {
      parts.push(`${key}=${String(value)}`);
    }
  }
  return parts.length > 0 ? parts.join('; ') : JSON.stringify(record).slice(0, 240);
}

export interface SyncConflictView {
  operationId: string;
  index: number;
  entityType: string;
  entityId: string;
  kind: SyncConflict['kind'];
  kindLabel: string;
  local: unknown;
  remote: unknown;
  localText: string;
  remoteText: string;
}

export function syncConflictViews(operations: SyncOperation[]): SyncConflictView[] {
  return operations
    .filter((op) => op.state === 'conflict')
    .sort((a, b) => a.localSequence - b.localSequence)
    .map((op, index) => {
      const conflict = op.conflict;
      const kind: SyncConflict['kind'] =
        conflict?.kind ?? (op.operationKind === 'delete' ? 'delete/edit' : 'edit/edit');
      const local = conflict ? conflict.local : op.payload;
      const remote = conflict ? conflict.remote : null;
      return {
        operationId: op.operationId,
        index,
        entityType: conflict?.entityType ?? op.entityType,
        entityId: conflict?.entityId ?? op.entityId,
        kind,
        kindLabel: conflictKindLabel(kind),
        local,
        remote,
        localText: summarizeConflictSnapshot(local),
        remoteText: summarizeConflictSnapshot(remote),
      };
    });
}

export function lastSyncErrorSummary(result: { errors: string[] } | null): string | null {
  if (!result || result.errors.length === 0) return null;
  return result.errors[result.errors.length - 1];
}
