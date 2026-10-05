import * as XLSX from 'xlsx';

import type {
  ChallanReport,
  ConsolidatedMonthlyRow,
  ExpenseReport,
  GstReport,
  PartyReport,
  PaymentReport,
  ProfitReport,
  PurchaseReport,
  ReturnsReport,
  SalesReport,
  StockReport,
} from './reportService';
import { MOVEMENT_TYPE_LABELS } from '../utils/stockMovementLabels';
import type { DateRange } from '../utils/dateRanges';
import type { Company } from '../db/repositories/companyRepository';

function rangeLabel(range: DateRange): string {
  return `${range.startDate.toLocaleDateString()} - ${range.endDate.toLocaleDateString()}`;
}

const CURRENCY_KEYWORDS = [
  'total',
  'amount',
  'value',
  'balance',
  'sales',
  'purchases',
  'profit',
  'due',
  'paid',
  'received',
  'cost',
  'revenue',
  'payable',
  'receivable',
  'tax',
  'gst',
  'expense',
  'margin',
  'price',
  'collected',
];

function collectHeaders(rows: Record<string, unknown>[]): string[] {
  const headers: string[] = [];
  const seen = new Set<string>();
  for (const row of rows) {
    for (const key of Object.keys(row)) {
      if (!seen.has(key)) {
        seen.add(key);
        headers.push(key);
      }
    }
  }
  return headers;
}

function applyColumnWidths(sheet: XLSX.WorkSheet, headers: string[]): void {
  if (headers.length === 0) return;
  sheet['!cols'] = headers.map((header) => ({ wch: Math.min(Math.max(header.length + 2, 10), 32) }));
}

function sheetFromRows(rows: Record<string, unknown>[]): XLSX.WorkSheet {
  return XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{}]);
}

/** For Summary-style sheets, whose rows mix different shapes (a header row, a blank separator,
 *  then {Metric, Value} rows) — column widths are always safe to compute from the header union,
 *  but per-column number formatting is not: "Value" holds both currency amounts and plain
 *  counts depending on the row, so a single format for that column would be wrong half the
 *  time. These sheets deliberately get widths only, not autofilter or number formats. */
function appendSheet(workbook: XLSX.WorkBook, rows: Record<string, unknown>[], name: string): void {
  const safeRows = rows.length > 0 ? rows : [{}];
  const sheet = sheetFromRows(safeRows);
  applyColumnWidths(sheet, collectHeaders(safeRows));
  XLSX.utils.book_append_sheet(workbook, sheet, name);
}

/** For genuinely tabular sheets, where every column has one consistent meaning across all rows
 *  (Sales, Movements, Transactions, etc.) — gets the full treatment: column widths, an
 *  autofilter over the header row, and a currency or plain-number format per column, inferred
 *  from the header text (a proportionate heuristic, not a full semantic model). */
function appendTabularSheet(workbook: XLSX.WorkBook, rows: Record<string, unknown>[], name: string): void {
  const safeRows = rows.length > 0 ? rows : [{}];
  const headers = collectHeaders(safeRows);
  const sheet = XLSX.utils.json_to_sheet(safeRows);
  applyColumnWidths(sheet, headers);

  if (rows.length > 0 && headers.length > 0 && sheet['!ref']) {
    sheet['!autofilter'] = { ref: sheet['!ref'] };
    const range = XLSX.utils.decode_range(sheet['!ref']);
    headers.forEach((header, col) => {
      const isCurrency = CURRENCY_KEYWORDS.some((keyword) => header.toLowerCase().includes(keyword));
      const numFmt = isCurrency ? '₹#,##0.00' : '#,##0';
      for (let row = range.s.r + 1; row <= range.e.r; row++) {
        const cellRef = XLSX.utils.encode_cell({ r: row, c: col });
        const cell = sheet[cellRef];
        if (cell && cell.t === 'n') {
          cell.z = numFmt;
        }
      }
    });
  }

  XLSX.utils.book_append_sheet(workbook, sheet, name);
}

export const reportExportService = {
  buildSalesWorkbook(report: SalesReport, range: DateRange, companyName: string): XLSX.WorkBook {
    const workbook = XLSX.utils.book_new();

    appendSheet(
      workbook,
      [
        { Business: companyName, Period: rangeLabel(range) },
        {},
        { Metric: 'Total Sales', Value: report.summary.totalSales },
        { Metric: 'Received', Value: report.summary.totalReceived },
        { Metric: 'Due', Value: report.summary.totalDue },
        { Metric: 'Bills', Value: report.summary.billCount },
        { Metric: 'Items Sold', Value: report.summary.itemCount },
        ...report.summary.paymentModeBreakdown.map((row) => ({ Metric: `Payment - ${row.method}`, Value: row.total })),
      ],
      'Summary',
    );

    appendTabularSheet(
      workbook,
      report.byInvoice.map((row) => ({
        Invoice: row.invoiceNumber,
        Date: row.date.toLocaleDateString(),
        Customer: row.partyName,
        Total: row.total,
        Received: row.received,
        Due: row.due,
      })),
      'Sales',
    );

    appendTabularSheet(workbook, report.byItem.map((row) => ({ Item: row.itemName, Quantity: row.quantity, Total: row.total })), 'By Item');

    appendTabularSheet(
      workbook,
      report.byParty.map((row) => ({ Customer: row.partyName, Bills: row.count, Total: row.total })),
      'By Customer',
    );

    return workbook;
  },

  buildPurchaseWorkbook(report: PurchaseReport, range: DateRange, companyName: string): XLSX.WorkBook {
    const workbook = XLSX.utils.book_new();

    appendSheet(
      workbook,
      [
        { Business: companyName, Period: rangeLabel(range) },
        {},
        { Metric: 'Total Purchases', Value: report.summary.totalPurchases },
        { Metric: 'Paid', Value: report.summary.totalPaid },
        { Metric: 'Due', Value: report.summary.totalDue },
        { Metric: 'Bills', Value: report.summary.billCount },
        { Metric: 'Items Bought', Value: report.summary.itemCount },
      ],
      'Summary',
    );

    appendTabularSheet(
      workbook,
      report.byPurchase.map((row) => ({
        Purchase: row.purchaseNumber,
        Date: row.date.toLocaleDateString(),
        Supplier: row.partyName,
        Total: row.total,
        Paid: row.paid,
        Due: row.due,
      })),
      'Purchases',
    );

    appendTabularSheet(workbook, report.byItem.map((row) => ({ Item: row.itemName, Quantity: row.quantity, Total: row.total })), 'By Item');

    appendTabularSheet(
      workbook,
      report.byParty.map((row) => ({ Supplier: row.partyName, Bills: row.count, Total: row.total })),
      'By Supplier',
    );

    return workbook;
  },

  buildStockWorkbook(report: StockReport, range: DateRange, companyName: string): XLSX.WorkBook {
    const workbook = XLSX.utils.book_new();

    appendSheet(
      workbook,
      [
        { Business: companyName, Period: rangeLabel(range) },
        {},
        { Metric: 'Total Quantity', Value: report.overview.totalQuantity },
        { Metric: 'Value (Cost)', Value: report.overview.totalValueAtPurchasePrice },
        { Metric: 'Value (Sale)', Value: report.overview.totalValueAtSellingPrice },
        { Metric: 'Low Stock Items', Value: report.overview.lowStockCount },
        { Metric: 'Out of Stock Items', Value: report.overview.outOfStockCount },
        { Metric: 'Stock In (period)', Value: report.totalIn },
        { Metric: 'Stock Out (period)', Value: report.totalOut },
      ],
      'Summary',
    );

    appendTabularSheet(
      workbook,
      report.valuation.map((row) => ({
        Item: row.itemName,
        Quantity: row.quantity,
        'Cost Value': row.costValue,
        'Sale Value': row.saleValue,
      })),
      'Valuation',
    );

    appendTabularSheet(
      workbook,
      report.movements.map((row) => ({
        Date: row.date.toLocaleString(),
        Item: row.itemName,
        Type: MOVEMENT_TYPE_LABELS[row.type],
        Quantity: row.quantity,
      })),
      'Movements',
    );

    return workbook;
  },

  buildProfitWorkbook(report: ProfitReport, range: DateRange, companyName: string): XLSX.WorkBook {
    const workbook = XLSX.utils.book_new();

    appendSheet(
      workbook,
      [
        { Business: companyName, Period: rangeLabel(range) },
        {},
        { Metric: 'Total Sales', Value: report.summary.totalSales },
        { Metric: 'Total Purchases', Value: report.summary.totalPurchases },
        { Metric: 'Gross Profit', Value: report.summary.grossProfit },
        { Metric: 'Margin %', Value: Number(report.summary.marginPercent.toFixed(2)) },
      ],
      'Summary',
    );

    appendTabularSheet(
      workbook,
      report.byItem.map((row) => ({
        Item: row.itemName,
        'Qty Sold': row.quantitySold,
        Revenue: row.revenue,
        Cost: row.cost,
        Profit: row.profit,
      })),
      'By Item',
    );

    if (report.monthly.length > 0) {
      appendTabularSheet(
        workbook,
        report.monthly.map((row) => ({ Month: row.label, Sales: row.sales, Purchases: row.purchases, Profit: row.profit })),
        'Monthly',
      );
    }

    return workbook;
  },

  buildPartyWorkbook(report: PartyReport, companyName: string): XLSX.WorkBook {
    const workbook = XLSX.utils.book_new();

    appendSheet(
      workbook,
      [
        { Business: companyName },
        {},
        { Metric: 'Total Receivable', Value: report.totalReceivable },
        { Metric: 'Total Payable', Value: report.totalPayable },
      ],
      'Summary',
    );

    appendTabularSheet(
      workbook,
      report.rows.map((row) => ({
        Party: row.name,
        Type: row.type,
        Balance: row.balance,
        Status: row.balance > 0 ? 'Receivable' : row.balance < 0 ? 'Payable' : 'Settled',
      })),
      'Parties',
    );

    return workbook;
  },

  buildExpenseWorkbook(report: ExpenseReport, range: DateRange, companyName: string): XLSX.WorkBook {
    const workbook = XLSX.utils.book_new();

    appendSheet(
      workbook,
      [{ Business: companyName, Period: rangeLabel(range) }, {}, { Metric: 'Total Expenses', Value: report.total }],
      'Summary',
    );

    appendTabularSheet(
      workbook,
      report.byCategory.map((row) => ({ Category: row.category, Entries: row.count, Total: row.total })),
      'By Category',
    );

    appendTabularSheet(
      workbook,
      report.expenses.map((row) => ({
        Date: row.date.toLocaleDateString(),
        Category: row.category,
        Description: row.description,
        Amount: row.amount,
      })),
      'Expenses',
    );

    return workbook;
  },

  buildGstWorkbook(report: GstReport, range: DateRange, companyName: string): XLSX.WorkBook {
    const workbook = XLSX.utils.book_new();

    appendSheet(
      workbook,
      [
        { Business: companyName, Period: rangeLabel(range) },
        {},
        { Metric: 'GST Collected (Sales)', Value: report.totalCollected },
        { Metric: 'GST Paid (Purchases)', Value: report.totalPaid },
        { Metric: 'Net Payable', Value: report.netPayable },
        { Metric: 'Sales Count', Value: report.salesCount },
        { Metric: 'Purchases Count', Value: report.purchasesCount },
      ],
      'Summary',
    );

    return workbook;
  },

  buildPaymentWorkbook(report: PaymentReport, range: DateRange, companyName: string): XLSX.WorkBook {
    const workbook = XLSX.utils.book_new();

    appendSheet(
      workbook,
      [
        { Business: companyName, Period: rangeLabel(range) },
        {},
        { Metric: 'Total Received', Value: report.totalReceived },
        { Metric: 'Total Paid', Value: report.totalPaid },
        { Metric: 'Cash', Value: report.byMethod.cash },
        { Metric: 'Bank', Value: report.byMethod.bank },
        { Metric: 'UPI', Value: report.byMethod.upi },
        { Metric: 'Other', Value: report.byMethod.other },
      ],
      'Summary',
    );

    appendTabularSheet(
      workbook,
      report.transactions.map((row) => ({
        Date: row.date.toLocaleDateString(),
        Party: row.partyName,
        Direction: row.direction,
        Method: row.method,
        Amount: row.amount,
      })),
      'Transactions',
    );

    return workbook;
  },

  buildReturnsWorkbook(report: ReturnsReport, range: DateRange, companyName: string): XLSX.WorkBook {
    const workbook = XLSX.utils.book_new();

    appendSheet(
      workbook,
      [
        { Business: companyName, Period: rangeLabel(range) },
        {},
        { Metric: 'Sales Returns Value', Value: report.totalSalesReturnValue },
        { Metric: 'Purchase Returns Value', Value: report.totalPurchaseReturnValue },
      ],
      'Summary',
    );

    appendTabularSheet(
      workbook,
      report.salesReturns.map((row) => ({
        Date: row.date.toLocaleDateString(),
        Item: row.itemName,
        Quantity: row.quantity,
        Value: row.value,
        Reason: row.reason,
      })),
      'Sales Returns',
    );

    appendTabularSheet(
      workbook,
      report.purchaseReturns.map((row) => ({
        Date: row.date.toLocaleDateString(),
        Item: row.itemName,
        Quantity: row.quantity,
        Value: row.value,
        Reason: row.reason,
      })),
      'Purchase Returns',
    );

    return workbook;
  },

  buildChallanWorkbook(report: ChallanReport, range: DateRange, companyName: string): XLSX.WorkBook {
    const workbook = XLSX.utils.book_new();

    appendSheet(
      workbook,
      [
        { Business: companyName, Period: rangeLabel(range) },
        {},
        { Metric: 'Active Challans', Value: report.activeCount },
        { Metric: 'Voided Challans', Value: report.voidCount },
      ],
      'Summary',
    );

    appendTabularSheet(
      workbook,
      report.challans.map((row) => ({
        Challan: row.challanNumber,
        Date: row.date.toLocaleDateString(),
        Party: row.partyName,
        Items: row.itemCount,
        Quantity: row.totalQuantity,
        Status: row.status,
      })),
      'Challans',
    );

    return workbook;
  },

  /**
   * One workbook spanning every report type for one business + date range, reusing the exact
   * already-correct report objects passed in (no recalculation) — the same numbers a reader
   * would see by opening each individual report screen for this same company and range.
   */
  buildConsolidatedWorkbook(
    company: Pick<Company, 'name' | 'gstNumber'>,
    range: DateRange,
    reports: {
      sales: SalesReport;
      purchases: PurchaseReport;
      stock: StockReport;
      profit: ProfitReport;
      party: PartyReport;
      expense: ExpenseReport;
      gst: GstReport;
      payment: PaymentReport;
      returns: ReturnsReport;
      challan: ChallanReport;
      monthly: ConsolidatedMonthlyRow[];
    },
  ): XLSX.WorkBook {
    const workbook = XLSX.utils.book_new();

    appendSheet(
      workbook,
      [
        { Field: 'Business', Value: company.name },
        { Field: 'GST Number', Value: company.gstNumber ?? '—' },
        { Field: 'Report From', Value: range.startDate.toLocaleDateString() },
        { Field: 'Report To', Value: range.endDate.toLocaleDateString() },
        { Field: 'Generated', Value: new Date().toLocaleString() },
        { Field: 'Data Scope', Value: 'Active Business Only' },
        {},
        { Metric: 'Total Sales', Value: reports.sales.summary.totalSales },
        { Metric: 'Total Purchases', Value: reports.purchases.summary.totalPurchases },
        { Metric: 'Gross Profit', Value: reports.profit.summary.grossProfit },
        { Metric: 'Total Expenses', Value: reports.expense.total },
        { Metric: 'Total Receivable', Value: reports.party.totalReceivable },
        { Metric: 'Total Payable', Value: reports.party.totalPayable },
        { Metric: 'Payments In', Value: reports.payment.totalReceived },
        { Metric: 'Payments Out', Value: reports.payment.totalPaid },
        { Metric: 'Current Stock Items', Value: reports.stock.valuation.length },
        { Metric: 'Current Stock Quantity', Value: reports.stock.overview.totalQuantity },
      ],
      'Summary',
    );

    appendTabularSheet(
      workbook,
      reports.monthly.map((row) => ({
        Month: row.label,
        Sales: row.sales,
        Purchases: row.purchases,
        Profit: row.profit,
        Expenses: row.expenses,
        'Payments In': row.paymentsIn,
        'Payments Out': row.paymentsOut,
        'Receivable (at month end)': row.receivable,
        'Payable (at month end)': row.payable,
        'Stock In': row.stockIn,
        'Stock Out': row.stockOut,
        'Sales Returns': row.salesReturns,
        'Purchase Returns': row.purchaseReturns,
        'GST Collected': row.gstCollected,
        'GST Paid': row.gstPaid,
      })),
      'Monthly Summary',
    );

    appendTabularSheet(
      workbook,
      reports.sales.byInvoice.map((row) => ({
        Invoice: row.invoiceNumber,
        Date: row.date.toLocaleDateString(),
        Customer: row.partyName,
        Total: row.total,
        Received: row.received,
        Due: row.due,
      })),
      'Sales',
    );
    appendTabularSheet(workbook, reports.sales.byItem.map((row) => ({ Item: row.itemName, Quantity: row.quantity, Total: row.total })), 'Sales By Item');

    appendTabularSheet(
      workbook,
      reports.purchases.byPurchase.map((row) => ({
        Purchase: row.purchaseNumber,
        Date: row.date.toLocaleDateString(),
        Supplier: row.partyName,
        Total: row.total,
        Paid: row.paid,
        Due: row.due,
      })),
      'Purchases',
    );
    appendTabularSheet(
      workbook,
      reports.purchases.byItem.map((row) => ({ Item: row.itemName, Quantity: row.quantity, Total: row.total })),
      'Purchase By Item',
    );

    // Valuation is always current-state (as of today), never date-ranged — labeled distinctly
    // from every other sheet here, which covers the selected from–to range, so a reader never
    // mistakes "today's stock" for "stock as of the report period".
    appendSheet(workbook, [{ Note: `Stock valuation as of ${new Date().toLocaleDateString()} (current stock, not date-ranged)` }], 'Stock Valuation');
    appendTabularSheet(
      workbook,
      reports.stock.valuation.map((row) => ({
        Item: row.itemName,
        Quantity: row.quantity,
        'Cost Value': row.costValue,
        'Sale Value': row.saleValue,
      })),
      'Stock Valuation Detail',
    );

    appendTabularSheet(
      workbook,
      reports.stock.movements.map((row) => ({
        Date: row.date.toLocaleString(),
        Item: row.itemName,
        Type: MOVEMENT_TYPE_LABELS[row.type],
        Quantity: row.quantity,
      })),
      'Stock Movements',
    );

    appendTabularSheet(
      workbook,
      reports.profit.byItem.map((row) => ({
        Item: row.itemName,
        'Qty Sold': row.quantitySold,
        Revenue: row.revenue,
        Cost: row.cost,
        Profit: row.profit,
      })),
      'Profit By Item',
    );

    appendTabularSheet(
      workbook,
      reports.payment.transactions.map((row) => ({
        Date: row.date.toLocaleDateString(),
        Party: row.partyName,
        Direction: row.direction,
        Method: row.method,
        Amount: row.amount,
      })),
      'Payments',
    );

    appendTabularSheet(
      workbook,
      reports.expense.expenses.map((row) => ({
        Date: row.date.toLocaleDateString(),
        Category: row.category,
        Description: row.description,
        Amount: row.amount,
      })),
      'Expenses',
    );

    appendSheet(
      workbook,
      [
        { Metric: 'GST Collected (Sales)', Value: reports.gst.totalCollected },
        { Metric: 'GST Paid (Purchases)', Value: reports.gst.totalPaid },
        { Metric: 'Net Payable', Value: reports.gst.netPayable },
      ],
      'GST',
    );

    appendTabularSheet(
      workbook,
      reports.party.rows.map((row) => ({
        Party: row.name,
        Type: row.type,
        Balance: row.balance,
        Status: row.balance > 0 ? 'Receivable' : row.balance < 0 ? 'Payable' : 'Settled',
      })),
      'Party Balances',
    );

    appendTabularSheet(
      workbook,
      reports.returns.salesReturns.map((row) => ({
        Date: row.date.toLocaleDateString(),
        Item: row.itemName,
        Quantity: row.quantity,
        Value: row.value,
        Reason: row.reason,
      })),
      'Sales Returns',
    );
    appendTabularSheet(
      workbook,
      reports.returns.purchaseReturns.map((row) => ({
        Date: row.date.toLocaleDateString(),
        Item: row.itemName,
        Quantity: row.quantity,
        Value: row.value,
        Reason: row.reason,
      })),
      'Purchase Returns',
    );

    appendTabularSheet(
      workbook,
      reports.challan.challans.map((row) => ({
        Challan: row.challanNumber,
        Date: row.date.toLocaleDateString(),
        Party: row.partyName,
        Items: row.itemCount,
        Quantity: row.totalQuantity,
        Status: row.status,
      })),
      'Challans',
    );

    return workbook;
  },
};
