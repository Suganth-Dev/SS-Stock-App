import { activityRepository, type ActivityLog } from '../db/repositories/activityRepository';
import type { ActivityEntityType } from '../db/schema';

export interface LogActivityInput {
  companyId: number;
  entityType: ActivityEntityType;
  entityId: number;
  action: string;
  fieldChanged?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  description?: string | null;
}

export const activityService = {
  async log(input: LogActivityInput): Promise<void> {
    await activityRepository.create({
      companyId: input.companyId,
      entityType: input.entityType,
      entityId: input.entityId,
      action: input.action,
      fieldChanged: input.fieldChanged ?? null,
      oldValue: input.oldValue ?? null,
      newValue: input.newValue ?? null,
      description: input.description ?? null,
    });
  },

  async listForItem(itemId: number): Promise<ActivityLog[]> {
    return activityRepository.listByEntity('item', itemId);
  },

  async listForCompany(companyId: number): Promise<ActivityLog[]> {
    return activityRepository.listByCompany(companyId);
  },
};
