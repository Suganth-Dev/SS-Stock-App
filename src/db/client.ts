import { openDatabaseSync, type SQLiteDatabase } from 'expo-sqlite';
import { drizzle, type ExpoSQLiteDatabase } from 'drizzle-orm/expo-sqlite';

import * as schema from './schema';
import { assertNotInRestore, beginTrackedTransaction } from './restoreLock';

export const DATABASE_NAME = 'stock-manager.db';

let currentExpoDb: SQLiteDatabase = openDatabaseSync(DATABASE_NAME, { enableChangeListener: true });
let currentDb: ExpoSQLiteDatabase<typeof schema> = drizzle(currentExpoDb, { schema });
let cachedDatabasePath: string = currentExpoDb.databasePath;
let dbGeneration = 1;

type DatabaseChangeListener = (generation: number) => void;
const changeListeners = new Set<DatabaseChangeListener>();

export function getDatabaseGeneration(): number {
  return dbGeneration;
}

export function getDatabasePath(): string {
  return cachedDatabasePath;
}

export function addDatabaseChangeListener(listener: DatabaseChangeListener): () => void {
  changeListeners.add(listener);
  return () => changeListeners.delete(listener);
}

export function notifyDatabaseChanged(): void {
  changeListeners.forEach((fn) => {
    try {
      fn(dbGeneration);
    } catch (e) {
      console.warn('[DB] Change listener error:', e);
    }
  });
}

export function isDatabaseOpen(): boolean {
  try {
    if (!currentExpoDb) return false;
    currentExpoDb.getFirstSync('SELECT 1');
    return true;
  } catch {
    return false;
  }
}

export function closeDatabase(): void {
  if (currentExpoDb) {
    try {
      currentExpoDb.closeSync();
    } catch {
      // Ignored if already closed
    }
  }
}

export function reopenDatabase(options?: { silent?: boolean }): void {
  closeDatabase();
  currentExpoDb = openDatabaseSync(DATABASE_NAME, { enableChangeListener: true });
  cachedDatabasePath = currentExpoDb.databasePath;
  currentDb = drizzle(currentExpoDb, { schema });
  dbGeneration++;
  if (!options?.silent) {
    notifyDatabaseChanged();
  }
}

export function getRawDb(): ExpoSQLiteDatabase<typeof schema> {
  return currentDb;
}

export function getRawExpoDb(): SQLiteDatabase {
  return currentExpoDb;
}

export function getDb(): ExpoSQLiteDatabase<typeof schema> {
  assertNotInRestore();
  return currentDb;
}

export function getExpoDb(): SQLiteDatabase {
  assertNotInRestore();
  return currentExpoDb;
}

export const db = new Proxy({} as ExpoSQLiteDatabase<typeof schema>, {
  get(_target, prop, _receiver) {
    assertNotInRestore();
    if (prop === 'transaction') {
      return async (transactionFn: any, ...opts: any[]) => {
        assertNotInRestore();
        const endTrack = beginTrackedTransaction();
        try {
          return await currentDb.transaction(transactionFn, ...opts);
        } finally {
          endTrack();
        }
      };
    }
    const val = (currentDb as any)[prop];
    if (typeof val === 'function') {
      return val.bind(currentDb);
    }
    return val;
  },
  has(_target, prop) {
    return prop in currentDb;
  },
});

export const expoDb = new Proxy({} as SQLiteDatabase, {
  get(_target, prop, _receiver) {
    if (prop === 'closeSync') {
      return () => closeDatabase();
    }
    assertNotInRestore();
    const val = (currentExpoDb as any)[prop];
    if (typeof val === 'function') {
      return val.bind(currentExpoDb);
    }
    return val;
  },
  has(_target, prop) {
    return prop in currentExpoDb;
  },
});

/**
 * The synchronous transaction handle passed into `db.transaction(tx => ...)`. Expo SQLite's
 * driver executes transactions fully synchronously (no await inside the callback) — use this
 * for any write that must span multiple tables atomically (e.g. a purchase + its line items +
 * stock movements + a tied payment, all together).
 */
export type Tx = Parameters<typeof db.transaction>[0] extends (tx: infer T) => unknown ? T : never;
