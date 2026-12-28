import type { SQLiteDatabase } from 'expo-sqlite';
import type { SqliteExecutor } from './sqliteSchema';

export function wrapExpoSqliteDatabase(database: SQLiteDatabase): SqliteExecutor {
  return {
    execAsync: (source) => database.execAsync(source),
    runAsync: (source, params) => database.runAsync(source, params),
    getFirstAsync: (source, params) => database.getFirstAsync(source, params ?? []),
  };
}
