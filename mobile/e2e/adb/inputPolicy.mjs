// Kebijakan retry untuk input injection ADB.
// Hanya gesture scroll (swipe) yang boleh di-retry otomatis karena efeknya idempoten secara
// toleransi scroll. tap dan keyevent TIDAK di-retry karena dapat memicu aksi ganda
// (double tap, double submit, navigate back dua kali), dan input text tidak melalui jalur ini.

// Maksimal 3 percobaan (retry otomatis hingga 2 kali) hanya untuk swipe.
export const INPUT_RETRY_MAX_ATTEMPTS = 3;

export function isRetryableInputCommand(command) {
  return /^input\s+swipe(?:\s|$)/.test(String(command).trim());
}

export function shouldRetryInput({ command, error, attempt, maxAttempts = INPUT_RETRY_MAX_ATTEMPTS }) {
  if (attempt >= maxAttempts) return false;
  if (!error || error.code !== 'ETIMEDOUT') return false;
  return isRetryableInputCommand(command);
}
