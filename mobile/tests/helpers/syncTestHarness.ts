import { CommitQueue } from '../../../src/application/commitQueue';
import type { SyncSession, SyncStateAccess } from '../../../src/application/syncEngine';
import type { AppState } from '../../../src/core/types';
import { createTask } from '../../../src/core/commands/taskCommands';
import { createTransaction } from '../../../src/core/commands/transactionCommands';
import { createCategory } from '../../../src/core/commands/transactionCommands';
import { createSqliteStorageRepository } from '../../src/platform/sqliteStorageRepository';
import { createNodeSqliteExecutor, type NodeSqliteExecutor } from './sqliteNodeExecutor';
import { makeAccountState } from './storageFixtures';

export interface TestSyncContext {
  executor: NodeSqliteExecutor;
  repository: ReturnType<typeof createSqliteStorageRepository>;
  queue: CommitQueue;
  stateAccess: SyncStateAccess;
  session: SyncSession;
  nowIso(): string;
  addTask(draftId: string, title: string): Promise<string | null>;
  addCategory(draftId: string, name: string): Promise<string | null>;
  addTransaction(draftId: string, categoryId: string, amountMinor: number): Promise<string | null>;
  close(): void;
}

export async function createTestSyncContext(
  uid = 'uid-a',
  options: { file?: string; initialState?: AppState; deviceId?: string; operationPrefix?: string } = {},
): Promise<TestSyncContext> {
  const executor = createNodeSqliteExecutor(options.file ?? ':memory:');
  const repository = createSqliteStorageRepository(async () => executor);
  const initial = options.initialState ?? makeAccountState(uid);
  if (!(await repository.save(initial))) throw new Error('gagal menyimpan state awal');

  let clock = Date.parse('2026-12-28T10:00:00.000Z');
  const nowIso = () => {
    const value = new Date(clock).toISOString();
    clock += 1000;
    return value;
  };
  let idCounter = 0;
  const operationPrefix = options.operationPrefix ?? 'op';
  const nextId = () => {
    idCounter += 1;
    return `${operationPrefix}-${idCounter}`;
  };

  const queue = new CommitQueue({
    raw: initial,
    save: (state) => repository.save(state),
    now: nowIso,
    nextId,
    deviceId: () => options.deviceId,
  });
  const session: SyncSession = { uid, generation: 1 };
  queue.setSession(uid);

  const lastOperationId = (state?: AppState): string | null => {
    const queueState = state ?? queue.getRaw();
    const created = queueState.syncQueue.filter((op) => op.ownerUid === uid);
    return created.length ? created[created.length - 1].operationId : null;
  };

  return {
    executor,
    repository,
    queue,
    session,
    nowIso,
    stateAccess: {
      getState: () => queue.getRaw(),
      applyState: (mutate) => queue.applyState(mutate),
    },
    async addTask(draftId, title) {
      const result = await queue.commit((state) =>
        createTask(
          state,
          uid,
          draftId,
          {
            title,
            dueAt: '2026-12-30T10:00:00.000Z',
            priority: 'sedang',
          },
          nowIso(),
        ),
      );
      if (!result.ok) throw new Error(result.error ?? 'commit gagal');
      return lastOperationId(result.state);
    },
    async addCategory(draftId, name) {
      const result = await queue.commit((state) =>
        createCategory(
          state,
          uid,
          draftId,
          { name, transactionType: 'expense' },
          nowIso(),
        ),
      );
      if (!result.ok) throw new Error(result.error ?? 'commit gagal');
      return lastOperationId(result.state);
    },
    async addTransaction(draftId, categoryId, amountMinor) {
      const result = await queue.commit((state) =>
        createTransaction(
          state,
          uid,
          draftId,
          {
            type: 'expense',
            amountMinor,
            categoryId,
            occurredAt: '2026-12-20T10:00:00.000Z',
            paymentType: 'cash',
            note: 'Transaksi uji',
          },
          nowIso(),
        ),
      );
      if (!result.ok) throw new Error(result.error ?? 'commit gagal');
      return lastOperationId(result.state);
    },
    close: () => executor.close(),
  };
}

export function createMemoryStateAccess(
  initial: AppState,
): SyncStateAccess & { saveCount: number; getState(): AppState } {
  let current = initial;
  const access = {
    saveCount: 0,
    getState: () => current,
    async applyState(mutate: (state: AppState) => AppState) {
      access.saveCount += 1;
      const next = mutate(current);
      current = next;
      return { ok: true, state: next };
    },
  };
  return access;
}
