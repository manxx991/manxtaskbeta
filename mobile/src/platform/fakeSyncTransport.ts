import type {
  PullCursor,
  PullResult,
  SyncAck,
  SyncTransport,
} from '@manxtask/application/ports';
import {
  BUSINESS_COLLECTIONS,
  type BusinessCollection,
  type SyncConflict,
  type SyncOperation,
  type WalletSetup,
} from '@manxtask/core/types';

export const FAKE_SYNC_STORAGE_KEY = 'manxtask.dev.fake-sync-server.v1';

export interface FakeServerOperationReceipt {
  operationId: string;
  accepted: boolean;
  error?: string;
  serverVersion?: number;
  ackedAt?: string;
  conflict?: SyncConflict;
}

export interface FakeSyncOwnerState {
  collections: Partial<Record<BusinessCollection, Record<string, Record<string, unknown>>>>;
  walletSetupsByOwner: Record<string, Record<string, unknown>>;
  operations: Record<string, FakeServerOperationReceipt>;
  pullConflicts: SyncConflict[];
}

export interface FakeSyncServerState {
  owners: Record<string, FakeSyncOwnerState>;
}

export interface FakeSyncTransportOptions {
  initialState?: FakeSyncServerState;
  clock?: () => string;
  pullPageSize?: number;
  onChange?: (state: FakeSyncServerState) => Promise<void> | void;
}

export interface FakeSyncTransport extends SyncTransport {
  ack(ownerUid: string, operationIds: string[]): Promise<SyncAck[]>;
  getState(): FakeSyncServerState;
  exportState(): FakeSyncServerState;
  setOffline(value: boolean): void;
  isOffline(): boolean;
  failNext(code: string, count?: number): void;
  failNextPush(code: string, count?: number): void;
  failNextPull(code: string, count?: number): void;
  injectRemoteUpdate(
    ownerUid: string,
    collection: BusinessCollection,
    entityId: string,
    patch: Record<string, unknown>,
  ): void;
  queuePullConflict(ownerUid: string, conflict: SyncConflict): void;
  reset(): void;
  loadFrom(state: FakeSyncServerState): void;
  summary(ownerUid: string): {
    operations: number;
    entities: number;
    conflicts: number;
    collections: Record<string, number>;
  };
}

const COLLECTION_BY_ENTITY_TYPE: Record<string, BusinessCollection> = Object.fromEntries(
  BUSINESS_COLLECTIONS.map(([collection, entityType]) => [entityType, collection]),
) as Record<string, BusinessCollection>;

function createOwnerState(): FakeSyncOwnerState {
  return { collections: {}, walletSetupsByOwner: {}, operations: {}, pullConflicts: [] };
}

function cloneState(state: FakeSyncServerState): FakeSyncServerState {
  return JSON.parse(JSON.stringify(state)) as FakeSyncServerState;
}

function defaultClock(): () => string {
  let offset = 0;
  return () => {
    const value = new Date(Date.now() + offset).toISOString();
    offset += 1;
    return value;
  };
}

function conflictKind(op: SyncOperation, remote: Record<string, unknown> | undefined): SyncConflict['kind'] {
  if (op.operationKind === 'delete') return 'delete/edit';
  if (remote?.deletedAt) return 'edit/delete';
  return 'edit/edit';
}

export function createFakeSyncTransport(options: FakeSyncTransportOptions = {}): FakeSyncTransport {
  let state: FakeSyncServerState = options.initialState
    ? cloneState(options.initialState)
    : { owners: {} };
  let offline = false;
  let nextErrorCode: string | null = null;
  let nextErrorCount = 0;
  let nextPushErrorCode: string | null = null;
  let nextPushErrorCount = 0;
  let nextPullErrorCode: string | null = null;
  let nextPullErrorCount = 0;
  const clock = options.clock ?? defaultClock();
  const pageSize = Math.max(1, options.pullPageSize ?? 100);
  const consumeError = (push: boolean): string | null => {
    if (push && nextPushErrorCode && nextPushErrorCount > 0) {
      const code = nextPushErrorCode;
      nextPushErrorCount -= 1;
      if (nextPushErrorCount <= 0) nextPushErrorCode = null;
      return code;
    }
    if (!push && nextPullErrorCode && nextPullErrorCount > 0) {
      const code = nextPullErrorCode;
      nextPullErrorCount -= 1;
      if (nextPullErrorCount <= 0) nextPullErrorCode = null;
      return code;
    }
    if (nextErrorCode && nextErrorCount > 0) {
      const code = nextErrorCode;
      nextErrorCount -= 1;
      if (nextErrorCount <= 0) nextErrorCode = null;
      return code;
    }
    return null;
  };

  const ownerOf = (ownerUid: string): FakeSyncOwnerState => {
    if (!state.owners[ownerUid]) state.owners[ownerUid] = createOwnerState();
    return state.owners[ownerUid];
  };

  const persist = async () => {
    if (options.onChange) await options.onChange(cloneState(state));
  };

  return {
    getState: () => state,
    exportState: () => cloneState(state),
    setOffline: (value: boolean) => {
      offline = value;
    },
    isOffline: () => offline,
    failNext: (code: string, count = 1) => {
      nextErrorCode = code;
      nextErrorCount = count;
    },
    failNextPush: (code: string, count = 1) => {
      nextPushErrorCode = code;
      nextPushErrorCount = count;
    },
    failNextPull: (code: string, count = 1) => {
      nextPullErrorCode = code;
      nextPullErrorCount = count;
    },
    loadFrom: (nextState: FakeSyncServerState) => {
      state = cloneState(nextState);
    },
    reset: () => {
      state = { owners: {} };
      offline = false;
      nextErrorCode = null;
      nextErrorCount = 0;
      nextPushErrorCode = null;
      nextPushErrorCount = 0;
      nextPullErrorCode = null;
      nextPullErrorCount = 0;
    },
    injectRemoteUpdate: (ownerUid, collection, entityId, patch) => {
      const owner = ownerOf(ownerUid);
      const rows = (owner.collections[collection] ??= {});
      const existing = rows[entityId] ?? { id: entityId, ownerUid };
      const version =
        typeof existing.version === 'number' && Number.isInteger(existing.version)
          ? existing.version + 1
          : 1;
      rows[entityId] = {
        ...existing,
        ...patch,
        id: entityId,
        ownerUid,
        version,
        serverUpdatedAt: clock(),
      };
    },
    queuePullConflict: (ownerUid, conflict) => {
      ownerOf(ownerUid).pullConflicts.push(conflict);
    },
    summary: (ownerUid) => {
      const owner = state.owners[ownerUid];
      if (!owner) return { operations: 0, entities: 0, conflicts: 0, collections: {} };
      const collections: Record<string, number> = {};
      let entities = 0;
      for (const [collection, rows] of Object.entries(owner.collections)) {
        const count = Object.keys(rows ?? {}).length;
        collections[collection] = count;
        entities += count;
      }
      const receipts = Object.values(owner.operations);
      return {
        operations: receipts.length,
        entities,
        conflicts: receipts.filter((receipt) => receipt.error === 'conflict').length,
        collections,
      };
    },

    async push(ownerUid: string, operations: SyncOperation[], _deviceId?: string) {
      if (offline) {
        throw Object.assign(new Error('Fake sync server offline'), { code: 'unavailable' });
      }
      const pushErrorCode = consumeError(true);
      if (pushErrorCode) {
        throw Object.assign(new Error(`Fake sync error (${pushErrorCode})`), { code: pushErrorCode });
      }
      const owner = ownerOf(ownerUid);
      const acks: SyncAck[] = [];
      const conflictedEntities = new Set<string>();
      for (const op of operations) {
        const existingReceipt = owner.operations[op.operationId];
        if (existingReceipt) {
          acks.push({ ...existingReceipt });
          continue;
        }
        const serverTime = clock();
        const collection =
          op.entityType === 'walletSetup' ? null : (COLLECTION_BY_ENTITY_TYPE[op.entityType] ?? null);
        const baseVersion =
          typeof op.baseVersion === 'number' && Number.isInteger(op.baseVersion) && op.baseVersion >= 0
            ? op.baseVersion
            : 0;

        if (collection) {
          const rows = (owner.collections[collection] ??= {});
          const existing = rows[op.entityId];
          const entityKey = `${collection}/${op.entityId}`;
          if (conflictedEntities.has(entityKey)) {
            const blockedReceipt: FakeServerOperationReceipt = {
              operationId: op.operationId,
              accepted: false,
              error: 'conflict',
              conflict: {
                operationId: op.operationId,
                entityType: op.entityType,
                entityId: op.entityId,
                kind: conflictKind(op, existing),
                local: op.payload,
                remote: existing ?? null,
                remoteVersion:
                  typeof existing?.version === 'number' ? existing.version : undefined,
                remoteUpdatedAt:
                  typeof existing?.serverUpdatedAt === 'string'
                    ? existing.serverUpdatedAt
                    : undefined,
              },
            };
            owner.operations[op.operationId] = blockedReceipt;
            acks.push({ ...blockedReceipt });
            continue;
          }
          const remoteVersion =
            typeof existing?.version === 'number' && Number.isInteger(existing.version)
              ? existing.version
              : 0;
          if (existing && baseVersion < remoteVersion) {
            const receipt: FakeServerOperationReceipt = {
              operationId: op.operationId,
              accepted: false,
              error: 'conflict',
              conflict: {
                operationId: op.operationId,
                entityType: op.entityType,
                entityId: op.entityId,
                kind: conflictKind(op, existing),
                local: op.payload,
                remote: existing,
                remoteVersion,
                remoteUpdatedAt:
                  typeof existing.serverUpdatedAt === 'string'
                    ? existing.serverUpdatedAt
                    : typeof existing.updatedAt === 'string'
                      ? existing.updatedAt
                      : undefined,
              },
            };
            owner.operations[op.operationId] = receipt;
            conflictedEntities.add(entityKey);
            acks.push({ ...receipt });
            continue;
          }
          const payload =
            typeof op.payload === 'object' && op.payload !== null
              ? (op.payload as Record<string, unknown>)
              : {};
          const nextVersion = remoteVersion + 1;
          const nextRow: Record<string, unknown> = {
            ...(existing ?? {}),
            ...payload,
            id: op.entityId,
            ownerUid,
            version: nextVersion,
            serverUpdatedAt: serverTime,
          };
          if (op.operationKind === 'delete') {
            nextRow.deletedAt =
              typeof payload.deletedAt === 'string' && payload.deletedAt
                ? payload.deletedAt
                : serverTime;
          } else {
            delete nextRow.deletedAt;
          }
          rows[op.entityId] = nextRow;
          const receipt: FakeServerOperationReceipt = {
            operationId: op.operationId,
            accepted: true,
            serverVersion: nextVersion,
            ackedAt: serverTime,
          };
          owner.operations[op.operationId] = receipt;
          acks.push({ ...receipt });
          continue;
        }

        // walletSetup disimpan per owner dalam dokumen map.
        const setupPayload =
          typeof op.payload === 'object' && op.payload !== null
            ? (op.payload as Record<string, unknown>)
            : {};
        if (op.operationKind === 'delete') {
          delete owner.walletSetupsByOwner[ownerUid];
        } else {
          owner.walletSetupsByOwner[ownerUid] = { ...setupPayload };
        }
        const receipt: FakeServerOperationReceipt = {
          operationId: op.operationId,
          accepted: true,
          serverVersion: baseVersion + 1,
          ackedAt: serverTime,
        };
        owner.operations[op.operationId] = receipt;
        acks.push({ ...receipt });
      }
      await persist();
      return acks;
    },

    async pull(ownerUid: string, cursor: PullCursor | null): Promise<PullResult> {
      if (offline) {
        throw Object.assign(new Error('Fake sync server offline'), { code: 'unavailable' });
      }
      const pullErrorCode = consumeError(false);
      if (pullErrorCode) {
        throw Object.assign(new Error(`Fake sync error (${pullErrorCode})`), { code: pullErrorCode });
      }
      const owner = ownerOf(ownerUid);
      const rows: Array<{
        collection: BusinessCollection;
        id: string;
        data: Record<string, unknown>;
        sortKey: string;
      }> = [];
      for (const [collection] of BUSINESS_COLLECTIONS) {
        const collectionRows = owner.collections[collection] ?? {};
        for (const [id, data] of Object.entries(collectionRows)) {
          const serverUpdatedAt =
            typeof data.serverUpdatedAt === 'string'
              ? data.serverUpdatedAt
              : typeof data.updatedAt === 'string'
                ? data.updatedAt
                : '';
          rows.push({ collection, id, data, sortKey: `${serverUpdatedAt}|${id}` });
        }
      }
      rows.sort((a, b) => a.sortKey.localeCompare(b.sortKey));
      const filtered = cursor?.cursor
        ? rows.filter((row) => row.sortKey > (cursor.cursor as string))
        : rows;
      const page = filtered.slice(0, pageSize);
      const hasMore = filtered.length > page.length;
      const entities: Partial<Record<BusinessCollection, unknown[]>> = {};
      for (const row of page) {
        (entities[row.collection] ??= []).push(row.data);
      }
      const nextCursor =
        page.length > 0 ? page[page.length - 1].sortKey : (cursor?.cursor ?? null);
      const serverTime = clock();
      const conflicts = owner.pullConflicts.splice(0, owner.pullConflicts.length);
      await persist();
      return {
        entities,
        walletSetupsByOwner: Object.keys(owner.walletSetupsByOwner).length
          ? { [ownerUid]: owner.walletSetupsByOwner[ownerUid] as unknown as WalletSetup }
          : undefined,
        cursor: nextCursor,
        hasMore,
        conflicts,
        serverTime,
      };
    },

    async ack(ownerUid: string, operationIds: string[]): Promise<SyncAck[]> {
      const owner = state.owners[ownerUid];
      if (!owner) return [];
      return operationIds
        .map((operationId) => owner.operations[operationId])
        .filter((receipt): receipt is FakeServerOperationReceipt => Boolean(receipt))
        .map((receipt) => ({ ...receipt }));
    },
  };
}
