import { and, desc, eq } from 'drizzle-orm';

import { db } from '../client';
import { notifications } from '../schema';

export type Notification = typeof notifications.$inferSelect;
export type NewNotification = typeof notifications.$inferInsert;

export const notificationRepository = {
  async listByCompany(companyId: number): Promise<Notification[]> {
    return db.select().from(notifications).where(eq(notifications.companyId, companyId)).orderBy(desc(notifications.createdAt));
  },

  async countUnread(companyId: number): Promise<number> {
    const rows = await db
      .select({ id: notifications.id })
      .from(notifications)
      .where(and(eq(notifications.companyId, companyId), eq(notifications.isRead, false)));
    return rows.length;
  },

  async create(input: Omit<NewNotification, 'id' | 'createdAt' | 'isRead'>): Promise<Notification> {
    const [row] = await db.insert(notifications).values(input).returning();
    return row;
  },

  async markRead(id: number): Promise<void> {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.id, id));
  },

  async markAllRead(companyId: number): Promise<void> {
    await db.update(notifications).set({ isRead: true }).where(eq(notifications.companyId, companyId));
  },
};
