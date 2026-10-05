import { eq } from 'drizzle-orm';

import { db } from '../client';
import { companies } from '../schema';

export type Company = typeof companies.$inferSelect;
export type NewCompany = typeof companies.$inferInsert;
export type CompanyPatch = Partial<Omit<NewCompany, 'id' | 'createdAt'>>;

export const companyRepository = {
  async list(): Promise<Company[]> {
    return db.select().from(companies).where(eq(companies.isActive, true)).orderBy(companies.createdAt);
  },

  async getById(id: number): Promise<Company | undefined> {
    const rows = await db.select().from(companies).where(eq(companies.id, id)).limit(1);
    return rows[0];
  },

  async create(input: Pick<NewCompany, 'name' | 'businessType' | 'phone'>): Promise<Company> {
    const [row] = await db.insert(companies).values(input).returning();
    return row;
  },

  async update(id: number, patch: CompanyPatch): Promise<Company> {
    const [row] = await db
      .update(companies)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(companies.id, id))
      .returning();
    return row;
  },

  async archive(id: number): Promise<void> {
    await db.update(companies).set({ isActive: false, updatedAt: new Date() }).where(eq(companies.id, id));
  },

  async countActive(): Promise<number> {
    const rows = await db.select({ id: companies.id }).from(companies).where(eq(companies.isActive, true));
    return rows.length;
  },
};
