#!/usr/bin/env node
// Phase 6B M3 E2E: cross-feature integration.
// A. Task update + completion -> Beranda dan Tugas
// B. Subject rename -> Tugas, detail, filter pelajaran, Jadwal, detail jadwal, Beranda
// C. Subject arsip -> form baru, referensi historis, filter arsip
// D. Schedule update -> Beranda, agenda mingguan, detail jadwal
// E. Transaction update -> dompet Cash/Cashless, anggaran, laporan bulanan
// F. Transfer internal -> dompet berpindah, total tetap, laporan tidak berubah
// G. Category rename -> laporan historis
// H. Logout + account switching -> tidak ada data bocor
// I. Regresi M2: tema perangkat, filter M2-B, pending count M2-C, dialog logout
//
// Jalankan:
//   EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m3-cross-feature.mjs --part=main --serial=127.0.0.1:16384

import { createDevice, DEFAULT_EXPO_URL } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import { find, stringsOfNodes } from '../adb/selectors.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import {
  clearText,
  collectScroll,
  findWithScroll,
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
// Opsional untuk debugging bertahap; run final tidak memakai flag ini.
const STOP_AFTER = process.argv.find((arg) => arg.startsWith('--stop-after='))?.split('=')[1] || null;

const DEV_EMAIL = 'dev@manxtask.local';
const DEV_PASSWORD = 'dev-password';
const NEW_EMAIL = 'm3.e2e@manxtask.test';
const NEW_PASSWORD = 'uji12345';
const NEW_NAME = 'Pengguna M3 Uji';

const SUBJECT_OLD = 'Biologi Sel';
const SUBJECT_NEW = 'Biologi Sel Lanjut';
const TASK_TITLE = 'Laporan pengamatan sel';
const TASK_TITLE_EDITED = 'Laporan pengamatan sel (revisi)';
const ROOM_OLD = 'Lab 101';
const ROOM_NEW = 'Lab 102';
const CATEGORY_NEW = 'Makan & Minuman';

const WEEKDAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

const MEMORY_MODE_TEXT = 'Mode penyimpanan: Memori sementara (development).';
const runtimeSegments = [];

function monthLabelOf(date) {
  return `${MONTH_NAMES[date.getMonth()]} ${date.getFullYear()}`;
}

/** Label bucket mingguan mengikuti `weeklyTrendOfMonth` (tanggal 1-7, 8-14, dst). */
function weekBucketLabel(date, daysAgo = 0) {
  const base = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const target = new Date(base);
  target.setDate(target.getDate() - daysAgo);
  const year = target.getFullYear();
  const month = target.getMonth();
  const day = target.getDate();
  const lastDay = new Date(year, month + 1, 0).getDate();
  const start = Math.floor((day - 1) / 7) * 7 + 1;
  const end = Math.min(start + 6, lastDay);
  return `${start}–${end} ${MONTH_SHORT[month]}`;
}

function formatRupiahIdr(amount) {
  return `Rp${String(Math.round(amount)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;
}

/**
 * Baris tren mingguan yang diharapkan dari fixture keuangan M4A (`buildFinanceFixture`):
 * pemasukan Rp500.000 H-4, pengeluaran Rp25.000 H-3 (+ tambahan edit), Rp50.000 H-2,
 * Rp75.000 H-1, dan transfer H-0 (tidak masuk tren). Dikelompokkan per bucket mingguan
 * (1-7, 8-14, 15-21, 22-28, 29-akhir) sehingga tetap benar saat 5 hari terakhir melewati
 * batas bucket (mis. tanggal 30-31).
 */
function expectedWeeklyTrendLines(now, { makanExtra = 0 } = {}) {
  const rows = [
    { daysAgo: 4, income: 500000, expense: 0 },
    { daysAgo: 3, income: 0, expense: 25000 + makanExtra },
    { daysAgo: 2, income: 0, expense: 50000 },
    { daysAgo: 1, income: 0, expense: 75000 },
  ];
  const buckets = new Map();
  for (const row of rows) {
    // Sama dengan `buildFinanceFixture`: tanggal 1 tidak pernah mundur ke bulan sebelumnya.
    const target = new Date(
      now.getFullYear(),
      now.getMonth(),
      Math.max(1, now.getDate() - row.daysAgo),
    );
    const label = weekBucketLabel(target);
    const bucket = buckets.get(label) ?? { label, income: 0, expense: 0 };
    bucket.income += row.income;
    bucket.expense += row.expense;
    buckets.set(label, bucket);
  }
  return [...buckets.values()].map(
    (bucket) =>
      `${bucket.label}: Pemasukan ${formatRupiahIdr(bucket.income)} • Pengeluaran ${formatRupiahIdr(bucket.expense)}`,
  );
}

function deviceNowDate(device) {
  const epochSeconds = Number(String(device.shell("date '+%s'")).trim());
  return new Date(epochSeconds * 1000);
}

function hasText(strings, expected) {
  return strings.some((value) => value === expected);
}

function hasSubstring(strings, expected) {
  return strings.some((value) => value.includes(expected));
}

async function dumpStrings(device) {
  return stringsOfNodes(device.dumpHierarchy().nodes);
}

/**
 * Cek keberadaan (substring) dan ketiadaan teks.
 * `absent` memakai substring; `absentExact` memakai kesamaan penuh.
 */
function checkPresent(
  checks,
  id,
  name,
  strings,
  expected,
  { absent = [], absentExact = [], evidence = [] } = {},
) {
  return checks.check(
    id,
    name,
    {
      expected: `ADA: ${expected.join(' | ') || '-'} || TIDAK ADA: ${[...absent, ...absentExact].join(' | ') || '-'}`,
      evidence,
    },
    () => {
      const missing = expected.filter((value) => !hasSubstring(strings, value));
      const stillThere = [
        ...absent.filter((value) => hasSubstring(strings, value)),
        ...absentExact.filter((value) => hasText(strings, value)),
      ];
      return {
        pass: missing.length === 0 && stillThere.length === 0,
        actual:
          missing.length === 0 && stillThere.length === 0
            ? `Semua ${expected.length} kondisi ada; ${absent.length + absentExact.length} kondisi terlarang tidak ada`
            : `hilang: [${missing.join(' ; ')}] ; masih ada: [${stillThere.join(' ; ')}]`,
      };
    },
  );
}

async function captureRuntimeSegment(device, evidence, sinceTime, label) {
  const pid = device.getPid();
  if (!pid) return;
  const raw = device.logcatSince(sinceTime, pid);
  const saved = evidence.log(`m3-runtime-${label}.txt`, raw);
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

async function clearAndTypeSelector(device, selector, value, { maxScrolls = 12, count = 60, label } = {}) {
  await tapSelector(device, selector, {
    direction: 'down',
    maxScrolls,
    label: label || `input ${JSON.stringify(selector)}`,
    settle: 300,
  });
  await clearText(device, count);
  await typeText(device, value);
  await hideKeyboard(device);
}

async function clearAndType(device, desc, value, options = {}) {
  return clearAndTypeSelector(device, { desc }, value, { ...options, label: `input ${desc}` });
}

async function loginDevFromLoginScreen(device, label = 'login dev') {
  await waitFor(device, { text: 'Masuk ke akunmu' }, { timeout: 60000, label: `${label}: judul login` });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 20 });
  await clearAndTypeSelector(device, { id: 'login-email' }, DEV_EMAIL, { count: 40, label: `${label}: email` });
  await clearAndTypeSelector(device, { id: 'login-password' }, DEV_PASSWORD, { count: 40, label: `${label}: password` });
  await tapSelector(device, { id: 'login-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: `${label}: tombol masuk`,
    settle: 800,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 30000, label: `${label}: Beranda` });
  await sleep(700);
}

async function openTab(device, label) {
  await tapSelector(device, { desc: label }, {
    direction: 'none',
    label: `tab ${label}`,
    settle: 800,
  });
  await sleep(400);
}

async function collectAll(device, evidence, prefix, maxScrolls = 12) {
  await scrollToTop(device, { maxScrolls: 25 });
  const collected = await collectScroll(device, evidence, { prefix, maxScrolls });
  await scrollToTop(device, { maxScrolls: 25 });
  return {
    strings: collected.strings,
    nodes: collected.snapshots.flatMap((snapshot) => snapshot.nodes),
    snapshots: collected.snapshots,
  };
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

async function tapFilterOptionByName(device, name) {
  for (let attempt = 0; attempt < 6; attempt += 1) {
    const node = find(device.dumpHierarchy().nodes, { text: name });
    if (node && node.bounds.height > 0 && node.bounds.bottom > node.bounds.top) {
      device.tapXY(node.bounds.centerX, node.bounds.centerY);
      await sleep(500);
      return node;
    }
    await sleep(400);
  }
  throw new Error(`Opsi filter tidak ditemukan di sheet: ${name}`);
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

async function clearSubjectFilter(device, label = 'hapus filter pelajaran') {
  await tapSelector(device, { id: 'task-subject-filter-clear' }, {
    direction: 'none',
    label,
    settle: 600,
  });
}

async function waitForSubjectSheet(device) {
  // Dialog BottomSheet memiliki accessibilityLabel sama dengan judulnya pada ViewGroup.
  // Jangan menunggu text 'Pilih mata pelajaran' saja: ScheduleForm memakai teks yang sama
  // sebagai placeholder SelectField.
  await waitFor(device, { desc: 'Pilih mata pelajaran', className: 'android.view.ViewGroup' }, {
    timeout: 8000,
    label: 'sheet Pilih mata pelajaran',
  });
  await sleep(400);
}

async function pickSubjectOption(device, name) {
  await waitForSubjectSheet(device);
  const screen = device.getScreen();
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const node = find(device.dumpHierarchy().nodes, { text: name });
    if (
      node &&
      node.bounds.height > 0 &&
      node.bounds.bottom > node.bounds.top &&
      node.bounds.centerY < screen.height - 40
    ) {
      // Tap langsung tanpa swipe: tapSelector dapat men-swipe dari area scrim sehingga sheet tertutup.
      device.tapXY(node.bounds.centerX, node.bounds.centerY);
      await sleep(600);
      return node;
    }
    await sleep(300);
  }
  throw new Error(`Opsi pelajaran tidak ditemukan di sheet: ${name}`);
}

async function closeSubjectSheet(device) {
  await tapSelector(device, { desc: 'Tutup' }, {
    direction: 'none',
    label: 'tutup sheet pilih pelajaran',
    settle: 500,
  });
  for (let index = 0; index < 15; index += 1) {
    if (
      !find(device.dumpHierarchy().nodes, {
        desc: 'Pilih mata pelajaran',
        className: 'android.view.ViewGroup',
      })
    ) {
      break;
    }
    await sleep(300);
  }
  await sleep(200);
}

async function openSettings(device, label = 'settings') {
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 20000, label });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 25 });
}

async function findStorageCard(device) {
  await scrollToTop(device, { maxScrolls: 25 });
  for (let index = 0; index <= 24; index += 1) {
    const nodes = device.dumpHierarchy().nodes;
    const pending = find(nodes, { id: 'pending-operations-count' });
    const mode = find(nodes, { id: 'storage-mode-label' });
    if (pending && mode) {
      return {
        nodes,
        strings: stringsOfNodes(nodes),
        pendingText: pending.text,
        modeText: mode.text,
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
  await clearAndTypeSelector(device, { id: 'register-email' }, NEW_EMAIL, { count: 40, label: 'email akun B' });
  await clearAndTypeSelector(device, { id: 'register-password' }, NEW_PASSWORD, { count: 40, label: 'password akun B' });
  await tapSelector(device, { id: 'register-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Buat akun',
    settle: 800,
  });
  await waitFor(device, { text: 'Lengkapi profil awal' }, { timeout: 45000, label: 'form profil awal' });
  await clearAndTypeSelector(device, { id: 'profile-name' }, NEW_NAME, { count: 40, label: 'nama profil akun B' });
  await tapSelector(device, { id: 'profile-submit' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Simpan profil',
    settle: 800,
  });
  await waitFor(device, { desc: 'Beranda' }, { timeout: 20000, label: 'Beranda akun B' });
  await sleep(700);
}

async function readThemeLine(device) {
  const strings = stringsOfNodes(device.dumpHierarchy().nodes);
  return strings.find((value) => value.startsWith('Tema aktif')) || '';
}

async function setThemeOption(device, label) {
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { desc: label }, {
    direction: 'down',
    maxScrolls: 6,
    label: `tema ${label}`,
    settle: 700,
  });
  await sleep(600);
  return readThemeLine(device);
}

/**
 * Buka tab Jadwal dalam tampilan Mingguan. Bila `expectRowDesc` diberikan dan belum
 * ditemukan pada minggu ini, coba minggu berikutnya (menangani hari Minggu -> Senin).
 */
async function openScheduleWeekly(ctx, prefix, expectRowDesc = null) {
  const { device, evidence } = ctx;
  openRoute(device, EXPO_URL, '/schedule');
  await sleep(900);
  // Tab Jadwal dapat mempertahankan posisi scroll dari kunjungan sebelumnya.
  await scrollToTop(device, { maxScrolls: 25 });
  await waitFor(device, { desc: 'Tampilan mingguan' }, { timeout: 15000, label: 'layar Jadwal' });
  await sleep(300);
  await tapSelector(device, { desc: 'Tampilan mingguan' }, {
    direction: 'none',
    label: 'tab tampilan mingguan',
    settle: 700,
  });
  let collected = await collectAll(device, evidence, prefix, 12);
  if (expectRowDesc && !find(collected.nodes, { desc: expectRowDesc })) {
    await tapSelector(device, { desc: 'Minggu berikutnya' }, {
      direction: 'none',
      label: 'tombol Minggu berikutnya',
      settle: 700,
    });
    collected = await collectAll(device, evidence, `${prefix}-nextweek`, 12);
  }
  return collected;
}

// ---------------------------------------------------------------------------
// A. Task create/update/completion -> Beranda + Tugas
// ---------------------------------------------------------------------------

async function scenarioA(ctx) {
  const { device, evidence, checks } = ctx;

  // Buat pelajaran lewat UI.
  openRoute(device, EXPO_URL, '/subjects');
  await waitFor(device, { text: 'Mata kuliah' }, { timeout: 20000, label: 'layar Mata kuliah' });
  await sleep(500);
  await tapSelector(device, { desc: 'Tambah mata kuliah' }, {
    direction: 'down',
    maxScrolls: 5,
    label: 'tombol Tambah mata kuliah',
    settle: 600,
  });
  await waitFor(device, { text: 'Tambah mata kuliah' }, {
    timeout: 15000,
    label: 'form Tambah mata kuliah',
  });
  await clearAndType(device, 'Nama mata kuliah', SUBJECT_OLD, { count: 40 });
  await tapSelector(device, { desc: 'Simpan' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tombol Simpan mata kuliah',
    settle: 900,
  });
  await waitFor(device, { text: SUBJECT_OLD }, { timeout: 15000, label: 'pelajaran tersimpan di daftar' });
  await sleep(400);

  // Buat tugas dengan pelajaran tersebut.
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 20000,
    label: 'layar Tugas awal',
  });
  await sleep(500);
  await tapSelector(device, { desc: 'Tambah tugas' }, {
    direction: 'none',
    label: 'tombol Tambah tugas',
    settle: 700,
  });
  await waitFor(device, { desc: 'Judul tugas' }, { timeout: 15000, label: 'form Tambah tugas' });
  await clearAndType(device, 'Judul tugas', TASK_TITLE, { count: 60 });
  await tapSelector(device, { descIncludes: 'Mata pelajaran/kuliah:' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'field Mata pelajaran/kuliah tugas',
    settle: 700,
  });
  await pickSubjectOption(device, SUBJECT_OLD);
  await waitFor(device, { descIncludes: `Mata pelajaran/kuliah: ${SUBJECT_OLD}` }, {
    timeout: 8000,
    label: 'pelajaran terpilih di form tugas',
  });
  await tapSelector(device, { desc: 'Simpan tugas' }, {
    direction: 'down',
    maxScrolls: 15,
    label: 'tombol Simpan tugas',
    settle: 900,
  });
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 15000,
    label: 'kembali ke daftar Tugas',
  });
  await sleep(600);

  const tasksCreated = await collectAll(device, evidence, 'm3-a-tasks-created', 8);
  checkPresent(
    checks,
    'M3-A1',
    'Tugas baru tampil di daftar Tugas dengan nama pelajaran',
    tasksCreated.strings,
    [TASK_TITLE, `${SUBJECT_OLD} • `],
    { absent: ['Belum ada tugas'] },
  );

  await openTab(device, 'Beranda');
  await waitFor(device, { text: 'Ringkasan keuangan' }, {
    timeout: 15000,
    label: 'Beranda setelah buat tugas',
  });
  const homeCreated = await collectAll(device, evidence, 'm3-a-home-created', 10);
  checkPresent(
    checks,
    'M3-A1b',
    'Beranda menampilkan tugas baru yang sama (judul + pelajaran)',
    homeCreated.strings,
    [TASK_TITLE, `${SUBJECT_OLD} • `, 'Tugas terdekat'],
    { absent: ['Belum ada tugas. Tambah lewat tombol + di navigasi bawah.'] },
  );
  evidence.screenshot(device, 'm3-a-beranda-task-created.png');

  // Update judul tugas lewat Detail -> Edit.
  await openTab(device, 'Tugas');
  await tapSelector(device, { desc: `${TASK_TITLE}, buka detail tugas` }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'buka detail tugas baru',
    settle: 700,
  });
  await waitFor(device, { text: 'Detail tugas' }, { timeout: 15000, label: 'Detail tugas' });
  await sleep(400);
  await tapSelector(device, { desc: 'Edit tugas' }, {
    direction: 'none',
    label: 'tombol Edit tugas',
    settle: 700,
  });
  await waitFor(device, { text: 'Edit tugas' }, { timeout: 15000, label: 'form Edit tugas' });
  await waitFor(device, { desc: 'Judul tugas' }, { timeout: 8000, label: 'input Judul tugas edit' });
  await clearAndType(device, 'Judul tugas', TASK_TITLE_EDITED, { count: 60 });
  await tapSelector(device, { desc: 'Simpan perubahan' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Simpan perubahan tugas',
    settle: 900,
  });
  await waitFor(device, { text: 'Detail tugas' }, {
    timeout: 15000,
    label: 'detail tugas setelah edit',
  });
  await sleep(500);
  const detailEdited = await collectAll(device, evidence, 'm3-a-task-detail-edited', 4);
  checkPresent(
    checks,
    'M3-A2a',
    'Detail tugas menampilkan judul baru dan pelajaran tetap',
    detailEdited.strings,
    [TASK_TITLE_EDITED, SUBJECT_OLD],
    { absentExact: [TASK_TITLE] },
  );

  await tapSelector(device, { desc: 'Kembali' }, {
    direction: 'none',
    label: 'kembali ke Tugas setelah edit',
    settle: 700,
  });
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 15000,
    label: 'daftar Tugas setelah edit',
  });
  await sleep(500);
  const tasksEdited = await collectAll(device, evidence, 'm3-a-tasks-edited', 8);
  checkPresent(
    checks,
    'M3-A2b',
    'Daftar Tugas menampilkan judul baru, bukan judul lama',
    tasksEdited.strings,
    [TASK_TITLE_EDITED, `${SUBJECT_OLD} • `],
    { absentExact: [TASK_TITLE] },
  );

  await openTab(device, 'Beranda');
  await waitFor(device, { text: 'Ringkasan keuangan' }, { timeout: 15000, label: 'Beranda setelah edit' });
  const homeEdited = await collectAll(device, evidence, 'm3-a-home-edited', 10);
  checkPresent(
    checks,
    'M3-A2c',
    'Beranda menampilkan judul tugas yang sudah diubah',
    homeEdited.strings,
    [TASK_TITLE_EDITED, `${SUBJECT_OLD} • `],
    { absentExact: [TASK_TITLE] },
  );
  evidence.screenshot(device, 'm3-a-beranda-task-edited.png');

  // Tandai selesai dari Detail tugas.
  await openTab(device, 'Tugas');
  await tapSelector(device, { desc: `${TASK_TITLE_EDITED}, buka detail tugas` }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'buka detail tugas hasil edit',
    settle: 700,
  });
  await waitFor(device, { text: 'Detail tugas' }, { timeout: 15000, label: 'Detail tugas sebelum selesai' });
  await sleep(300);
  await tapSelector(device, { text: 'Tandai selesai' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'tombol Tandai selesai',
    settle: 900,
  });
  await waitFor(device, { text: 'Buka kembali' }, { timeout: 15000, label: 'status tugas selesai' });
  await sleep(300);
  await tapSelector(device, { desc: 'Kembali' }, {
    direction: 'none',
    label: 'kembali ke Tugas setelah selesai',
    settle: 700,
  });
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 15000,
    label: 'daftar Tugas setelah selesai',
  });
  await sleep(500);

  const tasksCompleted = await collectAll(device, evidence, 'm3-a-tasks-completed', 8);
  checkPresent(
    checks,
    'M3-A3a',
    'Tugas yang selesai masuk section Selesai di daftar Tugas',
    tasksCompleted.strings,
    ['Selesai', TASK_TITLE_EDITED],
  );
  evidence.screenshot(device, 'm3-a-tugas-completed.png');

  await openTab(device, 'Beranda');
  await waitFor(device, { text: 'Ringkasan keuangan' }, { timeout: 15000, label: 'Beranda setelah selesai' });
  const homeCompleted = await collectAll(device, evidence, 'm3-a-home-completed', 10);
  checkPresent(
    checks,
    'M3-A3b',
    'Beranda menyembunyikan tugas selesai dan menampilkan status semua tugas selesai',
    homeCompleted.strings,
    ['Semua tugas sudah selesai.'],
    { absent: [TASK_TITLE_EDITED] },
  );

  // Buka kembali tugas.
  await openTab(device, 'Tugas');
  await tapSelector(device, { desc: `${TASK_TITLE_EDITED}, buka detail tugas` }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'buka detail tugas selesai',
    settle: 700,
  });
  await waitFor(device, { text: 'Detail tugas' }, { timeout: 15000, label: 'Detail tugas selesai' });
  await sleep(300);
  await tapSelector(device, { text: 'Buka kembali' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'tombol Buka kembali',
    settle: 900,
  });
  await waitFor(device, { text: 'Tandai selesai' }, {
    timeout: 15000,
    label: 'status tugas dibuka kembali',
  });
  await sleep(300);
  await tapSelector(device, { desc: 'Kembali' }, {
    direction: 'none',
    label: 'kembali ke Tugas setelah buka kembali',
    settle: 700,
  });
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 15000,
    label: 'daftar Tugas setelah buka kembali',
  });
  await sleep(500);

  const tasksReopened = await collectAll(device, evidence, 'm3-a-tasks-reopened', 8);
  checkPresent(
    checks,
    'M3-A4a',
    'Tugas yang dibuka kembali muncul lagi sebagai tugas aktif',
    tasksReopened.strings,
    [TASK_TITLE_EDITED],
    { absent: ['Semua tugas sudah selesai.'] },
  );

  await openTab(device, 'Beranda');
  await waitFor(device, { text: 'Ringkasan keuangan' }, { timeout: 15000, label: 'Beranda setelah buka kembali' });
  const homeReopened = await collectAll(device, evidence, 'm3-a-home-reopened', 10);
  checkPresent(
    checks,
    'M3-A4b',
    'Beranda kembali menampilkan tugas yang dibuka kembali',
    homeReopened.strings,
    [TASK_TITLE_EDITED, `${SUBJECT_OLD} • `],
  );
}

// ---------------------------------------------------------------------------
// B. Subject rename -> task, detail, filter, schedule, agenda, Beranda
// ---------------------------------------------------------------------------

async function scenarioB(ctx) {
  const { device, evidence, checks, classWeekday } = ctx;
  const dayName = WEEKDAY_NAMES[classWeekday];

  // Buat jadwal dengan pelajaran yang sama.
  openRoute(device, EXPO_URL, '/schedule');
  await waitFor(device, { text: 'Jadwal' }, { timeout: 20000, label: 'layar Jadwal' });
  await sleep(500);
  await tapSelector(device, { desc: 'Tambah jadwal' }, {
    direction: 'none',
    label: 'tombol Tambah jadwal',
    settle: 700,
  });
  await waitFor(device, { descIncludes: 'Mata pelajaran/kuliah:' }, {
    timeout: 15000,
    label: 'form Tambah jadwal',
  });
  await tapSelector(device, { descIncludes: 'Mata pelajaran/kuliah:' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'field Mata pelajaran/kuliah jadwal',
    settle: 700,
  });
  await pickSubjectOption(device, SUBJECT_OLD);
  await waitFor(device, { descIncludes: `Mata pelajaran/kuliah: ${SUBJECT_OLD}` }, {
    timeout: 8000,
    label: 'pelajaran terpilih di form jadwal',
  });
  await tapSelector(device, { text: dayName }, {
    direction: 'down',
    maxScrolls: 6,
    label: `chip hari ${dayName}`,
    settle: 400,
  });
  await clearAndType(device, 'Ruangan', ROOM_OLD, { count: 30 });
  await tapSelector(device, { desc: 'Simpan jadwal' }, {
    direction: 'down',
    maxScrolls: 15,
    label: 'tombol Simpan jadwal',
    settle: 900,
  });
  await waitFor(device, { text: 'Jadwal' }, { timeout: 15000, label: 'kembali ke Jadwal' });
  await sleep(500);

  // Beranda: Kelas berikutnya memakai nama pelajaran + jam + ruangan.
  await openTab(device, 'Beranda');
  await waitFor(device, { text: 'Kelas berikutnya' }, { timeout: 15000, label: 'Beranda kelas berikutnya' });
  const homeClassCreated = await collectAll(device, evidence, 'm3-b-home-class-created', 10);
  checkPresent(
    checks,
    'M3-B1a',
    'Kelas baru tampil di Beranda sebagai Kelas berikutnya (nama, jam, ruangan)',
    homeClassCreated.strings,
    ['Kelas berikutnya', SUBJECT_OLD, `08:00–09:40 • ${ROOM_OLD}`],
  );

  // Jadwal mingguan menampilkan kelas baru.
  const classRowOld = `${SUBJECT_OLD}, 08:00 sampai 09:40, ruangan ${ROOM_OLD}`;
  const weeklyCreated = await openScheduleWeekly(ctx, 'm3-b-jadwal-created', classRowOld);
  checks.check(
    'M3-B1b',
    'Agenda mingguan Jadwal menampilkan kelas baru pada hari yang dipilih',
    { expected: `baris aksesibilitas '${classRowOld}' dan nama pelajaran '${SUBJECT_OLD}'` },
    () => ({
      pass:
        Boolean(find(weeklyCreated.nodes, { desc: classRowOld })) &&
        hasText(weeklyCreated.strings, SUBJECT_OLD),
      actual: `row=${Boolean(find(weeklyCreated.nodes, { desc: classRowOld }))}, text=${hasText(weeklyCreated.strings, SUBJECT_OLD)}`,
    }),
  );

  // Rename pelajaran lewat UI.
  openRoute(device, EXPO_URL, '/subjects');
  await waitFor(device, { text: 'Mata kuliah' }, { timeout: 15000, label: 'layar Mata kuliah untuk rename' });
  await sleep(500);
  await tapSelector(device, { desc: `${SUBJECT_OLD}, buka detail` }, {
    direction: 'down',
    maxScrolls: 10,
    label: `buka detail pelajaran ${SUBJECT_OLD}`,
    settle: 700,
  });
  await waitFor(device, { text: 'Edit mata kuliah' }, { timeout: 15000, label: 'form Edit mata kuliah' });
  await sleep(300);
  await clearAndType(device, 'Nama mata kuliah', SUBJECT_NEW, { count: 40 });
  await tapSelector(device, { desc: 'Simpan perubahan' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tombol Simpan perubahan mata kuliah',
    settle: 900,
  });
  await waitFor(device, { text: SUBJECT_NEW }, {
    timeout: 15000,
    label: 'daftar pelajaran dengan nama baru',
  });
  await sleep(500);

  // Daftar Tugas: nama baru, relasi tetap.
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 15000,
    label: 'daftar Tugas setelah rename',
  });
  await sleep(500);
  const tasksRenamed = await collectAll(device, evidence, 'm3-b-tasks-renamed', 8);
  checkPresent(
    checks,
    'M3-B2a',
    'Rename pelajaran memperbarui nama di daftar Tugas tanpa memutus relasi',
    tasksRenamed.strings,
    [TASK_TITLE_EDITED, `${SUBJECT_NEW} • `],
    { absent: [`${SUBJECT_OLD} • `] },
  );

  // Detail tugas: nama baru, nama lama hilang.
  await tapSelector(device, { desc: `${TASK_TITLE_EDITED}, buka detail tugas` }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'buka detail tugas setelah rename',
    settle: 700,
  });
  await waitFor(device, { text: 'Detail tugas' }, { timeout: 15000, label: 'Detail tugas setelah rename' });
  await sleep(400);
  const detailRenamed = await collectAll(device, evidence, 'm3-b-task-detail-renamed', 4);
  checkPresent(
    checks,
    'M3-B2b',
    'Detail tugas menampilkan nama pelajaran baru (relasi subjectId tetap)',
    detailRenamed.strings,
    [TASK_TITLE_EDITED, SUBJECT_NEW],
    { absentExact: [SUBJECT_OLD] },
  );
  evidence.screenshot(device, 'm3-b-task-detail-renamed.png');

  // Filter pelajaran: label baru, hasil tetap tugas yang sama.
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, {
    timeout: 15000,
    label: 'daftar Tugas untuk filter rename',
  });
  await sleep(500);
  await openFilterSheet(device);
  const sheetAfterRename = stringsOfNodes(device.dumpHierarchy().nodes);
  checkPresent(
    checks,
    'M3-B3a',
    'Sheet filter menampilkan nama pelajaran baru dan jumlah tugas',
    sheetAfterRename,
    [SUBJECT_NEW, '1 tugas'],
    { absentExact: [SUBJECT_OLD] },
  );
  await tapFilterOptionByName(device, SUBJECT_NEW);
  await tapSheetControl(device, 'task-filter-apply', 'tombol Terapkan filter', { settle: 800 });
  await sleep(500);

  const appliedNodes = device.dumpHierarchy().nodes;
  const appliedStrings = stringsOfNodes(appliedNodes);
  const appliedButton = find(appliedNodes, { id: 'task-subject-filter-button' });
  const appliedClear = find(appliedNodes, { id: 'task-subject-filter-clear' });
  checks.check(
    'M3-B3b',
    'Filter pelajaran memakai nama baru dan tetap memfilter tugas yang sama',
    {
      expected: `tombol filter memuat '${SUBJECT_NEW}', tombol hapus ada, indikator 'Filter aktif' + 'mata kuliah ${SUBJECT_NEW}', daftar memuat '${TASK_TITLE_EDITED}'`,
    },
    () => ({
      pass:
        Boolean(appliedButton && appliedButton.contentDesc.includes(SUBJECT_NEW)) &&
        Boolean(appliedClear) &&
        hasText(appliedStrings, 'Filter aktif') &&
        hasText(appliedStrings, `mata kuliah ${SUBJECT_NEW}`) &&
        hasSubstring(appliedStrings, TASK_TITLE_EDITED),
      actual: `desc=${JSON.stringify(appliedButton?.contentDesc)}, clear=${Boolean(appliedClear)}, indicator=${hasText(appliedStrings, 'Filter aktif')}`,
    }),
  );
  evidence.screenshot(device, 'm3-b-filter-renamed.png');
  await clearSubjectFilter(device, 'hapus filter setelah cek rename');

  // Jadwal mingguan + detail jadwal: nama baru.
  const classRowNew = `${SUBJECT_NEW}, 08:00 sampai 09:40, ruangan ${ROOM_OLD}`;
  const weeklyRenamed = await openScheduleWeekly(ctx, 'm3-b-jadwal-renamed', classRowNew);
  checkPresent(
    checks,
    'M3-B4a',
    'Jadwal mingguan menampilkan nama pelajaran baru dan baris jadwal tetap sama',
    weeklyRenamed.strings,
    [SUBJECT_NEW],
    { absentExact: [SUBJECT_OLD] },
  );
  checks.check(
    'M3-B4b',
    'Baris jadwal memakai relasi subjectId yang sama setelah rename',
    { expected: `desc '${classRowNew}' ditemukan` },
    () => ({
      pass: Boolean(find(weeklyRenamed.nodes, { desc: classRowNew })),
      actual: find(weeklyRenamed.nodes, { desc: classRowNew }) ? 'ditemukan' : 'tidak ditemukan',
    }),
  );
  await findWithScroll(device, { desc: classRowNew }, { direction: 'down', maxScrolls: 8 });
  evidence.screenshot(device, 'm3-b-jadwal-renamed.png');

  await tapSelector(device, { desc: classRowNew }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'buka detail jadwal setelah rename',
    settle: 700,
  });
  await waitFor(device, { text: 'Detail jadwal' }, { timeout: 15000, label: 'Detail jadwal setelah rename' });
  await sleep(400);
  const classDetailRenamed = await collectAll(device, evidence, 'm3-b-class-detail-renamed', 4);
  checkPresent(
    checks,
    'M3-B4c',
    'Detail jadwal menampilkan nama pelajaran baru, hari, dan ruangan',
    classDetailRenamed.strings,
    [SUBJECT_NEW, dayName, ROOM_OLD],
    { absentExact: [SUBJECT_OLD] },
  );

  // Beranda: Kelas berikutnya ikut memakai nama baru.
  // Detail jadwal adalah stack screen di luar tabs, jadi kembali ke Jadwal dulu.
  await tapSelector(device, { desc: 'Kembali' }, {
    direction: 'none',
    label: 'kembali dari detail jadwal',
    settle: 700,
  });
  await waitFor(device, { text: 'Jadwal' }, { timeout: 10000, label: 'tab Jadwal setelah detail' });
  await openTab(device, 'Beranda');
  await waitFor(device, { text: 'Kelas berikutnya' }, { timeout: 15000, label: 'Beranda setelah rename' });
  const homeRenamed = await collectAll(device, evidence, 'm3-b-home-renamed', 10);
  checkPresent(
    checks,
    'M3-B4d',
    'Beranda Kelas berikutnya menampilkan nama pelajaran baru',
    homeRenamed.strings,
    [SUBJECT_NEW, `08:00–09:40 • ${ROOM_OLD}`],
    { absentExact: [SUBJECT_OLD] },
  );
  evidence.screenshot(device, 'm3-b-beranda-kelas-renamed.png');

  ctx.classRowOld = classRowOld;
  ctx.classRowNew = classRowNew;
}

// ---------------------------------------------------------------------------
// D. Schedule update -> Beranda, agenda, detail
// ---------------------------------------------------------------------------

async function scenarioD(ctx) {
  const { device, evidence, checks, updatedWeekday } = ctx;
  const updatedDayName = WEEKDAY_NAMES[updatedWeekday];
  // Nama pelajaran sudah di-rename pada skenario B, jadi baris yang dicari memakai nama baru.
  const classRowBefore = ctx.classRowNew;

  openRoute(device, EXPO_URL, '/schedule');
  await sleep(900);
  await scrollToTop(device, { maxScrolls: 25 });
  await waitFor(device, { desc: 'Tampilan mingguan' }, { timeout: 15000, label: 'Jadwal sebelum update' });
  await sleep(300);
  await tapSelector(device, { desc: 'Tampilan mingguan' }, {
    direction: 'none',
    label: 'tab tampilan mingguan',
    settle: 700,
  });
  let nodes = device.dumpHierarchy().nodes;
  if (!find(nodes, { desc: classRowBefore })) {
    await tapSelector(device, { desc: 'Minggu berikutnya' }, {
      direction: 'none',
      label: 'Minggu berikutnya',
      settle: 700,
    });
    nodes = device.dumpHierarchy().nodes;
  }
  await tapSelector(device, { desc: classRowBefore }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'buka detail jadwal untuk edit',
    settle: 700,
  });
  await waitFor(device, { text: 'Detail jadwal' }, { timeout: 15000, label: 'Detail jadwal sebelum edit' });
  await sleep(300);
  await tapSelector(device, { desc: 'Edit jadwal' }, {
    direction: 'none',
    label: 'tombol Edit jadwal',
    settle: 700,
  });
  await waitFor(device, { text: 'Edit jadwal' }, { timeout: 15000, label: 'form Edit jadwal' });
  await waitFor(device, { descIncludes: 'Mata pelajaran/kuliah:' }, { timeout: 8000, label: 'form Edit jadwal siap' });
  await sleep(300);

  await tapSelector(device, { text: updatedDayName }, {
    direction: 'down',
    maxScrolls: 6,
    label: `chip hari ${updatedDayName}`,
    settle: 400,
  });
  await clearAndType(device, 'Ruangan', ROOM_NEW, { count: 30 });
  await tapSelector(device, { desc: 'Simpan perubahan' }, {
    direction: 'down',
    maxScrolls: 15,
    label: 'tombol Simpan perubahan jadwal',
    settle: 900,
  });
  await waitFor(device, { text: 'Detail jadwal' }, {
    timeout: 15000,
    label: 'Detail jadwal setelah update',
  });
  await sleep(500);

  const detailUpdated = await collectAll(device, evidence, 'm3-d-class-detail-updated', 4);
  checkPresent(
    checks,
    'M3-D1a',
    'Detail jadwal menampilkan hari dan ruangan baru',
    detailUpdated.strings,
    [SUBJECT_NEW, updatedDayName, ROOM_NEW],
    { absent: [ROOM_OLD] },
  );

  const classRowNew = `${SUBJECT_NEW}, 08:00 sampai 09:40, ruangan ${ROOM_NEW}`;
  const weeklyUpdated = await openScheduleWeekly(ctx, 'm3-d-jadwal-updated', classRowNew);
  checks.check(
    'M3-D1b',
    'Agenda mingguan memindahkan kelas ke hari baru dan ruangan baru',
    { expected: `desc '${classRowNew}' ada; desc '${classRowBefore}' tidak ada; teks '${updatedDayName}' ada` },
    () => ({
      pass:
        Boolean(find(weeklyUpdated.nodes, { desc: classRowNew })) &&
        !find(weeklyUpdated.nodes, { desc: classRowBefore }) &&
        hasSubstring(weeklyUpdated.strings, updatedDayName),
      actual: `newRow=${Boolean(find(weeklyUpdated.nodes, { desc: classRowNew }))}, oldRow=${Boolean(find(weeklyUpdated.nodes, { desc: classRowBefore }))}`,
    }),
  );
  await findWithScroll(device, { desc: classRowNew }, { direction: 'down', maxScrolls: 8 });
  evidence.screenshot(device, 'm3-d-jadwal-updated.png');

  await openTab(device, 'Beranda');
  await waitFor(device, { text: 'Kelas berikutnya' }, { timeout: 15000, label: 'Beranda setelah update jadwal' });
  const homeUpdated = await collectAll(device, evidence, 'm3-d-home-updated', 10);
  checkPresent(
    checks,
    'M3-D1c',
    'Beranda Kelas berikutnya menampilkan jam dan ruangan baru',
    homeUpdated.strings,
    [SUBJECT_NEW, `08:00–09:40 • ${ROOM_NEW}`],
    { absent: [`08:00–09:40 • ${ROOM_OLD}`] },
  );
  evidence.screenshot(device, 'm3-d-beranda-kelas-updated.png');

  ctx.classRowNew = classRowNew;
}

// ---------------------------------------------------------------------------
// C. Archive subject
// ---------------------------------------------------------------------------

async function scenarioC(ctx) {
  const { device, evidence, checks, classRowNew } = ctx;

  openRoute(device, EXPO_URL, '/subjects');
  await waitFor(device, { text: 'Mata kuliah' }, { timeout: 15000, label: 'layar Mata kuliah sebelum arsip' });
  await sleep(500);
  await tapSelector(device, { desc: `${SUBJECT_NEW}, buka detail` }, {
    direction: 'down',
    maxScrolls: 10,
    label: `buka detail pelajaran ${SUBJECT_NEW}`,
    settle: 700,
  });
  await waitFor(device, { text: 'Edit mata kuliah' }, { timeout: 15000, label: 'form Edit mata kuliah arsip' });
  await sleep(300);
  await tapSelector(device, { desc: 'Arsipkan' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tombol Arsipkan',
    settle: 900,
  });
  await waitFor(device, { desc: 'Pulihkan dari arsip' }, {
    timeout: 10000,
    label: 'tombol Pulihkan dari arsip (state arsip tersimpan)',
  });
  await sleep(300);
  await tapSelector(device, { desc: 'Kembali' }, {
    direction: 'none',
    label: 'kembali ke daftar mata kuliah',
    settle: 700,
  });
  await waitFor(device, { text: 'Diarsipkan (1)' }, { timeout: 10000, label: 'section Diarsipkan' });
  await sleep(400);
  const subjectListArchived = await collectAll(device, evidence, 'm3-c-subjects-archived', 8);
  checkPresent(
    checks,
    'M3-C1',
    'Daftar mata kuliah menandai pelajaran sebagai arsip',
    subjectListArchived.strings,
    ['Diarsipkan (1)', SUBJECT_NEW, 'Arsip'],
  );

  // Form tugas baru: pelajaran arsip tidak tersedia.
  openRoute(device, EXPO_URL, '/new/task');
  await waitFor(device, { desc: 'Judul tugas' }, { timeout: 15000, label: 'form Tambah tugas untuk cek arsip' });
  await sleep(400);
  await tapSelector(device, { descIncludes: 'Mata pelajaran/kuliah:' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'field Mata pelajaran/kuliah form tugas baru',
    settle: 700,
  });
  await waitForSubjectSheet(device);
  const taskSheetStrings = stringsOfNodes(device.dumpHierarchy().nodes);
  checkPresent(
    checks,
    'M3-C2a',
    'Form tugas baru tidak menawarkan pelajaran arsip',
    taskSheetStrings,
    ['Belum ada pelajaran aktif. Tambah dari Kelola mata pelajaran atau biarkan kosong.'],
    { absent: [SUBJECT_NEW, SUBJECT_OLD] },
  );
  evidence.screenshot(device, 'm3-c-form-task-no-archived.png');
  await closeSubjectSheet(device);

  // Form jadwal baru: pelajaran arsip tidak tersedia.
  openRoute(device, EXPO_URL, '/new/class');
  await waitFor(device, { descIncludes: 'Mata pelajaran/kuliah:' }, { timeout: 15000, label: 'form Tambah jadwal untuk cek arsip' });
  await sleep(400);
  await tapSelector(device, { descIncludes: 'Mata pelajaran/kuliah:' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'field Mata pelajaran/kuliah form jadwal baru',
    settle: 700,
  });
  await waitForSubjectSheet(device);
  const classSheetStrings = stringsOfNodes(device.dumpHierarchy().nodes);
  checkPresent(
    checks,
    'M3-C2b',
    'Form jadwal baru tidak menawarkan pelajaran arsip',
    classSheetStrings,
    ['Belum ada mata pelajaran aktif.'],
    { absent: [SUBJECT_NEW, SUBJECT_OLD] },
  );
  evidence.screenshot(device, 'm3-c-form-jadwal-no-archived.png');
  await closeSubjectSheet(device);

  // Referensi historis: daftar Tugas + detail, Jadwal + detail.
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 15000, label: 'daftar Tugas setelah arsip' });
  await sleep(500);
  const tasksArchived = await collectAll(device, evidence, 'm3-c-tasks-archived', 8);
  checkPresent(
    checks,
    'M3-C3a',
    'Tugas historis tetap menampilkan nama pelajaran yang diarsipkan',
    tasksArchived.strings,
    [TASK_TITLE_EDITED, `${SUBJECT_NEW} • `],
    { absentExact: [SUBJECT_OLD] },
  );

  const weeklyArchived = await openScheduleWeekly(ctx, 'm3-c-jadwal-archived', classRowNew);
  checks.check(
    'M3-C3b',
    'Jadwal historis tetap menampilkan kelas dengan pelajaran yang diarsipkan',
    { expected: `desc '${classRowNew}' ada dan teks '${SUBJECT_NEW}' ada` },
    () => ({
      pass:
        Boolean(find(weeklyArchived.nodes, { desc: classRowNew })) &&
        hasText(weeklyArchived.strings, SUBJECT_NEW),
      actual: `row=${Boolean(find(weeklyArchived.nodes, { desc: classRowNew }))}, text=${hasText(weeklyArchived.strings, SUBJECT_NEW)}`,
    }),
  );
  await tapSelector(device, { desc: classRowNew }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'buka detail jadwal arsip',
    settle: 700,
  });
  await waitFor(device, { text: 'Detail jadwal' }, { timeout: 15000, label: 'Detail jadwal arsip' });
  await sleep(400);
  const detailArchived = await collectAll(device, evidence, 'm3-c-class-detail-archived', 4);
  checkPresent(
    checks,
    'M3-C3c',
    'Detail jadwal arsip tetap menampilkan nama pelajaran, ruangan, dan tag Diarsipkan',
    detailArchived.strings,
    [SUBJECT_NEW, ROOM_NEW, 'Diarsipkan'],
  );
  evidence.screenshot(device, 'm3-c-class-detail-archived.png');

  // Filter Tugas: pelajaran arsip bertanda Arsip dan tetap dapat memfilter tugas historis.
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 15000, label: 'daftar Tugas untuk filter arsip' });
  await sleep(500);
  await openFilterSheet(device);
  const filterSheetStrings = stringsOfNodes(device.dumpHierarchy().nodes);
  checkPresent(
    checks,
    'M3-C4a',
    'Sheet filter menampilkan pelajaran arsip dengan tag Arsip dan jumlah tugas',
    filterSheetStrings,
    [SUBJECT_NEW, 'Arsip', '1 tugas', `${SUBJECT_NEW}, arsip, 1 tugas`],
  );
  await tapFilterOptionByName(device, SUBJECT_NEW);
  await tapSheetControl(device, 'task-filter-apply', 'tombol Terapkan filter', { settle: 800 });
  await sleep(500);

  const appliedArchivedNodes = device.dumpHierarchy().nodes;
  const appliedArchivedStrings = stringsOfNodes(appliedArchivedNodes);
  const appliedArchivedButton = find(appliedArchivedNodes, { id: 'task-subject-filter-button' });
  const appliedArchivedClear = find(appliedArchivedNodes, { id: 'task-subject-filter-clear' });
  checks.check(
    'M3-C4b',
    'Filter pelajaran arsip menampilkan tugas historis dan indikator (arsip)',
    {
      expected: `tombol filter memuat '${SUBJECT_NEW}', tombol hapus ada, teks 'Filter aktif', 'mata kuliah ${SUBJECT_NEW} (arsip)', '${TASK_TITLE_EDITED}'`,
    },
    () => ({
      pass:
        Boolean(appliedArchivedButton && appliedArchivedButton.contentDesc.includes(SUBJECT_NEW)) &&
        Boolean(appliedArchivedClear) &&
        hasText(appliedArchivedStrings, 'Filter aktif') &&
        hasText(appliedArchivedStrings, `mata kuliah ${SUBJECT_NEW} (arsip)`) &&
        hasSubstring(appliedArchivedStrings, TASK_TITLE_EDITED),
      actual: `desc=${JSON.stringify(appliedArchivedButton?.contentDesc)}, indicator=${hasText(appliedArchivedStrings, `mata kuliah ${SUBJECT_NEW} (arsip)`)}`,
    }),
  );
  evidence.screenshot(device, 'm3-c-filter-archived.png');
  await clearSubjectFilter(device, 'hapus filter arsip setelah verifikasi');
}

// ---------------------------------------------------------------------------
// E/F/G. Finance
// ---------------------------------------------------------------------------

async function loadFinanceFixture(device) {
  await openSettings(device, 'settings untuk fixture keuangan');
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { desc: 'Muat fixture keuangan M4A (dev)' }, {
    direction: 'down',
    maxScrolls: 60,
    label: 'tombol Muat fixture keuangan M4A (dev)',
    settle: 500,
  });
  await waitFor(device, { textIncludes: 'Muat fixture keuangan M4A?' }, {
    timeout: 8000,
    label: 'dialog fixture keuangan M4A',
  });
  await tapSelector(device, { text: 'MUAT FIXTURE KEUANGAN' }, {
    direction: 'none',
    label: 'konfirmasi Muat fixture keuangan',
    settle: 900,
  });
  await sleep(1800);
}

async function openMoney(device, label = 'layar Uang') {
  openRoute(device, EXPO_URL, '/money');
  await sleep(900);
  // Layar tab dapat mempertahankan posisi scroll dari kunjungan sebelumnya.
  await scrollToTop(device, { maxScrolls: 25 });
  await waitFor(device, { text: 'Total saldo saat ini' }, { timeout: 20000, label });
  await sleep(500);
}

async function openReport(device, monthLabel, label = 'layar Laporan') {
  openRoute(device, EXPO_URL, '/report');
  await sleep(900);
  await scrollToTop(device, { maxScrolls: 25 });
  await waitFor(device, { text: `Laporan ${monthLabel}` }, { timeout: 20000, label });
  await sleep(500);
}

async function scenarioE(ctx) {
  const { device, evidence, checks, monthLabel } = ctx;
  // Tangkap tanggal perangkat tepat sebelum fixture dimuat; fixture keuangan menghitung
  // tanggal transaksi relatif terhadap hari itu, dan ekspektasi tren mingguan harus memakai
  // tanggal yang sama walau flow berjalan melewati tengah malam.
  const fixtureNow = deviceNowDate(device);
  ctx.fixtureNow = fixtureNow;
  await loadFinanceFixture(device);

  // E1. Uang awal dengan fixture keuangan M4A.
  await openMoney(device, 'Uang setelah fixture keuangan');
  const moneyInitial = await collectAll(device, evidence, 'm3-e-money-initial', 10);
  checkPresent(
    checks,
    'M3-E1',
    'Fixture keuangan tampil konsisten di layar Uang (saldo dompet, ringkasan, anggaran)',
    moneyInitial.strings,
    [
      'Total saldo saat ini',
      'Rp850.000',
      'Cash Rp125.000',
      'Cashless Rp725.000',
      `Pemasukan ${monthLabel}`,
      '+Rp500.000',
      `Pengeluaran ${monthLabel}`,
      '-Rp150.000',
      `Anggaran ${monthLabel}`,
      '30%',
      'dari Rp500.000',
      'Sisa anggaran Rp350.000 dengan 30% terpakai.',
    ],
    { absent: ['Cash Rp110.000'] },
  );
  evidence.screenshot(device, 'm3-e-money-initial.png');

  await openReport(device, monthLabel, 'Laporan bulanan awal');
  const reportInitial = await collectAll(device, evidence, 'm3-e-report-initial', 14);
  const initialWeekLines = expectedWeeklyTrendLines(fixtureNow);
  checkPresent(
    checks,
    'M3-E1b',
    'Laporan bulanan awal memuat ringkasan, anggaran, tren mingguan, dan breakdown kategori',
    reportInitial.strings,
    [
      `Laporan ${monthLabel}`,
      'Pemasukan periode',
      '+Rp500.000',
      'Pengeluaran periode',
      '-Rp150.000',
      'Selisih bersih (net cash flow)',
      '+Rp350.000',
      '4 transaksi periode ini.',
      `Anggaran ${monthLabel}`,
      '30%',
      'Terpakai',
      'Rp150.000',
      'Sisa anggaran',
      'Rp350.000',
      'Pemasukan Rp500.000',
      'Pengeluaran Rp150.000',
      ...initialWeekLines,
      'Makan: Rp100.000, 66,67% dari total pengeluaran',
      'Transport: Rp50.000, 33,33% dari total pengeluaran',
    ],
  );

  // E2. Edit transaksi "Fixture dev: makan" Rp25.000 -> Rp40.000.
  openRoute(device, EXPO_URL, '/transactions');
  await waitFor(device, { text: 'Semua transaksi' }, { timeout: 20000, label: 'daftar semua transaksi' });
  await sleep(500);
  await tapSelector(device, { descIncludes: 'Fixture dev: makan' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'baris transaksi Fixture dev: makan',
    settle: 700,
  });
  await waitFor(device, { text: 'Detail transaksi' }, { timeout: 15000, label: 'detail transaksi makan' });
  await sleep(400);
  const detailBefore = stringsOfNodes(device.dumpHierarchy().nodes);
  checkPresent(
    checks,
    'M3-E2a',
    'Detail transaksi sebelum edit menampilkan nominal dan dompet asal',
    detailBefore,
    ['Fixture dev: makan', '-Rp25.000', 'Makan', 'Cash'],
    { absent: ['-Rp40.000'] },
  );

  await tapSelector(device, { desc: 'Edit transaksi' }, {
    direction: 'none',
    label: 'tombol Edit transaksi',
    settle: 700,
  });
  await waitFor(device, { desc: 'Nominal (IDR)' }, { timeout: 15000, label: 'form Edit transaksi' });
  await sleep(400);
  await clearAndType(device, 'Nominal (IDR)', '40000', { count: 20 });
  await tapSelector(device, { desc: 'Simpan perubahan' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Simpan perubahan transaksi',
    settle: 900,
  });
  await waitFor(device, { text: 'Detail transaksi' }, {
    timeout: 15000,
    label: 'detail transaksi setelah edit',
  });
  await sleep(500);
  const detailAfter = stringsOfNodes(device.dumpHierarchy().nodes);
  checkPresent(
    checks,
    'M3-E2b',
    'Detail transaksi setelah edit menampilkan nominal baru',
    detailAfter,
    ['Fixture dev: makan', '-Rp40.000', 'Makan', 'Cash'],
    { absent: ['-Rp25.000'] },
  );

  // E3. Uang setelah edit.
  await openMoney(device, 'Uang setelah edit transaksi');
  const moneyAfterEdit = await collectAll(device, evidence, 'm3-e-money-after-edit', 10);
  checkPresent(
    checks,
    'M3-E3',
    'Update nominal memperbarui saldo Cash, total saldo, anggaran, dan ringkasan Uang',
    moneyAfterEdit.strings,
    [
      'Total saldo saat ini',
      'Rp835.000',
      'Cash Rp110.000',
      'Cashless Rp725.000',
      '+Rp500.000',
      '-Rp165.000',
      `Anggaran ${monthLabel}`,
      '33%',
      'dari Rp500.000',
      'Sisa anggaran Rp335.000 dengan 33% terpakai.',
    ],
    { absent: ['Cash Rp125.000', 'Rp850.000'] },
  );
  evidence.screenshot(device, 'm3-e-money-after-edit.png');

  // E4. Laporan setelah edit.
  await openReport(device, monthLabel, 'Laporan bulanan setelah edit');
  const reportAfterEdit = await collectAll(device, evidence, 'm3-e-report-after-edit', 14);
  checkPresent(
    checks,
    'M3-E4',
    'Update nominal memperbarui ringkasan, anggaran, dan breakdown laporan bulanan',
    reportAfterEdit.strings,
    [
      `Laporan ${monthLabel}`,
      'Pemasukan periode',
      '+Rp500.000',
      'Pengeluaran periode',
      '-Rp165.000',
      'Selisih bersih (net cash flow)',
      '+Rp335.000',
      '4 transaksi periode ini.',
      '33%',
      'Rp165.000',
      'Sisa anggaran',
      'Rp335.000',
      'Makan: Rp115.000, 69,7% dari total pengeluaran',
      'Transport: Rp50.000, 30,3% dari total pengeluaran',
      ...expectedWeeklyTrendLines(fixtureNow, { makanExtra: 15000 }),
    ],
  );
  evidence.screenshot(device, 'm3-e-report-after-edit.png');
  await findWithScroll(device, { descIncludes: 'Makan: Rp115.000' }, { direction: 'down', maxScrolls: 12 });
  evidence.screenshot(device, 'm3-e-report-after-edit-breakdown.png');
  ctx.reportAfterEdit = reportAfterEdit;
}

async function scenarioF(ctx) {
  const { device, evidence, checks, monthLabel } = ctx;

  // F1. Transfer Cash -> Cashless Rp25.000 lewat UI.
  await openMoney(device, 'Uang sebelum transfer');
  await tapSelector(device, { desc: 'Transfer antar-dompet' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'tombol Transfer antar-dompet',
    settle: 800,
  });
  await waitFor(device, { text: 'Dompet asal' }, { timeout: 15000, label: 'form Transfer antar-dompet' });
  await sleep(400);
  await clearAndType(device, 'Nominal (IDR)', '25000', { count: 20 });
  await sleep(400);
  // Kartu pratinjau berada di bawah form sehingga perlu dikumpulkan lintas scroll.
  const previewCollected = await collectAll(device, evidence, 'm3-f-transfer-preview', 6);
  checkPresent(
    checks,
    'M3-F1a',
    'Pratinjau transfer menunjukkan saldo dompet berpindah dan total tetap',
    previewCollected.strings,
    [
      'Pratinjau setelah transfer',
      'Cash menjadi',
      'Rp85.000',
      'Cashless menjadi',
      'Rp750.000',
      'Total saldo tetap',
      'Rp835.000',
    ],
  );
  await tapSelector(device, { desc: 'Simpan transfer' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Simpan transfer',
    settle: 900,
  });
  // Kembali ke layar Uang yang sebelumnya di-scroll untuk menemukan tombol transfer.
  await sleep(1200);
  await scrollToTop(device, { maxScrolls: 25 });
  await waitFor(device, { text: 'Total saldo saat ini' }, {
    timeout: 15000,
    label: 'kembali ke Uang setelah transfer',
  });
  await sleep(500);

  const moneyAfterTransfer = await collectAll(device, evidence, 'm3-f-money-after-transfer', 10);
  checkPresent(
    checks,
    'M3-F1b',
    'Transfer mengubah saldo kedua dompet tetapi tidak mengubah total, pemasukan, pengeluaran, atau anggaran',
    moneyAfterTransfer.strings,
    [
      'Rp835.000',
      'Cash Rp85.000',
      'Cashless Rp750.000',
      '+Rp500.000',
      '-Rp165.000',
      '33%',
      'Rp165.000',
      'Sisa anggaran Rp335.000 dengan 33% terpakai.',
    ],
    { absent: ['Cash Rp110.000'] },
  );
  evidence.screenshot(device, 'm3-f-money-after-transfer.png');

  // F2. Transfer muncul di riwayat sebagai transfer internal.
  openRoute(device, EXPO_URL, '/transactions');
  await sleep(900);
  await scrollToTop(device, { maxScrolls: 25 });
  await waitFor(device, { text: 'Semua transaksi' }, { timeout: 20000, label: 'riwayat setelah transfer' });
  await sleep(500);
  const historyAfterTransfer = await collectAll(device, evidence, 'm3-f-riwayat-setelah-transfer', 10);
  checkPresent(
    checks,
    'M3-F2a',
    'Transfer internal tampil di riwayat sebagai transfer, bukan pengeluaran',
    historyAfterTransfer.strings,
    ['Transfer internal', 'Rp25.000', 'Cash → Cashless'],
  );

  // F3. Laporan bulanan tidak berubah oleh transfer.
  await openReport(device, monthLabel, 'Laporan bulanan setelah transfer');
  const reportAfterTransfer = await collectAll(device, evidence, 'm3-f-report-after-transfer', 14);
  checkPresent(
    checks,
    'M3-F2b',
    'Transfer internal tidak mengubah pemasukan, pengeluaran, anggaran, breakdown kategori, atau tren mingguan pada laporan',
    reportAfterTransfer.strings,
    [
      `Laporan ${monthLabel}`,
      '+Rp500.000',
      '-Rp165.000',
      '+Rp335.000',
      '4 transaksi periode ini.',
      '33%',
      'Rp165.000',
      'Sisa anggaran',
      'Rp335.000',
      'Makan: Rp115.000, 69,7% dari total pengeluaran',
      'Transport: Rp50.000, 30,3% dari total pengeluaran',
      ...expectedWeeklyTrendLines(ctx.fixtureNow, { makanExtra: 15000 }),
    ],
    { absent: ['-Rp25.000', 'Rp25.000', '+Rp525.000'] },
  );
  evidence.screenshot(device, 'm3-f-report-after-transfer.png');
  await findWithScroll(device, { descIncludes: 'Makan: Rp115.000' }, { direction: 'down', maxScrolls: 12 });
  evidence.screenshot(device, 'm3-f-report-after-transfer-breakdown.png');
  ctx.reportAfterTransfer = reportAfterTransfer;
}

async function scenarioG(ctx) {
  const { device, evidence, checks, monthLabel } = ctx;

  // G1. Rename kategori Makan -> Makan & Minuman lewat UI.
  openRoute(device, EXPO_URL, '/categories');
  await waitFor(device, { text: 'Kelola kategori' }, { timeout: 20000, label: 'layar Kelola kategori' });
  await sleep(500);
  await tapSelector(device, { desc: 'Makan, buka detail' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'baris kategori Makan',
    settle: 700,
  });
  await waitFor(device, { text: 'Edit kategori' }, { timeout: 15000, label: 'form Edit kategori' });
  await sleep(300);
  await clearAndType(device, 'Nama kategori', CATEGORY_NEW, { count: 30 });
  await tapSelector(device, { desc: 'Simpan perubahan' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'tombol Simpan perubahan kategori',
    settle: 900,
  });
  await waitFor(device, { desc: `${CATEGORY_NEW}, buka detail` }, {
    timeout: 15000,
    label: 'kategori dengan nama baru di daftar',
  });
  await sleep(400);

  // G2. Laporan historis memakai nama baru dengan total yang sama.
  await openReport(device, monthLabel, 'Laporan bulanan setelah rename kategori');
  const reportRenamed = await collectAll(device, evidence, 'm3-g-report-renamed', 14);
  checkPresent(
    checks,
    'M3-G1',
    'Rename kategori tercermin pada laporan historis dengan total dan persentase tetap',
    reportRenamed.strings,
    [
      `Laporan ${monthLabel}`,
      CATEGORY_NEW,
      `${CATEGORY_NEW}: Rp115.000, 69,7% dari total pengeluaran`,
      'Transport: Rp50.000, 30,3% dari total pengeluaran',
      '-Rp165.000',
      '+Rp335.000',
      '33%',
      'Rp165.000',
      ...expectedWeeklyTrendLines(ctx.fixtureNow, { makanExtra: 15000 }),
    ],
    { absentExact: ['Makan'] },
  );
  await findWithScroll(device, { descIncludes: `${CATEGORY_NEW}: Rp115.000` }, { direction: 'down', maxScrolls: 12 });
  evidence.screenshot(device, 'm3-g-report-renamed-category.png');

  // G3. Detail transaksi historis memakai nama kategori baru.
  openRoute(device, EXPO_URL, '/transactions');
  await waitFor(device, { text: 'Semua transaksi' }, { timeout: 20000, label: 'riwayat setelah rename kategori' });
  await sleep(500);
  await tapSelector(device, { descIncludes: 'Fixture dev: makan' }, {
    direction: 'down',
    maxScrolls: 8,
    label: 'baris transaksi makan setelah rename kategori',
    settle: 700,
  });
  await waitFor(device, { text: 'Detail transaksi' }, { timeout: 15000, label: 'detail transaksi setelah rename kategori' });
  await sleep(400);
  const detailRenamedCategory = stringsOfNodes(device.dumpHierarchy().nodes);
  checkPresent(
    checks,
    'M3-G2',
    'Detail transaksi historis menampilkan nama kategori baru',
    detailRenamedCategory,
    [CATEGORY_NEW, '-Rp40.000'],
    { absentExact: ['Makan'] },
  );

  // G4. Dompet dan anggaran tidak berubah oleh rename kategori.
  await openMoney(device, 'Uang setelah rename kategori');
  const moneyAfterRename = await collectAll(device, evidence, 'm3-g-money-after-rename', 10);
  checkPresent(
    checks,
    'M3-G3',
    'Rename kategori tidak mengubah saldo dompet, total, atau anggaran',
    moneyAfterRename.strings,
    [
      'Rp835.000',
      'Cash Rp85.000',
      'Cashless Rp750.000',
      '33%',
      'Rp165.000',
      'Sisa anggaran Rp335.000 dengan 33% terpakai.',
    ],
  );
}

// ---------------------------------------------------------------------------
// H/I. Account switching + regresi M2
// ---------------------------------------------------------------------------

async function scenarioHI(ctx) {
  const { device, evidence, checks, systemTheme } = ctx;

  await openSettings(device, 'settings sebelum logout A');
  await scrollToTop(device, { maxScrolls: 25 });
  const themeDefault = await readThemeLine(device);
  const themeLight = await setThemeOption(device, 'Terang');

  const storageA = await findStorageCard(device);
  const matchA = /^Operasi tertunda akun ini: (\d+)$/.exec(storageA.pendingText);
  const pendingACount = matchA ? Number(matchA[1]) : -1;
  ctx.pendingAText = storageA.pendingText;
  ctx.pendingACount = pendingACount;

  checkPresent(
    checks,
    'M3-I1',
    'Regresi M2-A: tema default mengikuti sistem dan dapat diubah ke Terang',
    [themeDefault, themeLight, storageA.modeText],
    [`Tema aktif: ${systemTheme} (preferensi: system)`, 'Tema aktif: light (preferensi: light)', MEMORY_MODE_TEXT],
  );

  checkPresent(
    checks,
    'M3-I2',
    'Regresi M2-C: pending count akun A adalah angka owner-scoped > 0',
    [storageA.pendingText, storageA.modeText],
    ['Operasi tertunda akun ini:'],
    {},
  );
  checks.check(
    'M3-I2b',
    'Pending count akun A terbaca sebagai angka positif',
    { expected: 'Operasi tertunda akun ini: N dengan N > 0' },
    () => ({
      pass: Number.isInteger(pendingACount) && pendingACount > 0,
      actual: `text=${JSON.stringify(storageA.pendingText)}, parsed=${pendingACount}`,
    }),
  );

  // Dialog logout A: peringatan pending M2-C.
  const dialogA = await openLogoutDialog(device);
  checkPresent(
    checks,
    'M3-I3',
    'Dialog logout akun A memuat jumlah operasi tertunda dan info jujur M2-C',
    dialogA,
    [
      'Keluar dari akun?',
      `${pendingACount} operasi tertunda`,
      'Sinkronisasi cloud belum tersedia',
      'tidak dihapus',
      'Data development hanya tersimpan di memori',
    ],
  );
  evidence.screenshot(device, 'm3-h-logout-dialog-a.png');
  await tapSelector(device, { text: 'Batal', caseInsensitive: true }, {
    direction: 'none',
    label: 'tombol Batal logout akun A',
    settle: 700,
  });
  const storageACancel = await findStorageCard(device);
  await scrollToTop(device, { maxScrolls: 25 });
  const cancelNodes = device.dumpHierarchy().nodes;
  checks.check(
    'M3-I3b',
    'Batal logout mempertahankan sesi dan pending count akun A',
    { expected: 'logout-button ada dan pending count tidak berubah' },
    () => ({
      pass:
        Boolean(find(cancelNodes, { id: 'logout-button' })) &&
        storageACancel.pendingText === storageA.pendingText,
      actual: `logoutButton=${Boolean(find(cancelNodes, { id: 'logout-button' }))}, pending=${JSON.stringify(storageACancel.pendingText)}`,
    }),
  );

  // Logout A lalu daftar/masuk akun B.
  await openLogoutDialog(device);
  await confirmLogout(device, 'logout akun A');
  const loginAfterLogout = await dumpStrings(device);
  checks.check(
    'M3-H1',
    'Logout akun A kembali ke layar masuk',
    { expected: "teks 'Masuk ke akunmu' tampil" },
    () => ({
      pass: hasText(loginAfterLogout, 'Masuk ke akunmu'),
      actual: loginAfterLogout.slice(0, 4).join(' | '),
    }),
  );

  await registerAccountB(device);

  // Akun B: Beranda.
  await waitFor(device, { text: 'Ringkasan keuangan' }, { timeout: 15000, label: 'Beranda akun B' });
  await sleep(500);
  const homeB = await collectAll(device, evidence, 'm3-h-akun-b-beranda', 10);
  checkPresent(
    checks,
    'M3-H2',
    'Akun B: Beranda kosong dan tidak memuat data akun A',
    homeB.strings,
    [
      NEW_NAME,
      'Tidak ada kelas berikutnya',
      'Belum ada tugas. Tambah lewat tombol + di navigasi bawah.',
      'Rp0',
    ],
    { absent: [SUBJECT_NEW, SUBJECT_OLD, TASK_TITLE_EDITED, 'Rp835.000'] },
  );
  evidence.screenshot(device, 'm3-h-akun-b-beranda.png');

  // Akun B: Tugas.
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 15000, label: 'Tugas akun B' });
  await sleep(500);
  const tasksB = await collectAll(device, evidence, 'm3-h-akun-b-tugas', 6);
  const filterB = find(tasksB.nodes, { id: 'task-subject-filter-button' });
  const clearB = find(tasksB.nodes, { id: 'task-subject-filter-clear' });
  checkPresent(
    checks,
    'M3-H3',
    'Akun B: Tugas kosong tanpa tugas/pelajaran akun A dan filter default',
    tasksB.strings,
    ['Belum ada tugas', 'Filter mata kuliah'],
    { absent: [TASK_TITLE_EDITED, SUBJECT_NEW, `${SUBJECT_OLD} • `] },
  );
  checks.check(
    'M3-H3b',
    'Akun B: filter pelajaran tidak membawa state filter akun A',
    { expected: "tombol 'Filter mata kuliah' dan tombol hapus tidak ada" },
    () => ({
      pass: filterB?.contentDesc === 'Filter mata kuliah' && !clearB,
      actual: `desc=${JSON.stringify(filterB?.contentDesc)}, clear=${Boolean(clearB)}`,
    }),
  );

  // Akun B: Jadwal.
  openRoute(device, EXPO_URL, '/schedule');
  await waitFor(device, { desc: 'Tampilan mingguan' }, { timeout: 15000, label: 'Jadwal akun B' });
  await sleep(500);
  const scheduleB = await collectAll(device, evidence, 'm3-h-akun-b-jadwal', 6);
  checkPresent(
    checks,
    'M3-H4',
    'Akun B: Jadwal kosong tanpa kelas akun A',
    scheduleB.strings,
    ['Belum ada jadwal'],
    { absent: [SUBJECT_NEW, SUBJECT_OLD, ROOM_NEW] },
  );

  // Akun B: Uang.
  await openMoney(device, 'Uang akun B');
  const moneyB = await collectAll(device, evidence, 'm3-h-akun-b-uang', 10);
  checkPresent(
    checks,
    'M3-H5',
    'Akun B: Uang kosong tanpa saldo/transaksi akun A',
    moneyB.strings,
    [
      'Rp0',
      'Cash Rp0',
      'Cashless Rp0',
      `Pemasukan ${ctx.monthLabel}`,
      '+Rp0',
      `Pengeluaran ${ctx.monthLabel}`,
      '-Rp0',
      'Belum ada transaksi',
    ],
    { absent: ['Rp835.000', 'Cash Rp85.000', 'Cashless Rp750.000', '+Rp500.000'] },
  );
  evidence.screenshot(device, 'm3-h-akun-b-uang.png');

  // Akun B: Laporan.
  await openReport(device, ctx.monthLabel, 'Laporan akun B');
  const reportB = await collectAll(device, evidence, 'm3-h-akun-b-laporan', 10);
  checkPresent(
    checks,
    'M3-H6',
    'Akun B: Laporan kosong tanpa data akun A',
    reportB.strings,
    [
      `Laporan ${ctx.monthLabel}`,
      'Pemasukan periode',
      '+Rp0',
      'Pengeluaran periode',
      '-Rp0',
      'Selisih bersih (net cash flow)',
      `Belum ada transaksi pemasukan atau pengeluaran pada ${ctx.monthLabel}.`,
      'Belum ada pengeluaran',
    ],
    { absent: ['Rp500.000', 'Rp165.000', CATEGORY_NEW, 'Transport'] },
  );

  // Akun B: Settings (nama B, tema perangkat tetap Terang, pending 0).
  await openSettings(device, 'settings akun B');
  await scrollToTop(device, { maxScrolls: 25 });
  const settingsBTop = stringsOfNodes(device.dumpHierarchy().nodes);
  const themeB = await readThemeLine(device);
  const storageB = await findStorageCard(device);
  checkPresent(
    checks,
    'M3-H7',
    'Akun B: identitas B tampil dan tidak memuat identitas akun A',
    settingsBTop,
    [NEW_NAME],
    { absent: ['Pengguna Development'] },
  );
  checkPresent(
    checks,
    'M3-I4',
    'Regresi M2-A: preferensi tema perangkat tetap Terang lintas akun',
    [themeB],
    ['Tema aktif: light (preferensi: light)'],
  );
  checkPresent(
    checks,
    'M3-H8',
    'Akun B: pending count owner-scoped 0 dan tidak memuat pending akun A',
    [storageB.pendingText, storageB.modeText],
    ['Operasi tertunda akun ini: 0', MEMORY_MODE_TEXT],
    { absent: [`Operasi tertunda akun ini: ${pendingACount}`] },
  );

  // Dialog logout B: normal, tanpa pending A.
  const dialogB = await openLogoutDialog(device);
  checkPresent(
    checks,
    'M3-H9',
    'Akun B: dialog logout normal tanpa peringatan pending akun A',
    dialogB,
    ['Keluar dari akun?', 'layar masuk', 'memori'],
    { absent: ['operasi tertunda'] },
  );
  await confirmLogout(device, 'logout akun B');

  // Kembali ke akun A: data utuh.
  await loginDevFromLoginScreen(device, 'login dev akun A kembali');
  // Tab navigator dapat mempertahankan tab terakhir (mis. Uang) dari sesi sebelumnya.
  await openTab(device, 'Beranda');
  await waitFor(device, { text: 'Ringkasan keuangan' }, { timeout: 15000, label: 'Beranda akun A kembali' });
  const homeA = await collectAll(device, evidence, 'm3-h-akun-a-beranda', 10);
  checkPresent(
    checks,
    'M3-H10',
    'Kembali ke akun A: Beranda menampilkan tugas, kelas, dan saldo yang sama',
    homeA.strings,
    [TASK_TITLE_EDITED, SUBJECT_NEW, 'Kelas berikutnya', 'Rp835.000'],
    { absent: ['Belum ada tugas. Tambah lewat tombol + di navigasi bawah.'] },
  );
  evidence.screenshot(device, 'm3-h-akun-a-beranda-kembali.png');

  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 15000, label: 'Tugas akun A kembali' });
  await sleep(500);
  const tasksA = await collectAll(device, evidence, 'm3-h-akun-a-tugas', 8);
  checkPresent(
    checks,
    'M3-H11',
    'Kembali ke akun A: Tugas utuh dengan pelajaran hasil rename',
    tasksA.strings,
    [TASK_TITLE_EDITED, `${SUBJECT_NEW} • `],
  );

  await openMoney(device, 'Uang akun A kembali');
  const moneyA = await collectAll(device, evidence, 'm3-h-akun-a-uang', 10);
  checkPresent(
    checks,
    'M3-H12',
    'Kembali ke akun A: Uang utuh (saldo dompet, ringkasan, anggaran)',
    moneyA.strings,
    [
      'Rp835.000',
      'Cash Rp85.000',
      'Cashless Rp750.000',
      '+Rp500.000',
      '-Rp165.000',
      '33%',
      'Sisa anggaran Rp335.000 dengan 33% terpakai.',
    ],
  );

  await openReport(device, ctx.monthLabel, 'Laporan akun A kembali');
  const reportA = await collectAll(device, evidence, 'm3-h-akun-a-laporan', 14);
  checkPresent(
    checks,
    'M3-H13',
    'Kembali ke akun A: Laporan utuh dengan kategori hasil rename',
    reportA.strings,
    [
      `Laporan ${ctx.monthLabel}`,
      '+Rp500.000',
      '-Rp165.000',
      '+Rp335.000',
      `${CATEGORY_NEW}: Rp115.000, 69,7% dari total pengeluaran`,
    ],
  );

  // Settings A setelah login ulang: tema perangkat tetap, pending count utuh.
  await openSettings(device, 'settings akun A kembali');
  await scrollToTop(device, { maxScrolls: 25 });
  const themeA2 = await readThemeLine(device);
  const storageA2 = await findStorageCard(device);
  checkPresent(
    checks,
    'M3-I5',
    'Regresi M2-A/M2-C: tema perangkat tetap Terang dan pending count akun A utuh setelah login ulang',
    [themeA2, storageA2.pendingText],
    ['Tema aktif: light (preferensi: light)', storageA.pendingText],
  );

  // Regresi M2-B: filter pelajaran arsip tetap menampilkan tugas historis setelah login ulang.
  openRoute(device, EXPO_URL, '/tasks');
  await waitFor(device, { id: 'task-subject-filter-button' }, { timeout: 15000, label: 'Tugas untuk regresi filter M2-B' });
  await sleep(500);
  await openFilterSheet(device);
  const sheetA2 = stringsOfNodes(device.dumpHierarchy().nodes);
  checkPresent(
    checks,
    'M3-I6',
    'Regresi M2-B: sheet filter tetap menampilkan pelajaran arsip dan jumlah tugas setelah login ulang',
    sheetA2,
    [SUBJECT_NEW, 'Arsip', '1 tugas'],
  );
  await tapFilterOptionByName(device, SUBJECT_NEW);
  await tapSheetControl(device, 'task-filter-apply', 'tombol Terapkan filter', { settle: 800 });
  await sleep(500);
  const appliedA2Nodes = device.dumpHierarchy().nodes;
  const appliedA2Strings = stringsOfNodes(appliedA2Nodes);
  const filterBtnA2 = find(appliedA2Nodes, { id: 'task-subject-filter-button' });
  const clearA2 = find(appliedA2Nodes, { id: 'task-subject-filter-clear' });
  checkPresent(
    checks,
    'M3-I6b',
    'Regresi M2-B: filter pelajaran arsip memfilter tugas historis setelah login ulang',
    appliedA2Strings,
    ['Filter aktif', `mata kuliah ${SUBJECT_NEW} (arsip)`, TASK_TITLE_EDITED],
    { absent: ['Belum ada tugas'] },
  );
  checks.check(
    'M3-I6c',
    'Regresi M2-B: tombol filter aktif memuat nama pelajaran dan tombol hapus tersedia',
    { expected: `desc memuat '${SUBJECT_NEW}', tombol hapus ada` },
    () => ({
      pass: Boolean(filterBtnA2?.contentDesc.includes(SUBJECT_NEW)) && Boolean(clearA2),
      actual: `desc=${JSON.stringify(filterBtnA2?.contentDesc)}, clear=${Boolean(clearA2)}`,
    }),
  );
  evidence.screenshot(device, 'm3-i-filter-arsip-after-relogin.png');
  await clearSubjectFilter(device, 'hapus filter setelah regresi M2-B');

  // Filter tidak menambah pending operation.
  await openSettings(device, 'settings setelah regresi filter');
  const storageA3 = await findStorageCard(device);
  checkPresent(
    checks,
    'M3-I7',
    'Regresi M2-C: filter M2-B tidak menambah pending operations',
    [storageA3.pendingText],
    [storageA.pendingText],
  );

  // Pulihkan preferensi tema ke Ikuti sistem.
  await scrollToTop(device, { maxScrolls: 25 });
  const themeRestored = await setThemeOption(device, 'Ikuti sistem');
  checkPresent(
    checks,
    'M3-I8',
    'Preferensi tema dipulihkan ke Ikuti sistem',
    [themeRestored],
    [`Tema aktif: ${systemTheme} (preferensi: system)`],
  );
}

async function runMain({ device, evidence, checks, info, logcatStart }) {
  const todayWeekday = Number(device.shell('date +%w').trim());
  const classWeekday = (todayWeekday + 1) % 7;
  const updatedWeekday = (classWeekday + 1) % 7;
  const nightMode = device.shell('cmd uimode night').trim();
  const systemTheme = /yes/i.test(nightMode) ? 'dark' : 'light';
  const monthLabel = monthLabelOf(new Date());

  console.log(`Hari ini weekday=${todayWeekday}; kelas dibuat hari ${WEEKDAY_NAMES[classWeekday]}, diubah ke ${WEEKDAY_NAMES[updatedWeekday]}; tema sistem=${systemTheme}; periode=${monthLabel}`);

  const ctx = {
    device,
    evidence,
    checks,
    info,
    logcatStart,
    todayWeekday,
    classWeekday,
    updatedWeekday,
    systemTheme,
    monthLabel,
  };

  device.forceStopExpo();
  await sleep(1500);
  await launchLoginScreen(device, 'layar login awal');
  await loginDevFromLoginScreen(device, 'login dev');
  ctx.loggedInAt = Date.now();

  await scenarioA(ctx);
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-A');
  console.log('--- Skenario A selesai ---');
  if (STOP_AFTER === 'A') return ctx;

  await scenarioB(ctx);
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-B');
  console.log('--- Skenario B selesai ---');
  if (STOP_AFTER === 'B') return ctx;

  await scenarioD(ctx);
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-D');
  console.log('--- Skenario D selesai ---');
  if (STOP_AFTER === 'D') return ctx;

  await scenarioC(ctx);
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-C');
  console.log('--- Skenario C selesai ---');
  if (STOP_AFTER === 'C') return ctx;

  await scenarioE(ctx);
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-E');
  console.log('--- Skenario E selesai ---');
  if (STOP_AFTER === 'E') return ctx;

  await scenarioF(ctx);
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-F');
  console.log('--- Skenario F selesai ---');
  if (STOP_AFTER === 'F') return ctx;

  await scenarioG(ctx);
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-G');
  console.log('--- Skenario G selesai ---');
  if (STOP_AFTER === 'G') return ctx;

  await scenarioHI(ctx);
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-HI');
  console.log('--- Skenario H/I selesai ---');

  return ctx;
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'm3-cross-feature',
    command: process.argv.join(' '),
  });
  try {
    const info = device.deviceInfo();
    const evidence = createEvidence(`m3-${PART}`, { deviceType: info.deviceType });
    const checks = createCheckList();
    const logcatStart = device.logcatNow();

    console.log('=== PHASE 6B M3 CROSS-FEATURE INTEGRATION E2E ===');
    console.log(`Run ID : ${evidence.runId}`);
    console.log(`Git    : ${evidence.gitHead} (dirty=${evidence.git.dirty}, diffSha256=${evidence.git.diffSha256.slice(0, 16)}...)`);
    console.log(`Device : ${info.deviceType} | ${info.manufacturer} ${info.model}, Android ${info.androidRelease} (SDK ${info.sdk}), ABI ${info.abi}, ${info.resolution} @ ${info.density} dpi`);
    console.log(`Serial : ${device.serial}`);
    console.log(`Part   : ${PART}`);
    console.log(`Expo   : ${EXPO_URL}`);

    let failure = null;
    try {
      await runMain({ device, evidence, checks, info, logcatStart });
    } catch (error) {
      failure = error;
      console.error(`FLOW_ERROR: ${error?.stack || error}`);
    }

    const pid = device.getPid();
    const logcat = captureLogcat(device, evidence, `m3-${PART}-logcat.txt`, logcatStart, pid);
    const segmentErrors = runtimeSegments.flatMap((segment) => segment.errorLines);
    const runtimeErrors = [...new Set([...segmentErrors, ...logcat.errorLines])];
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
      flow: 'm3-cross-feature',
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
    const reportName = `m3-${PART}-${evidence.runId}.json`;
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
  console.error('M3_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
