import type { StorageRepository } from '@manxtask/application/ports';

export interface MemoryStorageRepository extends StorageRepository {}

/**
 * Stub produksi untuk memoryStorageRepository.ts. Build produksi selalu memakai SQLite
 * persistent; bila stub ini sampai dipakai, operasi baca gagal dan simpan ditolak.
 */
export function createMemoryStorageRepository(): MemoryStorageRepository {
  return {
    async load() {
      throw new Error('Penyimpanan memori development tidak tersedia pada build produksi.');
    },
    async save() {
      return false;
    },
    async moveCorruptAside() {
      return false;
    },
    async backupText() {
      return null;
    },
    async corruptRaw() {
      return null;
    },
  };
}
