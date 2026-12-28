import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { StorageRepository } from '../../src/application/ports';
import { migrateState } from '../../src/core/migrate';
import { emptyState } from '../../src/core/types';
import {
  BENCHMARK_ITERATIONS,
  BENCHMARK_WARMUPS,
  buildBenchmarkState,
  benchmarkDatasetSummary,
  formatMs,
  runStorageBenchmark,
  summarizeSamples,
} from '../src/dev/storageBenchmark';

test('dataset benchmark NFR-06 berisi 1.000 entitas bisnis + 100 pending + 1 saldo awal', () => {
  const state = buildBenchmarkState();
  const summary = benchmarkDatasetSummary(state);
  assert.equal(summary.businessEntities, 1000);
  assert.equal(summary.transactions, 700);
  assert.equal(summary.tasks, 150);
  assert.equal(summary.classes, 100);
  assert.equal(summary.categories, 25);
  assert.equal(summary.subjects, 25);
  assert.equal(summary.pendingOperations, 100);
  assert.equal(summary.walletSetups, 1);
  assert.equal(state.version, 2);
  assert.equal(state.syncQueue.every((op) => op.state === 'pending'), true);
  assert.equal(state.syncQueue.every((op) => op.ownerUid === 'bench-user'), true);

  const migration = migrateState(state);
  assert.equal(migration.corrupt, false);
  assert.deepEqual(migration.state, state);
});

test('summarizeSamples menghitung median, p95 nearest-rank, min, max', () => {
  const samples = Array.from({ length: 20 }, (_, index) => index + 1);
  const stats = summarizeSamples(samples);
  assert.equal(stats.count, 20);
  assert.equal(stats.min, 1);
  assert.equal(stats.median, 10.5);
  assert.equal(stats.p95, 19);
  assert.equal(stats.max, 20);

  const odd = summarizeSamples([5, 1, 3]);
  assert.equal(odd.median, 3);
  assert.equal(odd.p95, 5);
  const empty = summarizeSamples([]);
  assert.deepEqual(empty, { count: 0, min: 0, median: 0, p95: 0, max: 0 });
});

test('runStorageBenchmark menjalankan 5 pemanasan + 20 pengukuran save dan load', async () => {
  let saves = 0;
  let loads = 0;
  const repository: StorageRepository = {
    async load() {
      loads += 1;
      return {
        state: structuredClone(emptyState),
        source: 'empty',
        corrupt: false,
        persisted: true,
        legacyAvailable: false,
      };
    },
    async save() {
      saves += 1;
      return true;
    },
    async moveCorruptAside() {
      return true;
    },
    async backupText() {
      return null;
    },
    async corruptRaw() {
      return null;
    },
  };
  let clock = 0;
  const result = await runStorageBenchmark(repository, {
    warmups: 2,
    iterations: 3,
    now: () => {
      clock += 5;
      return clock;
    },
  });
  assert.equal(saves, 5);
  assert.equal(loads, 5);
  assert.equal(result.warmups, 2);
  assert.equal(result.iterations, 3);
  assert.equal(result.saveFailures, 0);
  assert.equal(result.save.median, 5);
  assert.equal(result.load.median, 5);
  assert.equal(result.passed, true);
  assert.equal(BENCHMARK_WARMUPS, 5);
  assert.equal(BENCHMARK_ITERATIONS, 20);
});

test('runStorageBenchmark menandai gagal bila save mengembalikan false', async () => {
  const repository: StorageRepository = {
    async load() {
      return {
        state: structuredClone(emptyState),
        source: 'empty',
        corrupt: false,
        persisted: true,
        legacyAvailable: false,
      };
    },
    async save() {
      return false;
    },
    async moveCorruptAside() {
      return true;
    },
    async backupText() {
      return null;
    },
    async corruptRaw() {
      return null;
    },
  };
  const result = await runStorageBenchmark(repository, { warmups: 1, iterations: 2 });
  assert.ok(result.saveFailures > 0);
  assert.equal(result.passed, false);
});

test('formatMs memakai tiga angka desimal', () => {
  assert.equal(formatMs(1.23456), '1.235 ms');
  assert.equal(formatMs(1000), '1000.000 ms');
});
