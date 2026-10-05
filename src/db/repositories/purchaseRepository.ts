import { desc, eq } from 'drizzle-orm';

import { db } from '../client';
import { purchaseItems, purchases } from '../schema';

export type Purchase = typeof purchases.$inferSelect;
export type NewPurchase = typeof purchases.$inferInsert;
export type PurchaseItem = typeof purchaseItems.$inferSelect;
export type NewPurchaseItem = typeof purchaseItems.$inferInsert;

export const purchaseRepository = {
  async listByCompany(companyId: number): Promise<Purchase[]> {
    return db.select().from(purchases).where(eq(purchases.companyId, companyId)).orderBy(desc(purchases.purchaseDate));
  },

  async listByParty(partyId: number): Promise<Purchase[]> {
    return db.select().from(purchases).where(eq(purchases.partyId, partyId)).orderBy(desc(purchases.purchaseDate));
  },

  async getById(id: number): Promise<Purchase | undefined> {
    const rows = await db.select().from(purchases).where(eq(purchases.id, id)).limit(1);
    return rows[0];
  },

  async listItemsByPurchase(purchaseId: number): Promise<PurchaseItem[]> {
    return db.select().from(purchaseItems).where(eq(purchaseItems.purchaseId, purchaseId));
  },

  async getItemById(purchaseItemId: number): Promise<PurchaseItem | undefined> {
    const rows = await db.select().from(purchaseItems).where(eq(purchaseItems.id, purchaseItemId)).limit(1);
    return rows[0];
  },

  async countByCompany(companyId: number): Promise<number> {
    const rows = await db.select({ id: purchases.id }).from(purchases).where(eq(purchases.companyId, companyId));
    return rows.length;
  },

  async getNextPurchaseNumber(companyId: number): Promise<string> {
    const count = await purchaseRepository.countByCompany(companyId);
    return `P${count + 1}`;
  },
};
