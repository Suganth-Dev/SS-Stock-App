import dayjs from 'dayjs';

import { saleService } from './saleService';
import { purchaseService } from './purchaseService';
import { itemService } from './itemService';
import { partyService } from './partyService';
import { partyLedgerService } from './partyLedgerService';
import { expenseService } from './expenseService';
import { stockService, type StockOverview } from './stockService';
import { deliveryChallanService } from './deliveryChallanService';
import { bucketFor, type AccountBalances } from './accountService';
import { stockRepository, type StockMovement } from '../db/repositories/stockRepository';
import { signedOpening, signedPayment, signedPurchase, signedSale } from '../utils/partyLedgerMath';
import type { DateRange } from '../utils/dateRanges';
import type { PartyType, PaymentMethod, StockMovementType } from '../db/schema';

export interface PaymentModeTotal {
  method: PaymentMethod;
  total: number;
}

export interface ItemWiseRow {
  itemId: number;
  itemName: string;
  quantity: number;
  total: number;
}

export interface PartyWiseRow {
  partyId: number | null;
  partyName: string;
  total: number;
  count: number;
}

export interface SalesReportRow {
  id: number;
  invoiceNumber: string;
  date: Date;
  partyName: string;
  total: number;
  received: number;
  due: number;
}

export interface SalesReport {
  summary: {
    totalSales: number;
    totalReceived: number;
    totalDue: number;
    billCount: number;
    itemCount: number;
    paymentModeBreakdown: PaymentModeTotal[];
  };
  byInvoice: SalesReportRow[];
  byItem: ItemWiseRow[];
  byParty: PartyWiseRow[];
}

export interface PurchaseReportRow {
  id: number;
  purchaseNumber: string;
  date: Date;
  partyName: string;
  total: number;
  paid: number;
  due: number;
}

export interface PurchaseReport {
  summary: {
    totalPurchases: number;
    totalPaid: number;
    totalDue: number;
    billCount: number;
    itemCount: number;
  };
  byPurchase: PurchaseReportRow[];
  byItem: ItemWiseRow[];
  byParty: PartyWiseRow[];
}

export interface StockMovementRow {
  id: number;
  date: Date;
  itemName: string;
  type: StockMovementType;
  quantity: number;
}

export interface StockValuationRow {
  itemId: number;
  itemName: string;
  quantity: number;
  costValue: number;
  saleValue: number;
}

export interface StockReport {
  overview: StockOverview;
  valuation: StockValuationRow[];
  movements: StockMovementRow[];
  totalIn: number;
  totalOut: number;
}

export interface ProfitReportRow {
  itemId: number;
  itemName: string;
  quantitySold: number;
  revenue: number;
  cost: number;
  profit: number;
}

export interface MonthlyBreakdownRow {
  label: string;
  sales: number;
  purchases: number;
  profit: number;
}

export interface ProfitReport {
  summary: {
    totalSales: number;
    totalPurchases: number;
    grossProfit: number;
    marginPercent: number;
  };
  byItem: ProfitReportRow[];
  monthly: MonthlyBreakdownRow[];
}

export interface PartyBalanceRow {
  partyId: number;
  name: string;
  type: PartyType;
  balance: number;
}

export interface PartyReport {
  rows: PartyBalanceRow[];
  totalReceivable: number;
  totalPayable: number;
}

export interface ExpenseCategoryRow {
  category: string;
  total: number;
  count: number;
}

export interface ExpenseReportRow {
  id: number;
  date: Date;
  category: string;
  description: string;
  amount: number;
}

export interface ExpenseReport {
  total: number;
  byCategory: ExpenseCategoryRow[];
  monthly: { label: string; total: number }[];
  expenses: ExpenseReportRow[];
}

export interface LowStockRow {
  itemId: number;
  itemName: string;
  currentStock: number;
  threshold: number;
  status: 'LOW_STOCK' | 'OUT_OF_STOCK';
}

export interface LowStockReport {
  rows: LowStockRow[];
  lowStockCount: number;
  outOfStockCount: number;
}

export interface GstReport {
  totalCollected: number;
  totalPaid: number;
  netPayable: number;
  salesCount: number;
  purchasesCount: number;
}

export interface PaymentReportRow {
  id: number;
  date: Date;
  partyName: string;
  amount: number;
  direction: 'in' | 'out';
  method: PaymentMethod;
}

export interface PaymentReport {
  totalReceived: number;
  totalPaid: number;
  byMethod: AccountBalances;
  transactions: PaymentReportRow[];
}

export interface ReturnRow {
  id: number;
  date: Date;
  itemName: string;
  quantity: number;
  value: number;
  reason: string;
}

export interface ReturnsReport {
  salesReturns: ReturnRow[];
  purchaseReturns: ReturnRow[];
  totalSalesReturnValue: number;
  totalPurchaseReturnValue: number;
}

export interface ChallanReportRow {
  id: number;
  challanNumber: string;
  date: Date;
  partyName: string;
  itemCount: number;
  totalQuantity: number;
  status: 'ACTIVE' | 'VOID';
}

export interface ChallanReport {
  challans: ChallanReportRow[];
  activeCount: number;
  voidCount: number;
}

export interface ConsolidatedMonthlyRow {
  label: string;
  /** Flow values — summed within this month only. */
  sales: number;
  purchases: number;
  profit: number;
  expenses: number;
  paymentsIn: number;
  paymentsOut: number;
  stockIn: number;
  stockOut: number;
  salesReturns: number;
  purchaseReturns: number;
  gstCollected: number;
  gstPaid: number;
  /** Snapshot values — the outstanding balance as of this month's last day, not a sum. */
  receivable: number;
  payable: number;
}

function inRange(date: Date, range: DateRange): boolean {
  return date >= range.startDate && date <= range.endDate;
}

function monthKey(date: Date): string {
  return dayjs(date).format('MMM YYYY');
}

function sortByMonthLabel<T extends { label: string }>(rows: T[]): T[] {
  return [...rows].sort((a, b) => dayjs(a.label, 'MMM YYYY').valueOf() - dayjs(b.label, 'MMM YYYY').valueOf());
}

export const reportService = {
  async getSalesReport(companyId: number, range: DateRange, paymentMethod?: PaymentMethod | 'all'): Promise<SalesReport> {
    const allSales = await saleService.listSales(companyId);
    const salesInRange = allSales.filter(
      (sale) =>
        sale.status === 'ACTIVE' &&
        inRange(sale.invoiceDate, range) &&
        (!paymentMethod || paymentMethod === 'all' || sale.paymentMethod === paymentMethod),
    );

    const [lineArrays, parties] = await Promise.all([
      Promise.all(salesInRange.map((sale) => saleService.getSaleItems(sale.id))),
      partyService.listParties(companyId),
    ]);
    const partyNameById = new Map(parties.map((party) => [party.id, party.name]));
    const nameFor = (partyId: number | null) => (partyId != null ? (partyNameById.get(partyId) ?? 'Unknown Party') : 'Walk-in Customer');

    const byInvoice: SalesReportRow[] = salesInRange
      .map((sale) => ({
        id: sale.id,
        invoiceNumber: sale.invoiceNumber,
        date: sale.invoiceDate,
        partyName: nameFor(sale.partyId),
        total: sale.total,
        received: sale.receivedAmount,
        due: sale.dueAmount,
      }))
      .sort((a, b) => b.date.getTime() - a.date.getTime());

    const totalSales = salesInRange.reduce((sum, sale) => sum + sale.total, 0);
    const totalReceived = salesInRange.reduce((sum, sale) => sum + sale.receivedAmount, 0);
    const totalDue = salesInRange.reduce((sum, sale) => sum + sale.dueAmount, 0);
    const allLines = lineArrays.flat();
    const itemCount = allLines.reduce((sum, line) => sum + line.quantity, 0);

    const paymentModeMap = new Map<PaymentMethod, number>();
    for (const sale of salesInRange) {
      paymentModeMap.set(sale.paymentMethod, (paymentModeMap.get(sale.paymentMethod) ?? 0) + sale.total);
    }
    const paymentModeBreakdown: PaymentModeTotal[] = Array.from(paymentModeMap.entries())
      .map(([method, total]) => ({ method, total }))
      .sort((a, b) => b.total - a.total);

    const itemAgg = new Map<number, { quantity: number; total: number }>();
    for (const line of allLines) {
      const existing = itemAgg.get(line.itemId) ?? { quantity: 0, total: 0 };
      existing.quantity += line.quantity;
      existing.total += line.total;
      itemAgg.set(line.itemId, existing);
    }
    const items = await Promise.all(Array.from(itemAgg.keys()).map((id) => itemService.getItem(id)));
    const itemNameById = new Map(items.filter((item) => item != null).map((item) => [item.id, item.name]));
    const byItem: ItemWiseRow[] = Array.from(itemAgg.entries())
      .map(([itemId, agg]) => ({ itemId, itemName: itemNameById.get(itemId) ?? 'Unknown Item', ...agg }))
      .sort((a, b) => b.total - a.total);

    const partyAgg = new Map<number | null, { total: number; count: number }>();
    for (const sale of salesInRange) {
      const existing = partyAgg.get(sale.partyId) ?? { total: 0, count: 0 };
      existing.total += sale.total;
      existing.count += 1;
      partyAgg.set(sale.partyId, existing);
    }
    const byParty: PartyWiseRow[] = Array.from(partyAgg.entries())
      .map(([partyId, agg]) => ({ partyId, partyName: nameFor(partyId), ...agg }))
      .sort((a, b) => b.total - a.total);

    return {
      summary: { totalSales, totalReceived, totalDue, billCount: salesInRange.length, itemCount, paymentModeBreakdown },
      byInvoice,
      byItem,
      byParty,
    };
  },

  async getPurchaseReport(companyId: number, range: DateRange, paymentMethod?: PaymentMethod | 'all'): Promise<PurchaseReport> {
    const allPurchases = await purchaseService.listPurchases(companyId);
    const purchasesInRange = allPurchases.filter(
      (purchase) =>
        purchase.status === 'ACTIVE' &&
        inRange(purchase.purchaseDate, range) &&
        (!paymentMethod || paymentMethod === 'all' || purchase.paymentMethod === paymentMethod),
    );

    const [lineArrays, parties] = await Promise.all([
      Promise.all(purchasesInRange.map((purchase) => purchaseService.getPurchaseItems(purchase.id))),
      partyService.listParties(companyId),
    ]);
    const partyNameById = new Map(parties.map((party) => [party.id, party.name]));
    const nameFor = (partyId: number | null) => (partyId != null ? (partyNameById.get(partyId) ?? 'Unknown Party') : 'No Supplier');

    const byPurchase: PurchaseReportRow[] = purchasesInRange
      .map((purchase) => ({
        id: purchase.id,
        purchaseNumber: purchase.purchaseNumber,
        date: purchase.purchaseDate,
        partyName: nameFor(purchase.partyId),
        total: purchase.total,
        paid: purchase.paidAmount,
        due: purchase.dueAmount,
      }))
      .sort((a, b) => b.date.getTime() - a.date.getTime());

    const totalPurchases = purchasesInRange.reduce((sum, purchase) => sum + purchase.total, 0);
    const totalPaid = purchasesInRange.reduce((sum, purchase) => sum + purchase.paidAmount, 0);
    const totalDue = purchasesInRange.reduce((sum, purchase) => sum + purchase.dueAmount, 0);
    const allLines = lineArrays.flat();
    const itemCount = allLines.reduce((sum, line) => sum + line.quantity, 0);

    const itemAgg = new Map<number, { quantity: number; total: number }>();
    for (const line of allLines) {
      const existing = itemAgg.get(line.itemId) ?? { quantity: 0, total: 0 };
      existing.quantity += line.quantity;
      existing.total += line.total;
      itemAgg.set(line.itemId, existing);
    }
    const items = await Promise.all(Array.from(itemAgg.keys()).map((id) => itemService.getItem(id)));
    const itemNameById = new Map(items.filter((item) => item != null).map((item) => [item.id, item.name]));
    const byItem: ItemWiseRow[] = Array.from(itemAgg.entries())
      .map(([itemId, agg]) => ({ itemId, itemName: itemNameById.get(itemId) ?? 'Unknown Item', ...agg }))
      .sort((a, b) => b.total - a.total);

    const partyAgg = new Map<number | null, { total: number; count: number }>();
    for (const purchase of purchasesInRange) {
      const existing = partyAgg.get(purchase.partyId) ?? { total: 0, count: 0 };
      existing.total += purchase.total;
      existing.count += 1;
      partyAgg.set(purchase.partyId, existing);
    }
    const byParty: PartyWiseRow[] = Array.from(partyAgg.entries())
      .map(([partyId, agg]) => ({ partyId, partyName: nameFor(partyId), ...agg }))
      .sort((a, b) => b.total - a.total);

    return {
      summary: { totalPurchases, totalPaid, totalDue, billCount: purchasesInRange.length, itemCount },
      byPurchase,
      byItem,
      byParty,
    };
  },

  async getStockReport(companyId: number, range: DateRange): Promise<StockReport> {
    const [overview, itemsWithStock, movements] = await Promise.all([
      stockService.getCompanyStockOverview(companyId),
      stockService.listItemsWithStock(companyId),
      stockRepository.listByCompanyInRange(companyId, range.startDate, range.endDate),
    ]);

    const valuation: StockValuationRow[] = itemsWithStock
      .map((item) => ({
        itemId: item.id,
        itemName: item.name,
        quantity: item.currentStock,
        costValue: item.currentStock * item.purchasePrice,
        saleValue: item.currentStock * item.sellingPrice,
      }))
      .sort((a, b) => b.costValue - a.costValue);

    const itemNameById = new Map(itemsWithStock.map((item) => [item.id, item.name]));
    const movementRows: StockMovementRow[] = movements.map((movement: StockMovement) => ({
      id: movement.id,
      date: movement.createdAt,
      itemName: itemNameById.get(movement.itemId) ?? 'Unknown Item',
      type: movement.type,
      quantity: movement.quantity,
    }));

    const totalIn = movements.filter((m) => m.quantity > 0).reduce((sum, m) => sum + m.quantity, 0);
    const totalOut = movements.filter((m) => m.quantity < 0).reduce((sum, m) => sum + Math.abs(m.quantity), 0);

    return { overview, valuation, movements: movementRows, totalIn, totalOut };
  },

  async getProfitReport(companyId: number, range: DateRange): Promise<ProfitReport> {
    const [allSales, allPurchases] = await Promise.all([saleService.listSales(companyId), purchaseService.listPurchases(companyId)]);
    const salesInRange = allSales.filter((sale) => sale.status === 'ACTIVE' && inRange(sale.invoiceDate, range));
    const purchasesInRange = allPurchases.filter((purchase) => purchase.status === 'ACTIVE' && inRange(purchase.purchaseDate, range));

    const lineArrays = await Promise.all(salesInRange.map((sale) => saleService.getSaleItems(sale.id)));

    const totalSales = salesInRange.reduce((sum, sale) => sum + sale.total, 0);
    const totalPurchases = purchasesInRange.reduce((sum, purchase) => sum + purchase.total, 0);

    const itemAgg = new Map<number, { quantity: number; revenue: number; cost: number }>();
    lineArrays.flat().forEach((line) => {
      const existing = itemAgg.get(line.itemId) ?? { quantity: 0, revenue: 0, cost: 0 };
      existing.quantity += line.quantity;
      existing.revenue += line.total;
      existing.cost += line.purchaseCostAtSale * line.quantity;
      itemAgg.set(line.itemId, existing);
    });
    const items = await Promise.all(Array.from(itemAgg.keys()).map((id) => itemService.getItem(id)));
    const itemNameById = new Map(items.filter((item) => item != null).map((item) => [item.id, item.name]));
    const byItem: ProfitReportRow[] = Array.from(itemAgg.entries())
      .map(([itemId, agg]) => ({
        itemId,
        itemName: itemNameById.get(itemId) ?? 'Unknown Item',
        quantitySold: agg.quantity,
        revenue: agg.revenue,
        cost: agg.cost,
        profit: agg.revenue - agg.cost,
      }))
      .sort((a, b) => b.profit - a.profit);

    const grossProfit = byItem.reduce((sum, row) => sum + row.profit, 0);
    const marginPercent = totalSales > 0 ? (grossProfit / totalSales) * 100 : 0;

    const monthlyMap = new Map<string, { sales: number; purchases: number; profit: number }>();
    const ensureMonth = (key: string) => {
      if (!monthlyMap.has(key)) monthlyMap.set(key, { sales: 0, purchases: 0, profit: 0 });
      return monthlyMap.get(key)!;
    };
    salesInRange.forEach((sale, index) => {
      const entry = ensureMonth(monthKey(sale.invoiceDate));
      entry.sales += sale.total;
      entry.profit += lineArrays[index].reduce((sum, line) => sum + (line.sellingPriceAtSale - line.purchaseCostAtSale) * line.quantity, 0);
    });
    purchasesInRange.forEach((purchase) => {
      ensureMonth(monthKey(purchase.purchaseDate)).purchases += purchase.total;
    });
    const monthly = sortByMonthLabel(Array.from(monthlyMap.entries()).map(([label, agg]) => ({ label, ...agg })));

    return { summary: { totalSales, totalPurchases, grossProfit, marginPercent }, byItem, monthly };
  },

  async getPartyReport(companyId: number, filter: 'all' | 'customer' | 'supplier'): Promise<PartyReport> {
    const parties = await partyService.listParties(companyId);
    const filtered = filter === 'all' ? parties : parties.filter((party) => party.type === filter || party.type === 'both');
    const balances = await Promise.all(filtered.map((party) => partyLedgerService.getBalance(party.id)));
    const rows: PartyBalanceRow[] = filtered
      .map((party, index) => ({ partyId: party.id, name: party.name, type: party.type, balance: balances[index] }))
      .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance));
    const totalReceivable = rows.filter((row) => row.balance > 0).reduce((sum, row) => sum + row.balance, 0);
    const totalPayable = rows.filter((row) => row.balance < 0).reduce((sum, row) => sum - row.balance, 0);
    return { rows, totalReceivable, totalPayable };
  },

  async getExpenseReport(companyId: number, range: DateRange): Promise<ExpenseReport> {
    const allExpenses = await expenseService.listExpenses(companyId);
    const expensesInRange = allExpenses.filter((expense) => inRange(expense.expenseDate, range));
    const total = expensesInRange.reduce((sum, expense) => sum + expense.amount, 0);

    const categoryMap = new Map<string, { total: number; count: number }>();
    for (const expense of expensesInRange) {
      const key = expense.category ?? 'Uncategorized';
      const existing = categoryMap.get(key) ?? { total: 0, count: 0 };
      existing.total += expense.amount;
      existing.count += 1;
      categoryMap.set(key, existing);
    }
    const byCategory: ExpenseCategoryRow[] = Array.from(categoryMap.entries())
      .map(([category, agg]) => ({ category, ...agg }))
      .sort((a, b) => b.total - a.total);

    const monthMap = new Map<string, number>();
    for (const expense of expensesInRange) {
      const key = monthKey(expense.expenseDate);
      monthMap.set(key, (monthMap.get(key) ?? 0) + expense.amount);
    }
    const monthly = sortByMonthLabel(Array.from(monthMap.entries()).map(([label, monthTotal]) => ({ label, total: monthTotal })));

    const expenses: ExpenseReportRow[] = expensesInRange
      .map((expense) => ({
        id: expense.id,
        date: expense.expenseDate,
        category: expense.category ?? 'Uncategorized',
        description: expense.description ?? '',
        amount: expense.amount,
      }))
      .sort((a, b) => b.date.getTime() - a.date.getTime());

    return { total, byCategory, monthly, expenses };
  },

  async getLowStockReport(companyId: number): Promise<LowStockReport> {
    const items = await stockService.listItemsWithStock(companyId);
    const rows: LowStockRow[] = items
      .filter((item) => item.stockAlertState !== 'NORMAL')
      .map((item) => ({
        itemId: item.id,
        itemName: item.name,
        currentStock: item.currentStock,
        threshold: item.lowStockThreshold,
        status: item.stockAlertState as 'LOW_STOCK' | 'OUT_OF_STOCK',
      }))
      .sort((a, b) => a.currentStock - b.currentStock);

    return {
      rows,
      lowStockCount: rows.filter((row) => row.status === 'LOW_STOCK').length,
      outOfStockCount: rows.filter((row) => row.status === 'OUT_OF_STOCK').length,
    };
  },

  async getGstReport(companyId: number, range: DateRange): Promise<GstReport> {
    const [allSales, allPurchases] = await Promise.all([saleService.listSales(companyId), purchaseService.listPurchases(companyId)]);
    const salesInRange = allSales.filter((sale) => sale.status === 'ACTIVE' && inRange(sale.invoiceDate, range));
    const purchasesInRange = allPurchases.filter((purchase) => purchase.status === 'ACTIVE' && inRange(purchase.purchaseDate, range));

    const totalCollected = salesInRange.reduce((sum, sale) => sum + sale.tax, 0);
    const totalPaid = purchasesInRange.reduce((sum, purchase) => sum + purchase.tax, 0);

    return {
      totalCollected,
      totalPaid,
      netPayable: totalCollected - totalPaid,
      salesCount: salesInRange.length,
      purchasesCount: purchasesInRange.length,
    };
  },

  async getPaymentReport(companyId: number, range: DateRange): Promise<PaymentReport> {
    const [allPayments, parties] = await Promise.all([partyLedgerService.listPayments(companyId), partyService.listParties(companyId)]);
    const partyNameById = new Map(parties.map((party) => [party.id, party.name]));

    const paymentsInRange = allPayments.filter((payment) => payment.status === 'ACTIVE' && inRange(payment.paymentDate, range));

    const byMethod: AccountBalances = { cash: 0, bank: 0, upi: 0, other: 0 };
    for (const payment of paymentsInRange) {
      const bucket = bucketFor(payment.paymentMethod);
      byMethod[bucket] += payment.paymentType === 'in' ? payment.amount : -payment.amount;
    }

    const totalReceived = paymentsInRange.filter((p) => p.paymentType === 'in').reduce((sum, p) => sum + p.amount, 0);
    const totalPaid = paymentsInRange.filter((p) => p.paymentType === 'out').reduce((sum, p) => sum + p.amount, 0);

    const transactions: PaymentReportRow[] = paymentsInRange
      .map((payment) => ({
        id: payment.id,
        date: payment.paymentDate,
        partyName: payment.partyId != null ? partyNameById.get(payment.partyId) ?? 'Unknown Party' : 'Walk-in / No Party',
        amount: payment.amount,
        direction: payment.paymentType,
        method: payment.paymentMethod,
      }))
      .sort((a, b) => b.date.getTime() - a.date.getTime());

    return { totalReceived, totalPaid, byMethod, transactions };
  },

  async getReturnsReport(companyId: number, range: DateRange): Promise<ReturnsReport> {
    const [saleReturnMovements, purchaseReturnMovements] = await Promise.all([
      stockService.listSaleReturns(companyId),
      stockService.listPurchaseReturns(companyId),
    ]);

    const buildRows = async (movements: StockMovement[]): Promise<ReturnRow[]> => {
      const inRangeMovements = movements.filter((movement) => inRange(movement.createdAt, range));
      const rows: ReturnRow[] = [];
      for (const movement of inRangeMovements) {
        const item = await itemService.getItem(movement.itemId);
        rows.push({
          id: movement.id,
          date: movement.createdAt,
          itemName: item?.name ?? 'Unknown Item',
          quantity: Math.abs(movement.quantity),
          value: Math.abs(movement.quantity) * (movement.unitPriceAtMovement ?? 0),
          reason: movement.reason ?? '',
        });
      }
      return rows.sort((a, b) => b.date.getTime() - a.date.getTime());
    };

    const salesReturns = await buildRows(saleReturnMovements);
    const purchaseReturns = await buildRows(purchaseReturnMovements);

    return {
      salesReturns,
      purchaseReturns,
      totalSalesReturnValue: salesReturns.reduce((sum, row) => sum + row.value, 0),
      totalPurchaseReturnValue: purchaseReturns.reduce((sum, row) => sum + row.value, 0),
    };
  },

  /** Challans carry no monetary total by design (no payment/ledger impact) — this is a
   *  count/audit view, not a financial one. */
  async getChallanReport(companyId: number, range: DateRange): Promise<ChallanReport> {
    const [allChallans, parties] = await Promise.all([deliveryChallanService.listChallans(companyId), partyService.listParties(companyId)]);
    const partyNameById = new Map(parties.map((party) => [party.id, party.name]));

    const challansInRange = allChallans.filter((challan) => inRange(challan.challanDate, range));

    const challans: ChallanReportRow[] = [];
    for (const challan of challansInRange) {
      const lines = await deliveryChallanService.getChallanItems(challan.id);
      challans.push({
        id: challan.id,
        challanNumber: challan.challanNumber,
        date: challan.challanDate,
        partyName: challan.partyId != null ? partyNameById.get(challan.partyId) ?? 'Unknown Party' : 'No Party',
        itemCount: lines.length,
        totalQuantity: lines.reduce((sum, line) => sum + line.quantity, 0),
        status: challan.status,
      });
    }
    challans.sort((a, b) => b.date.getTime() - a.date.getTime());

    return {
      challans,
      activeCount: challans.filter((challan) => challan.status === 'ACTIVE').length,
      voidCount: challans.filter((challan) => challan.status === 'VOID').length,
    };
  },

  /**
   * Feeds the Consolidated Workbook's Monthly Summary sheet only — not wired into individual
   * report screens, which already show correct totals for whatever single range is selected.
   * Profit reuses the exact same per-line (sellingPriceAtSale - purchaseCostAtSale) × quantity
   * calculation getProfitReport uses, bucketed by month instead of by item, so it never drifts
   * from that report's numbers and never recomputes profit as sales-minus-purchases (a
   * different, wrong figure — period purchases are inventory bought, not cost of goods sold).
   */
  async getMonthlyBreakdown(companyId: number, range: DateRange): Promise<ConsolidatedMonthlyRow[]> {
    const [allSales, allPurchases, allPayments, allExpenses, allParties, saleReturnMovements, purchaseReturnMovements, rangeMovements] =
      await Promise.all([
        saleService.listSales(companyId),
        purchaseService.listPurchases(companyId),
        partyLedgerService.listPayments(companyId),
        expenseService.listExpenses(companyId),
        partyService.listParties(companyId),
        stockService.listSaleReturns(companyId),
        stockService.listPurchaseReturns(companyId),
        stockRepository.listByCompanyInRange(companyId, range.startDate, range.endDate),
      ]);

    const activeSales = allSales.filter((sale) => sale.status === 'ACTIVE');
    const activePurchases = allPurchases.filter((purchase) => purchase.status === 'ACTIVE');
    const activePayments = allPayments.filter((payment) => payment.status === 'ACTIVE');

    const salesInRange = activeSales.filter((sale) => inRange(sale.invoiceDate, range));
    const lineArrays = await Promise.all(salesInRange.map((sale) => saleService.getSaleItems(sale.id)));

    type FlowFields = Omit<ConsolidatedMonthlyRow, 'label' | 'receivable' | 'payable'>;
    const monthlyMap = new Map<string, FlowFields>();
    const ensureMonth = (key: string): FlowFields => {
      if (!monthlyMap.has(key)) {
        monthlyMap.set(key, {
          sales: 0,
          purchases: 0,
          profit: 0,
          expenses: 0,
          paymentsIn: 0,
          paymentsOut: 0,
          stockIn: 0,
          stockOut: 0,
          salesReturns: 0,
          purchaseReturns: 0,
          gstCollected: 0,
          gstPaid: 0,
        });
      }
      return monthlyMap.get(key)!;
    };

    salesInRange.forEach((sale, index) => {
      const entry = ensureMonth(monthKey(sale.invoiceDate));
      entry.sales += sale.total;
      entry.gstCollected += sale.tax;
      entry.profit += lineArrays[index].reduce((sum, line) => sum + (line.sellingPriceAtSale - line.purchaseCostAtSale) * line.quantity, 0);
    });

    activePurchases
      .filter((purchase) => inRange(purchase.purchaseDate, range))
      .forEach((purchase) => {
        const entry = ensureMonth(monthKey(purchase.purchaseDate));
        entry.purchases += purchase.total;
        entry.gstPaid += purchase.tax;
      });

    activePayments
      .filter((payment) => inRange(payment.paymentDate, range))
      .forEach((payment) => {
        const entry = ensureMonth(monthKey(payment.paymentDate));
        if (payment.paymentType === 'in') entry.paymentsIn += payment.amount;
        else entry.paymentsOut += payment.amount;
      });

    allExpenses
      .filter((expense) => inRange(expense.expenseDate, range))
      .forEach((expense) => {
        ensureMonth(monthKey(expense.expenseDate)).expenses += expense.amount;
      });

    saleReturnMovements
      .filter((movement) => inRange(movement.createdAt, range))
      .forEach((movement) => {
        ensureMonth(monthKey(movement.createdAt)).salesReturns += Math.abs(movement.quantity) * (movement.unitPriceAtMovement ?? 0);
      });

    purchaseReturnMovements
      .filter((movement) => inRange(movement.createdAt, range))
      .forEach((movement) => {
        ensureMonth(monthKey(movement.createdAt)).purchaseReturns += Math.abs(movement.quantity) * (movement.unitPriceAtMovement ?? 0);
      });

    rangeMovements.forEach((movement) => {
      const entry = ensureMonth(monthKey(movement.createdAt));
      if (movement.quantity > 0) entry.stockIn += movement.quantity;
      else entry.stockOut += Math.abs(movement.quantity);
    });

    const months = sortByMonthLabel(Array.from(monthlyMap.entries()).map(([label, agg]) => ({ label, ...agg })));

    // Receivable/Payable are snapshots as of each month's last day — replaying every party's
    // opening balance plus their sales/purchases/payments up to that cutoff, reusing the exact
    // signed-ledger math getPartyReport/partyLedgerService already use, bounded by date instead
    // of "all time". Pre-grouped by partyId once so this stays linear-ish rather than
    // re-scanning every transaction for every party on every month.
    const salesByParty = new Map<number, typeof activeSales>();
    for (const sale of activeSales) {
      if (sale.partyId == null) continue;
      (salesByParty.get(sale.partyId) ?? salesByParty.set(sale.partyId, []).get(sale.partyId)!).push(sale);
    }
    const purchasesByParty = new Map<number, typeof activePurchases>();
    for (const purchase of activePurchases) {
      if (purchase.partyId == null) continue;
      (purchasesByParty.get(purchase.partyId) ?? purchasesByParty.set(purchase.partyId, []).get(purchase.partyId)!).push(purchase);
    }
    const paymentsByParty = new Map<number, typeof activePayments>();
    for (const payment of activePayments) {
      if (payment.partyId == null) continue;
      (paymentsByParty.get(payment.partyId) ?? paymentsByParty.set(payment.partyId, []).get(payment.partyId)!).push(payment);
    }

    return months.map((month) => {
      const cutoff = dayjs(month.label, 'MMM YYYY').endOf('month').toDate();
      let receivable = 0;
      let payable = 0;
      for (const party of allParties) {
        let balance = signedOpening(party);
        for (const sale of salesByParty.get(party.id) ?? []) {
          if (sale.invoiceDate <= cutoff) balance += signedSale(sale);
        }
        for (const purchase of purchasesByParty.get(party.id) ?? []) {
          if (purchase.purchaseDate <= cutoff) balance += signedPurchase(purchase);
        }
        for (const payment of paymentsByParty.get(party.id) ?? []) {
          if (payment.paymentDate <= cutoff) balance += signedPayment(payment);
        }
        if (balance > 0) receivable += balance;
        else if (balance < 0) payable -= balance;
      }
      return { ...month, receivable, payable };
    });
  },
};
