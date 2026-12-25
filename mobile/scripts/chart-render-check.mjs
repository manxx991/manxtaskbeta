/**
 * Component rendering regression check untuk chart M4C.1.
 *
 * Membundel ReportScreen dan chart components dengan mock primitif React Native
 * (View/Text), tetapi memakai react-native-svg asli. Hasil render diperiksa sebagai
 * markup: wiring ReportScreen -> monthlyReportData -> chart, mounting, conditional
 * empty/non-empty, geometri bar, jumlah circle donut, light/dark token, dan input aman.
 *
 * Ini BUKAN bukti visual Android fisik; physical Android QA tetap manual.
 * Jalankan dari folder mobile:
 *   node scripts/chart-render-check.mjs
 */
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { rolldown } from 'rolldown';

const slash = (value) => value.replace(/\\/g, '/');
const mobileDir = slash(fileURLToPath(new URL('..', import.meta.url))).replace(/\/$/, '');
const rootDir = slash(fileURLToPath(new URL('../..', import.meta.url))).replace(/\/$/, '');
const entry = `${mobileDir}/scripts/chart-render/entry.tsx`;
const outDir = mkdtempSync(join(tmpdir(), 'manxtask-chart-render-'));
const outFile = join(outDir, 'bundle.mjs');

const countMatches = (text, needle) => text.split(needle).length - 1;

try {
  const bundle = await rolldown({
    input: entry,
    platform: 'node',
    onwarn(warning) {
      if (warning.code === 'MODULE_LEVEL_DIRECTIVE') return;
      console.warn(warning.message ?? warning);
    },
    plugins: [
      {
        name: 'chart-render-mocks',
        resolveId(source) {
          if (source === 'react-native') {
            return { id: `${mobileDir}/scripts/chart-render/mock-react-native.tsx` };
          }
          if (source === 'react-native-svg') {
            return { id: `${mobileDir}/node_modules/react-native-svg/lib/commonjs/index.js` };
          }
          if (source === '@/theme') {
            return { id: `${mobileDir}/scripts/chart-render/mock-theme.ts` };
          }
          if (source === '@/store/NativeStoreProvider') {
            return { id: `${mobileDir}/scripts/chart-render/mock-store.ts` };
          }
          if (source === 'expo-router') {
            return { id: `${mobileDir}/scripts/chart-render/mock-expo-router.ts` };
          }
          if (source === '@expo/vector-icons/Ionicons') {
            return { id: `${mobileDir}/scripts/chart-render/mock-icons.tsx` };
          }
          if (source === 'react-native-safe-area-context') {
            return { id: `${mobileDir}/scripts/chart-render/mock-safe-area.tsx` };
          }
          if (source === '@/components') {
            return { id: `${mobileDir}/scripts/chart-render/mock-components.tsx` };
          }
          if (source.startsWith('@/')) {
            return { id: `${mobileDir}/src/${source.slice(2)}.ts` };
          }
          if (source.startsWith('@manxtask/core/')) {
            return { id: `${rootDir}/src/core/${source.slice('@manxtask/core/'.length)}.ts` };
          }
          return null;
        },
      },
    ],
  });
  await bundle.write({ file: outFile, format: 'esm' });
  await bundle.close();

  const mod = await import(pathToFileURL(outFile).href);

  // 1. Report screen wiring: fixture November 2026.
  const light = mod.renderReport('2026-11', 'light');
  for (const expected of [
    'Laporan November 2026',
    'Pemasukan periode',
    '+Rp500.000',
    'Pengeluaran periode',
    '-Rp100.000',
    'Selisih bersih (net cash flow)',
    '+Rp400.000',
    'Grafik aktivitas keuangan',
    'Pengeluaran per kategori',
    'Total pengeluaran',
    'Makanan',
    'Transportasi',
    'Pendidikan',
    'Rp50.000',
    'Rp30.000',
    'Rp20.000',
    '50% dari total pengeluaran',
  ]) {
    assert.ok(light.includes(expected), `ReportScreen harus menampilkan: ${expected}`);
  }
  assert.ok(
    light.includes('data-testid="financial-trend-chart"'),
    'FinancialTrendChart harus ter-mount di ReportScreen',
  );
  assert.ok(
    light.includes('data-testid="category-breakdown-chart"'),
    'CategoryBreakdownChart harus ter-mount di ReportScreen',
  );

  // 2. Bar geometry: income 500k -> 140dp; expenses 50k -> 14dp, 30k -> 8dp, 20k -> 6dp.
  assert.ok(light.includes('height:140px'), 'bar pemasukan Rp500.000 harus 140 dp');
  assert.ok(light.includes('height:14px'), 'bar pengeluaran Rp50.000 harus 14 dp');
  assert.ok(light.includes('height:8px'), 'bar pengeluaran Rp30.000 harus 8 dp');
  assert.ok(light.includes('height:6px'), 'bar pengeluaran Rp20.000 harus 6 dp');
  assert.ok(light.includes('background-color:#166534'), 'bar pemasukan light memakai token success');
  assert.ok(light.includes('background-color:#2563EB'), 'bar pengeluaran light memakai token primary');
  assert.ok(light.includes('data-strokedasharray'), 'donut segment harus memakai strokeDasharray');

  // 3. Donut geometry: 1 track circle + 3 segmen = 4 circle.
  assert.equal(countMatches(light, 'data-native="RNSVGCircle"'), 4);
  assert.ok(light.includes('#CBD5E1'), 'track donut light memakai progressTrack');

  // 4. Tidak ada nilai tidak valid pada markup.
  assert.equal(light.includes('NaN'), false);
  assert.equal(light.includes('Infinity'), false);

  // 5. Dark mode memakai token gelap.
  const dark = mod.renderReport('2026-11', 'dark');
  assert.ok(dark.includes('background-color:#86EFAC'), 'bar pemasukan dark memakai token success gelap');
  assert.ok(dark.includes('background-color:#60A5FA'), 'bar pengeluaran dark memakai token primary gelap');
  assert.ok(dark.includes('#26344D'), 'track donut dark memakai progressTrack gelap');
  assert.equal(dark.includes('NaN'), false);
  assert.equal(dark.includes('Infinity'), false);

  // 6. Empty period: empty state, tidak ada circle/bar, tidak ada NaN.
  const empty = mod.renderReport('2026-12', 'light');
  assert.ok(empty.includes('Belum ada aktivitas pada Desember 2026'));
  assert.ok(empty.includes('Belum ada pengeluaran'));
  assert.equal(empty.includes('data-native="RNSVGCircle"'), false);
  assert.equal(empty.includes('height:140px'), false);
  assert.equal(empty.includes('NaN'), false);
  assert.equal(empty.includes('Infinity'), false);

  // 7. Satu kategori 100%.
  const single = mod.renderDonut(
    [
      {
        categoryId: 'only',
        name: 'Hanya',
        archived: false,
        total: 100_000,
        percent: 100,
      },
    ],
    100_000,
  );
  assert.equal(countMatches(single, 'data-native="RNSVGCircle"'), 2);
  assert.ok(single.includes('100% dari total pengeluaran'));

  // 8. Banyak kategori: semua nama tetap ada, circle = track + 8 segmen.
  const manyItems = Array.from({ length: 8 }, (_, index) => ({
    categoryId: `cat-${index + 1}`,
    name: `Kategori ${index + 1}`,
    archived: index === 7,
    total: 12_500,
    percent: 12.5,
  }));
  const many = mod.renderDonut(manyItems, 100_000);
  assert.equal(countMatches(many, 'data-native="RNSVGCircle"'), 9);
  for (const item of manyItems) {
    assert.ok(many.includes(item.name), `legenda harus memuat ${item.name}`);
  }
  assert.ok(many.includes('Kategori 8 (diarsipkan)'));
  assert.equal(many.includes('NaN'), false);

  // 9. Data tidak valid: NaN/Infinity pada trend tidak membuat NaN atau crash.
  const invalid = mod.renderTrend([
    {
      key: 'invalid',
      startDate: '',
      endDate: '',
      label: 'Invalid',
      income: Number.NaN,
      expense: Number.POSITIVE_INFINITY,
      transactionCount: 0,
    },
  ]);
  assert.ok(invalid.includes('Belum ada aktivitas pada November 2026'));
  assert.equal(invalid.includes('NaN'), false);
  assert.equal(invalid.includes('Infinity'), false);

  // 10. Nominal besar: label sumbu ringkas dan nominal penuh tetap aman.
  const large = mod.renderTrend([
    {
      key: 'large',
      startDate: '2026-11-01',
      endDate: '2026-11-07',
      label: '1–7 Nov',
      income: 1_000_000_000_000,
      expense: 0,
      transactionCount: 1,
    },
  ]);
  assert.ok(large.includes('Rp1 T'));
  assert.ok(large.includes('Rp1.000.000.000.000'));
  assert.equal(large.includes('NaN'), false);

  console.log(
    'PASS chart-render-check: ReportScreen wiring, grouped bar geometry, donut segments, light/dark, empty, single/many category, invalid data, large amount.',
  );
} finally {
  rmSync(outDir, { recursive: true, force: true });
}
