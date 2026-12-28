#!/usr/bin/env node
// Phase 7A E2E: benchmark NFR-06 di MuMuPlayer untuk 1.000 entitas bisnis + 100 pending.
// Jalankan dengan Metro default (SQLite, tanpa EXPO_PUBLIC_STORAGE_MODE=memory):
//   EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/phase7a-benchmark.mjs --serial=127.0.0.1:16384

import { createDevice } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import { openRoute, sleep, tapSelector, waitFor } from '../adb/actions.mjs';
import { captureLogcat } from '../adb/logs.mjs';
import {
  EXPO_URL,
  captureRuntimeSegment,
  checkTexts,
  clearExpoData,
  collectAll,
  launchLoginScreen,
  loginDevelopment,
} from './phase7a-support.mjs';

const EXPECTED_DATASET =
  'Dataset: 1000 entitas (700 transaksi, 150 tugas, 100 jadwal, 25 kategori, 25 pelajaran), 100 pending, 1 saldo awal';
const NFR_06_LIMIT_MS = 1000;
const EXPECTED_VERDICT = 'Kriteria NFR-06 terpenuhi (median dan p95 <= 1000 ms)';
const runtimeSegments = [];

function parseMs(strings, prefix) {
  const line = strings.find((value) => value.startsWith(prefix));
  if (!line) return null;
  const match = /([\d.]+) ms/.exec(line);
  return match ? Number(match[1]) : null;
}

function parseNumber(strings, prefix) {
  const line = strings.find((value) => value.startsWith(prefix));
  if (!line) return null;
  const match = /(\d+)/.exec(line.slice(prefix.length));
  return match ? Number(match[1]) : null;
}

function parseSamples(strings, prefix) {
  const line = strings.find((value) => value.startsWith(prefix));
  if (!line) return [];
  const raw = line.slice(prefix.length).trim();
  if (!raw) return [];
  return raw
    .split(',')
    .map((part) => Number(part.trim()))
    .filter((value) => Number.isFinite(value));
}

async function run({ device, evidence, checks }) {
  const cleared = await clearExpoData(device);
  console.log(`[clear] ${cleared}`);
  device.launchExpo(EXPO_URL);
  await launchLoginScreen(device, 'login sebelum benchmark');
  await loginDevelopment(device);

  const logcatStart = device.logcatNow();
  openRoute(device, EXPO_URL, '/storageBench');
  await waitFor(device, { id: 'storage-bench-run' }, { timeout: 30000, label: 'layar benchmark NFR-06' });
  await sleep(800);
  const beforeStrings = (await collectAll(device, evidence, 'phase7a-bench-before', 4)).strings;
  checkTexts(checks, 'P7A-B0', 'Layar benchmark menjelaskan dataset dan kriteria NFR-06', beforeStrings, {
    substrings: ['1.000 entitas bisnis', '5 pemanasan + 20 pengukuran', 'kriteria median dan p95 <= 1000 ms'],
  });

  const started = Date.now();
  await tapSelector(device, { id: 'storage-bench-run' }, {
    direction: 'none',
    label: 'tombol Jalankan benchmark NFR-06',
    settle: 500,
  });
  await waitFor(device, { id: 'bench-status' }, { timeout: 180000, label: 'hasil benchmark NFR-06' });
  const durationMs = Date.now() - started;
  await sleep(500);

  const strings = (await collectAll(device, evidence, 'phase7a-bench-result', 10)).strings;
  console.log(`[bench] durasi dari tap sampai hasil: ${durationMs} ms`);
  for (const line of strings.filter((value) => /^(Dataset|save|load|Ukuran|Kriteria)/.test(value))) {
    console.log(`[bench] ${line}`);
  }

  const saveMedian = parseMs(strings, 'save median:');
  const saveP95 = parseMs(strings, 'save p95:');
  const saveMax = parseMs(strings, 'save max:');
  const loadMedian = parseMs(strings, 'load median:');
  const loadP95 = parseMs(strings, 'load p95:');
  const loadMax = parseMs(strings, 'load max:');
  const dbSize = parseNumber(strings, 'Ukuran DB:');
  const saveFailures = parseNumber(strings, 'save gagal:');
  const saveSamples = parseSamples(strings, 'save samples ms:');
  const loadSamples = parseSamples(strings, 'load samples ms:');

  checkTexts(checks, 'P7A-B1', 'Dataset benchmark tepat 1.000 entitas + 100 pending + 1 saldo awal', strings, {
    exact: [EXPECTED_DATASET],
  });
  checks.check(
    'P7A-B2',
    `save median <= ${NFR_06_LIMIT_MS} ms`,
    { expected: `save median <= ${NFR_06_LIMIT_MS} ms; nilai aktual dicatat` },
    () => ({
      pass: saveMedian !== null && saveMedian <= NFR_06_LIMIT_MS,
      actual: `save median = ${saveMedian === null ? 'tidak terbaca' : `${saveMedian} ms`}`,
    }),
  );
  checks.check(
    'P7A-B3',
    `save p95 <= ${NFR_06_LIMIT_MS} ms`,
    { expected: `save p95 <= ${NFR_06_LIMIT_MS} ms; nilai aktual dicatat` },
    () => ({
      pass: saveP95 !== null && saveP95 <= NFR_06_LIMIT_MS,
      actual: `save p95 = ${saveP95 === null ? 'tidak terbaca' : `${saveP95} ms`}`,
    }),
  );
  checks.check(
    'P7A-B4',
    `load median <= ${NFR_06_LIMIT_MS} ms`,
    { expected: `load median <= ${NFR_06_LIMIT_MS} ms; nilai aktual dicatat` },
    () => ({
      pass: loadMedian !== null && loadMedian <= NFR_06_LIMIT_MS,
      actual: `load median = ${loadMedian === null ? 'tidak terbaca' : `${loadMedian} ms`}`,
    }),
  );
  checks.check(
    'P7A-B5',
    `load p95 <= ${NFR_06_LIMIT_MS} ms`,
    { expected: `load p95 <= ${NFR_06_LIMIT_MS} ms; nilai aktual dicatat` },
    () => ({
      pass: loadP95 !== null && loadP95 <= NFR_06_LIMIT_MS,
      actual: `load p95 = ${loadP95 === null ? 'tidak terbaca' : `${loadP95} ms`}`,
    }),
  );
  checks.check(
    'P7A-B6',
    'save tidak pernah gagal dan ukuran DB terukur',
    { expected: 'save gagal = 0; ukuran DB > 0 byte' },
    () => ({
      pass: saveFailures === 0 && dbSize !== null && dbSize > 0,
      actual: `save gagal = ${saveFailures}, ukuran DB = ${dbSize} byte`,
    }),
  );
  checkTexts(checks, 'P7A-B7', 'Verdict benchmark menyatakan kriteria NFR-06 terpenuhi', strings, {
    exact: [EXPECTED_VERDICT],
  });
  checks.check(
    'P7A-B8',
    'Sampel lengkap: 20 pengukuran save dan 20 pengukuran load',
    { expected: '20 sampel save + 20 sampel load' },
    () => ({
      pass: saveSamples.length === 20 && loadSamples.length === 20,
      actual: `save samples=${saveSamples.length}, load samples=${loadSamples.length}`,
    }),
  );

  evidence.screenshot(device, 'phase7a-bench-result.png');
  await captureRuntimeSegment(device, evidence, logcatStart, 'benchmark', runtimeSegments);
  console.log(
    `[bench] save median=${saveMedian}ms p95=${saveP95}ms max=${saveMax}ms | load median=${loadMedian}ms p95=${loadP95}ms max=${loadMax}ms | db=${dbSize} byte`,
  );
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'phase7a-benchmark',
    command: process.argv.join(' '),
  });
  try {
    const info = device.deviceInfo();
    const evidence = createEvidence('phase7a-benchmark', { deviceType: info.deviceType });
    const checks = createCheckList();
    const logcatStart = device.logcatNow();

    console.log('=== PHASE 7A E2E: BENCHMARK NFR-06 (SQLITE, 1.000 ENTITAS) ===');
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
    const logcat = captureLogcat(device, evidence, 'phase7a-benchmark-logcat.txt', logcatStart, pid);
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
      flow: 'phase7a-benchmark',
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
    const reportName = `phase7a-benchmark-${evidence.runId}.json`;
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
  console.error('PHASE7A_BENCHMARK_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
