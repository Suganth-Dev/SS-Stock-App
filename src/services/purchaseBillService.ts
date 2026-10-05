import { companyService } from './companyService';
import { purchaseService } from './purchaseService';
import { partyService } from './partyService';
import { itemService } from './itemService';
import { unitService } from './unitService';
import { buildPurchaseBillHtml, type PurchaseBillData, type PurchaseBillLineData } from '../utils/purchaseBillTemplate';

export type { PurchaseBillData, PurchaseBillLineData };

export const purchaseBillService = {
  async getPurchaseBillData(purchaseId: number): Promise<PurchaseBillData> {
    const purchase = await purchaseService.getPurchase(purchaseId);
    if (!purchase) {
      throw new Error('Purchase not found');
    }
    const company = await companyService.getCompany(purchase.companyId);
    if (!company) {
      throw new Error('Business not found');
    }

    const [purchaseLines, party, units] = await Promise.all([
      purchaseService.getPurchaseItems(purchaseId),
      purchase.partyId != null ? partyService.getParty(purchase.partyId) : Promise.resolve(undefined),
      unitService.listUnits(purchase.companyId),
    ]);

    const lines: PurchaseBillLineData[] = await Promise.all(
      purchaseLines.map(async (line) => {
        const item = await itemService.getItem(line.itemId);
        const unit = units.find((u) => u.id === item?.primaryUnitId);
        return {
          itemName: item?.name ?? 'Item',
          quantity: line.quantity,
          unitLabel: line.unit ?? unit?.name ?? '',
          price: line.purchasePriceAtPurchase,
          amount: line.total,
          hsnCode: item?.hsnCode ?? null,
          gstRate: item?.gstRate ?? null,
          mrp: line.mrp,
        };
      }),
    );

    return {
      companyId: company.id,
      companyName: company.name,
      companyAddress: company.address,
      companyPhone: company.phone,
      companyGstNumber: company.gstNumber,
      companyLogoUri: company.logoUri,
      purchaseNumber: purchase.purchaseNumber,
      purchaseDate: purchase.purchaseDate,
      supplierName: party?.name ?? null,
      supplierAddress: party?.address ?? null,
      supplierGstNumber: party?.gstNumber ?? null,
      supplierPhone: party?.mobile ?? null,
      lines,
      subtotal: purchase.subtotal,
      discount: purchase.discount,
      tax: purchase.tax,
      total: purchase.total,
      paidAmount: purchase.paidAmount,
      dueAmount: purchase.dueAmount,
      paymentMethod: purchase.paymentMethod,
      notes: purchase.notes,
      showGst: company.invoiceShowGst,
      showHsn: company.invoiceShowHsn,
      showMrp: company.invoiceShowMrp,
      showSupplierAddress: company.invoiceShowCustomerAddress,
    };
  },

  buildPurchaseBillHtml,
};
