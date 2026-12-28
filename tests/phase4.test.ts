import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activeCategories,
  alive,
  balanceOf,
  budgetUsage,
  expenseByCategory,
  sumByType,
  transactionsOfMonth,
  walletBalances,
} from '../src/core/finance.ts';
import { activeSubjects } from '../src/core/study.ts';
import { emptyState, type AppState, type User } from '../src/core/types.ts';
import { MAX_AMOUNT_MINOR, parseAmount, validateTransfer } from '../src/core/money.ts';
import { applyCommit, guardOwnership, STORAGE_ERROR } from '../src/core/commit.ts';
import { activeUser, findOwned, resolveSingleOwner, scopeState } from '../src/core/access.ts';
import { migrateState } from '../src/core/migrate.ts';
import { DEMO_BATCH_ID, hasDemo, removeDemo, seedDemo, withWalletSetup } from '../src/core/demo.ts';
import {
  backupText,
  CORRUPT_BACKUP_KEY,
  corruptRaw,
  LEGACY_BACKUP_KEY,
  LEGACY_KEY,
  loadState,
  moveCorruptAside,
  saveState,
  STORAGE_KEY,
} from '../src/infrastructure/web/storageRepository.ts';
import { createPreviewAuth, PREVIEW_SESSION_KEY } from '../src/infrastructure/web/auth/preview.ts';
import { webKeyValueStore } from '../src/infrastructure/web/keyValueStore.ts';
import { createMemoryAuth } from '../src/core/auth/memory.ts';
import { upsertById } from '../src/core/upsert.ts';

/* ---------------- Data uji ---------------- */

const A = 'uid-a';
const B = 'uid-b';
const TS = '2026-12-01T00:00:00.000Z';
const base = { createdAt: TS, updatedAt: TS };

function account(id: string, name: string): User {
  return {
    ...base,
    id,
    ownerUid: id,
    displayName: name,
    email: `${name.toLowerCase().replace(/\s+/g, '-')}@manxtask.test`,
    studentType: 'mahasiswa',
    timezone: 'Asia/Jakarta',
    currencyCode: 'IDR',
  };
}

function fullState(): AppState {
  return {
    ...structuredClone(emptyState),
    currentUserId: A,
    users: [account(A, 'Akun A'), account(B, 'Akun B')],
    subjects: [
      { ...base, id: 'sub-a', ownerUid: A, name: 'Subjek A' },
      { ...base, id: 'sub-b', ownerUid: B, name: 'Subjek B' },
    ],
    tasks: [
      { ...base, id: 'task-a', ownerUid: A, subjectId: 'sub-a', title: 'Tugas A', dueAt: '2026-12-20T10:00:00.000Z', priority: 'sedang', status: 'belum' },
      { ...base, id: 'task-b', ownerUid: B, subjectId: 'sub-b', title: 'Tugas B', dueAt: '2026-12-20T10:00:00.000Z', priority: 'sedang', status: 'belum' },
    ],
    classes: [
      { ...base, id: 'class-a', ownerUid: A, subjectId: 'sub-a', weekday: 1, startLocalTime: '08:00', endLocalTime: '09:40' },
      { ...base, id: 'class-b', ownerUid: B, subjectId: 'sub-b', weekday: 2, startLocalTime: '10:00', endLocalTime: '11:40' },
    ],
    categories: [
      { ...base, id: 'cat-a', ownerUid: A, name: 'Kategori A', transactionType: 'expense' },
      { ...base, id: 'cat-b', ownerUid: B, name: 'Kategori B', transactionType: 'expense' },
    ],
    transactions: [
      { ...base, id: 'tx-a', ownerUid: A, type: 'expense', amountMinor: 25_000, currencyCode: 'IDR', occurredAt: '2026-12-10T10:00:00.000Z', categoryId: 'cat-a', paymentType: 'cash' },
      { ...base, id: 'tx-b', ownerUid: B, type: 'income', amountMinor: 900_000, currencyCode: 'IDR', occurredAt: '2026-12-10T10:00:00.000Z', categoryId: 'cat-b', paymentType: 'cash' },
    ],
    budgets: [
      { ...base, id: 'bud-a', ownerUid: A, periodYearMonth: '2026-12', limitMinor: 500_000, currencyCode: 'IDR' },
      { ...base, id: 'bud-b', ownerUid: B, periodYearMonth: '2026-12', limitMinor: 100_000, currencyCode: 'IDR' },
    ],
    transfers: [
      { ...base, id: 'tr-a', ownerUid: A, fromWallet: 'cash', toWallet: 'cashless', amountMinor: 10_000, occurredAt: '2026-12-11T10:00:00.000Z' },
      { ...base, id: 'tr-b', ownerUid: B, fromWallet: 'cash', toWallet: 'cashless', amountMinor: 5_000, occurredAt: '2026-12-11T10:00:00.000Z' },
    ],
    walletSetupsByOwner: {
      [A]: { openingCash: 250_000, openingCashless: 600_000 },
      [B]: { openingCash: 100_000, openingCashless: 50_000 },
    },
    syncQueue: [
      { operationId: 'op-a', ownerUid: A, entityType: 'task', entityId: 'task-a', operationKind: 'create', payload: { id: 'task-a' }, localSequence: 1, state: 'pending', retryCount: 0 },
      { operationId: 'op-b', ownerUid: B, entityType: 'task', entityId: 'task-b', operationKind: 'create', payload: { id: 'task-b' }, localSequence: 2, state: 'pending', retryCount: 0 },
    ],
  };
}

function accountState(id: string, name = 'Akun'): AppState {
  return { ...structuredClone(emptyState), currentUserId: id, users: [account(id, name)] };
}

const now = new Date();
const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
const thisMonth = (day: number, hour = 10) => new Date(now.getFullYear(), now.getMonth(), day, hour, 0).toISOString();
const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 15, 10, 0).toISOString();

/* ---------------- 3. Isolasi akun dan keamanan ---------------- */

test('isolasi akun A/B: semua koleksi, saldo awal, antrean, dan detail terbatas per UID', () => {
  const raw = fullState();
  const a = scopeState(raw, A);
  const b = scopeState(raw, B);

  assert.equal(a.currentUserId, A);
  assert.deepEqual(a.users.map((x) => x.id), [A]);
  assert.deepEqual(a.subjects.map((x) => x.id), ['sub-a']);
  assert.deepEqual(a.tasks.map((x) => x.id), ['task-a']);
  assert.deepEqual(a.classes.map((x) => x.id), ['class-a']);
  assert.deepEqual(a.categories.map((x) => x.id), ['cat-a']);
  assert.deepEqual(a.transactions.map((x) => x.id), ['tx-a']);
  assert.deepEqual(a.budgets.map((x) => x.id), ['bud-a']);
  assert.deepEqual(a.transfers.map((x) => x.id), ['tr-a']);
  assert.deepEqual(Object.keys(a.walletSetupsByOwner), [A]);
  assert.deepEqual(a.syncQueue.map((x) => x.operationId), ['op-a']);

  assert.equal(b.currentUserId, B);
  assert.deepEqual(b.users.map((x) => x.id), [B]);
  assert.deepEqual(b.subjects.map((x) => x.id), ['sub-b']);
  assert.deepEqual(b.tasks.map((x) => x.id), ['task-b']);
  assert.deepEqual(b.classes.map((x) => x.id), ['class-b']);
  assert.deepEqual(b.categories.map((x) => x.id), ['cat-b']);
  assert.deepEqual(b.transactions.map((x) => x.id), ['tx-b']);
  assert.deepEqual(b.budgets.map((x) => x.id), ['bud-b']);
  assert.deepEqual(b.transfers.map((x) => x.id), ['tr-b']);
  assert.deepEqual(Object.keys(b.walletSetupsByOwner), [B]);
  assert.deepEqual(b.syncQueue.map((x) => x.operationId), ['op-b']);

  // Akses detail langsung lewat ID akun lain tidak menemukan apa pun.
  assert.equal(findOwned(raw.tasks, 'task-b', A), undefined);
  assert.equal(findOwned(raw.transactions, 'tx-b', A), undefined);
  assert.equal(findOwned(raw.subjects, 'sub-b', A), undefined);
  assert.equal(findOwned(raw.tasks, 'task-a', A)?.id, 'task-a');
  assert.equal(activeUser(raw, A)?.id, A);
  assert.equal(activeUser(raw, B)?.id, B);

  // Tanpa sesi tidak ada data yang terlihat.
  const none = scopeState(raw, null);
  assert.equal(none.currentUserId, null);
  assert.equal(none.users.length + none.tasks.length + none.transactions.length + none.classes.length + none.syncQueue.length, 0);
  assert.deepEqual(none.walletSetupsByOwner, {});
});

test('saldo, anggaran, dan laporan hanya memakai data milik akun aktif', () => {
  const raw = fullState();

  // A: 250.000 + 600.000 - 25.000 belanja tunai - 10.000 transfer tunai = 215.000 / 610.000
  assert.deepEqual(walletBalances(scopeState(raw, A)), { cash: 215_000, cashless: 610_000 });
  assert.equal(balanceOf(scopeState(raw, A)), 825_000);
  // B: 100.000 + 50.000 + 900.000 masuk tunai - 5.000 transfer = 995.000 / 55.000
  assert.deepEqual(walletBalances(scopeState(raw, B)), { cash: 995_000, cashless: 55_000 });
  assert.equal(balanceOf(scopeState(raw, B)), 1_050_000);

  // Pertahanan berlapis: walletBalances dengan UID eksplisit tidak menghitung transaksi akun lain
  // walaupun menerima state gabungan.
  assert.deepEqual(walletBalances(raw, A), { cash: 215_000, cashless: 610_000 });
  assert.deepEqual(walletBalances(raw, B), { cash: 995_000, cashless: 55_000 });

  const a = scopeState(raw, A);
  const b = scopeState(raw, B);
  assert.equal(sumByType(transactionsOfMonth(a, '2026-12'), 'income'), 0);
  assert.equal(sumByType(transactionsOfMonth(a, '2026-12'), 'expense'), 25_000);
  assert.equal(budgetUsage(a, '2026-12')?.used, 25_000);

  assert.equal(sumByType(transactionsOfMonth(b, '2026-12'), 'income'), 900_000);
  assert.equal(sumByType(transactionsOfMonth(b, '2026-12'), 'expense'), 0);
  assert.equal(budgetUsage(b, '2026-12')?.used, 0);
  assert.deepEqual(expenseByCategory(b, '2026-12'), []);

  // Transfer dan saldo awal tidak masuk laporan pemasukan/pengeluaran.
  const txs = transactionsOfMonth(a, '2026-12');
  assert.equal(txs.some((t) => t.id.startsWith('tr-')), false);
  assert.equal(sumByType(txs, 'income') - sumByType(txs, 'expense'), -25_000);
});

test('commit menolak perubahan ini, berubah, hapus, atau rujukan data akun lain', () => {
  const raw = fullState();
  const save = () => true;

  // Ubah tugas B sebagai A.
  let res = applyCommit(raw, (s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === 'task-b' ? { ...t, title: 'Dibajak' } : t)) }), { uid: A, save });
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /akun lain/i);
  assert.equal(res.state, raw);

  // Hapus tugas B sebagai A.
  res = applyCommit(raw, (s) => ({ ...s, tasks: s.tasks.filter((t) => t.id !== 'task-b') }), { uid: A, save });
  assert.equal(res.ok, false);

  // Buat entitas dengan ownerUid B sebagai A.
  res = applyCommit(
    raw,
    (s) => ({
      ...s,
      tasks: [
        ...s.tasks,
        { ...base, id: 'task-x', ownerUid: B, title: 'Milik B', dueAt: '2026-12-22T10:00:00.000Z', priority: 'rendah', status: 'belum' },
      ],
    }),
    { uid: A, save },
  );
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /bukan milik akun aktif/i);

  // Ganti ownerUid tugas A menjadi B.
  res = applyCommit(raw, (s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === 'task-a' ? { ...t, ownerUid: B } : t)) }), { uid: A, save });
  assert.equal(res.ok, false);

  // Ubah profil B sebagai A.
  res = applyCommit(raw, (s) => ({ ...s, users: s.users.map((u) => (u.id === B ? { ...u, displayName: 'Dibajak' } : u)) }), { uid: A, save });
  assert.equal(res.ok, false);

  // Ubah dan hapus saldo awal B sebagai A.
  res = applyCommit(raw, (s) => ({ ...s, walletSetupsByOwner: { ...s.walletSetupsByOwner, [B]: { openingCash: 1, openingCashless: 0 } } }), { uid: A, save });
  assert.equal(res.ok, false);
  assert.match(res.error ?? '', /saldo awal akun lain/i);
  res = applyCommit(
    raw,
    (s) => {
      const setups = { ...s.walletSetupsByOwner };
      delete setups[B];
      return { ...s, walletSetupsByOwner: setups };
    },
    { uid: A, save },
  );
  assert.equal(res.ok, false);

  // guardOwnership adalah fungsi murni yang dapat dipanggil langsung.
  assert.ok(guardOwnership(raw, { ...raw, tasks: raw.tasks.map((t) => (t.id === 'task-b' ? { ...t, title: 'X' } : t)) }, A));
  assert.equal(guardOwnership(raw, raw, A), null);

  // Perubahan milik A sendiri diterima dan menghasilkan operasi pending ber-owner A.
  res = applyCommit(raw, (s) => ({ ...s, tasks: s.tasks.map((t) => (t.id === 'task-a' ? { ...t, title: 'Judul baru' } : t)) }), { uid: A, save });
  assert.equal(res.ok, true);
  assert.equal(res.state.tasks.find((t) => t.id === 'task-a')?.title, 'Judul baru');
  assert.equal(res.state.tasks.find((t) => t.id === 'task-b')?.title, 'Tugas B');
  const added = res.state.syncQueue.filter((op) => !raw.syncQueue.some((old) => old.operationId === op.operationId));
  assert.equal(added.length, 1);
  assert.equal(added[0].ownerUid, A);
  assert.equal(added[0].entityType, 'task');
  assert.equal(added[0].entityId, 'task-a');
  assert.equal(added[0].operationKind, 'update');
  assert.equal(added[0].state, 'pending');
});

test('ganti akun dengan perubahan pending: antrean A tetap milik A dan tidak diproses sebagai B', () => {
  const raw = fullState();
  const save = () => true;

  // B menambah tugas saat antrean A masih pending.
  const res = applyCommit(
    raw,
    (s) => ({
      ...s,
      tasks: [
        ...s.tasks,
        { ...base, id: 'task-b2', ownerUid: B, title: 'Tugas baru B', dueAt: '2026-12-22T10:00:00.000Z', priority: 'rendah', status: 'belum' },
      ],
    }),
    { uid: B, save },
  );
  assert.equal(res.ok, true);
  const newOps = res.state.syncQueue.filter((op) => !raw.syncQueue.some((old) => old.operationId === op.operationId));
  assert.equal(newOps.length, 1);
  assert.equal(newOps[0].ownerUid, B);
  assert.equal(newOps[0].entityId, 'task-b2');

  // Antrean A tidak tersentuh.
  const oldA = res.state.syncQueue.find((op) => op.operationId === 'op-a');
  assert.deepEqual(oldA, raw.syncQueue[0]);

  // Proyeksi akun B tidak pernah menampilkan operasi A, dan sebaliknya.
  const b = scopeState(res.state, B);
  assert.equal(b.syncQueue.every((op) => op.ownerUid === B), true);
  assert.equal(b.syncQueue.some((op) => op.entityId === 'task-a'), false);
  assert.equal(b.tasks.some((t) => t.id === 'task-a'), false);
  const a = scopeState(res.state, A);
  assert.equal(a.syncQueue.every((op) => op.ownerUid === A), true);
  assert.equal(a.syncQueue.some((op) => op.entityId === 'task-b2'), false);
  assert.equal(a.tasks.some((t) => t.id === 'task-b2'), false);

  // Tanpa akun aktif, commit ditolak dan tidak ada operasi yang memakai identitas kosong.
  const noUser = applyCommit(raw, (s) => ({ ...s, tasks: [] }), { uid: '', save });
  assert.equal(noUser.ok, false);
  assert.match(noUser.error ?? '', /Tidak ada akun aktif/);
});

test('mutasi transfer, saldo awal, anggaran, kategori, pelajaran, jadwal, dan tugas tercatat satu operasi masing-masing', () => {
  const raw = accountState(A, 'Akun A');
  const save = () => true;
  const mutation = (mutate: (s: AppState) => AppState) => {
    const res = applyCommit(raw, mutate, { uid: A, save });
    assert.equal(res.ok, true);
    const ops = res.state.syncQueue.filter((op) => !raw.syncQueue.some((old) => old.operationId === op.operationId));
    assert.equal(ops.length, 1);
    assert.equal(ops[0].ownerUid, A);
    assert.equal(ops[0].state, 'pending');
    return ops[0];
  };

  assert.equal(
    mutation((s) => ({
      ...s,
      walletSetupsByOwner: { ...s.walletSetupsByOwner, [A]: { openingCash: 250_000, openingCashless: 600_000 } },
    })).entityType,
    'walletSetup',
  );
  assert.equal(
    mutation((s) => ({
      ...s,
      transfers: [
        ...s.transfers,
        { ...base, id: 'tr-1', ownerUid: A, fromWallet: 'cash', toWallet: 'cashless', amountMinor: 100_000, occurredAt: thisMonth(5) },
      ],
    })).entityType,
    'transfer',
  );
  assert.equal(
    mutation((s) => ({
      ...s,
      transactions: [
        ...s.transactions,
        { ...base, id: 'tx-1', ownerUid: A, type: 'expense', amountMinor: 25_000, currencyCode: 'IDR', occurredAt: thisMonth(5), categoryId: 'cat-1', paymentType: 'cash' },
      ],
    })).entityType,
    'transaction',
  );
  assert.equal(
    mutation((s) => ({
      ...s,
      budgets: [...s.budgets, { ...base, id: 'bud-1', ownerUid: A, periodYearMonth: ym, limitMinor: 500_000, currencyCode: 'IDR' }],
    })).entityType,
    'budget',
  );
  assert.equal(
    mutation((s) => ({
      ...s,
      categories: [...s.categories, { ...base, id: 'cat-1', ownerUid: A, name: 'Makan', transactionType: 'expense' }],
    })).entityType,
    'category',
  );
  assert.equal(
    mutation((s) => ({
      ...s,
      subjects: [...s.subjects, { ...base, id: 'sub-1', ownerUid: A, name: 'Algoritma' }],
    })).entityType,
    'subject',
  );
  assert.equal(
    mutation((s) => ({
      ...s,
      classes: [...s.classes, { ...base, id: 'class-1', ownerUid: A, subjectId: 'sub-1', weekday: 1, startLocalTime: '08:00', endLocalTime: '09:40' }],
    })).entityType,
    'class',
  );
  assert.equal(
    mutation((s) => ({
      ...s,
      tasks: [...s.tasks, { ...base, id: 'task-1', ownerUid: A, title: 'Belajar', dueAt: thisMonth(5), priority: 'sedang', status: 'belum' }],
    })).entityType,
    'task',
  );
});

/* ---------------- 4. Integritas data dan persistensi ---------------- */

class FakeStorage {
  private data = new Map<string, string>();
  failGet = false;
  failSet: 'none' | 'quota' | 'error' = 'none';
  get length() {
    return this.data.size;
  }
  key(index: number) {
    return [...this.data.keys()][index] ?? null;
  }
  getItem(key: string): string | null {
    if (this.failGet) throw new Error('localStorage diblokir');
    return this.data.has(key) ? this.data.get(key)! : null;
  }
  setItem(key: string, value: string): void {
    if (this.failSet === 'quota') {
      const error = new Error('Kuota penyimpanan habis');
      error.name = 'QuotaExceededError';
      throw error;
    }
    if (this.failSet === 'error') throw new Error('Penulisan gagal');
    this.data.set(key, String(value));
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
  clear(): void {
    this.data.clear();
  }
  seed(entries: Record<string, string>): void {
    this.data = new Map(Object.entries(entries));
  }
  dump(): Record<string, string> {
    return Object.fromEntries(this.data);
  }
}

const storage = new FakeStorage();
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });

function storedState(extra: Partial<AppState> = {}): AppState {
  return {
    ...accountState(A, 'Akun A'),
    subjects: [{ ...base, id: 'sub-1', ownerUid: A, name: 'Algoritma' }],
    categories: [{ ...base, id: 'cat-1', ownerUid: A, name: 'Makan', transactionType: 'expense' }],
    transactions: [
      { ...base, id: 'tx-1', ownerUid: A, type: 'expense', amountMinor: 25_000, currencyCode: 'IDR', occurredAt: '2026-12-10T10:00:00.000Z', categoryId: 'cat-1', paymentType: 'cash' },
    ],
    walletSetupsByOwner: { [A]: { openingCash: 250_000, openingCashless: 600_000 } },
    ...extra,
  };
}

test('penyimpanan kosong memuat state kosong; simpan lalu muat ulang mengembalikan data yang sama', () => {
  storage.clear();
  const empty = loadState();
  assert.equal(empty.source, 'empty');
  assert.equal(empty.corrupt, false);
  assert.equal(empty.state.version, 2);
  assert.equal(empty.state.tasks.length, 0);

  const state = storedState();
  assert.equal(saveState(state), true);
  const loaded = loadState();
  assert.equal(loaded.source, 'stored');
  assert.equal(loaded.corrupt, false);
  assert.deepEqual(loaded.state.transactions.map((t) => t.id), ['tx-1']);
  assert.deepEqual(loaded.state.walletSetupsByOwner, state.walletSetupsByOwner);
});

test('data v1 dimigrasi, tetap punya backup, idempoten, dan mempertahankan transfer', () => {
  const legacy = {
    version: 1,
    currentUserId: A,
    users: [account(A, 'Akun A')],
    subjects: [{ ...base, id: 'sub-1', ownerUid: A, name: 'Algoritma' }],
    tasks: [
      { ...base, id: 'task-1', ownerUid: A, title: 'Tugas lama', dueAt: '2026-12-20T10:00:00.000Z', priority: 'sedang', status: 'belum' },
      { ...base, id: 'task-2', ownerUid: A, title: 'Tugas terhapus', dueAt: '2026-12-20T10:00:00.000Z', priority: 'rendah', status: 'selesai', deletedAt: '2026-12-02T00:00:00.000Z' },
    ],
    classes: [],
    categories: [{ ...base, id: 'cat-1', ownerUid: A, name: 'Makan', transactionType: 'expense' }],
    transactions: [
      { ...base, id: 'tx-1', ownerUid: A, type: 'expense', amountMinor: 25_000, currencyCode: 'IDR', occurredAt: '2026-12-10T10:00:00.000Z', categoryId: 'cat-1', paymentType: 'cash' },
    ],
    budgets: [{ ...base, id: 'bud-1', ownerUid: A, periodYearMonth: '2026-12', limitMinor: 500_000, currencyCode: 'IDR' }],
    transfers: [
      { ...base, id: 'tr-1', ownerUid: A, fromWallet: 'cash', toWallet: 'cashless', amountMinor: 50_000, occurredAt: '2026-12-11T10:00:00.000Z' },
    ],
    walletSetup: { openingCash: 120_000, openingCashless: 30_000 },
    syncQueue: [
      { operationId: 'op-1', ownerUid: A, entityType: 'task', entityId: 'task-1', operationKind: 'create', payload: { id: 'task-1' }, localSequence: 1, state: 'pending', retryCount: 0 },
    ],
    settings: { themePreference: 'dark', remindersEnabled: true, notificationPermission: 'granted' },
  };
  const rawLegacy = JSON.stringify(legacy);
  storage.seed({ [LEGACY_KEY]: rawLegacy });

  const first = loadState();
  assert.equal(first.corrupt, false);
  assert.equal(first.source, 'migrated');
  assert.equal(first.persisted, true);
  assert.equal(first.legacyAvailable, true);
  assert.deepEqual(first.state.transfers.map((t) => t.id), ['tr-1']);
  assert.equal(first.state.tasks.find((t) => t.id === 'task-2')?.deletedAt, '2026-12-02T00:00:00.000Z');
  assert.equal(first.state.budgets.length, 1);
  assert.equal(first.state.syncQueue.length, 1);
  assert.deepEqual(first.state.walletSetupsByOwner[A], { openingCash: 120_000, openingCashless: 30_000 });
  assert.equal(storage.getItem(LEGACY_BACKUP_KEY), rawLegacy);
  assert.notEqual(storage.getItem(STORAGE_KEY), null);

  const second = loadState();
  assert.equal(second.source, 'stored');
  assert.equal(second.corrupt, false);
  assert.deepEqual(second.state, first.state);

  // Migrasi murni dijalankan dua kali tetap menghasilkan state yang sama.
  const migratedOnce = migrateState(legacy, { now: TS });
  const migratedTwice = migrateState(migratedOnce.state, { now: TS });
  assert.equal(migratedOnce.corrupt, false);
  assert.equal(migratedOnce.changed, true);
  assert.equal(migratedTwice.changed, false);
  assert.deepEqual(migratedTwice.state, migratedOnce.state);
});

test('JSON rusak dan data tidak lengkap tidak ditimpa diam-diam', () => {
  storage.seed({ [STORAGE_KEY]: '{bukan json' });
  const brokenJson = loadState();
  assert.equal(brokenJson.corrupt, true);
  assert.equal(brokenJson.persisted, false);
  assert.equal(brokenJson.raw, '{bukan json');
  assert.equal(storage.getItem(STORAGE_KEY), '{bukan json');

  const incomplete = JSON.stringify({ version: 2, currentUserId: A, users: [], tasks: [{ id: 't1' }] });
  storage.seed({ [STORAGE_KEY]: incomplete });
  const brokenRows = loadState();
  assert.equal(brokenRows.corrupt, true);
  assert.match(brokenRows.message ?? '', /ownerUid|tidak dapat dibaca/);
  assert.equal(storage.getItem(STORAGE_KEY), incomplete);

  // Data v2 tanpa transfers/walletSetupsByOwner tetap termuat dan dimigrasi tanpa kehilangan transaksi.
  const partial = {
    version: 2,
    currentUserId: A,
    users: [account(A, 'Akun A')],
    subjects: [],
    tasks: [],
    classes: [],
    categories: [],
    transactions: [
      { ...base, id: 'tx-1', ownerUid: A, type: 'expense', amountMinor: 25_000, currencyCode: 'IDR', occurredAt: '2026-12-10T10:00:00.000Z', categoryId: 'cat-1', paymentType: 'cash' },
    ],
    budgets: [],
    syncQueue: [],
    settings: {},
  };
  storage.seed({ [STORAGE_KEY]: JSON.stringify(partial) });
  const loadedPartial = loadState();
  assert.equal(loadedPartial.corrupt, false);
  assert.equal(loadedPartial.persisted, true);
  assert.deepEqual(loadedPartial.state.transfers, []);
  assert.deepEqual(loadedPartial.state.walletSetupsByOwner, {});
  assert.deepEqual(loadedPartial.state.transactions.map((t) => t.id), ['tx-1']);

  // walletSetupsByOwner yang bukan objek adalah data rusak, bukan alasan menghapus data.
  const badSetups = JSON.stringify({ version: 2, users: [account(A, 'Akun A')], tasks: [], walletSetupsByOwner: 'rusak', settings: {} });
  storage.seed({ [STORAGE_KEY]: badSetups });
  const brokenSetups = loadState();
  assert.equal(brokenSetups.corrupt, true);
  assert.equal(storage.getItem(STORAGE_KEY), badSetups);
});

test('kegagalan penyimpanan (termasuk kuota habis) tidak mengubah state committed dan tidak menimpa data lama', () => {
  storage.clear();
  const committed = storedState();
  assert.equal(saveState(committed), true);
  const committedRaw = storage.getItem(STORAGE_KEY);

  const next = storedState({
    transactions: [
      ...committed.transactions,
      { ...base, id: 'tx-2', ownerUid: A, type: 'income', amountMinor: 90_000, currencyCode: 'IDR', occurredAt: '2026-12-12T10:00:00.000Z', categoryId: 'cat-1', paymentType: 'cash' },
    ],
  });

  storage.failSet = 'quota';
  const quotaSave = saveState(next);
  const quotaCommit = applyCommit(committed, () => next, { uid: A, save: saveState });
  storage.failSet = 'error';
  const errorSave = saveState(next);
  const errorCommit = applyCommit(committed, () => next, { uid: A, save: saveState });
  storage.failSet = 'none';

  assert.equal(quotaSave, false);
  assert.equal(errorSave, false);
  assert.equal(quotaCommit.ok, false);
  assert.equal(quotaCommit.error, STORAGE_ERROR);
  assert.equal(errorCommit.ok, false);
  assert.equal(errorCommit.error, STORAGE_ERROR);
  assert.equal(quotaCommit.state, committed);
  assert.equal(errorCommit.state, committed);
  assert.ok(quotaCommit.candidate);
  assert.equal(quotaCommit.candidate?.transactions.length, 2);
  // Data persisten tetap berisi state committed sebelumnya (inilah yang dibaca setelah reload).
  assert.equal(storage.getItem(STORAGE_KEY), committedRaw);

  const reloaded = loadState();
  assert.equal(reloaded.corrupt, false);
  assert.deepEqual(reloaded.state.transactions.map((t) => t.id), ['tx-1']);
});

test('data lama dengan kepemilikan ambigu disimpan sebagai residue dan tidak dibagikan ke akun mana pun', () => {
  const legacy = {
    version: 1,
    currentUserId: A,
    users: [account(A, 'Akun A'), account(B, 'Akun B')],
    subjects: [],
    tasks: [{ ...base, id: 'task-1', ownerUid: A, title: 'Tugas A', dueAt: '2026-12-20T10:00:00.000Z', priority: 'sedang', status: 'belum' }],
    classes: [],
    categories: [],
    transactions: [],
    budgets: [],
    walletSetup: { openingCash: 50_000, openingCashless: 10_000 },
    syncQueue: [],
    settings: {},
  };
  storage.seed({ [LEGACY_KEY]: JSON.stringify(legacy) });
  const loaded = loadState();
  assert.equal(loaded.corrupt, false);
  assert.deepEqual(loaded.state.walletSetupsByOwner, {});
  assert.equal(loaded.state.legacy?.walletSetup?.openingCash, 50_000);
  assert.deepEqual(loaded.state.legacy?.owners.sort(), [A, B].sort());
  assert.equal(loaded.state.tasks[0].ownerUid, A);
  assert.equal(storage.getItem(LEGACY_BACKUP_KEY), JSON.stringify(legacy));
  assert.equal(resolveSingleOwner(loaded.state), null);
});

test('data rusak dipindahkan ke cadangan terpisah sebelum mulai kosong', () => {
  storage.seed({ [STORAGE_KEY]: '{rusak' });
  assert.equal(moveCorruptAside(), true);
  assert.equal(storage.getItem(CORRUPT_BACKUP_KEY), '{rusak');
  assert.equal(storage.getItem(STORAGE_KEY), null);
  assert.equal(loadState().source, 'empty');
});

/* ---------------- 5. Regresi keuangan ---------------- */

function financeState(extra: Partial<AppState> = {}): AppState {
  return {
    ...accountState(A, 'Akun A'),
    categories: [{ ...base, id: 'cat-1', ownerUid: A, name: 'Makan', transactionType: 'expense' }],
    ...extra,
  };
}

test('pemasukan, pengeluaran, saldo awal dua dompet, dan transfer dua arah', () => {
  const state = financeState({
    walletSetupsByOwner: { [A]: { openingCash: 250_000, openingCashless: 600_000 } },
    transactions: [
      { ...base, id: 'tx-in', ownerUid: A, type: 'income', amountMinor: 50_000, currencyCode: 'IDR', occurredAt: thisMonth(3), categoryId: 'cat-1', paymentType: 'cashless' },
      { ...base, id: 'tx-out', ownerUid: A, type: 'expense', amountMinor: 20_000, currencyCode: 'IDR', occurredAt: thisMonth(4), categoryId: 'cat-1', paymentType: 'cash' },
    ],
    transfers: [
      { ...base, id: 'tr-1', ownerUid: A, fromWallet: 'cash', toWallet: 'cashless', amountMinor: 100_000, occurredAt: thisMonth(5) },
    ],
  });

  // Saldo awal Rp250.000 dan Rp600.000, transfer Rp100.000 -> Rp150.000 / Rp700.000 (PRD WAL contoh).
  let wallets = walletBalances(state);
  assert.deepEqual(wallets, { cash: 130_000, cashless: 750_000 });
  assert.equal(balanceOf(state), 880_000);

  // Transfer Rp100.000 dari Cashlate ke Cash juga memindahkan tanpa mengubah total.
  const transferredBack: AppState = {
    ...state,
    transfers: [
      ...state.transfers,
      { ...base, id: 'tr-2', ownerUid: A, fromWallet: 'cashless', toWallet: 'cash', amountMinor: 100_000, occurredAt: thisMonth(6) },
    ],
  };
  wallets = walletBalances(transferredBack);
  assert.deepEqual(wallets, { cash: 230_000, cashless: 650_000 });
  assert.equal(balanceOf(transferredBack), 880_000);
  assert.equal(balanceOf(transferredBack), balanceOf(state));
});

test('transfer tidak dihitung sebagai pemasukan, pengeluaran, atau pemakaian anggaran', () => {
  const state = financeState({
    walletSetupsByOwner: { [A]: { openingCash: 250_000, openingCashless: 600_000 } },
    transactions: [
      { ...base, id: 'tx-out', ownerUid: A, type: 'expense', amountMinor: 25_000, currencyCode: 'IDR', occurredAt: thisMonth(4), categoryId: 'cat-1', paymentType: 'cash' },
    ],
    transfers: [
      { ...base, id: 'tr-1', ownerUid: A, fromWallet: 'cash', toWallet: 'cashless', amountMinor: 100_000, occurredAt: thisMonth(5) },
    ],
    budgets: [{ ...base, id: 'bud-1', ownerUid: A, periodYearMonth: ym, limitMinor: 500_000, currencyCode: 'IDR' }],
  });
  const txs = transactionsOfMonth(state, ym);
  assert.equal(sumByType(txs, 'income'), 0);
  assert.equal(sumByType(txs, 'expense'), 25_000);
  const usage = budgetUsage(state, ym);
  assert.equal(usage?.used, 25_000);
  assert.equal(usage?.remaining, 475_000);
  assert.equal(usage?.percent, 5);
  assert.equal(usage?.over, false);
});

test('saldo awal tidak dihitung sebagai pendapatan atau anggaran', () => {
  const state = financeState({
    walletSetupsByOwner: { [A]: { openingCash: 1_000_000, openingCashless: 500_000 } },
    budgets: [{ ...base, id: 'bud-1', ownerUid: A, periodYearMonth: ym, limitMinor: 500_000, currencyCode: 'IDR' }],
  });
  assert.equal(balanceOf(state), 1_500_000);
  assert.equal(sumByType(transactionsOfMonth(state, ym), 'income'), 0);
  assert.equal(budgetUsage(state, ym)?.used, 0);
});

test('transfer melebihi saldo, dompet sama, nol, negatif, desimal, dan di luar batas ditolak', () => {
  const wallets = { cash: 250_000, cashless: 600_000 };
  assert.equal(validateTransfer(wallets, 'cash', 'cash', '50000'), 'Dompet asal dan tujuan harus berbeda');
  assert.equal(validateTransfer(wallets, 'cash', 'cashless', '250000'), null);
  assert.equal(validateTransfer(wallets, 'cash', 'cashless', '250001'), 'Saldo Cash tidak cukup (Rp250.000)');
  assert.equal(validateTransfer(wallets, 'cashless', 'cash', '600001'), 'Saldo Cashless tidak cukup (Rp600.000)');
  assert.equal(validateTransfer(wallets, 'cash', 'cashless', '0'), 'Nominal harus lebih dari nol');
  assert.equal(validateTransfer(wallets, 'cash', 'cashless', '-5000'), 'Nominal harus angka bulat tanpa tanda atau pemisah');
  assert.equal(validateTransfer(wallets, 'cash', 'cashless', '12.5'), 'Nominal harus angka bulat tanpa tanda atau pemisah');
  assert.equal(validateTransfer(wallets, 'cash', 'cashless', '1.000'), 'Nominal harus angka bulat tanpa tanda atau pemisah');

  assert.deepEqual(parseAmount('0'), { ok: false, error: 'Nominal harus lebih dari nol' });
  assert.deepEqual(parseAmount('0', { allowZero: true }), { ok: true, value: 0 });
  assert.deepEqual(parseAmount('12.5'), { ok: false, error: 'Nominal harus angka bulat tanpa tanda atau pemisah' });
  assert.deepEqual(parseAmount('-5000'), { ok: false, error: 'Nominal harus angka bulat tanpa tanda atau pemisah' });
  assert.deepEqual(parseAmount(''), { ok: false, error: 'Nominal perlu diisi' });
  assert.deepEqual(parseAmount('9007199254740993'), { ok: false, error: 'Nominal di luar batas angka yang didukung' });
  assert.deepEqual(parseAmount('9007199254740991'), { ok: false, error: 'Nominal melebihi batas 1.000.000.000.000' });
  assert.deepEqual(parseAmount(String(MAX_AMOUNT_MINOR + 1)), { ok: false, error: 'Nominal melebihi batas 1.000.000.000.000' });
  assert.deepEqual(parseAmount(String(MAX_AMOUNT_MINOR)), { ok: true, value: MAX_AMOUNT_MINOR });
  assert.deepEqual(parseAmount(' 25000 '), { ok: true, value: 25_000 });
});

test('edit dan hapus transaksi memperbarui saldo, anggaran, dan laporan', () => {
  let state = financeState({
    walletSetupsByOwner: { [A]: { openingCash: 100_000, openingCashless: 0 } },
    transactions: [
      { ...base, id: 'tx-in', ownerUid: A, type: 'income', amountMinor: 50_000, currencyCode: 'IDR', occurredAt: thisMonth(3), categoryId: 'cat-1', paymentType: 'cash' },
      { ...base, id: 'tx-out', ownerUid: A, type: 'expense', amountMinor: 20_000, currencyCode: 'IDR', occurredAt: thisMonth(4), categoryId: 'cat-1', paymentType: 'cash' },
    ],
    budgets: [{ ...base, id: 'bud-1', ownerUid: A, periodYearMonth: ym, limitMinor: 500_000, currencyCode: 'IDR' }],
  });
  assert.equal(balanceOf(state), 130_000);
  assert.equal(budgetUsage(state, ym)?.used, 20_000);

  // Edit pengeluaran 20.000 -> 30.000.
  state = { ...state, transactions: state.transactions.map((t) => (t.id === 'tx-out' ? { ...t, amountMinor: 30_000 } : t)) };
  assert.equal(balanceOf(state), 120_000);
  assert.equal(budgetUsage(state, ym)?.used, 30_000);
  assert.deepEqual(expenseByCategory(state, ym), [{ categoryId: 'cat-1', total: 30_000 }]);

  // Hapus pemasukan: tidak lagi dihitung di saldo maupun laporan.
  state = { ...state, transactions: state.transactions.map((t) => (t.id === 'tx-in' ? { ...t, deletedAt: '2026-12-05T00:00:00.000Z' } : t)) };
  assert.equal(balanceOf(state), 70_000);
  assert.equal(sumByType(transactionsOfMonth(state, ym), 'income'), 0);
  assert.equal(sumByType(transactionsOfMonth(state, ym), 'expense'), 30_000);

  // Transaksi bulan lalu tidak masuk laporan bulan ini.
  state = {
    ...state,
    transactions: [
      ...state.transactions,
      { ...base, id: 'tx-old', ownerUid: A, type: 'expense', amountMinor: 70_000, currencyCode: 'IDR', occurredAt: lastMonth, categoryId: 'cat-1', paymentType: 'cash' },
    ],
  };
  assert.equal(sumByType(transactionsOfMonth(state, ym), 'expense'), 30_000);
  assert.equal(budgetUsage(state, ym)?.used, 30_000);
  assert.equal(balanceOf(state), 0);
  assert.equal(transactionsOfMonth(state, lastMonth.slice(0, 7)).length, 1);
});

test('anggaran terlampaui tetap mencatat transaksi dan persentase dibatasi 100', () => {
  const state = financeState({
    transactions: [
      { ...base, id: 'tx-1', ownerUid: A, type: 'expense', amountMinor: 550_000, currencyCode: 'IDR', occurredAt: thisMonth(4), categoryId: 'cat-1', paymentType: 'cash' },
    ],
    budgets: [{ ...base, id: 'bud-1', ownerUid: A, periodYearMonth: ym, limitMinor: 500_000, currencyCode: 'IDR' }],
  });
  const usage = budgetUsage(state, ym);
  assert.equal(usage?.used, 550_000);
  assert.equal(usage?.remaining, -50_000);
  assert.equal(usage?.over, true);
  assert.equal(usage?.percent, 100);
  assert.equal(state.transactions.length, 1);
  assert.equal(budgetUsage({ ...state, budgets: [] }, ym), null);
});

test('kegagalan penulisan tidak mengubah saldo yang ditampilkan', () => {
  const state = financeState({
    walletSetupsByOwner: { [A]: { openingCash: 100_000, openingCashless: 0 } },
  });
  const before = balanceOf(state);
  const res = applyCommit(
    state,
    (s) => ({
      ...s,
      transactions: [
        ...s.transactions,
        { ...base, id: 'tx-fail', ownerUid: A, type: 'expense', amountMinor: 25_000, currencyCode: 'IDR', occurredAt: thisMonth(4), categoryId: 'cat-1', paymentType: 'cash' },
      ],
    }),
    { uid: A, save: () => false },
  );
  assert.equal(res.ok, false);
  assert.equal(res.state, state);
  assert.equal(balanceOf(res.state), before);
  assert.equal(balanceOf(res.state), 100_000);
});

/* ---------------- 6. Data contoh ---------------- */

test('data contoh: akun kosong berhasil, akun berisi ditolak, muat ulang tidak menduplikasi', () => {
  let state = accountState(A, 'Akun A');
  const plan = seedDemo(state, A, now);
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  state = plan.state;

  assert.equal(plan.added, 13);
  assert.equal(hasDemo(state, A), true);
  assert.equal(state.walletSetupsByOwner[A].isDemo, true);
  assert.equal(state.walletSetupsByOwner[A].demoBatchId, DEMO_BATCH_ID);
  assert.equal(balanceOf(state), 1_310_000);

  for (const key of ['subjects', 'tasks', 'classes', 'categories', 'transactions', 'budgets'] as const) {
    assert.ok(state[key].length > 0, `${key} harus terisi`);
    assert.equal(state[key].every((row) => row.isDemo === true && row.demoBatchId === DEMO_BATCH_ID), true, `${key} harus bertanda contoh`);
  }

  // Muat ulang ditolak dan state tidak berubah.
  const again = seedDemo(state, A, now);
  assert.equal(again.ok, false);
  if (!again.ok) assert.match(again.reason, /sudah dimuat/i);

  // Akun berisi data pribadi ditolak.
  const withPersonal = {
    ...accountState(A, 'Akun A'),
    tasks: [{ ...base, id: 'task-own', ownerUid: A, title: 'Tugas pribadi', dueAt: thisMonth(10), priority: 'tinggi' as const, status: 'belum' as const }],
  };
  const refused = seedDemo(withPersonal, A, now);
  assert.equal(refused.ok, false);
  if (!refused.ok) assert.match(refused.reason, /sudah berisi data/i);
  assert.equal(withPersonal.tasks.length, 1);
  assert.equal(withPersonal.tasks[0].isDemo, undefined);

  // Saldo awal yang sudah ada juga menolak data contoh.
  const withOpening = { ...accountState(A, 'Akun A'), walletSetupsByOwner: { [A]: { openingCash: 1, openingCashless: 0 } } };
  const refusedOpening = seedDemo(withOpening, A, now);
  assert.equal(refusedOpening.ok, false);
  if (!refusedOpening.ok) assert.match(refusedOpening.reason, /saldo awal/i);
});

test('hapus data contoh hanya menghapus batch contoh milik akun ini, bukan data pribadi atau akun lain', () => {
  const seededA = seedDemo(accountState(A, 'Akun A'), A, now);
  assert.equal(seededA.ok, true);
  if (!seededA.ok) return;
  const seededB = seedDemo(accountState(B, 'Akun B'), B, now);
  assert.equal(seededB.ok, true);
  if (!seededB.ok) return;

  // Gabungkan state perangkat: contoh A + contoh B + data pribadi A.
  let combined: AppState = {
    ...seededA.state,
    users: [...seededA.state.users, ...seededB.state.users],
    subjects: [...seededA.state.subjects, ...seededB.state.subjects],
    tasks: [
      ...seededA.state.tasks,
      ...seededB.state.tasks,
      { ...base, id: 'task-own', ownerUid: A, title: 'Tugas pribadi A', dueAt: thisMonth(10), priority: 'sedang', status: 'belum' },
    ],
    classes: [...seededA.state.classes, ...seededB.state.classes],
    categories: [...seededA.state.categories, ...seededB.state.categories],
    transactions: [...seededA.state.transactions, ...seededB.state.transactions],
    budgets: [...seededA.state.budgets, ...seededB.state.budgets],
    walletSetupsByOwner: { ...seededA.state.walletSetupsByOwner, ...seededB.state.walletSetupsByOwner },
  };

  const cleaned = removeDemo(combined, A);
  assert.equal(cleaned.removed, 14); // 13 entitas bisnis + 1 saldo awal
  assert.equal(hasDemo(cleaned.state, A), false);
  assert.equal(hasDemo(cleaned.state, B), true);
  assert.equal(cleaned.state.tasks.some((t) => t.id === 'task-own'), true);
  assert.equal(cleaned.state.tasks.some((t) => t.ownerUid === B && t.isDemo), true);
  assert.equal(cleaned.state.walletSetupsByOwner[A], undefined);
  assert.equal(cleaned.state.walletSetupsByOwner[B].isDemo, true);
  assert.equal(cleaned.state.transactions.some((t) => t.ownerUid === A), false);
  assert.equal(cleaned.state.transactions.some((t) => t.ownerUid === B), true);

  // Hapus data contoh B juga aman.
  const cleanedB = removeDemo(cleaned.state, B);
  assert.equal(hasDemo(cleanedB.state, B), false);
  assert.equal(cleanedB.state.tasks.some((t) => t.id === 'task-own'), true);
  assert.deepEqual(cleanedB.state.walletSetupsByOwner, {});
});

test('saldo awal yang disimpan pada akun contoh tetap membawa identitas batch contoh', () => {
  const seeded = seedDemo(accountState(A, 'Akun A'), A, now);
  assert.equal(seeded.ok, true);
  if (!seeded.ok) return;

  const updated = withWalletSetup(seeded.state, A, { openingCash: 1_000, openingCashless: 2_000, startDate: '2026-12-23' });
  assert.equal(updated.walletSetupsByOwner[A].openingCash, 1_000);
  assert.equal(updated.walletSetupsByOwner[A].isDemo, true);
  assert.equal(updated.walletSetupsByOwner[A].demoBatchId, DEMO_BATCH_ID);

  const cleaned = removeDemo(updated, A);
  assert.equal(cleaned.state.walletSetupsByOwner[A], undefined);
  assert.equal(hasDemo(cleaned.state, A), false);

  // Akun non-contoh tidak mendapat metadata contoh.
  const plain = withWalletSetup(accountState(B, 'Akun B'), B, { openingCash: 5_000, openingCashless: 0 });
  assert.equal(plain.walletSetupsByOwner[B].isDemo, undefined);
  assert.equal(plain.walletSetupsByOwner[B].demoBatchId, undefined);
});

test('muat data contoh tercatat sebagai operasi pending termasuk saldo awal', () => {
  const state = accountState(A, 'Akun A');
  const plan = seedDemo(state, A, now);
  assert.equal(plan.ok, true);
  if (!plan.ok) return;
  const res = applyCommit(state, () => plan.state, { uid: A, save: () => true });
  assert.equal(res.ok, true);
  assert.equal(res.state.syncQueue.length, 14);
  assert.equal(res.state.syncQueue.every((op) => op.ownerUid === A && op.state === 'pending'), true);
  assert.equal(res.state.syncQueue.some((op) => op.entityType === 'walletSetup'), true);
});

test('upsertById memperbarui baris ber-ID tetap tanpa menggandakan saat disimpan berulang', () => {
  const rows = [
    { id: 'a', nilai: 1 },
    { id: 'b', nilai: 2 },
  ];
  assert.deepEqual(upsertById(rows, { id: 'b', nilai: 20 }), [
    { id: 'a', nilai: 1 },
    { id: 'b', nilai: 20 },
  ]);
  const added = upsertById(rows, { id: 'c', nilai: 3 });
  assert.deepEqual(added.map((r) => r.id), ['a', 'b', 'c']);
  assert.equal(upsertById(added, { id: 'c', nilai: 3 }).length, 3);
  assert.equal(rows.length, 2);
});

test('simpan ulang transfer dengan draft ID yang sama setelah retry tidak membuat duplikat', () => {
  const raw = accountState(A, 'Akun A');
  raw.walletSetupsByOwner = { [A]: { openingCash: 100_000, openingCashless: 0 } };
  const draftId = 'draft-transfer-1';
  const mutate = (s: AppState): AppState => ({
    ...s,
    transfers: upsertById(s.transfers, {
      ...base,
      id: draftId,
      ownerUid: A,
      fromWallet: 'cash',
      toWallet: 'cashless',
      amountMinor: 10_000,
      occurredAt: thisMonth(5),
    }),
  });
  const first = applyCommit(raw, mutate, { uid: A, save: () => true });
  assert.equal(first.ok, true);
  assert.equal(first.state.transfers.length, 1);
  assert.equal(first.state.syncQueue.length, 1);
  const second = applyCommit(first.state, mutate, { uid: A, save: () => true });
  assert.equal(second.ok, true);
  assert.equal(second.state.transfers.length, 1);
  assert.equal(second.state.syncQueue.length, 1);
  assert.equal(balanceOf(second.state), 100_000);
});

/* ---------------- 7. Kategori dan pelajaran yang diarsipkan ---------------- */

test('kategori dan pelajaran yang diarsipkan tidak muncul sebagai pilihan baru, tetapi tetap terbaca di riwayat', () => {
  const state: AppState = {
    ...accountState(A, 'Akun A'),
    subjects: [
      { ...base, id: 'sub-aktif', ownerUid: A, name: 'Aktif' },
      { ...base, id: 'sub-arsip', ownerUid: A, name: 'Arsip', archivedAt: '2026-12-05T00:00:00.000Z' },
    ],
    categories: [
      { ...base, id: 'cat-aktif', ownerUid: A, name: 'Aktif', transactionType: 'expense' },
      { ...base, id: 'cat-arsip', ownerUid: A, name: 'Arsip', transactionType: 'expense', archivedAt: '2026-12-05T00:00:00.000Z' },
    ],
  };
  assert.deepEqual(activeSubjects(state).map((s) => s.id), ['sub-aktif']);
  assert.deepEqual(activeCategories(state).map((c) => c.id), ['cat-aktif']);
  // Riwayat tetap dapat menampilkan nama yang sudah diarsipkan.
  assert.equal(alive(state.subjects).length, 2);
  assert.equal(alive(state.categories).length, 2);
});

/* ---------------- 8. Adapter auth pratinjau dan memory ---------------- */

test('mode pratinjau lokal tidak memeriksa kata sandi, tidak bisa daftar/login email, dan sesi hanya di perangkat', async () => {
  storage.clear();
  const preview = createPreviewAuth(webKeyValueStore);
  assert.equal(preview.kind, 'preview');
  assert.equal(preview.google, 'unavailable');
  assert.equal(await preview.init(), null);
  assert.equal(preview.currentUser(), null);

  await assert.rejects(() => preview.signIn('a@example.test', 'apa saja'), (error: { code?: string }) => error.code === 'preview/no-password');
  await assert.rejects(() => preview.signUp('a@example.test', 'apa saja'), (error: { code?: string }) => error.code === 'preview/no-password');
  await assert.rejects(() => preview.resetPassword('a@example.test'), (error: { code?: string }) => error.code === 'preview/no-reset');

  const created = preview.enterNew('Rani');
  assert.match(created.uid, /^local-/);
  assert.equal(created.displayName, 'Rani');
  assert.equal(preview.currentUser()?.uid, created.uid);
  await preview.init();
  assert.match(storage.getItem(PREVIEW_SESSION_KEY) ?? '', /"uid":"local-/);

  // Sesi baru (seperti reload) membaca sesi yang sama dari localStorage.
  const restored = createPreviewAuth(webKeyValueStore);
  assert.equal((await restored.init())?.uid, created.uid);
  assert.equal(restored.currentUser()?.uid, created.uid);

  await preview.signOut();
  assert.equal(preview.currentUser(), null);
  assert.equal(storage.getItem(PREVIEW_SESSION_KEY), null);
  assert.equal(createPreviewAuth(webKeyValueStore).currentUser(), null);

  const entered = preview.enterExisting(created.uid, 'Rani');
  assert.equal(entered.uid, created.uid);
  assert.equal(entered.email, null);
});

test('adapter auth memory menolak password salah, email duplikat, dan menerima pemulihan sesi', async () => {
  const auth = createMemoryAuth({
    initial: [{ uid: 'u1', email: 'ani@example.test', password: 'rahasia123', displayName: 'Ani' }],
  });
  await assert.rejects(() => auth.signIn('ani@example.test', 'salah'), (error: { code?: string }) => error.code === 'auth/invalid-credential');
  await assert.rejects(() => auth.signUp('ANI@example.test', 'rahasia123'), (error: { code?: string }) => error.code === 'auth/email-already-in-use');
  const user = await auth.signIn('ani@example.test', 'rahasia123');
  assert.equal(user.uid, 'u1');
  assert.equal(auth.currentUser()?.uid, 'u1');
  await auth.resetPassword('ani@example.test');
  assert.deepEqual(auth.resetRequests, ['ani@example.test']);
  await auth.signOut();
  assert.equal(auth.currentUser(), null);
  auth.restoreSession('u1');
  assert.equal(auth.currentUser()?.uid, 'u1');
  auth.restoreSession('tidak-ada');
  assert.equal(auth.currentUser(), null);
});

test('backupText memuat data committed atau state aktif yang dapat diunduh', () => {
  storage.clear();
  const state = storedState();
  assert.equal(saveState(state), true);
  assert.equal(backupText(), storage.getItem(STORAGE_KEY));
  assert.equal(JSON.parse(backupText(state) ?? '{}').currentUserId, A);
});

test('F-7A-01: data rusak v1 dipindahkan ke cadangan lalu kunci v1 dihapus', () => {
  storage.clear();
  storage.seed({ [LEGACY_KEY]: '{rusak-v1' });
  assert.equal(loadState().corrupt, true);
  assert.equal(moveCorruptAside(), true);
  assert.equal(storage.getItem(CORRUPT_BACKUP_KEY), '{rusak-v1');
  assert.equal(storage.getItem(LEGACY_KEY), null);
  assert.equal(loadState().source, 'empty');
});

test('F-7A-02: corruptRaw dan backupText membaca CORRUPT_BACKUP_KEY setelah data valid ditulis', () => {
  storage.clear();
  storage.seed({ [STORAGE_KEY]: '{rusak' });
  assert.equal(corruptRaw(), '{rusak');
  assert.equal(moveCorruptAside(), true);
  assert.equal(saveState(storedState()), true);
  assert.equal(corruptRaw(), '{rusak');
  assert.equal(backupText(), storage.getItem(STORAGE_KEY));

  storage.clear();
  storage.seed({ [CORRUPT_BACKUP_KEY]: '{rusak-lama' });
  assert.equal(corruptRaw(), '{rusak-lama');
  assert.equal(backupText(), '{rusak-lama');
  assert.equal(corruptRaw('fallback'), '{rusak-lama');
});

test('F-7A-01/F-7A-02: backup lama yang berbeda dipertahankan sebagai generasi sebelum ditimpa', () => {
  storage.clear();
  storage.seed({ [CORRUPT_BACKUP_KEY]: '{rusak-lama', [STORAGE_KEY]: '{rusak-baru' });
  assert.equal(moveCorruptAside(), true);
  assert.equal(storage.getItem(CORRUPT_BACKUP_KEY), '{rusak-baru');
  const keys = Object.keys(storage.dump()).filter((key) =>
    key.startsWith(`${CORRUPT_BACKUP_KEY}.`),
  );
  assert.equal(keys.length, 1);
  assert.equal(storage.getItem(keys[0]), '{rusak-lama');
  assert.equal(storage.getItem(STORAGE_KEY), null);
});
