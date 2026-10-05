import { and, eq, like, or } from 'drizzle-orm';

import { db } from '../client';
import { parties } from '../schema';

export type Party = typeof parties.$inferSelect;
export type NewParty = typeof parties.$inferInsert;
export type PartyPatch = Partial<Omit<NewParty, 'id' | 'companyId' | 'createdAt'>>;

export interface ListPartiesOptions {
  search?: string;
}

export const partyRepository = {
  async listByCompany(companyId: number, options?: ListPartiesOptions): Promise<Party[]> {
    const conditions = [eq(parties.companyId, companyId), eq(parties.isActive, true)];
    if (options?.search) {
      const term = `%${options.search}%`;
      conditions.push(or(like(parties.name, term), like(parties.mobile, term))!);
    }
    return db
      .select()
      .from(parties)
      .where(and(...conditions))
      .orderBy(parties.name);
  },

  async getById(id: number): Promise<Party | undefined> {
    const rows = await db.select().from(parties).where(eq(parties.id, id)).limit(1);
    return rows[0];
  },

  async create(input: Omit<NewParty, 'id' | 'createdAt' | 'updatedAt'>): Promise<Party> {
    const [row] = await db.insert(parties).values(input).returning();
    return row;
  },

  async update(id: number, patch: PartyPatch): Promise<Party> {
    const [row] = await db
      .update(parties)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(parties.id, id))
      .returning();
    return row;
  },

  async archive(id: number): Promise<void> {
    await db.update(parties).set({ isActive: false, updatedAt: new Date() }).where(eq(parties.id, id));
  },
};
