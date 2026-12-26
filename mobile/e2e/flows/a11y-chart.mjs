#!/usr/bin/env node
// Automated accessibility & responsive regression untuk M4C.2/M4C.3 via ADB Wireless.
// Memeriksa kombinasi font scale, lebar 360/450 dp, light/dark, nominal Rp400.000,
// nominal maksimum domain, dan empty report pada perangkat fisik Redmi 10C.
//
// Jalankan (case dipilih dengan --case=, lihat CASES di bawah):
//   node mobile/e2e/flows/a11y-chart.mjs --case=base450
//   node mobile/e2e/flows/a11y-chart.mjs --case=light450
//   node mobile/e2e/flows/a11y-chart.mjs --case=f130
//   node mobile/e2e/flows/a11y-chart.mjs --case=f160
//   node mobile/e2e/flows/a11y-chart.mjs --case=f200
//   node mobile/e2e/flows/a11y-chart.mjs --case=w360
//   node mobile/e2e/flows/a11y-chart.mjs --case=w360f200
//   node mobile/e2e/flows/a11y-chart.mjs --case=empty450
//   node mobile/e2e/flows/a11y-chart.mjs --case=rp400k
//   node mobile/e2e/flows/max450.mjs --case=max450
//   node mobile/e2e/flows/a11y-chart.mjs --case=max450f200
//   node mobile/e2e/flows/a11y-chart.mjs --case=max360f200

import { createDevice, DEFAULT_EXPO_URL } from '../adb/device.mjs';
import {
  allStrings,
  find,
  findForbiddenStrings,
  findOutOfBounds,
  hasExactString,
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
  scrollToTop,
  scrollUpPx,
  sleep,
  tapSelector,
  typeText,
  waitFor,
  waitForNodes,
} from '../adb/actions.mjs';
import { captureLogcat } from '../adb/logs.mjs';

const EXPO_URL = process.env.EXPO_URL || DEFAULT_EXPO_URL;
const ARG_CASE = process.argv.find((arg) => arg.startsWith('--case='))?.split('=')[1];
const CASE_NAME = ARG_CASE || process.env.E2E_CASE || 'base450';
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

// Konfigurasi setiap case. `widthDp` menentukan lebar efektif yang diuji:
// density = physicalWidth * 160 / widthDp (720 px -> 256 dpi untuk 450 dp, 320 dpi untuk 360 dp).
// `density: null` berarti mengikuti lebar awal perangkat.
const CASES = {
  base450: { widthDp: 450, fontScale: '1.0', theme: null, mode: 'fixture' },
  light450: { widthDp: 450, fontScale: '1.0', theme: 'Terang', mode: 'fixture' },
  f130: { widthDp: 450, fontScale: '1.3', theme: null, mode: 'fixture' },
  f160: { widthDp: 450, fontScale: '1.6', theme: null, mode: 'fixture' },
  f200: { widthDp: 450, fontScale: '2.0', theme: null, mode: 'fixture' },
  w360: { widthDp: 360, fontScale: '1.0', theme: null, mode: 'fixture' },
  w360f200: { widthDp: 360, fontScale: '2.0', theme: null, mode: 'fixture' },
  empty450: { widthDp: 450, fontScale: '1.0', theme: null, mode: 'empty' },
  rp400k: { widthDp: 450, fontScale: '1.0', theme: null, mode: 'rp400k' },
  max450: { widthDp: 450, fontScale: '1.0', theme: null, mode: 'max' },
  max450f200: { widthDp: 450, fontScale: '2.0', theme: null, mode: 'max' },
  max360f200: { widthDp: 360, fontScale: '2.0', theme: null, mode: 'max' },
};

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
      for (const item of exact) if (!hasExactString(strings, item)) missing.push(`exact:${item}`);
      for (const item of substrings) {
        if (!strings.some((value) => value.includes(item))) missing.push(`substring:${item}`);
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
      const found = forbidden.filter((item) => strings.some((value) => value.includes(item)));
      return {
        pass: found.length === 0,
        actual: found.length === 0 ? 'Tidak ditemukan' : `Ditemukan: ${found.join(', ')}`,
      };
    },
  );
}

async function checkNominalSingleLine(
  checks,
  id,
  name,
  device,
  snapshots,
  value,
  { lineHeightDp, fontScale, density, evidence = [] },
) {
  const threshold = lineHeightDp * fontScale * (density / 160) * 1.35;
  const expectedLinePx = lineHeightDp * fontScale * (density / 160);
  const matches = [];
  for (const snapshot of snapshots) {
    for (const node of snapshot.nodes) {
      if (node.text === value && node.bounds.height > 0) matches.push(node);
    }
  }
  let fallbackNote = '';
  const fullyVisible = (node) => node.bounds.height >= Math.max(1, expectedLinePx * 0.8);
  if (!matches.some(fullyVisible)) {
    // Snapshot scroll bisa melewati/memotong baris kecil; cari langsung dengan langkah
    // scroll lambat dan ukur hanya node yang terlihat penuh.
    const node = await findVisibleNode(device, { text: value }, expectedLinePx);
    if (node) {
      matches.push(node);
      fallbackNote = ` (diukur setelah scroll langsung: ${node.bounds.top},${node.bounds.bottom})`;
    }
  }
  return checks.check(
    id,
    name,
    {
      expected: `Minimal satu node teks "${value}" terlihat penuh dan semua node satu baris (tinggi <= ${threshold.toFixed(1)} px)`,
      evidence,
    },
    () => {
      if (!matches.some(fullyVisible)) {
        const heights = matches.map((node) => node.bounds.height).join(', ') || 'tidak ada';
        return {
          pass: false,
          actual: `Tidak ada node "${value}" yang terukur penuh (tinggi: ${heights})`,
        };
      }
      const wrapped = matches.filter((node) => node.bounds.height > threshold);
      const maxHeight = Math.max(...matches.map((node) => node.bounds.height));
      return {
        pass: wrapped.length === 0,
        actual:
          wrapped.length === 0
            ? `${matches.length} node terukur; tinggi maksimum ${maxHeight} px (batas ${threshold.toFixed(1)} px)${fallbackNote}`
            : `${wrapped.length}/${matches.length} node ter-wrap: tinggi ${wrapped.map((n) => n.bounds.height).join(', ')} px > ${threshold.toFixed(1)} px`,
      };
    },
  );
}

async function findVisibleNode(device, selector, expectedHeightPx = 0) {
  const minVisible = Math.max(1, expectedHeightPx * 0.8);
  await scrollToTop(device, { maxScrolls: 30 });
  const screen = device.getScreen();
  const x = Math.round(screen.width / 2);
  for (let attempt = 0; attempt < 45; attempt += 1) {
    const nodes = device.dumpHierarchy().nodes;
    const node = nodes.find(
      (item) =>
        item.text === selector.text &&
        item.bounds.bottom > item.bounds.top &&
        item.bounds.height >= minVisible,
    );
    if (node) return node;
    // Geser konten ke atas perlahan 250 px agar baris tidak terlewat.
    device.swipe(x, Math.round(screen.height * 0.6), x, Math.round(screen.height * 0.6) - 250, 900);
    await sleep(350);
  }
  return null;
}

function checkNoOverflow(checks, id, name, snapshots, screenWidth, evidence = []) {
  return checks.check(
    id,
    name,
    { expected: `Semua bounds node dalam 0..${screenWidth} px`, evidence },
    () => {
      const offenders = [];
      for (const snapshot of snapshots) {
        for (const node of findOutOfBounds(snapshot.nodes, screenWidth)) {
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
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    device.forceStopExpo();
    await sleep(1800);
    device.launchExpo(EXPO_URL);
    try {
      await waitFor(device, { desc: 'Beranda' }, { timeout: 90000, label: 'Beranda setelah reset' });
      await sleep(1000);
      const strings = stringsOfNodes(device.dumpHierarchy().nodes);
      const broken = strings.some(
        (value) => value.includes('Something went wrong') || value.includes('[runtime not ready]'),
      );
      if (broken) {
        console.log(`[resetApp] layar error terdeteksi pada percobaan ${attempt}, ulangi`);
        continue;
      }
      await sleep(300);
      return;
    } catch (error) {
      console.log(`[resetApp] gagal memuat pada percobaan ${attempt}: ${error.message}`);
    }
  }
  throw new Error('resetApp gagal setelah 3 percobaan (Expo Go tidak kembali ke Beranda)');
}

async function loadFixtureViaUi(device, evidence) {
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 15000, label: 'Pengaturan' });
  await tapSelector(device, { desc: 'Muat fixture grafik M4C (dev)' }, {
    direction: 'down',
    maxScrolls: 16,
    label: 'tombol Muat fixture grafik M4C (dev)',
  });
  await waitFor(device, { text: 'MUAT FIXTURE GRAFIK' }, { timeout: 8000, label: 'dialog fixture' });
  await tapSelector(device, { text: 'MUAT FIXTURE GRAFIK' }, {
    direction: 'none',
    settle: 500,
    label: 'tombol MUAT FIXTURE GRAFIK',
  });
  await sleep(250);
  const snackStrings = [];
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const snackDump = evidence.hierarchy(device, 'fixture-snackbar.xml');
    const strings = allStrings(snackDump.nodes);
    snackStrings.push(...strings);
    if (strings.some((value) => value.includes('Fixture grafik M4C dimuat'))) break;
    await sleep(300);
  }
  await sleep(800);
  return snackStrings;
}

async function setThemePreference(device, label, expectedLinePart) {
  openRoute(device, EXPO_URL, '/settings');
  await waitFor(device, { text: 'Profil dan pengaturan' }, { timeout: 15000, label: 'Pengaturan' });
  await scrollToTop(device);
  await waitFor(device, { textIncludes: 'Tema aktif' }, { timeout: 10000, label: 'Tema aktif' });
  await tapSelector(device, { desc: label }, {
    direction: 'none',
    label: `tema ${label}`,
    settle: 600,
  });
  await sleep(600);
  const themeLine =
    stringsOfNodes(device.dumpHierarchy().nodes).find((value) => value.startsWith('Tema aktif')) || '';
  return { themeLine, pass: themeLine.includes(expectedLinePart) };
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
  // Setelah sheet kategori tertutup, keyboard dapat muncul kembali dan menutupi field Kategori
  // (terutama pada font besar / layar sempit); tutup dulu sebelum memverifikasi.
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

async function isHealthyBeranda(device) {
  try {
    const nodes = device.dumpHierarchy().nodes;
    const strings = stringsOfNodes(nodes);
    const broken = strings.some(
      (value) => value.includes('Something went wrong') || value.includes('[runtime not ready]'),
    );
    return !broken && nodes.some((node) => node.contentDesc === 'Beranda');
  } catch {
    return false;
  }
}

async function captureDonutNearBottom(device, evidence, fileName, expectedPx) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const nodes = device.dumpHierarchy().nodes;
    const node = nodes.find((item) =>
      (item.contentDesc || '').startsWith('Donut distribusi pengeluaran'),
    );
    if (node && node.bounds.height >= expectedPx - 4 && node.bounds.top >= 300) {
      return evidence.screenshot(device, fileName);
    }
    await scrollUpPx(device, 220, { settle: 350 });
  }
  return evidence.screenshot(device, fileName);
}

async function runCase({ caseName, config, device, evidence, checks, info, initial }) {
  const t0 = Date.now();
  const mark = (label) => console.log(`[case ${caseName}] ${label} (+${Math.round((Date.now() - t0) / 1000)}s)`);
  const targetDensity = config.widthDp
    ? Math.round((info.screen.physicalWidth * 160) / config.widthDp)
    : initial.density;

  // 1. Hentikan Expo Go lalu terapkan density dan font scale.
  // Dengan aplikasi berhenti, perubahan setting tidak memicu reload ganda; cukup satu
  // cold start setelah konfigurasi diterapkan (menghindari race reload Expo Go).
  device.forceStopExpo();
  await sleep(1200);
  if (targetDensity !== device.getScreen({ refresh: true }).density) {
    device.shell(`wm density ${targetDensity}`);
    device.getScreen({ refresh: true });
  }
  if (device.getFontScale() !== config.fontScale) {
    device.setFontScale(config.fontScale);
  }
  await sleep(500);

  const screen = device.getScreen({ refresh: true });
  const parsedFontScale = Number(device.getFontScale());
  const fontScale = Number.isFinite(parsedFontScale) && parsedFontScale > 0 ? parsedFontScale : 1;
  checks.check(
    'CASE-CONFIG',
    `Konfigurasi case ${caseName} aktif`,
    {
      expected: `density ${targetDensity} (lebar ${config.widthDp ?? Math.round((info.screen.physicalWidth * 160) / targetDensity)} dp), font_scale ${config.fontScale}, tema ${config.theme ?? 'system'}`,
    },
    () => ({
      pass:
        screen.density === targetDensity && String(device.getFontScale()) === config.fontScale,
      actual: `density ${screen.density} (${(screen.width / (screen.density / 160)).toFixed(1)} dp), font_scale ${device.getFontScale()}, ukuran ${screen.width}x${screen.height} px`,
    }),
  );

  // 2. Cold start bersih lalu (bila perlu) muat fixture lewat UI.
  mark('config selesai');
  await resetApp(device);
  mark('reset selesai');

  if (config.theme) {
    const themeKey = config.theme === 'Terang' ? 'light' : config.theme === 'Gelap' ? 'dark' : 'system';
    const themeResult = await setThemePreference(
      device,
      config.theme,
      `preferensi: ${themeKey}`,
    );
    checks.check(
      'CASE-THEME',
      `Tema ${config.theme} aktif`,
      { expected: `Tema aktif: ${themeKey} (preferensi: ${themeKey})` },
      () => ({ pass: themeResult.pass, actual: themeResult.themeLine }),
    );
  }

  if (config.mode === 'fixture' || config.mode === 'max' || config.mode === 'rp400k') {
    const snackStrings = await loadFixtureViaUi(device, evidence);
    // Snackbar fixture hanya sebagai bukti tambahan; keberadaan data fixture
    // dibuktikan oleh assertion nilai laporan di bawah (tahan terhadap timing dump).
    const snackbarCaptured = snackStrings.some((value) =>
      value.includes('Fixture grafik M4C dimuat untuk November 2026'),
    );
    console.log(`[case ${caseName}] snackbar fixture tertangkap: ${snackbarCaptured}`);
  }

  if (config.mode === 'max') {
    await createTransaction(device, {
      type: 'income',
      amount: MAX_AMOUNT_MINOR,
      categoryName: 'Gaji',
    });
  }
  if (config.mode === 'rp400k') {
    await createTransaction(device, {
      type: 'expense',
      amount: 400000,
      categoryName: 'Makanan',
    });
  }

  // 3. Buka laporan yang diuji.
  const currentPeriod = device.shell("date '+%Y-%m'").trim();
  const fixturePeriod = shiftMonth(currentPeriod, -1);
  const targetPeriod = config.mode === 'fixture' ? fixturePeriod : currentPeriod;
  openRoute(device, EXPO_URL, `/report?period=${targetPeriod}`);
  // Tunggu baris periode di bagian paling atas layar; teks 'Laporan <bulan>' bisa
  // berada di bawah fold saat font sangat besar.
  await waitFor(device, { textIncludes: `Periode laporan: ${monthLabel(targetPeriod)}` }, {
    timeout: 15000,
    label: `Laporan ${monthLabel(targetPeriod)}`,
  });
  await sleep(500);
  mark('report terbuka');

  const topShot = evidence.screenshot(device, `${caseName}-report-top.png`);
  const collected = await collectScroll(device, evidence, {
    prefix: `${caseName}-report`,
    maxScrolls: 20,
    screenshotEvery: true,
  });
  mark('report terkumpul');
  const strings = collected.strings;
  const reportEvidence = collected.snapshots.map((s) => s.relativePath);

  // Pilih screenshot ringkasan/chart/donut dari snapshot sebelum check fallback menggeser layar.
  const summaryShot =
    collected.snapshots.find(
      (s) => s.strings.includes('+Rp400.000') || s.strings.includes('+Rp1.000.000.000.000'),
    )?.screenshot ?? topShot;

  const expectedPlotPx = Math.round((140 * screen.density) / 160);
  let chartShot = null;
  let bestPlotHeight = -1;
  for (const snapshot of collected.snapshots) {
    const plot = snapshot.nodes.find((node) =>
      (node.contentDesc || '').startsWith('Grafik batang pemasukan dan pengeluaran'),
    );
    if (plot && plot.bounds.height > bestPlotHeight && snapshot.screenshot) {
      bestPlotHeight = plot.bounds.height;
      chartShot = snapshot.screenshot;
    }
  }
  if (!chartShot) {
    const snap = collected.snapshots.find((s) => s.strings.includes('Grafik aktivitas keuangan'));
    chartShot = snap?.screenshot ?? topShot;
  }
  if (process.env.E2E_DEBUG_BRING) {
    mark(`chart screenshot siap (tinggi plot ${bestPlotHeight} px, expected ${expectedPlotPx} px)`);
  }

  let donutShot = null;
  if (config.mode === 'fixture' || config.mode === 'rp400k') {
    const expectedDonutPx = Math.round((220 * screen.density) / 160);
    donutShot = await captureDonutNearBottom(
      device,
      evidence,
      `${caseName}-report-donut.png`,
      expectedDonutPx,
    );
  } else {
    const snap = [...collected.snapshots]
      .reverse()
      .find((s) => s.strings.includes('Belum ada pengeluaran'));
    donutShot = snap?.screenshot ?? topShot;
  }
  let axisShot = null;
  let yaxisShot = null;
  if (config.mode === 'fixture' || config.mode === 'rp400k') {
    // Setelah screenshot donut kita berada di bawah caption sumbu X; scroll ke atas dulu
    // sampai caption muncul, lalu posisikan agar label sumbu X (di atas caption) ikut terlihat.
    await findWithScroll(device, { textIncludes: 'Tanggal dalam' }, {
      direction: 'up',
      maxScrolls: 12,
    });
    await bringIntoView(device, { textIncludes: 'Tanggal dalam' }, {
      targetTop: 820,
      minTop: 720,
    });
    axisShot = evidence.screenshot(device, `${caseName}-report-axis.png`);

    // Screenshot terfokus sumbu Y: posisikan area plot penuh (termasuk label Y) di viewport.
    await findWithScroll(device, { descIncludes: 'Grafik batang pemasukan dan pengeluaran' }, {
      direction: 'up',
      maxScrolls: 12,
    });
    await bringIntoView(device, { descIncludes: 'Grafik batang pemasukan dan pengeluaran' }, {
      targetTop: 600,
      minTop: 480,
      expectedHeightPx: Math.round((140 * screen.density) / 160),
    });
    yaxisShot = evidence.screenshot(device, `${caseName}-report-yaxis.png`);
  }
  mark('screenshot laporan siap');

  // 4. Assertion umum.
  if (config.mode === 'fixture') {
    checkPresent(checks, 'A11Y-FIXTURE-TEXT', 'Teks laporan November lengkap', strings, {
      exact: [
        'Laporan November 2026',
        'Pemasukan periode',
        '+Rp500.000',
        'Pengeluaran periode',
        '-Rp100.000',
        'Selisih bersih (net cash flow)',
        '+Rp400.000',
        'Pemasukan Rp500.000',
        'Pengeluaran Rp100.000',
        'Grafik aktivitas keuangan',
        'Pengeluaran per kategori',
        'Total pengeluaran',
        'Rp100.000',
        'Rp200.000',
        'Makanan: Rp50.000, 50% dari total pengeluaran',
        'Transportasi: Rp30.000, 30% dari total pengeluaran',
        'Pendidikan: Rp20.000, 20% dari total pengeluaran',
        'Diagnostik dev: donut 220 dp, 3 segmen.',
      ],
      evidence: reportEvidence,
    });
    await checkNominalSingleLine(checks, 'A11Y-AMOUNT-500K', 'Nominal +Rp500.000 satu baris', device, collected.snapshots, '+Rp500.000', {
      lineHeightDp: 26,
      fontScale,
      density: screen.density,
      evidence: reportEvidence,
    });
    await checkNominalSingleLine(checks, 'A11Y-AMOUNT-100K', 'Nominal -Rp100.000 satu baris', device, collected.snapshots, '-Rp100.000', {
      lineHeightDp: 26,
      fontScale,
      density: screen.density,
      evidence: reportEvidence,
    });
    await checkNominalSingleLine(checks, 'A11Y-AMOUNT-400K', 'Nominal +Rp400.000 satu baris', device, collected.snapshots, '+Rp400.000', {
      lineHeightDp: 26,
      fontScale,
      density: screen.density,
      evidence: reportEvidence,
    });
    await checkNominalSingleLine(checks, 'A11Y-TOTAL-100K', 'Nominal Rp100.000 satu baris', device, collected.snapshots, 'Rp100.000', {
      lineHeightDp: 20,
      fontScale,
      density: screen.density,
      evidence: reportEvidence,
    });
    await checkNominalSingleLine(checks, 'A11Y-CAT-50K', 'Nominal kategori Rp50.000 satu baris', device, collected.snapshots, 'Rp50.000', {
      lineHeightDp: 20,
      fontScale,
      density: screen.density,
      evidence: reportEvidence,
    });

    if (fontScale > 1.05) {
      checkPresent(checks, 'A11Y-TICKS-3', 'Sumbu Y memakai 3 tick saat teks besar', strings, {
        exact: ['Rp500 rb', 'Rp250 rb', 'Rp0'],
        evidence: reportEvidence,
      });
      checkAbsent(checks, 'A11Y-TICKS-DENSE', 'Tick sumbu Y berlebih tidak tampil', strings, [
        'Rp375 rb',
        'Rp125 rb',
      ]);
    } else {
      checkPresent(checks, 'A11Y-TICKS-5', 'Sumbu Y memakai 5 tick pada font normal', strings, {
        exact: ['Rp500 rb', 'Rp375 rb', 'Rp250 rb', 'Rp125 rb', 'Rp0'],
        evidence: reportEvidence,
      });
    }
  }

  if (config.mode === 'rp400k') {
    checkPresent(checks, 'A11Y-RP400K', 'Transaksi Rp400.000 tampil dan satu baris', strings, {
      exact: ['-Rp400.000', 'Rp400.000', 'Pengeluaran Rp400.000'],
      evidence: reportEvidence,
    });
    checkNominalSingleLine(checks, 'A11Y-RP400K-LINE', 'Nominal -Rp400.000 satu baris', device, collected.snapshots, '-Rp400.000', {
      lineHeightDp: 26,
      fontScale,
      density: screen.density,
      evidence: reportEvidence,
    });
  }

  if (config.mode === 'max') {
    checkPresent(checks, 'A11Y-MAX-TEXT', 'Nominal maksimum Rp1.000.000.000.000 tampil', strings, {
      exact: ['+Rp1.000.000.000.000', 'Pemasukan Rp1.000.000.000.000', 'Rp1 T'],
      evidence: reportEvidence,
    });
    if (fontScale > 1.05) {
      checkPresent(checks, 'A11Y-MAX-TICKS-3', 'Sumbu Y nominal maksimum memakai 3 tick', strings, {
        exact: ['Rp1 T', 'Rp500 M', 'Rp0'],
        evidence: reportEvidence,
      });
      checkAbsent(checks, 'A11Y-MAX-TICKS-DENSE', 'Tick sumbu Y nominal maksimum berkurang', strings, [
        'Rp750 M',
        'Rp250 M',
      ]);
    } else {
      checkPresent(checks, 'A11Y-MAX-TICKS-5', 'Sumbu Y nominal maksimum memakai 5 tick', strings, {
        exact: ['Rp1 T', 'Rp750 M', 'Rp500 M', 'Rp250 M', 'Rp0'],
        evidence: reportEvidence,
      });
    }
    await checkNominalSingleLine(checks, 'A11Y-MAX-LINE', 'Nominal +Rp1.000.000.000.000 satu baris', device, collected.snapshots, '+Rp1.000.000.000.000', {
      lineHeightDp: 26,
      fontScale,
      density: screen.density,
      evidence: reportEvidence,
    });
  }

  if (config.mode === 'empty') {
    checkPresent(checks, 'A11Y-EMPTY', 'Empty report tampil tanpa crash', strings, {
      exact: [
        `Laporan ${monthLabel(currentPeriod)}`,
        'Belum ada transaksi pemasukan atau pengeluaran pada ' + monthLabel(currentPeriod) + '.',
        `Belum ada aktivitas pada ${monthLabel(currentPeriod)}`,
        'Belum ada pengeluaran',
      ],
      evidence: reportEvidence,
    });
  }

  // 5. NaN/Infinity, overflow, screenshot.
  checkAbsent(checks, 'A11Y-NO-NAN', 'Tidak ada NaN atau Infinity', strings, ['NaN', 'Infinity'], reportEvidence);
  checkNoOverflow(checks, 'A11Y-NO-OVERFLOW', 'Tidak ada overflow horizontal', collected.snapshots, screen.width, reportEvidence);

  // Screenshot dashboard Uang untuk kasus lebar sempit / font besar (WalletBalanceCard).
  let moneyShot = null;
  let walletShot = null;
  if (caseName === 'f200') {
    openRoute(device, EXPO_URL, '/money');
    await waitFor(device, { text: 'Total saldo saat ini' }, { timeout: 15000, label: 'layar Keuangan' });
    await sleep(500);
    moneyShot = evidence.screenshot(device, `${caseName}-money.png`);
    const moneyCollected = await collectScroll(device, evidence, {
      prefix: `${caseName}-money`,
      maxScrolls: 12,
    });
    checkPresent(checks, 'A11Y-WALLET', 'Kartu dompet Cash/Cashless tampil', moneyCollected.strings, {
      exact: ['Rp105.000', 'Rp795.000', 'Cash', 'Cashless'],
      evidence: moneyCollected.snapshots.map((s) => s.relativePath),
    });
    await scrollToTop(device, { maxScrolls: 30 });
    await bringIntoView(device, { text: 'Saldo dompet' }, { targetTop: 380 });
    walletShot = evidence.screenshot(device, `${caseName}-wallet.png`);
  }

  checks.visual('A11Y-VISUAL', `Inspeksi visual case ${caseName}`, {
    expected: 'Nominal dan label sumbu terbaca tanpa wrap di tengah angka; tidak ada clipping/overflow; chart & donut tampil',
    evidence: [
      topShot.relativePath,
      ...(summaryShot && summaryShot.relativePath !== topShot.relativePath
        ? [summaryShot.relativePath]
        : []),
      ...(chartShot ? [chartShot.relativePath] : []),
      ...(axisShot ? [axisShot.relativePath] : []),
      ...(yaxisShot ? [yaxisShot.relativePath] : []),
      ...(donutShot ? [donutShot.relativePath] : []),
      ...(moneyShot ? [moneyShot.relativePath] : []),
      ...(walletShot ? [walletShot.relativePath] : []),
    ],
  });

  // 6. Restore theme (jika diubah), lalu font scale & density ke nilai awal.
  if (config.theme) {
    const restoredTheme = await setThemePreference(device, 'Ikuti sistem', 'preferensi: system');
    checks.check(
      'ENV-RESTORE-THEME',
      'Tema dikembalikan ke preferensi sistem',
      { expected: 'Tema aktif ... preferensi: system' },
      () => ({ pass: restoredTheme.pass, actual: restoredTheme.themeLine }),
    );
  }

  await restoreEnv(device, checks, initial);
  mark('restore selesai');
}

async function restoreEnv(device, checks, initial) {
  const currentFont = device.getFontScale();
  if (currentFont !== initial.fontScale) {
    device.setFontScale(initial.fontScale);
    await sleep(3000);
    // Bila nilai efektif berubah, Expo Go reload ke Beranda. Bila hanya dari "1.0"
    // menjadi default (null) — nilai efektif tetap 1.0 — Android tidak memicu reload,
    // jadi tunggu Beranda secara singkat tanpa menggagalkan restore.
    try {
      await waitFor(device, { desc: 'Beranda' }, {
        timeout: 15000,
        label: `Beranda setelah restore font_scale ${initial.fontScale}`,
      });
    } catch {
      console.log(
        `[restore] tidak ada reload UI untuk font_scale ${initial.fontScale} (nilai efektif sama)`,
      );
    }
  }
  const currentScreen = device.getScreen({ refresh: true });
  const densityMatches =
    currentScreen.density === initial.density &&
    (currentScreen.overrideDensity ?? null) === (initial.overrideDensity ?? null);
  if (!densityMatches) {
    if (initial.overrideDensity === null) device.shell('wm density reset');
    else device.shell(`wm density ${initial.overrideDensity}`);
    await sleep(3000);
    try {
      await waitFor(device, { desc: 'Beranda' }, {
        timeout: 15000,
        label: 'Beranda setelah restore density',
      });
    } catch {
      console.log('[restore] tidak ada reload UI untuk density (nilai efektif sama)');
    }
  }
  const finalFont = device.getFontScale();
  const finalScreen = device.getScreen({ refresh: true });
  checks.check(
    'ENV-RESTORE-FONT',
    'Font scale dipulihkan ke nilai awal',
    { expected: `font_scale = ${initial.fontScale}` },
    () => ({ pass: finalFont === initial.fontScale, actual: finalFont }),
  );
  checks.check(
    'ENV-RESTORE-DENSITY',
    'Density dipulihkan ke nilai awal',
    {
      expected: `overrideDensity = ${initial.overrideDensity}, effective density = ${initial.density}`,
    },
    () => ({
      pass:
        (finalScreen.overrideDensity ?? null) === (initial.overrideDensity ?? null) &&
        finalScreen.density === initial.density,
      actual: `overrideDensity = ${finalScreen.overrideDensity}, effective density = ${finalScreen.density}`,
    }),
  );
}

async function main() {
  const config = CASES[CASE_NAME];
  if (!config) throw new Error(`Case tidak dikenal: ${CASE_NAME}`);
  const startedAt = new Date().toISOString();
  const device = createDevice();
  const info = device.deviceInfo();
  const evidence = createEvidence(`a11y-${CASE_NAME}`, { deviceType: info.deviceType });
  const checks = createCheckList();
  const logcatStart = device.logcatNow();
  const initial = {
    fontScale: device.getFontScale(),
    density: info.screen.density,
    overrideDensity: info.screen.overrideDensity,
    wmDensityRaw: info.wmDensityRaw,
  };

  console.log('=== M4C.3 ACCESSIBILITY AUTOMATED PHYSICAL QA ===');
  console.log(`Run ID : ${evidence.runId}`);
  console.log(`Git    : ${evidence.gitHead}`);
  console.log(`Case   : ${CASE_NAME} ${JSON.stringify(config)}`);
  console.log(`Device : ${info.manufacturer} ${info.marketName} (${info.model}), Android ${info.androidRelease}, Expo Go ${info.expoGo.versionName}`);
  console.log(`Serial : ${device.serial}`);
  console.log(`Awal   : font_scale=${initial.fontScale}, density=${initial.density} (override ${initial.overrideDensity})`);

  let failure = null;
  let attemptsUsed = 0;
  let attemptLogcatStart = logcatStart;
  const checksBeforeRun = checks.checks.length;
  try {
    for (let attempt = 1; attempt <= 3; attempt += 1) {
      attemptsUsed = attempt;
      attemptLogcatStart = device.logcatNow();
      try {
        await runCase({ caseName: CASE_NAME, config, device, evidence, checks, info, initial });
        failure = null;
        break;
      } catch (error) {
        failure = error;
        checks.checks.length = checksBeforeRun;
        console.error(`FLOW_ERROR attempt ${attempt}: ${error?.stack || error}`);
        const isProgrammingError =
          error instanceof ReferenceError || error instanceof TypeError || error instanceof SyntaxError;
        if (attempt === 3 || isProgrammingError) break;
        await sleep(2500);
      }
    }
  } finally {
    // Safety net: bila case gagal di tengah, pulihkan pengaturan perangkat.
    try {
      if (device.getFontScale() !== initial.fontScale) {
        device.setFontScale(initial.fontScale);
        await sleep(3000);
      }
      const screen = device.getScreen({ refresh: true });
      if (screen.density !== initial.density) {
        if (initial.overrideDensity === null) device.shell('wm density reset');
        else device.shell(`wm density ${initial.overrideDensity}`);
        await sleep(3000);
      }
    } catch (restoreError) {
      console.error(`RESTORE_SAFETY_NET_ERROR: ${restoreError?.message || restoreError}`);
    }
  }

  const pid = device.getPid();
  const logcat = captureLogcat(device, evidence, `${CASE_NAME}-logcat.txt`, attemptLogcatStart, pid);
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
    flow: 'a11y-chart',
    case: CASE_NAME,
    config,
    runId: evidence.runId,
    deviceType: info.deviceType,
    emulator: info.emulator,
    gitHead: evidence.gitHead,
    git: evidence.git,
    startedAt,
    finishedAt,
    expoUrl: EXPO_URL,
    device: info,
    initial,
    final: {
      fontScale: device.getFontScale(),
      density: device.getScreen({ refresh: true }).density,
      overrideDensity: device.getScreen({ refresh: true }).overrideDensity ?? null,
    },
    summary,
    checks: checks.checks,
    screenshots: evidence.screenshots,
    runtimeErrors: logcat.errorLines,
    logcatStart: attemptLogcatStart,
    logcatPid: pid,
    attemptsUsed,
    error: failure ? String(failure?.stack || failure) : null,
  };
  const reportName = `a11y-chart-${CASE_NAME}-${evidence.runId}.json`;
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
}

main().catch((error) => {
  console.error('A11Y_FLOW_ERROR:', error?.stack || error);
  process.exitCode = 1;
});
