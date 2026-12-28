#!/usr/bin/env node
// Phase 7A E2E: Firebase Auth native (Firebase JS SDK + Auth Emulator).
// Prasyarat:
//   - npm run emulator:auth berjalan di host (127.0.0.1:9099)
//   - Metro dijalankan dengan EXPO_PUBLIC_FIREBASE_* + EXPO_PUBLIC_AUTH_MODE=firebase
//       + EXPO_PUBLIC_AUTH_EMULATOR=1
// Jalankan:
//   EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-firebase-auth.mjs --serial=127.0.0.1:16384

import { createDevice } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import { sleep, tapSelector, waitFor } from '../adb/actions.mjs';
import { captureLogcat } from '../adb/logs.mjs';
import {
  EXPO_URL,
  captureRuntimeSegment,
  checkTexts,
  clearExpoData,
  collectAll,
  confirmLogout,
  launchLoginScreen,
  openLogoutDialog,
  openSettings,
  registerAccount,
  typeInto,
} from './phase7a-support.mjs';

const PASSWORD = 'uji12345';
const WRONG_PASSWORD = 'salah12345';
const DISPLAY_NAME = 'Pengguna 7A';
const runtimeSegments = [];

async function readSettings(device, evidence, prefix) {
  await openSettings(device, 'Pengaturan akun Firebase');
  return (await collectAll(device, evidence, prefix, 16)).strings;
}

async function run({ device, evidence, checks }) {
  const cleared = await clearExpoData(device);
  console.log(`[clear] ${cleared}`);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login Firebase native');
  const loginStrings = (await collectAll(device, evidence, 'phase7a-firebase-login', 2)).strings;
  checkTexts(checks, 'P7A-A1', 'Layar login Firebase native tidak menampilkan auth memory development', loginStrings, {
    exact: ['Masuk ke akunmu', 'Belum punya akun? Buat akun'],
    absent: ['adapter in-memory', 'hanya tersimpan di memori perangkat ini'],
  });

  const email = `phase7a.${evidence.runId.replace(/[^0-9a-zA-Z]/g, '').slice(0, 24)}@manxtask.test`;
  console.log(`[email] ${email}`);
  await registerAccount(device, { name: DISPLAY_NAME, email, password: PASSWORD });
  const homeStrings = (await collectAll(device, evidence, 'phase7a-firebase-home', 4)).strings;
  checkTexts(checks, 'P7A-A2', 'Register Firebase berhasil dan masuk ke Beranda akun baru', homeStrings, {
    substrings: [DISPLAY_NAME, 'Ringkasan keuangan'],
    absent: ['Masuk ke akunmu'],
  });
  evidence.screenshot(device, 'phase7a-firebase-home.png');

  const settingsStrings = await readSettings(device, evidence, 'phase7a-firebase-settings');
  checkTexts(
    checks,
    'P7A-A3',
    'Pengaturan menampilkan email akun Firebase dan label akun yang jujur',
    settingsStrings,
    {
      exact: [email.toLowerCase(), 'Akun Firebase', 'Mode penyimpanan: Penyimpanan perangkat.', 'Operasi tertunda akun ini: 0'],
      absent: ['Akun pengembangan', 'Mode development: autentikasi memakai adapter in-memory'],
    },
  );
  evidence.screenshot(device, 'phase7a-firebase-settings.png');

  await openLogoutDialog(device);
  await confirmLogout(device, 'logout akun Firebase');
  const afterLogout = (await collectAll(device, evidence, 'phase7a-firebase-after-logout', 2)).strings;
  checkTexts(checks, 'P7A-A4', 'Logout Firebase kembali ke layar login', afterLogout, {
    exact: ['Masuk ke akunmu'],
    absent: ['Ringkasan keuangan'],
  });

  // Password salah -> error Firebase dipetakan ke pesan Indonesia.
  await typeInto(device, 'login-email', email, { label: 'email login salah' });
  await typeInto(device, 'login-password', WRONG_PASSWORD, { label: 'password salah' });
  await tapSelector(device, { id: 'login-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol masuk (password salah)',
    settle: 1200,
  });
  await sleep(1800);
  const wrongStrings = (await collectAll(device, evidence, 'phase7a-firebase-wrong-password', 3)).strings;
  checkTexts(checks, 'P7A-A5', 'Password salah ditolak dengan pesan auth/invalid-credential', wrongStrings, {
    exact: ['Belum berhasil masuk', 'Email atau kata sandi salah.'],
  });

  // Password benar -> masuk.
  await typeInto(device, 'login-password', PASSWORD, { label: 'password benar' });
  await tapSelector(device, { id: 'login-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol masuk (password benar)',
    settle: 1200,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 45000, label: 'Beranda setelah login Firebase benar' });
  await sleep(900);
  const homeAfterLogin = (await collectAll(device, evidence, 'phase7a-firebase-home-login', 4)).strings;
  checkTexts(checks, 'P7A-A6', 'Login Firebase dengan kredensial benar berhasil', homeAfterLogin, {
    substrings: [DISPLAY_NAME, 'Ringkasan keuangan'],
  });

  // Force-stop + relaunch: sesi Firebase dipulihkan dari persistensi AsyncStorage.
  const logcatBeforeRestart = device.logcatNow();
  await captureRuntimeSegment(
    device,
    evidence,
    logcatBeforeRestart,
    'firebase-before-restart',
    runtimeSegments,
  );
  device.forceStopExpo();
  await sleep(1800);
  device.launchExpo(EXPO_URL);
  try {
    await waitFor(device, { desc: 'Beranda' }, {
      timeout: 60000,
      label: 'Beranda setelah relaunch (restore sesi Firebase)',
    });
  } catch {
    // ditangani oleh check di bawah
  }
  const restoredNodes = device.dumpHierarchy().nodes;
  const restoredStrings = (await collectAll(device, evidence, 'phase7a-firebase-restore', 4)).strings;
  checks.check(
    'P7A-A7',
    'Sesi Firebase dipulihkan otomatis setelah force-stop + relaunch',
    { expected: 'Beranda tampil tanpa layar login, nama pengguna tampil' },
    () => {
      const hasLogin = restoredNodes.some((node) => node.resourceId === 'login-email');
      const hasHome = restoredStrings.some((value) => value.includes('Ringkasan keuangan'));
      const hasName = restoredStrings.some((value) => value.includes(DISPLAY_NAME));
      return {
        pass: !hasLogin && hasHome && hasName,
        actual: `login-email=${hasLogin}, Beranda=${hasHome}, nama=${hasName}`,
      };
    },
  );
  evidence.screenshot(device, 'phase7a-firebase-restored.png');

  // Logout eksplisit lalu restart: sesi harus tetap kosong (tidak auto-login).
  await openSettings(device, 'Pengaturan sebelum logout setelah restore');
  await openLogoutDialog(device);
  await confirmLogout(device, 'logout eksplisit sebelum restart');
  device.forceStopExpo();
  await sleep(1800);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login setelah explicit logout + restart');
  const afterLogoutRestart = (await collectAll(device, evidence, 'phase7a-firebase-logout-restart', 2)).strings;
  checkTexts(checks, 'P7A-A8', 'Logout eksplisit mengosongkan sesi yang bertahan setelah restart', afterLogoutRestart, {
    exact: ['Masuk ke akunmu'],
    absent: ['Ringkasan keuangan'],
  });
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'phase7a-firebase-auth',
    command: process.argv.join(' '),
  });
  try {
    const info = device.deviceInfo();
    const evidence = createEvidence('phase7a-firebase-auth', { deviceType: info.deviceType });
    const checks = createCheckList();
    const logcatStart = device.logcatNow();

    console.log('=== PHASE 7A E2E: FIREBASE AUTH NATIVE VIA AUTH EMULATOR ===');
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
    const logcat = captureLogcat(device, evidence, 'phase7a-firebase-auth-logcat.txt', logcatStart, pid);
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
      flow: 'phase7a-firebase-auth',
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
      logcatStart,
      logcatPid: pid,
      error: failure ? String(failure?.stack || failure) : null,
    };
    const reportName = `phase7a-firebase-auth-${evidence.runId}.json`;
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
  console.error('PHASE7A_FIREBASE_AUTH_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
