#!/usr/bin/env node
// Phase 7A E2E: corrupt SQLite recovery, backup preservation, and device theme surviving
// corrupt account data. Run with Metro default (SQLite, tanpa EXPO_PUBLIC_STORAGE_MODE=memory):
//   EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-corrupt.mjs --serial=127.0.0.1:16384

import { createDevice } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import { openRoute, scrollToTop, sleep, tapSelector, waitFor } from '../adb/actions.mjs';
import { captureLogcat } from '../adb/logs.mjs';
import { stringsOfNodes } from '../adb/selectors.mjs';
import {
  DEMO_PENDING,
  DEMO_TASK_1,
  DEMO_TASK_2,
  EXPO_URL,
  captureRuntimeSegment,
  checkTexts,
  clearExpoData,
  collectAll,
  confirmLogout,
  launchLoginScreen,
  loginDevelopment,
  openLogoutDialog,
  openSettings,
  setThemeOption,
} from './phase7a-support.mjs';

const CORRUPT_RAW = '{data-rusak';
const CORRUPT_RAW_LENGTH = CORRUPT_RAW.length;
const BACKUP_INFO_TEXT = `Cadangan data rusak tersedia: ${CORRUPT_RAW_LENGTH} karakter`;
const runtimeSegments = [];

async function run({ device, evidence, checks }) {
  const cleared = await clearExpoData(device);
  console.log(`[clear] ${cleared}`);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login sebelum uji corrupt');
  await loginDevelopment(device);

  // Siapkan data untuk dibuktikan tidak hilang diam-diam lalu dipulihkan lewat backup.
  await openSettings(device, 'Pengaturan sebelum data contoh');
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { text: 'Muat data contoh' }, {
    direction: 'down',
    maxScrolls: 24,
    label: 'tombol Muat data contoh',
    settle: 700,
  });
  await waitFor(device, { textIncludes: 'Muat data contoh?' }, { timeout: 8000, label: 'alert Muat data contoh' });
  await sleep(300);
  await tapSelector(device, { text: 'MUAT DATA CONTOH' }, {
    direction: 'none',
    label: 'konfirmasi Muat data contoh',
    settle: 1200,
  });
  await sleep(1800);

  await setThemeOption(device, 'Gelap');
  await sleep(700);
  const themeBefore = collectAll(device, evidence, 'phase7a-corrupt-theme-dark', 8);
  checkTexts(checks, 'P7A-C0', 'Tema Gelap aktif sebelum data dirusak', (await themeBefore).strings, {
    exact: ['Tema aktif: dark (preferensi: dark)'],
  });

  // Tulis data rusak ke SQLite lewat tombol diagnostik development.
  await openSettings(device, 'Pengaturan sebelum corrupt');
  const logcatBeforeCorrupt = device.logcatNow();
  await tapSelector(device, { id: 'simulate-corrupt-sqlite' }, {
    direction: 'down',
    maxScrolls: 60,
    label: 'tombol Simulasikan data SQLite rusak (dev)',
    settle: 500,
  });
  await waitFor(device, { id: 'storage-issue-title' }, { timeout: 30000, label: 'layar storage issue corrupt' });
  await sleep(800);

  const issueStrings = (await collectAll(device, evidence, 'phase7a-corrupt-issue', 6)).strings;
  checkTexts(checks, 'P7A-C1', 'Layar blocked menampilkan pesan corrupt aman dan tombol pemulihan', issueStrings, {
    exact: [
      'Data lokal belum bisa dibaca',
      'Data tersimpan bukan JSON yang sah. Data mentah tidak ditimpa.',
      'Data lama tidak ditimpa atau dihapus. Aplikasi menahan perubahan sampai data berhasil dimuat.',
      'Coba muat ulang',
      'Bagikan cadangan mentah',
      'Mulai dari data kosong',
    ],
    absent: [CORRUPT_RAW, '"version"', 'Memori sementara'],
  });
  evidence.screenshot(device, 'phase7a-corrupt-issue.png');

  // Retry load masih corrupt karena data mentah belum ditimpa.
  await tapSelector(device, { id: 'storage-retry-load' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'tombol Coba muat ulang',
    settle: 800,
  });
  await sleep(1500);
  const afterRetryStrings = (await collectAll(device, evidence, 'phase7a-corrupt-retry', 6)).strings;
  checkTexts(checks, 'P7A-C2', 'Retry load tetap corrupt dan tidak menampilkan payload mentah', afterRetryStrings, {
    exact: ['Data lokal belum bisa dibaca'],
    absent: [CORRUPT_RAW],
  });
  await captureRuntimeSegment(device, evidence, logcatBeforeCorrupt, 'corrupt', runtimeSegments);

  // Mulai dari data kosong: konfirmasi eksplisit -> backup -> state kosong.
  await scrollToTop(device, { maxScrolls: 10 });
  await tapSelector(device, { id: 'storage-start-fresh' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'tombol Mulai dari data kosong',
    settle: 700,
  });
  await waitFor(device, { textIncludes: 'Mulai dari data kosong?' }, { timeout: 8000, label: 'alert konfirmasi mulai kosong' });
  await sleep(300);
  const alertStrings = stringsOfNodes(device.dumpHierarchy().nodes);
  checkTexts(checks, 'P7A-C3', 'Konfirmasi reset menjelaskan backup lebih dulu', alertStrings, {
    exact: ['Mulai dari data kosong?', 'BATAL', 'MULAI DARI DATA KOSONG'],
    substrings: ['disalin ke cadangan terlebih dahulu'],
  });
  await tapSelector(device, { text: 'MULAI DARI DATA KOSONG' }, {
    direction: 'none',
    label: 'konfirmasi MULAI DARI DATA KOSONG',
    settle: 1200,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 20000, label: 'Beranda setelah mulai dari data kosong' });
  await sleep(1000);

  const homeAfterFresh = (await collectAll(device, evidence, 'phase7a-corrupt-home-fresh', 4)).strings;
  checkTexts(checks, 'P7A-C4', 'Setelah reset, Beranda kosong dan aplikasi tidak blocked', homeAfterFresh, {
    substrings: ['Saldo total', 'Rp0', 'Belum ada tugas'],
    absent: ['Data lokal belum bisa dibaca'],
  });

  await openSettings(device, 'Pengaturan setelah mulai dari data kosong');
  const settingsAfterFresh = (await collectAll(device, evidence, 'phase7a-corrupt-settings-fresh', 16)).strings;
  checkTexts(
    checks,
    'P7A-C5',
    'Tema perangkat tetap Gelap dan antrean akun kosong setelah reset data rusak',
    settingsAfterFresh,
    {
      exact: [
        'Tema aktif: dark (preferensi: dark)',
        'Mode penyimpanan: Penyimpanan perangkat.',
        'Operasi tertunda akun ini: 0',
      ],
    },
  );

  // Backup data rusak tetap dapat dibaca lewat repository.
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { id: 'check-corrupt-backup' }, {
    direction: 'down',
    maxScrolls: 60,
    label: 'tombol Periksa cadangan data rusak (dev)',
    settle: 700,
  });
  await sleep(600);
  const backupInfoStrings = (await collectAll(device, evidence, 'phase7a-corrupt-backup-info', 16)).strings;
  checkTexts(checks, 'P7A-C6', 'Cadangan data rusak tersedia dan dapat dibaca kembali', backupInfoStrings, {
    exact: [BACKUP_INFO_TEXT],
    absent: [CORRUPT_RAW],
  });
  evidence.screenshot(device, 'phase7a-corrupt-settings-backup.png');

  // Restart: backup, tema, dan state kosong tetap ada.
  const logcatBeforeRestart = device.logcatNow();
  device.forceStopExpo();
  await sleep(2000);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login setelah restart pasca corrupt');
  await loginDevelopment(device, 'login setelah restart pasca corrupt');

  await openSettings(device, 'Pengaturan setelah restart pasca corrupt');
  const settingsAfterRestart = (await collectAll(device, evidence, 'phase7a-corrupt-settings-restart', 16)).strings;
  checkTexts(
    checks,
    'P7A-C7',
    'Setelah restart: tema Gelap dan penyimpanan persisten tetap aktif',
    settingsAfterRestart,
    {
      exact: [
        'Tema aktif: dark (preferensi: dark)',
        'Mode penyimpanan: Penyimpanan perangkat.',
        'Operasi tertunda akun ini: 0',
      ],
    },
  );

  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { id: 'check-corrupt-backup' }, {
    direction: 'down',
    maxScrolls: 60,
    label: 'tombol Periksa cadangan data rusak (dev) kedua',
    settle: 700,
  });
  await sleep(600);
  const backupAfterRestart = (await collectAll(device, evidence, 'phase7a-corrupt-backup-restart', 16)).strings;
  checkTexts(checks, 'P7A-C8', 'Cadangan data rusak tetap tersedia setelah restart', backupAfterRestart, {
    exact: [BACKUP_INFO_TEXT],
  });

  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 20000, label: 'Tugas setelah restart' });
  await sleep(600);
  const taskStrings = (await collectAll(device, evidence, 'phase7a-corrupt-tasks-restart', 14)).strings;
  checkTexts(checks, 'P7A-C9', 'Data akun tetap kosong setelah reconnect (tidak ada data lama muncul kembali)', taskStrings, {
    substrings: ['Belum ada tugas'],
    absent: [DEMO_TASK_1, DEMO_TASK_2],
  });

  await captureRuntimeSegment(device, evidence, logcatBeforeRestart, 'post-restart', runtimeSegments);

  // Logout untuk memastikan dialog logout bekerja pada state kosong, lalu login dev lagi.
  await openSettings(device, 'Pengaturan akhir corrupt');
  await openLogoutDialog(device);
  await confirmLogout(device, 'logout akhir akun dev');
  await loginDevelopment(device, 'login akhir akun dev');
  console.log(`[info] DEMO_PENDING=${DEMO_PENDING}, ukuran raw rusak=${CORRUPT_RAW_LENGTH}`);
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'phase7a-corrupt',
    command: process.argv.join(' '),
  });
  try {
    const info = device.deviceInfo();
    const evidence = createEvidence('phase7a-corrupt', { deviceType: info.deviceType });
    const checks = createCheckList();
    const logcatStart = device.logcatNow();

    console.log('=== PHASE 7A E2E: CORRUPT SQLITE RECOVERY & BACKUP ===');
    console.log(`Run ID : ${evidence.runId}`);
    console.log(`Git    : ${evidence.gitHead} (dirty=${evidence.git.dirty})`);
    console.log(`Device : ${info.deviceType} | ${info.manufacturer} ${info.marketName || info.model} (${info.model}), Android ${info.androidRelease} (SDK ${info.sdk}), ${info.resolution} @ ${info.density} dpi`);
    console.log(`Serial : ${device.serial}`);

    let failure = null;
    try {
      await run({ device, evidence, checks, info });
    } catch (error) {
      failure = error;
      console.error(`FLOW_ERROR: ${error?.stack || error}`);
    }

    const pid = device.getPid();
    const logcat = captureLogcat(device, evidence, 'phase7a-corrupt-logcat.txt', logcatStart, pid);
    const segmentErrors = runtimeSegments.flatMap((segment) => segment.errorLines);
    checks.check(
      'RT-01-RUNTIME',
      'Runtime error logcat kosong',
      { expected: '0 baris FATAL EXCEPTION / ReactNativeJS Error', evidence: [logcat.relativePath] },
      () => ({
        pass: logcat.errorLines.length === 0 && segmentErrors.length === 0,
        actual:
          logcat.errorLines.length === 0 && segmentErrors.length === 0
            ? `0 error pada PID ${pid} sejak ${logcatStart}; ${runtimeSegments.length} segmen runtime tambahan bersih`
            : `${logcat.errorLines.length + segmentErrors.length} baris error: ${[...logcat.errorLines, ...segmentErrors].slice(0, 5).join(' || ')}`,
      }),
    );

    const finishedAt = new Date().toISOString();
    const summary = summarize(checks.checks);
    const report = {
      flow: 'phase7a-corrupt',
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
      runtimeErrors: logcat.errorLines,
      runtimeSegments,
      logcatStart,
      logcatPid: pid,
      error: failure ? String(failure?.stack || failure) : null,
    };
    const reportName = `phase7a-corrupt-${evidence.runId}.json`;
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
  console.error('PHASE7A_CORRUPT_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
