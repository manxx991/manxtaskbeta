import { useState } from 'react';
import { View } from 'react-native';
import { deleteDatabaseAsync, openDatabaseAsync } from 'expo-sqlite';
import { AppButton, AppCard, AppText, ErrorState, ScreenContainer } from '@/components';
import {
  BENCHMARK_ITERATIONS,
  BENCHMARK_WARMUPS,
  NFR_06_LIMIT_MS,
  formatMs,
  runStorageBenchmark,
  type StorageBenchmarkResult,
} from '@/dev/storageBenchmark';
import { wrapExpoSqliteDatabase } from '@/platform/expoSqliteExecutor';
import { createSqliteStorageRepository } from '@/platform/sqliteStorageRepository';
import { useTheme } from '@/theme';

const BENCHMARK_DB = 'manxtask-nfr06-bench.db';

interface BenchmarkViewResult extends StorageBenchmarkResult {
  databaseSizeBytes: number;
}

/**
 * Development-only benchmark NFR-06 pada database SQLite terpisah (tidak menyentuh data akun).
 * Hasil ditampilkan ber-testID agar dapat dibaca otomasi perangkat.
 */
export default function StorageBenchScreen() {
  const { spacing } = useTheme();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<BenchmarkViewResult | null>(null);

  if (!__DEV__) {
    return (
      <ScreenContainer title="Benchmark penyimpanan">
        <ErrorState
          title="Hanya untuk development"
          message="Benchmark penyimpanan hanya tersedia pada development build."
        />
      </ScreenContainer>
    );
  }

  const run = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setResult(null);
    let database: Awaited<ReturnType<typeof openDatabaseAsync>> | null = null;
    try {
      try {
        await deleteDatabaseAsync(BENCHMARK_DB);
      } catch {
        // Database benchmark sebelumnya mungkin belum ada.
      }
      database = await openDatabaseAsync(BENCHMARK_DB);
      const executor = wrapExpoSqliteDatabase(database);
      const repository = createSqliteStorageRepository(async () => executor);
      const benchmark = await runStorageBenchmark(repository);
      const pageCount = await executor.getFirstAsync<{ page_count?: number }>('PRAGMA page_count');
      const pageSize = await executor.getFirstAsync<{ page_size?: number }>('PRAGMA page_size');
      const databaseSizeBytes = (pageCount?.page_count ?? 0) * (pageSize?.page_size ?? 0);
      setResult({ ...benchmark, databaseSizeBytes });
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      if (database) {
        try {
          await database.closeAsync();
        } catch {
          // Penutupan gagal tidak mengubah hasil yang sudah diukur.
        }
      }
      setBusy(false);
    }
  };

  return (
    <ScreenContainer title="Benchmark penyimpanan NFR-06">
      <AppText variant="bodySm" color="secondary">
        Mengukur save() dan load() SQLite untuk 1.000 entitas bisnis (700 transaksi, 150 tugas,
        100 jadwal, 25 kategori, 25 pelajaran) + 100 operasi pending + 1 saldo awal.
        {` ${BENCHMARK_WARMUPS} pemanasan + ${BENCHMARK_ITERATIONS} pengukuran, kriteria median dan p95 <= ${NFR_06_LIMIT_MS} ms.`}
      </AppText>
      <AppText variant="bodySm" color="secondary">
        Benchmark memakai database terpisah ({BENCHMARK_DB}) sehingga data akun tidak berubah.
      </AppText>
      <AppButton
        testID="storage-bench-run"
        label="Jalankan benchmark NFR-06 (dev)"
        variant="primary"
        fullWidth
        loading={busy}
        disabled={busy}
        onPress={() => void run()}
      />

      {error ? (
        <ErrorState title="Benchmark gagal" message={error} />
      ) : null}

      {result ? (
        <AppCard>
          <View style={{ gap: spacing[1] }}>
            <AppText variant="titleMd" color="success" testID="bench-status">
              Benchmark selesai
            </AppText>
            <AppText variant="bodySm" testID="bench-dataset">
              {`Dataset: ${result.dataset.businessEntities} entitas (${result.dataset.transactions} transaksi, ${result.dataset.tasks} tugas, ${result.dataset.classes} jadwal, ${result.dataset.categories} kategori, ${result.dataset.subjects} pelajaran), ${result.dataset.pendingOperations} pending, ${result.dataset.walletSetups} saldo awal`}
            </AppText>
            <AppText variant="bodySm" testID="bench-save-median">
              {`save median: ${formatMs(result.save.median)}`}
            </AppText>
            <AppText variant="bodySm" testID="bench-save-p95">
              {`save p95: ${formatMs(result.save.p95)}`}
            </AppText>
            <AppText variant="bodySm" testID="bench-save-max">
              {`save max: ${formatMs(result.save.max)}`}
            </AppText>
            <AppText variant="bodySm" testID="bench-load-median">
              {`load median: ${formatMs(result.load.median)}`}
            </AppText>
            <AppText variant="bodySm" testID="bench-load-p95">
              {`load p95: ${formatMs(result.load.p95)}`}
            </AppText>
            <AppText variant="bodySm" testID="bench-load-max">
              {`load max: ${formatMs(result.load.max)}`}
            </AppText>
            <AppText variant="bodySm" testID="bench-db-size">
              {`Ukuran DB: ${result.databaseSizeBytes} byte`}
            </AppText>
            <AppText variant="bodySm" testID="bench-save-failures">
              {`save gagal: ${result.saveFailures}`}
            </AppText>
            <AppText
              variant="bodySm"
              color={result.passed ? 'success' : 'danger'}
              testID="bench-verdict"
            >
              {result.passed
                ? 'Kriteria NFR-06 terpenuhi (median dan p95 <= 1000 ms)'
                : 'Kriteria NFR-06 tidak terpenuhi'}
            </AppText>
            <AppText variant="labelSm" color="muted" testID="bench-save-samples">
              {`save samples ms: ${result.saveSamplesMs.map((value) => value.toFixed(3)).join(', ')}`}
            </AppText>
            <AppText variant="labelSm" color="muted" testID="bench-load-samples">
              {`load samples ms: ${result.loadSamplesMs.map((value) => value.toFixed(3)).join(', ')}`}
            </AppText>
          </View>
        </AppCard>
      ) : null}
    </ScreenContainer>
  );
}
