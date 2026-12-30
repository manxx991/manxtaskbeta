import { createConfigErrorAuth } from '@manxtask/core/auth/config';
import type { AuthAdapter } from '@manxtask/core/auth/types';

/**
 * Stub produksi untuk memoryAuth.ts. Metro mengganti modul ini saat membuat bundle produksi
 * sehingga akun dan kata sandi development tidak ada di APK release. Semua operasi masuk
 * ditolak dengan configuration error.
 */
export function createDevelopmentAuth(): AuthAdapter {
  return createConfigErrorAuth('Autentikasi development tidak tersedia pada build produksi.');
}
