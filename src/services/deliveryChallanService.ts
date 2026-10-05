import { eq } from 'drizzle-orm';

import { db, type Tx } from '../db/client';
import { companies, deliveryChallanItems, deliveryChallans } from '../db/schema';
import {
  deliveryChallanRepository,
  type DeliveryChallan,
  type DeliveryChallanItem,
} from '../db/repositories/deliveryChallanRepository';
import { companyRepository } from '../db/repositories/companyRepository';
import { itemRepository } from '../db/repositories/itemRepository';
import { partyRepository } from '../db/repositories/partyRepository';
import { stockService, type AlertTransition } from './stockService';
import { activityService } from './activityService';
import { assertBelongsToCompany } from '../utils/companyGuard';

export interface ChallanLineInput {
  itemId: number;
  quantity: number;
  unit?: string | null;
}

export interface CreateChallanInput {
  partyId?: number | null;
  challanDate?: Date;
  items: ChallanLineInput[];
  notes?: string | null;
}

function validateLines(lines: ChallanLineInput[]) {
  if (lines.length === 0) {
    throw new Error('Add at least one item');
  }
  for (const line of lines) {
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      throw new Error('Each item needs a quantity greater than 0');
    }
  }
}

export const deliveryChallanService = {
  async listChallans(companyId: number): Promise<DeliveryChallan[]> {
    return deliveryChallanRepository.listByCompany(companyId);
  },

  async getChallan(id: number): Promise<DeliveryChallan | undefined> {
    return deliveryChallanRepository.getById(id);
  },

  async getChallanItems(challanId: number): Promise<DeliveryChallanItem[]> {
    return deliveryChallanRepository.listItemsByChallan(challanId);
  },

  /**
   * A delivery challan documents goods physically leaving without a sale — no payment, no
   * party ledger impact, but stock still leaves via a dedicated CHALLAN_OUT movement so it
   * reads distinctly from a sale in Stock History.
   */
  async createChallan(companyId: number, input: CreateChallanInput): Promise<DeliveryChallan> {
    validateLines(input.items);
    const challanDate = input.challanDate ?? new Date();

    if (input.partyId != null) {
      assertBelongsToCompany(await partyRepository.getById(input.partyId), companyId, 'Party');
    }
    for (const line of input.items) {
      assertBelongsToCompany(await itemRepository.getById(line.itemId), companyId, 'Item');
    }

    const company = await companyRepository.getById(companyId);
    if (!company) {
      throw new Error('Business not found');
    }
    const challanNumber = `${company.challanPrefix}${company.challanNextNumber}`;

    const transitions: AlertTransition[] = [];

    const challan = db.transaction((tx: Tx) => {
      for (const line of input.items) {
        const currentStock = stockService.getCurrentStockSync(tx, line.itemId);
        if (line.quantity > currentStock) {
          throw new Error(`Insufficient stock. Available: ${currentStock}, requested: ${line.quantity}`);
        }
      }

      const createdChallan = tx
        .insert(deliveryChallans)
        .values({
          companyId,
          partyId: input.partyId ?? null,
          challanNumber,
          challanDate,
          notes: input.notes ?? null,
          status: 'ACTIVE',
        })
        .returning()
        .get();

      for (const line of input.items) {
        tx.insert(deliveryChallanItems)
          .values({
            challanId: createdChallan.id,
            itemId: line.itemId,
            quantity: line.quantity,
            unit: line.unit ?? null,
          })
          .run();

        const result = stockService.recordMovementSync(tx, {
          companyId,
          itemId: line.itemId,
          type: 'CHALLAN_OUT',
          quantity: -line.quantity,
          referenceType: 'delivery_challan',
          referenceId: createdChallan.id,
          reason: `Delivery Challan ${challanNumber}`,
        });
        if (result.alertTransition) {
          transitions.push(result.alertTransition);
        }
      }

      tx.update(companies)
        .set({ challanNextNumber: company.challanNextNumber + 1, updatedAt: new Date() })
        .where(eq(companies.id, companyId))
        .run();

      return createdChallan;
    });

    await stockService.fireAlertTransitions(transitions);
    await activityService.log({
      companyId,
      entityType: 'delivery_challan',
      entityId: challan.id,
      action: 'created',
      description: `Delivery Challan ${challan.challanNumber} created`,
    });
    return challan;
  },

  /** Reverses the stock movement via a new offsetting CHALLAN_OUT entry — never deletes. */
  async voidChallan(id: number, reason: string): Promise<void> {
    const challan = await deliveryChallanRepository.getById(id);
    if (!challan) {
      throw new Error('Delivery challan not found');
    }
    if (challan.status === 'VOID') {
      throw new Error('This delivery challan is already voided');
    }
    const lines = await deliveryChallanRepository.listItemsByChallan(id);

    const transitions: AlertTransition[] = [];

    db.transaction((tx: Tx) => {
      for (const line of lines) {
        const result = stockService.recordMovementSync(tx, {
          companyId: challan.companyId,
          itemId: line.itemId,
          type: 'CHALLAN_OUT',
          quantity: line.quantity,
          referenceType: 'delivery_challan',
          referenceId: challan.id,
          reason: `Void reversal — Delivery Challan ${challan.challanNumber}`,
        });
        if (result.alertTransition) {
          transitions.push(result.alertTransition);
        }
      }

      tx.update(deliveryChallans)
        .set({ status: 'VOID', voidReason: reason, updatedAt: new Date() })
        .where(eq(deliveryChallans.id, id))
        .run();
    });

    await stockService.fireAlertTransitions(transitions);
    await activityService.log({
      companyId: challan.companyId,
      entityType: 'delivery_challan',
      entityId: challan.id,
      action: 'voided',
      description: `Delivery Challan ${challan.challanNumber} voided: ${reason}`,
    });
  },
};
