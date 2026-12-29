import type { LoadResult, StorageRepository } from '../../../src/application/ports';
import { emptyState, type AppState, type User } from '../../../src/core/types';

export const FIXTURE_TS = '2026-12-01T00:00:00.000Z';
export const fixtureBase = { createdAt: FIXTURE_TS, updatedAt: FIXTURE_TS };

export function makeUser(uid: string, name = 'Akun Uji'): User {
  return {
    id: uid,
    ownerUid: uid,
    createdAt: FIXTURE_TS,
    updatedAt: FIXTURE_TS,
    displayName: name,
    email: `${uid}@manxtask.test`,
    studentType: 'mahasiswa',
    timezone: 'Asia/Jakarta',
    currencyCode: 'IDR',
  };
}

export function makeAccountState(uid = 'uid-a', name = 'Akun Uji'): AppState {
  return {
    ...structuredClone(emptyState),
    currentUserId: uid,
    users: [makeUser(uid, name)],
  };
}

export function makeFullState(uid = 'uid-a'): AppState {
  return {
    ...structuredClone(emptyState),
    currentUserId: uid,
    users: [makeUser(uid)],
    subjects: [{ ...fixtureBase, id: 'subject-1', ownerUid: uid, name: 'Algoritma' }],
    categories: [
      {
        ...fixtureBase,
        id: 'category-1',
        ownerUid: uid,
        name: 'Makan',
        transactionType: 'expense',
      },
    ],
    tasks: [
      {
        ...fixtureBase,
        id: 'task-1',
        ownerUid: uid,
        subjectId: 'subject-1',
        title: 'Tugas satu',
        dueAt: '2026-12-20T10:00:00.000Z',
        priority: 'sedang',
        status: 'belum',
      },
    ],
    classes: [
      {
        ...fixtureBase,
        id: 'class-1',
        ownerUid: uid,
        subjectId: 'subject-1',
        weekday: 1,
        startLocalTime: '08:00',
        endLocalTime: '09:40',
      },
    ],
    transactions: [
      {
        ...fixtureBase,
        id: 'transaction-1',
        ownerUid: uid,
        type: 'expense',
        amountMinor: 25_000,
        currencyCode: 'IDR',
        occurredAt: '2026-12-10T10:00:00.000Z',
        categoryId: 'category-1',
        note: 'Belanja',
        paymentType: 'cash',
      },
    ],
    budgets: [
      {
        ...fixtureBase,
        id: 'budget-1',
        ownerUid: uid,
        periodYearMonth: '2026-12',
        limitMinor: 500_000,
        currencyCode: 'IDR',
      },
    ],
    transfers: [
      {
        ...fixtureBase,
        id: 'transfer-1',
        ownerUid: uid,
        fromWallet: 'cash',
        toWallet: 'cashless',
        amountMinor: 10_000,
        occurredAt: '2026-12-11T10:00:00.000Z',
      },
    ],
    walletSetupsByOwner: {
      [uid]: { openingCash: 100_000, openingCashless: 50_000 },
    },
    syncQueue: [
      {
        operationId: 'op-1',
        ownerUid: uid,
        entityType: 'transaction',
        entityId: 'transaction-1',
        operationKind: 'create',
        payload: { id: 'transaction-1' },
        localSequence: 1,
        state: 'pending',
        retryCount: 0,
        baseVersion: 0,
      },
    ],
  };
}

export function makeLegacyV1State(uid = 'uid-a'): Record<string, unknown> {
  return {
    version: 1,
    currentUserId: uid,
    users: [makeUser(uid)],
    subjects: [{ ...fixtureBase, id: 'subject-1', ownerUid: uid, name: 'Algoritma' }],
    tasks: [],
    classes: [],
    categories: [],
    transactions: [],
    budgets: [],
    transfers: [],
    walletSetup: { openingCash: 50_000, openingCashless: 10_000 },
    syncQueue: [
      {
        operationId: 'legacy-op-1',
        ownerUid: uid,
        entityType: 'subject',
        entityId: 'subject-1',
        operationKind: 'create',
        payload: { id: 'subject-1' },
        localSequence: 1,
        state: 'pending',
        retryCount: 0,
      },
    ],
    settings: {},
  };
}

export interface ContractAdapter {
  name: string;
  repository: StorageRepository;
  seedRaw(key: string, value: string): Promise<void>;
  readRaw(key: string): Promise<string | null>;
  cleanup(): Promise<void>;
}

export function assertDeepLoad(load: LoadResult, expected: AppState): void {
  if (JSON.stringify(load.state) !== JSON.stringify(expected)) {
    throw new Error('State hasil load tidak sama dengan state yang diharapkan');
  }
}
