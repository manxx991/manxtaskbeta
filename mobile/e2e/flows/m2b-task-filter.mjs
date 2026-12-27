#!/usr/bin/env node
// Phase 6B M2-B E2E: task subject filter (BottomSheet, draft/applied, archived, isolation).
//
// Jalankan:
//   node mobile/e2e/flows/m2b-task-filter.mjs --part=main --serial=127.0.0.1:16384
//   node mobile/e2e/flows/m2b-task-filter.mjs --part=responsive --serial=127.0.0.1:16384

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
const PART = process.argv.find((arg) => arg.startsWith('--part='))?.split('=')[1] || 'main';

const DEV_EMAIL = 'dev@manxtask.local';
const DEV_PASSWORD = 'dev-password';
const NEW_EMAIL = 'filter.e2e@manxtask.test';
const NEW_PASSWORD = 'uji12345';
const NEW_NAME = 'Pengguna Filter Uji';

const FIXTURE_BATCH = 'm2b-task-fixture-v1';
const DEV_UID = 'dev-user-1';
const subjectId = (suffix) => `${FIXTURE_BATCH}:${DEV_UID}:subject:${suffix}`;
const S_MAT = subjectId('01');
const S_PROG = subjectId('02');
const S_ENG = subjectId('03');
const S_LONG = subjectId('04');
const S_ARCH = subjectId('archived');
const LONG_NAME = 'Fisika Kuantum dan Mekanika Statistik Lanjut';

const TITLES = {
  t1: 'Latihan integral',
  t2: 'Build Expo',
  t3: 'Essay summary',
  t4: 'Problem set kuantum',
  t5: 'Tugas tanpa pelajaran',
  t6: 'Kuis terlambat',
  t7: 'Tugas selesai matematika',
  t8: 'Tugas selesai tanpa pelajaran',
  t9: 'Tugas arsip sejarah',
};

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
  const saved = evidence.log(`m2b-runtime-${label}.txt`, raw);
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
  await scrollToTop(device, { maxScrolls: 20 });
}

async function logoutFromSettings(device, label = 'logout') {
  await tapSelector(device, { id: 'logout-button' }, {
    direction: 'down',
    maxScrolls: 10,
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
  await waitFor(device, { text: 'Masuk ke akunmu' }, { timeout: 15000, label: `${label}: login` });
}

async function loadTaskFixture(device) {
  await openSettings(device, 'settings untuk fixture');
  await tapSelector(device, { id: 'load-task-fixture-button' }, {
    direction: 'down',
    maxScrolls: 45,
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

async function openTasksScreen(device, label = 'layar Tugas') {
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 20000, label });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 30 });
}

async function collectTasks(device, evidence, prefix) {
  await scrollToTop(device, { maxScrolls: 25 });
  const collected = await collectScroll(device, evidence, { prefix, maxScrolls: 18 });
  await scrollToTop(device, { maxScrolls: 25 });
  return collected.strings;
}

async function openFilterSheet(device) {
  const isOpen = () => Boolean(find(device.dumpHierarchy().nodes, { text: 'Terapkan filter' }));
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    if (isOpen()) {
      await sleep(300);
      return;
    }
    await tapSelector(device, { id: 'task-subject-filter-button' }, {
      direction: 'none',
      label: 'tombol Filter pelajaran',
      settle: 600,
    });
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
      if (isOpen()) {
        await sleep(300);
        return;
      }
      await sleep(400);
    }
    console.log(`[openFilterSheet] sheet belum tampil pada percobaan ${attempt}`);
  }
  throw new Error('Sheet filter tidak terbuka setelah 3 percobaan');
}

async function tapTaskTitle(device, title, label) {
  await scrollToTop(device, { maxScrolls: 25 });
  for (let index = 0; index <= 12; index += 1) {
    const node = find(device.dumpHierarchy().nodes, { text: title });
    if (node && node.bounds.height > 0 && node.bounds.bottom > node.bounds.top) {
      device.tapXY(node.bounds.centerX, node.bounds.centerY);
      await sleep(700);
      return node;
    }
    await scrollDown(device);
  }
  throw new Error(`Tugas tidak ditemukan di daftar: ${label || title}`);
}

async function closeFilterSheet(device) {
  await tapSelector(device, { desc: 'Tutup' }, {
    direction: 'none',
    label: 'tutup sheet filter',
    settle: 500,
  });
  for (let index = 0; index < 15; index += 1) {
    if (!find(device.dumpHierarchy().nodes, { text: 'Terapkan filter' })) break;
    await sleep(300);
  }
  await sleep(200);
}

async function scrollSheet(device, direction = 'down') {
  // Swipe di area daftar sheet (di bawah header sheet, di atas footer) agar tetap bekerja
  // ketika footer menumpuk pada font besar.
  const screen = device.getScreen();
  const x = Math.round(screen.width / 2);
  if (direction === 'up') {
    device.swipe(
      x,
      Math.round(screen.height * 0.47),
      x,
      Math.round(screen.height * 0.73),
      400,
    );
  } else {
    device.swipe(
      x,
      Math.round(screen.height * 0.63),
      x,
      Math.round(screen.height * 0.37),
      400,
    );
  }
  await sleep(550);
}

async function scrollSheetToTop(device) {
  let previous = null;
  for (let index = 0; index < 40; index += 1) {
    const current = stringsOfNodes(device.dumpHierarchy().nodes).join('|');
    if (current === previous) break;
    previous = current;
    await scrollSheet(device, 'up');
  }
}

async function collectSheet(device, evidence, prefix, { screenshot = null } = {}) {
  await scrollSheetToTop(device);
  if (screenshot) evidence.screenshot(device, screenshot);
  const snapshots = [];
  const all = new Set();
  let previous = null;
  for (let index = 0; index <= 40; index += 1) {
    const dump = evidence.hierarchy(device, `${prefix}-${index}.xml`);
    const strings = stringsOfNodes(dump.nodes);
    for (const value of strings) all.add(value);
    snapshots.push({ index, nodes: dump.nodes, strings });
    const signature = strings.join('|');
    if (signature === previous || index === 40) break;
    previous = signature;
    await scrollSheet(device, 'down');
  }
  return {
    strings: [...all],
    nodes: snapshots.flatMap((snapshot) => snapshot.nodes),
    snapshots,
  };
}

async function tapSheetOption(device, optionId) {
  await scrollSheetToTop(device);
  for (let index = 0; index <= 40; index += 1) {
    const node = find(device.dumpHierarchy().nodes, { id: optionId });
    if (node && node.bounds.height > 0 && node.bounds.bottom > node.bounds.top) {
      device.tapXY(node.bounds.centerX, node.bounds.centerY);
      await sleep(400);
      return node;
    }
    await scrollSheet(device, 'down');
  }
  throw new Error(`Opsi filter tidak ditemukan setelah scroll: ${optionId}`);
}

async function tapSheetControl(device, testId, label, { settle = 700 } = {}) {
  const node = find(device.dumpHierarchy().nodes, { id: testId });
  if (!node || node.bounds.height === 0) {
    throw new Error(`Kontrol sheet tidak ditemukan: ${label}`);
  }
  device.tapXY(node.bounds.centerX, node.bounds.centerY);
  await sleep(settle);
  return node;
}

async function applySheet(device) {
  await tapSheetControl(device, 'task-filter-apply', 'tombol Terapkan filter', { settle: 700 });
  await sleep(400);
}

async function selectStatus(device, value) {
  await tapSelector(device, { id: `task-status-filter-${value}` }, {
    direction: 'none',
    label: `filter status ${value}`,
    settle: 600,
  });
}

async function dumpFilterButton(device) {
  const nodes = device.dumpHierarchy().nodes;
  const button = find(nodes, { id: 'task-subject-filter-button' });
  const clear = find(nodes, { id: 'task-subject-filter-clear' });
  return {
    nodes,
    description: button ? button.contentDesc : null,
    clearVisible: Boolean(clear),
  };
}

function checkStrings(checks, id, name, strings, { present = [], absent = [] } = {}) {
  return checks.check(
    id,
    name,
    {
      expected: `ADA: ${present.join(' ; ') || '-'} | TIDAK ADA: ${absent.join(' ; ') || '-'}`,
    },
    () => {
      const missing = present.filter((text) => !hasSubstring(strings, text));
      const stillThere = absent.filter((text) => hasSubstring(strings, text));
      return {
        pass: missing.length === 0 && stillThere.length === 0,
        actual:
          missing.length === 0 && stillThere.length === 0
            ? 'Semua kondisi teks terpenuhi'
            : `hilang: [${missing.join(', ')}] ; masih ada: [${stillThere.join(', ')}]`,
      };
    },
  );
}

async function runMain({ device, evidence, checks, info }) {
  // 1. Login dev, muat fixture, buka Tugas.
  device.forceStopExpo();
  await sleep(1500);
  await launchLoginScreen(device, 'layar login awal');
  await loginDevFromLoginScreen(device, 'login dev');
  await loadTaskFixture(device);
  await openTasksScreen(device);

  const allTitles = Object.values(TITLES);
  const initial = await collectTasks(device, evidence, 'm2b-initial');
  checkStrings(checks, 'FILTER-01', 'Daftar Tugas awal memuat 9 tugas fixture dalam 3 section', initial, {
    present: [...allTitles, 'Terlambat', 'Mendatang', 'Selesai'],
  });
  const filterButtonInitial = await dumpFilterButton(device);
  checks.check(
    'FILTER-01b',
    'Filter pelajaran default adalah Semua dan tidak aktif',
    { expected: "tombol 'Filter mata kuliah' dan tidak ada tombol hapus filter" },
    () => ({
      pass:
        filterButtonInitial.description === 'Filter mata kuliah' &&
        !filterButtonInitial.clearVisible,
      actual: `desc=${JSON.stringify(filterButtonInitial.description)}, clear=${filterButtonInitial.clearVisible}`,
    }),
  );
  evidence.screenshot(device, 'm2b-tasks-initial.png');

  // 2. Isi sheet: semua, tanpa, 20 aktif, arsip direferensikan, nama panjang.
  await openFilterSheet(device);
  const sheetAll = await collectSheet(device, evidence, 'm2b-sheet-all', {
    screenshot: 'm2b-sheet-top.png',
  });
  const activeOptionMissing = [];
  for (let i = 1; i <= 20; i += 1) {
    const id = `task-filter-option-${subjectId(String(i).padStart(2, '0'))}`;
    if (!find(sheetAll.nodes, { id })) activeOptionMissing.push(id);
  }
  checks.check(
    'FILTER-02',
    'Sheet menampilkan Semua, Tanpa, 20 pelajaran aktif, dan pelajaran arsip bertanda Arsip',
    {
      expected:
        'semua 20 option ID aktif ada; teks Semua mata kuliah, Tanpa mata kuliah, nama panjang, Sejarah Indonesia, Arsip, Reset filter, Terapkan filter',
    },
    () => ({
      pass:
        activeOptionMissing.length === 0 &&
        hasText(sheetAll.strings, 'Semua mata kuliah') &&
        hasText(sheetAll.strings, 'Tanpa mata kuliah') &&
        hasSubstring(sheetAll.strings, LONG_NAME) &&
        hasSubstring(sheetAll.strings, 'Sejarah Indonesia') &&
        hasText(sheetAll.strings, 'Arsip') &&
        hasText(sheetAll.strings, 'Reset filter') &&
        hasText(sheetAll.strings, 'Terapkan filter'),
      actual: `missingActiveOptions=${activeOptionMissing.length}, hasLongName=${hasSubstring(sheetAll.strings, LONG_NAME)}, hasArsip=${hasText(sheetAll.strings, 'Arsip')}`,
    }),
  );
  const sheetOverflow = sheetAll.snapshots.flatMap((snapshot) =>
    findOutOfBounds(snapshot.nodes, info.screen.width),
  );
  checks.check(
    'FILTER-02b',
    'Sheet filter tidak memiliki node keluar lebar layar',
    { expected: `Semua bounds dalam 0..${info.screen.width} px` },
    () => ({
      pass: sheetOverflow.length === 0,
      actual: `overflow=${sheetOverflow.length}`,
    }),
  );

  // 3. Draft selection + cancel tanpa apply.
  await tapSheetOption(device, `task-filter-option-${S_PROG}`);
  let nodes = device.dumpHierarchy().nodes;
  const draftProg = find(nodes, { id: `task-filter-option-${S_PROG}` });
  checks.check(
    'FILTER-03',
    'Memilih pelajaran mengubah draft selection di sheet',
    { expected: 'opsi Pemrograman Mobile checked' },
    () => ({
      pass: Boolean(draftProg) && draftProg.checked,
      actual: draftProg ? `checked=${draftProg.checked}` : 'opsi tidak ditemukan',
    }),
  );
  await closeFilterSheet(device);
  const afterCancel = await dumpFilterButton(device);
  const afterCancelStrings = await dumpStrings(device);
  checks.check(
    'FILTER-03b',
    'Menutup sheet tanpa Terapkan tidak mengubah applied filter',
    { expected: "tombol filter tetap 'Filter mata kuliah', clear tidak ada, daftar tetap" },
    () => ({
      pass:
        afterCancel.description === 'Filter mata kuliah' &&
        !afterCancel.clearVisible &&
        hasSubstring(afterCancelStrings, 'Kuis terlambat'),
      actual: `desc=${JSON.stringify(afterCancel.description)}, clear=${afterCancel.clearVisible}`,
    }),
  );

  // 3b. Reset di dalam sheet hanya mengubah draft kembali ke semua pelajaran.
  await openFilterSheet(device);
  await tapSheetOption(device, `task-filter-option-${S_PROG}`);
  await tapSheetControl(device, 'task-filter-reset', 'tombol Reset filter', { settle: 500 });
  await scrollSheetToTop(device);
  const afterSheetResetNodes = device.dumpHierarchy().nodes;
  const resetAllNode = find(afterSheetResetNodes, { id: 'task-filter-option-all' });
  const checkedOptionsAfterReset = afterSheetResetNodes.filter(
    (node) => node.resourceId.startsWith('task-filter-option-') && node.checked,
  );
  checks.check(
    'FILTER-03c',
    'Reset filter di dalam sheet mengubah draft menjadi Semua pelajaran',
    { expected: 'Semua mata kuliah checked, hanya opsi itu yang checked, sheet tetap terbuka' },
    () => ({
      pass:
        Boolean(resetAllNode && resetAllNode.checked) &&
        checkedOptionsAfterReset.length === 1 &&
        checkedOptionsAfterReset[0].resourceId === 'task-filter-option-all' &&
        hasSubstring(stringsOfNodes(afterSheetResetNodes), 'Terapkan filter'),
      actual: `allChecked=${resetAllNode ? resetAllNode.checked : 'missing'}, checkedOptions=[${checkedOptionsAfterReset.map((node) => node.resourceId).join(', ')}]`,
    }),
  );
  await closeFilterSheet(device);

  // 4. Apply Matematika Dasar.
  await openFilterSheet(device);
  await tapSheetOption(device, `task-filter-option-${S_MAT}`);
  await applySheet(device);
  const mat = await collectTasks(device, evidence, 'm2b-subject-mat');
  checkStrings(checks, 'FILTER-04', 'Apply filter Matematika Dasar hanya menampilkan tugasnya', mat, {
    present: [TITLES.t1, TITLES.t6, TITLES.t7, 'Terlambat', 'Mendatang', 'Selesai'],
    absent: [TITLES.t2, TITLES.t3, TITLES.t4, TITLES.t5, TITLES.t8, TITLES.t9],
  });
  const appliedMat = await dumpFilterButton(device);
  const matTopStrings = await dumpStrings(device);
  checks.check(
    'FILTER-04b',
    'Indikator filter aktif terlihat dan memuat nama pelajaran',
    { expected: "tombol 'Mata kuliah: Matematika Dasar', clear ada, 'Filter aktif' + 'mata kuliah Matematika Dasar'" },
    () => ({
      pass:
        appliedMat.clearVisible &&
        Boolean(appliedMat.description && appliedMat.description.includes('Matematika Dasar')) &&
        hasText(matTopStrings, 'Filter aktif') &&
        hasSubstring(matTopStrings, 'mata kuliah Matematika Dasar'),
      actual: `desc=${JSON.stringify(appliedMat.description)}, clear=${appliedMat.clearVisible}, indicator=${hasText(matTopStrings, 'Filter aktif')}`,
    }),
  );
  evidence.screenshot(device, 'm2b-subject-mat.png');

  // 5. Kombinasi status + subject.
  await selectStatus(device, 'belum');
  const matBelum = await collectTasks(device, evidence, 'm2b-mat-belum');
  checkStrings(checks, 'FILTER-05a', 'Status Aktif + Matematika Dasar', matBelum, {
    present: [TITLES.t1, TITLES.t6],
    absent: [TITLES.t7, TITLES.t2, TITLES.t5],
  });
  await selectStatus(device, 'selesai');
  const matSelesai = await collectTasks(device, evidence, 'm2b-mat-selesai');
  checkStrings(checks, 'FILTER-05b', 'Status Selesai + Matematika Dasar', matSelesai, {
    present: [TITLES.t7],
    absent: [TITLES.t1, TITLES.t6, TITLES.t8],
  });

  // 6. Clear subject filter tidak mengubah status filter.
  await tapSelector(device, { id: 'task-subject-filter-clear' }, {
    direction: 'none',
    label: 'tombol Hapus filter pelajaran',
    settle: 600,
  });
  const afterClear = await dumpFilterButton(device);
  const afterClearStrings = await collectTasks(device, evidence, 'm2b-clear-subject');
  const statusSelesaiNode = find(device.dumpHierarchy().nodes, {
    id: 'task-status-filter-selesai',
  });
  checks.check(
    'FILTER-06',
    'Reset subject filter tidak mengubah status filter',
    { expected: "subject kembali Semua, status Selesai tetap aktif, daftar menampilkan T8" },
    () => ({
      pass:
        afterClear.description === 'Filter mata kuliah' &&
        !afterClear.clearVisible &&
        Boolean(statusSelesaiNode && statusSelesaiNode.selected) &&
        hasSubstring(afterClearStrings, TITLES.t8) &&
        hasSubstring(afterClearStrings, TITLES.t7),
      actual: `desc=${JSON.stringify(afterClear.description)}, statusSelected=${statusSelesaiNode ? statusSelesaiNode.selected : 'missing'}`,
    }),
  );
  await selectStatus(device, 'semua');

  // 7. Filter tanpa pelajaran.
  await openFilterSheet(device);
  await tapSheetOption(device, 'task-filter-option-none');
  await applySheet(device);
  const noneTasks = await collectTasks(device, evidence, 'm2b-none');
  checkStrings(checks, 'FILTER-07', 'Filter Tanpa mata kuliah hanya menampilkan tugas tanpa pelajaran', noneTasks, {
    present: [TITLES.t5, TITLES.t8, 'Tanpa mata kuliah'],
    absent: [TITLES.t1, TITLES.t2, TITLES.t9],
  });

  // 8. Archived subject filter.
  await openFilterSheet(device);
  await tapSheetOption(device, `task-filter-option-${S_ARCH}`);
  await applySheet(device);
  const archTasks = await collectTasks(device, evidence, 'm2b-archived');
  checkStrings(checks, 'FILTER-08', 'Filter pelajaran arsip yang direferensikan tugas historis', archTasks, {
    present: [TITLES.t9, 'Sejarah Indonesia'],
    absent: [TITLES.t1, TITLES.t5],
  });
  const archButton = await dumpFilterButton(device);
  checks.check(
    'FILTER-08b',
    'Tombol filter menampilkan label pelajaran arsip yang dipilih',
    { expected: 'tombol filter memuat Sejarah Indonesia dan clear ada' },
    () => ({
      pass:
        archButton.clearVisible &&
        Boolean(archButton.description && archButton.description.includes('Sejarah Indonesia')),
      actual: `desc=${JSON.stringify(archButton.description)}, clear=${archButton.clearVisible}`,
    }),
  );

  // 9. Rename pelajaran saat filter aktif: label berubah, applied filter tetap.
  await tapSelector(device, { id: 'task-subject-filter-clear' }, {
    direction: 'none',
    label: 'hapus filter arsip',
    settle: 500,
  });
  await openFilterSheet(device);
  await tapSheetOption(device, `task-filter-option-${S_MAT}`);
  await applySheet(device);
  openRoute(device, EXPO_URL, '/subjects');
  await waitFor(device, { text: 'Mata kuliah' }, { timeout: 15000, label: 'layar Mata kuliah' });
  await sleep(500);
  await tapSelector(device, { text: 'Matematika Dasar' }, {
    direction: 'down',
    maxScrolls: 20,
    label: 'buka Matematika Dasar',
    settle: 700,
  });
  await waitFor(device, { text: 'Edit mata kuliah' }, { timeout: 15000, label: 'form edit mata kuliah' });
  await sleep(400);
  await tapSelector(device, { desc: 'Nama mata kuliah' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'input Nama mata kuliah',
    settle: 300,
  });
  await clearText(device, 60);
  await typeText(device, 'Matematika Lanjut');
  await hideKeyboard(device);
  await tapSelector(device, { text: 'Simpan perubahan' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'tombol Simpan perubahan mata kuliah',
    settle: 800,
  });
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 15000, label: 'kembali ke Tugas setelah rename' });
  await sleep(600);
  const afterRenameButton = await dumpFilterButton(device);
  const afterRename = await collectTasks(device, evidence, 'm2b-after-rename');
  checks.check(
    'FILTER-09',
    'Rename pelajaran memperbarui label tanpa menghilangkan applied filter (stable ID)',
    { expected: "tombol filter memuat 'Matematika Lanjut', clear ada, tugas Matematika tetap terfilter" },
    () => ({
      pass:
        afterRenameButton.clearVisible &&
        Boolean(afterRenameButton.description && afterRenameButton.description.includes('Matematika Lanjut')) &&
        hasSubstring(afterRename, TITLES.t1) &&
        !hasSubstring(afterRename, TITLES.t2),
      actual: `desc=${JSON.stringify(afterRenameButton.description)}, clear=${afterRenameButton.clearVisible}, t1=${hasSubstring(afterRename, TITLES.t1)}, t2=${hasSubstring(afterRename, TITLES.t2)}`,
    }),
  );

  // 10. Task edit: pindahkan Build Expo dari Pemrograman Mobile ke Bahasa Inggris Teknik.
  // Apply filter S_PROG sehingga Build Expo berada di layar paling atas (tanpa scroll jauh).
  await tapSelector(device, { id: 'task-subject-filter-clear' }, {
    direction: 'none',
    label: 'hapus filter sebelum edit tugas',
    settle: 500,
  });
  await openFilterSheet(device);
  await tapSheetOption(device, `task-filter-option-${S_PROG}`);
  await applySheet(device);
  await tapTaskTitle(device, TITLES.t2, 'buka Build Expo');
  await waitFor(device, { text: 'Detail tugas' }, { timeout: 15000, label: 'detail Build Expo' });
  await sleep(400);
  await tapSelector(device, { desc: 'Edit tugas' }, {
    direction: 'none',
    label: 'tombol Edit tugas',
    settle: 700,
  });
  await waitFor(device, { text: 'Edit tugas' }, { timeout: 15000, label: 'form edit tugas' });
  await sleep(400);
  await tapSelector(device, { descIncludes: 'Mata pelajaran/kuliah:' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'pilih pelajaran tugas',
    settle: 600,
  });
  await waitFor(device, { text: 'Pilih mata pelajaran' }, { timeout: 8000, label: 'sheet pilih pelajaran' });
  await tapSelector(device, { text: 'Bahasa Inggris Teknik' }, {
    direction: 'down',
    maxScrolls: 25,
    label: 'opsi Bahasa Inggris Teknik',
    settle: 600,
  });
  await sleep(500);
  await tapSelector(device, { text: 'Simpan perubahan' }, {
    direction: 'down',
    maxScrolls: 20,
    label: 'simpan perubahan tugas',
    settle: 800,
  });
  await waitFor(device, { text: 'Detail tugas' }, { timeout: 15000, label: 'detail setelah edit tugas' });
  await sleep(500);
  const detailStrings = await dumpStrings(device);
  checks.check(
    'FILTER-10a',
    'Task edit menyimpan perubahan pelajaran',
    { expected: 'Detail tugas menampilkan Build Expo dan Bahasa Inggris Teknik' },
    () => ({
      pass: hasSubstring(detailStrings, TITLES.t2) && hasSubstring(detailStrings, 'Bahasa Inggris Teknik'),
      actual: `t2=${hasSubstring(detailStrings, TITLES.t2)}, subject=${hasSubstring(detailStrings, 'Bahasa Inggris Teknik')}`,
    }),
  );
  await tapSelector(device, { desc: 'Kembali' }, {
    direction: 'none',
    label: 'kembali ke Tugas setelah edit',
    settle: 700,
  });
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 15000, label: 'daftar Tugas setelah edit' });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 25 });

  // Filter subject lama (Pemrograman Mobile) kini empty; lalu filter subject baru menampilkan Build Expo.
  const progEmpty = await collectTasks(device, evidence, 'm2b-prog-empty');
  checkStrings(checks, 'FILTER-10b', 'Filter pelajaran lama menjadi empty state setelah tugas dipindah', progEmpty, {
    present: ['Tidak ada tugas yang sesuai', 'Ubah filter', 'Atur ulang filter'],
    absent: [TITLES.t2, 'Belum ada tugas'],
  });
  evidence.screenshot(device, 'm2b-empty-filter.png');

  await tapSelector(device, { id: 'task-empty-change-filter' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'tombol Ubah filter pada empty state',
    settle: 700,
  });
  await waitFor(device, { text: 'Terapkan filter' }, { timeout: 8000, label: 'sheet dari empty state' });
  await tapSheetOption(device, `task-filter-option-${S_ENG}`);
  await applySheet(device);
  const engTasks = await collectTasks(device, evidence, 'm2b-eng');
  checkStrings(checks, 'FILTER-10c', 'Filter pelajaran baru menampilkan Build Expo yang dipindahkan', engTasks, {
    present: [TITLES.t2, TITLES.t3],
    absent: [TITLES.t1, TITLES.t5],
  });

  // 11. Task completion dengan filter aktif.
  await tapSelector(device, { id: 'task-subject-filter-clear' }, {
    direction: 'none',
    label: 'hapus filter sebelum completion',
    settle: 500,
  });
  await selectStatus(device, 'belum');
  await openFilterSheet(device);
  await tapSheetOption(device, `task-filter-option-${S_MAT}`);
  await applySheet(device);
  await tapTaskTitle(device, TITLES.t1, 'buka Latihan integral');
  await waitFor(device, { text: 'Tandai selesai' }, { timeout: 15000, label: 'detail Latihan integral' });
  await sleep(400);
  await tapSelector(device, { text: 'Tandai selesai' }, {
    direction: 'down',
    maxScrolls: 15,
    label: 'tandai Latihan integral selesai',
    settle: 800,
  });
  await waitFor(device, { text: 'Buka kembali' }, { timeout: 15000, label: 'status Latihan integral selesai' });
  await sleep(400);
  await tapSelector(device, { desc: 'Kembali' }, {
    direction: 'none',
    label: 'kembali ke Tugas setelah completion',
    settle: 700,
  });
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 15000, label: 'daftar Tugas setelah completion' });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 25 });
  const afterCompleteActive = await collectTasks(device, evidence, 'm2b-after-complete-active');
  checkStrings(checks, 'FILTER-11a', 'Tugas selesai keluar dari filter Aktif + Matematika', afterCompleteActive, {
    present: [TITLES.t6],
    absent: [TITLES.t1],
  });
  await selectStatus(device, 'selesai');
  const afterCompleteDone = await collectTasks(device, evidence, 'm2b-after-complete-done');
  checkStrings(checks, 'FILTER-11b', 'Tugas muncul di filter Selesai + Matematika', afterCompleteDone, {
    present: [TITLES.t1, TITLES.t7],
    absent: [TITLES.t6],
  });

  // 12. Android back menutup sheet tanpa apply.
  await openFilterSheet(device);
  await tapSheetOption(device, `task-filter-option-${S_PROG}`);
  device.keyevent(4);
  await sleep(700);
  const afterBackStrings = await dumpStrings(device);
  const afterBackButton = await dumpFilterButton(device);
  checks.check(
    'FILTER-12',
    'Tombol Back Android menutup sheet tanpa mengubah applied filter',
    { expected: "sheet tertutup ('Terapkan filter' tidak ada), applied filter tetap Matematika Lanjut" },
    () => ({
      pass:
        !hasSubstring(afterBackStrings, 'Terapkan filter') &&
        afterBackButton.clearVisible &&
        Boolean(afterBackButton.description && afterBackButton.description.includes('Matematika Lanjut')),
      actual: `sheetClosed=${!hasSubstring(afterBackStrings, 'Terapkan filter')}, desc=${JSON.stringify(afterBackButton.description)}`,
    }),
  );

  // 13. Light mode pada daftar dan sheet.
  await tapSelector(device, { id: 'task-subject-filter-clear' }, {
    direction: 'none',
    label: 'hapus filter sebelum light mode',
    settle: 500,
  });
  await selectStatus(device, 'semua');
  await openSettings(device, 'settings light mode');
  await tapSelector(device, { desc: 'Terang' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tema Terang',
    settle: 600,
  });
  const lightSettings = await dumpStrings(device);
  checkStrings(checks, 'FILTER-13a', 'Tema Terang aktif', lightSettings, {
    present: ['Tema aktif: light (preferensi: light)'],
  });
  await openTasksScreen(device, 'Tugas light mode');
  evidence.screenshot(device, 'm2b-tasks-light.png');
  await openFilterSheet(device);
  await sleep(500);
  evidence.screenshot(device, 'm2b-sheet-light.png');
  const lightSheet = await dumpStrings(device);
  checkStrings(checks, 'FILTER-13b', 'Sheet filter tetap berfungsi di light mode', lightSheet, {
    present: ['Filter tugas', 'Semua mata kuliah', 'Terapkan filter'],
  });
  await closeFilterSheet(device);
  await openSettings(device, 'settings restore theme');
  await tapSelector(device, { desc: 'Ikuti sistem' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tema Ikuti sistem',
    settle: 600,
  });

  // 14. Account switching isolation.
  await openTasksScreen(device, 'Tugas sebelum logout');
  await openFilterSheet(device);
  await tapSheetOption(device, `task-filter-option-${S_MAT}`);
  await applySheet(device);
  await openSettings(device, 'settings sebelum logout');
  await logoutFromSettings(device, 'logout akun dev');
  await tapSelector(device, { id: 'login-register-link' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tautan Buat akun',
    settle: 600,
  });
  await waitFor(device, { id: 'register-email' }, { timeout: 15000, label: 'form register akun filter' });
  await clearAndType(device, 'register-email', NEW_EMAIL);
  await clearAndType(device, 'register-password', NEW_PASSWORD);
  await tapSelector(device, { id: 'register-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'buat akun filter',
    settle: 800,
  });
  await waitFor(device, { text: 'Lengkapi profil awal' }, { timeout: 45000, label: 'profile setup akun filter' });
  await clearAndType(device, 'profile-name', NEW_NAME);
  await tapSelector(device, { id: 'profile-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'simpan profil akun filter',
    settle: 800,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 20000, label: 'Beranda akun filter' });
  await sleep(700);
  await openTasksScreen(device, 'Tugas akun filter baru');
  const accountB = await collectTasks(device, evidence, 'm2b-account-b');
  checkStrings(checks, 'FILTER-14a', 'Akun B tidak melihat tugas/subject akun A', accountB, {
    present: ['Belum ada tugas'],
    absent: [TITLES.t1, TITLES.t2, TITLES.t5, 'Matematika Lanjut', 'Sejarah Indonesia'],
  });
  const filterButtonB = await dumpFilterButton(device);
  checks.check(
    'FILTER-14b',
    'Filter akun A tidak terbawa ke akun B',
    { expected: "tombol 'Filter mata kuliah' dan clear tidak ada pada akun B" },
    () => ({
      pass:
        filterButtonB.description === 'Filter mata kuliah' && !filterButtonB.clearVisible,
      actual: `desc=${JSON.stringify(filterButtonB.description)}, clear=${filterButtonB.clearVisible}`,
    }),
  );
  await openFilterSheet(device);
  const sheetB = await collectSheet(device, evidence, 'm2b-sheet-account-b', {
    screenshot: 'm2b-account-b-empty.png',
  });
  checks.check(
    'FILTER-14c',
    'Sheet akun B tidak menampilkan subject akun A dan menjelaskan belum ada pelajaran aktif',
    { expected: "teks 'Belum ada mata kuliah aktif.', tidak ada Matematika Lanjut/Sejarah Indonesia" },
    () => ({
      pass:
        hasSubstring(sheetB.strings, 'Belum ada mata kuliah aktif.') &&
        !hasSubstring(sheetB.strings, 'Matematika Lanjut') &&
        !hasSubstring(sheetB.strings, 'Sejarah Indonesia'),
      actual: `noActiveText=${hasSubstring(sheetB.strings, 'Belum ada mata kuliah aktif.')}`,
    }),
  );
  await closeFilterSheet(device);

  // Login dev kembali: data fixture tetap ada, filter tidak terbawa dari akun B.
  await openSettings(device, 'settings akun B');
  await logoutFromSettings(device, 'logout akun B');
  await loginDevFromLoginScreen(device, 'login dev setelah akun B');
  await openTasksScreen(device, 'Tugas dev setelah akun B');
  const devAgain = await collectTasks(device, evidence, 'm2b-dev-again');
  checkStrings(checks, 'FILTER-14d', 'Kembali ke akun dev: data fixture tetap ada dan filter ter-reset', devAgain, {
    present: [TITLES.t1, TITLES.t2, TITLES.t3, TITLES.t4, TITLES.t5, TITLES.t6, TITLES.t7, TITLES.t8, TITLES.t9],
  });
  const filterButtonDevAgain = await dumpFilterButton(device);
  checks.check(
    'FILTER-14e',
    'Applied filter akun B tidak terbawa ke akun dev', { expected: "tombol 'Filter mata kuliah', clear tidak ada" },
    () => ({
      pass:
        filterButtonDevAgain.description === 'Filter mata kuliah' &&
        !filterButtonDevAgain.clearVisible,
      actual: `desc=${JSON.stringify(filterButtonDevAgain.description)}, clear=${filterButtonDevAgain.clearVisible}`,
    }),
  );
}

async function runResponsive({ device, evidence, checks, info, logcatStart }) {
  const initialFontScale = device.getFontScale();
  const initialScreen = device.getScreen({ refresh: true });
  const scales = [
    { value: '1.0', tag: '100' },
    { value: '1.3', tag: '130' },
    { value: '1.6', tag: '160' },
    { value: '2.0', tag: '200' },
  ];

  try {
    for (const scale of scales) {
      await captureRuntimeSegment(device, evidence, logcatStart, `sebelum-font-${scale.tag}`);
      device.forceStopExpo();
      await sleep(1200);
      device.setFontScale(scale.value);
      await sleep(500);
      await launchLoginScreen(device, `layar login font ${scale.value}`);
      await loginDevFromLoginScreen(device, `login font ${scale.value}`);
      await loadTaskFixture(device);
      await openTasksScreen(device, `Tugas font ${scale.value}`);

      const topDump = evidence.hierarchy(device, `m2b-tasks-font-${scale.tag}.xml`);
      const topNodes = topDump.nodes;
      const filterBtn = find(topNodes, { id: 'task-subject-filter-button' });
      const topOverflow = findOutOfBounds(topNodes, info.screen.width);
      checks.check(
        `FILTER-R-${scale.tag}-BUTTON`,
        `Font ${scale.value}: tombol filter pelajaran terlihat dalam layar`,
        { expected: 'task-subject-filter-button ada, bounds dalam layar, 0 overflow pada layar Tugas' },
        () => ({
          pass:
            Boolean(filterBtn) &&
            filterBtn.bounds.width > 0 &&
            filterBtn.bounds.right <= info.screen.width &&
            topOverflow.length === 0,
          actual: filterBtn
            ? `bounds=${filterBtn.bounds.width}x${filterBtn.bounds.height}, overflow=${topOverflow.length}`
            : 'tombol filter tidak ditemukan',
        }),
      );
      evidence.screenshot(device, `m2b-tasks-font-${scale.tag}.png`);

      await openFilterSheet(device);
      const sheet = await collectSheet(device, evidence, `m2b-sheet-font-${scale.tag}`, {
        screenshot: `m2b-sheet-font-${scale.tag}.png`,
      });
      const optionIds = [
        'task-filter-option-all',
        'task-filter-option-none',
        `task-filter-option-${S_MAT}`,
        `task-filter-option-${S_LONG}`,
        `task-filter-option-${S_ARCH}`,
      ];
      const missingOptions = optionIds.filter((id) => !find(sheet.nodes, { id }));
      const apply = find(sheet.nodes, { id: 'task-filter-apply' });
      const reset = find(sheet.nodes, { id: 'task-filter-reset' });
      const sheetOverflow = sheet.snapshots.flatMap((snapshot) =>
        findOutOfBounds(snapshot.nodes, info.screen.width),
      );
      checks.check(
        `FILTER-R-${scale.tag}`,
        `Font ${scale.value}: sheet filter dapat di-scroll, opsi dan tombol aksi tersedia tanpa overflow`,
        {
          expected:
            'opsi all/none/Matematika/nama panjang/arsip ada; Reset dan Terapkan ada; 0 node overflow',
        },
        () => ({
          pass:
            missingOptions.length === 0 &&
            Boolean(apply) &&
            Boolean(reset) &&
            sheetOverflow.length === 0,
          actual: `missingOptions=${missingOptions.length}, apply=${Boolean(apply)}, reset=${Boolean(reset)}, overflow=${sheetOverflow.length}`,
        }),
      );
      device.keyevent(4);
      await sleep(500);
    }
  } finally {
    await captureRuntimeSegment(device, evidence, logcatStart, 'sebelum-restore-font');
    device.forceStopExpo();
    await sleep(1200);
    device.setFontScale(initialFontScale);
    await sleep(500);
  }

  // Lebar 450 dp (density 256).
  const density450 = Math.round((initialScreen.width * 160) / 450);
  try {
    device.forceStopExpo();
    await sleep(1200);
    device.shell(`wm density ${density450}`);
    await sleep(1200);
    await launchLoginScreen(device, 'login 450 dp');
    await loginDevFromLoginScreen(device, 'login 450 dp');
    await loadTaskFixture(device);
    await openTasksScreen(device, 'Tugas 450 dp');
    await openFilterSheet(device);
    const sheet450 = await collectSheet(device, evidence, 'm2b-sheet-450dp', {
      screenshot: 'm2b-sheet-450dp.png',
    });
    const overflow450 = sheet450.snapshots.flatMap((snapshot) =>
      findOutOfBounds(snapshot.nodes, info.screen.width),
    );
    checks.check(
      'FILTER-R-450',
      'Lebar 450 dp: sheet filter lengkap tanpa overflow',
      { expected: 'opsi all/none/Matematika/nama panjang/arsip ada; apply/reset ada; 0 overflow' },
      () => ({
        pass:
          Boolean(find(sheet450.nodes, { id: 'task-filter-option-all' })) &&
          Boolean(find(sheet450.nodes, { id: `task-filter-option-${S_ARCH}` })) &&
          Boolean(find(sheet450.nodes, { id: 'task-filter-apply' })) &&
          Boolean(find(sheet450.nodes, { id: 'task-filter-reset' })) &&
          overflow450.length === 0,
        actual: `density=${device.getScreen({ refresh: true }).density}, overflow=${overflow450.length}`,
      }),
    );
    device.keyevent(4);
    await sleep(600);
  } finally {
    await captureRuntimeSegment(device, evidence, logcatStart, 'sebelum-restore-density');
    if (initialScreen.overrideDensity === null) device.shell('wm density reset');
    else device.shell(`wm density ${initialScreen.overrideDensity}`);
    await sleep(1200);
  }

  const finalScreen = device.getScreen({ refresh: true });
  const finalFont = device.getFontScale();
  checks.check(
    'ENV-RESTORE-M2B',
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
    flow: 'm2b-task-filter',
    command: process.argv.join(' '),
  });
  try {
    const info = device.deviceInfo();
    const evidence = createEvidence(`m2b-${PART}`, { deviceType: info.deviceType });
    const checks = createCheckList();
    const logcatStart = device.logcatNow();

    console.log('=== PHASE 6B M2-B TASK SUBJECT FILTER E2E ===');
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
        await runMain({ device, evidence, checks, info });
      }
    } catch (error) {
      failure = error;
      console.error(`FLOW_ERROR: ${error?.stack || error}`);
    }

    const pid = device.getPid();
    const logcat = captureLogcat(device, evidence, `m2b-${PART}-logcat.txt`, logcatStart, pid);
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
      flow: 'm2b-task-filter',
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
    const reportName = `m2b-${PART}-${evidence.runId}.json`;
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
  console.error('M2B_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
