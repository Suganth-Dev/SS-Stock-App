import { and, desc, eq } from 'drizzle-orm';

import { db } from '../client';
import { activityLogs } from '../schema';
import type { ActivityEntityType } from '../schema';

export type ActivityLog = typeof activityLogs.$inferSelect;
export type NewActivityLog = typeof activityLogs.$inferInsert;

export const activityRepository = {
  async listByEntity(entityType: ActivityEntityType, entityId: number): Promise<ActivityLog[]> {
    return db
      .select()
      .from(activityLogs)
      .where(and(eq(activityLogs.entityType, entityType), eq(activityLogs.entityId, entityId)))
      .orderBy(desc(activityLogs.createdAt));
  },

  async listByCompany(companyId: number): Promise<ActivityLog[]> {
    return db.select().from(activityLogs).where(eq(activityLogs.companyId, companyId)).orderBy(desc(activityLogs.createdAt));
  },

  async create(input: Omit<NewActivityLog, 'id' | 'createdAt'>): Promise<ActivityLog> {
    const [row] = await db.insert(activityLogs).values(input).returning();
    return row;
  },
};
