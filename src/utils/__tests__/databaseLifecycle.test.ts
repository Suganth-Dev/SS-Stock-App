import {
  acquireRestoreLock,
  assertNotInRestore,
  beginTrackedTransaction,
  getRestoreState,
  isRestoring,
  releaseRestoreLock,
  RestoreInProgressError,
} from '../../db/restoreLock';
import { getExpectedSchemaTables, validateVersionCompatibility } from '../../services/backupValidation';
import type { BackupManifest } from '../../services/backupService';
import migrations from '../../db/migrations/migrations';

describe('Database Lifecycle & Restore Concurrency Lock', () => {
  beforeEach(() => {
    releaseRestoreLock('READY');
  });

  it('starts in IDLE state', () => {
    expect(isRestoring()).toBe(false);
    expect(() => assertNotInRestore()).not.toThrow();
  });

  it('blocks operations when restore lock is acquired', async () => {
    await acquireRestoreLock(1000);
    expect(isRestoring()).toBe(true);
    expect(getRestoreState()).toBe('RESTORING');
    expect(() => assertNotInRestore()).toThrow(RestoreInProgressError);

    releaseRestoreLock('READY');
    expect(isRestoring()).toBe(false);
    expect(() => assertNotInRestore()).not.toThrow();
  });

  it('waits for active transactions before entering RESTORING', async () => {
    const endTx = beginTrackedTransaction();

    let acquired = false;
    const lockPromise = acquireRestoreLock(2000).then(() => {
      acquired = true;
    });

    // While transaction is active, restore lock is waiting
    expect(acquired).toBe(false);
    expect(getRestoreState()).toBe('WAITING_TRANSACTIONS');

    // End transaction
    endTx();
    await lockPromise;

    expect(acquired).toBe(true);
    expect(getRestoreState()).toBe('RESTORING');
    releaseRestoreLock('READY');
  });

  it('times out and resets state if an active transaction never completes', async () => {
    beginTrackedTransaction(); // never ends

    await expect(acquireRestoreLock(100)).rejects.toThrow(
      'Timed out waiting for active database transactions to complete before restore.',
    );

    expect(isRestoring()).toBe(false);
    expect(getRestoreState()).toBe('IDLE');
  });

  it('resets state to IDLE immediately on releaseRestoreLock', async () => {
    await acquireRestoreLock(1000);
    expect(isRestoring()).toBe(true);
    releaseRestoreLock('READY');
    expect(isRestoring()).toBe(false);
    expect(getRestoreState()).toBe('IDLE');
    expect(() => assertNotInRestore()).not.toThrow();
  });
});

describe('Restore Deep Validation', () => {
  it('dynamically derives all expected schema tables from schema.ts', () => {
    const tables = getExpectedSchemaTables();
    expect(tables).toContain('companies');
    expect(tables).toContain('categories');
    expect(tables).toContain('units');
    expect(tables).toContain('items');
    expect(tables).toContain('parties');
    expect(tables).toContain('sales');
    expect(tables).toContain('sale_items');
    expect(tables).toContain('purchases');
    expect(tables).toContain('purchase_items');
    expect(tables).toContain('stock_movements');
    expect(tables).toContain('payments');
    expect(tables).toContain('expenses');
    expect(tables).toContain('delivery_challans');
    expect(tables).toContain('delivery_challan_items');
    expect(tables).toContain('activity_logs');
    expect(tables).toContain('notifications');
  });

  it('accepts backups created on current or older schema versions', () => {
    const currentVersion = migrations.journal.entries.length;
    const manifest: BackupManifest = {
      manifestVersion: 2,
      appVersion: '1.0.0',
      dbSchemaVersion: currentVersion,
      createdAt: new Date().toISOString(),
      activeCompanyId: 1,
      companyCount: 1,
      itemCount: 1,
      saleCount: 0,
      purchaseCount: 0,
      imageCount: 1,
    };

    expect(() => validateVersionCompatibility(manifest)).not.toThrow();

    const olderManifest = { ...manifest, dbSchemaVersion: currentVersion - 1 };
    expect(() => validateVersionCompatibility(olderManifest)).not.toThrow();
  });

  it('rejects backups created on newer schema versions', () => {
    const currentVersion = migrations.journal.entries.length;
    const futureManifest: BackupManifest = {
      manifestVersion: 2,
      appVersion: '2.0.0',
      dbSchemaVersion: currentVersion + 5,
      createdAt: new Date().toISOString(),
      activeCompanyId: 1,
      companyCount: 1,
      itemCount: 1,
      saleCount: 0,
      purchaseCount: 0,
      imageCount: 0,
    };

    expect(() => validateVersionCompatibility(futureManifest)).toThrow(
      /This backup was created by a newer version of SS-Stock/,
    );
  });
});
