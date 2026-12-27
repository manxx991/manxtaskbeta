#!/usr/bin/env node
// Targeted navigation / task / schedule / finance regression setelah Phase 6A M5.
// Login memakai development auth in-memory, lalu menelusuri tab utama dan Pengaturan.
//
// Jalankan:
//   node mobile/e2e/flows/regression.mjs --serial=127.0.0.1:16384

import { createDevice, DEFAULT_EXPO_URL } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import { find, findOutOfBounds, stringsOfNodes } from '../adb/selectors.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import { collectScroll, scrollToTop, sleep, tapSelector, waitFor } from '../adb/actions.mjs';
import { resetAppToBeranda } from '../adb/appSession.mjs';
import { captureLogcat } from '../adb/logs.mjs';

const EXPO_URL = process.env.EXPO_URL || DEFAULT_EXPO_URL;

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
        actual:
          missing.length === 0 ? 'Semua kondisi teks terpenuhi' : `Gagal: ${missing.join(' ; ')}`,
      };
    },
  );
}

async function openTab(device, label) {
  await tapSelector(device, { desc: label }, {
    direction: 'none',
    label: `tab ${label}`,
    settle: 800,
  });
  await sleep(400);
}

async function run({ device, evidence, checks, info }) {
  // Bersihkan state dan login akun development.
  await resetAppToBeranda(device, EXPO_URL);

  // NAV-01: Beranda tampil dengan elemen navigasi utama.
  const homeDump = evidence.hierarchy(device, 'regression-beranda.xml');
  const homeStrings = stringsOfNodes(homeDump.nodes);
  checkTexts(checks, 'NAV-01', 'Beranda tampil dengan elemen utama dan 4 tab', homeStrings, {
    exact: [
      'Ringkasan keuangan',
      'Kelas berikutnya',
      'Tugas terdekat',
      'Beranda',
      'Tugas',
      'Jadwal',
      'Uang',
      'Tambah catatan',
    ],
    substrings: ['Pengguna Development'],
  });
  const homeOverflow = findOutOfBounds(homeDump.nodes, info.screen.width);
  checks.check(
    'NAV-01b',
    'Beranda tidak memiliki node keluar batas layar',
    { expected: `Semua bounds dalam 0..${info.screen.width} px` },
    () => ({
      pass: homeOverflow.length === 0,
      actual:
        homeOverflow.length === 0
          ? '0 node keluar batas'
          : `${homeOverflow.length} node: ${homeOverflow
              .slice(0, 3)
              .map((node) => `${node.text || node.contentDesc} ${JSON.stringify(node.bounds)}`)
              .join('; ')}`,
    }),
  );
  evidence.screenshot(device, 'regression-beranda.png');

  // NAV-02: tab Tugas.
  await openTab(device, 'Tugas');
  await waitFor(device, { text: 'Belum ada tugas' }, { timeout: 10000, label: 'layar Tugas' });
  const tasksDump = evidence.hierarchy(device, 'regression-tugas.xml');
  const tasksStrings = stringsOfNodes(tasksDump.nodes);
  checkTexts(checks, 'NAV-02', 'Tab Tugas menampilkan daftar kosong dan aksi tambah', tasksStrings, {
    exact: ['Tugas', 'Semua', 'Aktif', 'Selesai', 'Belum ada tugas', 'Tambah tugas'],
  });
  const tasksOverflow = findOutOfBounds(tasksDump.nodes, info.screen.width);
  checks.check(
    'NAV-02b',
    'Tab Tugas tidak memiliki node keluar batas layar',
    { expected: `Semua bounds dalam 0..${info.screen.width} px` },
    () => ({
      pass: tasksOverflow.length === 0,
      actual: `overflow=${tasksOverflow.length}`,
    }),
  );
  evidence.screenshot(device, 'regression-tugas.png');

  // NAV-03: tab Jadwal.
  await openTab(device, 'Jadwal');
  await waitFor(device, { text: 'Belum ada jadwal' }, { timeout: 10000, label: 'layar Jadwal' });
  const scheduleDump = evidence.hierarchy(device, 'regression-jadwal.xml');
  const scheduleStrings = stringsOfNodes(scheduleDump.nodes);
  checkTexts(checks, 'NAV-03', 'Tab Jadwal menampilkan tampilan harian/mingguan dan empty state', scheduleStrings, {
    exact: ['Jadwal', 'Harian', 'Mingguan', 'Belum ada jadwal', 'Tambah jadwal'],
  });
  const scheduleOverflow = findOutOfBounds(scheduleDump.nodes, info.screen.width);
  checks.check(
    'NAV-03b',
    'Tab Jadwal tidak memiliki node keluar batas layar',
    { expected: `Semua bounds dalam 0..${info.screen.width} px` },
    () => ({
      pass: scheduleOverflow.length === 0,
      actual: `overflow=${scheduleOverflow.length}`,
    }),
  );
  evidence.screenshot(device, 'regression-jadwal.png');

  // NAV-04: tab Uang (Keuangan).
  await openTab(device, 'Uang');
  await waitFor(device, { text: 'Total saldo saat ini' }, { timeout: 10000, label: 'layar Keuangan' });
  evidence.screenshot(device, 'regression-keuangan.png');
  const moneyCollected = await collectScroll(device, evidence, {
    prefix: 'regression-keuangan',
    maxScrolls: 6,
  });
  checkTexts(checks, 'NAV-04', 'Tab Uang menampilkan ringkasan keuangan akun development', moneyCollected.strings, {
    exact: ['Keuangan', 'Total saldo saat ini', 'Rp0', 'Saldo dompet', 'Cash', 'Cashless', 'Ringkasan bulanan'],
  });
  const moneyOverflow = moneyCollected.snapshots.flatMap((snapshot) =>
    findOutOfBounds(snapshot.nodes, info.screen.width),
  );
  checks.check(
    'NAV-04b',
    'Tab Uang tidak memiliki node keluar batas layar',
    { expected: `Semua bounds dalam 0..${info.screen.width} px` },
    () => ({
      pass: moneyOverflow.length === 0,
      actual: `overflow=${moneyOverflow.length}`,
    }),
  );

  // NAV-05: kembali ke Beranda (scroll ke atas karena tab Beranda mempertahankan posisi scroll).
  await openTab(device, 'Beranda');
  await waitFor(device, { text: 'Ringkasan keuangan' }, { timeout: 10000, label: 'Beranda kembali' });
  await scrollToTop(device, { maxScrolls: 10 });
  const backStrings = stringsOfNodes(device.dumpHierarchy().nodes);
  checkTexts(checks, 'NAV-05', 'Navigasi kembali ke Beranda berfungsi', backStrings, {
    exact: ['Ringkasan keuangan'],
    absent: ['Total saldo saat ini'],
  });

  // NAV-06: Pengaturan dan kartu branding.
  await tapSelector(device, { desc: 'Profil dan pengaturan' }, {
    direction: 'none',
    label: 'tombol Profil dan pengaturan',
    settle: 800,
  });
  await waitFor(device, { text: 'Profil dan pengaturan' }, {
    timeout: 10000,
    label: 'layar Pengaturan',
  });
  await scrollToTop(device, { maxScrolls: 10 });
  const settingsCollected = await collectScroll(device, evidence, {
    prefix: 'regression-pengaturan',
    maxScrolls: 25,
  });
  const settingsNodes = settingsCollected.snapshots.flatMap((snapshot) => snapshot.nodes);
  checkTexts(checks, 'NAV-06', 'Pengaturan menampilkan identitas akun dan kartu branding ManxTask', settingsCollected.strings, {
    exact: ['Profil dan pengaturan', 'Akun pengembangan', 'Tema', 'Keluar'],
    substrings: [
      'Pengguna Development',
      'dev@manxtask.local',
      'ManxTask',
      'Versi 0.1.0',
      'Mode pengembangan lokal (memory)',
    ],
  });
  const brandImage = find(settingsNodes, { id: 'brand-logo-image' });
  const settingsOverflow = settingsCollected.snapshots.flatMap((snapshot) =>
    findOutOfBounds(snapshot.nodes, info.screen.width),
  );
  checks.check(
    'NAV-06b',
    'Kartu branding memiliki logo mark tanpa overflow',
    { expected: 'brand-logo-image ada, 0 node overflow pada seluruh scroll Pengaturan' },
    () => ({
      pass: Boolean(brandImage) && settingsOverflow.length === 0,
      actual: brandImage
        ? `brand-logo-image ${brandImage.bounds.width}x${brandImage.bounds.height} px, overflow=${settingsOverflow.length}`
        : 'brand-logo-image tidak ditemukan',
    }),
  );
  evidence.screenshot(device, 'regression-pengaturan.png');

  // NAV-07: tombol kembali ke Beranda.
  await scrollToTop(device, { maxScrolls: 10 });
  await tapSelector(device, { desc: 'Kembali' }, {
    direction: 'none',
    label: 'tombol Kembali',
    settle: 800,
  });
  await waitFor(device, { text: 'Ringkasan keuangan' }, { timeout: 10000, label: 'Beranda dari Pengaturan' });
  const backHomeStrings = stringsOfNodes(device.dumpHierarchy().nodes);
  checkTexts(checks, 'NAV-07', 'Tombol Kembali dari Pengaturan menuju Beranda', backHomeStrings, {
    exact: ['Ringkasan keuangan'],
  });
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'regression',
    command: process.argv.join(' '),
  });
  try {
  const info = device.deviceInfo();
  const evidence = createEvidence('regression', { deviceType: info.deviceType });
  const checks = createCheckList();
  const logcatStart = device.logcatNow();

  console.log('=== TARGETED REGRESSION NAVIGATION / TASK / SCHEDULE / FINANCE ===');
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
  const logcat = captureLogcat(device, evidence, 'regression-logcat.txt', logcatStart, pid);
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

  const finishedAt = new Date().toISOString();
  const summary = summarize(checks.checks);
  const report = {
    flow: 'regression',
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
  const reportName = `regression-${evidence.runId}.json`;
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
  console.error('REGRESSION_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
