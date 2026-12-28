export interface AuthUser {
  uid: string;
  email: string | null;
  displayName?: string | null;
}

export type AuthKind = 'firebase' | 'preview';

export interface AuthAdapter {
  kind: AuthKind;
  /** 'unavailable' berarti tombol provider harus tampil jujur sebagai belum tersedia. */
  google: 'available' | 'unavailable';
  currentUser(): AuthUser | null;
  /** Memulihkan sesi dari penyimpanan provider. Wajib dipanggil sekali saat boot. */
  init(): Promise<AuthUser | null>;
  onChange(callback: (user: AuthUser | null) => void): () => void;
  signIn(email: string, password: string): Promise<AuthUser>;
  signUp(email: string, password: string, displayName?: string): Promise<AuthUser>;
  signOut(): Promise<void>;
  resetPassword(email: string): Promise<void>;
}

export class AuthError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
  }
}

const messages: Record<string, string> = {
  'auth/invalid-credential': 'Email atau kata sandi salah.',
  'auth/invalid-login-credentials': 'Email atau kata sandi salah.',
  'auth/wrong-password': 'Email atau kata sandi salah.',
  'auth/user-not-found': 'Email atau kata sandi salah.',
  'auth/invalid-email': 'Format email belum benar.',
  'auth/missing-password': 'Kata sandi perlu diisi.',
  'auth/weak-password': 'Kata sandi terlalu lemah. Gunakan minimal 6 karakter.',
  'auth/email-already-in-use': 'Email ini sudah terdaftar. Masuk saja.',
  'auth/too-many-requests': 'Terlalu banyak percobaan. Coba lagi beberapa saat lagi.',
  'auth/network-request-failed': 'Jaringan bermasalah. Periksa koneksi lalu coba lagi.',
  'auth/operation-not-allowed': 'Metode email/kata sandi belum diaktifkan pada proyek Firebase ini.',
  'auth/user-disabled': 'Akun ini dinonaktifkan.',
  'auth/requires-recent-login': 'Masuk ulang untuk melanjutkan tindakan ini.',
  'auth/emulator-only': 'Emulator hanya boleh dipakai di localhost.',
  'auth/internal-error': 'Layanan autentikasi sedang bermasalah. Coba lagi beberapa saat lagi.',
  'auth/timeout': 'Permintaan masuk terlalu lama. Periksa koneksi lalu coba lagi.',
  'auth/quota-exceeded': 'Batas percobaan habis. Coba lagi nanti.',
  'auth/missing-email': 'Email perlu diisi.',
  'auth/account-exists-with-different-credential':
    'Email ini sudah terdaftar dengan metode masuk lain. Masuk dengan metode tersebut lalu coba lagi.',
  'auth/provider-already-linked': 'Akun ini sudah terhubung dengan Google.',
  'auth/credential-already-in-use': 'Akun Google ini sudah terhubung ke akun lain.',
  'auth/email-change-needs-verification': 'Email baru perlu diverifikasi terlebih dahulu.',
  'auth/tenant-id-mismatch': 'Konfigurasi akun tidak cocok. Hubungi pengelola aplikasi.',
  'auth/cancelled-popup-request': 'Proses masuk dibatalkan. Coba lagi.',
  'auth/popup-closed-by-user': 'Jendela masuk ditutup sebelum selesai. Coba lagi.',
  'auth/popup-blocked': 'Jendela masuk diblokir. Izinkan popup lalu coba lagi.',
  'auth/unknown': 'Autentikasi gagal. Coba lagi.',
};

export function mapAuthError(error: unknown): AuthError {
  if (error instanceof AuthError) return error;
  const code = typeof error === 'object' && error && 'code' in error ? String((error as { code: unknown }).code) : '';
  const text = messages[code] ?? (error instanceof Error ? error.message : 'Autentikasi gagal. Coba lagi.');
  return new AuthError(code || 'auth/unknown', text);
}

export function friendlyAuthMessage(error: unknown): string {
  return mapAuthError(error).message;
}
