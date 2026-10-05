import { and, eq } from 'drizzle-orm';

import { db, type Tx } from '../db/client';
import { payments, purchaseItems, purchases } from '../db/schema';
import { purchaseRepository, type Purchase, type PurchaseItem } from '../db/repositories/purchaseRepository';
import { itemRepository } from '../db/repositories/itemRepository';
import { partyRepository } from '../db/repositories/partyRepository';
import { stockService, type AlertTransition } from './stockService';
import { activityService } from './activityService';
import { assertBelongsToCompany } from '../utils/companyGuard';
import type { PaymentMethod } from '../db/schema';

export interface PurchaseLineInput {
  itemId: number;
  quantity: number;
  unit?: string | null;
  purchasePriceAtPurchase: number;
  mrp?: number | null;
  batchNumber?: string | null;
  expiryDate?: Date | null;
}

export interface CreatePurchaseInput {
  partyId?: number | null;
  purchaseDate?: Date;
  items: PurchaseLineInput[];
  discount?: number;
  tax?: number;
  paidAmount?: number;
  paymentMethod: PaymentMethod;
  notes?: string | null;
}

function validateLines(lines: PurchaseLineInput[]) {
  if (lines.length === 0) {
    throw new Error('Add at least one item');
  }
  for (const line of lines) {
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      throw new Error('Each item needs a quantity greater than 0');
    }
    if (!Number.isFinite(line.purchasePriceAtPurchase) || line.purchasePriceAtPurchase < 0) {
      throw new Error('Purchase price must be 0 or more');
    }
  }
}

export const purchaseService = {
  async listPurchases(companyId: number): Promise<Purchase[]> {
    return purchaseRepository.listByCompany(companyId);
  },

  async getPurchase(id: number): Promise<Purchase | undefined> {
    return purchaseRepository.getById(id);
  },

  async getPurchaseItems(purchaseId: number): Promise<PurchaseItem[]> {
    return purchaseRepository.listItemsByPurchase(purchaseId);
  },

  async createPurchase(companyId: number, input: CreatePurchaseInput): Promise<Purchase> {
    validateLines(input.items);
    const paidAmount = input.paidAmount ?? 0;
    if (!Number.isFinite(paidAmount) || paidAmount < 0) {
      throw new Error('Paid amount must be 0 or more');
    }

    if (input.partyId != null) {
      assertBelongsToCompany(await partyRepository.getById(input.partyId), companyId, 'Supplier');
    }
    for (const line of input.items) {
      assertBelongsToCompany(await itemRepository.getById(line.itemId), companyId, 'Item');
    }

    const subtotal = input.items.reduce((sum, line) => sum + line.quantity * line.purchasePriceAtPurchase, 0);
    const discount = input.discount ?? 0;
    const tax = input.tax ?? 0;
    const total = subtotal - discount + tax;
    const dueAmount = total - paidAmount;
    const purchaseDate = input.purchaseDate ?? new Date();
    const purchaseNumber = await purchaseRepository.getNextPurchaseNumber(companyId);

    const transitions: AlertTransition[] = [];

    const purchase = db.transaction((tx: Tx) => {
      const createdPurchase = tx
        .insert(purchases)
        .values({
          companyId,
          partyId: input.partyId ?? null,
          purchaseNumber,
          purchaseDate,
          subtotal,
          discount,
          tax,
          total,
          paidAmount,
          dueAmount,
          paymentMethod: input.paymentMethod,
          notes: input.notes ?? null,
          status: 'ACTIVE',
        })
        .returning()
        .get();

      for (const line of input.items) {
        tx.insert(purchaseItems)
          .values({
            purchaseId: createdPurchase.id,
            itemId: line.itemId,
            quantity: line.quantity,
            unit: line.unit ?? null,
            purchasePriceAtPurchase: line.purchasePriceAtPurchase,
            mrp: line.mrp ?? null,
            total: line.quantity * line.purchasePriceAtPurchase,
          })
          .run();

        const result = stockService.recordMovementSync(tx, {
          companyId,
          itemId: line.itemId,
          type: 'PURCHASE',
          quantity: line.quantity,
          unitPriceAtMovement: line.purchasePriceAtPurchase,
          referenceType: 'purchase',
          referenceId: createdPurchase.id,
          reason: `Purchase ${purchaseNumber}`,
          batchNumber: line.batchNumber ?? null,
          expiryDate: line.expiryDate ?? null,
        });
        if (result.alertTransition) {
          transitions.push(result.alertTransition);
        }
      }

      // A purchase with no linked supplier still records its payment — it just never appears
      // in any party's ledger, since there's no party to attribute it to there.
      if (paidAmount > 0) {
        tx.insert(payments)
          .values({
            companyId,
            partyId: input.partyId ?? null,
            referenceType: 'purchase',
            referenceId: createdPurchase.id,
            amount: paidAmount,
            paymentType: 'out',
            paymentMethod: input.paymentMethod,
            notes: null,
            paymentDate: purchaseDate,
          })
          .run();
      }

      return createdPurchase;
    });

    await stockService.fireAlertTransitions(transitions);
    await activityService.log({
      companyId,
      entityType: 'purchase',
      entityId: purchase.id,
      action: 'created',
      description: `Purchase ${purchase.purchaseNumber} created — ₹${purchase.total.toFixed(2)}`,
    });
    return purchase;
  },

  /** Quantity-diff edit: moves only the delta in stock, never reverses and re-adds the full line. */
  async updatePurchaseItem(purchaseItemId: number, newQuantity: number): Promise<void> {
    if (!Number.isFinite(newQuantity) || newQuantity <= 0) {
      throw new Error('Quantity must be greater than 0');
    }
    const existingItem = await purchaseRepository.getItemById(purchaseItemId);
    if (!existingItem) {
      throw new Error('Purchase line not found');
    }
    const purchase = await purchaseRepository.getById(existingItem.purchaseId);
    if (!purchase) {
      throw new Error('Purchase not found');
    }
    if (purchase.status === 'VOID') {
      throw new Error('This purchase has been voided and cannot be edited');
    }

    const delta = newQuantity - existingItem.quantity;
    const transitions: AlertTransition[] = [];

    db.transaction((tx: Tx) => {
      tx.update(purchaseItems)
        .set({ quantity: newQuantity, total: newQuantity * existingItem.purchasePriceAtPurchase })
        .where(eq(purchaseItems.id, purchaseItemId))
        .run();

      if (delta !== 0) {
        const result = stockService.recordMovementSync(tx, {
          companyId: purchase.companyId,
          itemId: existingItem.itemId,
          type: 'EDIT_DELTA',
          quantity: delta,
          unitPriceAtMovement: existingItem.purchasePriceAtPurchase,
          referenceType: 'purchase',
          referenceId: purchase.id,
          reason: `Purchase ${purchase.purchaseNumber} — quantity edited`,
        });
        if (result.alertTransition) {
          transitions.push(result.alertTransition);
        }
      }

      const allLines = tx.select().from(purchaseItems).where(eq(purchaseItems.purchaseId, purchase.id)).all();
      const subtotal = allLines.reduce((sum, line) => sum + line.total, 0);
      const total = subtotal - purchase.discount + purchase.tax;
      const dueAmount = total - purchase.paidAmount;
      tx.update(purchases).set({ subtotal, total, dueAmount, updatedAt: new Date() }).where(eq(purchases.id, purchase.id)).run();
    });

    await stockService.fireAlertTransitions(transitions);
    await activityService.log({
      companyId: purchase.companyId,
      entityType: 'purchase',
      entityId: purchase.id,
      action: 'quantity_changed',
      fieldChanged: 'quantity',
      oldValue: String(existingItem.quantity),
      newValue: String(newQuantity),
      description: `Purchase ${purchase.purchaseNumber} — quantity changed`,
    });
  },

  /**
   * Partial return of a purchase line to the supplier — distinct from voidPurchase (which
   * reverses the whole transaction). Reduces the line's quantity, records a PURCHASE_RETURN
   * stock movement (not EDIT_DELTA) so it reads clearly in Stock History, and recomputes
   * totals the same way updatePurchaseItem does so the supplier ledger stays correct on its
   * next read. No reversing payment is created automatically — if paidAmount now exceeds the
   * lower total, the negative dueAmount is a credit the supplier owes back, recorded manually
   * via the party's existing Payment In action.
   */
  async returnPurchaseItem(purchaseItemId: number, returnQuantity: number, reason: string): Promise<void> {
    if (!Number.isFinite(returnQuantity) || returnQuantity <= 0) {
      throw new Error('Return quantity must be greater than 0');
    }
    const existingItem = await purchaseRepository.getItemById(purchaseItemId);
    if (!existingItem) {
      throw new Error('Purchase line not found');
    }
    if (returnQuantity > existingItem.quantity) {
      throw new Error(`Cannot return more than the purchased quantity (${existingItem.quantity})`);
    }
    const purchase = await purchaseRepository.getById(existingItem.purchaseId);
    if (!purchase) {
      throw new Error('Purchase not found');
    }
    if (purchase.status === 'VOID') {
      throw new Error('This purchase has been voided and cannot be returned against');
    }

    const newQuantity = existingItem.quantity - returnQuantity;
    const transitions: AlertTransition[] = [];

    db.transaction((tx: Tx) => {
      tx.update(purchaseItems)
        .set({ quantity: newQuantity, total: newQuantity * existingItem.purchasePriceAtPurchase })
        .where(eq(purchaseItems.id, purchaseItemId))
        .run();

      const result = stockService.recordMovementSync(tx, {
        companyId: purchase.companyId,
        itemId: existingItem.itemId,
        type: 'PURCHASE_RETURN',
        quantity: -returnQuantity,
        unitPriceAtMovement: existingItem.purchasePriceAtPurchase,
        referenceType: 'purchase',
        referenceId: purchase.id,
        reason: `Purchase ${purchase.purchaseNumber} — returned to supplier: ${reason}`,
      });
      if (result.alertTransition) {
        transitions.push(result.alertTransition);
      }

      const allLines = tx.select().from(purchaseItems).where(eq(purchaseItems.purchaseId, purchase.id)).all();
      const subtotal = allLines.reduce((sum, line) => sum + line.total, 0);
      const total = subtotal - purchase.discount + purchase.tax;
      const dueAmount = total - purchase.paidAmount;
      tx.update(purchases).set({ subtotal, total, dueAmount, updatedAt: new Date() }).where(eq(purchases.id, purchase.id)).run();
    });

    await stockService.fireAlertTransitions(transitions);
    await activityService.log({
      companyId: purchase.companyId,
      entityType: 'purchase',
      entityId: purchase.id,
      action: 'returned',
      description: `Purchase ${purchase.purchaseNumber} — returned ${returnQuantity} unit(s): ${reason}`,
    });
  },

  /** Reverses stock and any tied payments via new offsetting entries — never deletes the original records. */
  async voidPurchase(id: number, reason: string): Promise<void> {
    const purchase = await purchaseRepository.getById(id);
    if (!purchase) {
      throw new Error('Purchase not found');
    }
    if (purchase.status === 'VOID') {
      throw new Error('This purchase is already voided');
    }
    const lines = await purchaseRepository.listItemsByPurchase(id);
    const tiedPayments = await db
      .select()
      .from(payments)
      .where(and(eq(payments.referenceType, 'purchase'), eq(payments.referenceId, id)));

    const transitions: AlertTransition[] = [];

    db.transaction((tx: Tx) => {
      for (const line of lines) {
        const result = stockService.recordMovementSync(tx, {
          companyId: purchase.companyId,
          itemId: line.itemId,
          type: 'PURCHASE_RETURN',
          quantity: -line.quantity,
          unitPriceAtMovement: line.purchasePriceAtPurchase,
          referenceType: 'purchase',
          referenceId: purchase.id,
          reason: `Void reversal — Purchase ${purchase.purchaseNumber}`,
        });
        if (result.alertTransition) {
          transitions.push(result.alertTransition);
        }
      }

      for (const payment of tiedPayments) {
        tx.insert(payments)
          .values({
            companyId: purchase.companyId,
            partyId: payment.partyId,
            referenceType: 'purchase',
            referenceId: purchase.id,
            amount: payment.amount,
            paymentType: payment.paymentType === 'in' ? 'out' : 'in',
            paymentMethod: payment.paymentMethod,
            notes: 'Reversal for voided purchase',
            paymentDate: new Date(),
          })
          .run();
      }

      tx.update(purchases).set({ status: 'VOID', voidReason: reason, updatedAt: new Date() }).where(eq(purchases.id, id)).run();
    });

    await stockService.fireAlertTransitions(transitions);
    await activityService.log({
      companyId: purchase.companyId,
      entityType: 'purchase',
      entityId: purchase.id,
      action: 'voided',
      description: `Purchase ${purchase.purchaseNumber} voided: ${reason}`,
    });
  },
};
