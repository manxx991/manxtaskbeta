#!/usr/bin/env node
// Automated authentication E2E untuk Phase 6A M5 pada MuMuPlayer / perangkat ADB.
// Menggunakan testID (resource-id) dan state assertions yang persisten.
//
// Jalankan:
//   node mobile/e2e/flows/auth.mjs --part=core --serial=127.0.0.1:16384
//   node mobile/e2e/flows/auth.mjs --part=branding --serial=127.0.0.1:16384

import { createDevice, DEFAULT_EXPO_URL } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import {
  find,
  findOutOfBounds,
  stringsOfNodes,
} from '../adb/selectors.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import {
  clearText,
  collectScroll,
  findWithScroll,
  hideKeyboard,
  openRoute,
  scrollToTop,
  sleep,
  tapSelector,
  typeText,
  waitFor,
} from '../adb/actions.mjs';
import { captureLogcat, findRuntimeErrorLines } from '../adb/logs.mjs';

const EXPO_URL = process.env.EXPO_URL || DEFAULT_EXPO_URL;
const PART = process.argv.find((arg) => arg.startsWith('--part='))?.split('=')[1] || 'core';

// Segmen logcat dari proses Expo Go yang ditutup sebelum akhir run (mis. ganti font scale).
const runtimeSegments = [];

async function captureRuntimeSegment(device, evidence, sinceTime, label) {
  const pid = device.getPid();
  if (!pid) return;
  const raw = device.logcatSince(sinceTime, pid);
  const saved = evidence.log(`auth-runtime-${label}.txt`, raw);
  const errorLines = findRuntimeErrorLines(raw);
  runtimeSegments.push({ label, pid, relativePath: saved.relativePath, errorLines });
}

// Akun development in-memory (mobile/src/platform/memoryAuth.ts). Bukan kredensial produksi.
const DEV_EMAIL = 'dev@manxtask.local';
const DEV_PASSWORD = 'dev-password';
const NEW_EMAIL = 'uji.e2e@manxtask.test';
const NEW_PASSWORD = 'uji12345';
const NEW_NAME = 'Pengguna Uji';

function hasText(strings, expected) {
  return strings.some((value) => value === expected);
}

function hasSubstring(strings, expected) {
  return strings.some((value) => value.includes(expected));
}

function checkTexts(checks, id, name, strings, { exact = [], substrings = [], absent = [] } = {}) {
  return checks.check(
    id,
    name,
    { expected: [...exact, ...substrings, ...absent.map((v) => `TIDAK: ${v}`)].join(' | ') },
    () => {
      const missing = [];
      for (const item of exact) if (!hasText(strings, item)) missing.push(`exact:${item}`);
      for (const item of substrings) if (!hasSubstring(strings, item)) missing.push(`substring:${item}`);
      for (const item of absent) if (hasSubstring(strings, item)) missing.push(`masih ada:${item}`);
      return {
        pass: missing.length === 0,
        actual: missing.length === 0 ? 'Semua kondisi teks terpenuhi' : `Gagal: ${missing.join(' ; ')}`,
      };
    },
  );
}

async function dumpStrings(device) {
  return stringsOfNodes(device.dumpHierarchy().nodes);
}

async function coldLaunchToLoginOrBeranda(device) {
  device.forceStopExpo();
  await sleep(1500);
  device.launchExpo(EXPO_URL);
  const deadline = Date.now() + 60000;
  for (;;) {
    try {
      const nodes = device.dumpHierarchy().nodes;
      if (
        nodes.some((node) => node.resourceId === 'login-email') ||
        nodes.some((node) => node.contentDesc === 'Beranda')
      ) {
        return nodes;
      }
    } catch {
      // lanjut polling
    }
    if (Date.now() > deadline) throw new Error('Timeout menunggu layar login/Beranda');
    await sleep(1000);
  }
}

async function launchLoginScreen(device, label) {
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

async function clearAndType(device, testId, value, { maxScrolls = 12 } = {}) {
  await tapSelector(device, { id: testId }, {
    direction: 'down',
    maxScrolls,
    label: `input ${testId}`,
    settle: 300,
  });
  await clearText(device, 40);
  await typeText(device, value);
  await hideKeyboard(device);
}

async function submitLogin(device, { maxScrolls = 12 } = {}) {
  await tapSelector(device, { id: 'login-submit' }, {
    direction: 'down',
    maxScrolls,
    label: 'tombol Masuk',
    settle: 600,
  });
}

async function loginExpectBeranda(device, email, password) {
  await clearAndType(device, 'login-email', email);
  await clearAndType(device, 'login-password', password);
  await submitLogin(device);
  await waitFor(device, { desc: 'Beranda' }, {
    timeout: 30000,
    label: 'Beranda setelah login',
  });
  await sleep(700);
}

async function logoutFromSettings(device, confirm = true) {
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 15000, label: 'Pengaturan' });
  await scrollToTop(device, { maxScrolls: 20 });
  await tapSelector(device, { id: 'logout-button' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'tombol Keluar',
    settle: 600,
  });
  await waitFor(device, { textIncludes: 'Keluar dari akun?' }, {
    timeout: 8000,
    label: 'dialog konfirmasi logout',
  });
  if (confirm) {
    await tapSelector(device, { text: 'Keluar', caseInsensitive: true }, {
      direction: 'none',
      label: 'konfirmasi Keluar',
      settle: 800,
    });
    await waitFor(device, { id: 'login-email' }, { timeout: 15000, label: 'login setelah logout' });
  }
}

async function loadChartFixtureViaSettings(device) {
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 15000, label: 'Pengaturan' });
  await tapSelector(device, { desc: 'Muat fixture grafik M4C (dev)' }, {
    direction: 'down',
    maxScrolls: 20,
    label: 'tombol Muat fixture grafik M4C (dev)',
  });
  await waitFor(device, { text: 'MUAT FIXTURE GRAFIK' }, { timeout: 8000, label: 'dialog fixture' });
  await tapSelector(device, { text: 'MUAT FIXTURE GRAFIK' }, {
    direction: 'none',
    label: 'tombol MUAT FIXTURE GRAFIK',
    settle: 600,
  });
  await sleep(1800);
}

async function runCore({ device, evidence, checks, info }) {
  // AUTH-01: initial state belum masuk.
  await coldLaunchToLoginOrBeranda(device);
  await waitFor(device, { id: 'login-email' }, { timeout: 30000, label: 'login-email' });
  const loginDump = evidence.hierarchy(device, 'auth-login-dark.xml');
  const loginStrings = stringsOfNodes(loginDump.nodes);
  checks.check(
    'AUTH-01',
    'Initial auth state: belum masuk, layar login tampil (tidak auto-login)',
    { expected: 'login-email tampil, tab Beranda tidak ada' },
    () => {
      const hasEmail = Boolean(find(loginDump.nodes, { id: 'login-email' }));
      const hasBeranda = loginDump.nodes.some((node) => node.contentDesc === 'Beranda');
      return {
        pass: hasEmail && !hasBeranda,
        actual: `login-email=${hasEmail}, Beranda tab=${hasBeranda}`,
      };
    },
  );
  checkTexts(checks, 'AUTH-01b', 'Teks layar login lengkap', loginStrings, {
    exact: ['Masuk ke akunmu', 'Email', 'Kata sandi'],
    substrings: ['Tugas, jadwal, dan keuangan tersimpan per akun di perangkat ini.'],
  });
  const loginShot = evidence.screenshot(device, 'auth-login-dark.png');

  // AUTH-02: logo resmi tampil dengan aspect ratio 1:1 dan ukuran 104 dp (208 px @320dpi).
  const density = info.screen.density || 320;
  const expectedLogoPx = Math.round((104 * density) / 160);
  checks.check(
    'AUTH-02',
    'Logo resmi ManxTask tampil di layar login',
    { expected: `brand-logo dan brand-logo-image ${expectedLogoPx}x${expectedLogoPx} px (rasio 1:1)` },
    () => {
      const wrapper = find(loginDump.nodes, { id: 'brand-logo' });
      const image = find(loginDump.nodes, { id: 'brand-logo-image' });
      const ratio = image ? image.bounds.width / image.bounds.height : 0;
      return {
        pass:
          Boolean(wrapper) &&
          Boolean(image) &&
          Math.abs(image.bounds.width - expectedLogoPx) <= 1 &&
          Math.abs(image.bounds.height - expectedLogoPx) <= 1 &&
          Math.abs(ratio - 1) < 0.02,
        actual: image
          ? `brand-logo=${Boolean(wrapper)}, image ${image.bounds.width}x${image.bounds.height} px, ratio=${ratio.toFixed(3)}`
          : 'brand-logo-image tidak ditemukan',
      };
    },
  );

  // AUTH-02b: keyboard behavior - fokus input meminta keyboard dan dapat ditutup kembali.
  await tapSelector(device, { id: 'login-email' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'input login-email untuk cek keyboard',
    settle: 500,
  });
  const imeShown = /mInputShown=true/.test(
    device.shell('dumpsys input_method', { allowFailure: true }),
  );
  const emailWhileFocused = find(device.dumpHierarchy().nodes, { id: 'login-email' });
  await hideKeyboard(device);
  const imeHidden = !/mInputShown=true/.test(
    device.shell('dumpsys input_method', { allowFailure: true }),
  );
  checks.check(
    'AUTH-02b',
    'Keyboard behavior: fokus input meminta keyboard, keyboard dapat ditutup, field tetap terlihat',
    {
      expected:
        'mInputShown=true saat fokus, mInputShown=false setelah ditutup, login-email tetap ditemukan',
    },
    () => ({
      pass: imeShown && imeHidden && Boolean(emailWhileFocused),
      actual: `imeShown=${imeShown}, imeHidden=${imeHidden}, login-email=${Boolean(emailWhileFocused)}`,
    }),
  );
  await scrollToTop(device, { maxScrolls: 10 });

  // AUTH-03: validasi input login.
  await submitLogin(device);
  await sleep(500);
  let strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-03', 'Validasi login kosong', strings, {
    exact: ['Email perlu diisi.', 'Kata sandi perlu diisi.'],
  });

  await clearAndType(device, 'login-email', 'bukan-email');
  await clearAndType(device, 'login-password', '123');
  await submitLogin(device);
  await sleep(500);
  strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-03b', 'Validasi format email dan panjang kata sandi', strings, {
    exact: ['Format email belum benar.', 'Kata sandi minimal 6 karakter.'],
  });

  // AUTH-04: toggle tampil/sembunyikan kata sandi.
  await tapSelector(device, { desc: 'Tampilkan kata sandi' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'tombol Tampilkan kata sandi',
    settle: 400,
  });
  await tapSelector(device, { desc: 'Sembunyikan kata sandi' }, {
    direction: 'none',
    label: 'tombol Sembunyikan kata sandi',
    settle: 400,
  });
  strings = await dumpStrings(device);
  checks.check(
    'AUTH-04',
    'Toggle tampil/sembunyikan kata sandi berfungsi',
    { expected: 'Tampilkan -> Sembunyikan -> Tampilkan (kembali ke state awal)' },
    () => ({
      pass: hasSubstring(strings, 'Tampilkan kata sandi'),
      actual: hasSubstring(strings, 'Tampilkan kata sandi')
        ? 'Toggle berhasil bolak-balik dan kembali ke state awal'
        : 'State toggle akhir tidak sesuai',
    }),
  );

  // AUTH-05: kredensial salah menampilkan error yang bisa ditindaklanjuti.
  await clearAndType(device, 'login-email', DEV_EMAIL);
  await clearAndType(device, 'login-password', 'salah123');
  await submitLogin(device);
  await waitFor(device, { textIncludes: 'Email atau kata sandi salah.' }, {
    timeout: 8000,
    label: 'error kredensial salah',
  });
  strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-05', 'Login dengan kata sandi salah ditolak', strings, {
    exact: ['Belum berhasil masuk'],
    substrings: ['Email atau kata sandi salah.'],
  });

  // AUTH-06: login akun development berhasil -> Beranda (guard redirect).
  await clearAndType(device, 'login-password', DEV_PASSWORD);
  await submitLogin(device);
  await waitFor(device, { desc: 'Beranda' }, { timeout: 30000, label: 'Beranda setelah login dev' });
  await sleep(700);
  strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-06', 'Login akun development berhasil dan masuk Beranda', strings, {
    exact: ['Ringkasan keuangan'],
    substrings: ['Pengguna Development', 'Ringkasan keuangan Desember 2026. Saldo total Rp0.'],
  });
  const berandaShot = evidence.screenshot(device, 'auth-beranda-after-login.png');

  // AUTH-07: dev fixture data dimuat dan terlihat di Keuangan (untuk uji isolasi akun).
  await loadChartFixtureViaSettings(device);
  openRoute(device, EXPO_URL, '/money');
  await waitFor(device, { text: 'Total saldo saat ini' }, { timeout: 15000, label: 'layar Keuangan' });
  await sleep(500);
  const moneyDump = evidence.hierarchy(device, 'auth-money-dev.xml');
  checkTexts(checks, 'AUTH-07', 'Data dev dimuat sebelum logout (Rp900.000)', stringsOfNodes(moneyDump.nodes), {
    exact: ['Rp900.000', 'Cash Rp105.000', 'Cashless Rp795.000'],
  });

  // AUTH-08: logout confirmation - Batal tetap di Pengaturan.
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 15000, label: 'Pengaturan' });
  await scrollToTop(device, { maxScrolls: 20 });
  await tapSelector(device, { id: 'logout-button' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'tombol Keluar',
    settle: 500,
  });
  await waitFor(device, { textIncludes: 'Keluar dari akun?' }, { timeout: 8000, label: 'dialog logout' });
  await tapSelector(device, { text: 'Batal', caseInsensitive: true }, {
    direction: 'none',
    label: 'Batal logout',
    settle: 500,
  });
  strings = await dumpStrings(device);
  checks.check(
    'AUTH-08',
    'Logout confirmation: Batal mempertahankan sesi',
    { expected: 'tetap di Profil dan pengaturan, tidak ada login-email' },
    () => ({
      pass: hasText(strings, 'Profil dan pengaturan') && !find(device.dumpHierarchy().nodes, { id: 'login-email' }),
      actual: `settings tampil, login-email tidak tampil`,
    }),
  );

  // AUTH-09: logout confirm -> kembali ke login, state ter-scope dibersihkan.
  await tapSelector(device, { id: 'logout-button' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'tombol Keluar (kedua)',
    settle: 500,
  });
  await waitFor(device, { textIncludes: 'Keluar dari akun?' }, { timeout: 8000, label: 'dialog logout 2' });
  await tapSelector(device, { text: 'Keluar', caseInsensitive: true }, {
    direction: 'none',
    label: 'konfirmasi Keluar',
    settle: 800,
  });
  await waitFor(device, { id: 'login-email' }, { timeout: 15000, label: 'login setelah logout' });
  await sleep(500);
  const afterLogoutNodes = device.dumpHierarchy().nodes;
  checks.check(
    'AUTH-09',
    'Logout confirmation: Keluar mengakhiri sesi dan kembali ke login',
    { expected: 'login-email tampil, tab Beranda tidak ada' },
    () => ({
      pass:
        Boolean(find(afterLogoutNodes, { id: 'login-email' })) &&
        !afterLogoutNodes.some((node) => node.contentDesc === 'Beranda'),
      actual: `login-email=${Boolean(find(afterLogoutNodes, { id: 'login-email' }))}, Beranda tab=${afterLogoutNodes.some((node) => node.contentDesc === 'Beranda')}`,
    }),
  );
  const afterLogoutShot = evidence.screenshot(device, 'auth-login-after-logout.png');

  // AUTH-10: protected deep link saat belum login tidak melewati guard.
  openRoute(device, EXPO_URL, '/report?period=2026-11');
  await sleep(1500);
  await waitFor(device, { id: 'login-email' }, { timeout: 15000, label: 'login setelah deep link protected' });
  await sleep(500);
  strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-10', 'Protected deep link diarahkan ke login saat belum masuk', strings, {
    substrings: ['Masuk ke akunmu'],
    absent: ['Grafik aktivitas keuangan'],
  });

  // AUTH-11: register validation + akun baru terisolasi dari data dev.
  await tapSelector(device, { id: 'login-register-link' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'tautan Buat akun',
    settle: 600,
  });
  await waitFor(device, { id: 'register-email' }, { timeout: 15000, label: 'form register' });
  await sleep(400);
  const registerDump = evidence.hierarchy(device, 'auth-register.xml');
  checkTexts(checks, 'AUTH-11a', 'Form register tampil dengan logo', stringsOfNodes(registerDump.nodes), {
    exact: ['Buat akun', 'Email', 'Kata sandi'],
    substrings: ['Nama panggilan (opsional)'],
  });
  checks.check(
    'AUTH-11b',
    'Logo tampil di form register',
    { expected: 'brand-logo-image ada' },
    () => ({
      pass: Boolean(find(registerDump.nodes, { id: 'brand-logo-image' })),
      actual: `brand-logo-image=${Boolean(find(registerDump.nodes, { id: 'brand-logo-image' }))}`,
    }),
  );
  const registerShot = evidence.screenshot(device, 'auth-register.png');

  await tapSelector(device, { id: 'register-submit' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'tombol Buat akun (kosong)',
    settle: 500,
  });
  await sleep(400);
  strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-11c', 'Validasi register kosong', strings, {
    exact: ['Email perlu diisi.', 'Kata sandi perlu diisi.'],
  });

  await clearAndType(device, 'register-name', NEW_NAME);
  await clearAndType(device, 'register-email', NEW_EMAIL);
  await clearAndType(device, 'register-password', NEW_PASSWORD);
  await tapSelector(device, { id: 'register-submit' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'tombol Buat akun',
    settle: 600,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 30000, label: 'Beranda setelah register' });
  await sleep(700);
  strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-11d', 'Register berhasil membuat akun baru tanpa data dev', strings, {
    substrings: ['Pengguna Uji', 'Ringkasan keuangan Desember 2026. Saldo total Rp0.'],
  });
  const newAccountShot = evidence.screenshot(device, 'auth-beranda-akun-baru.png');

  openRoute(device, EXPO_URL, '/money');
  await waitFor(device, { text: 'Total saldo saat ini' }, { timeout: 15000, label: 'layar Keuangan akun baru' });
  await sleep(500);
  const newMoneyStrings = await dumpStrings(device);
  checks.check(
    'AUTH-11e',
    'Akun baru tidak melihat saldo/data akun dev (ownership isolation)',
    { expected: 'tidak ada Rp900.000; saldo Rp0' },
    () => ({
      pass: !hasSubstring(newMoneyStrings, 'Rp900.000') && hasSubstring(newMoneyStrings, 'Rp0'),
      actual: `Rp900.000 ada=${hasSubstring(newMoneyStrings, 'Rp900.000')}, header Rp0 ada=${hasSubstring(newMoneyStrings, 'Rp0')}`,
    }),
  );

  // AUTH-12: logout akun baru lalu login dev lagi -> data dev tetap milik dev.
  await logoutFromSettings(device, true);
  await clearAndType(device, 'login-email', DEV_EMAIL);
  await clearAndType(device, 'login-password', DEV_PASSWORD);
  await submitLogin(device);
  await waitFor(device, { desc: 'Beranda' }, { timeout: 30000, label: 'Beranda dev kedua' });
  await sleep(700);
  strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-12', 'Login ulang dev tetap melihat data dev sendiri (Rp900.000)', strings, {
    substrings: ['Pengguna Development', 'Ringkasan keuangan Desember 2026. Saldo total Rp900.000.'],
  });

  // AUTH-13: simulasi sesi berakhir -> layar login dengan feedback.
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 15000, label: 'Pengaturan' });
  await tapSelector(device, { id: 'simulate-session-expiry' }, {
    direction: 'down',
    maxScrolls: 24,
    label: 'tombol Simulasikan sesi berakhir',
    settle: 600,
  });
  await waitFor(device, { id: 'login-email' }, { timeout: 15000, label: 'login setelah sesi berakhir' });
  await sleep(500);
  strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-13', 'Sesi berakhir menampilkan feedback di layar login', strings, {
    exact: ['Sesi berakhir'],
    substrings: ['Sesi sebelumnya sudah tidak aktif. Silakan masuk kembali untuk melanjutkan.'],
  });
  const sessionExpiredShot = evidence.screenshot(device, 'auth-session-expired.png');

  await tapSelector(device, { desc: 'Tutup' }, {
    direction: 'none',
    label: 'tutup banner sesi berakhir',
    settle: 400,
  });
  strings = await dumpStrings(device);
  checks.check(
    'AUTH-13b',
    'Banner sesi berakhir dapat ditutup',
    { expected: 'teks Sesi berakhir tidak tampil setelah Tutup' },
    () => ({ pass: !hasSubstring(strings, 'Sesi berakhir'), actual: 'Banner ditutup' }),
  );

  return { loginShot, berandaShot, afterLogoutShot, registerShot, newAccountShot, sessionExpiredShot };
}

async function runBranding({ device, evidence, checks, info, logcatStart }) {
  const density = info.screen.density || 320;
  const expectedLogoPx = Math.round((104 * density) / 160);
  const initialFontScale = device.getFontScale();
  const initialScreen = device.getScreen({ refresh: true });

  // AUTH-14: forgot password flow.
  await coldLaunchToLoginOrBeranda(device);
  await waitFor(device, { id: 'login-email' }, { timeout: 30000, label: 'login-email' });
  await tapSelector(device, { id: 'login-forgot-link' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'tautan Lupa kata sandi',
    settle: 600,
  });
  await waitFor(device, { id: 'forgot-email' }, { timeout: 15000, label: 'form forgot password' });
  await sleep(400);
  const forgotDump = evidence.hierarchy(device, 'auth-forgot.xml');
  checkTexts(checks, 'AUTH-14a', 'Form lupa kata sandi tampil dengan logo', stringsOfNodes(forgotDump.nodes), {
    exact: ['Lupa kata sandi', 'Email'],
    substrings: ['Masukkan email akun untuk meminta pemulihan kata sandi.'],
  });
  checks.check(
    'AUTH-14b',
    'Logo mark tampil di form lupa kata sandi',
    { expected: 'brand-logo-image ada' },
    () => ({
      pass: Boolean(find(forgotDump.nodes, { id: 'brand-logo-image' })),
      actual: `brand-logo-image=${Boolean(find(forgotDump.nodes, { id: 'brand-logo-image' }))}`,
    }),
  );
  const forgotShot = evidence.screenshot(device, 'auth-forgot.png');

  await tapSelector(device, { id: 'forgot-submit' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'tombol kirim pemulihan (kosong)',
    settle: 500,
  });
  await sleep(400);
  let strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-14c', 'Validasi email kosong pada lupa kata sandi', strings, {
    exact: ['Email perlu diisi.'],
  });

  await clearAndType(device, 'forgot-email', DEV_EMAIL);
  await tapSelector(device, { id: 'forgot-submit' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'tombol kirim pemulihan',
    settle: 600,
  });
  await waitFor(device, { text: 'Permintaan dicatat' }, { timeout: 10000, label: 'status permintaan' });
  await sleep(400);
  strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-14d', 'Permintaan pemulihan memberi feedback jujur (tidak mengklaim email terkirim)', strings, {
    exact: ['Permintaan dicatat'],
    substrings: [
      'Permintaan pemulihan untuk dev@manxtask.local',
      'Email pemulihan belum dikirim',
    ],
  });
  const forgotSentShot = evidence.screenshot(device, 'auth-forgot-sent.png');
  await tapSelector(device, { id: 'forgot-back-link' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'kembali ke masuk',
    settle: 600,
  });
  await waitFor(device, { id: 'login-email' }, { timeout: 15000, label: 'login setelah kembali' });

  // AUTH-15: light mode branding. Login -> set Terang -> logout -> screenshot login light.
  await loginExpectBeranda(device, DEV_EMAIL, DEV_PASSWORD);
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 15000, label: 'Pengaturan' });
  await scrollToTop(device, { maxScrolls: 20 });
  await tapSelector(device, { desc: 'Terang' }, {
    direction: 'none',
    label: 'tema Terang',
    settle: 600,
  });
  await sleep(500);
  strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-15a', 'Tema Light dapat diaktifkan', strings, {
    substrings: ['Tema aktif: light (preferensi: light)'],
  });
  await logoutFromSettings(device, true);
  await sleep(600);
  const lightDump = evidence.hierarchy(device, 'auth-login-light.xml');
  checkTexts(checks, 'AUTH-15b', 'Layar login light mode tetap tampil dengan logo', stringsOfNodes(lightDump.nodes), {
    exact: ['Masuk ke akunmu'],
    substrings: ['Logo ManxTask'],
  });
  const lightShot = evidence.screenshot(device, 'auth-login-light.png');

  // Pulihkan tema ke Ikuti sistem dan logout.
  await loginExpectBeranda(device, DEV_EMAIL, DEV_PASSWORD);
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 15000, label: 'Pengaturan' });
  await scrollToTop(device, { maxScrolls: 20 });
  await tapSelector(device, { desc: 'Ikuti sistem' }, {
    direction: 'none',
    label: 'tema Ikuti sistem',
    settle: 600,
  });
  await sleep(400);
  strings = await dumpStrings(device);
  checkTexts(checks, 'AUTH-15c', 'Tema dikembalikan ke Ikuti sistem', strings, {
    substrings: ['preferensi: system'],
  });
  await logoutFromSettings(device, true);

  // AUTH-16: font scaling pada layar login (1.3, 1.6, 2.0): logo tidak berubah ukuran,
  // tidak ada overflow horizontal, tombol Masuk tetap dapat dicapai dengan scroll.
  try {
    for (const scale of [
      { value: '1.3', tag: '130' },
      { value: '1.6', tag: '160' },
      { value: '2.0', tag: '200' },
    ]) {
      await captureRuntimeSegment(device, evidence, logcatStart, `sebelum-font-${scale.tag}`);
      device.forceStopExpo();
      await sleep(1200);
      device.setFontScale(scale.value);
      await sleep(500);
      await launchLoginScreen(device, `layar login font ${scale.value}`);
      await sleep(500);
      await scrollToTop(device, { maxScrolls: 20 });
      const topDump = evidence.hierarchy(device, `auth-login-font-${scale.tag}-top.xml`);
      const topHasLogo = Boolean(find(topDump.nodes, { id: 'brand-logo-image' }));
      evidence.screenshot(device, `auth-login-font-${scale.tag}.png`);
      const collected = await collectScroll(device, evidence, {
        prefix: `auth-login-font-${scale.tag}`,
        maxScrolls: 10,
      });
      const stringsNow = collected.strings;
      const allNodes = collected.snapshots.flatMap((snapshot) => snapshot.nodes);
      const image = find(allNodes, { id: 'brand-logo-image' });
      const overflow = collected.snapshots.flatMap((snapshot) =>
        findOutOfBounds(snapshot.nodes, info.screen.width),
      );
      const submit = allNodes.find((node) => node.resourceId === 'login-submit') || null;
      const email = allNodes.find((node) => node.resourceId === 'login-email') || null;
      checks.check(
        `AUTH-16-${scale.tag}`,
        `Font scale ${scale.value}: logo tetap proporsional, tanpa overflow, form login dapat dicapai`,
        { expected: `logo ${expectedLogoPx}x${expectedLogoPx} px, 0 node overflow, login-email dan login-submit ditemukan` },
        () => ({
          pass:
            topHasLogo &&
            Boolean(image) &&
            Math.abs(image.bounds.width - expectedLogoPx) <= 1 &&
            Math.abs(image.bounds.height - expectedLogoPx) <= 1 &&
            overflow.length === 0 &&
            Boolean(submit) &&
            Boolean(email),
          actual: image
            ? `logo ${image.bounds.width}x${image.bounds.height} px, overflow=${overflow.length}, email=${Boolean(email)}, submit=${Boolean(submit)}, teks Masuk ke akunmu=${hasText(stringsNow, 'Masuk ke akunmu')}`
            : 'logo tidak ditemukan',
        }),
      );

      // AUTH-16-<scale>-TAB: setelah login, label tab Beranda harus tetap satu baris.
      await scrollToTop(device, { maxScrolls: 20 });
      await clearAndType(device, 'login-email', DEV_EMAIL);
      await clearAndType(device, 'login-password', DEV_PASSWORD);
      await submitLogin(device);
      await waitFor(device, { desc: 'Beranda' }, {
        timeout: 30000,
        label: `tab Beranda font ${scale.value}`,
      });
      await sleep(700);
      const berandaDump = evidence.hierarchy(device, `auth-beranda-font-${scale.tag}.xml`);
      const tabLabel = berandaDump.nodes.find((node) => node.text === 'Beranda') || null;
      const tabItem = berandaDump.nodes.find((node) => node.contentDesc === 'Beranda') || null;
      const tabOverflow = findOutOfBounds(berandaDump.nodes, info.screen.width);
      const singleLineHeightPx = 16 * Number(scale.value) * (density / 160) * 1.35;
      checks.check(
        `AUTH-16-${scale.tag}-TAB`,
        `Font scale ${scale.value}: label tab Beranda tetap satu baris`,
        {
          expected: `node text "Beranda" ada, tinggi <= ${singleLineHeightPx.toFixed(1)} px (satu baris labelSm), 0 node overflow`,
        },
        () => ({
          pass:
            Boolean(tabLabel) &&
            Boolean(tabItem) &&
            tabLabel.bounds.height <= singleLineHeightPx &&
            tabOverflow.length === 0,
          actual: tabLabel
            ? `label ${tabLabel.bounds.width}x${tabLabel.bounds.height} px (batas satu baris ${singleLineHeightPx.toFixed(1)} px), tab item ${tabItem ? `${tabItem.bounds.width}x${tabItem.bounds.height} px` : 'tidak ditemukan'}, overflow=${tabOverflow.length}`
            : 'label Beranda tidak ditemukan',
        }),
      );
      if (scale.tag === '200') {
        evidence.screenshot(device, 'auth-beranda-font-200.png');
      }
    }
  } finally {
    // Pulihkan font scale ke nilai awal.
    await captureRuntimeSegment(device, evidence, logcatStart, 'sebelum-restore-font');
    device.forceStopExpo();
    await sleep(1200);
    device.setFontScale(initialFontScale);
    await sleep(500);
  }

  // AUTH-17: lebar 450 dp (720 px @ density 256) - logo proporsional, tanpa overflow, form dapat dicapai.
  const density450 = Math.round((initialScreen.width * 160) / 450);
  try {
    device.forceStopExpo();
    await sleep(1200);
    device.shell(`wm density ${density450}`);
    await sleep(1200);
    await launchLoginScreen(device, 'layar login 450 dp');
    await waitFor(device, { id: 'login-email' }, { timeout: 15000, label: 'login-email 450 dp' });
    await sleep(500);
    await scrollToTop(device, { maxScrolls: 20 });
    const screen450 = device.getScreen({ refresh: true });
    const expectedLogo450 = Math.round((104 * screen450.density) / 160);
    evidence.screenshot(device, 'auth-login-450dp.png');
    const collected450 = await collectScroll(device, evidence, {
      prefix: 'auth-login-450dp',
      maxScrolls: 6,
    });
    const nodes450 = collected450.snapshots.flatMap((snapshot) => snapshot.nodes);
    const image450 = find(nodes450, { id: 'brand-logo-image' });
    const email450 = find(nodes450, { id: 'login-email' });
    const submit450 = find(nodes450, { id: 'login-submit' });
    const overflow450 = collected450.snapshots.flatMap((snapshot) =>
      findOutOfBounds(snapshot.nodes, screen450.width),
    );
    checks.check(
      'AUTH-17-450',
      'Lebar 450 dp: logo proporsional, tanpa overflow, form login dapat dicapai',
      {
        expected: `density ${density450} (~450 dp), logo ${expectedLogo450}x${expectedLogo450} px, 0 node overflow, login-email dan login-submit ditemukan`,
      },
      () => ({
        pass:
          screen450.density === density450 &&
          Boolean(image450) &&
          Math.abs(image450.bounds.width - expectedLogo450) <= 1 &&
          Math.abs(image450.bounds.height - expectedLogo450) <= 1 &&
          overflow450.length === 0 &&
          Boolean(email450) &&
          Boolean(submit450),
        actual: image450
          ? `density ${screen450.density} (${(screen450.width / (screen450.density / 160)).toFixed(0)} dp), logo ${image450.bounds.width}x${image450.bounds.height} px, overflow=${overflow450.length}, email=${Boolean(email450)}, submit=${Boolean(submit450)}`
          : 'logo 450 dp tidak ditemukan',
      }),
    );
  } finally {
    await captureRuntimeSegment(device, evidence, logcatStart, 'sebelum-restore-density');
    if (initialScreen.overrideDensity === null) device.shell('wm density reset');
    else device.shell(`wm density ${initialScreen.overrideDensity}`);
    await sleep(1500);
  }

  const finalScreen = device.getScreen({ refresh: true });
  const finalFontScale = device.getFontScale();
  checks.check(
    'ENV-RESTORE-AUTH',
    'Font scale dan density dipulihkan ke nilai awal setelah auth E2E',
    {
      expected: `font_scale ${initialFontScale}, density ${initialScreen.density} (override ${initialScreen.overrideDensity ?? 'null'})`,
    },
    () => ({
      pass:
        String(finalFontScale) === String(initialFontScale) &&
        finalScreen.density === initialScreen.density &&
        (finalScreen.overrideDensity ?? null) === (initialScreen.overrideDensity ?? null),
      actual: `font_scale ${finalFontScale}, density ${finalScreen.density} (override ${finalScreen.overrideDensity ?? null})`,
    }),
  );

  return { forgotShot, forgotSentShot, lightShot };
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'auth',
    command: process.argv.join(' '),
  });
  try {
  const info = device.deviceInfo();
  const evidence = createEvidence(`auth-${PART}`, { deviceType: info.deviceType });
  const checks = createCheckList();
  const logcatStart = device.logcatNow();

  console.log('=== M5 AUTHENTICATION E2E ===');
  console.log(`Run ID : ${evidence.runId}`);
  console.log(`Git    : ${evidence.gitHead} (dirty=${evidence.git.dirty}, diffSha256=${evidence.git.diffSha256.slice(0, 16)}...)`);
  console.log(`Device : ${info.deviceType} | ${info.manufacturer} ${info.model}, Android ${info.androidRelease} (SDK ${info.sdk}), ABI ${info.abi}, ${info.resolution} @ ${info.density} dpi`);
  console.log(`Serial : ${device.serial}`);
  console.log(`Part   : ${PART}`);

  let failure = null;
  try {
    if (PART === 'branding') {
      await runBranding({ device, evidence, checks, info, logcatStart });
    } else {
      await runCore({ device, evidence, checks, info });
    }
  } catch (error) {
    failure = error;
    console.error(`FLOW_ERROR: ${error?.stack || error}`);
  }

  const pid = device.getPid();
  const logcat = captureLogcat(device, evidence, `auth-${PART}-logcat.txt`, logcatStart, pid);
  const segmentErrors = runtimeSegments.flatMap((segment) => segment.errorLines);
  const runtimeErrors = [...segmentErrors, ...logcat.errorLines];
  const runtimeEvidence = [
    ...runtimeSegments.map((segment) => segment.relativePath),
    logcat.relativePath,
  ];
  checks.check(
    'RT-01-RUNTIME',
    'Runtime error logcat kosong',
    { expected: '0 baris FATAL EXCEPTION / ReactNativeJS Error', evidence: runtimeEvidence },
    () => ({
      pass: runtimeErrors.length === 0,
      actual:
        runtimeErrors.length === 0
          ? `0 error pada ${runtimeSegments.length} segmen proses + PID ${pid} sejak ${logcatStart}`
          : `${runtimeErrors.length} baris error: ${runtimeErrors.slice(0, 5).join(' || ')}`,
    }),
  );

  const finishedAt = new Date().toISOString();
  const summary = summarize(checks.checks);
  const report = {
    flow: 'auth',
    part: PART,
    runId: evidence.runId,
    deviceType: info.deviceType,
    emulator: info.emulator,
    gitHead: evidence.gitHead,
    git: evidence.git,
    startedAt,
    finishedAt,
    expoUrl: EXPO_URL,
    device: info,
    summary,
    checks: checks.checks,
    screenshots: evidence.screenshots,
    runtimeErrors,
    runtimeLogSegments: runtimeSegments.map((segment) => ({
      label: segment.label,
      pid: segment.pid,
      evidence: segment.relativePath,
      errorLines: segment.errorLines.length,
    })),
    logcatStart,
    logcatPid: pid,
    error: failure ? String(failure?.stack || failure) : null,
  };
  const reportName = `auth-${PART}-${evidence.runId}.json`;
  report.reportFile = `.scratch/adb-qa/reports/${reportName}`;
  const reportFile = evidence.writeReport(reportName, report);

  for (const check of checks.checks) {
    console.log(`[${check.status}] ${check.id} ${check.name}`);
    console.log(`        expected: ${check.expected}`);
    console.log(`        actual  : ${check.actual}`);
    if (check.evidence?.length) console.log(`        evidence: ${check.evidence.join(', ')}`);
  }
  console.log(`SUMMARY: ${summary.PASS} PASS, ${summary.FAIL} FAIL, ${summary['NOT VERIFIED']} NOT VERIFIED`);
  console.log(`REPORT: ${reportFile.path}`);
  console.log(`RUNTIME_ERRORS: ${runtimeErrors.length}`);

  if (failure) {
    console.error(`FAILED: ${failure.message}`);
    process.exitCode = 1;
    return;
  }
  process.exitCode = summary.FAIL > 0 ? 1 : 0;
  } finally {
    deviceLock.release();
  }
}

main().catch((error) => {
  console.error('AUTH_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
