import type { StorageRepository } from '@manxtask/application/ports';
import { emptySettings, emptyState, type AppState } from '@manxtask/core/types';

export const BENCHMARK_UID = 'bench-user';
export const BENCHMARK_WARMUPS = 5;
export const BENCHMARK_ITERATIONS = 20;
export const NFR_06_LIMIT_MS = 1000;

export interface BenchmarkDatasetSummary {
  businessEntities: number;
  transactions: number;
  tasks: number;
  classes: number;
  categories: number;
  subjects: number;
  pendingOperations: number;
  walletSetups: number;
}

export function benchmarkDatasetSummary(state: AppState): BenchmarkDatasetSummary {
  return {
    businessEntities:
      state.subjects.length +
      state.tasks.length +
      state.classes.length +
      state.categories.length +
      state.transactions.length,
    transactions: state.transactions.length,
    tasks: state.tasks.length,
    classes: state.classes.length,
    categories: state.categories.length,
    subjects: state.subjects.length,
    pendingOperations: state.syncQueue.length,
    walletSetups: Object.keys(state.walletSetupsByOwner).length,
  };
}

/** Dataset NFR-06: 1.000 entitas bisnis + 100 operasi pending + 1 saldo awal. */
export function buildBenchmarkState(uid = BENCHMARK_UID): AppState {
  const createdAt = '2026-12-01T00:00:00.000Z';
  const updatedAt = '2026-12-01T00:00:00.000Z';
  const base = { createdAt, updatedAt };

  const subjects = Array.from({ length: 25 }, (_, index) => ({
    ...base,
    id: `bench-subject-${index + 1}`,
    ownerUid: uid,
    name: `Mata kuliah benchmark ${index + 1}`,
  }));

  const categories = Array.from({ length: 25 }, (_, index) => ({
    ...base,
    id: `bench-category-${index + 1}`,
    ownerUid: uid,
    name: `Kategori benchmark ${index + 1}`,
    transactionType: 'expense' as const,
  }));

  const tasks = Array.from({ length: 150 }, (_, index) => ({
    ...base,
    id: `bench-task-${index + 1}`,
    ownerUid: uid,
    subjectId: subjects[index % subjects.length].id,
    title: `Tugas benchmark ${index + 1}`,
    dueAt: '2026-12-20T10:00:00.000Z',
    priority: 'sedang' as const,
    status: 'belum' as const,
  }));

  const classes = Array.from({ length: 100 }, (_, index) => ({
    ...base,
    id: `bench-class-${index + 1}`,
    ownerUid: uid,
    subjectId: subjects[index % subjects.length].id,
    weekday: (index % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6,
    startLocalTime: '08:00',
    endLocalTime: '09:40',
  }));

  const transactions = Array.from({ length: 700 }, (_, index) => ({
    ...base,
    id: `bench-transaction-${index + 1}`,
    ownerUid: uid,
    type: 'expense' as const,
    amountMinor: 1000 + index,
    currencyCode: 'IDR' as const,
    occurredAt: '2026-12-10T10:00:00.000Z',
    categoryId: categories[index % categories.length].id,
    note: `Transaksi benchmark ${index + 1}`,
    paymentType: index % 2 === 0 ? ('cash' as const) : ('cashless' as const),
  }));

  const syncQueue = Array.from({ length: 100 }, (_, index) => ({
    operationId: `bench-operation-${index + 1}`,
    ownerUid: uid,
    entityType: 'transaction',
    entityId: transactions[index].id,
    operationKind: 'create' as const,
    payload: { id: transactions[index].id },
    localSequence: index + 1,
    state: 'pending' as const,
    retryCount: 0,
    baseVersion: 0,
  }));

  return {
    ...structuredClone(emptyState),
    version: 2,
    currentUserId: uid,
    users: [
      {
        ...base,
        id: uid,
        ownerUid: uid,
        displayName: 'Benchmark',
        email: 'benchmark@manxtask.local',
        studentType: 'mahasiswa',
        timezone: 'Asia/Jakarta',
        currencyCode: 'IDR',
      },
    ],
    subjects,
    categories,
    tasks,
    classes,
    transactions,
    walletSetupsByOwner: {
      [uid]: { openingCash: 1_000_000, openingCashless: 2_000_000 },
    },
    syncQueue,
    settings: { ...emptySettings },
  };
}

export interface NumericStats {
  count: number;
  min: number;
  median: number;
  p95: number;
  max: number;
}

/** p95 memakai nearest-rank (elemen ke-ceil(0.95*n) setelah diurutkan). */
export function summarizeSamples(samples: number[]): NumericStats {
  const sorted = [...samples].sort((a, b) => a - b);
  const count = sorted.length;
  if (count === 0) return { count: 0, min: 0, median: 0, p95: 0, max: 0 };
  const median =
    count % 2 === 1 ? sorted[(count - 1) / 2] : (sorted[count / 2 - 1] + sorted[count / 2]) / 2;
  const p95Index = Math.min(count - 1, Math.max(0, Math.ceil(0.95 * count) - 1));
  return {
    count,
    min: sorted[0],
    median,
    p95: sorted[p95Index],
    max: sorted[count - 1],
  };
}

export interface StorageBenchmarkResult {
  dataset: BenchmarkDatasetSummary;
  warmups: number;
  iterations: number;
  save: NumericStats;
  load: NumericStats;
  saveFailures: number;
  saveSamplesMs: number[];
  loadSamplesMs: number[];
  passed: boolean;
}

export interface StorageBenchmarkOptions {
  state?: AppState;
  warmups?: number;
  iterations?: number;
  now?: () => number;
}

export async function runStorageBenchmark(
  repository: StorageRepository,
  options: StorageBenchmarkOptions = {},
): Promise<StorageBenchmarkResult> {
  const state = options.state ?? buildBenchmarkState();
  const warmups = options.warmups ?? BENCHMARK_WARMUPS;
  const iterations = options.iterations ?? BENCHMARK_ITERATIONS;
  const now =
    options.now ??
    (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));

  let saveFailures = 0;
  for (let index = 0; index < warmups; index += 1) {
    if (!(await repository.save(state))) saveFailures += 1;
    await repository.load();
  }

  const saveSamplesMs: number[] = [];
  const loadSamplesMs: number[] = [];
  for (let index = 0; index < iterations; index += 1) {
    const saveStart = now();
    const saved = await repository.save(state);
    saveSamplesMs.push(now() - saveStart);
    if (!saved) saveFailures += 1;

    const loadStart = now();
    await repository.load();
    loadSamplesMs.push(now() - loadStart);
  }

  const save = summarizeSamples(saveSamplesMs);
  const load = summarizeSamples(loadSamplesMs);
  const passed =
    saveFailures === 0 &&
    save.median <= NFR_06_LIMIT_MS &&
    save.p95 <= NFR_06_LIMIT_MS &&
    load.median <= NFR_06_LIMIT_MS &&
    load.p95 <= NFR_06_LIMIT_MS;

  return {
    dataset: benchmarkDatasetSummary(state),
    warmups,
    iterations,
    save,
    load,
    saveFailures,
    saveSamplesMs,
    loadSamplesMs,
    passed,
  };
}

export function formatMs(value: number): string {
  return `${value.toFixed(3)} ms`;
}
