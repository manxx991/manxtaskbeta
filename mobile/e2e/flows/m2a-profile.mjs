#!/usr/bin/env node
// Targeted E2E Phase 6B M2-A: Profile setup S-23 dan device-scoped theme preference.
//
// Jalankan:
//   node mobile/e2e/flows/m2a-profile.mjs --part=setup --serial=127.0.0.1:16384
//   node mobile/e2e/flows/m2a-profile.mjs --part=responsive --serial=127.0.0.1:16384

import { createDevice, DEFAULT_EXPO_URL } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import { find, findOutOfBounds, stringsOfNodes } from '../adb/selectors.mjs';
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
const PART = process.argv.find((arg) => arg.startsWith('--part='))?.split('=')[1] || 'setup';

const DEV_EMAIL = 'dev@manxtask.local';
const DEV_PASSWORD = 'dev-password';
const EDITED_DEV_NAME = 'Pengguna Development Edit';
const NEW_EMAIL = 'profil.e2e@manxtask.test';
const NEW_PASSWORD = 'uji12345';
const NEW_NAME = 'Pengguna Uji Profil';

const runtimeSegments = [];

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
    { expected: [...exact, ...substrings, ...absent.map((value) => `TIDAK: ${value}`)].join(' | ') },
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

async function captureRuntimeSegment(device, evidence, sinceTime, label) {
  const pid = device.getPid();
  if (!pid) return;
  const raw = device.logcatSince(sinceTime, pid);
  const saved = evidence.log(`m2a-runtime-${label}.txt`, raw);
  runtimeSegments.push({
    label,
    pid,
    relativePath: saved.relativePath,
    errorLines: findRuntimeErrorLines(raw),
  });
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

async function loginDevFromLoginScreen(device, label = 'login dev') {
  await waitFor(device, { text: 'Masuk ke akunmu' }, { timeout: 60000, label: `${label}: judul login` });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 20 });
  await clearAndType(device, 'login-email', DEV_EMAIL);
  await clearAndType(device, 'login-password', DEV_PASSWORD);
  await tapSelector(device, { id: 'login-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: `${label}: tombol masuk`,
    settle: 800,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 30000, label: `${label}: Beranda` });
  await sleep(700);
}

async function logoutFromSettings(device, label = 'logout') {
  await tapSelector(device, { id: 'logout-button' }, {
    direction: 'down',
    maxScrolls: 8,
    label: `${label}: tombol Keluar`,
    settle: 500,
  });
  await waitFor(device, { textIncludes: 'Keluar dari akun?' }, {
    timeout: 8000,
    label: `${label}: dialog konfirmasi`,
  });
  await tapSelector(device, { text: 'Keluar', caseInsensitive: true }, {
    direction: 'none',
    label: `${label}: konfirmasi Keluar`,
    settle: 800,
  });
  // Judul login selalu terlihat di atas, termasuk saat font 2.0 (field email bisa di bawah fold).
  await waitFor(device, { text: 'Masuk ke akunmu' }, { timeout: 15000, label: `${label}: login` });
}

async function openSettings(device, label = 'settings') {
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 20000, label });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 15 });
}

async function openEditProfile(device, label = 'edit profile') {
  await tapSelector(device, { id: 'edit-profile-button' }, {
    direction: 'down',
    maxScrolls: 8,
    label: `${label}: tombol Edit profil`,
    settle: 700,
  });
  await waitFor(device, { id: 'profile-name' }, { timeout: 15000, label: `${label}: form profil` });
  await sleep(400);
}

function radioChecked(nodes, testId) {
  const node = find(nodes, { id: testId });
  return { node, checked: Boolean(node && node.checked) };
}

async function runSetup({ device, evidence, checks, info }) {
  // PROFILE-01: deep link /profileSetup tanpa sesi harus diarahkan ke login.
  device.forceStopExpo();
  await sleep(1500);
  await launchLoginScreen(device, 'layar login awal');
  await waitFor(device, { id: 'login-email' }, { timeout: 15000, label: 'login-email awal' });
  openRoute(device, EXPO_URL, '/profileSetup');
  await sleep(1200);
  await waitFor(device, { id: 'login-email' }, { timeout: 15000, label: 'login setelah deep link profileSetup' });
  let nodes = device.dumpHierarchy().nodes;
  let strings = stringsOfNodes(nodes);
  checks.check(
    'PROFILE-01',
    'Protected route: deep link /profileSetup tanpa sesi diarahkan ke login',
    { expected: 'login-email tampil; form profile-name tidak tampil; teks Lengkapi profil awal tidak ada' },
    () => ({
      pass:
        Boolean(find(nodes, { id: 'login-email' })) &&
        !find(nodes, { id: 'profile-name' }) &&
        !hasSubstring(strings, 'Lengkapi profil awal'),
      actual: `login-email=${Boolean(find(nodes, { id: 'login-email' }))}, profile-name=${Boolean(find(nodes, { id: 'profile-name' }))}, lengkapi=${hasSubstring(strings, 'Lengkapi profil awal')}`,
    }),
  );

  // PROFILE-02: existing development account memiliki profil lengkap -> langsung Beranda.
  await loginDevFromLoginScreen(device, 'login dev awal');
  nodes = device.dumpHierarchy().nodes;
  strings = stringsOfNodes(nodes);
  checks.check(
    'PROFILE-02',
    'Existing complete profile: akun development langsung ke Beranda tanpa onboarding',
    { expected: 'sapaan Pengguna Development ada; tidak ada Lengkapi profil awal / profile-name' },
    () => ({
      pass:
        hasSubstring(strings, 'Pengguna Development') &&
        !hasSubstring(strings, 'Lengkapi profil awal') &&
        !find(nodes, { id: 'profile-name' }),
      actual: `greeting=${Boolean(strings.find((s) => s.includes('Pengguna Development')))}, lengkapi=${hasSubstring(strings, 'Lengkapi profil awal')}, profile-name=${Boolean(find(nodes, { id: 'profile-name' }))}`,
    }),
  );
  evidence.screenshot(device, 'm2a-beranda-dev.png');

  // PROFILE-03: Settings menampilkan nama, student type aktual, dan tombol Edit profil.
  await openSettings(device);
  nodes = device.dumpHierarchy().nodes;
  strings = stringsOfNodes(nodes);
  checkTexts(checks, 'PROFILE-03', 'Settings menampilkan nama, tipe profil, dan aksi Edit profil', strings, {
    exact: ['Profil dan pengaturan', 'Pengguna Development', 'Mahasiswa', 'Edit profil'],
    substrings: [
      'Tipe profil aktif: Mahasiswa.',
      'belum dikirim ke Firebase production',
    ],
  });
  checks.check(
    'PROFILE-03b',
    'Tombol Edit profil dan Keluar tersedia di Settings',
    { expected: 'edit-profile-button dan logout-button ada' },
    () => ({
      pass: Boolean(find(nodes, { id: 'edit-profile-button' })) && Boolean(find(nodes, { id: 'logout-button' })),
      actual: `edit=${Boolean(find(nodes, { id: 'edit-profile-button' }))}, logout=${Boolean(find(nodes, { id: 'logout-button' }))}`,
    }),
  );

  // PROFILE-04: Edit profile prefill dari akun aktif.
  await openEditProfile(device);
  nodes = device.dumpHierarchy().nodes;
  const nameNode = find(nodes, { id: 'profile-name' });
  const mahasiswa = radioChecked(nodes, 'profile-student-type-mahasiswa');
  const siswa = radioChecked(nodes, 'profile-student-type-siswa');
  checks.check(
    'PROFILE-04',
    'Edit profile memuat data akun aktif dan default Mahasiswa',
    { expected: "profile-name='Pengguna Development'; radio Mahasiswa checked; radio Siswa unchecked" },
    () => ({
      pass:
        Boolean(nameNode) &&
        nameNode.text === 'Pengguna Development' &&
        mahasiswa.checked &&
        !siswa.checked,
      actual: `name=${nameNode ? JSON.stringify(nameNode.text) : 'missing'}, mahasiswa=${mahasiswa.node ? mahasiswa.checked : 'missing'}, siswa=${siswa.node ? siswa.checked : 'missing'}`,
    }),
  );

  // PROFILE-05: validasi nama panggilan kosong.
  await tapSelector(device, { id: 'profile-name' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'input profile-name',
    settle: 300,
  });
  await clearText(device, 40);
  await hideKeyboard(device);
  await tapSelector(device, { id: 'profile-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Simpan profil (kosong)',
    settle: 500,
  });
  await scrollToTop(device, { maxScrolls: 15 });
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-05', 'Validasi nama panggilan kosong ditolak', strings, {
    exact: ['Nama panggilan perlu diisi'],
    absent: ['Ringkasan keuangan'],
  });

  // PROFILE-06: save failure -> error, draft tetap; retry -> berhasil, tanpa user ganda.
  await clearAndType(device, 'profile-name', EDITED_DEV_NAME);
  await tapSelector(device, { id: 'profile-student-type-siswa' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'pilihan tipe profil Siswa',
    settle: 300,
  });
  await tapSelector(device, { id: 'profile-simulate-save-failure' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol simulasi gagal simpan',
    settle: 400,
  });
  await tapSelector(device, { id: 'profile-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Simpan profil (gagal)',
    settle: 700,
  });
  await scrollToTop(device, { maxScrolls: 15 });
  nodes = device.dumpHierarchy().nodes;
  strings = stringsOfNodes(nodes);
  evidence.screenshot(device, 'm2a-profile-save-failure.png');
  const failedName = await findWithScroll(device, { id: 'profile-name' }, {
    direction: 'down',
    maxScrolls: 8,
  });
  checkTexts(checks, 'PROFILE-06', 'Save failure menampilkan error dan mempertahankan isian', strings, {
    substrings: ['Belum tersimpan', 'penyimpanan perangkat gagal'],
    absent: ['Ringkasan keuangan'],
  });
  checks.check(
    'PROFILE-06b',
    'Draft nama panggilan tetap ada setelah save failure',
    { expected: `profile-name='${EDITED_DEV_NAME}'` },
    () => ({
      pass: Boolean(failedName) && failedName.text === EDITED_DEV_NAME,
      actual: failedName ? `profile-name=${JSON.stringify(failedName.text)}` : 'profile-name tidak ditemukan',
    }),
  );

  await tapSelector(device, { id: 'profile-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Simpan profil (retry)',
    settle: 800,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 20000, label: 'Beranda setelah retry profil' });
  await sleep(700);
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-07', 'Retry setelah save failure berhasil dan kembali ke Beranda', strings, {
    substrings: [EDITED_DEV_NAME],
    absent: ['Lengkapi profil awal'],
  });
  evidence.screenshot(device, 'm2a-beranda-setelah-edit.png');

  // PROFILE-08: perubahan profil tercermin di settings dan istilah pelajaran.
  await openSettings(device);
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-08', 'Perubahan profil tercermin di Settings', strings, {
    exact: ['Pengguna Development Edit', 'Siswa'],
    substrings: ['Tipe profil aktif: Siswa.'],
  });
  openRoute(device, EXPO_URL, '/subjects');
  await waitFor(device, { text: 'Mata pelajaran' }, { timeout: 15000, label: 'layar Subjects siswa' });
  await sleep(500);
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-08b', 'Terminologi Siswa dipakai pada layar mata pelajaran', strings, {
    exact: ['Mata pelajaran'],
    substrings: ['Belum ada mata pelajaran'],
    absent: ['Mata kuliah'],
  });

  // PROFILE-09: theme system/light/dark, tidak reset saat navigasi, logout, login.
  await openSettings(device);
  await tapSelector(device, { desc: 'Terang' }, { direction: 'down', maxScrolls: 8, label: 'tema Terang', settle: 500 });
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-09a', 'Tema Terang aktif', strings, {
    substrings: ['Tema aktif: light (preferensi: light)'],
  });
  await tapSelector(device, { desc: 'Gelap' }, { direction: 'down', maxScrolls: 8, label: 'tema Gelap', settle: 500 });
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-09b', 'Tema Gelap aktif', strings, {
    substrings: ['Tema aktif: dark (preferensi: dark)'],
  });
  await tapSelector(device, { desc: 'Terang' }, { direction: 'down', maxScrolls: 8, label: 'tema Terang lagi', settle: 500 });
  openRoute(device, EXPO_URL, '/money');
  await waitFor(device, { text: 'Total saldo saat ini' }, { timeout: 15000, label: 'Keuangan sebelum Beranda' });
  await sleep(300);
  await tapSelector(device, { desc: 'Beranda' }, { direction: 'none', label: 'tab Beranda', settle: 700 });
  await waitFor(device, { text: 'Ringkasan keuangan' }, { timeout: 15000, label: 'Beranda sebelum buka settings lagi' });
  await scrollToTop(device, { maxScrolls: 10 });
  await sleep(300);
  await tapSelector(device, { desc: 'Profil dan pengaturan' }, { direction: 'none', label: 'buka settings lagi', settle: 700 });
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 15000, label: 'settings lagi' });
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-09c', 'Tema tidak reset saat navigasi', strings, {
    substrings: ['Tema aktif: light (preferensi: light)'],
  });

  await logoutFromSettings(device, 'logout setelah pilih Terang');
  await sleep(500);
  evidence.screenshot(device, 'm2a-login-light-after-logout.png');
  await loginDevFromLoginScreen(device, 'login ulang setelah logout');
  await openSettings(device);
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-09d', 'Tema tetap light setelah logout dan login kembali', strings, {
    substrings: ['Tema aktif: light (preferensi: light)'],
  });

  // PROFILE-10: akun baru tanpa nama (register) diarahkan ke /profileSetup.
  await logoutFromSettings(device, 'logout sebelum register');
  await tapSelector(device, { id: 'login-register-link' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tautan Buat akun',
    settle: 600,
  });
  await waitFor(device, { id: 'register-email' }, { timeout: 15000, label: 'form register' });
  await clearAndType(device, 'register-email', NEW_EMAIL);
  await clearAndType(device, 'register-password', NEW_PASSWORD);
  await tapSelector(device, { id: 'register-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Buat akun (tanpa nama)',
    settle: 800,
  });
  await waitFor(device, { text: 'Lengkapi profil awal' }, { timeout: 45000, label: 'profile setup akun baru' });
  await sleep(500);
  nodes = device.dumpHierarchy().nodes;
  checks.check(
    'PROFILE-10',
    'Akun baru tanpa nama diarahkan ke S-23 /profileSetup',
    { expected: 'profile-name ada; Mahasiswa default checked; Lengkapi profil awal tampil' },
    () => {
      const mahasiswaNode = radioChecked(nodes, 'profile-student-type-mahasiswa');
      return {
        pass: Boolean(find(nodes, { id: 'profile-name' })) && mahasiswaNode.checked,
        actual: `profile-name=${Boolean(find(nodes, { id: 'profile-name' }))}, mahasiswaChecked=${mahasiswaNode.node ? mahasiswaNode.checked : 'missing'}`,
      };
    },
  );
  evidence.screenshot(device, 'm2a-profile-new-account.png');

  // PROFILE-11: validasi kosong + save failure + retry akun baru.
  await tapSelector(device, { id: 'profile-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'simpan profil kosong',
    settle: 500,
  });
  await scrollToTop(device, { maxScrolls: 15 });
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-11a', 'Validasi nama kosong pada akun baru', strings, {
    exact: ['Nama panggilan perlu diisi'],
  });
  await clearAndType(device, 'profile-name', NEW_NAME);
  await tapSelector(device, { id: 'profile-simulate-save-failure' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'simulasi gagal simpan akun baru',
    settle: 400,
  });
  await tapSelector(device, { id: 'profile-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'simpan profil akun baru (gagal)',
    settle: 700,
  });
  await scrollToTop(device, { maxScrolls: 15 });
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-11b', 'Save failure akun baru menampilkan error', strings, {
    substrings: ['Belum tersimpan', 'penyimpanan perangkat gagal'],
  });
  await tapSelector(device, { id: 'profile-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'simpan profil akun baru (retry)',
    settle: 800,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 20000, label: 'Beranda akun baru' });
  await sleep(700);
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-11c', 'Retry berhasil dan akun baru masuk Beranda', strings, {
    substrings: [NEW_NAME],
    absent: ['Lengkapi profil awal', 'Pengguna Development Edit'],
  });

  // PROFILE-12: tema tetap light di akun baru dan setelah balik ke akun dev.
  await openSettings(device);
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-12a', 'Tema device tetap light pada akun baru', strings, {
    exact: ['Pengguna Uji Profil', 'Mahasiswa'],
    substrings: ['Tema aktif: light (preferensi: light)'],
  });
  await logoutFromSettings(device, 'logout akun baru');
  await loginDevFromLoginScreen(device, 'login dev lagi');
  await openSettings(device);
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-12b', 'Akun dev kembali dengan profil & tema sendiri', strings, {
    exact: ['Pengguna Development Edit', 'Siswa'],
    substrings: ['Tema aktif: light (preferensi: light)'],
    absent: ['Pengguna Uji Profil'],
  });

  // Kembalikan preferensi ke system (default) dan logout.
  await tapSelector(device, { desc: 'Ikuti sistem' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tema Ikuti sistem',
    settle: 500,
  });
  strings = await dumpStrings(device);
  checkTexts(checks, 'PROFILE-13', 'Tema dikembalikan ke Ikuti sistem', strings, {
    substrings: ['preferensi: system'],
  });
  await logoutFromSettings(device, 'logout akhir');
}

async function runResponsive({ device, evidence, checks, info, logcatStart }) {
  const initialFontScale = device.getFontScale();
  const initialScreen = device.getScreen({ refresh: true });

  try {
    for (const scale of [
      { value: '1.0', tag: '100' },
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
      await loginDevFromLoginScreen(device, `login font ${scale.value}`);

      await openSettings(device);
      const settingsCollected = await collectScroll(device, evidence, {
        prefix: `m2a-settings-font-${scale.tag}`,
        maxScrolls: 12,
      });
      checkTexts(checks, `PROFILE-R-${scale.tag}-SETTINGS`, `Settings font ${scale.value} menampilkan profil dan tema`, settingsCollected.strings, {
        exact: ['Profil dan pengaturan'],
        substrings: ['Pengguna Development', 'Tipe profil aktif: Mahasiswa.', 'Edit profil'],
      });
      const settingsOverflow = settingsCollected.snapshots.flatMap((snapshot) =>
        findOutOfBounds(snapshot.nodes, info.screen.width),
      );
      checks.check(
        `PROFILE-R-${scale.tag}-SETTINGS-NOOVERFLOW`,
        `Settings font ${scale.value}: 0 node overflow`,
        { expected: `Semua bounds dalam 0..${info.screen.width} px` },
        () => ({
          pass: settingsOverflow.length === 0,
          actual: `overflow=${settingsOverflow.length}`,
        }),
      );

      await scrollToTop(device, { maxScrolls: 20 });
      await openEditProfile(device, `edit profile font ${scale.value}`);
      await scrollToTop(device, { maxScrolls: 20 });
      evidence.screenshot(device, `m2a-profile-font-${scale.tag}.png`);
      const collected = await collectScroll(device, evidence, {
        prefix: `m2a-profile-font-${scale.tag}`,
        maxScrolls: 10,
      });
      const nodes = collected.snapshots.flatMap((snapshot) => snapshot.nodes);
      const overflow = collected.snapshots.flatMap((snapshot) =>
        findOutOfBounds(snapshot.nodes, info.screen.width),
      );
      const nameNode = find(nodes, { id: 'profile-name' });
      const submitNode = find(nodes, { id: 'profile-submit' });
      const siswaNode = find(nodes, { id: 'profile-student-type-siswa' });
      checks.check(
        `PROFILE-R-${scale.tag}`,
        `Font scale ${scale.value}: form profil lengkap, tanpa overflow, dapat di-scroll`,
        { expected: 'profile-name, profile-student-type-siswa, profile-submit ditemukan; 0 node overflow' },
        () => ({
          pass:
            Boolean(nameNode) &&
            Boolean(siswaNode) &&
            Boolean(submitNode) &&
            overflow.length === 0,
          actual: `name=${Boolean(nameNode)}, siswa=${Boolean(siswaNode)}, submit=${Boolean(submitNode)}, overflow=${overflow.length}`,
        }),
      );
      await tapSelector(device, { desc: 'Kembali' }, {
        direction: 'none',
        label: `Kembali dari edit profil font ${scale.value}`,
        settle: 500,
      });
      await logoutFromSettings(device, `logout font ${scale.value}`);
    }
  } finally {
    await captureRuntimeSegment(device, evidence, logcatStart, 'sebelum-restore-font');
    device.forceStopExpo();
    await sleep(1200);
    device.setFontScale(initialFontScale);
    await sleep(500);
  }

  // Lebar 450 dp (720 px @ density 256).
  const density450 = Math.round((initialScreen.width * 160) / 450);
  try {
    device.forceStopExpo();
    await sleep(1200);
    device.shell(`wm density ${density450}`);
    await sleep(1200);
    await launchLoginScreen(device, 'layar login 450 dp');
    await loginDevFromLoginScreen(device, 'login 450 dp');
    await openSettings(device);
    await openEditProfile(device, 'edit profile 450 dp');
    await scrollToTop(device, { maxScrolls: 20 });
    evidence.screenshot(device, 'm2a-profile-450dp.png');
    const collected = await collectScroll(device, evidence, {
      prefix: 'm2a-profile-450dp',
      maxScrolls: 8,
    });
    const nodes = collected.snapshots.flatMap((snapshot) => snapshot.nodes);
    const overflow = collected.snapshots.flatMap((snapshot) =>
      findOutOfBounds(snapshot.nodes, info.screen.width),
    );
    checks.check(
      'PROFILE-R-450',
      'Lebar 450 dp: form profil tampil lengkap tanpa overflow',
      { expected: 'density 256 (450 dp); profile-name, profile-student-type-siswa, profile-submit ada; 0 overflow' },
      () => ({
        pass:
          Boolean(find(nodes, { id: 'profile-name' })) &&
          Boolean(find(nodes, { id: 'profile-student-type-siswa' })) &&
          Boolean(find(nodes, { id: 'profile-submit' })) &&
          overflow.length === 0,
        actual: `density=${device.getScreen({ refresh: true }).density}, overflow=${overflow.length}`,
      }),
    );
    await tapSelector(device, { desc: 'Kembali' }, {
      direction: 'none',
      label: 'Kembali dari edit profil 450 dp',
      settle: 500,
    });
    await logoutFromSettings(device, 'logout 450 dp');
  } finally {
    await captureRuntimeSegment(device, evidence, logcatStart, 'sebelum-restore-density');
    if (initialScreen.overrideDensity === null) device.shell('wm density reset');
    else device.shell(`wm density ${initialScreen.overrideDensity}`);
    await sleep(1200);
  }

  const finalScreen = device.getScreen({ refresh: true });
  const finalFont = device.getFontScale();
  checks.check(
    'ENV-RESTORE-M2A',
    'Font scale dan density dipulihkan ke nilai awal',
    {
      expected: `font_scale ${initialFontScale}, density ${initialScreen.density} (override ${initialScreen.overrideDensity ?? 'null'})`,
    },
    () => ({
      pass:
        String(finalFont) === String(initialFontScale) &&
        finalScreen.density === initialScreen.density &&
        (finalScreen.overrideDensity ?? null) === (initialScreen.overrideDensity ?? null),
      actual: `font_scale ${finalFont}, density ${finalScreen.density} (override ${finalScreen.overrideDensity ?? null})`,
    }),
  );
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'm2a-profile',
    command: process.argv.join(' '),
  });
  try {
    const info = device.deviceInfo();
    const evidence = createEvidence(`m2a-${PART}`, { deviceType: info.deviceType });
    const checks = createCheckList();
    const logcatStart = device.logcatNow();

    console.log('=== PHASE 6B M2-A PROFILE & THEME E2E ===');
    console.log(`Run ID : ${evidence.runId}`);
    console.log(`Git    : ${evidence.gitHead} (dirty=${evidence.git.dirty}, diffSha256=${evidence.git.diffSha256.slice(0, 16)}...)`);
    console.log(`Device : ${info.deviceType} | ${info.manufacturer} ${info.model}, Android ${info.androidRelease} (SDK ${info.sdk}), ABI ${info.abi}, ${info.resolution} @ ${info.density} dpi`);
    console.log(`Serial : ${device.serial}`);
    console.log(`Part   : ${PART}`);
    console.log(`Expo   : ${EXPO_URL}`);

    let failure = null;
    try {
      if (PART === 'responsive') {
        await runResponsive({ device, evidence, checks, info, logcatStart });
      } else {
        await runSetup({ device, evidence, checks, info });
      }
    } catch (error) {
      failure = error;
      console.error(`FLOW_ERROR: ${error?.stack || error}`);
    }

    const pid = device.getPid();
    const logcat = captureLogcat(device, evidence, `m2a-${PART}-logcat.txt`, logcatStart, pid);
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
      flow: 'm2a-profile',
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
    const reportName = `m2a-${PART}-${evidence.runId}.json`;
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
  console.error('M2A_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
