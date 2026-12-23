import type { AppState, WalletSetup } from '../types';
import { BUSINESS_COLLECTIONS } from '../types';
import { nowIso, localDateKey } from './id';

/**
 * Data contoh. Setiap entitas membawa isDemo + demoBatchId dan memakai ID stabil,
 * sehingga memuat ulang tidak menggandakan data. Seed hanya diterima pada akun yang
 * masih kosong: data nyata dan saldo awal yang sudah diisi tidak pernah ditimpa.
 */

export const DEMO_BATCH_ID = 'demo-v1';

export type DemoPlan = { ok: true; state: AppState; added: number } | { ok: false; reason: string };

function ownRows(full: AppState, uid: string): number {
  return BUSINESS_COLLECTIONS.reduce((total, [key]) => total + full[key].filter((row) => row.ownerUid === uid).length, 0);
}

export function hasDemo(full: AppState, uid: string): boolean {
  return BUSINESS_COLLECTIONS.some(([key]) => full[key].some((row) => row.ownerUid === uid && row.isDemo));
}

export function seedDemo(full: AppState, uid: string, now: Date = new Date()): DemoPlan {
  if (!uid) return { ok: false, reason: 'Masuk dulu sebelum memuat data contoh.' };
  const setup = full.walletSetupsByOwner[uid];
  const hasOpening = !!setup && (setup.openingCash !== 0 || setup.openingCashless !== 0);
  const rows = ownRows(full, uid);

  if (hasDemo(full, uid)) return { ok: false, reason: 'Data contoh sudah dimuat di akun ini. Hapus dulu jika ingin memuat ulang.' };
  if (rows > 0) return { ok: false, reason: 'Akun ini sudah berisi data. Data contoh hanya dimuat pada akun kosong agar data nyata tidak tertimpa.' };
  if (hasOpening) return { ok: false, reason: 'Akun ini sudah punya saldo awal. Kosongkan dulu jika ingin memuat contoh, agar saldo nyata tidak tertimpa.' };

  const ts = nowIso();
  const owner = uid;
  const base = { ownerUid: owner, createdAt: ts, updatedAt: ts, isDemo: true, demoBatchId: DEMO_BATCH_ID };
  const id = (suffix: string) => `${DEMO_BATCH_ID}:${owner}:${suffix}`;
  const day = (offset: number, hour: number) =>
    new Date(now.getFullYear(), now.getMonth(), now.getDate() + offset, hour, 0).toISOString();
  const monthStartDay = Math.max(1, now.getDate() - 5);
  const monthDate = (offset: number, hour: number) =>
    new Date(now.getFullYear(), now.getMonth(), Math.max(monthStartDay, now.getDate() + offset), hour, 0).toISOString();

  const algo = { ...base, id: id('subject:algo'), name: 'Algoritma dan Pemrograman', instructorName: 'Contoh pengajar' };
  const math = { ...base, id: id('subject:math'), name: 'Matematika Dasar', instructorName: 'Contoh pengajar' };
  const catMakan = { ...base, id: id('category:makan'), name: 'Makan', transactionType: 'expense' as const };
  const catBelanja = { ...base, id: id('category:belanja'), name: 'Belanja', transactionType: 'expense' as const };
  const catUangSaku = { ...base, id: id('category:uang-saku'), name: 'Uang saku', transactionType: 'income' as const };

  const next: AppState = {
    ...full,
    subjects: [...full.subjects, algo, math],
    classes: [
      ...full.classes,
      { ...base, id: id('class:algo'), subjectId: algo.id, weekday: 1, startLocalTime: '08:00', endLocalTime: '09:40', room: 'Lab 02' },
      { ...base, id: id('class:math'), subjectId: math.id, weekday: 3, startLocalTime: '10:00', endLocalTime: '11:40', room: 'R.304' },
    ],
    tasks: [
      ...full.tasks,
      {
        ...base,
        id: id('task:percabangan'),
        subjectId: algo.id,
        title: 'Latihan percabangan',
        notes: 'Contoh: tugas dari data contoh, bukan tugas nyata.',
        dueAt: day(2, 23),
        priority: 'sedang',
        status: 'belum',
      },
      {
        ...base,
        id: id('task:limit'),
        subjectId: math.id,
        title: 'Ringkasan limit',
        notes: 'Contoh: tugas dari data contoh, bukan tugas nyata.',
        dueAt: day(4, 18),
        priority: 'rendah',
        status: 'belum',
      },
    ],
    categories: [...full.categories, catMakan, catBelanja, catUangSaku],
    transactions: [
      ...full.transactions,
      {
        ...base,
        id: id('tx:uang-saku'),
        type: 'income',
        amountMinor: 500_000,
        currencyCode: 'IDR',
        occurredAt: monthDate(-5, 9),
        categoryId: catUangSaku.id,
        paymentType: 'cashless',
        note: 'Contoh: uang saku bulanan',
      },
      {
        ...base,
        id: id('tx:makan'),
        type: 'expense',
        amountMinor: 25_000,
        currencyCode: 'IDR',
        occurredAt: monthDate(-2, 12),
        categoryId: catMakan.id,
        paymentType: 'cash',
        note: 'Contoh: makan siang',
      },
      {
        ...base,
        id: id('tx:fotokopi'),
        type: 'expense',
        amountMinor: 15_000,
        currencyCode: 'IDR',
        occurredAt: monthDate(-1, 16),
        categoryId: catBelanja.id,
        paymentType: 'cash',
        note: 'Contoh: fotokopi modul',
      },
    ],
    budgets: [
      ...full.budgets,
      {
        ...base,
        id: id('budget:bulan-ini'),
        periodYearMonth: `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`,
        limitMinor: 500_000,
        currencyCode: 'IDR',
      },
    ],
    walletSetupsByOwner: {
      ...full.walletSetupsByOwner,
      [owner]: {
        openingCash: 250_000,
        openingCashless: 600_000,
        startDate: localDateKey(now),
        isDemo: true,
        demoBatchId: DEMO_BATCH_ID,
      },
    },
  };

  const added = BUSINESS_COLLECTIONS.reduce((total, [key]) => total + (next[key].length - full[key].length), 0);
  return { ok: true, state: next, added };
}

/** Hapus hanya entitas contoh milik akun ini; data pengguna dan akun lain tetap utuh. */
export function removeDemo(full: AppState, uid: string): { state: AppState; removed: number } {
  let removed = 0;
  const strip = <T extends { ownerUid: string; isDemo?: boolean }>(items: T[]): T[] =>
    items.filter((row) => {
      const drop = row.ownerUid === uid && row.isDemo === true;
      if (drop) removed += 1;
      return !drop;
    });

  const next: AppState = {
    ...full,
    subjects: strip(full.subjects),
    tasks: strip(full.tasks),
    classes: strip(full.classes),
    categories: strip(full.categories),
    transactions: strip(full.transactions),
    budgets: strip(full.budgets),
    transfers: strip(full.transfers),
    walletSetupsByOwner: { ...full.walletSetupsByOwner },
  };
  const setup = next.walletSetupsByOwner[uid];
  if (setup?.isDemo) {
    delete next.walletSetupsByOwner[uid];
    removed += 1;
  }
  return { state: next, removed };
}

/**
 * Menyimpan saldo awal satu akun. Bila akun sedang memakai data contoh, identitas
 * batch contoh ikut dipertahankan agar penghapusan contoh tetap bersih.
 */
export function withWalletSetup(state: AppState, uid: string, setup: WalletSetup): AppState {
  const previous = state.walletSetupsByOwner[uid];
  const next: WalletSetup = previous?.isDemo
    ? { ...setup, isDemo: true, demoBatchId: previous.demoBatchId ?? DEMO_BATCH_ID }
    : setup;
  return { ...state, walletSetupsByOwner: { ...state.walletSetupsByOwner, [uid]: next } };
}
