import { and, between, desc, eq, inArray, sql } from 'drizzle-orm';

import { db } from '../client';
import { stockMovements } from '../schema';
import type { StockMovementType } from '../schema';

export type StockMovement = typeof stockMovements.$inferSelect;
export type NewStockMovement = typeof stockMovements.$inferInsert;

export const stockRepository = {
  async sumByItem(itemId: number): Promise<number> {
    const rows = await db
      .select({ total: sql<number>`coalesce(sum(${stockMovements.quantity}), 0)` })
      .from(stockMovements)
      .where(eq(stockMovements.itemId, itemId));
    return rows[0]?.total ?? 0;
  },

  async sumByItems(itemIds: number[]): Promise<Record<number, number>> {
    if (itemIds.length === 0) return {};
    const rows = await db
      .select({ itemId: stockMovements.itemId, total: sql<number>`coalesce(sum(${stockMovements.quantity}), 0)` })
      .from(stockMovements)
      .where(inArray(stockMovements.itemId, itemIds))
      .groupBy(stockMovements.itemId);
    const result: Record<number, number> = {};
    for (const row of rows) {
      result[row.itemId] = row.total;
    }
    return result;
  },

  async listByItem(itemId: number): Promise<StockMovement[]> {
    return db.select().from(stockMovements).where(eq(stockMovements.itemId, itemId)).orderBy(desc(stockMovements.createdAt));
  },

  async listByCompany(companyId: number): Promise<StockMovement[]> {
    return db.select().from(stockMovements).where(eq(stockMovements.companyId, companyId)).orderBy(desc(stockMovements.createdAt));
  },

  async listByCompanyInRange(companyId: number, start: Date, end: Date): Promise<StockMovement[]> {
    return db
      .select()
      .from(stockMovements)
      .where(and(eq(stockMovements.companyId, companyId), between(stockMovements.createdAt, start, end)))
      .orderBy(desc(stockMovements.createdAt));
  },

  async listByCompanyAndTypes(companyId: number, types: StockMovementType[]): Promise<StockMovement[]> {
    return db
      .select()
      .from(stockMovements)
      .where(and(eq(stockMovements.companyId, companyId), inArray(stockMovements.type, types)))
      .orderBy(desc(stockMovements.createdAt));
  },

  async create(input: Omit<NewStockMovement, 'id' | 'createdAt'>): Promise<StockMovement> {
    const [row] = await db.insert(stockMovements).values(input).returning();
    return row;
  },
};
