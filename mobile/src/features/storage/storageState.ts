import type { LoadResult } from '@manxtask/application/ports';
import { pendingCount } from '@manxtask/core/commit';
import type { AppState } from '@manxtask/core/types';

/**
 * Model penyimpanan native Phase 6B M2-C.
 *
 * Keadaan load dibedakan secara eksplisit dengan discriminated union (bukan beberapa boolean)
 * sehingga tidak ada kombinasi kontradiktif seperti "corrupt tetapi ready".
 */
export type StorageMode = 'memory' | 'persistent';

export type StorageLoadSource = 'empty' | 'stored' | 'migrated';

export type StorageLoadStatus =
  | { kind: 'loading' }
  | { kind: 'ready'; source: StorageLoadSource; persisted: boolean }
  | { kind: 'corrupt'; message: string }
  | { kind: 'load-error'; message: string };

export const STORAGE_CORRUPT_MESSAGE =
  'Data tersimpan tidak dapat dibaca. Data lama tidak ditimpa.';
export const STORAGE_LOAD_ERROR_MESSAGE = 'Data lokal gagal dimuat. Data lama tidak ditimpa.';
export const STORAGE_BLOCKED_ERROR =
  'Data lokal belum bisa dimuat sehingga penyimpanan ditahan. Muat ulang data sebelum membuat perubahan.';
export const STORAGE_LOADING_ERROR = 'Data belum selesai dimuat. Coba lagi sebentar.';

/** True bila penyimpanan tidak boleh dimutasi karena data belum berhasil dimuat. */
export function isStorageBlocked(status: StorageLoadStatus): boolean {
  return status.kind === 'corrupt' || status.kind === 'load-error';
}

/**
 * Pesan error penyimpanan yang aman ditampilkan: menghapus baris baru berlebih, menolak teks yang
 * tampak seperti potongan JSON/kunci payload, dan membatasi panjangnya.
 */
export function safeStorageMessage(message: unknown, fallback: string): string {
  if (typeof message !== 'string') return fallback;
  const singleLine = message.replace(/\s+/g, ' ').trim();
  if (!singleLine) return fallback;
  if (/[{}[\]]/.test(singleLine)) return fallback;
  if (/"[\w-]+"\s*:/.test(singleLine)) return fallback;
  return singleLine.length > 240 ? `${singleLine.slice(0, 237)}...` : singleLine;
}

/** Menerjemahkan kontrak LoadResult aktual ke status penyimpanan yang eksplisit. */
export function describeLoadResult(load: LoadResult): StorageLoadStatus {
  if (load.corrupt || load.source === 'corrupt') {
    return {
      kind: 'corrupt',
      message: safeStorageMessage(load.message, STORAGE_CORRUPT_MESSAGE),
    };
  }
  const source: StorageLoadSource =
    load.source === 'migrated' ? 'migrated' : load.source === 'stored' ? 'stored' : 'empty';
  return { kind: 'ready', source, persisted: load.persisted };
}

/** Error yang dikembalikan saat mutasi dicoba ketika penyimpanan belum siap/diblokir. */
export function blockedCommitError(status: StorageLoadStatus): string {
  if (status.kind === 'loading') return STORAGE_LOADING_ERROR;
  if (isStorageBlocked(status)) return STORAGE_BLOCKED_ERROR;
  return STORAGE_BLOCKED_ERROR;
}

export function storageModeLabel(mode: StorageMode): string {
  return mode === 'memory' ? 'Memori sementara (development)' : 'Penyimpanan perangkat';
}

export interface StorageNotice {
  key: string;
  label: string;
  tone: 'info' | 'warning';
  message: string;
}

/**
 * Notice non-blocking untuk UI penyimpanan.
 * `persisted=false` BUKAN selalu error: pada memory mode itu kondisi normal yang memang direncanakan,
 * sedangkan pada penyimpanan persisten itu peringatan bahwa penulisan belum berhasil.
 */
export function storageNotices(
  mode: StorageMode,
  status: StorageLoadStatus,
): StorageNotice[] {
  const notices: StorageNotice[] = [];
  if (status.kind === 'ready' && !status.persisted) {
    notices.push({
      key: 'not-persisted',
      label: 'Belum persisten',
      tone: 'warning',
      message:
        mode === 'memory'
          ? 'Data terbaca di memori, tetapi belum tersimpan ke penyimpanan persisten.'
          : 'Data terbaca, tetapi belum berhasil ditulis ke penyimpanan perangkat.',
    });
  }
  if (mode === 'memory') {
    notices.push({
      key: 'memory',
      label: 'Memori sementara',
      tone: 'info',
      message: 'Data hanya tersimpan di memori dan hilang saat aplikasi ditutup.',
    });
  }
  return notices;
}

/**
 * Jumlah operasi pending milik akun aktif.
 * Selalu 0 bila belum ada sesi; tidak pernah memakai hitungan global lintas akun.
 */
export function pendingOperationsFor(state: AppState, uid: string | null): number {
  if (!uid) return 0;
  return pendingCount(state, uid);
}

export interface StorageIssueCopy {
  title: string;
  message: string;
  hint: string;
}

/** Teks layar blocked untuk state corrupt/load-error; tidak pernah menampilkan payload mentah. */
export function storageIssueCopy(status: StorageLoadStatus): StorageIssueCopy {
  const hint =
    'Data lama tidak ditimpa atau dihapus. Aplikasi menahan perubahan sampai data berhasil dimuat.';
  if (status.kind === 'load-error') {
    return { title: 'Data lokal gagal dimuat', message: status.message, hint };
  }
  if (status.kind === 'corrupt') {
    return { title: 'Data lokal belum bisa dibaca', message: status.message, hint };
  }
  return { title: 'Menyiapkan data lokal', message: 'Data sedang dimuat.', hint: '' };
}
