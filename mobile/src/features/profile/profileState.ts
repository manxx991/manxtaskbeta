import type { StudentType, User } from '@manxtask/core/types';

export const PROFILE_STUDENT_TYPES: ReadonlyArray<{ value: StudentType; label: string }> = [
  { value: 'mahasiswa', label: 'Mahasiswa' },
  { value: 'siswa', label: 'Siswa' },
];

export interface ProfileDraft {
  displayName: string;
  studentType: StudentType | string;
}

export interface ProfileErrors {
  displayName?: string;
  studentType?: string;
}

export type ProfileValidation =
  | {
      ok: true;
      errors: ProfileErrors;
      input: { displayName: string; studentType: StudentType };
    }
  | { ok: false; errors: ProfileErrors };

export function studentTypeLabel(type?: StudentType | null): string {
  return type === 'siswa' ? 'Siswa' : 'Mahasiswa';
}

/**
 * Profil dianggap memerlukan setup bila belum memiliki nama panggilan tampilan.
 * Akun development memiliki displayName "Pengguna Development" sehingga tidak dipaksa
 * onboarding berulang; akun baru tanpa nama akan diarahkan ke /profileSetup.
 */
export function profileNeedsSetup(user: User | null): boolean {
  if (!user) return false;
  return user.displayName.trim().length === 0;
}

export function validateProfileDraft(draft: ProfileDraft): ProfileValidation {
  const errors: ProfileErrors = {};
  const displayName = draft.displayName.trim();
  if (!displayName) errors.displayName = 'Nama panggilan perlu diisi';
  if (draft.studentType !== 'siswa' && draft.studentType !== 'mahasiswa') {
    errors.studentType = 'Pilihan profil tidak valid';
  }
  if (Object.keys(errors).length > 0) return { ok: false, errors };
  return {
    ok: true,
    errors,
    input: { displayName, studentType: draft.studentType as StudentType },
  };
}
