import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CommitQueue } from '../../src/application/commitQueue';
import { scopeState } from '../../src/core/access';
import { planCommit } from '../../src/core/commit';
import {
  createTransaction,
  deleteTransaction,
  type TransactionInput,
} from '../../src/core/commands/transactionCommands';
import { saveOpeningBalance, transferWallet } from '../../src/core/commands/walletCommands';
import { removeDemo, seedDemo } from '../../src/core/demo';
import {
  balanceOf,
  budgetUsage,
  categoryName,
  sumByType,
  transactionsOfMonth,
  walletBalances,
} from '../../src/core/finance';
import {
  formatDateShort,
  formatRupiah,
  formatSigned,
  localDateKey,
  monthKey,
} from '../../src/core/format';
import { walletSetupFor } from '../../src/core/migrate';
import {
  MAX_AMOUNT_MINOR,
  parseAmount,
} from '../../src/core/money';
import { emptyState, type AppState } from '../../src/core/types';
import {
  HISTORY_TYPE_FILTERS,
  buildHistoryItems,
  filterHistoryItems,
  findFinanceDetail,
  groupHistoryByDate,
  shiftMonth,
  validateOpeningBalanceDraft,
  walletDisplayLabel,
} from '../src/features/finance/financeState';
import {
  FINANCE_FIXTURE_BATCH_ID,
  FINANCE_FIXTURE_EXPECTED,
  buildFinanceFixture,
} from '../src/features/finance/financeFixtures';

const UID_A = 'user-a';
const UID_B = 'user-b';
const NOW = '2026-12-24T10:00:00.000Z';
let idCounter = 0;
const nextId = () => `fin-test-${++idCounter}`;

function commit(
  state: AppState,
  mutate: (current: AppState) => AppState,
  uid = UID_A,
  nowIso = NOW,
): AppState {
  const plan = planCommit(state, mutate, { uid, now: () => nowIso, nextId });
  assert.equal(plan.ok, true, plan.error);
  assert.ok(plan.candidate);
  return plan.candidate;
}

function addTx(
  state: AppState,
  id: string,
  input: Partial<TransactionInput> = {},
  uid = UID_A,
): AppState {
  return commit(
    state,
    (current) =>
      createTransaction(
        current,
        uid,
        id,
        {
          type: 'expense',
          amountMinor: 25_000,
          categoryId: 'cat-default',
          occurredAt: '2026-12-24T08:00:00.000Z',
          paymentType: 'cash',
          ...input,
        },
        NOW,
      ),
    uid,
  );
}

function fixtureState(now = new Date(2026, 11, 24, 10, 0, 0)): AppState {
  const plan = buildFinanceFixture({ ...emptyState, currentUserId: UID_A }, UID_A, now);
  assert.equal(plan.ok, true);
  if (!plan.ok) throw new Error('fixture harus valid');
  return plan.state;
}

test('empty finance state: saldo, transaksi, anggaran, dan riwayat kosong', () => {
  assert.deepEqual(walletBalances(emptyState, UID_A), { cash: 0, cashless: 0 });
  assert.equal(balanceOf(emptyState, UID_A), 0);
  assert.deepEqual(transactionsOfMonth(emptyState, '2026-12'), []);
  assert.equal(budgetUsage(emptyState, '2026-12'), null);
  assert.deepEqual(buildHistoryItems(emptyState, UID_A), []);
});

test('wallet setup valid mencatat saldo awal dan operasi pending walletSetup', () => {
  const state = commit(emptyState, (current) =>
    saveOpeningBalance(current, UID_A, {
      openingCash: 200_000,
      openingCashless: 300_000,
      startDate: '2026-12-24',
    }),
  );
  const setup = walletSetupFor(state, UID_A);
  assert.equal(setup.openingCash, 200_000);
  assert.equal(setup.openingCashless, 300_000);
  assert.equal(setup.startDate, '2026-12-24');
  assert.equal(state.syncQueue.length, 1);
  assert.equal(state.syncQueue[0].entityType, 'walletSetup');
  assert.equal(state.syncQueue[0].operationKind, 'create');
});

test('validasi opening balance: kosong, nol, negatif, nonnumerik, safe integer, tanggal', () => {
  const emptyCash = validateOpeningBalanceDraft({
    cash: '',
    cashless: '300000',
    startDate: '2026-12-24',
  });
  assert.equal(emptyCash.ok, false);
  if (!emptyCash.ok) assert.equal(emptyCash.errors.cash, 'Nominal perlu diisi');

  const zeros = validateOpeningBalanceDraft({
    cash: '0',
    cashless: '0',
    startDate: '2026-12-24',
  });
  assert.equal(zeros.ok, true);
  if (zeros.ok) {
    assert.equal(zeros.openingCash, 0);
    assert.equal(zeros.openingCashless, 0);
    assert.equal(zeros.total, 0);
  }

  const negative = validateOpeningBalanceDraft({
    cash: '-1000',
    cashless: '0',
    startDate: '2026-12-24',
  });
  assert.equal(negative.ok, false);
  if (!negative.ok) assert.match(negative.errors.cash ?? '', /tanpa tanda|angka bulat/i);

  const nonNumeric = validateOpeningBalanceDraft({
    cash: 'abc',
    cashless: '0',
    startDate: '2026-12-24',
  });
  assert.equal(nonNumeric.ok, false);
  if (!nonNumeric.ok) assert.match(nonNumeric.errors.cash ?? '', /angka bulat/i);

  const decimal = validateOpeningBalanceDraft({
    cash: '12.5',
    cashless: '0',
    startDate: '2026-12-24',
  });
  assert.equal(decimal.ok, false);

  const unsafe = validateOpeningBalanceDraft({
    cash: '9007199254740993',
    cashless: '0',
    startDate: '2026-12-24',
  });
  assert.equal(unsafe.ok, false);
  if (!unsafe.ok) assert.equal(unsafe.errors.cash, 'Nominal di luar batas angka yang didukung');

  const tooLarge = validateOpeningBalanceDraft({
    cash: '1000000000001',
    cashless: '0',
    startDate: '2026-12-24',
  });
  assert.equal(tooLarge.ok, false);
  if (!tooLarge.ok) assert.match(tooLarge.errors.cash ?? '', /melebihi batas/);

  const invalidDate = validateOpeningBalanceDraft({
    cash: '200000',
    cashless: '300000',
    startDate: '2026-02-30',
  });
  assert.equal(invalidDate.ok, false);
  if (!invalidDate.ok) assert.equal(invalidDate.errors.startDate, 'Tanggal mulai tidak valid');

  const valid = validateOpeningBalanceDraft({
    cash: '200000',
    cashless: '300000',
    startDate: '2026-12-24',
  });
  assert.equal(valid.ok, true);
  if (valid.ok) {
    assert.equal(valid.openingCash, 200_000);
    assert.equal(valid.openingCashless, 300_000);
    assert.equal(valid.total, 500_000);
  }
  assert.equal(MAX_AMOUNT_MINOR, 1_000_000_000_000);
});

test('fixture keuangan M4A: saldo, pemasukan, pengeluaran, transfer, anggaran', () => {
  const now = new Date(2026, 11, 24, 10, 0, 0);
  const state = fixtureState(now);
  const ym = monthKey(now);
  const wallets = walletBalances(state, UID_A);
  assert.deepEqual(wallets, {
    cash: FINANCE_FIXTURE_EXPECTED.cashAfter,
    cashless: FINANCE_FIXTURE_EXPECTED.cashlessAfter,
  });
  assert.equal(wallets.cash, 125_000);
  assert.equal(wallets.cashless, 725_000);
  assert.equal(balanceOf(state, UID_A), FINANCE_FIXTURE_EXPECTED.total);
  assert.equal(balanceOf(state, UID_A), 850_000);

  const txs = transactionsOfMonth(state, ym);
  assert.equal(txs.length, 4);
  assert.equal(sumByType(txs, 'income'), FINANCE_FIXTURE_EXPECTED.income);
  assert.equal(sumByType(txs, 'income'), 500_000);
  assert.equal(sumByType(txs, 'expense'), FINANCE_FIXTURE_EXPECTED.expense);
  assert.equal(sumByType(txs, 'expense'), 150_000);

  // Opening balance bukan pemasukan: hanya transaksi income yang dihitung.
  assert.equal(sumByType(txs, 'income'), 500_000);
  assert.notEqual(sumByType(txs, 'income'), 200_000 + 300_000 + 500_000);

  // Transfer internal ada, tetapi tidak masuk transactionsOfMonth/sumByType dan tidak mengubah total.
  assert.equal(state.transfers.length, 1);
  assert.equal(state.transfers[0].fromWallet, 'cash');
  assert.equal(state.transfers[0].toWallet, 'cashless');
  assert.equal(state.transfers[0].amountMinor, 50_000);
  assert.equal(balanceOf(state, UID_A), 850_000);
  assert.equal(
    sumByType(txs, 'expense'),
    25_000 + 50_000 + 75_000,
  );

  const usage = budgetUsage(state, ym);
  assert.deepEqual(usage, {
    limit: 500_000,
    used: 150_000,
    remaining: 350_000,
    over: false,
    percent: 30,
  });
  assert.equal(usage?.remaining, FINANCE_FIXTURE_EXPECTED.budgetRemaining);
  assert.equal(usage?.percent, FINANCE_FIXTURE_EXPECTED.budgetPercent);

  // Semua entri fixture bertanda Contoh dan memakai batch id fixture.
  assert.equal(state.categories.every((row) => row.isDemo === true), true);
  assert.equal(state.transactions.every((row) => row.isDemo === true), true);
  assert.equal(state.transfers.every((row) => row.isDemo === true), true);
  assert.equal(state.budgets.every((row) => row.isDemo === true), true);
  assert.equal(state.categories.every((row) => row.demoBatchId === FINANCE_FIXTURE_BATCH_ID), true);

  // Fixture berikutnya ditolak bila akun sudah punya data keuangan.
  const second = buildFinanceFixture(state, UID_A, now);
  assert.equal(second.ok, false);
});

test('batas bulan dan tahun: Desember vs Januari, shiftMonth', () => {
  const dec31 = new Date(2026, 11, 31, 23, 59, 0).toISOString();
  const jan1 = new Date(2027, 0, 1, 0, 1, 0).toISOString();

  let state = addTx(emptyState, 'tx-dec', {
    type: 'income',
    amountMinor: 100_000,
    occurredAt: dec31,
    paymentType: 'cash',
  });
  state = addTx(state, 'tx-jan', {
    type: 'expense',
    amountMinor: 40_000,
    occurredAt: jan1,
    paymentType: 'cashless',
  });

  assert.equal(transactionsOfMonth(state, '2026-12').length, 1);
  assert.equal(transactionsOfMonth(state, '2027-01').length, 1);
  assert.equal(sumByType(transactionsOfMonth(state, '2026-12'), 'income'), 100_000);
  assert.equal(sumByType(transactionsOfMonth(state, '2027-01'), 'expense'), 40_000);
  assert.equal(monthKey(new Date(dec31)), '2026-12');
  assert.equal(monthKey(new Date(jan1)), '2027-01');

  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2027-01', -1), '2026-12');
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 0), '2026-12');
});

test('sorting, grouping, filter transfer/income/expense konsisten', () => {
  let state = emptyState;
  state = addTx(state, 'tx-morning', {
    type: 'expense',
    amountMinor: 10_000,
    occurredAt: '2026-12-23T08:00:00.000Z',
    paymentType: 'cash',
  });
  state = addTx(state, 'tx-late', {
    type: 'income',
    amountMinor: 200_000,
    occurredAt: '2026-12-24T15:00:00.000Z',
    paymentType: 'cashless',
  });
  state = addTx(state, 'tx-mid', {
    type: 'expense',
    amountMinor: 20_000,
    occurredAt: '2026-12-24T09:00:00.000Z',
    paymentType: 'cash',
  });
  state = commit(state, (current) =>
    saveOpeningBalance(current, UID_A, {
      openingCash: 100_000,
      openingCashless: 0,
      startDate: '2026-12-24',
    }),
  );
  state = commit(state, (current) =>
    transferWallet(
      current,
      UID_A,
      'transfer-1',
      {
        fromWallet: 'cash',
        toWallet: 'cashless',
        amountMinor: 5_000,
        occurredAt: '2026-12-24T12:00:00.000Z',
      },
      NOW,
    ),
  );

  const items = buildHistoryItems(state, UID_A);
  assert.deepEqual(
    items.map((item) => item.id),
    ['tx-late', 'transfer-1', 'tx-mid', 'tx-morning'],
  );
  assert.equal(items[0].kind, 'transaction');
  assert.equal(items[1].kind, 'transfer');

  assert.deepEqual(
    HISTORY_TYPE_FILTERS.map((item) => item.label),
    ['Semua', 'Pemasukan', 'Pengeluaran', 'Transfer'],
  );
  assert.deepEqual(
    filterHistoryItems(items, 'transfer', '2026-12').map((item) => item.id),
    ['transfer-1'],
  );
  assert.deepEqual(
    filterHistoryItems(items, 'income', '2026-12').map((item) => item.id),
    ['tx-late'],
  );
  assert.deepEqual(
    filterHistoryItems(items, 'expense', '2026-12').map((item) => item.id),
    ['tx-mid', 'tx-morning'],
  );

  const groups = groupHistoryByDate(items);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].dateKey, '2026-12-24');
  assert.equal(groups[0].title, formatDateShort('2026-12-24T00:00:00'));
  assert.deepEqual(
    groups[0].data.map((item) => item.id),
    ['tx-late', 'transfer-1', 'tx-mid'],
  );
  assert.equal(groups[1].dateKey, '2026-12-23');
});

test('Rupiah formatting dan label dompet', () => {
  assert.equal(formatRupiah(0), 'Rp0');
  assert.equal(formatRupiah(850_000), 'Rp850.000');
  assert.equal(formatRupiah(-125_000), '-Rp125.000');
  assert.equal(formatSigned(500_000, 'income'), '+Rp500.000');
  assert.equal(formatSigned(150_000, 'expense'), '-Rp150.000');
  assert.equal(formatRupiah(1_234_567).includes(','), false);
  assert.equal(walletDisplayLabel('cash'), 'Cash');
  assert.equal(walletDisplayLabel('cashless'), 'Cashless');
});

test('parseAmount menolak NaN, Infinity, negatif, dan nilai tidak aman', () => {
  assert.equal(parseAmount('NaN').ok, false);
  assert.equal(parseAmount('Infinity').ok, false);
  assert.equal(parseAmount('-1').ok, false);
  assert.equal(parseAmount('1.5').ok, false);
  assert.equal(parseAmount('9007199254740993').ok, false);
  assert.equal(parseAmount('1000000000001').ok, false);
});

test('ownership isolation: riwayat, detail, dan saldo hanya milik akun aktif', () => {
  let raw = addTx(emptyState, 'tx-a', {
    type: 'income',
    amountMinor: 100_000,
    paymentType: 'cash',
    occurredAt: '2026-12-24T09:00:00.000Z',
  });
  raw = addTx(
    raw,
    'tx-b',
    {
      type: 'income',
      amountMinor: 900_000,
      paymentType: 'cashless',
      occurredAt: '2026-12-24T09:30:00.000Z',
    },
    UID_B,
  );
  const scopedA = scopeState(raw, UID_A);
  const scopedB = scopeState(raw, UID_B);

  assert.deepEqual(buildHistoryItems(scopedA, UID_A).map((item) => item.id), ['tx-a']);
  assert.deepEqual(buildHistoryItems(scopedB, UID_B).map((item) => item.id), ['tx-b']);
  assert.deepEqual(walletBalances(scopedA, UID_A), { cash: 100_000, cashless: 0 });
  assert.deepEqual(walletBalances(scopedB, UID_B), { cash: 0, cashless: 900_000 });
  assert.equal(findFinanceDetail(scopedA, 'tx-b', UID_A), null);
  assert.equal(findFinanceDetail(scopedA, 'tx-a', UID_B), null);

  const cross = planCommit(
    raw,
    (current) => deleteTransaction(current, 'tx-a', NOW),
    { uid: UID_B, now: () => NOW, nextId },
  );
  assert.equal(cross.ok, false);
  assert.match(cross.error ?? '', /akun lain/i);
});

test('invalid transaction detail: id tidak dikenal, kosong, atau terhapus', () => {
  const state = addTx(emptyState, 'tx-1', { amountMinor: 10_000 });
  assert.equal(findFinanceDetail(state, undefined, UID_A), null);
  assert.equal(findFinanceDetail(state, 'tidak-ada', UID_A), null);
  assert.equal(findFinanceDetail(state, 'tx-1', null), null);
  assert.equal(findFinanceDetail(state, 'tx-1', UID_B), null);
  assert.ok(findFinanceDetail(state, 'tx-1', UID_A));

  const deleted = commit(state, (current) => deleteTransaction(current, 'tx-1', NOW));
  assert.equal(findFinanceDetail(deleted, 'tx-1', UID_A), null);
});

test('transfer internal tampil sebagai transfer, bukan expense, dan detailnya dapat dibuka read-only', () => {
  let state = commit(emptyState, (current) =>
    saveOpeningBalance(current, UID_A, {
      openingCash: 100_000,
      openingCashless: 0,
      startDate: '2026-12-24',
    }),
  );
  state = commit(state, (current) =>
    transferWallet(
      current,
      UID_A,
      'transfer-detail',
      {
        fromWallet: 'cash',
        toWallet: 'cashless',
        amountMinor: 50_000,
        occurredAt: '2026-12-24T10:00:00.000Z',
      },
      NOW,
    ),
  );
  const items = buildHistoryItems(state, UID_A);
  assert.equal(items.length, 1);
  assert.equal(items[0].kind, 'transfer');
  const detail = findFinanceDetail(state, 'transfer-detail', UID_A);
  assert.ok(detail);
  assert.equal(detail.kind, 'transfer');
  if (detail.kind === 'transfer') {
    assert.equal(detail.transfer.fromWallet, 'cash');
    assert.equal(detail.transfer.toWallet, 'cashless');
    assert.equal(detail.transfer.note, undefined);
  }
  assert.equal(sumByType(transactionsOfMonth(state, '2026-12'), 'expense'), 0);
  assert.equal(sumByType(transactionsOfMonth(state, '2026-12'), 'income'), 0);
  assert.deepEqual(walletBalances(state, UID_A), { cash: 50_000, cashless: 50_000 });
});

test('gagal simpan wallet setup dan retry tidak membuat saldo/operasi ganda', async () => {
  let failOnce = true;
  const queue = new CommitQueue({
    raw: emptyState,
    save: async () => {
      if (failOnce) {
        failOnce = false;
        return false;
      }
      return true;
    },
    nextId,
    now: () => NOW,
  });
  queue.setSession(UID_A);

  const first = await queue.commit((current) =>
    saveOpeningBalance(current, UID_A, {
      openingCash: 200_000,
      openingCashless: 300_000,
      startDate: '2026-12-24',
    }),
  );
  assert.equal(first.ok, false);
  assert.equal(walletSetupFor(queue.getRaw(), UID_A).openingCash, 0);
  assert.equal(queue.getRaw().syncQueue.length, 0);

  const retried = await queue.retry();
  assert.equal(retried.outcome, 'saved');
  assert.equal(walletSetupFor(queue.getRaw(), UID_A).openingCash, 200_000);
  assert.equal(walletSetupFor(queue.getRaw(), UID_A).openingCashless, 300_000);
  assert.equal(queue.getRaw().syncQueue.length, 1);
  assert.equal(queue.getRaw().syncQueue[0].entityType, 'walletSetup');

  const resubmit = await queue.commit((current) =>
    saveOpeningBalance(current, UID_A, {
      openingCash: 200_000,
      openingCashless: 300_000,
      startDate: '2026-12-24',
    }),
  );
  assert.equal(resubmit.ok, true);
  assert.equal(resubmit.appended, 0);
  assert.deepEqual(Object.keys(queue.getRaw().walletSetupsByOwner), [UID_A]);
  assert.deepEqual(walletBalances(queue.getRaw(), UID_A), { cash: 200_000, cashless: 300_000 });
});

test('data contoh tidak menimpa wallet setup dan penghapusan data contoh mempertahankan data pengguna', () => {
  const withSetup = commit(emptyState, (current) =>
    saveOpeningBalance(current, UID_A, {
      openingCash: 200_000,
      openingCashless: 300_000,
      startDate: '2026-12-24',
    }),
  );
  const seedRejected = seedDemo(withSetup, UID_A, new Date(2026, 11, 24, 10, 0, 0));
  assert.equal(seedRejected.ok, false);
  assert.deepEqual(walletBalances(withSetup, UID_A), { cash: 200_000, cashless: 300_000 });

  const seedPlan = seedDemo({ ...emptyState, currentUserId: UID_A }, UID_A, new Date(2026, 11, 24, 10, 0, 0));
  assert.equal(seedPlan.ok, true);
  if (!seedPlan.ok) return;
  const withPersonal = addTx(seedPlan.state, 'tx-personal', {
    type: 'expense',
    amountMinor: 12_000,
    occurredAt: '2026-12-24T09:00:00.000Z',
    paymentType: 'cash',
    note: 'Data pengguna',
  });
  const cleaned = removeDemo(withPersonal, UID_A);
  assert.ok(cleaned.state.transactions.some((row) => row.id === 'tx-personal'));
  assert.equal(cleaned.state.transactions.filter((row) => row.isDemo).length, 0);
  assert.equal(cleaned.state.tasks.length, 0);
  assert.equal(cleaned.state.classes.length, 0);
  assert.equal(cleaned.state.categories.length, 0);
  assert.equal(cleaned.state.walletSetupsByOwner[UID_A], undefined);
});

test('Beranda dan Keuangan memakai shared state yang sama', () => {
  const state = scopeState(fixtureState(), UID_A);
  const homeWallets = walletBalances(state, UID_A);
  const financeWallets = walletBalances(state, UID_A);
  assert.deepEqual(homeWallets, financeWallets);
  assert.equal(balanceOf(state, UID_A), 850_000);
  assert.equal(buildHistoryItems(state, UID_A).length, 5);

  const updated = commit(state, (current) =>
    createTransaction(
      current,
      UID_A,
      'tx-extra',
      {
        type: 'expense',
        amountMinor: 10_000,
        categoryId: 'cat-default',
        occurredAt: '2026-12-24T11:00:00.000Z',
        paymentType: 'cash',
      },
      NOW,
    ),
  );
  assert.deepEqual(walletBalances(updated, UID_A), { cash: 115_000, cashless: 725_000 });
  assert.equal(balanceOf(updated, UID_A), 840_000);
  assert.equal(buildHistoryItems(updated, UID_A).length, 6);
  assert.equal(sumByType(transactionsOfMonth(updated, '2026-12'), 'expense'), 160_000);
  assert.equal(categoryName(updated, 'cat-default'), 'Tanpa kategori');
  assert.equal(localDateKey(new Date(updated.transactions[0].occurredAt)).length, 10);
});
