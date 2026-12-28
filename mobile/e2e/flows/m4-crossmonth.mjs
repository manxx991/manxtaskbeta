#!/usr/bin/env node
// Phase 6B M4 E2E: verifikasi edit transaksi lintas bulan (REP-06 / QA-13-CROSSMONTH).
//
// Skenario:
//   M4-X1  Buat transaksi pengeluaran Rp50.000 di bulan berjalan (bulan N) lewat UI.
//   M4-X2  Catat ringkasan laporan bulan N sebelum edit dan saldo dompet.
//   M4-X3  Edit tanggal transaksi ke tanggal 15 bulan N-1 tanpa mengubah nominal.
//   M4-X4  Laporan bulan N berkurang Rp50.000, laporan bulan N-1 bertambah Rp50.000,
//           dan saldo dompet total tidak berubah.
//   M4-X5  Kembalikan tanggal ke tanggal 15 bulan N dan pastikan laporan kembali.
//   M4-SMOKE  Native smoke harness (/smoke): 14 PASS, Hermes true (99), Timezone Asia/Jakarta.
//
// Jalankan:
//   EXPO_URL=exp://10.0.2.2:8081 node mobile/e2e/flows/m4-crossmonth.mjs --serial=127.0.0.1:16384

import { createDevice, DEFAULT_EXPO_URL } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import { find, stringsOfNodes } from '../adb/selectors.mjs';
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

const DEV_EMAIL = 'dev@manxtask.local';
const DEV_PASSWORD = 'dev-password';

const TX_NOTE = 'Uji lintas bulan M4';
const AMOUNT_INPUT = '50000';
const AMOUNT_TEXT = 'Rp50.000';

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
const MONTH_NAMES_EN = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];
const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
const DAY_NAMES = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

const now = new Date();
const currentYear = now.getFullYear();
const currentMonthIndex = now.getMonth();
const currentMonthLabel = `${MONTH_NAMES[currentMonthIndex]} ${currentYear}`;
const prevMonthDate = new Date(currentYear, currentMonthIndex - 1, 1);
const prevMonthLabel = `${MONTH_NAMES[prevMonthDate.getMonth()]} ${prevMonthDate.getFullYear()}`;

const todayLongLabel = `${DAY_NAMES[now.getDay()]}, ${now.getDate()} ${MONTH_SHORT[currentMonthIndex]} ${currentYear}`;
const todayShortLabel = `${now.getDate()} ${MONTH_SHORT[currentMonthIndex]} ${currentYear}`;

const prevDay15 = new Date(prevMonthDate.getFullYear(), prevMonthDate.getMonth(), 15);
const prevDay15LongLabel = `${DAY_NAMES[prevDay15.getDay()]}, 15 ${MONTH_SHORT[prevDay15.getMonth()]} ${prevDay15.getFullYear()}`;
const prevDay15ShortLabel = `15 ${MONTH_SHORT[prevDay15.getMonth()]} ${prevDay15.getFullYear()}`;
const prevDay15Picker = `15 ${MONTH_NAMES_EN[prevMonthDate.getMonth()]} ${prevMonthDate.getFullYear()}`;

const curDay15 = new Date(currentYear, currentMonthIndex, 15);
const curDay15LongLabel = `${DAY_NAMES[curDay15.getDay()]}, 15 ${MONTH_SHORT[curDay15.getMonth()]} ${curDay15.getFullYear()}`;
const curDay15ShortLabel = `15 ${MONTH_SHORT[curDay15.getMonth()]} ${curDay15.getFullYear()}`;
const curDay15Picker = `15 ${MONTH_NAMES_EN[currentMonthIndex]} ${currentYear}`;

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
  const saved = evidence.log(`m4-runtime-${label}.txt`, raw);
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

async function collectAll(device, evidence, prefix, maxScrolls = 12) {
  await scrollToTop(device, { maxScrolls: 25 });
  const collected = await collectScroll(device, evidence, { prefix, maxScrolls });
  await scrollToTop(device, { maxScrolls: 25 });
  return {
    strings: collected.strings,
    snapshots: collected.snapshots,
  };
}

async function waitForGone(device, selector, { timeout = 15000, label } = {}) {
  const deadline = Date.now() + timeout;
  for (;;) {
    if (!find(device.dumpHierarchy().nodes, selector)) return;
    if (Date.now() > deadline) {
      throw new Error(`Timeout ${timeout} ms menunggu elemen hilang: ${label || JSON.stringify(selector)}`);
    }
    await sleep(400);
  }
}

async function openMoney(device, label = 'layar Uang') {
  openRoute(device, EXPO_URL, '/money');
  await sleep(900);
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

async function switchReportMonth(device, directionLabel, expectedMonthLabel) {
  await scrollToTop(device, { maxScrolls: 25 });
  await tapSelector(device, { desc: directionLabel }, {
    direction: 'none',
    label: directionLabel,
    settle: 800,
  });
  await waitFor(device, { text: `Laporan ${expectedMonthLabel}` }, {
    timeout: 10000,
    label: `Laporan ${expectedMonthLabel}`,
  });
  await sleep(400);
}

async function openTransactions(device, label = 'daftar transaksi') {
  openRoute(device, EXPO_URL, '/transactions');
  await waitFor(device, { text: 'Semua transaksi' }, { timeout: 20000, label });
  await sleep(500);
  await scrollToTop(device, { maxScrolls: 25 });
}

/**
 * Pastikan daftar transaksi menampilkan bulan yang diminta.
 * Route /transactions dapat mempertahankan state periode dari kunjungan sebelumnya,
 * jadi periode diperiksa lewat label bulan di MonthSelector, bukan diasumsikan default.
 */
async function ensureTransactionsMonth(device, monthLabel) {
  for (let attempt = 0; attempt < 3; attempt += 1) {
    const strings = await dumpStrings(device);
    if (strings.includes(monthLabel)) return;
    const direction = monthLabel === prevMonthLabel ? 'Bulan sebelumnya' : 'Bulan berikutnya';
    await tapSelector(device, { desc: direction }, {
      direction: 'none',
      label: direction,
      settle: 800,
    });
    await sleep(400);
  }
  throw new Error(`Daftar transaksi tidak menampilkan periode ${monthLabel}`);
}

async function openTransactionsForMonth(device, monthLabel, label = 'daftar transaksi') {
  await openTransactions(device, label);
  await ensureTransactionsMonth(device, monthLabel);
  await scrollToTop(device, { maxScrolls: 25 });
}

async function loadFinanceFixture(device) {
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 20000, label: 'settings fixture' });
  await sleep(500);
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

async function tapPickerNode(device, id, label) {
  const node = find(device.dumpHierarchy().nodes, { id });
  if (!node || node.bounds.height === 0) {
    throw new Error(`Kontrol date picker tidak ditemukan: ${label || id}`);
  }
  device.tapXY(node.bounds.centerX, node.bounds.centerY);
  await sleep(600);
  return node;
}

async function tapPickerDay(device, dayDesc) {
  const deadline = Date.now() + 8000;
  for (;;) {
    const node = find(device.dumpHierarchy().nodes, { desc: dayDesc });
    if (node && node.bounds.height > 0) {
      device.tapXY(node.bounds.centerX, node.bounds.centerY);
      await sleep(600);
      return node;
    }
    if (Date.now() > deadline) {
      throw new Error(`Hari tidak ditemukan di date picker: ${dayDesc}`);
    }
    await sleep(300);
  }
}

/**
 * Buka field Tanggal di form transaksi lalu pindah satu bulan (prev/next) dan pilih hari.
 * Node picker di-tap langsung lewat koordinat, bukan tapSelector, karena tapSelector dapat
 * melakukan swipe untuk menghindari zona bawah dan swipe itu mengganggu state DatePicker.
 */
async function pickTransactionDate(device, { monthNavId, monthNavLabel, dayDesc }) {
  await tapSelector(device, { descIncludes: 'Tanggal:' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'field Tanggal',
    settle: 1000,
  });
  await waitFor(device, { id: 'android:id/date_picker_header_date' }, {
    timeout: 10000,
    label: 'date picker Android',
  });
  await tapPickerNode(device, monthNavId, monthNavLabel);
  await sleep(400);
  await tapPickerDay(device, dayDesc);
  await tapPickerNode(device, 'android:id/button1', 'OK');
  await sleep(500);
}

async function createCrossMonthTransaction(device) {
  openRoute(device, EXPO_URL, '/new/transaction');
  await waitFor(device, { text: 'Catat transaksi' }, { timeout: 20000, label: 'form transaksi baru' });
  await sleep(500);
  await clearAndTypeSelector(device, { desc: 'Nominal (IDR)' }, AMOUNT_INPUT, {
    count: 20,
    label: 'input nominal transaksi baru',
  });
  await tapSelector(device, { desc: 'Kategori: Pilih kategori' }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'pilih kategori',
    settle: 800,
  });
  await waitFor(device, { text: 'Pilih kategori' }, { timeout: 8000, label: 'sheet kategori' });
  await tapSelector(device, { text: 'Makan' }, {
    direction: 'none',
    label: 'opsi kategori Makan',
    settle: 700,
  });
  await tapSelector(device, { descIncludes: 'Cash •' }, {
    direction: 'none',
    label: 'dompet Cash',
    settle: 500,
  });
  await clearAndTypeSelector(device, { desc: 'Catatan' }, TX_NOTE, {
    count: 40,
    label: 'input catatan transaksi baru',
  });
  await tapSelector(device, { text: 'Simpan transaksi' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Simpan transaksi',
    settle: 1200,
  });
  await waitForGone(device, { text: 'Catat transaksi' }, {
    timeout: 15000,
    label: 'form transaksi baru tertutup',
  });
  await sleep(500);
}

async function openTransactionDetail(device, monthLabel, noteIncludes, label) {
  await openTransactionsForMonth(device, monthLabel, `daftar transaksi untuk ${label}`);
  await tapSelector(device, { descIncludes: noteIncludes }, {
    direction: 'down',
    maxScrolls: 10,
    label: `baris transaksi ${label}`,
    settle: 700,
  });
  await waitFor(device, { text: 'Detail transaksi' }, { timeout: 15000, label: `detail transaksi ${label}` });
  await sleep(500);
}

async function openTransactionEditForm(device, monthLabel, noteIncludes, label) {
  await openTransactionDetail(device, monthLabel, noteIncludes, label);
  await tapSelector(device, { desc: 'Edit transaksi' }, {
    direction: 'none',
    label: `tombol Edit transaksi ${label}`,
    settle: 800,
  });
  await waitFor(device, { text: 'Edit transaksi' }, { timeout: 15000, label: `form Edit transaksi ${label}` });
  await sleep(500);
}

async function saveEditButton(device) {
  await tapSelector(device, { text: 'Simpan perubahan' }, {
    direction: 'down',
    maxScrolls: 12,
    label: 'tombol Simpan perubahan',
    settle: 1200,
  });
  await waitFor(device, { text: 'Detail transaksi' }, {
    timeout: 15000,
    label: 'kembali ke Detail transaksi setelah simpan',
  });
  await sleep(600);
}

async function scenarioCrossMonth({ device, evidence, checks, logcatStart }) {
  device.forceStopExpo();
  await sleep(1500);
  await launchLoginScreen(device, 'layar login awal');
  await loginDevFromLoginScreen(device, 'login dev');

  // Fixture keuangan M4A: bulan berjalan berisi pemasukan Rp500.000, pengeluaran Rp150.000,
  // Cash Rp125.000, Cashless Rp725.000, total Rp850.000, anggaran Rp500.000 (30%).
  await loadFinanceFixture(device);

  console.log(
    `Bulan berjalan=${currentMonthLabel}; bulan sebelumnya=${prevMonthLabel}; hari ini=${todayLongLabel}`,
  );

  // -------------------------------------------------------------------------
  // M4-X1: buat transaksi pengeluaran Rp50.000 di bulan N
  // -------------------------------------------------------------------------
  await createCrossMonthTransaction(device);
  await openTransactions(device, 'riwayat setelah buat transaksi');
  const listCreated = await collectAll(device, evidence, 'm4-x1-riwayat-bulan-n', 10);
  checkPresent(
    checks,
    'M4-X1',
    `Transaksi pengeluaran ${AMOUNT_TEXT} bulan N (${currentMonthLabel}) tampil di riwayat`,
    listCreated.strings,
    ['Semua transaksi', currentMonthLabel, TX_NOTE, `-${AMOUNT_TEXT}`, `${todayShortLabel} •`],
    { absent: [`Belum ada transaksi pada ${currentMonthLabel}`] },
  );
  evidence.screenshot(device, 'm4-x1-riwayat-bulan-n.png');

  await tapSelector(device, { descIncludes: TX_NOTE }, {
    direction: 'down',
    maxScrolls: 10,
    label: 'baris transaksi lintas bulan',
    settle: 700,
  });
  await waitFor(device, { text: 'Detail transaksi' }, { timeout: 15000, label: 'detail transaksi baru' });
  await sleep(500);
  const detailCreated = await dumpStrings(device);
  checkPresent(
    checks,
    'M4-X1b',
    `Detail transaksi baru menampilkan nominal ${AMOUNT_TEXT}, kategori Makan, dompet Cash, tanggal bulan N`,
    detailCreated,
    [TX_NOTE, `-${AMOUNT_TEXT}`, 'Pengeluaran', 'Makan', 'Cash', `${todayShortLabel} •`],
    { absent: [`${prevDay15ShortLabel} •`] },
  );
  evidence.screenshot(device, 'm4-x1-detail-transaksi-bulan-n.png');
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-X1');
  if (process.argv.includes('--stop-after=X1')) return;

  // -------------------------------------------------------------------------
  // M4-X2: catat laporan bulan N sebelum edit dan saldo dompet
  // -------------------------------------------------------------------------
  await openMoney(device, 'Uang sebelum edit lintas bulan');
  const moneyBefore = await collectAll(device, evidence, 'm4-x2-uang-sebelum-edit', 10);
  checkPresent(
    checks,
    'M4-X2',
    'Saldo dompet sebelum edit: total Rp800.000, Cash Rp75.000, Cashless Rp725.000, anggaran 40%',
    moneyBefore.strings,
    [
      'Total saldo saat ini',
      'Rp800.000',
      'Cash Rp75.000',
      'Cashless Rp725.000',
      '+Rp500.000',
      '-Rp200.000',
      `Anggaran ${currentMonthLabel}`,
      '40%',
      'Sisa anggaran Rp300.000 dengan 40% terpakai.',
    ],
  );
  evidence.screenshot(device, 'm4-x2-uang-sebelum-edit.png');

  await openReport(device, currentMonthLabel, `Laporan ${currentMonthLabel} sebelum edit`);
  const reportBefore = await collectAll(device, evidence, 'm4-x2-laporan-bulan-n-sebelum-edit', 14);
  checkPresent(
    checks,
    'M4-X2b',
    'Laporan bulan N sebelum edit: pengeluaran Rp200.000, 5 transaksi, Makan Rp150.000 (75%), Transport Rp50.000 (25%), anggaran 40%',
    reportBefore.strings,
    [
      `Laporan ${currentMonthLabel}`,
      '+Rp500.000',
      '-Rp200.000',
      '+Rp300.000',
      '5 transaksi periode ini.',
      `Anggaran ${currentMonthLabel}`,
      '40%',
      'Rp200.000',
      'Sisa anggaran',
      'Rp300.000',
      `Makan: Rp150.000, 75% dari total pengeluaran`,
      `Transport: Rp50.000, 25% dari total pengeluaran`,
      'Pemasukan Rp500.000',
      'Pengeluaran Rp200.000',
    ],
    { absent: ['4 transaksi periode ini.'] },
  );
  evidence.screenshot(device, 'm4-x2-laporan-bulan-n-sebelum-edit.png');
  await findWithScrollSafe(device, { textIncludes: 'Makan: Rp150.000' }, 14);
  evidence.screenshot(device, 'm4-x2-laporan-bulan-n-sebelum-edit-breakdown.png');

  await switchReportMonth(device, 'Bulan sebelumnya', prevMonthLabel);
  const reportPrevBefore = await collectAll(device, evidence, 'm4-x2-laporan-bulan-n-1-sebelum-edit', 14);
  checkPresent(
    checks,
    'M4-X2c',
    `Laporan bulan N-1 (${prevMonthLabel}) sebelum edit kosong`,
    reportPrevBefore.strings,
    [
      `Laporan ${prevMonthLabel}`,
      '+Rp0',
      '-Rp0',
      `Belum ada transaksi pemasukan atau pengeluaran pada ${prevMonthLabel}.`,
      `Belum ada anggaran untuk ${prevMonthLabel}.`,
      `Belum ada aktivitas pada ${prevMonthLabel}`,
      'Belum ada pengeluaran',
    ],
    { absent: [`Makan: ${AMOUNT_TEXT}`] },
  );
  evidence.screenshot(device, 'm4-x2-laporan-bulan-n-1-sebelum-edit.png');

  // -------------------------------------------------------------------------
  // M4-X3: edit tanggal ke 15 bulan N-1 tanpa mengubah nominal
  // -------------------------------------------------------------------------
  await openTransactionEditForm(device, currentMonthLabel, TX_NOTE, 'sebelum pindah bulan');
  const formBefore = await collectAll(device, evidence, 'm4-x3-form-sebelum-edit', 12);
  checkPresent(
    checks,
    'M4-X3a',
    `Form edit sebelum edit tanggal menampilkan Tanggal ${todayLongLabel}, nominal ${AMOUNT_INPUT}, kategori Makan, dompet Cash`,
    formBefore.strings,
    [`Tanggal: ${todayLongLabel}`, AMOUNT_INPUT, 'Kategori: Makan', 'Cash • Rp75.000', TX_NOTE],
  );

  await pickTransactionDate(device, {
    monthNavId: 'android:id/prev',
    monthNavLabel: 'Previous month',
    dayDesc: prevDay15Picker,
  });
  const formAfterDate = await collectAll(device, evidence, 'm4-x3-form-tanggal-bulan-n-1', 12);
  checkPresent(
    checks,
    'M4-X3',
    `Edit tanggal ke ${prevDay15LongLabel} tanpa mengubah nominal ${AMOUNT_TEXT} dan kategori Makan`,
    formAfterDate.strings,
    [`Tanggal: ${prevDay15LongLabel}`, AMOUNT_INPUT, 'Kategori: Makan', 'Cash • Rp75.000', TX_NOTE],
    { absent: [`Tanggal: ${todayLongLabel}`] },
  );
  evidence.screenshot(device, 'm4-x3-form-tanggal-bulan-n-1.png');

  await saveEditButton(device);
  const detailAfterMove = await dumpStrings(device);
  checkPresent(
    checks,
    'M4-X3b',
    `Detail transaksi setelah edit menampilkan tanggal ${prevDay15ShortLabel} dan nominal tetap ${AMOUNT_TEXT}`,
    detailAfterMove,
    [TX_NOTE, `-${AMOUNT_TEXT}`, 'Makan', 'Cash', `${prevDay15ShortLabel} •`],
    { absent: [`${todayShortLabel} •`] },
  );
  evidence.screenshot(device, 'm4-x3-detail-transaksi-bulan-n-1.png');
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-X3');

  // -------------------------------------------------------------------------
  // M4-X4: laporan bulan N berkurang Rp50.000, bulan N-1 bertambah Rp50.000,
  // saldo dompet total tidak berubah.
  // -------------------------------------------------------------------------
  await openMoney(device, 'Uang setelah pindah tanggal ke bulan N-1');
  const moneyAfter = await collectAll(device, evidence, 'm4-x4-uang-setelah-pindah', 10);
  checkPresent(
    checks,
    'M4-X4c',
    'Saldo dompet tidak berubah setelah pindah tanggal: total Rp800.000, Cash Rp75.000, Cashless Rp725.000',
    moneyAfter.strings,
    [
      'Total saldo saat ini',
      'Rp800.000',
      'Cash Rp75.000',
      'Cashless Rp725.000',
      '+Rp500.000',
      '-Rp150.000',
      `Anggaran ${currentMonthLabel}`,
      '30%',
      'Sisa anggaran Rp350.000 dengan 30% terpakai.',
    ],
    { absent: ['-Rp200.000'] },
  );
  evidence.screenshot(device, 'm4-x4-uang-setelah-pindah.png');

  await openReport(device, currentMonthLabel, `Laporan ${currentMonthLabel} setelah pindah tanggal`);
  const reportAfter = await collectAll(device, evidence, 'm4-x4-laporan-bulan-n-setelah-pindah', 14);
  checkPresent(
    checks,
    'M4-X4',
    'Laporan bulan N berkurang Rp50.000: pengeluaran Rp150.000, 4 transaksi, Makan Rp100.000 (66,67%), Transport Rp50.000 (33,33%), anggaran 30%',
    reportAfter.strings,
    [
      `Laporan ${currentMonthLabel}`,
      '+Rp500.000',
      '-Rp150.000',
      '+Rp350.000',
      '4 transaksi periode ini.',
      `Anggaran ${currentMonthLabel}`,
      '30%',
      'Rp150.000',
      'Sisa anggaran',
      'Rp350.000',
      'Makan: Rp100.000, 66,67% dari total pengeluaran',
      'Transport: Rp50.000, 33,33% dari total pengeluaran',
    ],
    { absent: ['5 transaksi periode ini.', 'Makan: Rp150.000'] },
  );
  evidence.screenshot(device, 'm4-x4-laporan-bulan-n-setelah-pindah.png');

  await switchReportMonth(device, 'Bulan sebelumnya', prevMonthLabel);
  const reportPrevAfter = await collectAll(device, evidence, 'm4-x4-laporan-bulan-n-1-setelah-pindah', 14);
  checkPresent(
    checks,
    'M4-X4b',
    'Laporan bulan N-1 bertambah Rp50.000: pengeluaran Rp50.000, 1 transaksi, Makan Rp50.000 (100%)',
    reportPrevAfter.strings,
    [
      `Laporan ${prevMonthLabel}`,
      '+Rp0',
      '-Rp50.000',
      '-Rp50.000',
      '1 transaksi periode ini.',
      `Belum ada anggaran untuk ${prevMonthLabel}.`,
      'Makan: Rp50.000, 100% dari total pengeluaran',
      'Pemasukan Rp0',
      'Pengeluaran Rp50.000',
    ],
    { absent: [`Belum ada transaksi pemasukan atau pengeluaran pada ${prevMonthLabel}.`] },
  );
  evidence.screenshot(device, 'm4-x4-laporan-bulan-n-1-setelah-pindah.png');
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-X4');

  await openTransactionsForMonth(device, currentMonthLabel, 'riwayat bulan N setelah pindah');
  const listCurrentAfter = await collectAll(device, evidence, 'm4-x4-riwayat-bulan-n-setelah-pindah', 10);
  checkPresent(
    checks,
    'M4-X4d',
    'Riwayat bulan N tidak lagi memuat transaksi lintas bulan setelah tanggal dipindah',
    listCurrentAfter.strings,
    ['Semua transaksi', currentMonthLabel, 'Fixture dev: makan', 'Fixture dev: belanja'],
    { absent: [TX_NOTE] },
  );
  await tapSelector(device, { desc: 'Bulan sebelumnya' }, {
    direction: 'none',
    label: 'bulan sebelumnya di riwayat',
    settle: 800,
  });
  await waitFor(device, { text: prevMonthLabel }, { timeout: 10000, label: `periode ${prevMonthLabel} di riwayat` });
  await sleep(500);
  const listPrevAfter = await collectAll(device, evidence, 'm4-x4-riwayat-bulan-n-1-setelah-pindah', 10);
  checkPresent(
    checks,
    'M4-X4e',
    `Riwayat bulan N-1 memuat transaksi lintas bulan bertanggal ${prevDay15ShortLabel}`,
    listPrevAfter.strings,
    [prevMonthLabel, TX_NOTE, `-${AMOUNT_TEXT}`, `${prevDay15ShortLabel} •`, 'Makan'],
  );
  evidence.screenshot(device, 'm4-x4-riwayat-bulan-n-1.png');

  // -------------------------------------------------------------------------
  // M4-X5: kembalikan tanggal ke tanggal 15 bulan N dan pastikan laporan kembali
  // -------------------------------------------------------------------------
  await openTransactionEditForm(device, prevMonthLabel, TX_NOTE, 'kembali ke bulan N');
  await pickTransactionDate(device, {
    monthNavId: 'android:id/next',
    monthNavLabel: 'Next month',
    dayDesc: curDay15Picker,
  });
  const formRestored = await collectAll(device, evidence, 'm4-x5-form-tanggal-bulan-n', 12);
  checkPresent(
    checks,
    'M4-X5',
    `Form edit menampilkan tanggal ${curDay15LongLabel} setelah dikembalikan ke bulan N`,
    formRestored.strings,
    [`Tanggal: ${curDay15LongLabel}`, AMOUNT_INPUT, 'Kategori: Makan', 'Cash • Rp75.000', TX_NOTE],
    { absent: [`Tanggal: ${prevDay15LongLabel}`] },
  );
  await saveEditButton(device);
  const detailRestored = await dumpStrings(device);
  checkPresent(
    checks,
    'M4-X5b',
    `Detail transaksi menampilkan tanggal ${curDay15ShortLabel} setelah dikembalikan ke bulan N`,
    detailRestored,
    [TX_NOTE, `-${AMOUNT_TEXT}`, 'Makan', 'Cash', `${curDay15ShortLabel} •`],
    { absent: [`${prevDay15ShortLabel} •`] },
  );
  evidence.screenshot(device, 'm4-x5-detail-transaksi-bulan-n.png');

  await openMoney(device, 'Uang setelah tanggal dikembalikan ke bulan N');
  const moneyRestored = await collectAll(device, evidence, 'm4-x5-uang-setelah-restore', 10);
  checkPresent(
    checks,
    'M4-X5c',
    'Saldo dompet tetap sama setelah tanggal dikembalikan: total Rp800.000, Cash Rp75.000, Cashless Rp725.000, anggaran 40%',
    moneyRestored.strings,
    [
      'Total saldo saat ini',
      'Rp800.000',
      'Cash Rp75.000',
      'Cashless Rp725.000',
      '-Rp200.000',
      '40%',
      'Sisa anggaran Rp300.000 dengan 40% terpakai.',
    ],
  );

  await openReport(device, currentMonthLabel, `Laporan ${currentMonthLabel} setelah restore`);
  const reportRestored = await collectAll(device, evidence, 'm4-x5-laporan-bulan-n-setelah-restore', 14);
  checkPresent(
    checks,
    'M4-X5d',
    'Laporan bulan N kembali ke kondisi sebelum pindah: pengeluaran Rp200.000, 5 transaksi, Makan Rp150.000 (75%), anggaran 40%',
    reportRestored.strings,
    [
      `Laporan ${currentMonthLabel}`,
      '-Rp200.000',
      '+Rp300.000',
      '5 transaksi periode ini.',
      'Makan: Rp150.000, 75% dari total pengeluaran',
      'Transport: Rp50.000, 25% dari total pengeluaran',
      '40%',
    ],
    { absent: ['4 transaksi periode ini.'] },
  );
  evidence.screenshot(device, 'm4-x5-laporan-bulan-n-setelah-restore.png');

  await switchReportMonth(device, 'Bulan sebelumnya', prevMonthLabel);
  const reportPrevRestored = await collectAll(device, evidence, 'm4-x5-laporan-bulan-n-1-setelah-restore', 14);
  checkPresent(
    checks,
    'M4-X5e',
    `Laporan bulan N-1 kembali kosong setelah tanggal dikembalikan ke bulan N`,
    reportPrevRestored.strings,
    [
      `Laporan ${prevMonthLabel}`,
      `Belum ada transaksi pemasukan atau pengeluaran pada ${prevMonthLabel}.`,
    ],
    { absent: [`Makan: ${AMOUNT_TEXT}`] },
  );
  evidence.screenshot(device, 'm4-x5-laporan-bulan-n-1-setelah-restore.png');
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-X5');

  // -------------------------------------------------------------------------
  // Native smoke harness (/smoke)
  // -------------------------------------------------------------------------
  openRoute(device, EXPO_URL, '/smoke');
  await waitFor(device, { text: 'Smoke test core (dev)' }, {
    timeout: 20000,
    label: 'layar Smoke test core (dev)',
  });
  await sleep(1200);
  // Ringkasan hasil berada di bawah kartu "Komponen dasar (dev)"; gulir sampai teks hasil terlihat.
  let smokeSummaryFound = false;
  for (let i = 0; i <= 20; i += 1) {
    const strings = await dumpStrings(device);
    if (strings.some((value) => value.includes('PASS, 0 FAIL dari 14 pemeriksaan'))) {
      smokeSummaryFound = true;
      break;
    }
    await scrollDown(device);
  }
  if (!smokeSummaryFound) {
    throw new Error('Hasil smoke test core (14 PASS, 0 FAIL) tidak ditemukan di layar /smoke');
  }
  const smokeCollected = await collectAll(device, evidence, 'm4-smoke-core', 25);
  checkPresent(
    checks,
    'M4-SMOKE',
    'Native smoke harness 14/14 PASS, Hermes true (99), Timezone Asia/Jakarta',
    smokeCollected.strings,
    [
      'Smoke test core (dev)',
      'Ringkasan',
      '14 PASS, 0 FAIL dari 14 pemeriksaan',
      'Runtime',
      'Hermes: true (99)',
      'Timezone: Asia/Jakarta',
    ],
  );
  evidence.screenshot(device, 'm4-smoke-core.png');
  await captureRuntimeSegment(device, evidence, logcatStart, 'setelah-SMOKE');
}

async function findWithScrollSafe(device, selector, maxScrolls = 12) {
  await scrollToTop(device, { maxScrolls: 25 });
  for (let i = 0; i <= maxScrolls; i += 1) {
    const node = find(device.dumpHierarchy().nodes, selector);
    if (node) return node;
    const screen = device.getScreen();
    const x = Math.round(screen.width / 2);
    device.swipe(x, Math.round(screen.height * 0.72), x, Math.round(screen.height * 0.22), 300);
    await sleep(700);
  }
  return null;
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'm4-crossmonth',
    command: process.argv.join(' '),
  });
  try {
    const info = device.deviceInfo();
    const evidence = createEvidence('m4-crossmonth', { deviceType: info.deviceType });
    const checks = createCheckList();
    const logcatStart = device.logcatNow();

    console.log('=== PHASE 6B M4 CROSS-MONTH E2E (REP-06 / QA-13-CROSSMONTH) ===');
    console.log(`Run ID : ${evidence.runId}`);
    console.log(`Git    : ${evidence.gitHead} (dirty=${evidence.git.dirty}, diffSha256=${evidence.git.diffSha256.slice(0, 16)}...)`);
    console.log(`Device : ${info.deviceType} | ${info.manufacturer} ${info.model}, Android ${info.androidRelease} (SDK ${info.sdk}), ABI ${info.abi}, ${info.resolution} @ ${info.density} dpi`);
    console.log(`Serial : ${device.serial}`);
    console.log(`Expo   : ${EXPO_URL}`);
    console.log(`Bulan  : berjalan=${currentMonthLabel}; sebelumnya=${prevMonthLabel}`);

    let failure = null;
    try {
      await scenarioCrossMonth({ device, evidence, checks, info, logcatStart });
    } catch (error) {
      failure = error;
      console.error(`FLOW_ERROR: ${error?.stack || error}`);
    }

    const pid = device.getPid();
    const logcat = captureLogcat(device, evidence, 'm4-crossmonth-logcat.txt', logcatStart, pid);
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
      flow: 'm4-crossmonth',
      runId: evidence.runId,
      deviceType: info.deviceType,
      emulator: info.emulator,
      gitHead: evidence.gitHead,
      git: evidence.git,
      startedAt,
      finishedAt,
      expoUrl: EXPO_URL,
      device: info,
      period: {
        current: `${currentYear}-${String(currentMonthIndex + 1).padStart(2, '0')}`,
        previous: `${prevMonthDate.getFullYear()}-${String(prevMonthDate.getMonth() + 1).padStart(2, '0')}`,
      },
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
    const reportName = `m4-crossmonth-${evidence.runId}.json`;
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
  console.error('M4_E2E_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
