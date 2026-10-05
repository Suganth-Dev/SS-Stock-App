import * as XLSX from 'xlsx';

import { itemService } from './itemService';
import { partyService } from './partyService';
import { saleService } from './saleService';
import { purchaseService } from './purchaseService';
import { partyLedgerService } from './partyLedgerService';
import { stockService } from './stockService';
import { categoryService } from './categoryService';
import { unitService } from './unitService';
import { MOVEMENT_TYPE_LABELS } from '../utils/stockMovementLabels';

function sheetFromRows(rows: Record<string, unknown>[]): XLSX.WorkSheet {
  return XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{}]);
}

function workbookFromRows(rows: Record<string, unknown>[], sheetName: string): XLSX.WorkBook {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, sheetFromRows(rows), sheetName);
  return workbook;
}

export const dataExportService = {
  async buildItemsWorkbook(companyId: number): Promise<XLSX.WorkBook> {
    const [items, categories, units] = await Promise.all([
      itemService.listItems(companyId),
      categoryService.listCategories(companyId),
      unitService.listUnits(companyId),
    ]);
    const categoryNames = Object.fromEntries(categories.map((c) => [c.id, c.name]));
    const unitNames = Object.fromEntries(units.map((u) => [u.id, u.name]));
    return workbookFromRows(
      items.map((item) => ({
        Name: item.name,
        Category: item.categoryId != null ? categoryNames[item.categoryId] ?? '' : '',
        Barcode: item.barcode ?? '',
        'Purchase Price': item.purchasePrice,
        'Selling Price': item.sellingPrice,
        MRP: item.mrp ?? '',
        Unit: item.primaryUnitId != null ? unitNames[item.primaryUnitId] ?? '' : '',
        'Opening Stock': item.openingStock,
        'Stock Alert Level': item.lowStockThreshold,
        'HSN Code': item.hsnCode ?? '',
        'GST Rate': item.gstRate ?? '',
        Location: item.location ?? '',
      })),
      'Items',
    );
  },

  async buildPartiesWorkbook(companyId: number, type: 'customer' | 'supplier'): Promise<XLSX.WorkBook> {
    const parties = await partyService.listParties(companyId);
    const filtered = parties.filter((p) => p.type === type || p.type === 'both');
    return workbookFromRows(
      filtered.map((party) => ({
        Name: party.name,
        Mobile: party.mobile ?? '',
        Address: party.address ?? '',
        'GST Number': party.gstNumber ?? '',
        'Opening Balance': party.openingBalance,
        'Opening Balance Type': party.openingBalanceType ?? '',
        'Credit Limit': party.creditLimit ?? '',
      })),
      type === 'customer' ? 'Customers' : 'Suppliers',
    );
  },

  async buildSalesWorkbook(companyId: number): Promise<XLSX.WorkBook> {
    const [sales, parties] = await Promise.all([saleService.listSales(companyId), partyService.listParties(companyId)]);
    const partyNames = Object.fromEntries(parties.map((p) => [p.id, p.name]));
    return workbookFromRows(
      sales.map((sale) => ({
        Invoice: sale.invoiceNumber,
        Date: sale.invoiceDate.toLocaleDateString(),
        Party: sale.partyId != null ? partyNames[sale.partyId] ?? '' : 'Walk-in Customer',
        Total: sale.total,
        Received: sale.receivedAmount,
        Due: sale.dueAmount,
        'Payment Method': sale.paymentMethod,
        Status: sale.status,
      })),
      'Sales',
    );
  },

  async buildPurchasesWorkbook(companyId: number): Promise<XLSX.WorkBook> {
    const [purchases, parties] = await Promise.all([purchaseService.listPurchases(companyId), partyService.listParties(companyId)]);
    const partyNames = Object.fromEntries(parties.map((p) => [p.id, p.name]));
    return workbookFromRows(
      purchases.map((purchase) => ({
        Purchase: purchase.purchaseNumber,
        Date: purchase.purchaseDate.toLocaleDateString(),
        Party: purchase.partyId != null ? partyNames[purchase.partyId] ?? '' : '',
        Total: purchase.total,
        Paid: purchase.paidAmount,
        Due: purchase.dueAmount,
        'Payment Method': purchase.paymentMethod,
        Status: purchase.status,
      })),
      'Purchases',
    );
  },

  async buildPaymentsWorkbook(companyId: number): Promise<XLSX.WorkBook> {
    const [payments, parties] = await Promise.all([partyLedgerService.listPayments(companyId), partyService.listParties(companyId)]);
    const partyNames = Object.fromEntries(parties.map((p) => [p.id, p.name]));
    return workbookFromRows(
      payments.map((payment) => ({
        Date: payment.paymentDate.toLocaleDateString(),
        Party: payment.partyId != null ? partyNames[payment.partyId] ?? '' : 'Walk-in / No Party',
        Amount: payment.amount,
        Direction: payment.paymentType,
        Method: payment.paymentMethod,
        Notes: payment.notes ?? '',
        Status: payment.status,
      })),
      'Payments',
    );
  },

  async buildStockMovementsWorkbook(companyId: number): Promise<XLSX.WorkBook> {
    const [movements, items] = await Promise.all([stockService.listAllMovements(companyId), itemService.listItems(companyId)]);
    const itemNames = Object.fromEntries(items.map((i) => [i.id, i.name]));
    return workbookFromRows(
      movements.map((movement) => ({
        Date: movement.createdAt.toLocaleString(),
        Item: itemNames[movement.itemId] ?? '',
        Type: MOVEMENT_TYPE_LABELS[movement.type],
        Quantity: movement.quantity,
        Reason: movement.reason ?? '',
      })),
      'Stock Movements',
    );
  },
};
