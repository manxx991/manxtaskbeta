// Pengumpulan logcat dan deteksi error runtime yang terbatas pada proses Expo Go
// (app-scoped, memakai --pid).

const RUNTIME_ERROR_PATTERNS = [
  /FATAL EXCEPTION/,
  // Hanya baris level E dari AndroidRuntime (crash/fatal), bukan baris debug
  // uiautomator seperti "D AndroidRuntime: Calling main entry ...".
  /\bE AndroidRuntime\b/,
  /Unable to load script/,
  /JSApplicationIllegalArgumentException/,
  /ReactNativeJS.*(?:Error|TypeError|ReferenceError|SyntaxError|RangeError)/,
  /^.*\bE ReactNative\b/,
  /^.*\bE ExpoModulesCore\b/,
];

export function findRuntimeErrorLines(logText) {
  return String(logText)
    .split(/\r?\n/)
    .filter((line) => line.trim().length > 0)
    .filter((line) => RUNTIME_ERROR_PATTERNS.some((pattern) => pattern.test(line)));
}

/**
 * Ambil logcat sejak `sinceTime` (format logcat: MM-DD HH:MM:SS.mmm) untuk pid Expo Go,
 * simpan ke evidence, dan kembalikan daftar error runtime.
 */
export function captureLogcat(device, evidence, fileName, sinceTime, pid) {
  const raw = device.logcatSince(sinceTime, pid);
  const saved = evidence.log(fileName, raw);
  const errorLines = findRuntimeErrorLines(raw);
  return { raw, errorLines, savedPath: saved.path, relativePath: saved.relativePath };
}
