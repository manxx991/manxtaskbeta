#!/usr/bin/env node
// Physical Android Proof of Concept via ADB Wireless + Expo Go.
// Jalankan dari mana saja: node mobile/e2e/flows/smoke.mjs
//
// Alur:
// 1. Membuka ManxTask melalui Expo Go + deep link Metro.
// 2. Memastikan aplikasi terhubung ke Metro terbaru.
// 3. Mengambil screenshot Beranda.
// 4. Membaca UI hierarchy Beranda.
// 5. Membuka Pengaturan (Profil dan pengaturan).
// 6. Membuka Chart Probe.
// 7. Mengambil screenshot Probe A, B, dan C (satu viewport).
// 8. Memeriksa testID yang tersedia.
// 9. Memeriksa runtime error aplikasi dari logcat app-scoped.

import { createDevice, DEFAULT_EXPO_URL } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import {
  allStrings,
  find,
  findOutOfBounds,
  hasExactString,
  hasSubstring,
} from '../adb/selectors.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import {
  collectScroll,
  scrollToTop,
  sleep,
  tapSelector,
  waitFor,
} from '../adb/actions.mjs';
import { ensureDevelopmentLogin } from '../adb/appSession.mjs';
import { captureLogcat } from '../adb/logs.mjs';

const EXPO_URL = process.env.EXPO_URL || DEFAULT_EXPO_URL;
const HTTP_BASE = EXPO_URL.replace(/^exp:\/\//, 'http://');

async function fetchText(url, headers = {}) {
  const response = await fetch(url, {
    headers,
    signal: AbortSignal.timeout(15000),
  });
  return { status: response.status, body: await response.text() };
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'smoke',
    command: process.argv.join(' '),
  });
  try {
  const info = device.deviceInfo();
  const evidence = createEvidence('smoke', { deviceType: info.deviceType });
  const checks = createCheckList();
  const runtimeErrors = [];
  const logcatStart = device.logcatNow();

  // POC-01 device + koneksi dasar
  const targetApp = info.targetApp || null;
  const apkMode = targetApp?.mode === 'apk';
  checks.check(
    'POC-01',
    'Perangkat Android target terhubung dan terotorisasi (adb devices)',
    {
      expected: apkMode
        ? `Perangkat authorized, APK ${targetApp.package} terpasang (versionName), Android SDK >= 24, ABI tersedia`
        : 'Perangkat authorized, Expo Go 58.0.7 terpasang, Android SDK >= 24, ABI tersedia',
    },
    () => ({
      pass:
        (apkMode
          ? Boolean(targetApp.installed && targetApp.versionName)
          : info.expoGo.installed && info.expoGo.versionName === '58.0.7') &&
        info.sdk >= 24 &&
        Boolean(info.abi),
      actual:
        `${info.deviceType}${info.emulator ? ` (${info.emulator.instance}, platform ${info.emulator.platform})` : ''}: ` +
        `${info.manufacturer} ${info.marketName || info.model} (model ${info.model}), Android ${info.androidRelease} ` +
        `(SDK ${info.sdk}, build ${info.buildId}), ABI ${info.abi} [${info.abiList}], layar ${info.resolution} px, ` +
        `density ${info.density}, font_scale ${info.fontScale || '(default)'}, ` +
        (apkMode
          ? `APK ${targetApp.package} ${targetApp.versionName} (versionCode ${targetApp.versionCode})`
          : `Expo Go ${info.expoGo.versionName} (versionCode ${info.expoGo.versionCode}) paket ${info.expoGo.package}`),
    }),
  );

  // POC-02 buka langsung ManxTask via deep link Expo Go dari posisi bersih
  device.forceStopExpo();
  await sleep(1500);
  const launchOutput = device.launchExpo(EXPO_URL);
  const launchOk = /Status:\s*ok/.test(launchOutput);
  const loginResult = await ensureDevelopmentLogin(device);
  await waitFor(device, { text: 'Ringkasan keuangan' }, { timeout: 90000, label: 'Beranda ManxTask' });
  checks.check(
    'POC-02',
    apkMode
      ? 'Membuka ManxTask APK standalone'
      : 'Membuka ManxTask melalui Expo Go + deep link Metro',
    { expected: apkMode ? 'Launch MainActivity APK berhasil dan Beranda tampil' : `Launch exp://192.168.18.21:8081 berhasil dan Beranda tampil` },
    () => ({
      pass: launchOk,
      actual: `am start output: ${launchOutput.trim().split(/\r?\n/).join(' | ')} | auth: ${loginResult.alreadySignedIn ? 'sudah masuk' : 'login akun development'}`
    }),
  );

  // POC-03 screenshot Beranda
  const berandaShot = evidence.screenshot(device, 'beranda.png');
  checks.check(
    'POC-03',
    'Mengambil screenshot Beranda',
    { expected: 'Screenshot PNG Beranda tersimpan sebagai bukti perangkat' },
    () => ({
      pass: berandaShot.bytes > 1000,
      actual: `${berandaShot.relativePath} (${berandaShot.bytes} bytes, sha256 ${berandaShot.sha256.slice(0, 16)}...)`,
    }),
  );

  // POC-04 membaca UI hierarchy Beranda
  const berandaDump = evidence.hierarchy(device, 'beranda.xml');
  const berandaStrings = allStrings(berandaDump.nodes);
  const berandaExpected = [
    'Ringkasan keuangan',
    'Kelas berikutnya',
    'Tugas terdekat',
    'Beranda',
    'Tugas',
    'Jadwal',
    'Uang',
    'Tambah catatan',
  ];
  const berandaMissing = berandaExpected.filter((text) => !hasExactString(berandaStrings, text));
  if (!hasSubstring(berandaStrings, 'Pengguna Development')) berandaMissing.push('Pengguna Development');
  checks.check(
    'POC-04',
    'Membaca UI hierarchy Beranda',
    {
      expected: `UI hierarchy terbaca (${berandaDump.nodes.length} node) dan teks utama Beranda ditemukan`,
      evidence: [berandaDump.relativePath],
    },
    () => ({
      pass: berandaDump.nodes.length > 0 && berandaMissing.length === 0,
      actual:
        berandaMissing.length === 0
          ? `${berandaDump.nodes.length} node; semua teks utama ditemukan`
          : `${berandaDump.nodes.length} node; teks hilang: ${berandaMissing.join(', ')}`,
    }),
  );

  // POC-02b verifikasi Metro terbaru via HTTP status + manifest
  const statusRes = await fetchText(`${HTTP_BASE}/status`);
  const manifestRes = await fetchText(`${HTTP_BASE}/`, { 'expo-platform': 'android' });
  let manifestRuntime = null;
  try {
    manifestRuntime = JSON.parse(manifestRes.body).runtimeVersion ?? null;
  } catch {
    manifestRuntime = null;
  }
  checks.check(
    'POC-02b',
    'Metro merespons dan manifest memakai runtime Expo SDK 58',
    { expected: `status packager-status:running dan runtimeVersion exposdk:58.0.0` },
    () => ({
      pass:
        statusRes.body.includes('packager-status:running') &&
        manifestRuntime === 'exposdk:58.0.0',
      actual: `status HTTP ${statusRes.status} body "${statusRes.body.trim()}", manifest HTTP ${manifestRes.status} runtimeVersion ${manifestRuntime}`,
    }),
  );

  // POC-05 buka Pengaturan
  await tapSelector(device, { desc: 'Profil dan pengaturan' }, { direction: 'none' });
  await waitFor(device, { textIncludes: 'Tema aktif' }, { timeout: 10000, label: 'Profil dan pengaturan' });
  // Opsi tema dapat berada di bawah fold setelah kartu tambahan M2; kumpulkan seluruh layar
  // agar 5 teks wajib tetap diperiksa tanpa bergantung pada posisi scroll awal.
  const settingsCollected = await collectScroll(device, evidence, {
    prefix: 'settings-poc-05',
    maxScrolls: 8,
  });
  const settingsStrings = settingsCollected.strings;
  const settingsMissing = ['Profil dan pengaturan', 'Akun pengembangan', 'Tema', 'Terang', 'Gelap'].filter(
    (text) => !hasExactString(settingsStrings, text),
  );
  checks.check(
    'POC-05',
    'Membuka Pengaturan (Profil dan pengaturan)',
    { expected: 'Layar Profil dan pengaturan tampil dengan pilihan tema' },
    () => ({
      pass: settingsMissing.length === 0,
      actual:
        settingsMissing.length === 0
          ? `Layar Profil dan pengaturan tampil; tema: ${settingsStrings.find((s) => s.startsWith('Tema aktif'))}`
          : `Teks hilang: ${settingsMissing.join(', ')}`,
    }),
  );

  // POC-06 buka Chart Probe
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(
    device,
    { desc: 'Buka probe grafik (dev)' },
    { direction: 'down', maxScrolls: 8, label: 'tombol Buka probe grafik (dev)' },
  );
  await waitFor(device, { text: 'Probe A: React Native View' }, {
    timeout: 15000,
    label: 'layar Probe grafik',
  });
  const probeShot = evidence.screenshot(device, 'probe-top.png');
  const probeCollected = await collectScroll(device, evidence, {
    prefix: 'probe',
    maxScrolls: 4,
    screenshotEvery: true,
  });
  const probeStrings = probeCollected.strings;
  const probeNodes = probeCollected.snapshots.flatMap((snapshot) => snapshot.nodes);
  const probeExpected = [
    'Probe A: React Native View',
    'Probe B: Svg Circle',
    'Probe C: Donut 50/30/20',
    'Total',
    'Rp100.000',
  ];
  const probeMissing = probeExpected.filter((text) => !hasExactString(probeStrings, text));
  for (const measurement of [
    'Ukuran terukur: 200 x 100 dp',
    'Ukuran terukur: 120 x 120 dp',
    'Ukuran terukur: 160 x 160 dp',
  ]) {
    if (!hasSubstring(probeStrings, measurement)) probeMissing.push(measurement);
  }
  checks.check(
    'POC-06',
    'Membuka Chart Probe',
    {
      expected: 'Probe A, B, C tampil beserta ukuran terukur dan total Rp100.000',
      evidence: probeCollected.snapshots.map((snapshot) => snapshot.relativePath),
    },
    () => ({
      pass: probeMissing.length === 0,
      actual:
        probeMissing.length === 0
          ? 'Semua judul, ukuran terukur, dan total Rp100.000 ditemukan'
          : `Teks hilang: ${probeMissing.join(', ')}`,
    }),
  );

  // POC-07 screenshot Probe A, B, C
  const probeCDump = probeCollected.snapshots.find((snapshot) =>
    snapshot.strings.includes('Probe C: Donut 50/30/20'),
  );
  const probeCShot = probeCDump?.screenshot ?? probeShot;
  checks.visual('POC-07A', 'Probe A: dua batang vertikal hijau (80 dp) dan biru (40 dp)', {
    expected: 'Dua batang vertikal di dalam kotak 200 x 100 dp, hijau lebih tinggi dari biru',
    evidence: [probeShot.relativePath],
  });
  checks.visual('POC-07B', 'Probe B: lingkaran biru bergaris tebal tanpa isi', {
    expected: 'Cincin biru 120 x 120 dp, stroke tebal, tengah kosong',
    evidence: [probeShot.relativePath],
  });
  checks.visual('POC-07C', 'Probe C: donut tiga segmen 50/30/20 dengan total Rp100.000', {
    expected: 'Donut 160 x 160 dp, 3 segmen proporsi 50/30/20, teks Total dan Rp100.000 di tengah',
    evidence: [probeCShot.relativePath],
  });

  // POC-08 testID yang tersedia
  const density = info.screen.density || 160;
  const expectedWidth = (dp) => Math.round((dp * density) / 160);
  const probeIds = [
    { id: 'probe-a-view', dpWidth: 200, dpHeight: 100 },
    { id: 'probe-b-wrapper', dpWidth: 120, dpHeight: 120 },
    { id: 'probe-c-donut', dpWidth: 160, dpHeight: 160 },
  ];
  const idResults = probeIds.map((item) => {
    const node = find(probeNodes, { id: item.id });
    const ok =
      Boolean(node) &&
      Math.abs(node.bounds.width - expectedWidth(item.dpWidth)) <= 1 &&
      Math.abs(node.bounds.height - expectedWidth(item.dpHeight)) <= 1;
    return {
      id: item.id,
      found: Boolean(node),
      bounds: node ? node.bounds : null,
      expectedPx: `${expectedWidth(item.dpWidth)}x${expectedWidth(item.dpHeight)}`,
      pass: ok,
    };
  });
  checks.check(
    'POC-08',
    'Memeriksa testID yang tersedia',
    {
      expected:
        'resource-id probe-a-view, probe-b-wrapper, probe-c-donut ditemukan dengan ukuran sesuai dp',
      evidence: probeCollected.snapshots.map((snapshot) => snapshot.relativePath),
    },
    () => ({
      pass: idResults.every((row) => row.pass),
      actual: idResults
        .map(
          (row) =>
            `${row.id}: ${row.found ? `${row.bounds.width}x${row.bounds.height}px at (${row.bounds.left},${row.bounds.top})` : 'TIDAK DITEMUKAN'} (expected ${row.expectedPx})`,
        )
        .join('; '),
    }),
  );

  // Overflow horizontal pada layar Probe
  const overflow = probeCollected.snapshots.flatMap((snapshot) =>
    findOutOfBounds(snapshot.nodes, info.screen.width),
  );
  checks.check(
    'POC-08b',
    'Tidak ada elemen keluar batas layar pada Chart Probe',
    { expected: `Semua bounds dalam 0..${info.screen.width} px` },
    () => ({
      pass: overflow.length === 0,
      actual:
        overflow.length === 0
          ? 'Semua node berada di dalam lebar layar'
          : `${overflow.length} node keluar batas: ${overflow
              .slice(0, 5)
              .map((n) => `${n.text || n.contentDesc || n.className} ${JSON.stringify(n.bounds)}`)
              .join('; ')}`,
    }),
  );

  // POC-09 runtime error app-scoped
  const pid = device.getPid();
  const logcat = captureLogcat(device, evidence, 'smoke-logcat.txt', logcatStart, pid);
  runtimeErrors.push(...logcat.errorLines);
  checks.check(
    'POC-09',
    'Memeriksa runtime error aplikasi (logcat app-scoped)',
    {
      expected: 'Tidak ada FATAL EXCEPTION / ReactNativeJS Error pada proses Expo Go',
      evidence: [logcat.relativePath],
    },
    () => ({
      pass: logcat.errorLines.length === 0,
      actual:
        logcat.errorLines.length === 0
          ? `0 error pada logcat PID ${pid} sejak ${logcatStart}`
          : `${logcat.errorLines.length} baris error: ${logcat.errorLines.slice(0, 5).join(' || ')}`,
    }),
  );

  const finishedAt = new Date().toISOString();
  const summary = summarize(checks.checks);
  const report = {
    flow: 'smoke',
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
    logcatStart,
    logcatPid: pid,
  };
  const reportFile = evidence.writeReport(`smoke-${evidence.runId}.json`, report);

  console.log('=== SMOKE / PROOF OF CONCEPT ===');
  console.log(`Run ID : ${evidence.runId}`);
  console.log(`Git    : ${evidence.gitHead} (dirty=${evidence.git.dirty}, diffSha256=${evidence.git.diffSha256.slice(0, 16)}...)`);
  console.log(`Device : ${info.deviceType} | ${info.manufacturer} ${info.marketName || info.model} (${info.model}), Android ${info.androidRelease} (SDK ${info.sdk}), ABI ${info.abi}, ${info.resolution} @ ${info.density} dpi, Expo Go ${info.expoGo.versionName}`);
  console.log(`Serial : ${device.serial}`);
  console.log(`Metro  : ${EXPO_URL}`);
  for (const check of checks.checks) {
    console.log(`[${check.status}] ${check.id} ${check.name}`);
    console.log(`        expected: ${check.expected}`);
    console.log(`        actual  : ${check.actual}`);
    if (check.evidence?.length) console.log(`        evidence: ${check.evidence.join(', ')}`);
  }
  console.log(`SUMMARY: ${summary.PASS} PASS, ${summary.FAIL} FAIL, ${summary['NOT VERIFIED']} NOT VERIFIED`);
  console.log(`REPORT: ${reportFile.path}`);
  console.log(`RUNTIME_ERRORS: ${runtimeErrors.length}`);

  process.exitCode = summary.FAIL > 0 ? 1 : 0;
  } finally {
    deviceLock.release();
  }
}

main().catch((error) => {
  console.error('SMOKE_FLOW_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
