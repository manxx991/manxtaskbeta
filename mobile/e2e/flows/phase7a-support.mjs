// Helper bersama untuk flow E2E Phase 7A (SQLite persistence, corrupt recovery, benchmark, Firebase Auth).
import { DEFAULT_EXPO_URL } from '../adb/device.mjs';
import {
  clearText,
  collectScroll,
  hideKeyboard,
  openRoute,
  scrollToTop,
  sleep,
  tapSelector,
  typeText,
  waitFor,
} from '../adb/actions.mjs';
import { stringsOfNodes } from '../adb/selectors.mjs';
import { findRuntimeErrorLines } from '../adb/logs.mjs';

export const EXPO_URL = process.env.EXPO_URL || DEFAULT_EXPO_URL;
export const DEV_EMAIL = 'dev@manxtask.local';
export const DEV_PASSWORD = 'dev-password';
export const SQLITE_MODE_TEXT = 'Mode penyimpanan: Penyimpanan perangkat.';
export const MEMORY_MODE_TEXT = 'Mode penyimpanan: Memori sementara (development).';
export const DEMO_TASK_1 = 'Latihan percabangan';
export const DEMO_TASK_2 = 'Ringkasan limit';
export const DEMO_PENDING = 14;

export function hasText(strings, expected) {
  return strings.some((value) => value === expected);
}

export function hasSubstring(strings, expected) {
  return strings.some((value) => value.includes(expected));
}

export function checkTexts(
  checks,
  id,
  name,
  strings,
  { exact = [], substrings = [], absent = [] } = {},
) {
  return checks.check(
    id,
    name,
    { expected: [...exact, ...substrings, ...absent.map((value) => `TIDAK: ${value}`)].join(' | ') },
    () => {
      const missing = [];
      for (const item of exact) if (!hasText(strings, item)) missing.push(`exact:${item}`);
      for (const item of substrings) if (!hasSubstring(strings, item)) missing.push(`substring:${item}`);
      for (const item of absent) if (hasSubstring(strings, item)) missing.push(`masih ada:${item}`);
      return {
        pass: missing.length === 0,
        actual:
          missing.length === 0
            ? `Semua ${exact.length + substrings.length} kondisi ada; ${absent.length} kondisi terlarang tidak ada`
            : `Gagal: ${missing.join(' ; ')}`,
      };
    },
  );
}

export async function captureRuntimeSegment(device, evidence, sinceTime, label, runtimeSegments) {
  const pid = device.getPid();
  if (!pid) return;
  const raw = device.logcatSince(sinceTime, pid);
  const saved = evidence.log(`phase7a-runtime-${label}.txt`, raw);
  runtimeSegments.push({
    label,
    pid,
    relativePath: saved.relativePath,
    errorLines: findRuntimeErrorLines(raw),
  });
}

export async function launchLoginScreen(device, label) {
  let lastError = null;
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    try {
      device.launchExpo(EXPO_URL);
      await waitFor(device, { text: 'Masuk ke akunmu' }, { timeout: 60000, label });
      return;
    } catch (error) {
      lastError = error;
      console.log(`[launchLoginScreen] ${label} percobaan ${attempt} gagal: ${error.message}`);
      if (attempt < 3) {
        device.forceStopExpo();
        await sleep(2500);
      }
    }
  }
  throw lastError;
}

export async function clearExpoData(device) {
  // Menghapus data paket target: Expo Go (host.exp.exponent) atau APK ManxTask
  // (com.manxtask.dev) sesuai E2E_TARGET.
  const output = device.clearAppData();
  return output;
}

export async function typeInto(device, testId, value, { count = 60, label } = {}) {
  await tapSelector(device, { id: testId }, {
    direction: 'down',
    maxScrolls: 12,
    label: label || `input ${testId}`,
    settle: 300,
  });
  await clearText(device, count);
  await typeText(device, value);
  await hideKeyboard(device);
}

export async function loginDevelopment(device, label = 'login development', options = {}) {
  await waitFor(device, { text: 'Masuk ke akunmu' }, { timeout: 60000, label: `${label}: judul` });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 20 });
  await typeInto(device, 'login-email', DEV_EMAIL, { label: `${label}: email` });
  await typeInto(device, 'login-password', DEV_PASSWORD, { label: `${label}: password` });
  await tapSelector(device, { id: 'login-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: `${label}: tombol masuk`,
    settle: 900,
  });
  if (options.waitFor === null) {
    await sleep(800);
    return;
  }
  await waitFor(device, options.waitFor || { desc: 'Beranda' }, {
    timeout: options.timeout || 30000,
    label: `${label}: ${options.waitLabel || 'Beranda'}`,
  });
  await sleep(800);
}

export async function openSettings(device, label = 'Pengaturan') {
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 20000, label });
  await sleep(800);
  await scrollToTop(device, { maxScrolls: 25 });
}

export async function collectAll(device, evidence, prefix, maxScrolls = 20) {
  await scrollToTop(device, { maxScrolls: 25 });
  return collectScroll(device, evidence, { prefix, maxScrolls });
}

export function readThemeLine(device) {
  const strings = stringsOfNodes(device.dumpHierarchy().nodes);
  return strings.find((value) => value.startsWith('Tema aktif')) || '';
}

export async function setThemeOption(device, label) {
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { desc: label }, {
    direction: 'down',
    maxScrolls: 10,
    label: `tema ${label}`,
    settle: 800,
  });
  await sleep(700);
  return readThemeLine(device);
}

export async function openLogoutDialog(device) {
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { id: 'logout-button' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Keluar',
    settle: 700,
  });
  await waitFor(device, { textIncludes: 'Keluar dari akun?' }, {
    timeout: 8000,
    label: 'dialog logout',
  });
  await sleep(250);
  return stringsOfNodes(device.dumpHierarchy().nodes);
}

export async function confirmLogout(device, label = 'konfirmasi logout') {
  await tapSelector(device, { text: 'KELUAR' }, {
    direction: 'none',
    label,
    settle: 900,
  });
  await waitFor(device, { text: 'Masuk ke akunmu' }, { timeout: 20000, label: `${label}: layar login` });
  await sleep(500);
}

export async function registerAccount(device, { name, email, password }) {
  await tapSelector(device, { id: 'login-register-link' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tautan Buat akun',
    settle: 900,
  });
  await waitFor(device, { id: 'register-email' }, { timeout: 15000, label: 'form register' });
  await sleep(500);
  await typeInto(device, 'register-name', name, { label: 'nama register' });
  await typeInto(device, 'register-email', email, { label: 'email register' });
  await typeInto(device, 'register-password', password, { label: 'password register' });
  await tapSelector(device, { id: 'register-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Buat akun',
    settle: 1200,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 45000, label: 'Beranda setelah register' });
  await sleep(800);
}
