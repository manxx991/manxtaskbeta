import { migrateState } from './migrate';

export const STORAGE_KEY = 'manxtask.v2';
export const LEGACY_KEY = 'manxtask.v1';
export const LEGACY_BACKUP_KEY = 'manxtask.v1.backup';
export const CORRUPT_BACKUP_KEY = 'manxtask.v2.backup';

/** True bila teks mentah tidak dapat dipakai sebagai state: bukan JSON atau ditolak migrateState. */
export function isCorruptStateText(raw: string): boolean {
  try {
    return migrateState(JSON.parse(raw)).corrupt;
  } catch {
    return true;
  }
}

export interface BackupTextSources {
  stored: string | null;
  legacy: string | null;
  legacyBackup: string | null;
  corruptBackup: string | null;
}

/** Urutan sumber cadangan yang dapat diunduh pengguna; corrupt backup adalah fallback terakhir. */
export function selectBackupText({
  stored,
  legacy,
  legacyBackup,
  corruptBackup,
}: BackupTextSources): string | null {
  return stored ?? legacy ?? legacyBackup ?? corruptBackup;
}

export interface CorruptRawSources {
  stored: string | null;
  legacy: string | null;
  corruptBackup: string | null;
  fallback?: string;
}

/**
 * Memilih data mentah yang paling relevan untuk diunduh saat pemulihan: data yang sedang
 * rusak lebih dulu, lalu cadangan data rusak, baru data yang ada atau fallback.
 */
export function selectCorruptRaw({ stored, legacy, corruptBackup, fallback }: CorruptRawSources): string | null {
  if (stored !== null && isCorruptStateText(stored)) return stored;
  if (stored === null && legacy !== null && isCorruptStateText(legacy)) return legacy;
  return corruptBackup ?? stored ?? legacy ?? fallback ?? null;
}
