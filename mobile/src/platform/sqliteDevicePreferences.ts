import type { DevicePreferences, DevicePreferencesRepository } from '@manxtask/application/ports';
import { normalizeThemePreference } from '@manxtask/core/theme/tokens';
import { ensureSqliteSchema, type SqliteExecutor } from './sqliteSchema';
import type { SqliteExecutorProvider } from './sqliteStorageRepository';

export const THEME_PREFERENCE_KEY = 'themePreference';

/**
 * Preferensi perangkat di tabel device_preferences, terpisah dari dokumen AppState,
 * sehingga bertahan lintas login/logout/ganti akun dan tetap terbaca saat data akun rusak.
 */
export function createSqliteDevicePreferences(
  getExecutor: SqliteExecutorProvider,
): DevicePreferencesRepository {
  const resolve = async (): Promise<SqliteExecutor> => {
    const executor = await getExecutor();
    await ensureSqliteSchema(executor);
    return executor;
  };

  return {
    async load(): Promise<DevicePreferences> {
      const executor = await resolve();
      const row = await executor.getFirstAsync<{ value?: string }>(
        'SELECT value FROM device_preferences WHERE key = ? LIMIT 1',
        [THEME_PREFERENCE_KEY],
      );
      return { themePreference: normalizeThemePreference(row?.value) };
    },

    async save(preferences: DevicePreferences): Promise<boolean> {
      const value = normalizeThemePreference(preferences?.themePreference);
      try {
        const executor = await resolve();
        await executor.execAsync('BEGIN IMMEDIATE');
        try {
          await executor.runAsync(
            `INSERT INTO device_preferences(key, value, updated_at) VALUES (?, ?, ?)
             ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
            [THEME_PREFERENCE_KEY, value, new Date().toISOString()],
          );
          await executor.execAsync('COMMIT');
          return true;
        } catch {
          try {
            await executor.execAsync('ROLLBACK');
          } catch {
            // Tidak ada transaksi aktif untuk di-rollback.
          }
          return false;
        }
      } catch {
        return false;
      }
    },
  };
}
