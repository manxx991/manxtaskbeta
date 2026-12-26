export const PASSWORD_MIN_LENGTH = 6;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface LoginDraftErrors {
  email?: string;
  password?: string;
}

export interface RegisterDraftErrors extends LoginDraftErrors {
  name?: string;
}

export interface ForgotDraftErrors {
  email?: string;
}

export function validateEmailField(raw: string): string | undefined {
  const email = raw.trim();
  if (!email) return 'Email perlu diisi.';
  if (!EMAIL_PATTERN.test(email)) return 'Format email belum benar.';
  return undefined;
}

export function validatePasswordField(raw: string): string | undefined {
  if (!raw) return 'Kata sandi perlu diisi.';
  if (raw.length < PASSWORD_MIN_LENGTH) return `Kata sandi minimal ${PASSWORD_MIN_LENGTH} karakter.`;
  return undefined;
}

export function validateLoginDraft(email: string, password: string): LoginDraftErrors {
  const errors: LoginDraftErrors = {};
  const emailError = validateEmailField(email);
  if (emailError) errors.email = emailError;
  const passwordError = validatePasswordField(password);
  if (passwordError) errors.password = passwordError;
  return errors;
}

export function validateRegisterDraft(
  email: string,
  password: string,
): RegisterDraftErrors {
  return validateLoginDraft(email, password);
}

export function validateForgotDraft(email: string): ForgotDraftErrors {
  const errors: ForgotDraftErrors = {};
  const emailError = validateEmailField(email);
  if (emailError) errors.email = emailError;
  return errors;
}

export function hasErrors(errors: object): boolean {
  return Object.values(errors).some(Boolean);
}
