import { and, eq } from 'drizzle-orm';

import { db, type Tx } from '../db/client';
import { companies, items, payments, saleItems, sales } from '../db/schema';
import { companyRepository } from '../db/repositories/companyRepository';
import { itemRepository } from '../db/repositories/itemRepository';
import { partyRepository } from '../db/repositories/partyRepository';
import { saleRepository, type Sale, type SaleItem } from '../db/repositories/saleRepository';
import { stockService, type AlertTransition } from './stockService';
import { activityService } from './activityService';
import { assertBelongsToCompany } from '../utils/companyGuard';
import type { PaymentMethod } from '../db/schema';

export interface SaleLineInput {
  itemId: number;
  quantity: number;
  unit?: string | null;
  sellingPriceAtSale: number;
  discount?: number;
  tax?: number;
}

export interface CreateSaleInput {
  partyId?: number | null;
  invoiceDate?: Date;
  items: SaleLineInput[];
  discount?: number;
  tax?: number;
  receivedAmount?: number;
  paymentMethod: PaymentMethod;
  notes?: string | null;
}

function validateLines(lines: SaleLineInput[]) {
  if (lines.length === 0) {
    throw new Error('Add at least one item');
  }
  for (const line of lines) {
    if (!Number.isFinite(line.quantity) || line.quantity <= 0) {
      throw new Error('Each item needs a quantity greater than 0');
    }
    if (!Number.isFinite(line.sellingPriceAtSale) || line.sellingPriceAtSale < 0) {
      throw new Error('Selling price must be 0 or more');
    }
  }
}

export const saleService = {
  async listSales(companyId: number): Promise<Sale[]> {
    return saleRepository.listByCompany(companyId);
  },

  async getSale(id: number): Promise<Sale | undefined> {
    return saleRepository.getById(id);
  },

  async getSaleItems(saleId: number): Promise<SaleItem[]> {
    return saleRepository.listItemsBySale(saleId);
  },

  async createSale(companyId: number, input: CreateSaleInput): Promise<Sale> {
    validateLines(input.items);
    const receivedAmount = input.receivedAmount ?? 0;
    if (!Number.isFinite(receivedAmount) || receivedAmount < 0) {
      throw new Error('Received amount must be 0 or more');
    }

    if (input.partyId != null) {
      assertBelongsToCompany(await partyRepository.getById(input.partyId), companyId, 'Customer');
    }
    for (const line of input.items) {
      assertBelongsToCompany(await itemRepository.getById(line.itemId), companyId, 'Item');
    }

    const subtotal = input.items.reduce((sum, line) => sum + line.quantity * line.sellingPriceAtSale, 0);
    const discount = input.discount ?? 0;
    const tax = input.tax ?? 0;
    const total = subtotal - discount + tax;
    const dueAmount = total - receivedAmount;
    const invoiceDate = input.invoiceDate ?? new Date();

    const company = await companyRepository.getById(companyId);
    if (!company) {
      throw new Error('Business not found');
    }
    const invoiceNumber = `${company.invoicePrefix}${company.invoiceNextNumber}`;

    const transitions: AlertTransition[] = [];

    const sale = db.transaction((tx: Tx) => {
      // Validate every line's stock before writing anything — a shortfall aborts the whole sale.
      for (const line of input.items) {
        const currentStock = stockService.getCurrentStockSync(tx, line.itemId);
        if (line.quantity > currentStock) {
          throw new Error(`Insufficient stock. Available: ${currentStock}, requested: ${line.quantity}`);
        }
      }

      const createdSale = tx
        .insert(sales)
        .values({
          companyId,
          partyId: input.partyId ?? null,
          invoiceNumber,
          invoiceDate,
          subtotal,
          discount,
          tax,
          total,
          receivedAmount,
          dueAmount,
          paymentMethod: input.paymentMethod,
          notes: input.notes ?? null,
          status: 'ACTIVE',
        })
        .returning()
        .get();

      for (const line of input.items) {
        // Snapshot today's purchase cost onto the line — later cost changes must never
        // rewrite this sale's historical profit.
        const item = tx.select().from(items).where(eq(items.id, line.itemId)).get();
        const purchaseCostAtSale = item?.purchasePrice ?? 0;

        tx.insert(saleItems)
          .values({
            saleId: createdSale.id,
            itemId: line.itemId,
            quantity: line.quantity,
            unit: line.unit ?? null,
            sellingPriceAtSale: line.sellingPriceAtSale,
            purchaseCostAtSale,
            discount: line.discount ?? 0,
            tax: line.tax ?? 0,
            total: line.quantity * line.sellingPriceAtSale,
          })
          .run();

        const result = stockService.recordMovementSync(tx, {
          companyId,
          itemId: line.itemId,
          type: 'SALE',
          quantity: -line.quantity,
          unitPriceAtMovement: line.sellingPriceAtSale,
          referenceType: 'sale',
          referenceId: createdSale.id,
          reason: `Sale ${invoiceNumber}`,
        });
        if (result.alertTransition) {
          transitions.push(result.alertTransition);
        }
      }

      // A walk-in sale (no linked party) still records its payment — it just never appears in
      // any party's ledger, since there's no party to attribute it to there.
      if (receivedAmount > 0) {
        tx.insert(payments)
          .values({
            companyId,
            partyId: input.partyId ?? null,
            referenceType: 'sale',
            referenceId: createdSale.id,
            amount: receivedAmount,
            paymentType: 'in',
            paymentMethod: input.paymentMethod,
            notes: null,
            paymentDate: invoiceDate,
          })
          .run();
      }

      tx.update(companies)
        .set({ invoiceNextNumber: company.invoiceNextNumber + 1, updatedAt: new Date() })
        .where(eq(companies.id, companyId))
        .run();

      return createdSale;
    });

    await stockService.fireAlertTransitions(transitions);
    await activityService.log({
      companyId,
      entityType: 'sale',
      entityId: sale.id,
      action: 'created',
      description: `Sale ${sale.invoiceNumber} created — ₹${sale.total.toFixed(2)}`,
    });
    return sale;
  },

  /** Quantity-diff edit: moves only the delta in stock, never reverses and re-adds the full line. */
  async updateSaleItem(saleItemId: number, newQuantity: number): Promise<void> {
    if (!Number.isFinite(newQuantity) || newQuantity <= 0) {
      throw new Error('Quantity must be greater than 0');
    }
    const existingItem = await saleRepository.getItemById(saleItemId);
    if (!existingItem) {
      throw new Error('Sale line not found');
    }
    const sale = await saleRepository.getById(existingItem.saleId);
    if (!sale) {
      throw new Error('Sale not found');
    }
    if (sale.status === 'VOID') {
      throw new Error('This sale has been voided and cannot be edited');
    }

    const quantityDelta = newQuantity - existingItem.quantity;
    // A sale reduces stock, so a larger sale quantity means more stock leaves.
    const stockDelta = -quantityDelta;
    const transitions: AlertTransition[] = [];

    db.transaction((tx: Tx) => {
      if (stockDelta < 0) {
        const currentStock = stockService.getCurrentStockSync(tx, existingItem.itemId);
        if (Math.abs(stockDelta) > currentStock) {
          throw new Error(`Insufficient stock for the additional quantity. Available: ${currentStock}`);
        }
      }

      tx.update(saleItems)
        .set({ quantity: newQuantity, total: newQuantity * existingItem.sellingPriceAtSale })
        .where(eq(saleItems.id, saleItemId))
        .run();

      if (stockDelta !== 0) {
        const result = stockService.recordMovementSync(tx, {
          companyId: sale.companyId,
          itemId: existingItem.itemId,
          type: 'EDIT_DELTA',
          quantity: stockDelta,
          unitPriceAtMovement: existingItem.sellingPriceAtSale,
          referenceType: 'sale',
          referenceId: sale.id,
          reason: `Sale ${sale.invoiceNumber} — quantity edited`,
        });
        if (result.alertTransition) {
          transitions.push(result.alertTransition);
        }
      }

      const allLines = tx.select().from(saleItems).where(eq(saleItems.saleId, sale.id)).all();
      const subtotal = allLines.reduce((sum, line) => sum + line.total, 0);
      const total = subtotal - sale.discount + sale.tax;
      const dueAmount = total - sale.receivedAmount;
      tx.update(sales).set({ subtotal, total, dueAmount, updatedAt: new Date() }).where(eq(sales.id, sale.id)).run();
    });

    await stockService.fireAlertTransitions(transitions);
    await activityService.log({
      companyId: sale.companyId,
      entityType: 'sale',
      entityId: sale.id,
      action: 'quantity_changed',
      fieldChanged: 'quantity',
      oldValue: String(existingItem.quantity),
      newValue: String(newQuantity),
      description: `Sale ${sale.invoiceNumber} — quantity changed`,
    });
  },

  /**
   * Partial return of a sale line from the customer — distinct from voidSale (which reverses
   * the whole transaction). Reduces the line's quantity, records a SALE_RETURN stock movement
   * (not EDIT_DELTA) so it reads clearly in Stock History, and recomputes totals the same way
   * updateSaleItem does so the customer ledger stays correct on its next read. No reversing
   * payment is created automatically — if receivedAmount now exceeds the lower total, the
   * negative dueAmount is a refund owed to the customer, recorded manually via the party's
   * existing Payment Out action.
   */
  async returnSaleItem(saleItemId: number, returnQuantity: number, reason: string): Promise<void> {
    if (!Number.isFinite(returnQuantity) || returnQuantity <= 0) {
      throw new Error('Return quantity must be greater than 0');
    }
    const existingItem = await saleRepository.getItemById(saleItemId);
    if (!existingItem) {
      throw new Error('Sale line not found');
    }
    if (returnQuantity > existingItem.quantity) {
      throw new Error(`Cannot return more than the sold quantity (${existingItem.quantity})`);
    }
    const sale = await saleRepository.getById(existingItem.saleId);
    if (!sale) {
      throw new Error('Sale not found');
    }
    if (sale.status === 'VOID') {
      throw new Error('This sale has been voided and cannot be returned against');
    }

    const newQuantity = existingItem.quantity - returnQuantity;
    const transitions: AlertTransition[] = [];

    db.transaction((tx: Tx) => {
      tx.update(saleItems)
        .set({ quantity: newQuantity, total: newQuantity * existingItem.sellingPriceAtSale })
        .where(eq(saleItems.id, saleItemId))
        .run();

      const result = stockService.recordMovementSync(tx, {
        companyId: sale.companyId,
        itemId: existingItem.itemId,
        type: 'SALE_RETURN',
        quantity: returnQuantity,
        unitPriceAtMovement: existingItem.sellingPriceAtSale,
        referenceType: 'sale',
        referenceId: sale.id,
        reason: `Sale ${sale.invoiceNumber} — returned by customer: ${reason}`,
      });
      if (result.alertTransition) {
        transitions.push(result.alertTransition);
      }

      const allLines = tx.select().from(saleItems).where(eq(saleItems.saleId, sale.id)).all();
      const subtotal = allLines.reduce((sum, line) => sum + line.total, 0);
      const total = subtotal - sale.discount + sale.tax;
      const dueAmount = total - sale.receivedAmount;
      tx.update(sales).set({ subtotal, total, dueAmount, updatedAt: new Date() }).where(eq(sales.id, sale.id)).run();
    });

    await stockService.fireAlertTransitions(transitions);
    await activityService.log({
      companyId: sale.companyId,
      entityType: 'sale',
      entityId: sale.id,
      action: 'returned',
      description: `Sale ${sale.invoiceNumber} — returned ${returnQuantity} unit(s): ${reason}`,
    });
  },

  /** Reverses stock and any tied payments via new offsetting entries — never deletes the original records. */
  async voidSale(id: number, reason: string): Promise<void> {
    const sale = await saleRepository.getById(id);
    if (!sale) {
      throw new Error('Sale not found');
    }
    if (sale.status === 'VOID') {
      throw new Error('This sale is already voided');
    }
    const lines = await saleRepository.listItemsBySale(id);
    const tiedPayments = await db
      .select()
      .from(payments)
      .where(and(eq(payments.referenceType, 'sale'), eq(payments.referenceId, id)));

    const transitions: AlertTransition[] = [];

    db.transaction((tx: Tx) => {
      for (const line of lines) {
        const result = stockService.recordMovementSync(tx, {
          companyId: sale.companyId,
          itemId: line.itemId,
          type: 'SALE_RETURN',
          quantity: line.quantity,
          unitPriceAtMovement: line.sellingPriceAtSale,
          referenceType: 'sale',
          referenceId: sale.id,
          reason: `Void reversal — Sale ${sale.invoiceNumber}`,
        });
        if (result.alertTransition) {
          transitions.push(result.alertTransition);
        }
      }

      for (const payment of tiedPayments) {
        tx.insert(payments)
          .values({
            companyId: sale.companyId,
            partyId: payment.partyId,
            referenceType: 'sale',
            referenceId: sale.id,
            amount: payment.amount,
            paymentType: payment.paymentType === 'in' ? 'out' : 'in',
            paymentMethod: payment.paymentMethod,
            notes: 'Reversal for voided sale',
            paymentDate: new Date(),
          })
          .run();
      }

      tx.update(sales).set({ status: 'VOID', voidReason: reason, updatedAt: new Date() }).where(eq(sales.id, id)).run();
    });

    await stockService.fireAlertTransitions(transitions);
    await activityService.log({
      companyId: sale.companyId,
      entityType: 'sale',
      entityId: sale.id,
      action: 'voided',
      description: `Sale ${sale.invoiceNumber} voided: ${reason}`,
    });
  },
};
