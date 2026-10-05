import { desc, eq } from 'drizzle-orm';

import { db } from '../client';
import { saleItems, sales } from '../schema';

export type Sale = typeof sales.$inferSelect;
export type NewSale = typeof sales.$inferInsert;
export type SaleItem = typeof saleItems.$inferSelect;
export type NewSaleItem = typeof saleItems.$inferInsert;

export const saleRepository = {
  async listByCompany(companyId: number): Promise<Sale[]> {
    return db.select().from(sales).where(eq(sales.companyId, companyId)).orderBy(desc(sales.invoiceDate));
  },

  async listByParty(partyId: number): Promise<Sale[]> {
    return db.select().from(sales).where(eq(sales.partyId, partyId)).orderBy(desc(sales.invoiceDate));
  },

  async getById(id: number): Promise<Sale | undefined> {
    const rows = await db.select().from(sales).where(eq(sales.id, id)).limit(1);
    return rows[0];
  },

  async listItemsBySale(saleId: number): Promise<SaleItem[]> {
    return db.select().from(saleItems).where(eq(saleItems.saleId, saleId));
  },

  async getItemById(saleItemId: number): Promise<SaleItem | undefined> {
    const rows = await db.select().from(saleItems).where(eq(saleItems.id, saleItemId)).limit(1);
    return rows[0];
  },
};
