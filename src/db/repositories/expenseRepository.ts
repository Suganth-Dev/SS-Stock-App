import { desc, eq } from 'drizzle-orm';

import { db } from '../client';
import { expenses } from '../schema';

export type Expense = typeof expenses.$inferSelect;
export type NewExpense = typeof expenses.$inferInsert;

export const expenseRepository = {
  async listByCompany(companyId: number): Promise<Expense[]> {
    return db.select().from(expenses).where(eq(expenses.companyId, companyId)).orderBy(desc(expenses.expenseDate));
  },

  async create(input: Omit<NewExpense, 'id' | 'createdAt'>): Promise<Expense> {
    const [row] = await db.insert(expenses).values(input).returning();
    return row;
  },

  async remove(id: number): Promise<void> {
    await db.delete(expenses).where(eq(expenses.id, id));
  },
};
