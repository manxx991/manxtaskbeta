#!/usr/bin/env node
// Phase 6B M2-C E2E: pending operations, honest storage info, logout warning, storage issue states.
//
// Jalankan:
//   node mobile/e2e/flows/m2c-storage.mjs --part=pending --serial=127.0.0.1:16384
//   node mobile/e2e/flows/m2c-storage.mjs --part=storage --serial=127.0.0.1:16384
//   node mobile/e2e/flows/m2c-storage.mjs --part=layout --serial=127.0.0.1:16384

import { createDevice, DEFAULT_EXPO_URL } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import { find, findOutOfBounds, stringsOfNodes } from '../adb/selectors.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import {
  clearText,
  collectScroll,
  hideKeyboard,
  openRoute,
  scrollDown,
  scrollToTop,
  sleep,
  tapSelector,
  typeText,
  waitFor,
} from '../adb/actions.mjs';
import { captureLogcat, findRuntimeErrorLines } from '../adb/logs.mjs';

const EXPO_URL = process.env.EXPO_URL || DEFAULT_EXPO_URL;
const PART = process.argv.find((arg) => arg.startsWith('--part='))?.split('=')[1] || 'pending';

const DEV_EMAIL = 'dev@manxtask.local';
const DEV_PASSWORD = 'dev-password';
const NEW_EMAIL = 'm2c.e2e@manxtask.test';
const NEW_PASSWORD = 'uji12345';
const NEW_NAME = 'Pengguna M2C Uji';

const TASK_FIXTURE_PENDING = 30; // 20 mata kuliah aktif + 1 arsip + 9 tugas
const AFTER_TOGGLE_PENDING = TASK_FIXTURE_PENDING + 1;
const CHART_FIXTURE_PENDING = 11; // 4 kategori + 4 transaksi + 1 transfer + 1 anggaran + 1 saldo awal
const AFTER_CHART_PENDING = AFTER_TOGGLE_PENDING + CHART_FIXTURE_PENDING;

const PENDING_TEXT = (count) => `Operasi tertunda akun ini: ${count}`;
const MEMORY_MODE_TEXT = 'Mode penyimpanan: Memori sementara (development).';
const MEMORY_NOTICE_TEXT = 'Data hanya tersimpan di memori dan hilang saat aplikasi ditutup.';
const CLOUD_SYNC_TEXT = 'Sinkronisasi cloud belum tersedia. Operasi tertunda tetap disimpan di perangkat ini dan belum dikirim ke server.';
const STORAGE_ERROR_TEXT = 'Belum tersimpan: penyimpanan perangkat gagal.';

const runtimeSegments = [];

function hasText(strings, expected) {
  return strings.some((value) => value === expected);
}

function hasSubstring(strings, expected) {
  return strings.some((value) => value.includes(expected));
}

async function dumpStrings(device) {
  return stringsOfNodes(device.dumpHierarchy().nodes);
}

async function captureRuntimeSegment(device, evidence, sinceTime, label) {
  const pid = device.getPid();
  if (!pid) return;
  const raw = device.logcatSince(sinceTime, pid);
  const saved = evidence.log(`m2c-runtime-${label}.txt`, raw);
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

async function openSettings(device, label = 'settings') {
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 20000, label });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 25 });
}

async function openTasksScreen(device, label = 'layar Tugas') {
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 20000, label });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 25 });
}

async function loadTaskFixture(device) {
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { id: 'load-task-fixture-button' }, {
    direction: 'down',
    maxScrolls: 60,
    label: 'tombol Muat fixture tugas M2B (dev)',
    settle: 500,
  });
  await waitFor(device, { textIncludes: 'Muat fixture tugas M2B?' }, {
    timeout: 8000,
    label: 'dialog fixture tugas M2B',
  });
  await tapSelector(device, { text: 'MUAT FIXTURE TUGAS' }, {
    direction: 'none',
    label: 'konfirmasi Muat fixture tugas',
    settle: 900,
  });
  await sleep(1200);
}

async function collectSettings(device, evidence, prefix, maxScrolls = 18) {
  await scrollToTop(device, { maxScrolls: 25 });
  const collected = await collectScroll(device, evidence, { prefix, maxScrolls });
  return collected;
}

async function collectTaskStrings(device, evidence, prefix, maxScrolls = 18) {
  await scrollToTop(device, { maxScrolls: 25 });
  const collected = await collectScroll(device, evidence, { prefix, maxScrolls });
  await scrollToTop(device, { maxScrolls: 25 });
  return collected.strings;
}

/**
 * Cari kartu "Penyimpanan dan sinkronisasi" dengan scroll dari atas dan kembalikan snapshot
 * saat node penting terlihat.
 */
async function findStorageCard(device) {
  await scrollToTop(device, { maxScrolls: 25 });
  for (let index = 0; index <= 20; index += 1) {
    const nodes = device.dumpHierarchy().nodes;
    const pending = find(nodes, { id: 'pending-operations-count' });
    const mode = find(nodes, { id: 'storage-mode-label' });
    if (pending && mode) {
      return {
        nodes,
        strings: stringsOfNodes(nodes),
        pendingText: pending.text,
        modeText: mode.text,
        pendingBounds: pending.bounds,
      };
    }
    await scrollDown(device);
  }
  throw new Error('Kartu Penyimpanan dan sinkronisasi tidak ditemukan di Pengaturan');
}

async function openLogoutDialog(device) {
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
  await sleep(200);
  return dumpStrings(device);
}

async function confirmLogout(device, label = 'konfirmasi logout') {
  await tapSelector(device, { text: 'Keluar', caseInsensitive: true }, {
    direction: 'none',
    label,
    settle: 800,
  });
  await waitFor(device, { text: 'Masuk ke akunmu' }, { timeout: 15000, label: `${label}: layar login` });
}

async function registerAccountB(device) {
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
    label: 'tombol Buat akun',
    settle: 800,
  });
  await waitFor(device, { text: 'Lengkapi profil awal' }, { timeout: 45000, label: 'form profil awal' });
  await clearAndType(device, 'profile-name', NEW_NAME);
  await tapSelector(device, { id: 'profile-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Simpan profil',
    settle: 800,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 20000, label: 'Beranda akun B' });
  await sleep(700);
}

// ---------------------------------------------------------------------------
// --part=pending
// ---------------------------------------------------------------------------

async function runPending({ device, evidence, checks, info }) {
  device.forceStopExpo();
  await sleep(1500);
  await launchLoginScreen(device, 'layar login pending');
  await loginDevFromLoginScreen(device, 'login dev A');
  await openSettings(device, 'settings akun A');

  const initial = await findStorageCard(device);
  checks.check(
    'PENDING-01',
    'Akun A awal: 0 operasi tertunda, mode memori jujur, cloud sync belum ada',
    {
      expected:
        'pending=0; mode memori development; notice memori; teks sinkronisasi cloud belum tersedia',
    },
    () => ({
      pass:
        initial.pendingText === PENDING_TEXT(0) &&
        initial.modeText === MEMORY_MODE_TEXT &&
        hasSubstring(initial.strings, 'Memori sementara') &&
        hasText(initial.strings, MEMORY_NOTICE_TEXT) &&
        hasText(initial.strings, CLOUD_SYNC_TEXT),
      actual: `pending=${JSON.stringify(initial.pendingText)}, mode=${JSON.stringify(initial.modeText)}, overflow=${findOutOfBounds(initial.nodes, info.screen.width).length}`,
    }),
  );
  evidence.screenshot(device, 'm2c-pending-awal.png');

  await loadTaskFixture(device);
  const afterFixture = await findStorageCard(device);
  checks.check(
    'PENDING-02',
    'Perubahan sintetis (fixture tugas) menghasilkan 30 operasi tertunda akun A',
    { expected: `teks '${PENDING_TEXT(TASK_FIXTURE_PENDING)}'` },
    () => ({
      pass: afterFixture.pendingText === PENDING_TEXT(TASK_FIXTURE_PENDING),
      actual: JSON.stringify({
        pending: afterFixture.pendingText,
        mode: afterFixture.modeText,
        overflow: findOutOfBounds(afterFixture.nodes, info.screen.width).length,
      }),
    }),
  );
  evidence.screenshot(device, 'm2c-pending-30.png');

  const dialogStrings = await openLogoutDialog(device);
  checks.check(
    'PENDING-03',
    'Dialog logout menyebut jumlah operasi tertunda, cloud sync belum ada, queue tidak dihapus, memory sementara',
    {
      expected:
        "judul 'Keluar dari akun?'; '30 operasi tertunda'; 'Sinkronisasi cloud belum tersedia'; 'tidak dihapus'; 'Data development hanya tersimpan di memori'",
    },
    () => ({
      pass:
        hasSubstring(dialogStrings, 'Keluar dari akun?') &&
        hasSubstring(dialogStrings, `${TASK_FIXTURE_PENDING} operasi tertunda`) &&
        hasSubstring(dialogStrings, 'Sinkronisasi cloud belum tersedia') &&
        hasSubstring(dialogStrings, 'tidak dihapus') &&
        hasSubstring(dialogStrings, 'Data development hanya tersimpan di memori'),
      actual: dialogStrings
        .filter((value) => value.length > 12)
        .join(' || ')
        .slice(0, 300),
    }),
  );
  evidence.screenshot(device, 'm2c-logout-warning.png');

  await tapSelector(device, { text: 'Batal', caseInsensitive: true }, {
    direction: 'none',
    label: 'tombol Batal logout',
    settle: 700,
  });
  const afterCancel = await findStorageCard(device);
  await scrollToTop(device, { maxScrolls: 25 });
  const cancelNodes = device.dumpHierarchy().nodes;
  checks.check(
    'PENDING-04',
    'Cancel logout mempertahankan sesi dan pending count akun A',
    { expected: 'layar Settings tetap aktif, logout-button ada, pending tetap 30' },
    () => ({
      pass:
        Boolean(find(cancelNodes, { id: 'logout-button' })) &&
        afterCancel.pendingText === PENDING_TEXT(TASK_FIXTURE_PENDING),
      actual: `pending=${JSON.stringify(afterCancel.pendingText)}, logoutButton=${Boolean(find(cancelNodes, { id: 'logout-button' }))}`,
    }),
  );

  await scrollToTop(device, { maxScrolls: 25 });
  await openLogoutDialog(device);
  await confirmLogout(device, 'logout akun A');
  const afterLogoutStrings = await dumpStrings(device);
  checks.check(
    'PENDING-05',
    'Logout normal akun A kembali ke layar masuk',
    { expected: "teks 'Masuk ke akunmu' tampil" },
    () => ({
      pass: hasText(afterLogoutStrings, 'Masuk ke akunmu'),
      actual: afterLogoutStrings.slice(0, 4).join(' | '),
    }),
  );

  await registerAccountB(device);
  await openTasksScreen(device, 'daftar Tugas akun B');
  const accountBTasks = await dumpStrings(device);
  checks.check(
    'PENDING-06a',
    'Akun B tidak melihat tugas akun A',
    { expected: "teks 'Belum ada tugas'; tidak ada 'Kuis terlambat'/'Tugas arsip sejarah'" },
    () => ({
      pass:
        hasSubstring(accountBTasks, 'Belum ada tugas') &&
        !hasSubstring(accountBTasks, 'Kuis terlambat') &&
        !hasSubstring(accountBTasks, 'Tugas arsip sejarah'),
      actual: accountBTasks.filter((value) => value.length > 4).slice(0, 8).join(' | ').slice(0, 200),
    }),
  );

  await openSettings(device, 'settings akun B');
  const accountBTop = await dumpStrings(device);
  const accountBStorage = await findStorageCard(device);
  checks.check(
    'PENDING-06b',
    'Akun B: pending count 0, nama akun B, tidak ada data akun A',
    { expected: `${NEW_NAME}; ${PENDING_TEXT(0)}; tanpa data akun A` },
    () => ({
      pass:
        hasSubstring(accountBTop, NEW_NAME) &&
        !hasSubstring(accountBTop, 'Pengguna Development') &&
        accountBStorage.pendingText === PENDING_TEXT(0) &&
        !hasSubstring(accountBStorage.strings, 'Kuis terlambat'),
      actual: `pending=${JSON.stringify(accountBStorage.pendingText)}, name=${hasSubstring(accountBTop, NEW_NAME)}`,
    }),
  );

  await scrollToTop(device, { maxScrolls: 25 });
  const accountBDialog = await openLogoutDialog(device);
  checks.check(
    'PENDING-07a',
    'Dialog logout akun B tidak menampilkan pending count akun A',
    { expected: "tidak ada 'operasi tertunda'; ada 'layar masuk' dan informasi memori" },
    () => ({
      pass:
        !hasSubstring(accountBDialog, 'operasi tertunda') &&
        hasSubstring(accountBDialog, 'layar masuk') &&
        hasSubstring(accountBDialog, 'memori'),
      actual: accountBDialog
        .filter((value) => value.length > 10)
        .join(' || ')
        .slice(0, 260),
    }),
  );
  await confirmLogout(device, 'logout akun B');

  await loginDevFromLoginScreen(device, 'login dev A kembali');
  await openSettings(device, 'settings akun A kembali');
  const accountAAgain = await findStorageCard(device);
  checks.check(
    'PENDING-07b',
    'Kembali ke akun A: queue pending masih 30 selama proses memory hidup',
    { expected: PENDING_TEXT(TASK_FIXTURE_PENDING) },
    () => ({
      pass: accountAAgain.pendingText === PENDING_TEXT(TASK_FIXTURE_PENDING),
      actual: JSON.stringify(accountAAgain.pendingText),
    }),
  );

  await openTasksScreen(device, 'daftar Tugas akun A kembali');
  await waitFor(device, { text: 'Kuis terlambat' }, { timeout: 12000, label: 'tugas akun A kembali' });
  const accountATasks = await dumpStrings(device);
  checks.check(
    'PENDING-07c',
    'Data tugas akun A masih tersedia setelah login ulang',
    { expected: "ada 'Kuis terlambat' dan 'Tugas arsip sejarah'; tidak ada 'Belum ada tugas'" },
    () => ({
      pass:
        hasSubstring(accountATasks, 'Kuis terlambat') &&
        hasSubstring(accountATasks, 'Tugas arsip sejarah') &&
        !hasSubstring(accountATasks, 'Belum ada tugas'),
      actual: accountATasks.filter((value) => value.length > 4).slice(0, 10).join(' | ').slice(0, 240),
    }),
  );

  evidence.screenshot(device, 'm2c-pending-kembali-akun-a.png');
}

// ---------------------------------------------------------------------------
// --part=storage
// ---------------------------------------------------------------------------

async function runStorage({ device, evidence, checks, info }) {
  device.forceStopExpo();
  await sleep(1500);
  await launchLoginScreen(device, 'layar login storage');
  await loginDevFromLoginScreen(device, 'login dev storage');
  await openSettings(device, 'settings storage');

  const initial = await findStorageCard(device);
  checks.check(
    'STORAGE-01',
    'Informasi penyimpanan awal: mode memori, 0 pending, cloud belum tersedia',
    { expected: `${PENDING_TEXT(0)}; ${MEMORY_MODE_TEXT}; teks sinkronisasi cloud` },
    () => ({
      pass:
        initial.pendingText === PENDING_TEXT(0) &&
        initial.modeText === MEMORY_MODE_TEXT &&
        hasText(initial.strings, CLOUD_SYNC_TEXT),
      actual: `pending=${JSON.stringify(initial.pendingText)}, mode=${JSON.stringify(initial.modeText)}`,
    }),
  );
  evidence.screenshot(device, 'm2c-storage-info.png');

  await loadTaskFixture(device);
  const afterFixture = await findStorageCard(device);
  checks.check(
    'STORAGE-02',
    'Fixture tugas dimuat: 30 operasi tertunda tercatat',
    { expected: PENDING_TEXT(TASK_FIXTURE_PENDING) },
    () => ({
      pass: afterFixture.pendingText === PENDING_TEXT(TASK_FIXTURE_PENDING),
      actual: JSON.stringify(afterFixture.pendingText),
    }),
  );

  // Simulasi save failure pada toggle tugas.
  await tapSelector(device, { id: 'simulate-next-save-failure' }, {
    direction: 'down',
    maxScrolls: 60,
    label: 'tombol Simulasikan gagal simpan berikutnya',
    settle: 500,
  });
  await sleep(500);
  await openTasksScreen(device, 'daftar Tugas setelah arm save failure');
  await tapSelector(device, { desc: 'Tandai Kuis terlambat selesai' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'checkbox Kuis terlambat',
    settle: 900,
  });
  await sleep(700);
  const failedNodes = device.dumpHierarchy().nodes;
  const failedStrings = stringsOfNodes(failedNodes);
  checks.check(
    'STORAGE-03',
    'Save gagal ditampilkan jujur tanpa false success',
    {
      expected:
        "judul 'Belum tersimpan', pesan 'Belum tersimpan: penyimpanan perangkat gagal.', tombol 'Coba lagi', tugas tetap belum selesai, tidak ada snackbar sukses",
    },
    () => ({
      pass:
        Boolean(find(failedNodes, { text: 'Belum tersimpan' })) &&
        hasSubstring(failedStrings, STORAGE_ERROR_TEXT) &&
        hasText(failedStrings, 'Coba lagi') &&
        Boolean(find(failedNodes, { desc: 'Tandai Kuis terlambat selesai' })) &&
        !hasSubstring(failedStrings, '"Kuis terlambat" ditandai selesai'),
      actual: failedStrings.slice(0, 10).join(' | ').slice(0, 260),
    }),
  );
  evidence.screenshot(device, 'm2c-save-failure.png');

  await openSettings(device, 'settings setelah save gagal');
  const afterFailure = await findStorageCard(device);
  checks.check(
    'STORAGE-04',
    'Failed save tidak menghasilkan pending count palsu',
    { expected: PENDING_TEXT(TASK_FIXTURE_PENDING) },
    () => ({
      pass: afterFailure.pendingText === PENDING_TEXT(TASK_FIXTURE_PENDING),
      actual: JSON.stringify(afterFailure.pendingText),
    }),
  );

  // Retry lewat StoreStatusBanner "Coba lagi".
  await scrollToTop(device, { maxScrolls: 25 });
  await sleep(300);
  await tapSelector(device, { text: 'Coba lagi' }, {
    direction: 'none',
    label: 'tombol Coba lagi',
    settle: 1200,
  });
  await sleep(900);
  const afterRetry = await findStorageCard(device);
  checks.check(
    'STORAGE-05',
    'Retry menyimpan tepat satu operasi tambahan (31, bukan duplikat)',
    { expected: PENDING_TEXT(AFTER_TOGGLE_PENDING) },
    () => ({
      pass: afterRetry.pendingText === PENDING_TEXT(AFTER_TOGGLE_PENDING),
      actual: JSON.stringify(afterRetry.pendingText),
    }),
  );
  await openTasksScreen(device, 'daftar Tugas setelah retry');
  const retryTaskStrings = await collectTaskStrings(device, evidence, 'm2c-after-retry');
  checks.check(
    'STORAGE-05b',
    'Tugas tampil selesai setelah retry dan tidak ada duplikasi',
    { expected: "ada 'Buka kembali Kuis terlambat' (section Selesai); tidak ada 'Tandai Kuis terlambat selesai'" },
    () => ({
      pass:
        hasSubstring(retryTaskStrings, 'Buka kembali Kuis terlambat') &&
        !hasSubstring(retryTaskStrings, 'Tandai Kuis terlambat selesai'),
      actual: retryTaskStrings.filter((value) => value.includes('Kuis terlambat')).join(' | ').slice(0, 260),
    }),
  );

  // Simulasi save lambat 15 detik + proteksi logout.
  await openSettings(device, 'settings sebelum slow save');
  await tapSelector(device, { id: 'simulate-slow-save' }, {
    direction: 'down',
    maxScrolls: 60,
    label: 'tombol Simulasikan simpan lambat 15 detik',
    settle: 400,
  });
  await sleep(400);
  await tapSelector(device, { desc: 'Muat fixture grafik M4C (dev)' }, {
    direction: 'down',
    maxScrolls: 20,
    label: 'tombol Muat fixture grafik M4C (dev)',
    settle: 400,
  });
  await waitFor(device, { text: 'MUAT FIXTURE GRAFIK' }, {
    timeout: 8000,
    label: 'dialog fixture grafik',
  });
  await tapSelector(device, { text: 'MUAT FIXTURE GRAFIK' }, {
    direction: 'none',
    label: 'konfirmasi Muat fixture grafik',
    settle: 200,
  });

  await scrollToTop(device, { maxScrolls: 30 });
  const savingNodes = device.dumpHierarchy().nodes;
  const savingStrings = stringsOfNodes(savingNodes);
  const logoutWhileSaving = find(savingNodes, { id: 'logout-button' });
  checks.check(
    'STORAGE-06a',
    'Saat save berlangsung: tombol Keluar disabled dan status Menyimpan perubahan tampil',
    { expected: "logout-button enabled=false; teks 'Menyimpan perubahan' dan 'tombol Keluar aktif setelah penyimpanan selesai.'" },
    () => ({
      pass:
        Boolean(logoutWhileSaving) &&
        logoutWhileSaving.enabled === false &&
        hasSubstring(savingStrings, 'Menyimpan perubahan') &&
        hasSubstring(savingStrings, 'tombol Keluar aktif setelah penyimpanan selesai.'),
      actual: logoutWhileSaving
        ? `enabled=${logoutWhileSaving.enabled}, savingText=${hasSubstring(savingStrings, 'Menyimpan perubahan')}`
        : 'logout-button tidak ditemukan',
    }),
  );
  evidence.screenshot(device, 'm2c-saving-logout-disabled.png');

  if (logoutWhileSaving) {
    device.tapXY(logoutWhileSaving.bounds.centerX, logoutWhileSaving.bounds.centerY);
    await sleep(600);
  }
  const afterBlockedTap = await dumpStrings(device);
  checks.check(
    'STORAGE-06b',
    'Tap Keluar saat save berlangsung tidak membuka dialog logout',
    { expected: "tidak ada dialog 'Keluar dari akun?'" },
    () => ({
      pass: !hasSubstring(afterBlockedTap, 'Keluar dari akun?'),
      actual: `dialogTerbuka=${hasSubstring(afterBlockedTap, 'Keluar dari akun?')}`,
    }),
  );

  // Tunggu save selesai (maks 45 detik).
  let logoutAfterSave = null;
  const waitDeadline = Date.now() + 45000;
  while (Date.now() < waitDeadline) {
    const node = find(device.dumpHierarchy().nodes, { id: 'logout-button' });
    if (node && node.enabled) {
      logoutAfterSave = node;
      break;
    }
    await sleep(1000);
  }
  const afterSlowSave = await findStorageCard(device);
  checks.check(
    'STORAGE-06c',
    'Setelah save selesai: tombol Keluar aktif lagi dan pending = 42',
    { expected: `logout enabled; ${PENDING_TEXT(AFTER_CHART_PENDING)}` },
    () => ({
      pass:
        Boolean(logoutAfterSave) &&
        afterSlowSave.pendingText === PENDING_TEXT(AFTER_CHART_PENDING),
      actual: `logoutEnabled=${Boolean(logoutAfterSave)}, pending=${JSON.stringify(afterSlowSave.pendingText)}`,
    }),
  );

  // Simulasi load exception.
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { id: 'simulate-load-error' }, {
    direction: 'down',
    maxScrolls: 60,
    label: 'tombol Simulasikan gagal muat',
    settle: 800,
  });
  await waitFor(device, { id: 'storage-issue-title' }, {
    timeout: 10000,
    label: 'layar storage issue (load error)',
  });
  const loadErrorNodes = device.dumpHierarchy().nodes;
  const loadErrorStrings = stringsOfNodes(loadErrorNodes);
  checks.check(
    'STORAGE-07',
    'Load exception menampilkan blocked state dengan pesan aman dan tombol retry',
    { expected: "'Data lokal gagal dimuat', pesan, hint, tombol 'Coba muat ulang', tab tidak tersedia" },
    () => ({
      pass:
        hasText(loadErrorStrings, 'Data lokal gagal dimuat') &&
        hasSubstring(loadErrorStrings, 'Data lama tidak ditimpa') &&
        hasSubstring(loadErrorStrings, 'Aplikasi menahan perubahan sampai data berhasil dimuat.') &&
        Boolean(find(loadErrorNodes, { id: 'storage-retry-load' })) &&
        !find(loadErrorNodes, { id: 'task-subject-filter-button' }) &&
        !find(loadErrorNodes, { desc: 'Beranda' }),
      actual: loadErrorStrings.filter((value) => value.length > 4).join(' | ').slice(0, 300),
    }),
  );
  evidence.screenshot(device, 'm2c-load-error.png');

  await sleep(3000);
  checks.check(
    'STORAGE-07b',
    'Blocked state tetap bertahan tanpa auto-recovery atau overwrite',
    { expected: 'storage-issue-title masih ada setelah 3 detik' },
    () => ({
      pass: Boolean(find(device.dumpHierarchy().nodes, { id: 'storage-issue-title' })),
      actual: Boolean(find(device.dumpHierarchy().nodes, { id: 'storage-issue-title' }))
        ? 'tetap blocked'
        : 'tidak blocked',
    }),
  );

  await tapSelector(device, { id: 'storage-retry-load' }, {
    direction: 'none',
    label: 'tombol Coba muat ulang',
    settle: 1200,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 20000, label: 'Beranda setelah retry load error' });
  await openSettings(device, 'settings setelah retry load error');
  const afterLoadErrorRetry = await findStorageCard(device);
  checks.check(
    'STORAGE-08',
    'Retry valid load memulihkan UI dan mempertahankan data (pending 42)',
    { expected: `UI normal; ${PENDING_TEXT(AFTER_CHART_PENDING)}` },
    () => ({
      pass: afterLoadErrorRetry.pendingText === PENDING_TEXT(AFTER_CHART_PENDING),
      actual: JSON.stringify(afterLoadErrorRetry.pendingText),
    }),
  );

  // Simulasi corrupt load.
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { id: 'simulate-corrupt-load' }, {
    direction: 'down',
    maxScrolls: 60,
    label: 'tombol Simulasikan data lokal rusak',
    settle: 800,
  });
  await waitFor(device, { id: 'storage-issue-title' }, {
    timeout: 10000,
    label: 'layar storage issue (corrupt)',
  });
  const corruptNodes = device.dumpHierarchy().nodes;
  const corruptStrings = stringsOfNodes(corruptNodes);
  checks.check(
    'STORAGE-09',
    'Corrupt load menampilkan blocked state aman tanpa raw payload',
    { expected: "'Data lokal belum bisa dibaca', pesan aman, tombol retry, tidak ada '{'/'ownerUid'" },
    () => ({
      pass:
        hasText(corruptStrings, 'Data lokal belum bisa dibaca') &&
        hasText(corruptStrings, 'Data tersimpan tidak dapat dibaca. Data mentah tidak ditimpa.') &&
        Boolean(find(corruptNodes, { id: 'storage-retry-load' })) &&
        !find(corruptNodes, { id: 'task-subject-filter-button' }) &&
        !hasSubstring(corruptStrings, '{') &&
        !hasSubstring(corruptStrings, 'ownerUid'),
      actual: corruptStrings.filter((value) => value.length > 4).join(' | ').slice(0, 300),
    }),
  );
  evidence.screenshot(device, 'm2c-corrupt.png');

  await sleep(3000);
  checks.check(
    'STORAGE-09b',
    'Corrupt blocked state bertahan tanpa auto-recovery',
    { expected: 'storage-issue-title masih ada setelah 3 detik' },
    () => ({
      pass: Boolean(find(device.dumpHierarchy().nodes, { id: 'storage-issue-title' })),
      actual: Boolean(find(device.dumpHierarchy().nodes, { id: 'storage-issue-title' }))
        ? 'tetap blocked'
        : 'tidak blocked',
    }),
  );

  await tapSelector(device, { id: 'storage-retry-load' }, {
    direction: 'none',
    label: 'tombol Coba muat ulang (corrupt)',
    settle: 1200,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 20000, label: 'Beranda setelah retry corrupt' });
  await openSettings(device, 'settings setelah retry corrupt');
  const afterCorruptRetry = await findStorageCard(device);
  checks.check(
    'STORAGE-10',
    'Retry setelah corrupt memulihkan UI dengan data tetap utuh (pending 42)',
    { expected: `UI normal; ${PENDING_TEXT(AFTER_CHART_PENDING)}` },
    () => ({
      pass: afterCorruptRetry.pendingText === PENDING_TEXT(AFTER_CHART_PENDING),
      actual: JSON.stringify(afterCorruptRetry.pendingText),
    }),
  );

  // Simulasi persisted=false: bukan blocked, tampilkan notice.
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { id: 'simulate-not-persisted' }, {
    direction: 'down',
    maxScrolls: 60,
    label: 'tombol Simulasikan penyimpanan tidak persisten',
    settle: 800,
  });
  await sleep(1500);
  const notPersisted = await collectSettings(device, evidence, 'm2c-not-persisted', 18);
  checks.check(
    'STORAGE-11',
    'persisted=false bukan error: notice Belum persisten tampil, UI tetap normal',
    { expected: "teks 'Belum persisten' dan 'Data terbaca di memori, tetapi belum tersimpan ke penyimpanan persisten.'; pending 42" },
    () => ({
      pass:
        hasSubstring(notPersisted.strings, 'Belum persisten') &&
        hasSubstring(notPersisted.strings, 'Data terbaca di memori, tetapi belum tersimpan ke penyimpanan persisten.') &&
        hasSubstring(notPersisted.strings, PENDING_TEXT(AFTER_CHART_PENDING)) &&
        !hasSubstring(notPersisted.strings, 'Kosongkan'),
      actual: notPersisted.strings
        .filter((value) => /persisten|terbaca/i.test(value))
        .join(' | ')
        .slice(0, 260),
    }),
  );

  // Light mode UI baru.
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { desc: 'Terang' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tema Terang',
    settle: 700,
  });
  const light = await findStorageCard(device);
  evidence.screenshot(device, 'm2c-storage-light.png');
  checks.check(
    'STORAGE-12',
    'Tema Terang: kartu penyimpanan tetap menampilkan mode, pending, notice',
    { expected: `${PENDING_TEXT(AFTER_CHART_PENDING)}; ${MEMORY_MODE_TEXT}; notice Belum persisten` },
    () => ({
      pass:
        light.pendingText === PENDING_TEXT(AFTER_CHART_PENDING) &&
        light.modeText === MEMORY_MODE_TEXT &&
        hasSubstring(light.strings, 'Belum persisten'),
      actual: `pending=${JSON.stringify(light.pendingText)}, mode=${JSON.stringify(light.modeText)}`,
    }),
  );
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { desc: 'Ikuti sistem' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tema Ikuti sistem',
    settle: 700,
  });
  await sleep(500);
  const dark = await findStorageCard(device);
  evidence.screenshot(device, 'm2c-storage-dark.png');
  checks.check(
    'STORAGE-12b',
    'Tema kembali ke Ikuti sistem dan kartu penyimpanan tetap valid',
    { expected: `${PENDING_TEXT(AFTER_CHART_PENDING)}` },
    () => ({
      pass: dark.pendingText === PENDING_TEXT(AFTER_CHART_PENDING),
      actual: JSON.stringify(dark.pendingText),
    }),
  );
}

// ---------------------------------------------------------------------------
// --part=layout
// ---------------------------------------------------------------------------

async function runLayout({ device, evidence, checks, info, logcatStart }) {
  const initialFontScale = device.getFontScale();
  const initialScreen = device.getScreen({ refresh: true });

  try {
    await captureRuntimeSegment(device, evidence, logcatStart, 'sebelum-font-200');
    device.forceStopExpo();
    await sleep(1200);
    device.setFontScale('1.6');
    await sleep(500);
    await launchLoginScreen(device, 'layar login font 1.6');
    await loginDevFromLoginScreen(device, 'login font 1.6');
    await openSettings(device, 'settings font 1.6');
    await loadTaskFixture(device);
    await sleep(300);
    const settings160 = await collectSettings(device, evidence, 'm2c-settings-font-160', 24);
    const overflow160 = settings160.snapshots.flatMap((snapshot) =>
      findOutOfBounds(snapshot.nodes, info.screen.width),
    );
    checks.check(
      'LAYOUT-01',
      'Font 1.6: kartu penyimpanan tampil lengkap tanpa overflow',
      {
        expected:
          "'Penyimpanan dan sinkronisasi', 'Operasi tertunda akun ini: 30', 'Coba muat ulang' tidak wajib di settings, 0 overflow",
      },
      () => ({
        pass:
          hasSubstring(settings160.strings, 'Penyimpanan dan sinkronisasi') &&
          hasSubstring(settings160.strings, PENDING_TEXT(TASK_FIXTURE_PENDING)) &&
          hasSubstring(settings160.strings, MEMORY_MODE_TEXT) &&
          hasSubstring(settings160.strings, CLOUD_SYNC_TEXT) &&
          overflow160.length === 0,
        actual: `overflow=${overflow160.length}, hasPending=${hasSubstring(settings160.strings, PENDING_TEXT(TASK_FIXTURE_PENDING))}`,
      }),
    );

    const dialog160 = await openLogoutDialog(device);
    checks.check(
      'LAYOUT-02',
      'Font 1.6: dialog logout menampilkan peringatan pending',
      { expected: "'Keluar dari akun?' dan '30 operasi tertunda' + 'Coba simpan lagi' tidak ada" },
      () => ({
        pass:
          hasSubstring(dialog160, 'Keluar dari akun?') &&
          hasSubstring(dialog160, '30 operasi tertunda') &&
          !hasSubstring(dialog160, 'Coba simpan lagi'),
        actual: dialog160.filter((value) => value.length > 12).join(' || ').slice(0, 240),
      }),
    );
    evidence.screenshot(device, 'm2c-logout-dialog-font-160.png');
    await tapSelector(device, { text: 'Batal', caseInsensitive: true }, {
      direction: 'none',
      label: 'Batal logout font 1.6',
      settle: 600,
    });

    await scrollToTop(device, { maxScrolls: 25 });
    await tapSelector(device, { id: 'simulate-corrupt-load' }, {
      direction: 'down',
      maxScrolls: 80,
      label: 'simulasi corrupt font 1.6',
      settle: 800,
    });
    await waitFor(device, { id: 'storage-issue-title' }, {
      timeout: 10000,
      label: 'storage issue font 1.6',
    });
    const issue160 = device.dumpHierarchy().nodes;
    const retry160 = find(issue160, { id: 'storage-retry-load' });
    const overflowIssue160 = findOutOfBounds(issue160, info.screen.width);
    checks.check(
      'LAYOUT-03',
      'Font 1.6: layar storage issue menampilkan pesan dan tombol retry dalam layar',
      { expected: 'judul, tombol Coba muat ulang ada, 0 overflow' },
      () => ({
        pass:
          Boolean(find(issue160, { id: 'storage-issue-title' })) &&
          Boolean(retry160) &&
          retry160.bounds.right <= info.screen.width &&
          overflowIssue160.length === 0,
        actual: `retryBounds=${retry160 ? JSON.stringify(retry160.bounds) : 'missing'}, overflow=${overflowIssue160.length}`,
      }),
    );
    evidence.screenshot(device, 'm2c-storage-issue-font-160.png');
    await tapSelector(device, { id: 'storage-retry-load' }, {
      direction: 'none',
      label: 'retry load font 1.6',
      settle: 1200,
    });
    await waitFor(device, { desc: 'Beranda' }, { timeout: 20000, label: 'Beranda setelah retry font 1.6' });
  } finally {
    await captureRuntimeSegment(device, evidence, logcatStart, 'sebelum-restore-font');
    device.forceStopExpo();
    await sleep(1200);
    device.setFontScale(initialFontScale);
    await sleep(500);
  }

  const density450 = Math.round((initialScreen.width * 160) / 450);
  try {
    device.forceStopExpo();
    await sleep(1200);
    device.shell(`wm density ${density450}`);
    await sleep(1200);
    await launchLoginScreen(device, 'layar login 450 dp');
    await loginDevFromLoginScreen(device, 'login 450 dp');
    await openSettings(device, 'settings 450 dp');
    await loadTaskFixture(device);
    await sleep(300);
    const card450 = await findStorageCard(device);
    const overflow450 = findOutOfBounds(card450.nodes, info.screen.width);
    checks.check(
      'LAYOUT-04',
      'Lebar 450 dp: kartu penyimpanan tampil tanpa overflow',
      { expected: `${PENDING_TEXT(TASK_FIXTURE_PENDING)}; 0 overflow` },
      () => ({
        pass:
          card450.pendingText === PENDING_TEXT(TASK_FIXTURE_PENDING) &&
          overflow450.length === 0,
        actual: `pending=${JSON.stringify(card450.pendingText)}, density=${device.getScreen({ refresh: true }).density}, overflow=${overflow450.length}`,
      }),
    );
    evidence.screenshot(device, 'm2c-storage-450dp.png');

    await scrollToTop(device, { maxScrolls: 25 });
    await tapSelector(device, { id: 'simulate-load-error' }, {
      direction: 'down',
      maxScrolls: 80,
      label: 'simulasi load error 450 dp',
      settle: 800,
    });
    await waitFor(device, { id: 'storage-issue-title' }, {
      timeout: 10000,
      label: 'storage issue 450 dp',
    });
    const issue450 = device.dumpHierarchy().nodes;
    const retry450 = find(issue450, { id: 'storage-retry-load' });
    checks.check(
      'LAYOUT-05',
      'Lebar 450 dp: layar storage issue menampilkan tombol retry tanpa overflow',
      { expected: 'storage-issue-title + storage-retry-load ada, 0 overflow' },
      () => ({
        pass:
          Boolean(find(issue450, { id: 'storage-issue-title' })) &&
          Boolean(retry450) &&
          findOutOfBounds(issue450, info.screen.width).length === 0,
        actual: `retry=${Boolean(retry450)}, overflow=${findOutOfBounds(issue450, info.screen.width).length}`,
      }),
    );
    await tapSelector(device, { id: 'storage-retry-load' }, {
      direction: 'none',
      label: 'retry load 450 dp',
      settle: 1200,
    });
    await waitFor(device, { desc: 'Beranda' }, { timeout: 20000, label: 'Beranda setelah retry 450 dp' });
  } finally {
    await captureRuntimeSegment(device, evidence, logcatStart, 'sebelum-restore-density');
    device.forceStopExpo();
    await sleep(1200);
    if (initialScreen.overrideDensity === null) device.shell('wm density reset');
    else device.shell(`wm density ${initialScreen.overrideDensity}`);
    await sleep(1000);
  }

  const finalScreen = device.getScreen({ refresh: true });
  const finalFont = device.getFontScale();
  checks.check(
    'ENV-RESTORE-M2C',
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
    flow: 'm2c-storage',
    command: process.argv.join(' '),
  });
  try {
    const info = device.deviceInfo();
    const evidence = createEvidence(`m2c-${PART}`, { deviceType: info.deviceType });
    const checks = createCheckList();
    const logcatStart = device.logcatNow();

    console.log('=== PHASE 6B M2-C PENDING OPERATIONS & STORAGE ISSUES E2E ===');
    console.log(`Run ID : ${evidence.runId}`);
    console.log(`Git    : ${evidence.gitHead} (dirty=${evidence.git.dirty}, diffSha256=${evidence.git.diffSha256.slice(0, 16)}...)`);
    console.log(`Device : ${info.deviceType} | ${info.manufacturer} ${info.model}, Android ${info.androidRelease} (SDK ${info.sdk}), ABI ${info.abi}, ${info.resolution} @ ${info.density} dpi`);
    console.log(`Serial : ${device.serial}`);
    console.log(`Part   : ${PART}`);
    console.log(`Expo   : ${EXPO_URL}`);

    let failure = null;
    try {
      if (PART === 'storage') {
        await runStorage({ device, evidence, checks, info });
      } else if (PART === 'layout') {
        await runLayout({ device, evidence, checks, info, logcatStart });
      } else {
        await runPending({ device, evidence, checks, info });
      }
    } catch (error) {
      failure = error;
      console.error(`FLOW_ERROR: ${error?.stack || error}`);
    }

    const pid = device.getPid();
    const logcat = captureLogcat(device, evidence, `m2c-${PART}-logcat.txt`, logcatStart, pid);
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
      flow: 'm2c-storage',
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
    const reportName = `m2c-${PART}-${evidence.runId}.json`;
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
  console.error('M2C_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
