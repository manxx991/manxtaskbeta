#!/usr/bin/env node
// Phase 7A E2E: SQLite persistence across force-stop/restart, device theme preferences
// across logout/account switch/restart, and honest persistent storage labels.
//
// Jalankan dengan Metro default (SQLite, tanpa EXPO_PUBLIC_STORAGE_MODE=memory):
//   EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-persistence.mjs --serial=127.0.0.1:16384

import { createDevice } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import { openRoute, scrollToTop, sleep, tapSelector, waitFor } from '../adb/actions.mjs';
import { captureLogcat } from '../adb/logs.mjs';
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
  registerAccount,
  setThemeOption,
} from './phase7a-support.mjs';

const runtimeSegments = [];

async function readTasksStrings(device, evidence, prefix) {
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 20000, label: 'layar Tugas' });
  await sleep(600);
  return (await collectAll(device, evidence, prefix, 14)).strings;
}

async function run({ device, evidence, checks, info }) {
  const cleared = await clearExpoData(device);
  console.log(`[clear] ${cleared}`);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login setelah data dibersihkan');
  const loginStrings = (await collectAll(device, evidence, 'phase7a-persist-login', 2)).strings;
  checkTexts(checks, 'P7A-01', 'Layar login tampil setelah data aplikasi dibersihkan', loginStrings, {
    exact: ['Masuk ke akunmu', 'Email', 'Kata sandi'],
    absent: ['Ringkasan keuangan'],
  });

  await loginDevelopment(device);
  const homeInitial = (await collectAll(device, evidence, 'phase7a-persist-home-empty', 4)).strings;
  checkTexts(checks, 'P7A-02', 'Beranda kosong sebelum ada data', homeInitial, {
    substrings: ['Saldo total', 'Rp0'],
  });

  await openSettings(device, 'Pengaturan awal SQLite');
  const settingsInitial = (await collectAll(device, evidence, 'phase7a-persist-settings-initial', 16)).strings;
  checkTexts(
    checks,
    'P7A-03',
    'Kartu penyimpanan melaporkan SQLite persisten, bukan memori sementara',
    settingsInitial,
    {
      exact: [
        'Penyimpanan perangkat',
        'Mode penyimpanan: Penyimpanan perangkat.',
        'Operasi tertunda akun ini: 0',
        'Versi 0.1.0 • Mode pengembangan lokal (SQLite)',
      ],
      substrings: [
        'Data contoh berisi 13 entri + saldo awal dan tersimpan di penyimpanan perangkat ini.',
      ],
      absent: [
        'Memori sementara',
        'Mode penyimpanan: Memori sementara (development).',
        'Belum persisten',
        'Mode pengembangan lokal (memory)',
      ],
    },
  );
  checkTexts(checks, 'P7A-03b', 'Tombol diagnostik SQLite tersedia di Pengaturan', settingsInitial, {
    exact: [
      'Simulasikan data SQLite rusak (dev)',
      'Periksa cadangan data rusak (dev)',
      'Buka benchmark penyimpanan NFR-06 (dev)',
    ],
  });
  evidence.screenshot(device, 'phase7a-persist-settings-initial.png');

  // Muat data contoh (14 operasi pending) lewat UI.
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

  await openSettings(device, 'Pengaturan setelah data contoh');
  const settingsAfterDemo = (await collectAll(device, evidence, 'phase7a-persist-settings-demo', 16)).strings;
  checkTexts(checks, 'P7A-04', `Operasi pending data contoh tercatat ${DEMO_PENDING}`, settingsAfterDemo, {
    exact: [`Operasi tertunda akun ini: ${DEMO_PENDING}`],
    substrings: ['Penyimpanan perangkat'],
  });

  await setThemeOption(device, 'Terang');
  await sleep(700);
  const themeLight = await collectAll(device, evidence, 'phase7a-persist-theme-light', 6);
  checkTexts(checks, 'P7A-05', 'Tema Terang tersimpan sebagai preferensi perangkat', themeLight.strings, {
    exact: ['Tema aktif: light (preferensi: light)'],
  });

  const tasksAfterDemo = await readTasksStrings(device, evidence, 'phase7a-persist-tasks-demo');
  checkTexts(checks, 'P7A-06', 'Data contoh tersimpan di daftar Tugas', tasksAfterDemo, {
    substrings: [DEMO_TASK_1, DEMO_TASK_2],
    absent: ['Belum ada tugas'],
  });
  evidence.screenshot(device, 'phase7a-persist-tasks-demo.png');

  // Restart 1: force-stop -> launch -> login development (sesi dev memang tidak persisten).
  const logcatBeforeRestart = device.logcatNow();
  device.forceStopExpo();
  await sleep(2000);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login setelah force-stop pertama');
  await loginDevelopment(device, 'login setelah force-stop pertama');

  await openSettings(device, 'Pengaturan setelah restart pertama');
  const settingsAfterRestart = (await collectAll(device, evidence, 'phase7a-persist-settings-restart1', 16)).strings;
  checkTexts(
    checks,
    'P7A-07',
    'Setelah restart: tema Terang dan pending 14 tetap ada di SQLite',
    settingsAfterRestart,
    {
      exact: [
        'Tema aktif: light (preferensi: light)',
        `Operasi tertunda akun ini: ${DEMO_PENDING}`,
        'Mode penyimpanan: Penyimpanan perangkat.',
      ],
    },
  );
  const tasksAfterRestart = await readTasksStrings(device, evidence, 'phase7a-persist-tasks-restart1');
  checkTexts(checks, 'P7A-08', 'Setelah restart: data contoh tetap ada di daftar Tugas', tasksAfterRestart, {
    substrings: [DEMO_TASK_1, DEMO_TASK_2],
    absent: ['Belum ada tugas'],
  });
  evidence.screenshot(device, 'phase7a-persist-settings-after-restart.png');
  await captureRuntimeSegment(device, evidence, logcatBeforeRestart, 'restart1', runtimeSegments);

  // Ganti akun: logout A -> register B -> tema tetap -> logout B -> login A.
  await openSettings(device, 'Pengaturan sebelum logout A');
  const logoutDialogA = await openLogoutDialog(device);
  checkTexts(checks, 'P7A-09', 'Dialog logout memperingatkan pending dan menyatakan data tetap tersimpan', logoutDialogA, {
    substrings: [
      `Masih ada ${DEMO_PENDING} operasi tertunda`,
      'tidak dihapus saat Anda keluar',
      'Data tetap tersimpan di perangkat ini.',
    ],
  });
  await confirmLogout(device, 'logout akun A');

  const stamp = Date.now();
  const accountB = {
    name: 'Pengguna 7A B',
    email: `phase7a.persist.${stamp}@manxtask.test`,
    password: 'uji12345',
  };
  await registerAccount(device, accountB);
  const tasksB = await readTasksStrings(device, evidence, 'phase7a-persist-tasks-b');
  checkTexts(checks, 'P7A-10', 'Akun B baru melihat daftar Tugas kosong', tasksB, {
    substrings: ['Belum ada tugas'],
    absent: [DEMO_TASK_1, DEMO_TASK_2],
  });
  await openSettings(device, 'Pengaturan akun B');
  const settingsB = (await collectAll(device, evidence, 'phase7a-persist-settings-b', 16)).strings;
  checkTexts(
    checks,
    'P7A-11',
    'Ganti akun tidak mengubah preferensi tema perangkat',
    settingsB,
    {
      exact: ['Tema aktif: light (preferensi: light)', 'Operasi tertunda akun ini: 0'],
    },
  );

  await openLogoutDialog(device);
  await confirmLogout(device, 'logout akun B');
  await loginDevelopment(device, 'login kembali akun A');
  const tasksA2 = await readTasksStrings(device, evidence, 'phase7a-persist-tasks-a2');
  checkTexts(checks, 'P7A-12', 'Kembali ke akun A: data contoh masih ada', tasksA2, {
    substrings: [DEMO_TASK_1, DEMO_TASK_2],
    absent: ['Belum ada tugas'],
  });

  // Restart 2 setelah ganti akun: tema dan data tetap.
  device.forceStopExpo();
  await sleep(2000);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login setelah force-stop kedua');
  await loginDevelopment(device, 'login setelah force-stop kedua');
  await openSettings(device, 'Pengaturan setelah restart kedua');
  const settingsAfterRestart2 = (await collectAll(device, evidence, 'phase7a-persist-settings-restart2', 16)).strings;
  checkTexts(
    checks,
    'P7A-13',
    'Setelah ganti akun lalu restart: tema Terang dan data akun A tetap ada',
    settingsAfterRestart2,
    {
      exact: [
        'Tema aktif: light (preferensi: light)',
        `Operasi tertunda akun ini: ${DEMO_PENDING}`,
      ],
    },
  );
  const tasksAfterRestart2 = await readTasksStrings(device, evidence, 'phase7a-persist-tasks-restart2');
  checkTexts(checks, 'P7A-13b', 'Setelah restart kedua data contoh masih tampil', tasksAfterRestart2, {
    substrings: [DEMO_TASK_1, DEMO_TASK_2],
    absent: ['Belum ada tugas'],
  });

  // Kembalikan preferensi ke Ikuti sistem.
  await openSettings(device, 'Pengaturan sebelum restore tema');
  await setThemeOption(device, 'Ikuti sistem');
  await sleep(700);
  const themeSystem = await collectAll(device, evidence, 'phase7a-persist-theme-system', 6);
  checkTexts(checks, 'P7A-14', 'Tema dikembalikan ke Ikuti sistem', themeSystem.strings, {
    substrings: ['(preferensi: system)'],
  });

  // Pengaturan Tugas kembali normal untuk akun A.
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 20000, label: 'Tugas akhir' });
  await sleep(500);
  console.log(`[info] perangkat ${info.manufacturer} ${info.model} Android ${info.androidRelease} (SDK ${info.sdk})`);
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'phase7a-persistence',
    command: process.argv.join(' '),
  });
  try {
    const info = device.deviceInfo();
    const evidence = createEvidence('phase7a-persistence', { deviceType: info.deviceType });
    const checks = createCheckList();
    const logcatStart = device.logcatNow();

    console.log('=== PHASE 7A E2E: SQLITE PERSISTENCE + DEVICE THEME ===');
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
    const logcat = captureLogcat(device, evidence, 'phase7a-persistence-logcat.txt', logcatStart, pid);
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
      flow: 'phase7a-persistence',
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
    const reportName = `phase7a-persistence-${evidence.runId}.json`;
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
  console.error('PHASE7A_PERSISTENCE_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
