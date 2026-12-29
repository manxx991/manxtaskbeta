import type {
  FirestoreDocSnapshotLike,
  FirestoreQuerySnapshotLike,
  FirestoreSdk,
  FirestoreTransactionLike,
} from '../../src/platform/firestoreSyncTransport';

type PathRef = { kind: 'collection' | 'doc' | 'db'; path: string[] };
type Constraint =
  | { type: 'orderBy'; field: string }
  | { type: 'limit'; count: number }
  | { type: 'startAfter'; values: unknown[] }
  | { type: 'where'; field: string; op: string; value: unknown };

const SERVER_TIMESTAMP = { __serverTimestamp: true } as const;

function isServerTimestamp(value: unknown): boolean {
  return (
    typeof value === 'object' &&
    value !== null &&
    (value as { __serverTimestamp?: boolean }).__serverTimestamp === true
  );
}

function resolveValue(
  value: unknown,
  makeTimestamp: () => Date,
): unknown {
  if (isServerTimestamp(value)) return makeTimestamp();
  if (Array.isArray(value)) return value.map((item) => resolveValue(item, makeTimestamp));
  if (typeof value === 'object' && value !== null) {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = resolveValue(item, makeTimestamp);
    }
    return out;
  }
  return value;
}

function comparable(value: unknown): number | string {
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (typeof value === 'string') return value;
  return '';
}

export interface FakeFirestoreSdk extends FirestoreSdk {
  store: Map<string, Record<string, unknown>>;
  emulatorCalls: Array<{ host: string; port: number }>;
  seed(path: string, data: Record<string, unknown>): void;
  read(path: string): Record<string, unknown> | undefined;
  clear(): void;
}

export function createFakeFirestoreSdk(): FakeFirestoreSdk {
  const store = new Map<string, Record<string, unknown>>();
  const emulatorCalls: Array<{ host: string; port: number }> = [];
  let clockMs = Date.parse('2026-12-29T00:00:00.000Z');
  const makeTimestamp = () => {
    const value = new Date(clockMs);
    clockMs += 1000;
    return value;
  };

  const refPath = (ref: unknown): string[] => (ref as PathRef).path;

  const sdk: FakeFirestoreSdk = {
    store,
    emulatorCalls,
    seed(path, data) {
      store.set(path, structuredClone(data));
    },
    read(path) {
      const value = store.get(path);
      return value ? structuredClone(value) : undefined;
    },
    clear() {
      store.clear();
    },
    collection(parent, ...segments) {
      return { kind: 'collection', path: [...refPath(parent), ...segments] } satisfies PathRef;
    },
    doc(parent, ...segments) {
      return { kind: 'doc', path: [...refPath(parent), ...segments] } satisfies PathRef;
    },
    query(ref, ...constraints) {
      return { ref, constraints };
    },
    orderBy(field) {
      return { type: 'orderBy', field } satisfies Constraint;
    },
    limit(count) {
      return { type: 'limit', count } satisfies Constraint;
    },
    startAfter(...values) {
      return { type: 'startAfter', values } satisfies Constraint;
    },
    where(field, op, value) {
      return { type: 'where', field, op, value } satisfies Constraint;
    },
    async getDocs(queryRef) {
      const { ref, constraints } = queryRef as { ref: PathRef; constraints: Constraint[] };
      const collectionPath = ref.path.join('/');
      const orderBy = constraints.filter((c): c is Extract<Constraint, { type: 'orderBy' }> => c.type === 'orderBy');
      const limitConstraint = constraints.find((c): c is Extract<Constraint, { type: 'limit' }> => c.type === 'limit');
      const startAfter = constraints.find((c): c is Extract<Constraint, { type: 'startAfter' }> => c.type === 'startAfter');
      const where = constraints.filter((c): c is Extract<Constraint, { type: 'where' }> => c.type === 'where');

      const entries: Array<{ id: string; data: Record<string, unknown> }> = [];
      for (const [key, data] of store) {
        if (!key.startsWith(`${collectionPath}/`)) continue;
        const rest = key.slice(collectionPath.length + 1);
        if (rest.includes('/')) continue;
        entries.push({ id: rest, data: structuredClone(data) });
      }
      const matchesWhere = (data: Record<string, unknown>, constraint: Extract<Constraint, { type: 'where' }>) => {
        const value = data[constraint.field];
        if (constraint.op === '==') return value === constraint.value;
        if (constraint.op === '>=') return comparable(value) >= comparable(constraint.value);
        if (constraint.op === '>') return comparable(value) > comparable(constraint.value);
        if (constraint.op === '<=') return comparable(value) <= comparable(constraint.value);
        if (constraint.op === '<') return comparable(value) < comparable(constraint.value);
        return false;
      };
      let filtered = entries.filter((entry) => where.every((w) => matchesWhere(entry.data, w)));
      const fieldValue = (entry: { id: string; data: Record<string, unknown> }, field: string) =>
        field === '__name__' ? entry.id : entry.data[field];
      filtered.sort((a, b) => {
        for (const constraint of orderBy) {
          const aValue = comparable(fieldValue(a, constraint.field));
          const bValue = comparable(fieldValue(b, constraint.field));
          if (aValue < bValue) return -1;
          if (aValue > bValue) return 1;
        }
        return 0;
      });
      if (startAfter) {
        filtered = filtered.filter((entry) => {
          for (let index = 0; index < orderBy.length; index += 1) {
            const entryValue = comparable(fieldValue(entry, orderBy[index].field));
            const afterValue = comparable(startAfter.values[index]);
            if (entryValue > afterValue) return true;
            if (entryValue < afterValue) return false;
          }
          return false;
        });
      }
      if (limitConstraint) filtered = filtered.slice(0, limitConstraint.count);
      return {
        docs: filtered.map((entry) => ({
          id: entry.id,
          data: () => structuredClone(entry.data),
        })),
      } satisfies FirestoreQuerySnapshotLike;
    },
    async getDoc(ref) {
      const key = refPath(ref).join('/');
      const exists = store.has(key);
      return {
        id: refPath(ref)[refPath(ref).length - 1] ?? '',
        exists: () => exists,
        data: () => (exists ? structuredClone(store.get(key) as Record<string, unknown>) : undefined),
      } satisfies FirestoreDocSnapshotLike;
    },
    async setDoc(ref, data) {
      store.set(refPath(ref).join('/'), resolveValue(data, makeTimestamp) as Record<string, unknown>);
    },
    async runTransaction<T>(
      _db: unknown,
      updateFunction: (transaction: FirestoreTransactionLike) => Promise<T>,
    ): Promise<T> {
      const staged = new Map<string, Record<string, unknown>>();
      const transaction: FirestoreTransactionLike = {
        async get(ref) {
          const key = refPath(ref).join('/');
          const data = staged.get(key) ?? store.get(key);
          return {
            id: refPath(ref)[refPath(ref).length - 1] ?? '',
            exists: () => data !== undefined,
            data: () => (data ? structuredClone(data) : undefined),
          };
        },
        set(ref, data) {
          staged.set(refPath(ref).join('/'), resolveValue(data, makeTimestamp) as Record<string, unknown>);
        },
      };
      const result = await updateFunction(transaction);
      for (const [key, data] of staged) store.set(key, data);
      return result;
    },
    serverTimestamp() {
      return SERVER_TIMESTAMP;
    },
    timestampFromDate(ms) {
      return new Date(ms);
    },
    timestampToMs(value) {
      if (value instanceof Date) return value.getTime();
      if (typeof value === 'number') return value;
      if (typeof value === 'string') {
        const ms = Date.parse(value);
        return Number.isFinite(ms) ? ms : null;
      }
      if (value && typeof (value as { toMillis?: () => number }).toMillis === 'function') {
        return (value as { toMillis: () => number }).toMillis();
      }
      return null;
    },
    connectFirestoreEmulator(_db, host, port) {
      emulatorCalls.push({ host, port });
    },
  };

  return sdk;
}

export function fakeDb(): PathRef {
  return { kind: 'db', path: [] };
}
