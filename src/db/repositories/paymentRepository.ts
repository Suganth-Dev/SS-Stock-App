import { desc, eq } from 'drizzle-orm';

import { db } from '../client';
import { payments } from '../schema';

export type Payment = typeof payments.$inferSelect;
export type NewPayment = typeof payments.$inferInsert;

export const paymentRepository = {
  async listByParty(partyId: number): Promise<Payment[]> {
    return db.select().from(payments).where(eq(payments.partyId, partyId)).orderBy(desc(payments.paymentDate));
  },

  async listByCompany(companyId: number): Promise<Payment[]> {
    return db.select().from(payments).where(eq(payments.companyId, companyId)).orderBy(desc(payments.paymentDate));
  },

  async getById(id: number): Promise<Payment | undefined> {
    const rows = await db.select().from(payments).where(eq(payments.id, id)).limit(1);
    return rows[0];
  },

  async create(input: Omit<NewPayment, 'id' | 'createdAt'>): Promise<Payment> {
    const [row] = await db.insert(payments).values(input).returning();
    return row;
  },

  async void(id: number, reason: string): Promise<Payment> {
    const [row] = await db.update(payments).set({ status: 'VOID', voidReason: reason }).where(eq(payments.id, id)).returning();
    return row;
  },
};
