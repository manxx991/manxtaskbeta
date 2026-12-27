#!/usr/bin/env node
// Automated physical Android QA untuk Phase 6A M4C.2 (Budget & Financial Analytics).
// Memakai ADB Wireless + Expo Go; hanya modul bawaan Node.js.
//
// Jalankan:
//   node mobile/e2e/flows/m4c-chart.mjs --suite=fixture
//   node mobile/e2e/flows/m4c-chart.mjs --suite=theme
//   node mobile/e2e/flows/m4c-chart.mjs --suite=archive
//   node mobile/e2e/flows/m4c-chart.mjs --suite=rename
//   node mobile/e2e/flows/m4c-chart.mjs --suite=font --scale=1.3
//   node mobile/e2e/flows/m4c-chart.mjs --suite=many-categories
//   node mobile/e2e/flows/m4c-chart.mjs --suite=many-transactions
//   node mobile/e2e/flows/m4c-chart.mjs --suite=long
//   node mobile/e2e/flows/m4c-chart.mjs --suite=density
//   node mobile/e2e/flows/m4c-chart.mjs --suite=all
//
// Suite:
// - fixture : reset + muat fixture grafik M4C + 13 item QA (kecuali arsip/rename/font/many/long)
//              + screenshot laporan November (dark/system).
// - theme   : screenshot Light mode dan Dark mode + pulihkan tema sistem.
// - archive : QA-11 (kategori arsip tetap tampil di laporan historis).
// - rename  : QA-12 (rename kategori tercermin di laporan).
// - font    : font scale 1.3 / 1.6 / 2.0 (opsional --scale=1.3|1.6|2.0; lalu pulihkan).
// - many-categories   : 7 kategori pengeluaran tambahan + fixture.
// - many-transactions : lanjutan (tanpa reset) 7 transaksi + verifikasi donut 7 segmen.
// - long    : nominal maksimum Rp1.000.000.000.000 (MAX_AMOUNT_MINOR).
// - density : uji lebar 360 dp (density 320) lalu pulihkan density awal.

import { createDevice, DEFAULT_EXPO_URL } from '../adb/device.mjs';
import { acquireDeviceLock } from '../adb/deviceLock.mjs';
import {
  allStrings,
  find,
  findForbiddenStrings,
  findOutOfBounds,
  hasExactString,
  hasSubstring,
  stringsOfNodes,
  textFollowedBy,
} from '../adb/selectors.mjs';
import { createCheckList, summarize } from '../adb/assertions.mjs';
import { createEvidence } from '../adb/evidence.mjs';
import {
  bringIntoView,
  clearText,
  collectScroll,
  findWithScroll,
  hideKeyboard,
  openRoute,
  scrollDown,
  scrollToTop,
  scrollUpPx,
  sleep,
  snapshotHasOrdered,
  tapSelector,
  typeText,
  waitFor,
  waitForNodes,
} from '../adb/actions.mjs';
import { captureLogcat } from '../adb/logs.mjs';
import { resetAppToBeranda } from '../adb/appSession.mjs';

const EXPO_URL = process.env.EXPO_URL || DEFAULT_EXPO_URL;
const ARG_SUITE = process.argv.find((arg) => arg.startsWith('--suite='))?.split('=')[1];
const ARG_SCALE = process.argv.find((arg) => arg.startsWith('--scale='))?.split('=')[1];
const SUITE = ARG_SUITE || process.env.E2E_SUITE || 'all';
const MAX_AMOUNT_MINOR = 1_000_000_000_000;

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

function monthLabel(period) {
  const [year, month] = period.split('-').map(Number);
  return `${MONTH_NAMES[month - 1]} ${year}`;
}

function shiftMonth(period, delta) {
  const [year, month] = period.split('-').map(Number);
  const date = new Date(year, month - 1 + delta, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
}

function checkPresent(
  checks,
  id,
  name,
  strings,
  { exact = [], substrings = [], evidence = [] } = {},
) {
  return checks.check(
    id,
    name,
    { expected: [...exact, ...substrings].join(' | '), evidence },
    () => {
      const missing = [];
      for (const item of exact) {
        if (!hasExactString(strings, item)) missing.push(`exact:${item}`);
      }
      for (const item of substrings) {
        if (!hasSubstring(strings, item)) missing.push(`substring:${item}`);
      }
      return {
        pass: missing.length === 0,
        actual:
          missing.length === 0
            ? `Semua ${exact.length + substrings.length} teks ditemukan`
            : `${missing.length} teks hilang: ${missing.join(' ; ')}`,
      };
    },
  );
}

function checkAbsent(checks, id, name, strings, forbidden, evidence = []) {
  return checks.check(
    id,
    name,
    { expected: `Tidak ada teks: ${forbidden.join(', ')}`, evidence },
    () => {
      const found = forbidden.filter((item) => hasSubstring(strings, item));
      return {
        pass: found.length === 0,
        actual: found.length === 0 ? 'Tidak ditemukan' : `Ditemukan: ${found.join(', ')}`,
      };
    },
  );
}

function checkFollowed(checks, id, name, snapshots, label, expected, evidence = []) {
  return checks.check(
    id,
    name,
    { expected: `"${label}" diikuti "${expected}"`, evidence },
    () => {
      const pass = snapshots.some((snap) => textFollowedBy(snap.nodes, label, expected));
      return {
        pass,
        actual: pass
          ? `Ditemukan: ${label} -> ${expected}`
          : `Tidak ditemukan pasangan ${label} -> ${expected}`,
      };
    },
  );
}

function checkOrdered(checks, id, name, snapshots, sequence, evidence = []) {
  return checks.check(
    id,
    name,
    { expected: `Urutan: ${sequence.join(' -> ')}`, evidence },
    () => {
      const pass = snapshotHasOrdered(snapshots, sequence);
      return {
        pass,
        actual: pass ? 'Urutan ditemukan dalam satu snapshot' : 'Urutan tidak ditemukan',
      };
    },
  );
}

function checkNoOverflow(checks, id, name, snapshots, screenWidth, evidence = []) {
  return checks.check(
    id,
    name,
    { expected: `Semua bounds node dalam 0..${screenWidth} px`, evidence },
    () => {
      const offenders = [];
      for (const snap of snapshots) {
        for (const node of findOutOfBounds(snap.nodes, screenWidth)) {
          offenders.push(
            `${node.text || node.contentDesc || node.className} ${JSON.stringify(node.bounds)}`,
          );
        }
      }
      return {
        pass: offenders.length === 0,
        actual:
          offenders.length === 0
            ? `Semua node ${snapshots.length} snapshot dalam lebar layar ${screenWidth} px`
            : `${offenders.length} node keluar batas: ${offenders.slice(0, 5).join(' ; ')}`,
      };
    },
  );
}

async function resetApp(device) {
  await resetAppToBeranda(device, EXPO_URL);
}

async function loadFixtureViaUi(device, evidence) {
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { textIncludes: 'Tema aktif' }, { timeout: 15000, label: 'Pengaturan' });
  await tapSelector(
    device,
    { desc: 'Muat fixture grafik M4C (dev)' },
    { direction: 'down', maxScrolls: 16, label: 'tombol Muat fixture grafik M4C (dev)' },
  );
  await waitFor(device, { text: 'MUAT FIXTURE GRAFIK' }, { timeout: 8000, label: 'dialog fixture' });
  await tapSelector(
    device,
    { text: 'MUAT FIXTURE GRAFIK' },
    { direction: 'none', settle: 500, label: 'tombol MUAT FIXTURE GRAFIK' },
  );
  await sleep(250);
  const snackStrings = [];
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const snackDump = evidence.hierarchy(device, 'fixture-snackbar.xml');
    const strings = allStrings(snackDump.nodes);
    snackStrings.push(...strings);
    if (strings.some((value) => value.includes('Fixture grafik M4C dimuat'))) break;
    await sleep(300);
  }
  await sleep(1200);
  return snackStrings;
}

async function openReport(device, period) {
  openRoute(device, EXPO_URL, `/report?period=${period}`);
  await waitFor(device, { textIncludes: `Periode laporan: ${monthLabel(period)}` }, {
    timeout: 15000,
    label: `Laporan ${monthLabel(period)}`,
  });
  await sleep(500);
}

async function collectReportFromTop(device, evidence, prefix, maxScrolls = 10) {
  await scrollToTop(device);
  return collectScroll(device, evidence, { prefix, maxScrolls });
}

async function captureReportScreens(device, evidence, prefix) {
  await scrollToTop(device);
  await sleep(300);
  const shots = {};
  shots.top = evidence.screenshot(device, `${prefix}-top.png`);
  await findWithScroll(device, { text: 'Batas anggaran' }, { direction: 'down', maxScrolls: 4 });
  shots.budget = evidence.screenshot(device, `${prefix}-budget.png`);
  await findWithScroll(device, { descIncludes: 'Grafik batang pemasukan dan pengeluaran' }, {
    direction: 'down',
    maxScrolls: 6,
  });
  shots.chart = evidence.screenshot(device, `${prefix}-chart.png`);
  await findWithScroll(device, { descIncludes: 'Donut distribusi pengeluaran' }, {
    direction: 'down',
    maxScrolls: 6,
  });
  shots.donut = evidence.screenshot(device, `${prefix}-donut.png`);
  await findWithScroll(device, { textIncludes: 'Diagnostik dev: donut' }, {
    direction: 'down',
    maxScrolls: 3,
  });
  shots.total = evidence.screenshot(device, `${prefix}-total.png`);
  return shots;
}

async function setThemePreference(device, label, expectedLinePart) {
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 15000, label: 'Pengaturan' });
  await scrollToTop(device);
  await waitFor(device, { textIncludes: 'Tema aktif' }, { timeout: 10000, label: 'Tema aktif' });
  await tapSelector(device, { desc: label }, { direction: 'none', label: `tema ${label}`, settle: 600 });
  await sleep(600);
  const themeLine =
    stringsOfNodes(device.dumpHierarchy().nodes).find((value) => value.startsWith('Tema aktif')) || '';
  return { themeLine, pass: themeLine.includes(expectedLinePart) };
}

async function archiveCategory(device, name) {
  openRoute(device, EXPO_URL, '/categories');
  await waitFor(device, { text: 'Kelola kategori' }, { timeout: 15000, label: 'Kelola kategori' });
  await tapSelector(device, { desc: `${name}, buka detail` }, {
    direction: 'down',
    maxScrolls: 8,
    label: `kategori ${name}`,
  });
  await waitFor(device, { text: 'Edit kategori' }, { timeout: 10000, label: 'Edit kategori' });
  await tapSelector(device, { desc: 'Arsipkan' }, {
    direction: 'down',
    maxScrolls: 5,
    label: 'tombol Arsipkan',
    settle: 700,
  });
  // Verifikasi state persisten di form (snackbar hanya tampil 3,2 detik dan rawan terlewat
  // oleh dump uiautomator yang lambat).
  await waitFor(device, { desc: 'Pulihkan dari arsip' }, {
    timeout: 10000,
    label: 'tombol Pulihkan dari arsip setelah arsip',
  });
  await sleep(500);
}

async function renameCategory(device, oldName, newName) {
  openRoute(device, EXPO_URL, '/categories');
  await waitFor(device, { text: 'Kelola kategori' }, { timeout: 15000, label: 'Kelola kategori' });
  await tapSelector(device, { desc: `${oldName}, buka detail` }, {
    direction: 'down',
    maxScrolls: 8,
    label: `kategori ${oldName}`,
  });
  await waitFor(device, { text: 'Edit kategori' }, { timeout: 10000, label: 'Edit kategori' });
  const edit = find(device.dumpHierarchy().nodes, { desc: 'Nama kategori' });
  if (!edit) throw new Error('Input Nama kategori tidak ditemukan');
  device.tapXY(edit.bounds.centerX, edit.bounds.centerY);
  await sleep(500);
  await clearText(device, 12);
  await typeText(device, newName);
  const typed = find(device.dumpHierarchy().nodes, { desc: 'Nama kategori' });
  await hideKeyboard(device);
  await tapSelector(device, { desc: 'Simpan perubahan' }, {
    direction: 'down',
    maxScrolls: 4,
    label: 'tombol Simpan perubahan',
    settle: 700,
  });
  // Verifikasi state persisten di daftar kategori (snackbar hanya tampil 3,2 detik dan
  // dapat terlewat oleh dump uiautomator yang lambat).
  await sleep(600);
  let renamedRow = find(device.dumpHierarchy().nodes, { desc: `${newName}, buka detail` });
  if (!renamedRow) {
    await scrollToTop(device, { maxScrolls: 20 });
    renamedRow = await findWithScroll(
      device,
      { desc: `${newName}, buka detail` },
      { direction: 'down', maxScrolls: 20 },
    );
  }
  if (!renamedRow) {
    throw new Error(`Baris kategori "${newName}" tidak ditemukan setelah simpan`);
  }
  await sleep(300);
  return typed?.text ?? '';
}

async function createCategory(device, name) {
  await tapSelector(device, { desc: 'Tambah kategori' }, {
    direction: 'none',
    label: 'tombol Tambah kategori',
    settle: 700,
  });
  const formNodes = await waitForNodes(device, { desc: 'Nama kategori' }, {
    timeout: 10000,
    label: 'form kategori',
  });
  const edit = find(formNodes, { desc: 'Nama kategori' });
  if (!edit) throw new Error('Input Nama kategori tidak ditemukan');
  device.tapXY(edit.bounds.centerX, edit.bounds.centerY);
  await sleep(400);
  await typeText(device, name);
  await hideKeyboard(device);
  await tapSelector(device, { desc: 'Simpan kategori' }, {
    direction: 'down',
    maxScrolls: 3,
    label: 'tombol Simpan kategori',
    settle: 600,
  });
  await waitFor(device, { textIncludes: 'Kategori tersimpan di perangkat ini' }, {
    timeout: 8000,
    label: 'snackbar Kategori tersimpan',
  });
  await sleep(900);
}

async function createTransaction(device, { type, amount, categoryName }) {
  openRoute(device, EXPO_URL, '/new/transaction');
  if (type === 'income') {
    await waitFor(device, { desc: 'Nominal (IDR)' }, { timeout: 12000, label: 'form transaksi' });
    await tapSelector(device, { desc: 'Pemasukan' }, {
      direction: 'none',
      label: 'chip Pemasukan',
      settle: 400,
    });
  }
  const formNodes = await waitForNodes(device, { desc: 'Nominal (IDR)' }, {
    timeout: 12000,
    label: 'form transaksi',
  });
  const amountField = find(formNodes, { desc: 'Nominal (IDR)' });
  if (!amountField) throw new Error('Input Nominal (IDR) tidak ditemukan');
  device.tapXY(amountField.bounds.centerX, amountField.bounds.centerY);
  await sleep(400);
  await typeText(device, String(amount));
  await hideKeyboard(device);
  await tapSelector(device, { descIncludes: 'Kategori:' }, {
    direction: 'down',
    maxScrolls: 3,
    label: 'field Kategori',
  });
  await waitFor(device, { desc: 'Pilih kategori' }, { timeout: 8000, label: 'sheet Pilih kategori' });
  await tapSelector(device, { desc: categoryName }, {
    direction: 'down',
    maxScrolls: 6,
    label: `opsi kategori ${categoryName}`,
  });
  // Setelah sheet kategori tertutup, keyboard dapat muncul kembali dan menutupi field Kategori;
  // tutup dulu sebelum memverifikasi.
  await sleep(600);
  await hideKeyboard(device);
  await waitFor(device, { desc: `Kategori: ${categoryName}` }, {
    timeout: 8000,
    label: `kategori terpilih ${categoryName}`,
  });
  await hideKeyboard(device);
  await tapSelector(device, { desc: 'Simpan transaksi' }, {
    direction: 'down',
    maxScrolls: 3,
    label: 'tombol Simpan transaksi',
    settle: 600,
  });
  await waitFor(device, { textIncludes: 'Transaksi tersimpan di perangkat ini' }, {
    timeout: 8000,
    label: 'snackbar Transaksi tersimpan',
  });
  await sleep(900);
}

// ---------------------------------------------------------------------------
// Suite 1: fixture, 13 pending QA, visual dark/light, archive/rename
// ---------------------------------------------------------------------------
async function runFixtureSuite({ device, evidence, checks, info, currentPeriod, fixturePeriod }) {
  const fixtureLabel = monthLabel(fixturePeriod);
  await resetApp(device);

  const snackStrings = await loadFixtureViaUi(device, evidence);
  checkPresent(
    checks,
    'FX-01',
    'Fixture grafik M4C dimuat (snackbar menyebut periode)',
    snackStrings,
    {
      substrings: [
        `Fixture grafik M4C dimuat untuk ${fixtureLabel}`,
        '(10 entri + saldo awal)',
        `Buka Laporan bulanan lalu pilih ${fixtureLabel}`,
        'Semua bertanda Contoh.',
      ],
      evidence: ['.scratch/adb-qa/hierarchy/fixture-snackbar.xml'],
    },
  );

  // Layar Uang (tab Keuangan): saldo dan ringkasan bulan berjalan.
  openRoute(device, EXPO_URL, '/money');
  await waitFor(device, { text: 'Total saldo saat ini' }, { timeout: 15000, label: 'layar Keuangan' });
  await sleep(500);
  const moneyStrings = allStrings(device.dumpHierarchy().nodes);
  checkPresent(
    checks,
    'FX-02',
    'Dashboard Keuangan memakai fixture (saldo Cash/Cashless/total)',
    moneyStrings,
    {
      exact: ['Rp900.000', 'Cash Rp105.000', 'Cashless Rp795.000', 'Uang', 'Beranda'],
      substrings: ['Total saldo saat ini', 'Navigasi utama'],
    },
  );

  // Buka Laporan bulanan lewat tombol UI (Uang -> Laporan bulanan).
  await tapSelector(device, { desc: 'Laporan bulanan' }, {
    direction: 'down',
    maxScrolls: 6,
    label: 'tombol Laporan bulanan',
  });
  await waitFor(device, { text: `Laporan ${monthLabel(currentPeriod)}` }, {
    timeout: 15000,
    label: `Laporan ${monthLabel(currentPeriod)}`,
  });
  await sleep(500);

  // QA-05 + VR-07: periode kosong (bulan berjalan) sebelum pindah ke bulan fixture.
  const empty = await collectReportFromTop(device, evidence, 'report-dec-empty');
  const emptyStrings = empty.strings;
  checkPresent(checks, 'QA-05', 'Grafik periode kosong tidak crash (item #5)', emptyStrings, {
    exact: [
      `Laporan ${monthLabel(currentPeriod)}`,
      'Pemasukan periode',
      '+Rp0',
      'Pengeluaran periode',
      '-Rp0',
      'Selisih bersih (net cash flow)',
      `Belum ada transaksi pemasukan atau pengeluaran pada ${monthLabel(currentPeriod)}.`,
      `Anggaran ${monthLabel(currentPeriod)}`,
      'Belum ada anggaran',
      `Belum ada anggaran untuk ${monthLabel(currentPeriod)}. Anggaran berfungsi sebagai peringatan, bukan larangan mencatat pengeluaran.`,
      `Belum ada aktivitas pada ${monthLabel(currentPeriod)}`,
      'Grafik akan tampil setelah ada pemasukan atau pengeluaran pada periode ini.',
      'Belum ada pengeluaran',
      `Donut dan rincian kategori akan tampil setelah ada pengeluaran pada ${monthLabel(currentPeriod)}.`,
    ],
    evidence: empty.snapshots.map((s) => s.relativePath),
  });
  checkAbsent(checks, 'QA-13-EMPTY', 'Tidak ada NaN/Infinity pada periode kosong', emptyStrings, [
    'NaN',
    'Infinity',
  ]);

  // Screenshot empty chart: scroll ke empty state grafik lalu donut.
  await scrollToTop(device);
  await findWithScroll(device, { textIncludes: `Belum ada aktivitas pada ${monthLabel(currentPeriod)}` }, {
    direction: 'down',
    maxScrolls: 6,
  });
  const emptyChartShot = evidence.screenshot(device, 'report-dec-empty-chart.png');
  await findWithScroll(device, { text: 'Belum ada pengeluaran' }, { direction: 'down', maxScrolls: 4 });
  const emptyDonutShot = evidence.screenshot(device, 'report-dec-empty-donut.png');

  // Pindah ke bulan fixture lewat tombol "Bulan sebelumnya".
  await scrollToTop(device);
  await tapSelector(device, { desc: 'Bulan sebelumnya' }, {
    direction: 'down',
    maxScrolls: 4,
    label: 'tombol Bulan sebelumnya',
    settle: 800,
  });
  await waitFor(device, { text: `Laporan ${fixtureLabel}` }, {
    timeout: 15000,
    label: `Laporan ${fixtureLabel}`,
  });
  await sleep(500);

  // Kumpulkan seluruh teks laporan November.
  const report = await collectReportFromTop(device, evidence, 'report-nov');
  const strings = report.strings;
  const reportEvidence = report.snapshots.map((s) => s.relativePath);

  checkPresent(
    checks,
    'QA-01',
    'Grafik pemasukan sesuai transaksi aktual (item #1)',
    strings,
    {
      exact: [
        'Pemasukan periode',
        '+Rp500.000',
        'Pemasukan Rp500.000',
        '1–7 Nov: Pemasukan Rp500.000 • Pengeluaran Rp0',
      ],
      substrings: [
        'Grafik batang pemasukan dan pengeluaran November 2026 per minggu. Total pemasukan Rp500.000, total pengeluaran Rp100.000.',
        'Diagnostik dev: lebar plot ',
      ],
      evidence: reportEvidence,
    },
  );

  checkPresent(
    checks,
    'QA-02',
    'Grafik pengeluaran sesuai transaksi aktual (item #2)',
    strings,
    {
      exact: [
        'Pengeluaran periode',
        '-Rp100.000',
        'Pengeluaran Rp100.000',
        '8–14 Nov: Pemasukan Rp0 • Pengeluaran Rp50.000',
        '15–21 Nov: Pemasukan Rp0 • Pengeluaran Rp30.000',
        '22–28 Nov: Pemasukan Rp0 • Pengeluaran Rp20.000',
      ],
      evidence: reportEvidence,
    },
  );

  checkPresent(
    checks,
    'QA-03',
    'Pengelompokan grafik mingguan benar (item #3)',
    strings,
    {
      exact: [
        '1–7',
        '8–14',
        '15–21',
        '22–28',
        '29–30',
        '1–7 Nov: Pemasukan Rp500.000 • Pengeluaran Rp0',
        '8–14 Nov: Pemasukan Rp0 • Pengeluaran Rp50.000',
        '15–21 Nov: Pemasukan Rp0 • Pengeluaran Rp30.000',
        '22–28 Nov: Pemasukan Rp0 • Pengeluaran Rp20.000',
        '29–30 Nov: Pemasukan Rp0 • Pengeluaran Rp0',
      ],
      evidence: reportEvidence,
    },
  );

  checkPresent(checks, 'QA-04', 'Label grafik dapat dibaca (item #4)', strings, {
    exact: [
      'Rp500 rb',
      'Rp375 rb',
      'Rp250 rb',
      'Rp125 rb',
      'Rp0',
      'Tanggal dalam November 2026 (per minggu)',
      'Skala sumbu Y maksimum Rp500.000. Angka pasti per minggu:',
      'Periode November 2026 • Satuan Rupiah (IDR) • Grouped bar mingguan',
    ],
    evidence: reportEvidence,
  });

  checkPresent(checks, 'QA-06', 'Breakdown kategori tampil (item #6)', strings, {
    exact: [
      'Pengeluaran per kategori',
      'Periode November 2026 • Urut dari nominal terbesar',
      'Total pengeluaran',
      'Rp100.000',
      'Diagnostik dev: donut 220 dp, 3 segmen.',
      'Donut distribusi pengeluaran November 2026. Total Rp100.000. Makanan Rp50.000 (50%), Transportasi Rp30.000 (30%), Pendidikan Rp20.000 (20%).',
    ],
    evidence: reportEvidence,
  });

  checkPresent(checks, 'QA-07', 'Nominal masing-masing kategori benar (item #7)', strings, {
    exact: [
      'Makanan: Rp50.000, 50% dari total pengeluaran',
      'Transportasi: Rp30.000, 30% dari total pengeluaran',
      'Pendidikan: Rp20.000, 20% dari total pengeluaran',
    ],
    evidence: reportEvidence,
  });

  checkPresent(checks, 'QA-08', 'Persentase kategori benar (item #8)', strings, {
    exact: [
      '50% dari total pengeluaran',
      '30% dari total pengeluaran',
      '20% dari total pengeluaran',
    ],
    evidence: reportEvidence,
  });

  checkOrdered(
    checks,
    'QA-09',
    'Kategori diurutkan berdasarkan pengeluaran terbesar (item #9)',
    report.snapshots,
    [
      'Makanan: Rp50.000, 50% dari total pengeluaran',
      'Transportasi: Rp30.000, 30% dari total pengeluaran',
      'Pendidikan: Rp20.000, 20% dari total pengeluaran',
    ],
    reportEvidence,
  );

  checkPresent(checks, 'QA-10', 'Jumlah nominal kategori sesuai total pengeluaran (item #10)', strings, {
    exact: [
      'Total pengeluaran',
      'Rp100.000',
      'Pengeluaran periode',
      '-Rp100.000',
      '4 transaksi periode ini.',
    ],
    evidence: reportEvidence,
  });

  checkPresent(checks, 'EXP-01', 'Nilai anggaran & ringkasan fixture M4C.2', strings, {
    exact: [
      'Laporan November 2026',
      '+Rp400.000',
      'Selisih bersih (net cash flow)',
      'Anggaran November 2026',
      'Dalam anggaran',
      'Terpakai',
      '50%',
      'dari Rp200.000',
      'Persentase pemakaian anggaran 50%',
      'Pemakaian anggaran November 2026: 50%',
      'Batas anggaran',
      'Rp200.000',
      'Rp100.000',
      'Sisa anggaran',
      'Sisa anggaran Rp100.000 dengan 50% terpakai.',
      'Kelola anggaran',
    ],
    evidence: reportEvidence,
  });

  checkFollowed(checks, 'EXP-02', 'Baris ringkasan berpasangan label/nilai', report.snapshots, 'Pemasukan periode', '+Rp500.000', reportEvidence);
  checkFollowed(checks, 'EXP-02b', 'Baris pengeluaran berpasangan label/nilai', report.snapshots, 'Pengeluaran periode', '-Rp100.000', reportEvidence);
  checkFollowed(checks, 'EXP-02c', 'Baris selisih bersih berpasangan label/nilai', report.snapshots, 'Selisih bersih (net cash flow)', '+Rp400.000', reportEvidence);
  checkFollowed(checks, 'EXP-02d', 'Baris batas anggaran berpasangan label/nilai', report.snapshots, 'Batas anggaran', 'Rp200.000', reportEvidence);
  checkFollowed(checks, 'EXP-02e', 'Baris terpakai berpasangan label/nilai', report.snapshots, 'Terpakai', 'Rp100.000', reportEvidence);
  checkFollowed(checks, 'EXP-02f', 'Baris sisa anggaran berpasangan label/nilai', report.snapshots, 'Sisa anggaran', 'Rp100.000', reportEvidence);

  checkAbsent(checks, 'QA-13', 'Grafik tidak menampilkan NaN atau Infinity (item #13)', strings, [
    'NaN',
    'Infinity',
  ], reportEvidence);

  // Id komponen chart ada di hierarchy (resource-id).
  checks.check(
    'EXP-03',
    'Komponen chart terpasang (testID financial-trend-chart & category-breakdown-chart)',
    { expected: 'resource-id financial-trend-chart dan category-breakdown-chart ditemukan', evidence: reportEvidence },
    () => {
      const ids = new Set(report.snapshots.flatMap((snap) => snap.nodes.map((node) => node.resourceId)));
      const required = ['financial-trend-chart', 'category-breakdown-chart'];
      const missing = required.filter((id) => !ids.has(id));
      return {
        pass: missing.length === 0,
        actual:
          missing.length === 0
            ? `resource-id ditemukan: ${required.join(', ')}`
            : `resource-id hilang: ${missing.join(', ')}`,
      };
    },
  );

  // Screenshot laporan November (dark/system) dan visual checks.
  const darkShots = await captureReportScreens(device, evidence, 'report-nov');
  checks.visual('VR-01', 'Grouped vertical bar chart (visual)', {
    expected: 'Bar vertikal berpasangan dua per minggu (hijau pemasukan, biru pengeluaran), sumbu Y Rupiah, grid lines, legend, daftar nominal',
    evidence: [darkShots.chart.relativePath],
  });
  checks.visual('VR-02', 'Donut chart (visual)', {
    expected: 'Donut 220 dp, total Rp100.000 di tengah, 3 segmen proporsi 50/30/20, legenda warna/nama/nominal/persentase di bawah',
    evidence: [darkShots.donut.relativePath],
  });
  checks.visual('VR-09', 'Scroll sampai bawah (visual)', {
    expected: 'Semua kartu laporan dapat dicapai sampai bawah tanpa elemen tertutup',
    evidence: [darkShots.total.relativePath],
  });

  // Overflow check laporan November.
  checkNoOverflow(
    checks,
    'VR-10-BOUNDS',
    'Tidak ada node keluar lebar layar pada laporan November',
    report.snapshots,
    info.screen.width,
    reportEvidence,
  );

  return { emptyChartShot, emptyDonutShot, darkShots };
}

// ---------------------------------------------------------------------------
// Suite 1b: light/dark theme screenshots
// ---------------------------------------------------------------------------
async function runThemeSuite({ device, evidence, checks, fixturePeriod }) {
  await resetApp(device);
  await loadFixtureViaUi(device, evidence);

  // Light mode
  const lightTheme = await setThemePreference(device, 'Terang', 'Tema aktif: light (preferensi: light)');
  checks.check(
    'VR-03-THEME',
    'Tema Light terpasang',
    { expected: 'Tema aktif: light (preferensi: light)' },
    () => ({ pass: lightTheme.pass, actual: lightTheme.themeLine }),
  );
  await openReport(device, fixturePeriod);
  const lightStrings = allStrings(device.dumpHierarchy().nodes);
  checkPresent(checks, 'VR-03-TEXT', 'Teks laporan tetap terbaca pada Light mode', lightStrings, {
    exact: ['Laporan November 2026', '+Rp500.000'],
  });
  const lightShots = await captureReportScreens(device, evidence, 'report-nov-light');
  checks.visual('VR-03', 'Light mode (visual)', {
    expected: 'Latar putih, teks gelap, bar hijau #166534 dan biru #2563EB, track donut #CBD5E1, label sumbu terbaca',
    evidence: [
      lightShots.top.relativePath,
      lightShots.budget.relativePath,
      lightShots.chart.relativePath,
      lightShots.donut.relativePath,
    ],
  });

  // Dark mode
  const darkTheme = await setThemePreference(device, 'Gelap', 'Tema aktif: dark (preferensi: dark)');
  checks.check(
    'VR-04-THEME',
    'Tema Dark terpasang',
    { expected: 'Tema aktif: dark (preferensi: dark)' },
    () => ({ pass: darkTheme.pass, actual: darkTheme.themeLine }),
  );
  await openReport(device, fixturePeriod);
  const darkThemeStrings = allStrings(device.dumpHierarchy().nodes);
  checkPresent(checks, 'VR-04-TEXT', 'Teks laporan tetap terbaca pada Dark mode', darkThemeStrings, {
    exact: ['Laporan November 2026', '+Rp500.000'],
  });
  const darkModeShots = await captureReportScreens(device, evidence, 'report-nov-dark');
  checks.visual('VR-04', 'Dark mode (visual)', {
    expected: 'Latar navy, kartu lebih terang, bar hijau #86EFAC dan biru #60A5FA, track donut #26344D, teks kontras',
    evidence: [
      darkModeShots.top.relativePath,
      darkModeShots.budget.relativePath,
      darkModeShots.chart.relativePath,
      darkModeShots.donut.relativePath,
    ],
  });

  // Pulihkan tema awal (system)
  const systemTheme = await setThemePreference(device, 'Ikuti sistem', 'preferensi: system');
  checks.check(
    'VR-THEME-RESTORE',
    'Tema dikembalikan ke preferensi sistem',
    { expected: 'Tema aktif ... preferensi: system' },
    () => ({ pass: systemTheme.pass, actual: systemTheme.themeLine }),
  );
}

// ---------------------------------------------------------------------------
// Suite 1c: kategori arsip (QA-11)
// ---------------------------------------------------------------------------
async function runArchiveSuite({ device, evidence, checks, fixturePeriod }) {
  await resetApp(device);
  await loadFixtureViaUi(device, evidence);
  await archiveCategory(device, 'Pendidikan');
  await openReport(device, fixturePeriod);
  const archived = await collectReportFromTop(device, evidence, 'report-nov-archived');
  checkPresent(checks, 'QA-11', 'Kategori arsip tetap muncul pada laporan historis (item #11)', archived.strings, {
    exact: [
      'Pendidikan (diarsipkan): Rp20.000, 20% dari total pengeluaran',
      'Donut distribusi pengeluaran November 2026. Total Rp100.000. Makanan Rp50.000 (50%), Transportasi Rp30.000 (30%), Pendidikan (diarsipkan) Rp20.000 (20%).',
      'Diagnostik dev: donut 220 dp, 3 segmen.',
    ],
    evidence: archived.snapshots.map((s) => s.relativePath),
  });
  await findWithScroll(device, { descIncludes: 'Donut distribusi pengeluaran' }, { direction: 'down', maxScrolls: 6 });
  const archivedShot = evidence.screenshot(device, 'report-nov-archived-donut.png');
  checks.visual('VR-QA11', 'Tampilan kategori arsip pada laporan (visual)', {
    expected: 'Legenda menampilkan "Pendidikan (diarsipkan)", Rp20.000, 20%; donut tetap 3 segmen',
    evidence: [archivedShot.relativePath],
  });
}

// ---------------------------------------------------------------------------
// Suite 1d: rename kategori (QA-12)
// ---------------------------------------------------------------------------
async function runRenameSuite({ device, evidence, checks, fixturePeriod }) {
  await resetApp(device);
  await loadFixtureViaUi(device, evidence);
  const typedName = await renameCategory(device, 'Makanan', 'Makanan & Minuman');
  checks.check(
    'QA-12-INPUT',
    'Nama kategori baru terketik di form',
    { expected: 'Makanan & Minuman' },
    () => ({ pass: typedName === 'Makanan & Minuman', actual: typedName || '(kosong)' }),
  );
  await openReport(device, fixturePeriod);
  const renamed = await collectReportFromTop(device, evidence, 'report-nov-renamed');
  checkPresent(checks, 'QA-12', 'Perubahan nama kategori tercermin pada laporan (item #12)', renamed.strings, {
    exact: [
      'Makanan & Minuman: Rp50.000, 50% dari total pengeluaran',
      'Donut distribusi pengeluaran November 2026. Total Rp100.000. Makanan & Minuman Rp50.000 (50%), Transportasi Rp30.000 (30%), Pendidikan Rp20.000 (20%).',
      'Diagnostik dev: donut 220 dp, 3 segmen.',
    ],
    evidence: renamed.snapshots.map((s) => s.relativePath),
  });
  await findWithScroll(device, { descIncludes: 'Donut distribusi pengeluaran' }, { direction: 'down', maxScrolls: 6 });
  const renamedShot = evidence.screenshot(device, 'report-nov-renamed-donut.png');
  checks.visual('VR-QA12', 'Tampilan kategori yang di-rename pada laporan (visual)', {
    expected: 'Legenda menampilkan "Makanan & Minuman", Rp50.000, 50%; donut tetap 3 segmen',
    evidence: [renamedShot.relativePath],
  });
}

// ---------------------------------------------------------------------------
// Suite 2: font scaling 1.3 / 1.6 / 2.0
// ---------------------------------------------------------------------------
async function runFontSuite({ device, evidence, checks, info, initialFontScale, fixturePeriod }) {
  const allScales = [
    { value: '1.3', tag: '130' },
    { value: '1.6', tag: '160' },
    { value: '2.0', tag: '200' },
  ];
  const scales = ARG_SCALE
    ? allScales.filter((scale) => scale.value === ARG_SCALE || scale.tag === ARG_SCALE)
    : allScales;
  if (scales.length === 0) throw new Error(`Font scale tidak dikenal: ${ARG_SCALE}`);

  for (const scale of scales) {
    device.setFontScale(scale.value);
    await sleep(3000);
    await waitFor(device, { desc: 'Beranda' }, {
      timeout: 90000,
      label: `Beranda setelah font_scale ${scale.value}`,
    });
    const actualScale = device.getFontScale();
    checks.check(
      `VR-05-SCALE-${scale.tag}`,
      `Font scale ${scale.value} aktif`,
      { expected: `settings get system font_scale = ${scale.value}` },
      () => ({ pass: actualScale === scale.value, actual: actualScale }),
    );

    await loadFixtureViaUi(device, evidence);
    await openReport(device, fixturePeriod);
    const collected = await collectReportFromTop(device, evidence, `font-${scale.tag}-report`, 16);

    checkPresent(
      checks,
      `VR-05-TEXT-${scale.tag}`,
      `Laporan November tetap lengkap pada font scale ${scale.value}`,
      collected.strings,
      {
        exact: [
          'Laporan November 2026',
          'Pemasukan periode',
          '+Rp500.000',
          'Pengeluaran periode',
          '-Rp100.000',
          'Anggaran November 2026',
          '50%',
          'Rp500 rb',
          'Rp250 rb',
          'Rp0',
          'Makanan: Rp50.000, 50% dari total pengeluaran',
          'Diagnostik dev: donut 220 dp, 3 segmen.',
        ],
        evidence: collected.snapshots.map((s) => s.relativePath),
      },
    );
    checkAbsent(checks, `VR-05-TICKS-${scale.tag}`, `Tick sumbu Y berkurang jadi 3 saat fontScale > 1 (${scale.value})`, collected.strings, [
      'Rp375 rb',
      'Rp125 rb',
    ]);

    // Screenshot: top, chart (judul + area plot), donut.
    await scrollToTop(device, { maxScrolls: 24 });
    await sleep(300);
    const topShot = evidence.screenshot(device, `font-${scale.tag}-top.png`);
    await bringIntoView(device, { text: 'Grafik aktivitas keuangan' }, { targetTop: 380 });
    const chartShot = evidence.screenshot(device, `font-${scale.tag}-chart.png`);
    await bringIntoView(device, { descIncludes: 'Donut distribusi pengeluaran' }, {
      targetTop: 420,
      expectedHeightPx: Math.round((220 * info.screen.density) / 160),
    });
    const donutShot = evidence.screenshot(device, `font-${scale.tag}-donut.png`);

    checkNoOverflow(
      checks,
      `VR-05-BOUNDS-${scale.tag}`,
      `Tidak ada overflow horizontal pada font scale ${scale.value}`,
      collected.snapshots,
      info.screen.width,
      [topShot.relativePath, chartShot.relativePath, donutShot.relativePath],
    );

    checks.visual(`VR-05-${scale.tag}`, `Font scaling ${scale.value} (visual)`, {
      expected: 'Label membungkus tanpa terpotong/overflow, sumbu Y 3 tick, tombol tetap dapat dicapai',
      evidence: [topShot.relativePath, chartShot.relativePath, donutShot.relativePath],
    });
  }

  // Pulihkan font scale awal.
  device.setFontScale(initialFontScale);
  await sleep(3000);
  await waitFor(device, { desc: 'Beranda' }, {
    timeout: 90000,
    label: `Beranda setelah font_scale dipulihkan ke ${initialFontScale}`,
  });
  const restored = device.getFontScale();
  checks.check(
    'VR-05-RESTORE',
    'Font scale dipulihkan ke pengaturan awal',
    { expected: `font_scale = ${initialFontScale}` },
    () => ({ pass: restored === initialFontScale, actual: restored }),
  );
}

// ---------------------------------------------------------------------------
// Suite 3: banyak kategori (7+) - dipisah agar setiap run < 5 menit
// ---------------------------------------------------------------------------
const MANY_CATEGORY_NAMES = ['Uji A', 'Uji B', 'Uji C', 'Uji D', 'Uji E', 'Uji F', 'Uji G'];

async function runManyCategoriesSuite({ device, evidence, checks }) {
  await resetApp(device);
  await loadFixtureViaUi(device, evidence);

  openRoute(device, EXPO_URL, '/categories');
  await waitFor(device, { text: 'Kelola kategori' }, { timeout: 15000, label: 'Kelola kategori' });
  for (const name of MANY_CATEGORY_NAMES) {
    await createCategory(device, name);
  }
  await scrollToTop(device);
  const categoriesCollected = await collectScroll(device, evidence, {
    prefix: 'many-categories-list',
    maxScrolls: 6,
  });
  checkPresent(
    checks,
    'VR-08-CATEGORIES',
    '7 kategori pengeluaran tambahan tersimpan',
    categoriesCollected.strings,
    {
      exact: MANY_CATEGORY_NAMES.map((name) => `${name}, buka detail`),
      evidence: categoriesCollected.snapshots.map((s) => s.relativePath),
    },
  );
}

async function runManyTransactionsSuite({ device, evidence, checks, info, currentPeriod }) {
  for (const name of MANY_CATEGORY_NAMES) {
    await createTransaction(device, { type: 'expense', amount: 10000, categoryName: name });
  }

  await openReport(device, currentPeriod);
  const report = await collectReportFromTop(device, evidence, 'many-categories-report');
  const strings = report.strings;
  checkPresent(checks, 'VR-08-TOTAL', 'Total 7 kategori = Rp70.000 dan 7 segmen donut', strings, {
    exact: [
      'Total pengeluaran',
      'Rp70.000',
      '-Rp70.000',
      'Diagnostik dev: donut 220 dp, 7 segmen.',
    ],
    evidence: report.snapshots.map((s) => s.relativePath),
  });
  checkPresent(checks, 'VR-08-LEGEND', 'Semua 7 kategori muncul di legenda donut', strings, {
    exact: MANY_CATEGORY_NAMES.map((name) => `${name}: Rp10.000, 14,29% dari total pengeluaran`),
    evidence: report.snapshots.map((s) => s.relativePath),
  });
  checkAbsent(checks, 'VR-08-NAN', 'Tidak ada NaN/Infinity pada uji banyak kategori', strings, [
    'NaN',
    'Infinity',
  ]);
  checkNoOverflow(
    checks,
    'VR-08-BOUNDS',
    'Tidak ada overflow horizontal pada uji banyak kategori',
    report.snapshots,
    info.screen.width,
    report.snapshots.map((s) => s.relativePath),
  );

  await scrollToTop(device);
  await sleep(300);
  const topShot = evidence.screenshot(device, 'many-categories-top.png');
  await findWithScroll(device, { descIncludes: 'Grafik batang pemasukan dan pengeluaran' }, {
    direction: 'down',
    maxScrolls: 8,
  });
  await scrollUpPx(device, 220);
  const chartShot = evidence.screenshot(device, 'many-categories-chart.png');
  await findWithScroll(device, { descIncludes: 'Donut distribusi pengeluaran' }, {
    direction: 'down',
    maxScrolls: 8,
  });
  await scrollUpPx(device, 220);
  const donutShot = evidence.screenshot(device, 'many-categories-donut.png');
  await scrollDown(device);
  const legendShot1 = evidence.screenshot(device, 'many-categories-legend-1.png');
  await scrollDown(device);
  const legendShot2 = evidence.screenshot(device, 'many-categories-legend-2.png');
  checks.visual('VR-08', 'Banyak kategori (7+) (visual)', {
    expected: 'Semua 7 kategori tampil di legenda donut; warna berulang setelah 6 kategori; total donut = Rp70.000',
    evidence: [
      topShot.relativePath,
      chartShot.relativePath,
      donutShot.relativePath,
      legendShot1.relativePath,
      legendShot2.relativePath,
    ],
  });
}

// ---------------------------------------------------------------------------
// Suite 4: nominal panjang Rp1.000.000.000.000 (MAX_AMOUNT_MINOR)
// ---------------------------------------------------------------------------
async function runLongSuite({ device, evidence, checks, info, currentPeriod }) {
  await resetApp(device);
  await loadFixtureViaUi(device, evidence);
  await createTransaction(device, {
    type: 'income',
    amount: MAX_AMOUNT_MINOR,
    categoryName: 'Gaji',
  });

  await openReport(device, currentPeriod);
  const report = await collectReportFromTop(device, evidence, 'long-nominal-report');
  const strings = report.strings;
  checkPresent(checks, 'VR-06-VALUE', 'Nominal panjang Rp1.000.000.000.000 tampil dan diterima domain', strings, {
    exact: [
      '+Rp1.000.000.000.000',
      '-Rp0',
      'Pemasukan Rp1.000.000.000.000',
      'Rp1 T',
      'Rp750 M',
      'Rp500 M',
      'Rp250 M',
      'Rp0',
    ],
    substrings: [],
    evidence: report.snapshots.map((s) => s.relativePath),
  });

  checkPresent(checks, 'VR-06-AXIS', 'Sumbu Y memakai format ringkas Rp1 T', strings, {
    exact: ['Rp1 T', 'Rp750 M', 'Rp500 M', 'Rp250 M', 'Rp0'],
    evidence: report.snapshots.map((s) => s.relativePath),
  });

  checks.check(
    'VR-06-MAX',
    'Nominal uji sama dengan MAX_AMOUNT_MINOR',
    { expected: `MAX_AMOUNT_MINOR = ${MAX_AMOUNT_MINOR}` },
    () => ({ pass: MAX_AMOUNT_MINOR === 1_000_000_000_000, actual: String(MAX_AMOUNT_MINOR) }),
  );

  checkFollowed(checks, 'VR-06-INCOME', 'Baris pemasukan periode = +Rp1.000.000.000.000', report.snapshots, 'Pemasukan periode', '+Rp1.000.000.000.000', report.snapshots.map((s) => s.relativePath));
  checkFollowed(checks, 'VR-06-NET', 'Baris selisih bersih = +Rp1.000.000.000.000', report.snapshots, 'Selisih bersih (net cash flow)', '+Rp1.000.000.000.000', report.snapshots.map((s) => s.relativePath));

  checkAbsent(checks, 'VR-06-NAN', 'Tidak ada NaN/Infinity pada nominal panjang', strings, [
    'NaN',
    'Infinity',
  ]);
  checkNoOverflow(
    checks,
    'VR-06-BOUNDS',
    'Tidak ada overflow horizontal pada nominal panjang',
    report.snapshots,
    info.screen.width,
    report.snapshots.map((s) => s.relativePath),
  );

  await scrollToTop(device);
  await sleep(300);
  const topShot = evidence.screenshot(device, 'long-nominal-top.png');
  await findWithScroll(device, { descIncludes: 'Grafik batang pemasukan dan pengeluaran' }, {
    direction: 'down',
    maxScrolls: 8,
  });
  const chartShot = evidence.screenshot(device, 'long-nominal-chart.png');
  checks.visual('VR-06', 'Nominal panjang (visual)', {
    expected: 'Sumbu Y Rp1 T, daftar menampilkan Rp1.000.000.000.000 lengkap dan membungkus tanpa terpotong',
    evidence: [topShot.relativePath, chartShot.relativePath],
  });
}

// ---------------------------------------------------------------------------
// Suite 5: lebar 360 dp (density 320)
// ---------------------------------------------------------------------------
async function runDensitySuite({ device, evidence, checks, info, fixturePeriod, initialDensityRaw }) {
  const initialOverride = info.screen.overrideDensity;
  const initialDensity = initialOverride ?? info.screen.physicalDensity;
  const currentDensity = device.getScreen({ refresh: true }).density;
  if (currentDensity !== info.screen.physicalDensity) {
    device.shell(`wm density ${info.screen.physicalDensity}`);
    await sleep(3000);
  }
  // Selalu reset ke Beranda bersih: bila density efektif sudah sama dengan density fisik,
  // Android tidak memicu reload sehingga layar bisa tetap di halaman sebelumnya.
  await resetApp(device);
  const densityInfo = device.getScreen({ refresh: true });
  checks.check(
    'VR-10-DENSITY',
    'Density diubah ke density fisik (lebar 360 dp)',
    { expected: 'lebar efektif 360 dp (720 px / density 320)' },
    () => ({
      pass: densityInfo.density === info.screen.physicalDensity,
      actual: `density ${densityInfo.density}, lebar ${densityInfo.width} px = ${(densityInfo.width / (densityInfo.density / 160)).toFixed(1)} dp`,
    }),
  );

  await loadFixtureViaUi(device, evidence);
  await openReport(device, fixturePeriod);
  const report = await collectReportFromTop(device, evidence, 'density-360-report');
  checkPresent(checks, 'VR-10-TEXT', 'Laporan November tetap lengkap pada lebar 360 dp', report.strings, {
    exact: [
      'Laporan November 2026',
      '+Rp500.000',
      '-Rp100.000',
      '+Rp400.000',
      'Pemasukan Rp500.000',
      'Pengeluaran Rp100.000',
      'Total pengeluaran',
      'Rp100.000',
    ],
    evidence: report.snapshots.map((s) => s.relativePath),
  });
  checkNoOverflow(
    checks,
    'VR-10-BOUNDS',
    'Tidak ada overflow horizontal pada lebar 360 dp',
    report.snapshots,
    info.screen.width,
    report.snapshots.map((s) => s.relativePath),
  );

  await scrollToTop(device);
  await sleep(300);
  const topShot = evidence.screenshot(device, 'density-360-top.png');
  await findWithScroll(device, { descIncludes: 'Grafik batang pemasukan dan pengeluaran' }, {
    direction: 'down',
    maxScrolls: 8,
  });
  const chartShot = evidence.screenshot(device, 'density-360-chart.png');
  await findWithScroll(device, { descIncludes: 'Donut distribusi pengeluaran' }, {
    direction: 'down',
    maxScrolls: 8,
  });
  const donutShot = evidence.screenshot(device, 'density-360-donut.png');
  checks.visual('VR-10', 'Layar 360 dp (visual)', {
    expected: 'Tidak ada horizontal overflow, label sumbu tidak bertabrakan, donut di tengah, tombol nyaman disentuh',
    evidence: [topShot.relativePath, chartShot.relativePath, donutShot.relativePath],
  });

  // Pulihkan density awal (hanya bila berbeda dari kondisi awal)
  const beforeRestore = device.getScreen({ refresh: true });
  const densityNeedsRestore =
    beforeRestore.density !== initialDensity ||
    (beforeRestore.overrideDensity ?? null) !== (initialOverride ?? null);
  if (densityNeedsRestore) {
    if (initialOverride === null) device.shell('wm density reset');
    else device.shell(`wm density ${initialOverride}`);
    await sleep(3000);
    await waitFor(device, { desc: 'Beranda' }, {
      timeout: 90000,
      label: 'Beranda setelah density dipulihkan',
    });
  } else {
    await resetApp(device);
  }
  const restored = device.getScreen({ refresh: true });
  checks.check(
    'VR-10-RESTORE',
    'Density dipulihkan ke pengaturan awal',
    { expected: `density = ${initialDensity}` },
    () => ({
      pass: restored.density === initialDensity,
      actual: `density ${restored.density}, override ${restored.overrideDensity}`,
    }),
  );
  void initialDensityRaw;
}

async function main() {
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const deviceLock = acquireDeviceLock(device.serial, {
    flow: 'm4c-chart',
    command: process.argv.join(' '),
  });
  try {
  const info = device.deviceInfo();
  const evidence = createEvidence(`m4c-${SUITE}`, { deviceType: info.deviceType });
  const checks = createCheckList();
  const logcatStart = device.logcatNow();
  const initialFontScale = device.getFontScale();
  const currentPeriod = device
    .shell("date '+%Y-%m'")
    .trim();
  const fixturePeriod = shiftMonth(currentPeriod, -1);
  const initialDensityRaw = info.wmDensityRaw;

  const suites =
    SUITE === 'all'
      ? ['fixture', 'theme', 'archive', 'rename', 'font', 'many-categories', 'many-transactions', 'long', 'density']
      : [SUITE];

  console.log('=== M4C.2 AUTOMATED PHYSICAL ANDROID QA ===');
  console.log(`Device   : ${info.manufacturer} ${info.marketName} (${info.model}), Android ${info.androidRelease}, Expo Go ${info.expoGo.versionName}`);
  console.log(`Serial   : ${device.serial}`);
  console.log(`Metro    : ${EXPO_URL}`);
  console.log(`Layar    : ${info.screen.width}x${info.screen.height} px, density ${info.screen.density} (fisik ${info.screen.physicalDensity}, override ${info.screen.overrideDensity})`);
  console.log(`Font awal: ${initialFontScale}`);
  console.log(`Periode  : sekarang ${currentPeriod}, fixture ${fixturePeriod}`);
  console.log(`Suite    : ${suites.join(', ')}`);

  try {
    for (const suite of suites) {
      console.log(`\n--- SUITE: ${suite} ---`);
      if (suite === 'fixture') {
        await runFixtureSuite({ device, evidence, checks, info, currentPeriod, fixturePeriod });
      } else if (suite === 'theme') {
        await runThemeSuite({ device, evidence, checks, fixturePeriod });
      } else if (suite === 'archive') {
        await runArchiveSuite({ device, evidence, checks, fixturePeriod });
      } else if (suite === 'rename') {
        await runRenameSuite({ device, evidence, checks, fixturePeriod });
      } else if (suite === 'font') {
        await runFontSuite({ device, evidence, checks, info, initialFontScale, fixturePeriod });
      } else if (suite === 'many-categories') {
        await runManyCategoriesSuite({ device, evidence, checks });
      } else if (suite === 'many-transactions') {
        await runManyTransactionsSuite({ device, evidence, checks, info, currentPeriod });
      } else if (suite === 'long') {
        await runLongSuite({ device, evidence, checks, info, currentPeriod });
      } else if (suite === 'density') {
        await runDensitySuite({ device, evidence, checks, info, fixturePeriod, initialDensityRaw });
      } else {
        throw new Error(`Suite tidak dikenal: ${suite}`);
      }
    }
  } finally {
    // Selalu pulihkan font_scale dan density bila suite berhenti di tengah jalan.
    try {
      const currentFont = device.getFontScale();
      if (currentFont !== initialFontScale) {
        device.setFontScale(initialFontScale);
        console.log(`[restore] font_scale ${currentFont} -> ${initialFontScale}`);
      }
      const currentScreen = device.getScreen({ refresh: true });
      const initialDensity = info.screen.overrideDensity ?? info.screen.physicalDensity;
      if (currentScreen.density !== initialDensity) {
        device.shell(`wm density ${initialDensity}`);
        console.log(`[restore] wm density -> ${initialDensity}`);
      }
    } catch (restoreError) {
      console.log(`[restore] GAGAL memulihkan pengaturan: ${restoreError.message}`);
    }
  }

  // Runtime error check app-scoped untuk seluruh suite.
  const pid = device.getPid();
  const logcatSuffix = SUITE === 'font' && ARG_SCALE ? `-${ARG_SCALE.replace('.', '')}0` : '';
  const logcat = captureLogcat(device, evidence, `m4c-${SUITE}${logcatSuffix}-logcat.txt`, logcatStart, pid);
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
    flow: 'm4c-chart',
    suite: SUITE,
    suites,
    runId: evidence.runId,
    deviceType: info.deviceType,
    emulator: info.emulator,
    gitHead: evidence.gitHead,
    git: evidence.git,
    startedAt,
    finishedAt,
    expoUrl: EXPO_URL,
    device: info,
    fixturePeriod,
    currentPeriod,
    initialFontScale,
    summary,
    checks: checks.checks,
    screenshots: evidence.screenshots,
    runtimeErrors: logcat.errorLines,
    logcatStart,
    logcatPid: pid,
  };
  const labelSuffix = ARG_SUITE === 'font' && ARG_SCALE ? `-${ARG_SCALE.replace('.', '')}0` : '';
  const reportName = `m4c-chart-${SUITE}${labelSuffix}-${evidence.runId}.json`;
  report.reportFile = `.scratch/adb-qa/reports/${reportName}`;
  const reportFile = evidence.writeReport(reportName, report);

  console.log(`Run ID : ${evidence.runId}`);
  console.log(`Git    : ${evidence.gitHead}`);
  for (const check of checks.checks) {
    console.log(`[${check.status}] ${check.id} ${check.name}`);
    console.log(`        expected: ${check.expected}`);
    console.log(`        actual  : ${check.actual}`);
    if (check.evidence?.length) console.log(`        evidence: ${check.evidence.join(', ')}`);
  }
  console.log(`SUMMARY: ${summary.PASS} PASS, ${summary.FAIL} FAIL, ${summary['NOT VERIFIED']} NOT VERIFIED`);
  console.log(`REPORT: ${reportFile.path}`);
  console.log(`RUNTIME_ERRORS: ${logcat.errorLines.length}`);

  process.exitCode = summary.FAIL > 0 ? 1 : 0;
  } finally {
    deviceLock.release();
  }
}

main().catch((error) => {
  console.error('M4C_FLOW_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
