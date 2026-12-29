#!/usr/bin/env node
// Phase 7B E2E: sinkronisasi dua perangkat (satu MuMuPlayer + fake server in-memory persisten),
// offline replay, konflik edit/edit dengan resolusi manual, failed permission-denied + retry,
// dan isolasi akun.
// Jalankan dengan Metro yang dijalankan memakai EXPO_PUBLIC_SYNC_MODE=fake (SQLite default):
//   EXPO_PUBLIC_SYNC_MODE=fake npx expo start --go --lan --clear
//   EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/sync-two-device.mjs --serial=127.0.0.1:16384

import { createDevice } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import {
  clearText,
  findWithScroll,
  hideKeyboard,
  openRoute,
  scrollToTop,
  sleep,
  tapSelector,
  typeText,
  waitFor,
} from '../adb/actions.mjs';
import { stringsOfNodes } from '../adb/selectors.mjs';
import { captureLogcat } from '../adb/logs.mjs';
import {
  EXPO_URL,
  checkTexts,
  clearExpoData,
  collectAll,
  confirmLogout,
  launchLoginScreen,
  loginDevelopment,
  openLogoutDialog,
  openSettings,
  registerAccount,
} from './phase7a-support.mjs';

const PASSWORD = 'uji12345';
const TASK_1 = 'Tugas sync satu';
const TASK_2 = 'Tugas sync dua';
const TASK_3 = 'Tugas sync tiga';
const TASK_1_LOCAL = 'Tugas sync satu (edit lokal)';
const TASK_1_SERVER = 'Tugas sync satu (edit server)';
const runtimeSegments = [];

function nodeTextById(nodes, id) {
  return nodes.find((node) => node.resourceId === id)?.text ?? '';
}

async function openSyncScreen(device) {
  openRoute(device, EXPO_URL, '/sync', { settle: 1000 });
  await scrollToTop(device, { maxScrolls: 12 });
  await waitFor(device, { id: 'sync-status-label' }, {
    timeout: 20000,
    label: 'layar Sinkronisasi',
  });
  await sleep(400);
}

function readSyncTop(device) {
  const nodes = device.dumpHierarchy().nodes;
  return {
    nodes,
    strings: stringsOfNodes(nodes),
    status: nodeTextById(nodes, 'sync-status-label'),
    mode: nodeTextById(nodes, 'sync-mode-label'),
    unsynced: nodeTextById(nodes, 'sync-unsynced-count'),
    lastResult: nodeTextById(nodes, 'sync-last-result'),
  };
}

async function waitForStatus(device, expected, label, timeout = 120000) {
  const deadline = Date.now() + timeout;
  let last = '';
  while (Date.now() < deadline) {
    let nodes = device.dumpHierarchy().nodes;
    let node = nodes.find((item) => item.resourceId === 'sync-status-label');
    if (!node) {
      await scrollToTop(device, { maxScrolls: 10 });
      nodes = device.dumpHierarchy().nodes;
      node = nodes.find((item) => item.resourceId === 'sync-status-label');
    }
    last = node?.text ?? '';
    if (last === expected) return last;
    await sleep(1200);
  }
  throw new Error(`Timeout menunggu status sinkronisasi "${expected}" (${label}); terakhir: "${last}"`);
}

async function waitForStatusPrefix(device, expectedPrefix, label, timeout = 120000) {
  const deadline = Date.now() + timeout;
  let last = '';
  while (Date.now() < deadline) {
    let nodes = device.dumpHierarchy().nodes;
    let node = nodes.find((item) => item.resourceId === 'sync-status-label');
    if (!node) {
      await scrollToTop(device, { maxScrolls: 10 });
      nodes = device.dumpHierarchy().nodes;
      node = nodes.find((item) => item.resourceId === 'sync-status-label');
    }
    last = node?.text ?? '';
    if (last.startsWith(expectedPrefix)) return last;
    await sleep(1200);
  }
  throw new Error(`Timeout menunggu status sinkronisasi berawalan "${expectedPrefix}" (${label}); terakhir: "${last}"`);
}

async function readFakeSummary(device) {
  await scrollToTop(device, { maxScrolls: 14 });
  const node = await findWithScroll(device, { id: 'fake-sync-summary' }, {
    direction: 'down',
    maxScrolls: 10,
  });
  const text = node?.text ?? '';
  await scrollToTop(device, { maxScrolls: 14 });
  return text;
}

async function tapSyncButton(device, testId, label) {
  await scrollToTop(device, { maxScrolls: 14 });
  await tapSelector(device, { id: testId }, {
    direction: 'down',
    maxScrolls: 8,
    label,
    settle: 600,
  });
  await sleep(500);
}

/**
 * Membuka /sync lewat navigasi UI (bukan deep link) agar AppState tidak berpindah
 * background -> active dan memicu auto sync sebelum assertion pending dibaca.
 */
async function openSyncViaUi(device) {
  await tapSelector(device, { desc: 'Beranda' }, {
    direction: 'none',
    label: 'tab Beranda untuk membuka sync',
    settle: 900,
  });
  await waitFor(device, { text: 'Ringkasan keuangan' }, {
    timeout: 15000,
    label: 'Beranda untuk membuka sync',
  });
  await tapSelector(device, { desc: 'Profil dan pengaturan' }, {
    direction: 'none',
    label: 'tombol Profil dan pengaturan',
    settle: 900,
  });
  await waitFor(device, { text: 'Profil dan pengaturan' }, {
    timeout: 15000,
    label: 'Pengaturan untuk membuka sync',
  });
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { id: 'open-sync-screen' }, {
    direction: 'down',
    maxScrolls: 20,
    label: 'tombol Status sinkronisasi',
    settle: 900,
  });
  await waitFor(device, { id: 'sync-status-label' }, {
    timeout: 20000,
    label: 'layar Sinkronisasi dari Pengaturan',
  });
  await sleep(400);
}

async function createTask(device, title) {
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 20000,
    label: 'layar Tugas',
  });
  await sleep(500);
  await tapSelector(device, { desc: 'Tambah tugas' }, {
    direction: 'none',
    label: 'tombol Tambah tugas',
    settle: 800,
  });
  await waitFor(device, { desc: 'Judul tugas' }, { timeout: 15000, label: 'form Tambah tugas' });
  await tapSelector(device, { desc: 'Judul tugas' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'input Judul tugas',
    settle: 300,
  });
  await clearText(device, 60);
  await typeText(device, title);
  await hideKeyboard(device);
  await tapSelector(device, { desc: 'Simpan tugas' }, {
    direction: 'down',
    maxScrolls: 15,
    label: 'tombol Simpan tugas',
    settle: 1000,
  });
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 15000,
    label: 'kembali ke daftar Tugas',
  });
  await sleep(500);
}

async function editTaskTitle(device, oldTitle, newTitle) {
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 20000,
    label: 'daftar Tugas sebelum edit',
  });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 8 });
  await tapSelector(device, { desc: `${oldTitle}, buka detail tugas` }, {
    direction: 'down',
    maxScrolls: 10,
    label: `buka detail ${oldTitle}`,
    settle: 700,
  });
  await waitFor(device, { text: 'Detail tugas' }, { timeout: 15000, label: 'Detail tugas' });
  await sleep(400);
  await tapSelector(device, { desc: 'Edit tugas' }, {
    direction: 'none',
    label: 'tombol Edit tugas',
    settle: 700,
  });
  await waitFor(device, { desc: 'Judul tugas' }, { timeout: 15000, label: 'form Edit tugas' });
  await tapSelector(device, { desc: 'Judul tugas' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'input Judul tugas edit',
    settle: 300,
  });
  await clearText(device, 60);
  await typeText(device, newTitle);
  await hideKeyboard(device);
  await tapSelector(device, { desc: 'Simpan perubahan' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Simpan perubahan',
    settle: 900,
  });
  await waitFor(device, { text: 'Detail tugas' }, {
    timeout: 15000,
    label: 'detail setelah edit',
  });
  await sleep(500);
  await tapSelector(device, { desc: 'Kembali' }, {
    direction: 'none',
    label: 'kembali ke daftar Tugas',
    settle: 700,
  });
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 15000,
    label: 'daftar Tugas setelah edit',
  });
  await sleep(400);
}

async function taskTitlesPresent(device) {
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 20000,
    label: 'daftar Tugas akhir',
  });
  await sleep(500);
  const collected = await collectAll(device, {
    hierarchy: () => ({ nodes: device.dumpHierarchy().nodes }),
    screenshot: () => ({}),
  }, 'sync7b-tasks', 8);
  const count = (title) =>
    collected.orderedStrings.filter((value) => value === title).length;
  return {
    strings: collected.strings,
    has: (title) => collected.strings.includes(title),
    count,
  };
}

async function readBackupInfo(device) {
  await openSettings(device, 'Pengaturan cek backup');
  await scrollToTop(device, { maxScrolls: 25 });
  const node = await findWithScroll(device, { id: 'corrupt-backup-info' }, {
    direction: 'down',
    maxScrolls: 10,
  });
  return node?.text ?? '';
}

async function run({ device, evidence, checks }) {
  const cleared = await clearExpoData(device);
  console.log(`[clear] ${cleared}`);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login fake sync');
  await loginDevelopment(device);

  // 1) Status awal setelah login: auto sync first run.
  await openSyncScreen(device);
  await waitForStatus(device, 'Tersinkron', 'auto sync awal');
  let top = readSyncTop(device);
  const summaryInitial = await readFakeSummary(device);
  checkTexts(checks, 'P7B-01', 'Status awal sinkron jujur dan server dev kosong', [top.status, top.mode, top.unsynced, summaryInitial], {
    exact: ['Tersinkron', 'Belum tersinkron: 0 (pending 0, gagal 0, konflik 0)', 'Server dev: online, 0 operasi, 0 entitas, 0 konflik'],
    substrings: ['Fake server development'],
  });
  evidence.screenshot(device, 'sync7b-status-awal.png');

  // 2) Perubahan lokal menghasilkan pending lalu tersinkron ke server.
  await createTask(device, TASK_1);
  await openSyncViaUi(device);
  top = readSyncTop(device);
  checkTexts(checks, 'P7B-02a', 'Perubahan lokal tampil sebagai pending sebelum dikirim', [top.status, top.unsynced], {
    exact: ['Menunggu sinkronisasi (1)', 'Belum tersinkron: 1 (pending 1, gagal 0, konflik 0)'],
  });
  await tapSyncButton(device, 'sync-run', 'tombol Sinkronkan sekarang');
  await waitForStatus(device, 'Tersinkron', 'setelah push pertama');
  top = readSyncTop(device);
  const summaryAfterFirst = await readFakeSummary(device);
  checkTexts(checks, 'P7B-02b', 'Push pertama membuat status tersinkron dan pending turun ke 0', [top.status, top.unsynced, top.lastResult, summaryAfterFirst], {
    exact: ['Tersinkron', 'Belum tersinkron: 0 (pending 0, gagal 0, konflik 0)', 'Server dev: online, 1 operasi, 1 entitas, 0 konflik'],
    substrings: ['push 1 operasi (1 ack)'],
  });
  const tasksAfterFirst = await taskTitlesPresent(device);
  checkTexts(checks, 'P7B-02c', 'Tugas pertama tampil tepat satu baris di daftar Tugas', tasksAfterFirst.strings, {
    exact: [TASK_1],
  });
  evidence.screenshot(device, 'sync7b-setelah-push-pertama.png');

  // 3) Offline replay: force-stop saat offline lalu online mengirim ulang tanpa duplikat.
  await openSyncScreen(device);
  await tapSyncButton(device, 'fake-sync-offline-toggle', 'tombol offline fake server');
  await sleep(800);
  const summaryOffline = await readFakeSummary(device);
  checkTexts(checks, 'P7B-03a', 'Fake server dapat diset offline', [summaryOffline], {
    exact: ['Server dev: offline, 1 operasi, 1 entitas, 0 konflik'],
  });

  await createTask(device, TASK_2);
  await openSyncScreen(device);
  top = readSyncTop(device);
  checkTexts(checks, 'P7B-03b', 'Tugas kedua saat offline tetap pending di perangkat', [top.unsynced], {
    substrings: ['Belum tersinkron: 1'],
  });

  device.forceStopExpo();
  await sleep(2000);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login setelah force-stop offline');
  await loginDevelopment(device, 'login setelah force-stop offline');
  const tasksAfterRestart = await taskTitlesPresent(device);
  checkTexts(checks, 'P7B-03c', 'Data lokal dan antrean bertahan setelah force-stop saat offline', tasksAfterRestart.strings, {
    exact: [TASK_1, TASK_2],
  });
  await openSyncScreen(device);
  top = readSyncTop(device);
  checkTexts(checks, 'P7B-03d', 'Antrean pending tetap 1 setelah restart saat offline', [top.unsynced], {
    substrings: ['Belum tersinkron: 1'],
  });
  const summaryAfterRestartOffline = await readFakeSummary(device);
  checkTexts(checks, 'P7B-03e', 'Server dev tetap offline setelah restart', [summaryAfterRestartOffline], {
    substrings: ['Server dev: offline'],
  });

  await tapSyncButton(device, 'fake-sync-offline-toggle', 'tombol online fake server');
  await sleep(800);
  await tapSyncButton(device, 'sync-retry-failed', 'tombol coba lagi / sinkronkan');
  await waitForStatus(device, 'Tersinkron', 'setelah online replay', 120000);
  top = readSyncTop(device);
  const summaryAfterReplay = await readFakeSummary(device);
  checkTexts(checks, 'P7B-03f', 'Online replay mengirim operasi tertunda tanpa duplikat', [top.status, top.unsynced, summaryAfterReplay], {
    exact: ['Tersinkron', 'Belum tersinkron: 0 (pending 0, gagal 0, konflik 0)', 'Server dev: online, 2 operasi, 2 entitas, 0 konflik'],
  });
  evidence.screenshot(device, 'sync7b-setelah-offline-replay.png');

  // 4) Konflik edit/edit: offline, edit lokal, inject remote edit, online, sync.
  await openSyncScreen(device);
  await tapSyncButton(device, 'fake-sync-offline-toggle', 'offline untuk menyiapkan konflik');
  await sleep(700);
  await editTaskTitle(device, TASK_1, TASK_1_LOCAL);
  await openSyncScreen(device);
  await tapSyncButton(device, 'fake-sync-inject-remote', 'tombol inject remote edit');
  await sleep(700);
  await tapSyncButton(device, 'fake-sync-offline-toggle', 'online untuk sync konflik');
  await sleep(700);
  await tapSyncButton(device, 'sync-run', 'tombol Sinkronkan sekarang untuk konflik');
  await waitForStatus(device, 'Ada 1 konflik menunggu pilihan', 'konflik edit/edit muncul', 120000);
  top = readSyncTop(device);
  checkTexts(checks, 'P7B-04a', 'Konflik edit/edit muncul dan belum ditimpa otomatis', [top.status, top.unsynced], {
    exact: ['Ada 1 konflik menunggu pilihan', 'Belum tersinkron: 1 (pending 0, gagal 0, konflik 1)'],
  });

  await scrollToTop(device, { maxScrolls: 14 });
  const conflictCollected = await collectAll(device, {
    hierarchy: () => ({ nodes: device.dumpHierarchy().nodes }),
    screenshot: () => ({}),
  }, 'sync7b-conflict-card', 8);
  checkTexts(checks, 'P7B-04b', 'Kartu konflik menampilkan jenis dan kedua versi lokal vs server', conflictCollected.strings, {
    substrings: [
      'Konflik 1: task',
      'Jenis: edit/edit (kedua sisi mengubah)',
      `Versi lokal:`,
      `title=${TASK_1_LOCAL}`,
      'Versi server:',
      `title=${TASK_1_SERVER}`,
      'Pakai versi lokal',
      'Pakai versi server',
    ],
  });
  evidence.screenshot(device, 'sync7b-konflik-edit-edit.png');

  const tasksDuringConflict = await taskTitlesPresent(device);
  checkTexts(checks, 'P7B-04c', 'Entitas lokal tetap menampilkan versi lokal selama konflik', tasksDuringConflict.strings, {
    exact: [TASK_1_LOCAL],
  });

  await openSyncScreen(device);
  await tapSyncButton(device, 'conflict-use-local-0', 'tombol Pakai versi lokal');
  await waitForStatus(device, 'Tersinkron', 'setelah resolusi pilih lokal', 120000);
  top = readSyncTop(device);
  const summaryAfterConflict = await readFakeSummary(device);
  checkTexts(checks, 'P7B-04d', 'Resolusi pilih lokal mengirim versi lokal dan menandai tersinkron', [top.status, top.unsynced, summaryAfterConflict], {
    exact: ['Tersinkron', 'Belum tersinkron: 0 (pending 0, gagal 0, konflik 0)', 'Server dev: online, 3 operasi, 2 entitas, 0 konflik'],
  });
  const tasksAfterResolve = await taskTitlesPresent(device);
  checkTexts(checks, 'P7B-04e', 'Daftar tugas menampilkan versi lokal hasil resolusi', tasksAfterResolve.strings, {
    exact: [TASK_1_LOCAL],
  });

  // 5) Failed permanen permission-denied + tombol coba lagi.
  await openSyncScreen(device);
  await tapSyncButton(device, 'fake-sync-fail-next', 'tombol penolakan server berikutnya');
  await createTask(device, TASK_3);
  await openSyncScreen(device);
  top = readSyncTop(device);
  checkTexts(checks, 'P7B-05a', 'Perubahan lokal ketiga menunggu sebelum push ditolak', [top.unsynced], {
    substrings: ['Belum tersinkron: 1'],
  });
  await tapSyncButton(device, 'sync-run', 'tombol Sinkronkan sekarang untuk permission-denied');
  await waitForStatus(device, 'Ada 1 operasi gagal', 'status failed permission-denied', 120000);
  top = readSyncTop(device);
  const failedStrings = await collectAll(device, {
    hierarchy: () => ({ nodes: device.dumpHierarchy().nodes }),
    screenshot: () => ({}),
  }, 'sync7b-failed', 6);
  checkTexts(checks, 'P7B-05b', 'Penolakan permanen menampilkan status gagal, pesan aman, dan data lokal tetap', [top.status, top.unsynced, ...failedStrings.strings], {
    exact: ['Ada 1 operasi gagal', 'Belum tersinkron: 1 (pending 0, gagal 1, konflik 0)', 'Sinkronisasi gagal', 'Akses sinkronisasi ditolak. Periksa akun dan aturan keamanan.', 'Coba lagi operasi gagal'],
  });
  evidence.screenshot(device, 'sync7b-failed-permission-denied.png');

  await tapSyncButton(device, 'sync-retry-failed', 'tombol Coba lagi operasi gagal');
  await waitForStatus(device, 'Tersinkron', 'setelah retry failed', 120000);
  top = readSyncTop(device);
  const summaryAfterRetry = await readFakeSummary(device);
  checkTexts(checks, 'P7B-05c', 'Tombol coba lagi mengirim ulang operasi failed dan status kembali tersinkron', [top.status, top.unsynced, summaryAfterRetry], {
    exact: ['Tersinkron', 'Belum tersinkron: 0 (pending 0, gagal 0, konflik 0)', 'Server dev: online, 4 operasi, 3 entitas, 0 konflik'],
  });

  // 6) Settings menampilkan status sinkronisasi memakai selector non-synced.
  await openSettings(device, 'Pengaturan status sinkronisasi');
  const settingsCollected = await collectAll(device, evidence, 'sync7b-settings', 16);
  checkTexts(checks, 'P7B-06', 'Kartu Pengaturan menampilkan status sinkronisasi memakai selector belum tersinkron', settingsCollected.strings, {
    substrings: [
      'Status sinkronisasi: Tersinkron',
      'Belum tersinkron: 0 (pending 0, gagal 0, konflik 0)',
      'Status sinkronisasi',
    ],
    absent: ['Sinkronisasi cloud belum tersedia. Operasi tertunda tetap disimpan di perangkat ini dan belum dikirim ke server.'],
  });

  // 7) Isolasi akun: logout dev -> register akun B -> server B terpisah -> kembali ke dev.
  await scrollToTop(device, { maxScrolls: 25 });
  await openLogoutDialog(device);
  await confirmLogout(device, 'logout akun dev');
  const stamp = Date.now();
  await registerAccount(device, {
    name: 'Pengguna 7B B',
    email: `phase7b.${stamp}@manxtask.test`,
    password: PASSWORD,
  });
  await openSyncScreen(device);
  await waitForStatus(device, 'Tersinkron', 'auto sync akun B', 120000);
  top = readSyncTop(device);
  const summaryB = await readFakeSummary(device);
  checkTexts(checks, 'P7B-07a', 'Akun B memakai server/antrean sendiri tanpa data akun A', [top.status, top.unsynced, summaryB], {
    exact: ['Tersinkron', 'Belum tersinkron: 0 (pending 0, gagal 0, konflik 0)', 'Server dev: online, 0 operasi, 0 entitas, 0 konflik'],
  });
  const tasksB = await taskTitlesPresent(device);
  checkTexts(checks, 'P7B-07b', 'Daftar tugas akun B kosong (tidak bocor dari akun A)', tasksB.strings, {
    absent: [TASK_1, TASK_1_LOCAL, TASK_2, TASK_3],
  });

  await openSettings(device, 'Pengaturan akhir akun B');
  await openLogoutDialog(device);
  await confirmLogout(device, 'logout akun B');
  await loginDevelopment(device, 'login kembali akun dev');
  const tasksBackA = await taskTitlesPresent(device);
  checkTexts(checks, 'P7B-07c', 'Kembali ke akun dev: data akun A tetap utuh', tasksBackA.strings, {
    exact: [TASK_1_LOCAL, TASK_2, TASK_3],
  });
  await openSyncScreen(device);
  const summaryBackA = await readFakeSummary(device);
  checkTexts(checks, 'P7B-07d', 'State server akun A tidak berubah setelah aktivitas akun B', [summaryBackA], {
    exact: ['Server dev: online, 4 operasi, 3 entitas, 0 konflik'],
  });
  evidence.screenshot(device, 'sync7b-akhir.png');
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'sync-two-device',
    command: process.argv.join(' '),
  });
  try {
    const info = device.deviceInfo();
    const evidence = createEvidence('sync-two-device', { deviceType: info.deviceType });
    const checks = createCheckList();
    const logcatStart = device.logcatNow();

    console.log('=== PHASE 7B E2E: SYNC TWO DEVICE (FAKE SERVER) ===');
    console.log(`Run ID : ${evidence.runId}`);
    console.log(`Git    : ${evidence.gitHead} (dirty=${evidence.git.dirty}, diffSha256=${evidence.git.diffSha256.slice(0, 16)}...)`);
    console.log(`Device : ${info.deviceType} | ${info.manufacturer} ${info.marketName || info.model} (${info.model}), Android ${info.androidRelease} (SDK ${info.sdk}), ABI ${info.abi}, ${info.resolution} @ ${info.density} dpi`);
    console.log(`Serial : ${device.serial}`);

    let failure = null;
    try {
      await run({ device, evidence, checks, info });
    } catch (error) {
      failure = error;
      console.error(`FLOW_ERROR: ${error?.stack || error}`);
    }

    const pid = device.getPid();
    const logcat = captureLogcat(device, evidence, 'sync-two-device-logcat.txt', logcatStart, pid);
    checks.check(
      'RT-01-RUNTIME',
      'Runtime error logcat kosong',
      { expected: '0 baris FATAL EXCEPTION / ReactNativeJS Error', evidence: [logcat.relativePath] },
      () => ({
        pass: logcat.errorLines.length === 0,
        actual:
          logcat.errorLines.length === 0
            ? `0 error pada PID ${pid} sejak ${logcatStart}`
            : `${logcat.errorLines.length} baris error: ${logcat.errorLines.slice(0, 5).join(' || ')}`,
      }),
    );
    checks.check(
      'SEC-01-NOLOG',
      'Logcat tidak memuat kata sandi uji',
      { expected: `kata sandi "${PASSWORD}" tidak muncul di logcat` },
      () => {
        const leaked = logcat.raw.includes(PASSWORD);
        return {
          pass: !leaked,
          actual: leaked ? 'kata sandi uji ditemukan di logcat' : 'kata sandi uji tidak ditemukan di logcat',
        };
      },
    );

    const finishedAt = new Date().toISOString();
    const summary = summarize(checks.checks);
    const report = {
      flow: 'sync-two-device',
      runId: evidence.runId,
      deviceType: info.deviceType,
      emulator: info.emulator,
      gitHead: evidence.gitHead,
      git: evidence.git,
      startedAt,
      finishedAt,
      expoUrl: EXPO_URL,
      syncMode: ['fake'],
      device: info,
      summary,
      checks: checks.checks,
      screenshots: evidence.screenshots,
      runtimeErrors: logcat.errorLines,
      logcatStart,
      logcatPid: pid,
      error: failure ? String(failure?.stack || failure) : null,
    };
    const reportName = `sync-two-device-${evidence.runId}.json`;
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
    console.log(`RUNTIME_ERRORS: ${logcat.errorLines.length}`);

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
  console.error('SYNC_TWO_DEVICE_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
