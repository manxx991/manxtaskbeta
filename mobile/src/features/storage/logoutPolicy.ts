import type { AuthAdapter } from '@manxtask/core/auth/types';
import { mapAuthError } from '@manxtask/core/auth/types';

export interface LogoutPromptInput {
  pendingCount: number;
  isMemory: boolean;
  saving: boolean;
  hasPendingSaveRetry: boolean;
}

export type LogoutPrompt =
  | { kind: 'saving'; title: string; message: string }
  | {
      kind: 'unsaved';
      title: string;
      message: string;
      cancelLabel: string;
      retryLabel: string;
    }
  | {
      kind: 'confirm';
      title: string;
      message: string;
      cancelLabel: string;
      confirmLabel: string;
      pendingCount: number;
    };

export const LOGOUT_SAVING_TITLE = 'Sedang menyimpan perubahan';
export const LOGOUT_SAVING_MESSAGE = 'Tunggu sampai penyimpanan selesai sebelum keluar.';
export const LOGOUT_UNSAVED_TITLE = 'Perubahan belum tersimpan';
export const LOGOUT_UNSAVED_MESSAGE =
  'Perubahan terakhir belum berhasil disimpan. Coba simpan lagi sebelum keluar agar perubahan tidak hilang.';
export const LOGOUT_BLOCKED_SAVING_MESSAGE =
  'Tunggu sampai penyimpanan selesai sebelum keluar.';
export const LOGOUT_BLOCKED_UNSAVED_MESSAGE =
  'Perubahan terakhir belum tersimpan. Coba simpan lagi sebelum keluar.';

export type LogoutBlock =
  | { allowed: true }
  | { allowed: false; message: string };

/**
 * True bila ada kegagalan simpan yang masih terlihat (lastError) dan menunggu retry.
 * CommitQueue dapat mempertahankan `pendingRetry` lama setelah commit baru berhasil
 * (lihat tests/phase5b.test.ts concurrency 6), jadi `lastError` yang menentukan apakah
 * kegagalan itu masih relevan untuk pengguna.
 */
export function saveRetryPending(
  lastError: string | null | undefined,
  queueHasPendingRetry: boolean,
): boolean {
  return Boolean(lastError) && queueHasPendingRetry;
}

/** Guard final sebelum signOut: save tidak boleh dipotong dan failed intent tidak boleh dibuang. */
export function canSignOut({
  saving,
  hasPendingSaveRetry,
}: {
  saving: boolean;
  hasPendingSaveRetry: boolean;
}): LogoutBlock {
  if (saving) return { allowed: false, message: LOGOUT_BLOCKED_SAVING_MESSAGE };
  if (hasPendingSaveRetry) return { allowed: false, message: LOGOUT_BLOCKED_UNSAVED_MESSAGE };
  return { allowed: true };
}

/**
 * Kebijakan dialog logout native (OQ-07 belum diputuskan di PRD):
 * - save sedang berlangsung: tolak keluar dulu, jangan memotong commit;
 * - ada failed save yang menunggu retry: jangan buang intent diam-diam, tawarkan retry;
 * - ada pending operations: tampilkan jumlah, jelaskan cloud sync belum ada dan queue tidak dihapus;
 * - tidak ada pending: konfirmasi normal dengan informasi memory storage yang jujur.
 * Tidak ada opsi "keluar tanpa menyimpan" karena PRD belum menetapkan kebijakan discard.
 */
export function logoutPrompt(input: LogoutPromptInput): LogoutPrompt {
  if (input.saving) {
    return { kind: 'saving', title: LOGOUT_SAVING_TITLE, message: LOGOUT_SAVING_MESSAGE };
  }
  if (input.hasPendingSaveRetry) {
    return {
      kind: 'unsaved',
      title: LOGOUT_UNSAVED_TITLE,
      message: LOGOUT_UNSAVED_MESSAGE,
      cancelLabel: 'Batal',
      retryLabel: 'Coba simpan lagi',
    };
  }
  const storageNote = input.isMemory
    ? 'Data development hanya tersimpan di memori dan hilang saat aplikasi ditutup.'
    : 'Data tetap tersimpan di perangkat ini.';
  if (input.pendingCount > 0) {
    return {
      kind: 'confirm',
      title: 'Keluar dari akun?',
      message:
        `Masih ada ${input.pendingCount} operasi tertunda di akun ini yang belum dikirim.\n` +
        'Sinkronisasi cloud belum tersedia, jadi operasi tidak dikirim dan tidak dihapus saat Anda keluar.\n' +
        storageNote,
      cancelLabel: 'Batal',
      confirmLabel: 'Keluar',
      pendingCount: input.pendingCount,
    };
  }
  return {
    kind: 'confirm',
    title: 'Keluar dari akun?',
    message: `Anda akan kembali ke layar masuk.\n${storageNote}`,
    cancelLabel: 'Batal',
    confirmLabel: 'Keluar',
    pendingCount: 0,
  };
}

export interface ExplicitSignOutHooks {
  onStart?: () => void;
  onComplete?: () => void;
  onError?: (message: string) => void;
}

/** True bila UID hilang tanpa logout eksplisit (mis. sesi kedaluwarsa/dicabut). */
export function isUnexpectedSessionEnd(
  previousUid: string | null,
  nextUid: string | null,
  explicitLogout: boolean,
): boolean {
  return Boolean(previousUid) && !nextUid && !explicitLogout;
}

/**
 * Logout eksplisit dengan error yang dipetakan ke pesan aman. Mengembalikan false bila
 * auth.signOut() gagal; sesi lokal tidak dianggap berakhir dan tidak ada unhandled rejection.
 */
export async function performExplicitSignOut(
  auth: Pick<AuthAdapter, 'signOut'>,
  hooks: ExplicitSignOutHooks = {},
): Promise<boolean> {
  hooks.onStart?.();
  try {
    await auth.signOut();
    return true;
  } catch (error) {
    hooks.onError?.(mapAuthError(error).message);
    return false;
  } finally {
    hooks.onComplete?.();
  }
}
