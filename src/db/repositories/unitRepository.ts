import { eq, or } from 'drizzle-orm';

import { db } from '../client';
import { items, units } from '../schema';

export type Unit = typeof units.$inferSelect;
export type NewUnit = typeof units.$inferInsert;

export const unitRepository = {
  async listByCompany(companyId: number): Promise<Unit[]> {
    return db.select().from(units).where(eq(units.companyId, companyId)).orderBy(units.name);
  },

  async getById(id: number): Promise<Unit | undefined> {
    const [row] = await db.select().from(units).where(eq(units.id, id));
    return row;
  },

  async create(input: Pick<NewUnit, 'companyId' | 'name' | 'symbol' | 'isCustom'>): Promise<Unit> {
    const [row] = await db.insert(units).values(input).returning();
    return row;
  },

  async remove(id: number): Promise<void> {
    await db.delete(units).where(eq(units.id, id));
  },

  async countItemsUsingUnit(id: number): Promise<number> {
    const rows = await db
      .select({ id: items.id })
      .from(items)
      .where(or(eq(items.primaryUnitId, id), eq(items.secondaryUnitId, id)));
    return rows.length;
  },
};
