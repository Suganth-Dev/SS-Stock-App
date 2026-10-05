import { and, eq, isNull, isNotNull, sql } from 'drizzle-orm';
import type { AnySQLiteTable } from 'drizzle-orm/sqlite-core';
import { toByteArray } from 'base64-js';
import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';
import dayjs from 'dayjs';
import { migrate } from 'drizzle-orm/expo-sqlite/migrator';

import {
  db,
  expoDb,
  closeDatabase,
  reopenDatabase,
  getRawDb,
  getRawExpoDb,
  getDatabasePath,
  notifyDatabaseChanged,
} from '../db/client';
import {
  activityLogs,
  categories,
  companies,
  deliveryChallans,
  expenses,
  items,
  notifications,
  parties,
  payments,
  purchases,
  sales,
  stockMovements,
  units,
} from '../db/schema';
import migrations from '../db/migrations/migrations';
import { getItemsDirectory, getLogosDirectory } from './imageService';
import { persistActiveCompanyId, useCompanyStore } from '../store/companyStore';
import { isValidSqliteHeader } from '../utils/sqliteFile';
import { toFileUri } from '../utils/fileUri';
import { acquireRestoreLock, releaseRestoreLock } from '../db/restoreLock';
import {
  clearRestoreMarker,
  hasInterruptedRestoreMarker,
  readRestoreMarker,
  writeRestoreMarker,
} from './restoreRecovery';
import {
  validateAllTablesExist,
  validateCompanyAndRelationships,
  validateDiskSpace,
  validateForeignKeyIntegrity,
  validateRestoredCounts,
  validateVersionCompatibility,
} from './backupValidation';

const APP_VERSION = '1.0.0';
const MANIFEST_VERSION = 2;
const IMAGES_ENTRY_PREFIX = 'images/';
const LOGOS_ENTRY_PREFIX = 'logos/';
const DATABASE_ENTRY = 'database.db';
const MANIFEST_ENTRY = 'manifest.json';
const SNAPSHOT_DIR_NAME = 'pre-restore-snapshot';
const SNAPSHOT_EXPECTED_MANIFEST_ENTRY = 'expected-manifest.json';

export interface BackupManifest {
  manifestVersion: number;
  appVersion: string;
  dbSchemaVersion: number;
  createdAt: string;
  activeCompanyId: number | null;
  companyCount: number;
  itemCount: number;
  saleCount: number;
  purchaseCount: number;
  imageCount: number;
  partyCount?: number;
  challanCount?: number;
  paymentCount?: number;
  expenseCount?: number;
  stockMovementCount?: number;
  activityLogCount?: number;
  notificationCount?: number;
  logoCount?: number;
}

export interface RestoreResult {
  restoredCompanyId: number;
  companyName: string;
  itemCount: number;
}

export class RestoreDestructivePhaseError extends Error {
  readonly rolledBack: boolean;

  constructor(message: string, rolledBack: boolean) {
    super(message);
    this.name = 'RestoreDestructivePhaseError';
    this.rolledBack = rolledBack;
  }
}

function getBackupsDirectory(): Directory {
  const directory = new Directory(Paths.cache, 'backups');
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }
  return directory;
}

export function getSnapshotDirectory(): Directory {
  return new Directory(Paths.document, SNAPSHOT_DIR_NAME);
}

function countFiles(directory: Directory): number {
  return directory.exists ? directory.list().filter((entry) => entry instanceof File).length : 0;
}

export function getDatabaseFile(): File {
  return new File(toFileUri(getDatabasePath()));
}

async function countRows(table: AnySQLiteTable): Promise<number> {
  const rows = await db.select({ count: sql<number>`count(*)` }).from(table);
  return rows[0]?.count ?? 0;
}

async function buildManifest(): Promise<BackupManifest> {
  const [
    companyCount,
    itemCount,
    partyCount,
    saleCount,
    purchaseCount,
    challanCount,
    paymentCount,
    expenseCount,
    stockMovementCount,
    activityLogCount,
    notificationCount,
  ] = await Promise.all([
    countRows(companies),
    countRows(items),
    countRows(parties),
    countRows(sales),
    countRows(purchases),
    countRows(deliveryChallans),
    countRows(payments),
    countRows(expenses),
    countRows(stockMovements),
    countRows(activityLogs),
    countRows(notifications),
  ]);

  return {
    manifestVersion: MANIFEST_VERSION,
    appVersion: APP_VERSION,
    dbSchemaVersion: migrations.journal.entries.length,
    createdAt: new Date().toISOString(),
    activeCompanyId: useCompanyStore.getState().activeCompanyId,
    companyCount,
    itemCount,
    partyCount,
    saleCount,
    purchaseCount,
    challanCount,
    paymentCount,
    expenseCount,
    stockMovementCount,
    activityLogCount,
    notificationCount,
    imageCount: countFiles(getItemsDirectory()),
    logoCount: countFiles(getLogosDirectory()),
  };
}

function copyDirectoryFilesSync(source: Directory, destination: Directory): void {
  destination.create({ intermediates: true, idempotent: true });
  if (!source.exists) return;
  for (const entry of source.list()) {
    if (entry instanceof File) {
      entry.copySync(new File(destination, entry.name), { overwrite: true });
    }
  }
}

function writePreRestoreSnapshot(): void {
  const snapshotDir = getSnapshotDirectory();
  if (snapshotDir.exists) snapshotDir.delete();
  snapshotDir.create({ intermediates: true, idempotent: true });

  const dbFile = getDatabaseFile();
  if (dbFile.exists) {
    dbFile.copySync(new File(snapshotDir, DATABASE_ENTRY), { overwrite: true });
  }
  copyDirectoryFilesSync(getItemsDirectory(), new Directory(snapshotDir, 'items'));
  copyDirectoryFilesSync(getLogosDirectory(), new Directory(snapshotDir, 'logos'));
}

function rollbackFromSnapshotSync(): void {
  const snapshotDir = getSnapshotDirectory();
  if (!snapshotDir.exists) return;

  const snapshotDbFile = new File(snapshotDir, DATABASE_ENTRY);
  if (snapshotDbFile.exists) {
    snapshotDbFile.copySync(getDatabaseFile(), { overwrite: true });
  }

  const itemsDir = getItemsDirectory();
  if (itemsDir.exists) itemsDir.delete();
  copyDirectoryFilesSync(new Directory(snapshotDir, 'items'), itemsDir);

  const logosDir = getLogosDirectory();
  if (logosDir.exists) logosDir.delete();
  copyDirectoryFilesSync(new Directory(snapshotDir, 'logos'), logosDir);
}

async function verifyOrphanIntegrity(targetDb: any = getRawDb()): Promise<void> {
  const orphanItemCategory = await targetDb
    .select({ id: items.id })
    .from(items)
    .leftJoin(categories, and(eq(items.categoryId, categories.id), eq(items.companyId, categories.companyId)))
    .where(and(isNotNull(items.categoryId), isNull(categories.id)))
    .limit(1);
  if (orphanItemCategory.length > 0) {
    throw new Error('Database integrity check failed: Found item with invalid category reference.');
  }

  const orphanItemUnit = await targetDb
    .select({ id: items.id })
    .from(items)
    .leftJoin(units, and(eq(items.primaryUnitId, units.id), eq(items.companyId, units.companyId)))
    .where(and(isNotNull(items.primaryUnitId), isNull(units.id)))
    .limit(1);
  if (orphanItemUnit.length > 0) {
    throw new Error('Database integrity check failed: Found item with invalid unit reference.');
  }

  const orphanSaleParty = await targetDb
    .select({ id: sales.id })
    .from(sales)
    .leftJoin(parties, and(eq(sales.partyId, parties.id), eq(sales.companyId, parties.companyId)))
    .where(and(isNotNull(sales.partyId), isNull(parties.id)))
    .limit(1);
  if (orphanSaleParty.length > 0) {
    throw new Error('Database integrity check failed: Found sale with invalid customer/supplier reference.');
  }

  const orphanPurchaseParty = await targetDb
    .select({ id: purchases.id })
    .from(purchases)
    .leftJoin(parties, and(eq(purchases.partyId, parties.id), eq(purchases.companyId, parties.companyId)))
    .where(and(isNotNull(purchases.partyId), isNull(parties.id)))
    .limit(1);
  if (orphanPurchaseParty.length > 0) {
    throw new Error('Database integrity check failed: Found purchase with invalid supplier reference.');
  }
}

export const backupService = {
  async exportBackup(): Promise<string> {
    await expoDb.execAsync('PRAGMA wal_checkpoint(TRUNCATE);');

    const manifest = await buildManifest();

    const zip = new JSZip();
    zip.file(MANIFEST_ENTRY, JSON.stringify(manifest, null, 2));
    zip.file(DATABASE_ENTRY, getDatabaseFile().bytesSync());

    const itemsDir = getItemsDirectory();
    if (itemsDir.exists) {
      for (const entry of itemsDir.list()) {
        if (entry instanceof File) {
          zip.file(`${IMAGES_ENTRY_PREFIX}${entry.name}`, entry.bytesSync());
        }
      }
    }

    const logosDir = getLogosDirectory();
    if (logosDir.exists) {
      for (const entry of logosDir.list()) {
        if (entry instanceof File) {
          zip.file(`${LOGOS_ENTRY_PREFIX}${entry.name}`, entry.bytesSync());
        }
      }
    }

    const base64 = await zip.generateAsync({ type: 'base64', compression: 'DEFLATE' });
    const filename = `stock-backup-${dayjs().format('YYYY-MM-DD')}.zip`;
    const destination = new File(getBackupsDirectory(), filename);
    destination.write(toByteArray(base64));
    return destination.uri;
  },

  async shareBackup(): Promise<void> {
    const uri = await backupService.exportBackup();
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/zip', dialogTitle: 'Save Backup' });
    }
  },

  async pickBackupFile(): Promise<string | null> {
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (result.canceled || !result.assets?.[0]) return null;
    return result.assets[0].uri;
  },

  async readManifest(zipUri: string): Promise<BackupManifest> {
    const zip = await JSZip.loadAsync(new File(toFileUri(zipUri)).bytesSync());
    const entry = zip.file(MANIFEST_ENTRY);
    if (!entry) {
      throw new Error('This file is not a valid backup — manifest.json is missing.');
    }
    return JSON.parse(await entry.async('string')) as BackupManifest;
  },

  async restoreBackup(zipUri: string): Promise<RestoreResult> {
    const zipBytes = new File(toFileUri(zipUri)).bytesSync();
    await validateDiskSpace(zipBytes.length);

    const zip = await JSZip.loadAsync(zipBytes);

    const manifestEntry = zip.file(MANIFEST_ENTRY);
    if (!manifestEntry) {
      throw new Error('This file is not a valid backup — manifest.json is missing.');
    }
    const manifest = JSON.parse(await manifestEntry.async('string')) as BackupManifest;
    validateVersionCompatibility(manifest);

    const dbEntry = zip.file(DATABASE_ENTRY);
    if (!dbEntry) {
      throw new Error('This file is not a valid backup — database.db is missing.');
    }
    const dbBytes = await dbEntry.async('uint8array');
    if (!isValidSqliteHeader(dbBytes)) {
      throw new Error("This backup's database file is corrupted or invalid — nothing was changed.");
    }

    const imageFiles: { name: string; bytes: Uint8Array }[] = [];
    const logoFiles: { name: string; bytes: Uint8Array }[] = [];
    const fileEntries: { path: string; entry: JSZip.JSZipObject; type: 'image' | 'logo' }[] = [];
    zip.forEach((relativePath, entry) => {
      if (!entry.dir) {
        if (relativePath.startsWith(IMAGES_ENTRY_PREFIX) || relativePath.startsWith('items/')) {
          fileEntries.push({ path: relativePath, entry, type: 'image' });
        } else if (relativePath.startsWith(LOGOS_ENTRY_PREFIX)) {
          fileEntries.push({ path: relativePath, entry, type: 'logo' });
        }
      }
    });
    for (const item of fileEntries) {
      if (item.type === 'image') {
        const name = item.path.startsWith(IMAGES_ENTRY_PREFIX)
          ? item.path.slice(IMAGES_ENTRY_PREFIX.length)
          : item.path.slice('items/'.length);
        imageFiles.push({ name, bytes: await item.entry.async('uint8array') });
      } else {
        logoFiles.push({ name: item.path.slice(LOGOS_ENTRY_PREFIX.length), bytes: await item.entry.async('uint8array') });
      }
    }

    // Acquire lock to block all other database operations during restore
    await acquireRestoreLock(5000);

    try {
      await getRawExpoDb().execAsync('PRAGMA wal_checkpoint(TRUNCATE);').catch(() => {});
      writeRestoreMarker('PREPARING', manifest);
      writePreRestoreSnapshot();
      new File(getSnapshotDirectory(), SNAPSHOT_EXPECTED_MANIFEST_ENTRY).write(JSON.stringify(manifest));

      // Overwrite database file and unpack media
      writeRestoreMarker('RESTORING', manifest);
      closeDatabase();
      getDatabaseFile().write(dbBytes);

      const itemsDir = getItemsDirectory();
      if (itemsDir.exists) itemsDir.delete();
      itemsDir.create({ intermediates: true, idempotent: true });
      for (const image of imageFiles) {
        new File(itemsDir, image.name).write(image.bytes);
      }

      const logosDir = getLogosDirectory();
      if (logosDir.exists) logosDir.delete();
      logosDir.create({ intermediates: true, idempotent: true });
      for (const logo of logoFiles) {
        new File(logosDir, logo.name).write(logo.bytes);
      }

      // Reopen fresh database connection silently and run migrations & deep validations
      reopenDatabase({ silent: true });
      const rawDb = getRawDb();
      const rawExpoDb = getRawExpoDb();

      await migrate(rawDb, migrations);

      await validateAllTablesExist(rawExpoDb);
      await validateForeignKeyIntegrity(rawExpoDb);
      await validateRestoredCounts(rawDb, manifest);
      await validateCompanyAndRelationships(rawDb);
      await verifyOrphanIntegrity(rawDb);

      // Determine active company deterministically
      const activeCompanies = await rawDb.select().from(companies).where(eq(companies.isActive, true));
      const allCompanies = activeCompanies.length > 0 ? activeCompanies : await rawDb.select().from(companies);
      if (allCompanies.length === 0) {
        throw new Error('Restored database contains no business.');
      }

      const candidate =
        (manifest.activeCompanyId != null && allCompanies.find((c) => c.id === manifest.activeCompanyId)) ||
        allCompanies[0];

      await persistActiveCompanyId(candidate.id);
      useCompanyStore.getState().setActiveCompanyId(candidate.id);

      // Clean up snapshot and recovery marker on confirmed success
      const snapshotDir = getSnapshotDirectory();
      if (snapshotDir.exists) snapshotDir.delete();
      clearRestoreMarker();
      releaseRestoreLock('READY');
      notifyDatabaseChanged();

      return {
        restoredCompanyId: candidate.id,
        companyName: candidate.name,
        itemCount: manifest.itemCount,
      };
    } catch (error: any) {
      writeRestoreMarker('ROLLING_BACK', manifest);
      let rolledBack = false;
      try {
        closeDatabase();
        rollbackFromSnapshotSync();
        reopenDatabase({ silent: true });
        await migrate(getRawDb(), migrations);
        await validateAllTablesExist(getRawExpoDb());
        rolledBack = true;
        clearRestoreMarker();
      } catch (rollbackErr) {
        console.error('[Restore] Rollback recovery also failed:', rollbackErr);
      }

      releaseRestoreLock(rolledBack ? 'READY' : 'FAILED');
      if (rolledBack) {
        notifyDatabaseChanged();
      }
      throw new RestoreDestructivePhaseError(
        error instanceof Error ? error.message : 'Restore failed while writing data.',
        rolledBack,
      );
    }
  },

  hasPendingRestoreSnapshot(): boolean {
    const snapshotDir = getSnapshotDirectory();
    return snapshotDir.exists && new File(snapshotDir, SNAPSHOT_EXPECTED_MANIFEST_ENTRY).exists;
  },

  async handleInterruptedRestoreIfAny(): Promise<boolean> {
    if (!hasInterruptedRestoreMarker()) return false;
    const marker = readRestoreMarker();
    if (!marker) return false;

    console.warn('[RestoreRecovery] Detected interrupted restore from marker:', marker.phase);

    try {
      const rawDb = getRawDb();
      const rawExpoDb = getRawExpoDb();

      // Check if the current database is already valid
      await validateAllTablesExist(rawExpoDb);
      await validateCompanyAndRelationships(rawDb);

      // Current DB is valid! Finalize
      const activeCompanies = await rawDb.select().from(companies).where(eq(companies.isActive, true));
      if (activeCompanies.length > 0) {
        const candidate =
          (marker.manifest?.activeCompanyId != null &&
            activeCompanies.find((c) => c.id === marker.manifest.activeCompanyId)) ||
          activeCompanies[0];
        await persistActiveCompanyId(candidate.id);
        useCompanyStore.getState().setActiveCompanyId(candidate.id);
      }
      clearRestoreMarker();
      const snapshotDir = getSnapshotDirectory();
      if (snapshotDir.exists) snapshotDir.delete();
      return true;
    } catch {
      // Rollback to snapshot
      try {
        closeDatabase();
        rollbackFromSnapshotSync();
        reopenDatabase({ silent: true });
        await migrate(getRawDb(), migrations);
        clearRestoreMarker();
        const snapshotDir = getSnapshotDirectory();
        if (snapshotDir.exists) snapshotDir.delete();
        notifyDatabaseChanged();
        return true;
      } catch (e) {
        console.error('[RestoreRecovery] Failed to recover from interrupted restore snapshot:', e);
        return false;
      }
    }
  },

  async confirmRestoreHealthy(): Promise<void> {
    const snapshotDir = getSnapshotDirectory();
    if (!snapshotDir.exists) return;
    try {
      const rawDb = getRawDb();
      const rawExpoDb = getRawExpoDb();
      await validateAllTablesExist(rawExpoDb);
      await validateCompanyAndRelationships(rawDb);
      snapshotDir.delete();
      clearRestoreMarker();
    } catch {
      // Leave snapshot in place for recovery
    }
  },

  async rollbackToPreRestoreSnapshot(): Promise<void> {
    try {
      closeDatabase();
    } catch {
      // Connection may already be closed
    }
    rollbackFromSnapshotSync();
    reopenDatabase({ silent: true });
    await migrate(getRawDb(), migrations);
    const snapshotDir = getSnapshotDirectory();
    if (snapshotDir.exists) snapshotDir.delete();
    clearRestoreMarker();
    notifyDatabaseChanged();
  },
};
