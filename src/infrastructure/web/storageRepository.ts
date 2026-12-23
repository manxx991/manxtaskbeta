import type { AppState } from '../../core/types';
import { emptyState } from '../../core/types';
import { migrateState } from '../../core/migrate';
import type { LoadResult as PortLoadResult, StorageRepository } from '../../application/ports';

export const STORAGE_KEY = 'manxtask.v2';
export const LEGACY_KEY = 'manxtask.v1';
export const LEGACY_BACKUP_KEY = 'manxtask.v1.backup';
export const CORRUPT_BACKUP_KEY = 'manxtask.v2.backup';

export type LoadResult = PortLoadResult;

let memoryFallback: string | null = null;

function readKey(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return key === STORAGE_KEY ? memoryFallback : null;
  }
}

function writeKey(key: string, raw: string): boolean {
  try {
    localStorage.setItem(key, raw);
    return true;
  } catch {
    if (key === STORAGE_KEY) memoryFallback = raw;
    return false;
  }
}

function corrupt(raw: string, message: string): LoadResult {
  return {
    state: structuredClone(emptyState),
    source: 'corrupt',
    corrupt: true,
    message,
    raw,
    persisted: false,
    legacyAvailable: readKey(LEGACY_BACKUP_KEY) !== null || readKey(LEGACY_KEY) !== null,
  };
}

export function loadState(opts: { now?: string } = {}): LoadResult {
  const stored = readKey(STORAGE_KEY);

  if (stored) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(stored);
    } catch {
      return corrupt(stored, 'Data tersimpan bukan JSON yang sah. Data mentah tidak ditimpa.');
    }
    const migrated = migrateState(parsed, opts);
    if (migrated.corrupt) return corrupt(stored, migrated.message ?? 'Data tersimpan tidak lengkap.');
    let persisted = true;
    if (migrated.changed) persisted = writeKey(STORAGE_KEY, JSON.stringify(migrated.state));
    return {
      state: migrated.state,
      source: 'stored',
      corrupt: false,
      persisted,
      legacyAvailable: readKey(LEGACY_BACKUP_KEY) !== null || readKey(LEGACY_KEY) !== null,
      raw: stored,
    };
  }

  const legacy = readKey(LEGACY_KEY);
  if (legacy) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(legacy);
    } catch {
      return corrupt(legacy, 'Data lama (v1) bukan JSON yang sah. Data mentah tidak ditimpa.');
    }
    const migrated = migrateState(parsed, opts);
    if (migrated.corrupt) return corrupt(legacy, migrated.message ?? 'Data lama (v1) tidak lengkap.');
    if (!readKey(LEGACY_BACKUP_KEY)) writeKey(LEGACY_BACKUP_KEY, legacy);
    const persisted = writeKey(STORAGE_KEY, JSON.stringify(migrated.state));
    return {
      state: migrated.state,
      source: 'migrated',
      corrupt: false,
      persisted,
      legacyAvailable: true,
      raw: legacy,
    };
  }

  return {
    state: structuredClone(emptyState),
    source: 'empty',
    corrupt: false,
    persisted: true,
    legacyAvailable: readKey(LEGACY_BACKUP_KEY) !== null || readKey(LEGACY_KEY) !== null,
  };
}

export function saveState(state: AppState): boolean {
  return writeKey(STORAGE_KEY, JSON.stringify(state));
}

/** Teks cadangan untuk diunduh pengguna. */
export function backupText(current?: AppState): string | null {
  if (current) return JSON.stringify(current, null, 2);
  return readKey(STORAGE_KEY) ?? readKey(LEGACY_KEY) ?? readKey(LEGACY_BACKUP_KEY);
}

/** Salinan mentah data yang gagal dimigrasikan; dipakai tombol unduh. */
export function corruptRaw(fallback?: string): string | null {
  return readKey(STORAGE_KEY) ?? readKey(LEGACY_KEY) ?? fallback ?? null;
}

/**
 * Memindahkan data yang tidak terbaca ke kunci cadangan sebelum aplikasi mulai dari
 * state kosong. Hanya dipanggil setelah pengguna menyetujui secara eksplisit.
 */
export function moveCorruptAside(): boolean {
  const raw = readKey(STORAGE_KEY);
  const legacy = readKey(LEGACY_KEY);
  const kept = raw ?? legacy;
  if (!kept) return true;
  if (!writeKey(CORRUPT_BACKUP_KEY, kept)) return false;
  try {
    localStorage.removeItem(STORAGE_KEY);
    return true;
  } catch {
    return false;
  }
}

/**
 * Adapter web untuk port StorageRepository. Operasi internal tetap sinkron
 * (localStorage), dibungkus Promise agar kontraknya sama dengan native storage.
 */
export const webStorageRepository: StorageRepository = {
  load: async () => loadState(),
  save: async (state) => saveState(state),
  moveCorruptAside: async () => moveCorruptAside(),
  backupText: async (current) => backupText(current),
  corruptRaw: async (fallback) => corruptRaw(fallback),
};
