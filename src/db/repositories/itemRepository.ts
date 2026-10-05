import { and, eq, like, or } from 'drizzle-orm';

import { db } from '../client';
import { items } from '../schema';

export type Item = typeof items.$inferSelect;
export type NewItem = typeof items.$inferInsert;
export type ItemPatch = Partial<Omit<NewItem, 'id' | 'companyId' | 'createdAt'>>;

export interface ListItemsOptions {
  search?: string;
  categoryId?: number | null;
}

export const itemRepository = {
  async listByCompany(companyId: number, options?: ListItemsOptions): Promise<Item[]> {
    const conditions = [eq(items.companyId, companyId), eq(items.isActive, true)];
    if (options?.categoryId != null) {
      conditions.push(eq(items.categoryId, options.categoryId));
    }
    if (options?.search) {
      const term = `%${options.search}%`;
      conditions.push(or(like(items.name, term), like(items.barcode, term))!);
    }
    return db
      .select()
      .from(items)
      .where(and(...conditions))
      .orderBy(items.name);
  },

  async getById(id: number): Promise<Item | undefined> {
    const rows = await db.select().from(items).where(eq(items.id, id)).limit(1);
    return rows[0];
  },

  async findByBarcode(companyId: number, barcode: string): Promise<Item | undefined> {
    const rows = await db
      .select()
      .from(items)
      .where(and(eq(items.companyId, companyId), eq(items.barcode, barcode), eq(items.isActive, true)))
      .limit(1);
    return rows[0];
  },

  async create(input: Omit<NewItem, 'id' | 'createdAt' | 'updatedAt'>): Promise<Item> {
    const [row] = await db.insert(items).values(input).returning();
    return row;
  },

  async update(id: number, patch: ItemPatch): Promise<Item> {
    const [row] = await db
      .update(items)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(items.id, id))
      .returning();
    return row;
  },

  async archive(id: number): Promise<void> {
    await db.update(items).set({ isActive: false, updatedAt: new Date() }).where(eq(items.id, id));
  },
};
