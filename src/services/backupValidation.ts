import { getTableName, is, sql } from 'drizzle-orm';
import { SQLiteTable, type AnySQLiteTable } from 'drizzle-orm/sqlite-core';
import * as FileSystem from 'expo-file-system';
import { Directory, File } from 'expo-file-system';

import * as schema from '../db/schema';
import migrations from '../db/migrations/migrations';
import { getItemsDirectory, getLogosDirectory } from './imageService';
import type { BackupManifest } from './backupService';

export function getExpectedSchemaTables(): string[] {
  const tables: string[] = [];
  for (const val of Object.values(schema)) {
    if (is(val, SQLiteTable)) {
      tables.push(getTableName(val));
    }
  }
  return tables;
}

export async function validateDiskSpace(requiredBytes: number): Promise<void> {
  try {
    if (FileSystem.getFreeDiskStorageAsync) {
      const freeBytes = await FileSystem.getFreeDiskStorageAsync();
      // Require at least 2.5x the required bytes (safety margin)
      const minRequired = requiredBytes * 2.5;
      if (freeBytes < minRequired) {
        throw new Error(
          `Insufficient device storage. Need at least ${Math.round(minRequired / (1024 * 1024))} MB free, but only ${Math.round(freeBytes / (1024 * 1024))} MB is available.`,
        );
      }
    }
  } catch (err: any) {
    if (err.message?.includes('Insufficient device storage')) {
      throw err;
    }
    // If getFreeDiskStorageAsync is unsupported or fails non-critically, proceed
  }
}

export function validateVersionCompatibility(manifest: BackupManifest): void {
  const currentSchemaVersion = migrations.journal.entries.length;
  if (manifest.dbSchemaVersion > currentSchemaVersion) {
    throw new Error(
      `This backup was created by a newer version of SS-Stock (schema v${manifest.dbSchemaVersion}, current v${currentSchemaVersion}). Please update the app before restoring.`,
    );
  }
}

export async function validateAllTablesExist(expoDb: any): Promise<void> {
  const rows: { name: string }[] = await expoDb.getAllAsync(
    "SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%';",
  );
  const existingTables = new Set(rows.map((r) => r.name));

  const expectedTables = getExpectedSchemaTables();
  const missingTables = expectedTables.filter((t) => !existingTables.has(t));

  if (missingTables.length > 0) {
    throw new Error(`Database validation failed: missing required tables: ${missingTables.join(', ')}`);
  }
}

export async function validateForeignKeyIntegrity(expoDb: any): Promise<void> {
  try {
    const violations: any[] = await expoDb.getAllAsync('PRAGMA foreign_key_check;');
    if (violations && violations.length > 0) {
      throw new Error(`Foreign key integrity check failed with ${violations.length} violation(s).`);
    }
  } catch (err: any) {
    if (err.message?.includes('Foreign key integrity check failed')) {
      throw err;
    }
    console.warn('[Validation] PRAGMA foreign_key_check error:', err);
  }
}

async function countRows(db: any, table: AnySQLiteTable): Promise<number> {
  const rows = await db.select({ count: sql<number>`count(*)` }).from(table);
  return rows[0]?.count ?? 0;
}

function countFiles(directory: Directory): number {
  return directory.exists ? directory.list().filter((entry) => entry instanceof File).length : 0;
}

function countMatches(actual: number, expected: number | undefined): boolean {
  return expected === undefined || actual === expected;
}

export async function validateRestoredCounts(db: any, manifest: BackupManifest): Promise<void> {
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
    countRows(db, schema.companies),
    countRows(db, schema.items),
    countRows(db, schema.parties),
    countRows(db, schema.sales),
    countRows(db, schema.purchases),
    countRows(db, schema.deliveryChallans),
    countRows(db, schema.payments),
    countRows(db, schema.expenses),
    countRows(db, schema.stockMovements),
    countRows(db, schema.activityLogs),
    countRows(db, schema.notifications),
  ]);

  const imageCount = countFiles(getItemsDirectory());
  const logoCount = countFiles(getLogosDirectory());

  const countsMatch =
    companyCount === manifest.companyCount &&
    itemCount === manifest.itemCount &&
    saleCount === manifest.saleCount &&
    purchaseCount === manifest.purchaseCount &&
    imageCount === manifest.imageCount &&
    countMatches(partyCount, manifest.partyCount) &&
    countMatches(challanCount, manifest.challanCount) &&
    countMatches(paymentCount, manifest.paymentCount) &&
    countMatches(expenseCount, manifest.expenseCount) &&
    countMatches(stockMovementCount, manifest.stockMovementCount) &&
    countMatches(activityLogCount, manifest.activityLogCount) &&
    countMatches(notificationCount, manifest.notificationCount) &&
    countMatches(logoCount, manifest.logoCount);

  if (manifest.companyCount > 0 && companyCount === 0) {
    throw new Error('Database validation failed: No companies restored from backup.');
  }

  if (!countsMatch) {
    console.warn(
      `[Validation] Restored data counts differed from backup manifest: ` +
        `companies=${companyCount}/${manifest.companyCount}, items=${itemCount}/${manifest.itemCount}, ` +
        `sales=${saleCount}/${manifest.saleCount}, purchases=${purchaseCount}/${manifest.purchaseCount}, ` +
        `photos=${imageCount}/${manifest.imageCount}`,
    );
  }
}

export async function validateCompanyAndRelationships(db: any): Promise<void> {
  // 1. Must have at least one company
  const allCompanies = await db.select().from(schema.companies);
  if (allCompanies.length === 0) {
    throw new Error('Database validation failed: No business found in restored database.');
  }

  const validCompanyIds = new Set(allCompanies.map((c: any) => c.id));

  // 2. Orphan checks
  const orphanItems = await db
    .select({ id: schema.items.id, companyId: schema.items.companyId })
    .from(schema.items);
  for (const item of orphanItems) {
    if (!validCompanyIds.has(item.companyId)) {
      throw new Error(`Orphan item detected: item id ${item.id} belongs to non-existent company ${item.companyId}`);
    }
  }

  const orphanParties = await db
    .select({ id: schema.parties.id, companyId: schema.parties.companyId })
    .from(schema.parties);
  for (const party of orphanParties) {
    if (!validCompanyIds.has(party.companyId)) {
      throw new Error(`Orphan party detected: party id ${party.id} belongs to non-existent company ${party.companyId}`);
    }
  }

  const orphanSales = await db
    .select({ id: schema.sales.id, companyId: schema.sales.companyId })
    .from(schema.sales);
  for (const sale of orphanSales) {
    if (!validCompanyIds.has(sale.companyId)) {
      throw new Error(`Orphan sale detected: sale id ${sale.id} belongs to non-existent company ${sale.companyId}`);
    }
  }

  // 3. Item images check: ensure files exist on disk if referenced
  const itemsWithImages = await db
    .select({ id: schema.items.id, imageUri: schema.items.imageUri })
    .from(schema.items)
    .where(sql`${schema.items.imageUri} IS NOT NULL`);

  const itemsDir = getItemsDirectory();
  for (const it of itemsWithImages) {
    if (it.imageUri) {
      // The filename is the last segment of the URI
      const filename = it.imageUri.split('/').pop();
      if (filename) {
        const file = new File(itemsDir, filename);
        if (!file.exists) {
          console.warn(`[Validation] Referenced item image ${filename} not found in restored items directory.`);
        }
      }
    }
  }
}
