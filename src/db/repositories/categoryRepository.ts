import { eq } from 'drizzle-orm';

import { db } from '../client';
import { categories, items } from '../schema';

export type Category = typeof categories.$inferSelect;
export type NewCategory = typeof categories.$inferInsert;

export const categoryRepository = {
  async listByCompany(companyId: number): Promise<Category[]> {
    return db.select().from(categories).where(eq(categories.companyId, companyId)).orderBy(categories.name);
  },

  async getById(id: number): Promise<Category | undefined> {
    const [row] = await db.select().from(categories).where(eq(categories.id, id));
    return row;
  },

  async create(input: Pick<NewCategory, 'companyId' | 'name'>): Promise<Category> {
    const [row] = await db.insert(categories).values(input).returning();
    return row;
  },

  async rename(id: number, name: string): Promise<Category> {
    const [row] = await db.update(categories).set({ name, updatedAt: new Date() }).where(eq(categories.id, id)).returning();
    return row;
  },

  async remove(id: number): Promise<void> {
    await db.delete(categories).where(eq(categories.id, id));
  },

  async countItemsUsingCategory(id: number): Promise<number> {
    const rows = await db.select({ id: items.id }).from(items).where(eq(items.categoryId, id));
    return rows.length;
  },
};
