import { test } from 'node:test';
import assert from 'node:assert/strict';
import { planCommit } from '../../src/core/commit';
import {
  createCategory,
  createTransaction,
  removeOrArchiveCategory,
  updateCategory,
  updateTransaction,
} from '../../src/core/commands/transactionCommands';
import { removeDemo } from '../../src/core/demo';
import {
  balanceOf,
  monthlyReportData,
  walletBalances,
} from '../../src/core/finance';
import {
  formatCompactRupiah,
  monthKey,
} from '../../src/core/format';
import { emptyState, type AppState } from '../../src/core/types';
import {
  CHART_FIXTURE_BATCH_ID,
  CHART_FIXTURE_CATEGORIES,
  CHART_FIXTURE_EXPECTED,
  CHART_FIXTURE_WEEKS,
  buildChartFixture,
  chartFixturePeriod,
} from '../src/features/finance/financeFixtures';
import {
  DONUT_COLOR_KEYS,
  DONUT_PALETTE_SIZE,
  barWidthPercent,
  donutDash,
  donutSegments,
  niceAxisMax,
  trendBarHeight,
  trendGridValues,
  weekAxisLabel,
} from '../src/features/finance/analyticsState';

const UID_A = 'user-a';
const FIXED_NOW = new Date(2026, 11, 24, 10, 0, 0);
const NOW = FIXED_NOW.toISOString();
let idCounter = 0;
const nextId = () => `m4c-chart-test-${++idCounter}`;

function commit(
  state: AppState,
  mutate: (current: AppState) => AppState,
  uid = UID_A,
): AppState {
  const plan = planCommit(state, mutate, { uid, now: () => NOW, nextId });
  assert.equal(plan.ok, true, plan.error);
  if (!plan.candidate) throw new Error('candidate harus ada');
  return plan.candidate;
}

function chartFixture(): AppState {
  const plan = buildChartFixture({ ...emptyState, currentUserId: UID_A }, UID_A, FIXED_NOW);
  assert.equal(plan.ok, true);
  if (!plan.ok) throw new Error('fixture grafik harus valid');
  return plan.state;
}

function assertAllFinite(values: number[], context: string): void {
  for (const value of values) {
    assert.equal(Number.isFinite(value), true, `${context}: ${value}`);
  }
}

test('fixture grafik deterministik: ringkasan, minggu, kategori, dompet', () => {
  const period = chartFixturePeriod(FIXED_NOW);
  assert.equal(period, '2026-11');
  assert.equal(chartFixturePeriod(new Date(2027, 0, 15, 10, 0, 0)), '2026-12');

  const state = chartFixture();
  const report = monthlyReportData(state, period, UID_A);

  assert.deepEqual(report.summary, {
    periodYearMonth: '2026-11',
    income: CHART_FIXTURE_EXPECTED.income,
    expense: CHART_FIXTURE_EXPECTED.expense,
    net: CHART_FIXTURE_EXPECTED.net,
    transactionCount: 4,
  });
  assert.equal(report.isEmpty, false);
  assert.deepEqual(report.budget, {
    limit: CHART_FIXTURE_EXPECTED.budgetLimit,
    used: CHART_FIXTURE_EXPECTED.budgetUsed,
    remaining: CHART_FIXTURE_EXPECTED.budgetRemaining,
    over: false,
    percent: CHART_FIXTURE_EXPECTED.budgetPercent,
  });
  assert.equal(report.progress?.percentActual, 50);
  assert.equal(report.progress?.percentBar, 50);
  assert.equal(report.progress?.overAmount, 0);

  assert.deepEqual(
    report.categoryBreakdown.map((row) => ({
      name: row.name,
      total: row.total,
      percent: row.percent,
      archived: row.archived,
    })),
    CHART_FIXTURE_CATEGORIES.map((row) => ({
      name: row.name,
      total: row.total,
      percent: row.percent,
      archived: false,
    })),
  );
  assert.equal(
    report.categoryBreakdown.reduce((acc, row) => acc + row.total, 0),
    report.summary.expense,
  );

  // Bulan sebelumnya 30 hari -> 5 bucket minggu (1-7, 8-14, 15-21, 22-28, 29-30).
  assert.equal(report.weeklyTrend.length, 5);
  for (let index = 0; index < 4; index += 1) {
    assert.equal(report.weeklyTrend[index].income, CHART_FIXTURE_WEEKS[index].income);
    assert.equal(report.weeklyTrend[index].expense, CHART_FIXTURE_WEEKS[index].expense);
  }
  assert.equal(report.weeklyTrend[4].income, 0);
  assert.equal(report.weeklyTrend[4].expense, 0);
  assert.equal(report.weeklyTrend[0].startDate, '2026-11-01');
  assert.equal(report.weeklyTrend[0].endDate, '2026-11-07');
  assert.equal(report.weeklyTrend[4].startDate, '2026-11-29');
  assert.equal(report.weeklyTrend[4].endDate, '2026-11-30');
  assert.equal(report.weeklyTrend[0].label, '1–7 Nov');

  assert.equal(
    report.weeklyTrend.reduce((acc, bucket) => acc + bucket.income, 0),
    report.summary.income,
  );
  assert.equal(
    report.weeklyTrend.reduce((acc, bucket) => acc + bucket.expense, 0),
    report.summary.expense,
  );
  assert.equal(
    report.weeklyTrend.reduce((acc, bucket) => acc + bucket.transactionCount, 0),
    report.summary.transactionCount,
  );

  // Transfer internal Rp25.000 tidak masuk ringkasan/grafik/kategori/anggaran.
  assert.equal(state.transfers.length, 1);
  assert.equal(state.transfers[0].amountMinor, 25_000);
  assert.deepEqual(walletBalances(state, UID_A), {
    cash: CHART_FIXTURE_EXPECTED.cashAfter,
    cashless: CHART_FIXTURE_EXPECTED.cashlessAfter,
  });
  assert.equal(balanceOf(state, UID_A), CHART_FIXTURE_EXPECTED.totalAfter);

  assert.equal(state.categories.every((row) => row.isDemo === true), true);
  assert.equal(state.transactions.every((row) => row.isDemo === true), true);
  assert.equal(state.transfers.every((row) => row.isDemo === true), true);
  assert.equal(state.budgets.every((row) => row.isDemo === true), true);
  assert.equal(
    [
      ...state.categories,
      ...state.transactions,
      ...state.transfers,
      ...state.budgets,
    ].every((row) => row.demoBatchId === CHART_FIXTURE_BATCH_ID),
    true,
  );

  // Fixture kedua ditolak karena akun sudah memiliki data keuangan.
  const second = buildChartFixture(state, UID_A, FIXED_NOW);
  assert.equal(second.ok, false);
});

test('fixture grafik pada Februari (28 hari) tetap 4 bucket minggu yang benar', () => {
  const febNow = new Date(2026, 2, 15, 10, 0, 0);
  const period = chartFixturePeriod(febNow);
  assert.equal(period, '2026-02');
  const plan = buildChartFixture({ ...emptyState, currentUserId: UID_A }, UID_A, febNow);
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  const report = monthlyReportData(plan.state, period, UID_A);
  assert.equal(report.weeklyTrend.length, 4);
  assert.equal(report.weeklyTrend[0].income, 500_000);
  assert.equal(report.weeklyTrend[1].expense, 50_000);
  assert.equal(report.weeklyTrend[2].expense, 30_000);
  assert.equal(report.weeklyTrend[3].expense, 20_000);
  assert.equal(report.weeklyTrend[3].endDate, '2026-02-28');
  assert.equal(report.weeklyTrend.reduce((acc, row) => acc + row.expense, 0), 100_000);
});

test('donutSegments: 50/30/20, satu kategori, dua kategori, banyak kategori, kategori sangat kecil', () => {
  const items = [
    { categoryId: 'food', total: 50_000 },
    { categoryId: 'transport', total: 30_000 },
    { categoryId: 'education', total: 20_000 },
  ];
  const segments = donutSegments(items, 100_000);
  assert.equal(segments.length, 3);
  assert.deepEqual(
    segments.map((row) => row.fraction),
    [0.5, 0.3, 0.2],
  );
  assert.deepEqual(
    segments.map((row) => row.percent),
    [50, 30, 20],
  );
  assert.deepEqual(
    segments.map((row) => row.startFraction),
    [0, 0.5, 0.8],
  );
  assert.deepEqual(
    segments.map((row) => row.endFraction),
    [0.5, 0.8, 1],
  );
  assert.deepEqual(
    segments.map((row) => row.colorKey),
    [DONUT_COLOR_KEYS[0], DONUT_COLOR_KEYS[1], DONUT_COLOR_KEYS[2]],
  );

  const single = donutSegments([{ categoryId: 'only', total: 75_000 }], 75_000);
  assert.equal(single.length, 1);
  assert.equal(single[0].fraction, 1);
  assert.equal(single[0].percent, 100);
  assert.equal(single[0].startFraction, 0);
  assert.equal(single[0].endFraction, 1);

  const two = donutSegments(
    [
      { categoryId: 'a', total: 70_000 },
      { categoryId: 'b', total: 30_000 },
    ],
    100_000,
  );
  assert.deepEqual(
    two.map((row) => row.percent),
    [70, 30],
  );

  const manyItems = Array.from({ length: 8 }, (_, index) => ({
    categoryId: `cat-${index}`,
    total: 10_000 + index * 1_000,
  }));
  const manyTotal = manyItems.reduce((acc, row) => acc + row.total, 0);
  const many = donutSegments(manyItems, manyTotal);
  assert.equal(many.length, 8);
  // Palet berulang setelah DONUT_PALETTE_SIZE, tetapi semua kategori tetap ada.
  assert.equal(many[0].colorKey, many[DONUT_PALETTE_SIZE].colorKey);
  assert.equal(new Set(many.map((row) => row.categoryId)).size, 8);
  const manyEnd = many[many.length - 1].endFraction;
  assert.equal(Math.abs(manyEnd - 1) < 1e-9, true);
  assertAllFinite(
    many.flatMap((row) => [row.fraction, row.percent, row.startFraction, row.endFraction]),
    'segmen banyak kategori',
  );

  // Kategori sangat kecil tetap punya segmen walau persentase tampil 0.
  const tiny = donutSegments(
    [
      { categoryId: 'big', total: 99_999 },
      { categoryId: 'tiny', total: 1 },
    ],
    100_000,
  );
  assert.equal(tiny.length, 2);
  assert.equal(tiny[1].categoryId, 'tiny');
  assert.equal(tiny[1].fraction > 0, true);
  assert.equal(tiny[1].percent, 0);
  assert.equal(tiny[0].percent, 100);

  // Zero denominator / invalid input: tidak ada segmen, tidak ada NaN.
  assert.deepEqual(donutSegments(items, 0), []);
  assert.deepEqual(donutSegments(items, Number.NaN), []);
  assert.deepEqual(donutSegments(items, Number.POSITIVE_INFINITY), []);
  assert.deepEqual(
    donutSegments(
      [
        { categoryId: 'bad', total: Number.NaN },
        { categoryId: 'negative', total: -100 },
        { categoryId: 'good', total: 10_000 },
      ],
      10_000,
    ).map((row) => row.categoryId),
    ['good'],
  );
});

test('donutDash, niceAxisMax, trendGridValues, weekAxisLabel, dan formatCompactRupiah aman', () => {
  assert.deepEqual(donutDash(0.5, 100), { dash: 50, gap: 50 });
  assert.deepEqual(donutDash(1, 100), { dash: 100, gap: 0 });
  assert.deepEqual(donutDash(0, 100), { dash: 0, gap: 0 });
  assert.deepEqual(donutDash(Number.NaN, 100), { dash: 0, gap: 0 });
  assert.deepEqual(donutDash(0.5, Number.POSITIVE_INFINITY), { dash: 0, gap: 0 });
  assert.deepEqual(donutDash(2, 100), { dash: 100, gap: 0 });

  assert.equal(niceAxisMax(500_000), 500_000);
  assert.equal(niceAxisMax(400_000), 500_000);
  assert.equal(niceAxisMax(750_000), 1_000_000);
  assert.equal(niceAxisMax(1_000_000), 1_000_000);
  assert.equal(niceAxisMax(3), 5);
  assert.equal(niceAxisMax(0), 0);
  assert.equal(niceAxisMax(-10), 0);
  assert.equal(niceAxisMax(Number.NaN), 0);
  assert.equal(niceAxisMax(Number.POSITIVE_INFINITY), 0);

  assert.deepEqual(trendGridValues(500_000, 4), [
    0, 125_000, 250_000, 375_000, 500_000,
  ]);
  assert.deepEqual(trendGridValues(0, 4), [0]);
  assert.deepEqual(trendGridValues(Number.NaN, 4), [0]);

  assert.equal(weekAxisLabel({ startDate: '2026-11-01', endDate: '2026-11-07' }), '1–7');
  assert.equal(weekAxisLabel({ startDate: '2026-12-29', endDate: '2026-12-31' }), '29–31');
  assert.equal(weekAxisLabel({ startDate: '', endDate: '' }), '0–0');

  assert.equal(formatCompactRupiah(0), 'Rp0');
  assert.equal(formatCompactRupiah(500), 'Rp500');
  assert.equal(formatCompactRupiah(500_000), 'Rp500 rb');
  assert.equal(formatCompactRupiah(1_500_000), 'Rp1,5 jt');
  assert.equal(formatCompactRupiah(1_000_000_000), 'Rp1 M');
  assert.equal(formatCompactRupiah(1_000_000_000_000), 'Rp1 T');
  assert.equal(formatCompactRupiah(-500_000), '-Rp500 rb');
  assert.equal(formatCompactRupiah(Number.NaN), 'Rp0');
  assert.equal(formatCompactRupiah(Number.POSITIVE_INFINITY), 'Rp0');

  assert.equal(barWidthPercent(50, 100), 50);
  assert.equal(barWidthPercent(Number.NaN, 100), 0);
  assert.equal(barWidthPercent(100, 0), 0);
  assert.equal(trendBarHeight(100, 100, 140), 140);
  assert.equal(trendBarHeight(0, 100, 140), 0);
  assert.equal(trendBarHeight(Number.NaN, 100, 140), 0);
});

test('kategori arsip tetap muncul dan rename kategori tercermin pada laporan grafik', () => {
  let state = chartFixture();
  const period = chartFixturePeriod(FIXED_NOW);
  const educationId = `${CHART_FIXTURE_BATCH_ID}:${UID_A}:category:education`;
  state = commit(state, (current) =>
    removeOrArchiveCategory(current, educationId, '2026-12-24T11:00:00.000Z'),
  );
  let report = monthlyReportData(state, period, UID_A);
  let education = report.categoryBreakdown.find((row) => row.name === 'Pendidikan');
  assert.ok(education);
  assert.equal(education?.archived, true);
  assert.equal(education?.total, 20_000);
  assert.equal(education?.percent, 20);
  assert.equal(report.categoryBreakdown.length, 3);
  assert.equal(report.summary.expense, 100_000);

  const foodId = `${CHART_FIXTURE_BATCH_ID}:${UID_A}:category:food`;
  state = commit(state, (current) =>
    updateCategory(
      current,
      foodId,
      { name: 'Makanan & Minuman', transactionType: 'expense' },
      '2026-12-24T11:05:00.000Z',
    ),
  );
  report = monthlyReportData(state, period, UID_A);
  const renamed = report.categoryBreakdown.find(
    (row) => row.name === 'Makanan & Minuman',
  );
  assert.ok(renamed);
  assert.equal(renamed?.total, 50_000);
  assert.equal(renamed?.percent, 50);
  assert.equal(renamed?.archived, false);
  assert.equal(
    report.categoryBreakdown.some((row) => row.name === 'Makanan'),
    false,
  );
  assert.equal(
    report.categoryBreakdown.reduce((acc, row) => acc + row.total, 0),
    report.summary.expense,
  );
});

test('kategori hilang memakai fallback Tanpa kategori dan tetap masuk donut', () => {
  const state = chartFixture();
  const period = chartFixturePeriod(FIXED_NOW);
  const educationId = `${CHART_FIXTURE_BATCH_ID}:${UID_A}:category:education`;
  const withoutEducation = {
    ...state,
    categories: state.categories.filter((row) => row.id !== educationId),
  };
  const report = monthlyReportData(withoutEducation, period, UID_A);
  const missing = report.categoryBreakdown.find((row) => row.name === 'Tanpa kategori');
  assert.ok(missing);
  assert.equal(missing?.total, 20_000);
  assert.equal(missing?.percent, 20);
  assert.equal(missing?.archived, false);
  const segments = donutSegments(
    report.categoryBreakdown.map((row) => ({
      categoryId: row.categoryId,
      total: row.total,
    })),
    report.summary.expense,
  );
  assert.equal(segments.length, 3);
});

test('transfer internal pada fixture tidak mengubah grafik, kategori, maupun anggaran', () => {
  const withTransfer = chartFixture();
  const withoutTransfer: AppState = { ...withTransfer, transfers: [] };
  const period = chartFixturePeriod(FIXED_NOW);
  const a = monthlyReportData(withTransfer, period, UID_A);
  const b = monthlyReportData(withoutTransfer, period, UID_A);
  assert.deepEqual(a.summary, b.summary);
  assert.deepEqual(a.categoryBreakdown, b.categoryBreakdown);
  assert.deepEqual(a.weeklyTrend, b.weeklyTrend);
  assert.deepEqual(a.budget, b.budget);
  assert.notDeepEqual(
    walletBalances(withTransfer, UID_A),
    walletBalances(withoutTransfer, UID_A),
  );
  assert.deepEqual(walletBalances(withTransfer, UID_A), {
    cash: 105_000,
    cashless: 795_000,
  });
  assert.deepEqual(walletBalances(withoutTransfer, UID_A), {
    cash: 130_000,
    cashless: 770_000,
  });
  assert.equal(balanceOf(withTransfer, UID_A), balanceOf(withoutTransfer, UID_A));
});

test('periode kosong: summary nol, donut kosong, trend kosong, tidak ada NaN/Infinity', () => {
  const state = chartFixture();
  const emptyPeriod = monthKey(FIXED_NOW);
  const report = monthlyReportData(state, emptyPeriod, UID_A);
  assert.equal(report.isEmpty, true);
  assert.equal(report.summary.income, 0);
  assert.equal(report.summary.expense, 0);
  assert.equal(report.summary.net, 0);
  assert.equal(report.summary.transactionCount, 0);
  assert.deepEqual(report.categoryBreakdown, []);
  assert.equal(report.budget, null);
  assert.equal(report.weeklyTrend.length, 5);
  assert.equal(
    report.weeklyTrend.every((bucket) => bucket.income === 0 && bucket.expense === 0),
    true,
  );
  assert.deepEqual(donutSegments([], 0), []);
  assertAllFinite(
    report.weeklyTrend.flatMap((bucket) => [bucket.income, bucket.expense]),
    'periode kosong',
  );
});

test('edit tanggal lintas bulan memperbarui kedua periode dan grafik donut masing-masing', () => {
  let state = chartFixture();
  const period = chartFixturePeriod(FIXED_NOW);
  const educationTxId = `${CHART_FIXTURE_BATCH_ID}:${UID_A}:tx:education`;
  const educationId = `${CHART_FIXTURE_BATCH_ID}:${UID_A}:category:education`;
  const decDate = new Date(2026, 11, 10, 10, 0, 0).toISOString();
  state = commit(state, (current) =>
    updateTransaction(
      current,
      educationTxId,
      {
        type: 'expense',
        amountMinor: 20_000,
        categoryId: educationId,
        occurredAt: decDate,
        paymentType: 'cash',
      },
      '2026-12-24T11:10:00.000Z',
    ),
  );

  const nov = monthlyReportData(state, period, UID_A);
  const dec = monthlyReportData(state, '2026-12', UID_A);
  assert.equal(nov.summary.expense, 80_000);
  assert.equal(nov.summary.net, 420_000);
  assert.equal(nov.budget?.used, 80_000);
  assert.equal(nov.budget?.remaining, 120_000);
  assert.equal(nov.progress?.percentActual, 40);
  assert.deepEqual(
    nov.categoryBreakdown.map((row) => [row.name, row.total, row.percent]),
    [
      ['Makanan', 50_000, 62.5],
      ['Transportasi', 30_000, 37.5],
    ],
  );
  assert.equal(nov.weeklyTrend[3].expense, 0);

  assert.equal(dec.summary.income, 0);
  assert.equal(dec.summary.expense, 20_000);
  assert.equal(dec.summary.net, -20_000);
  assert.deepEqual(
    dec.categoryBreakdown.map((row) => [row.name, row.total, row.percent]),
    [['Pendidikan', 20_000, 100]],
  );
  assert.equal(dec.weeklyTrend[1].expense, 20_000);
});

test('removeDemo membersihkan fixture grafik tanpa menghapus data pribadi', () => {
  let state = chartFixture();
  state = commit(state, (current) =>
    createCategory(current, UID_A, 'personal-cat', { name: 'Pribadi', transactionType: 'expense' }, NOW),
  );
  state = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'personal-tx',
      {
        type: 'expense',
        amountMinor: 12_000,
        categoryId: 'personal-cat',
        occurredAt: FIXED_NOW.toISOString(),
        paymentType: 'cash',
      },
      NOW,
    ),
  );
  const cleaned = removeDemo(state, UID_A);
  assert.equal(cleaned.state.transactions.length, 1);
  assert.equal(cleaned.state.transactions[0].id, 'personal-tx');
  assert.equal(cleaned.state.transfers.length, 0);
  assert.equal(cleaned.state.budgets.length, 0);
  assert.equal(cleaned.state.categories.length, 1);
  assert.equal(cleaned.state.walletSetupsByOwner[UID_A], undefined);
});
