export type SyncErrorKind = 'transient' | 'permanent';

const TRANSIENT_CODES = new Set([
  'unavailable',
  'deadline-exceeded',
  'resource-exhausted',
  'aborted',
  'internal',
  'network-request-failed',
  'auth/network-request-failed',
  'offline',
]);

const PERMANENT_CODES = new Set([
  'permission-denied',
  'unauthenticated',
  'invalid-argument',
  'failed-precondition',
  'out-of-range',
]);

const MESSAGES: Record<string, string> = {
  unavailable: 'Server sinkronisasi tidak dapat dijangkau. Coba lagi saat koneksi tersedia.',
  'deadline-exceeded': 'Sinkronisasi terlalu lama. Coba lagi.',
  'resource-exhausted': 'Kuota sinkronisasi sedang habis. Coba lagi nanti.',
  aborted: 'Sinkronisasi terganggu. Coba lagi.',
  internal: 'Terjadi gangguan pada layanan sinkronisasi. Coba lagi.',
  'network-request-failed': 'Jaringan bermasalah. Periksa koneksi lalu coba lagi.',
  'auth/network-request-failed': 'Jaringan bermasalah. Periksa koneksi lalu coba lagi.',
  offline: 'Perangkat sedang offline. Perubahan tetap tersimpan lokal dan akan dikirim saat online.',
  'permission-denied': 'Akses sinkronisasi ditolak. Periksa akun dan aturan keamanan.',
  unauthenticated: 'Sesi login berakhir. Silakan masuk ulang.',
  'invalid-argument': 'Data sinkronisasi tidak valid. Coba lagi setelah memperbaiki data.',
  'failed-precondition': 'Sinkronisasi belum dapat dilakukan saat ini.',
  'out-of-range': 'Data sinkronisasi di luar batas yang didukung.',
  conflict: 'Terjadi konflik data. Pilih versi lokal atau versi server.',
  unknown: 'Sinkronisasi gagal. Coba lagi.',
};

export function normalizeSyncErrorCode(code: unknown): string {
  if (typeof code !== 'string') return '';
  const normalized = code.trim().toLowerCase();
  if (!normalized) return '';
  if (normalized.startsWith('firestore/')) return normalized.slice('firestore/'.length);
  if (normalized.startsWith('firebase/')) return normalized.slice('firebase/'.length);
  return normalized;
}

export function extractSyncErrorCode(error: unknown): string {
  const direct =
    typeof error === 'object' && error && 'code' in error
      ? normalizeSyncErrorCode((error as { code: unknown }).code)
      : '';
  if (direct) return direct;
  const message =
    error instanceof Error
      ? error.message.toLowerCase()
      : typeof error === 'string'
        ? error.toLowerCase()
        : '';
  if (/network|offline|timeout|timed out|connection/.test(message)) return 'unavailable';
  return 'unknown';
}

export function classifySyncError(error: unknown): SyncErrorKind {
  const code = extractSyncErrorCode(error);
  if (TRANSIENT_CODES.has(code)) return 'transient';
  if (PERMANENT_CODES.has(code)) return 'permanent';
  return 'permanent';
}

export function syncMessageForCode(code: string): string {
  const normalized = normalizeSyncErrorCode(code) || 'unknown';
  return MESSAGES[normalized] ?? MESSAGES.unknown;
}

export function friendlySyncMessage(error: unknown): string {
  return syncMessageForCode(extractSyncErrorCode(error));
}
