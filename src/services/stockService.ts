import { eq, sql } from 'drizzle-orm';

import { itemRepository, type Item, type ListItemsOptions } from '../db/repositories/itemRepository';
import { stockRepository, type StockMovement } from '../db/repositories/stockRepository';
import { notificationService } from './notificationService';
import { activityService } from './activityService';
import { imageService } from './imageService';
import type { Tx } from '../db/client';
import { activityLogs, items, stockMovements, type StockAlertState, type StockMovementType } from '../db/schema';
import { computeStockAlertState } from '../utils/stockAlert';
import { assertBelongsToCompany } from '../utils/companyGuard';

/** Matches the "Stock added (+10) — Purchase P004" / "Stock sold (-2) — Sale S012" style from the Item Activity tab. */
function describeMovementForLog(quantity: number, reason?: string | null): string {
  const verb = quantity >= 0 ? 'Stock added' : 'Stock sold';
  const sign = quantity >= 0 ? '+' : '';
  return reason ? `${verb} (${sign}${quantity}) — ${reason}` : `${verb} (${sign}${quantity})`;
}

export interface RecordMovementInput {
  companyId: number;
  itemId: number;
  type: StockMovementType;
  /** Signed delta: positive increases stock, negative decreases it. */
  quantity: number;
  unitPriceAtMovement?: number | null;
  referenceType?: string | null;
  referenceId?: number | null;
  reason?: string | null;
  batchNumber?: string | null;
  expiryDate?: Date | null;
}

export interface StockSummary {
  openingStock: number;
  currentStock: number;
  totalStockIn: number;
  totalStockOut: number;
  totalPurchaseAmount: number;
  totalSalesAmount: number;
}

export interface StockMovementWithBalance extends StockMovement {
  balanceAfter: number;
}

export interface ItemWithStock extends Item {
  currentStock: number;
}

export interface StockOverview {
  totalQuantity: number;
  totalValueAtPurchasePrice: number;
  totalValueAtSellingPrice: number;
  lowStockCount: number;
  outOfStockCount: number;
}

function summarize(movements: StockMovement[]): StockSummary {
  const summary: StockSummary = {
    openingStock: 0,
    currentStock: 0,
    totalStockIn: 0,
    totalStockOut: 0,
    totalPurchaseAmount: 0,
    totalSalesAmount: 0,
  };
  for (const movement of movements) {
    summary.currentStock += movement.quantity;
    switch (movement.type) {
      case 'OPENING':
        summary.openingStock += movement.quantity;
        break;
      case 'ADJUSTMENT_IN':
        summary.totalStockIn += movement.quantity;
        break;
      case 'ADJUSTMENT_OUT':
        summary.totalStockOut += Math.abs(movement.quantity);
        break;
      case 'PURCHASE':
        summary.totalPurchaseAmount += Math.abs(movement.quantity) * (movement.unitPriceAtMovement ?? 0);
        break;
      case 'SALE':
        summary.totalSalesAmount += Math.abs(movement.quantity) * (movement.unitPriceAtMovement ?? 0);
        break;
      default:
        break;
    }
  }
  return summary;
}

function enrichWithBalance(movements: StockMovement[]): StockMovementWithBalance[] {
  const chronological = [...movements].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  let running = 0;
  const withBalance = chronological.map((movement) => {
    running += movement.quantity;
    return { ...movement, balanceAfter: running };
  });
  return withBalance.reverse();
}

export interface AlertTransition {
  item: Item;
  newState: Exclude<StockAlertState, 'NORMAL'>;
  currentStock: number;
}

export interface SyncMovementResult {
  movement: StockMovement;
  currentStock: number;
  alertTransition: AlertTransition | null;
}

/** Sync twin of getCurrentStock, for stock-sufficiency checks inside a db.transaction(). */
function getCurrentStockSync(tx: Tx, itemId: number): number {
  const row = tx
    .select({ total: sql<number>`coalesce(sum(${stockMovements.quantity}), 0)` })
    .from(stockMovements)
    .where(eq(stockMovements.itemId, itemId))
    .get();
  return row?.total ?? 0;
}

/**
 * The transaction-safe twin of recordMovement, for callers that must keep the stock ledger
 * atomic with other table writes (Purchases, Sales) inside a single db.transaction(tx => ...).
 * Expo SQLite transactions run fully synchronously, so this cannot call notificationService
 * itself (that's async) — it just reports any alert transition back to the caller, who fires
 * fireAlertTransitions() once the transaction has committed.
 */
function recordMovementSync(tx: Tx, input: RecordMovementInput): SyncMovementResult {
  const movement = tx
    .insert(stockMovements)
    .values({
      companyId: input.companyId,
      itemId: input.itemId,
      type: input.type,
      quantity: input.quantity,
      unitPriceAtMovement: input.unitPriceAtMovement ?? null,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      reason: input.reason ?? null,
      batchNumber: input.batchNumber ?? null,
      expiryDate: input.expiryDate ?? null,
    })
    .returning()
    .get();

  const stockRow = tx
    .select({ total: sql<number>`coalesce(sum(${stockMovements.quantity}), 0)` })
    .from(stockMovements)
    .where(eq(stockMovements.itemId, input.itemId))
    .get();
  const currentStock = stockRow?.total ?? 0;

  const item = tx.select().from(items).where(eq(items.id, input.itemId)).get();

  let alertTransition: AlertTransition | null = null;
  if (item) {
    const newState = computeStockAlertState(currentStock, item.lowStockThreshold);
    if (newState !== item.stockAlertState) {
      tx.update(items).set({ stockAlertState: newState }).where(eq(items.id, item.id)).run();
      if (item.lowStockAlertEnabled && newState !== 'NORMAL') {
        alertTransition = { item, newState, currentStock };
      }
    }
  }

  tx.insert(activityLogs)
    .values({
      companyId: input.companyId,
      entityType: 'item',
      entityId: input.itemId,
      action: 'stock_movement',
      fieldChanged: 'stock',
      oldValue: String(currentStock - input.quantity),
      newValue: String(currentStock),
      description: describeMovementForLog(input.quantity, input.reason),
    })
    .run();

  return { movement, currentStock, alertTransition };
}

export const stockService = {
  async getCurrentStock(itemId: number): Promise<number> {
    return stockRepository.sumByItem(itemId);
  },

  /**
   * The single decision point for the low-stock alert state machine: computes the new
   * state for an item and — only on an actual transition into LOW_STOCK/OUT_OF_STOCK,
   * with alerts enabled — fires the notification exactly once. Callers persist the
   * returned state themselves (recordMovement and itemService.updateItem each shape
   * their own update statement around it).
   */
  async resolveAlertState(item: Item, currentStock: number, threshold: number, alertEnabled: boolean): Promise<StockAlertState> {
    const newState = computeStockAlertState(currentStock, threshold);
    if (alertEnabled && newState !== item.stockAlertState && newState !== 'NORMAL') {
      await notificationService.notifyStockAlert(item, newState, currentStock);
    }
    return newState;
  },

  async getCurrentStockForItems(itemIds: number[]): Promise<Record<number, number>> {
    return stockRepository.sumByItems(itemIds);
  },

  recordMovementSync,
  getCurrentStockSync,

  async fireAlertTransitions(transitions: AlertTransition[]): Promise<void> {
    for (const transition of transitions) {
      await notificationService.notifyStockAlert(transition.item, transition.newState, transition.currentStock);
    }
  },

  async getStockDetail(itemId: number): Promise<{ summary: StockSummary; movements: StockMovementWithBalance[] }> {
    const movements = await stockRepository.listByItem(itemId);
    return { summary: summarize(movements), movements: enrichWithBalance(movements) };
  },

  async listSaleReturns(companyId: number): Promise<StockMovement[]> {
    return stockRepository.listByCompanyAndTypes(companyId, ['SALE_RETURN']);
  },

  async listPurchaseReturns(companyId: number): Promise<StockMovement[]> {
    return stockRepository.listByCompanyAndTypes(companyId, ['PURCHASE_RETURN']);
  },

  async listAllMovements(companyId: number): Promise<StockMovement[]> {
    return stockRepository.listByCompany(companyId);
  },

  /**
   * Single source of truth for every stock-changing action. Inserts the ledger row, then
   * recomputes the item's derived alert state against the new total (and notifies on a
   * transition into LOW_STOCK/OUT_OF_STOCK via resolveAlertState).
   */
  async recordMovement(input: RecordMovementInput): Promise<{ movement: StockMovement; currentStock: number }> {
    const movement = await stockRepository.create({
      companyId: input.companyId,
      itemId: input.itemId,
      type: input.type,
      quantity: input.quantity,
      unitPriceAtMovement: input.unitPriceAtMovement ?? null,
      referenceType: input.referenceType ?? null,
      referenceId: input.referenceId ?? null,
      reason: input.reason ?? null,
      batchNumber: input.batchNumber ?? null,
      expiryDate: input.expiryDate ?? null,
    });
    const currentStock = await stockRepository.sumByItem(input.itemId);
    const item = await itemRepository.getById(input.itemId);
    if (item) {
      const newState = await stockService.resolveAlertState(item, currentStock, item.lowStockThreshold, item.lowStockAlertEnabled);
      if (newState !== item.stockAlertState) {
        await itemRepository.update(item.id, { stockAlertState: newState });
      }
    }
    await activityService.log({
      companyId: input.companyId,
      entityType: 'item',
      entityId: input.itemId,
      action: 'stock_movement',
      fieldChanged: 'stock',
      oldValue: String(currentStock - input.quantity),
      newValue: String(currentStock),
      description: describeMovementForLog(input.quantity, input.reason),
    });
    return { movement, currentStock };
  },

  async stockIn(input: {
    companyId: number;
    itemId: number;
    quantity: number;
    unitPrice?: number | null;
    reason?: string | null;
    batchNumber?: string | null;
    expiryDate?: Date | null;
  }) {
    if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
      throw new Error('Quantity must be greater than 0');
    }
    assertBelongsToCompany(await itemRepository.getById(input.itemId), input.companyId, 'Item');
    return stockService.recordMovement({
      companyId: input.companyId,
      itemId: input.itemId,
      type: 'ADJUSTMENT_IN',
      quantity: input.quantity,
      unitPriceAtMovement: input.unitPrice ?? null,
      reason: input.reason ?? null,
      batchNumber: input.batchNumber ?? null,
      expiryDate: input.expiryDate ?? null,
    });
  },

  async stockOut(input: { companyId: number; itemId: number; quantity: number; unitPrice?: number | null; reason?: string | null }) {
    if (!Number.isFinite(input.quantity) || input.quantity <= 0) {
      throw new Error('Quantity must be greater than 0');
    }
    assertBelongsToCompany(await itemRepository.getById(input.itemId), input.companyId, 'Item');
    const currentStock = await stockRepository.sumByItem(input.itemId);
    if (input.quantity > currentStock) {
      throw new Error(`Insufficient stock. Available: ${currentStock}, requested: ${input.quantity}`);
    }
    return stockService.recordMovement({
      companyId: input.companyId,
      itemId: input.itemId,
      type: 'ADJUSTMENT_OUT',
      quantity: -input.quantity,
      unitPriceAtMovement: input.unitPrice ?? null,
      reason: input.reason ?? null,
    });
  },

  async listItemsWithStock(companyId: number, options?: ListItemsOptions): Promise<ItemWithStock[]> {
    const rows = await itemRepository.listByCompany(companyId, options);
    const stockByItem = await stockRepository.sumByItems(rows.map((row) => row.id));
    return rows.map((row) => ({
      ...row,
      imageUri: imageService.resolveUri(row.imageUri),
      currentStock: stockByItem[row.id] ?? 0,
    }));
  },

  async getCompanyStockOverview(companyId: number): Promise<StockOverview> {
    const rows = await itemRepository.listByCompany(companyId);
    const stockByItem = await stockRepository.sumByItems(rows.map((row) => row.id));
    const overview: StockOverview = {
      totalQuantity: 0,
      totalValueAtPurchasePrice: 0,
      totalValueAtSellingPrice: 0,
      lowStockCount: 0,
      outOfStockCount: 0,
    };
    for (const item of rows) {
      const quantity = stockByItem[item.id] ?? 0;
      overview.totalQuantity += quantity;
      overview.totalValueAtPurchasePrice += quantity * item.purchasePrice;
      overview.totalValueAtSellingPrice += quantity * item.sellingPrice;
      if (item.stockAlertState === 'LOW_STOCK') overview.lowStockCount += 1;
      if (item.stockAlertState === 'OUT_OF_STOCK') overview.outOfStockCount += 1;
    }
    return overview;
  },
};
