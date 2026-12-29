import type { FirebaseRuntimeConfig } from '@manxtask/core/auth/config';
import {
  BUSINESS_COLLECTIONS,
  type BusinessCollection,
  type SyncConflict,
  type SyncOperation,
  type User,
} from '@manxtask/core/types';
import type {
  PullCursor,
  PullResult,
  SyncAck,
  SyncTransport,
} from '@manxtask/application/ports';
import { collectionForEntityType } from '@manxtask/application/syncEngine';

export const USERS_COLLECTION = 'users';
export const OPERATIONS_COLLECTION = '_operations';
export const DEVICES_COLLECTION = '_devices';
export const WALLET_SETUP_COLLECTION = 'meta';
export const WALLET_SETUP_DOCUMENT = 'walletSetupsByOwner';
export const DEFAULT_FIRESTORE_PULL_PAGE_SIZE = 100;
export const DEFAULT_FIRESTORE_EMULATOR_HOST = '10.0.2.2';
export const DEFAULT_FIRESTORE_EMULATOR_PORT = 8080;

export interface FirestoreDocSnapshotLike {
  id: string;
  exists(): boolean;
  data(): Record<string, unknown> | undefined;
}

export interface FirestoreQuerySnapshotLike {
  docs: Array<{ id: string; data(): Record<string, unknown> }>;
}

export interface FirestoreTransactionLike {
  get(ref: unknown): Promise<FirestoreDocSnapshotLike>;
  set(ref: unknown, data: Record<string, unknown>): void;
}

export interface FirestoreSdk {
  collection(parent: unknown, ...segments: string[]): unknown;
  doc(parent: unknown, ...segments: string[]): unknown;
  query(ref: unknown, ...constraints: unknown[]): unknown;
  orderBy(field: string): unknown;
  limit(count: number): unknown;
  startAfter(...values: unknown[]): unknown;
  where(field: string, op: string, value: unknown): unknown;
  getDocs(query: unknown): Promise<FirestoreQuerySnapshotLike>;
  getDoc(ref: unknown): Promise<FirestoreDocSnapshotLike>;
  setDoc(ref: unknown, data: Record<string, unknown>): Promise<void>;
  runTransaction<T>(
    db: unknown,
    updateFunction: (transaction: FirestoreTransactionLike) => Promise<T>,
  ): Promise<T>;
  serverTimestamp(): unknown;
  timestampFromDate(ms: number): unknown;
  timestampToMs(value: unknown): number | null;
  connectFirestoreEmulator?(db: unknown, host: string, port: number): void;
}

export interface FirestoreSyncTransportOptions {
  db: unknown;
  sdk: FirestoreSdk;
  pullPageSize?: number;
  now?: () => string;
  /** Default false: deviceId/DeviceState tidak pernah ditulis ke Firestore (Phase 7B keputusan B). */
  writeDeviceMetadata?: boolean;
}

export interface ParsedFirestoreCursor {
  updatedAtMs: number;
  id: string;
}

export function encodeFirestoreCursor(updatedAtMs: number, id: string): string {
  return `${updatedAtMs}|${id}`;
}

export function parseFirestoreCursor(token: string | null | undefined): ParsedFirestoreCursor | null {
  if (!token) return null;
  const separator = token.indexOf('|');
  if (separator <= 0) return null;
  const ms = Number(token.slice(0, separator));
  const id = token.slice(separator + 1);
  if (!Number.isFinite(ms) || !id) return null;
  return { updatedAtMs: ms, id };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function timestampToIso(sdk: FirestoreSdk, value: unknown): string | undefined {
  const ms = sdk.timestampToMs(value);
  if (ms === null || !Number.isFinite(ms)) return undefined;
  return new Date(ms).toISOString();
}

function versionOf(value: Record<string, unknown> | null): number {
  if (!value) return 0;
  const version = value.version;
  return typeof version === 'number' && Number.isInteger(version) && version >= 0 ? version : 0;
}

function conflictKind(
  op: SyncOperation,
  remote: Record<string, unknown> | null,
): SyncConflict['kind'] {
  if (op.operationKind === 'delete') return 'delete/edit';
  if (remote?.deletedAt) return 'edit/delete';
  return 'edit/edit';
}

function normalizeEntity(sdk: FirestoreSdk, id: string, raw: Record<string, unknown>): Record<string, unknown> {
  const entity: Record<string, unknown> = { ...raw, id };
  const serverUpdatedAt = timestampToIso(sdk, raw.serverUpdatedAt);
  if (serverUpdatedAt) entity.serverUpdatedAt = serverUpdatedAt;
  return entity;
}

function ackFromReceipt(
  sdk: FirestoreSdk,
  operationId: string,
  data: Record<string, unknown>,
): SyncAck {
  const ack: SyncAck = {
    operationId,
    accepted: data.accepted === true,
  };
  if (typeof data.error === 'string') ack.error = data.error;
  if (typeof data.serverVersion === 'number') ack.serverVersion = data.serverVersion;
  const ackedAt = timestampToIso(sdk, data.ackedAt);
  if (ackedAt) ack.ackedAt = ackedAt;
  if (isRecord(data.conflict)) ack.conflict = data.conflict as unknown as SyncConflict;
  return ack;
}

/**
 * Adapter SyncTransport Firestore.
 * Idempotensi per operationId lewat dokumen `_operations/{operationId}` di dalam transaksi;
 * konflik versi tidak menimpa dokumen remote.
 */
export function createFirestoreSyncTransport(
  options: FirestoreSyncTransportOptions,
): SyncTransport {
  const { db, sdk } = options;
  const pageSize = Math.max(1, options.pullPageSize ?? DEFAULT_FIRESTORE_PULL_PAGE_SIZE);
  const now = options.now ?? (() => new Date().toISOString());

  return {
    async push(ownerUid, operations, deviceId) {
      const acks: SyncAck[] = [];
      const conflictedEntities = new Set<string>();
      for (const op of operations) {
        if (op.ownerUid !== ownerUid) {
          acks.push({ operationId: op.operationId, accepted: false, error: 'permission-denied' });
          continue;
        }
        const receiptRef = sdk.doc(
          db,
          USERS_COLLECTION,
          ownerUid,
          OPERATIONS_COLLECTION,
          op.operationId,
        );
        const ack = await sdk.runTransaction(db, async (transaction) => {
          const receiptSnapshot = await transaction.get(receiptRef);
          if (receiptSnapshot.exists()) {
            return ackFromReceipt(sdk, op.operationId, receiptSnapshot.data() ?? {});
          }

          const isWalletSetup = op.entityType === 'walletSetup';
          const collection = isWalletSetup ? null : collectionForEntityType(op.entityType);
          if (!isWalletSetup && !collection) {
            const receipt = {
              operationId: op.operationId,
              ownerUid,
              entityType: op.entityType,
              entityId: op.entityId,
              accepted: false,
              error: 'invalid-argument',
              ackedAt: sdk.serverTimestamp(),
            };
            transaction.set(receiptRef, receipt);
            return { operationId: op.operationId, accepted: false, error: 'invalid-argument' };
          }

          const entityRef = isWalletSetup
            ? sdk.doc(
                db,
                USERS_COLLECTION,
                ownerUid,
                WALLET_SETUP_COLLECTION,
                WALLET_SETUP_DOCUMENT,
              )
            : sdk.doc(
                db,
                USERS_COLLECTION,
                ownerUid,
                collection as BusinessCollection,
                op.entityId,
              );
          const entitySnapshot = await transaction.get(entityRef);
          const remote = entitySnapshot.exists()
            ? (entitySnapshot.data() ?? {})
            : null;
          const remoteVersion = versionOf(remote);
          const baseVersion =
            typeof op.baseVersion === 'number' &&
            Number.isInteger(op.baseVersion) &&
            op.baseVersion >= 0
              ? op.baseVersion
              : 0;
          const entityKey = `${op.entityType}/${op.entityId}`;

          if (remote && (conflictedEntities.has(entityKey) || baseVersion < remoteVersion)) {
            conflictedEntities.add(entityKey);
            const remoteUpdatedAt = timestampToIso(sdk, remote.serverUpdatedAt);
            const conflict: SyncConflict = {
              operationId: op.operationId,
              entityType: op.entityType,
              entityId: op.entityId,
              kind: conflictKind(op, remote),
              local: op.payload,
              remote: normalizeEntity(sdk, entitySnapshot.id, remote),
              remoteVersion,
              ...(remoteUpdatedAt ? { remoteUpdatedAt } : {}),
            };
            transaction.set(receiptRef, {
              operationId: op.operationId,
              ownerUid,
              entityType: op.entityType,
              entityId: op.entityId,
              accepted: false,
              error: 'conflict',
              conflict,
              ackedAt: sdk.serverTimestamp(),
            });
            return {
              operationId: op.operationId,
              accepted: false,
              error: 'conflict',
              conflict,
            };
          }

          const payload = isRecord(op.payload) ? op.payload : {};
          const nextVersion = remoteVersion + 1;
          if (isWalletSetup) {
            const current = remote;
            transaction.set(entityRef, {
              ownerUid,
              data: payload,
              version: nextVersion,
              createdAt:
                typeof current?.createdAt === 'string' ? current.createdAt : now(),
              updatedAt: now(),
              serverUpdatedAt: sdk.serverTimestamp(),
            });
          } else {
            const nextEntity: Record<string, unknown> = {
              ...(remote ?? {}),
              ...payload,
              id: op.entityId,
              ownerUid,
              version: nextVersion,
              serverUpdatedAt: sdk.serverTimestamp(),
            };
            if (op.operationKind === 'delete') {
              nextEntity.deletedAt =
                typeof payload.deletedAt === 'string' && payload.deletedAt
                  ? payload.deletedAt
                  : sdk.serverTimestamp();
            } else {
              delete nextEntity.deletedAt;
            }
            transaction.set(entityRef, nextEntity);
          }

          const receipt = {
            operationId: op.operationId,
            ownerUid,
            entityType: op.entityType,
            entityId: op.entityId,
            accepted: true,
            serverVersion: nextVersion,
            ackedAt: sdk.serverTimestamp(),
          };
          transaction.set(receiptRef, receipt);

          if (options.writeDeviceMetadata && deviceId && sdk.setDoc) {
            // Opt-in development metadata only; default false (deviceId tidak dikirim ke Firestore).
            await sdk.setDoc(
              sdk.doc(db, USERS_COLLECTION, ownerUid, DEVICES_COLLECTION, deviceId),
              { ownerUid, lastSeenAt: sdk.serverTimestamp() },
            );
          }
          return {
            operationId: op.operationId,
            accepted: true,
            serverVersion: nextVersion,
          };
        });
        const storedReceipt = await sdk.getDoc(receiptRef);
        acks.push(
          storedReceipt.exists()
            ? ackFromReceipt(sdk, op.operationId, storedReceipt.data() ?? {})
            : ack,
        );
      }
      return acks;
    },

    async pull(ownerUid, cursor: PullCursor | null): Promise<PullResult> {
      const parsedCursor = parseFirestoreCursor(cursor?.cursor ?? null);
      interface Row {
        collection: BusinessCollection;
        id: string;
        data: Record<string, unknown>;
        updatedAtMs: number;
      }
      const rows: Row[] = [];

      for (const [collectionName] of BUSINESS_COLLECTIONS) {
        const constraints: unknown[] = [sdk.orderBy('serverUpdatedAt'), sdk.orderBy('__name__')];
        if (parsedCursor) {
          constraints.push(
            sdk.startAfter(sdk.timestampFromDate(parsedCursor.updatedAtMs), parsedCursor.id),
          );
        }
        constraints.push(sdk.limit(pageSize + 1));
        const queryRef = sdk.query(
          sdk.collection(db, USERS_COLLECTION, ownerUid, collectionName),
          ...constraints,
        );
        const snapshot = await sdk.getDocs(queryRef);
        for (const docSnapshot of snapshot.docs) {
          const raw = docSnapshot.data();
          if (!isRecord(raw)) continue;
          if (raw.ownerUid !== ownerUid) continue;
          const updatedAtMs = sdk.timestampToMs(raw.serverUpdatedAt) ?? 0;
          rows.push({
            collection: collectionName,
            id: docSnapshot.id,
            data: normalizeEntity(sdk, docSnapshot.id, raw),
            updatedAtMs,
          });
        }
      }

      rows.sort((a, b) => {
        if (a.updatedAtMs !== b.updatedAtMs) return a.updatedAtMs - b.updatedAtMs;
        return a.id.localeCompare(b.id);
      });
      const afterCursor = parsedCursor
        ? rows.filter(
            (row) =>
              row.updatedAtMs > parsedCursor.updatedAtMs ||
              (row.updatedAtMs === parsedCursor.updatedAtMs && row.id > parsedCursor.id),
          )
        : rows;
      const page = afterCursor.slice(0, pageSize);
      const hasMore = afterCursor.length > page.length;
      const entities: Partial<Record<BusinessCollection, unknown[]>> = {};
      for (const row of page) {
        (entities[row.collection] ??= []).push(row.data);
      }
      const last = page.length > 0 ? page[page.length - 1] : null;
      const nextCursor = last
        ? encodeFirestoreCursor(last.updatedAtMs, last.id)
        : (cursor?.cursor ?? null);
      const latestServerIso =
        page.length > 0 ? new Date(page[page.length - 1].updatedAtMs).toISOString() : null;
      const serverTime = latestServerIso ?? cursor?.lastSyncAt ?? now();

      const walletSnapshot = await sdk.getDoc(
        sdk.doc(db, USERS_COLLECTION, ownerUid, WALLET_SETUP_COLLECTION, WALLET_SETUP_DOCUMENT),
      );
      let walletSetupsByOwner: PullResult['walletSetupsByOwner'];
      if (walletSnapshot.exists()) {
        const walletData = walletSnapshot.data() ?? {};
        if (isRecord(walletData.data)) {
          walletSetupsByOwner = {
            [ownerUid]: walletData.data as never,
          };
        }
      }

      const userSnapshot = await sdk.getDoc(sdk.doc(db, USERS_COLLECTION, ownerUid));
      const users: PullResult['users'] = [];
      if (userSnapshot.exists()) {
        const userData = userSnapshot.data() ?? {};
        if (userData.id === ownerUid || userData.ownerUid === ownerUid) {
          users.push({ ...(userData as unknown as User), id: ownerUid, ownerUid });
        }
      }

      return {
        entities,
        ...(users.length ? { users } : {}),
        ...(walletSetupsByOwner ? { walletSetupsByOwner } : {}),
        cursor: nextCursor,
        hasMore,
        conflicts: [],
        serverTime,
      };
    },

    async ack(ownerUid, operationIds) {
      const acks: SyncAck[] = [];
      for (const operationId of operationIds) {
        const snapshot = await sdk.getDoc(
          sdk.doc(db, USERS_COLLECTION, ownerUid, OPERATIONS_COLLECTION, operationId),
        );
        if (!snapshot.exists()) continue;
        const data = snapshot.data() ?? {};
        if (data.ownerUid !== ownerUid) continue;
        acks.push(ackFromReceipt(sdk, operationId, data));
      }
      return acks;
    },
  };
}

export async function loadFirestoreSdk(): Promise<FirestoreSdk> {
  const fs = await import('firebase/firestore');
  return {
    collection: (parent, ...segments) =>
      fs.collection(parent as never, ...(segments as unknown as [string, ...string[]])),
    doc: (parent, ...segments) =>
      fs.doc(parent as never, ...(segments as unknown as [string, ...string[]])),
    query: (ref, ...constraints) => fs.query(ref as never, ...(constraints as never[])),
    orderBy: (field) => fs.orderBy(field),
    limit: (count) => fs.limit(count),
    startAfter: (...values) => fs.startAfter(...(values as never[])),
    where: (field, op, value) => fs.where(field, op as never, value),
    getDocs: async (queryRef) => {
      const snapshot = await fs.getDocs(queryRef as never);
      return {
        docs: snapshot.docs.map((docSnapshot) => ({
          id: docSnapshot.id,
          data: () => docSnapshot.data() as Record<string, unknown>,
        })),
      };
    },
    getDoc: async (ref) => {
      const snapshot = await fs.getDoc(ref as never);
      return {
        id: snapshot.id,
        exists: () => snapshot.exists(),
        data: () => snapshot.data() as Record<string, unknown> | undefined,
      };
    },
    setDoc: (ref, data) => fs.setDoc(ref as never, data as never),
    runTransaction: (db, updateFunction) =>
      fs.runTransaction(db as never, async (transaction) =>
        updateFunction({
          get: async (ref) => {
            const snapshot = await transaction.get(ref as never);
            return {
              id: snapshot.id,
              exists: () => snapshot.exists(),
              data: () => snapshot.data() as Record<string, unknown> | undefined,
            };
          },
          set: (ref, data) => {
            transaction.set(ref as never, data as never);
          },
        }),
      ),
    serverTimestamp: () => fs.serverTimestamp(),
    timestampFromDate: (ms) => fs.Timestamp.fromDate(new Date(ms)),
    timestampToMs: (value) => {
      if (value && typeof (value as { toMillis?: () => number }).toMillis === 'function') {
        return (value as { toMillis: () => number }).toMillis();
      }
      if (value instanceof Date) return value.getTime();
      if (typeof value === 'string') {
        const ms = Date.parse(value);
        return Number.isFinite(ms) ? ms : null;
      }
      if (typeof value === 'number') return value;
      return null;
    },
    connectFirestoreEmulator: (db, host, port) =>
      fs.connectFirestoreEmulator(db as never, host, port),
  };
}

export interface FirebaseFirestoreSetup {
  db: unknown;
  sdk: FirestoreSdk;
}

export async function createFirebaseFirestore(options: {
  config: FirebaseRuntimeConfig;
  emulator: boolean;
  emulatorHost?: string;
  emulatorPort?: number;
  sdk?: FirestoreSdk;
}): Promise<FirebaseFirestoreSetup> {
  const sdk = options.sdk ?? (await loadFirestoreSdk());
  const appModule = await import('firebase/app');
  const app = appModule.getApps().length
    ? appModule.getApp()
    : appModule.initializeApp(options.config);
  const fs = await import('firebase/firestore');
  let db: unknown;
  try {
    db = fs.initializeFirestore(app, {});
  } catch {
    db = sdk ? fs.getFirestore(app) : fs.getFirestore(app);
  }
  if (options.emulator && sdk.connectFirestoreEmulator) {
    sdk.connectFirestoreEmulator(
      db,
      options.emulatorHost ?? DEFAULT_FIRESTORE_EMULATOR_HOST,
      options.emulatorPort ?? DEFAULT_FIRESTORE_EMULATOR_PORT,
    );
  }
  return { db, sdk };
}
