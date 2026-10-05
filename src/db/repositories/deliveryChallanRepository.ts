import { desc, eq } from 'drizzle-orm';

import { db } from '../client';
import { deliveryChallanItems, deliveryChallans } from '../schema';

export type DeliveryChallan = typeof deliveryChallans.$inferSelect;
export type NewDeliveryChallan = typeof deliveryChallans.$inferInsert;
export type DeliveryChallanItem = typeof deliveryChallanItems.$inferSelect;
export type NewDeliveryChallanItem = typeof deliveryChallanItems.$inferInsert;

export const deliveryChallanRepository = {
  async listByCompany(companyId: number): Promise<DeliveryChallan[]> {
    return db.select().from(deliveryChallans).where(eq(deliveryChallans.companyId, companyId)).orderBy(desc(deliveryChallans.challanDate));
  },

  async getById(id: number): Promise<DeliveryChallan | undefined> {
    const rows = await db.select().from(deliveryChallans).where(eq(deliveryChallans.id, id)).limit(1);
    return rows[0];
  },

  async listItemsByChallan(challanId: number): Promise<DeliveryChallanItem[]> {
    return db.select().from(deliveryChallanItems).where(eq(deliveryChallanItems.challanId, challanId));
  },
};
