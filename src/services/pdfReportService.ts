import type {
  ChallanReport,
  ExpenseReport,
  GstReport,
  LowStockReport,
  PartyReport,
  PaymentReport,
  ProfitReport,
  PurchaseReport,
  ReturnsReport,
  SalesReport,
  StockReport,
} from './reportService';
import { MOVEMENT_TYPE_LABELS } from '../utils/stockMovementLabels';
import { buildReportPdfHtml, type PdfSection } from '../utils/pdfReportTemplate';
import type { DateRange } from '../utils/dateRanges';

function rangeLabel(range: DateRange): string {
  return `${range.startDate.toLocaleDateString()} - ${range.endDate.toLocaleDateString()}`;
}

function money(value: number): string {
  return `Rs. ${value.toFixed(2)}`;
}

export const pdfReportService = {
  buildSalesReportPdf(report: SalesReport, range: DateRange, companyName: string, companyLogoUri?: string | null): string {
    const sections: PdfSection[] = [
      {
        heading: 'By Invoice',
        columns: [
          { label: 'Invoice' },
          { label: 'Date' },
          { label: 'Customer' },
          { label: 'Total', align: 'right' },
          { label: 'Received', align: 'right' },
          { label: 'Due', align: 'right' },
        ],
        rows: report.byInvoice.map((row) => [
          row.invoiceNumber,
          row.date.toLocaleDateString(),
          row.partyName,
          money(row.total),
          money(row.received),
          money(row.due),
        ]),
      },
      {
        heading: 'By Item',
        columns: [{ label: 'Item' }, { label: 'Quantity', align: 'right' }, { label: 'Total', align: 'right' }],
        rows: report.byItem.map((row) => [row.itemName, row.quantity, money(row.total)]),
      },
      {
        heading: 'By Customer',
        columns: [{ label: 'Customer' }, { label: 'Bills', align: 'right' }, { label: 'Total', align: 'right' }],
        rows: report.byParty.map((row) => [row.partyName, row.count, money(row.total)]),
      },
    ];

    return buildReportPdfHtml({
      companyName,
      companyLogoUri,
      title: 'Sales Report',
      periodLabel: rangeLabel(range),
      sections,
      totals: [
        { label: 'Total Sales', value: money(report.summary.totalSales) },
        { label: 'Received', value: money(report.summary.totalReceived) },
        { label: 'Due', value: money(report.summary.totalDue) },
      ],
    });
  },

  buildPurchaseReportPdf(report: PurchaseReport, range: DateRange, companyName: string, companyLogoUri?: string | null): string {
    const sections: PdfSection[] = [
      {
        heading: 'By Purchase',
        columns: [
          { label: 'Purchase' },
          { label: 'Date' },
          { label: 'Supplier' },
          { label: 'Total', align: 'right' },
          { label: 'Paid', align: 'right' },
          { label: 'Due', align: 'right' },
        ],
        rows: report.byPurchase.map((row) => [
          row.purchaseNumber,
          row.date.toLocaleDateString(),
          row.partyName,
          money(row.total),
          money(row.paid),
          money(row.due),
        ]),
      },
      {
        heading: 'By Item',
        columns: [{ label: 'Item' }, { label: 'Quantity', align: 'right' }, { label: 'Total', align: 'right' }],
        rows: report.byItem.map((row) => [row.itemName, row.quantity, money(row.total)]),
      },
      {
        heading: 'By Supplier',
        columns: [{ label: 'Supplier' }, { label: 'Bills', align: 'right' }, { label: 'Total', align: 'right' }],
        rows: report.byParty.map((row) => [row.partyName, row.count, money(row.total)]),
      },
    ];

    return buildReportPdfHtml({
      companyName,
      companyLogoUri,
      title: 'Purchase Report',
      periodLabel: rangeLabel(range),
      sections,
      totals: [
        { label: 'Total Purchases', value: money(report.summary.totalPurchases) },
        { label: 'Paid', value: money(report.summary.totalPaid) },
        { label: 'Due', value: money(report.summary.totalDue) },
      ],
    });
  },

  buildStockReportPdf(report: StockReport, range: DateRange, companyName: string, companyLogoUri?: string | null): string {
    const sections: PdfSection[] = [
      {
        heading: 'Valuation',
        columns: [
          { label: 'Item' },
          { label: 'Quantity', align: 'right' },
          { label: 'Cost Value', align: 'right' },
          { label: 'Sale Value', align: 'right' },
        ],
        rows: report.valuation.map((row) => [row.itemName, row.quantity, money(row.costValue), money(row.saleValue)]),
      },
      {
        heading: 'Stock Movement',
        columns: [{ label: 'Date' }, { label: 'Item' }, { label: 'Type' }, { label: 'Quantity', align: 'right' }],
        rows: report.movements.map((row) => [row.date.toLocaleString(), row.itemName, MOVEMENT_TYPE_LABELS[row.type], row.quantity]),
      },
    ];

    return buildReportPdfHtml({
      companyName,
      companyLogoUri,
      title: 'Stock Report',
      periodLabel: rangeLabel(range),
      sections,
      totals: [
        { label: 'Total Stock Value (Cost)', value: money(report.overview.totalValueAtPurchasePrice) },
        { label: 'Stock In / Out (period)', value: `${report.totalIn} / ${report.totalOut}` },
      ],
    });
  },

  buildProfitReportPdf(report: ProfitReport, range: DateRange, companyName: string, companyLogoUri?: string | null): string {
    const sections: PdfSection[] = [
      {
        heading: 'Item-wise Profit',
        columns: [
          { label: 'Item' },
          { label: 'Qty Sold', align: 'right' },
          { label: 'Revenue', align: 'right' },
          { label: 'Cost', align: 'right' },
          { label: 'Profit', align: 'right' },
        ],
        rows: report.byItem.map((row) => [row.itemName, row.quantitySold, money(row.revenue), money(row.cost), money(row.profit)]),
      },
    ];

    if (report.monthly.length > 0) {
      sections.push({
        heading: 'Monthly Breakdown',
        columns: [
          { label: 'Month' },
          { label: 'Sales', align: 'right' },
          { label: 'Purchases', align: 'right' },
          { label: 'Profit', align: 'right' },
        ],
        rows: report.monthly.map((row) => [row.label, money(row.sales), money(row.purchases), money(row.profit)]),
      });
    }

    return buildReportPdfHtml({
      companyName,
      companyLogoUri,
      title: 'Profit Report',
      periodLabel: rangeLabel(range),
      sections,
      totals: [
        { label: 'Total Sales', value: money(report.summary.totalSales) },
        { label: 'Total Purchases', value: money(report.summary.totalPurchases) },
        { label: 'Gross Profit', value: money(report.summary.grossProfit) },
      ],
    });
  },

  buildPartyReportPdf(report: PartyReport, companyName: string, companyLogoUri?: string | null): string {
    const sections: PdfSection[] = [
      {
        columns: [{ label: 'Party' }, { label: 'Type' }, { label: 'Balance', align: 'right' }],
        rows: report.rows.map((row) => [
          row.name,
          row.type,
          row.balance === 0 ? 'Settled' : `${money(Math.abs(row.balance))} ${row.balance > 0 ? '(Receivable)' : '(Payable)'}`,
        ]),
      },
    ];

    return buildReportPdfHtml({
      companyName,
      companyLogoUri,
      title: 'Party Report',
      sections,
      totals: [
        { label: 'Total Receivable', value: money(report.totalReceivable) },
        { label: 'Total Payable', value: money(report.totalPayable) },
      ],
    });
  },

  buildExpenseReportPdf(report: ExpenseReport, range: DateRange, companyName: string, companyLogoUri?: string | null): string {
    const sections: PdfSection[] = [
      {
        heading: 'By Category',
        columns: [{ label: 'Category' }, { label: 'Entries', align: 'right' }, { label: 'Total', align: 'right' }],
        rows: report.byCategory.map((row) => [row.category, row.count, money(row.total)]),
      },
      {
        heading: 'All Expenses',
        columns: [{ label: 'Date' }, { label: 'Category' }, { label: 'Description' }, { label: 'Amount', align: 'right' }],
        rows: report.expenses.map((row) => [row.date.toLocaleDateString(), row.category, row.description, money(row.amount)]),
      },
    ];

    return buildReportPdfHtml({
      companyName,
      companyLogoUri,
      title: 'Expense Report',
      periodLabel: rangeLabel(range),
      sections,
      totals: [{ label: 'Total Expenses', value: money(report.total) }],
    });
  },

  buildLowStockReportPdf(report: LowStockReport, companyName: string, companyLogoUri?: string | null): string {
    const sections: PdfSection[] = [
      {
        columns: [{ label: 'Item' }, { label: 'Current Stock', align: 'right' }, { label: 'Alert Level', align: 'right' }, { label: 'Status' }],
        rows: report.rows.map((row) => [
          row.itemName,
          row.currentStock,
          row.threshold,
          row.status === 'OUT_OF_STOCK' ? 'Out of Stock' : 'Low Stock',
        ]),
      },
    ];

    return buildReportPdfHtml({
      companyName,
      companyLogoUri,
      title: 'Low Stock Report',
      periodLabel: new Date().toLocaleDateString(),
      sections,
      totals: [
        { label: 'Low Stock Items', value: String(report.lowStockCount) },
        { label: 'Out of Stock Items', value: String(report.outOfStockCount) },
      ],
    });
  },

  buildGstReportPdf(report: GstReport, range: DateRange, companyName: string, companyLogoUri?: string | null): string {
    const sections: PdfSection[] = [
      {
        columns: [{ label: 'Metric' }, { label: 'Value', align: 'right' }],
        rows: [
          ['GST Collected (Sales)', money(report.totalCollected)],
          ['GST Paid (Purchases)', money(report.totalPaid)],
          ['Net Payable', money(report.netPayable)],
          ['Sales Count', report.salesCount],
          ['Purchases Count', report.purchasesCount],
        ],
      },
    ];

    return buildReportPdfHtml({
      companyName,
      companyLogoUri,
      title: 'GST Report',
      periodLabel: rangeLabel(range),
      sections,
      totals: [
        { label: 'GST Collected', value: money(report.totalCollected) },
        { label: 'GST Paid', value: money(report.totalPaid) },
        { label: 'Net Payable', value: money(report.netPayable) },
      ],
    });
  },

  buildPaymentReportPdf(report: PaymentReport, range: DateRange, companyName: string, companyLogoUri?: string | null): string {
    const sections: PdfSection[] = [
      {
        heading: 'Transactions',
        columns: [{ label: 'Date' }, { label: 'Party' }, { label: 'Direction' }, { label: 'Method' }, { label: 'Amount', align: 'right' }],
        rows: report.transactions.map((row) => [
          row.date.toLocaleDateString(),
          row.partyName,
          row.direction === 'in' ? 'Received' : 'Paid',
          row.method,
          money(row.amount),
        ]),
      },
    ];

    return buildReportPdfHtml({
      companyName,
      companyLogoUri,
      title: 'Payment Report',
      periodLabel: rangeLabel(range),
      sections,
      totals: [
        { label: 'Total Received', value: money(report.totalReceived) },
        { label: 'Total Paid', value: money(report.totalPaid) },
        { label: 'Cash / Bank / UPI / Other', value: `${money(report.byMethod.cash)} / ${money(report.byMethod.bank)} / ${money(report.byMethod.upi)} / ${money(report.byMethod.other)}` },
      ],
    });
  },

  buildReturnsReportPdf(report: ReturnsReport, range: DateRange, companyName: string, companyLogoUri?: string | null): string {
    const returnColumns: PdfSection['columns'] = [
      { label: 'Date' },
      { label: 'Item' },
      { label: 'Quantity', align: 'right' },
      { label: 'Value', align: 'right' },
      { label: 'Reason' },
    ];
    const sections: PdfSection[] = [
      {
        heading: 'Sales Returns',
        columns: returnColumns,
        rows: report.salesReturns.map((row) => [row.date.toLocaleDateString(), row.itemName, row.quantity, money(row.value), row.reason]),
      },
      {
        heading: 'Purchase Returns',
        columns: returnColumns,
        rows: report.purchaseReturns.map((row) => [row.date.toLocaleDateString(), row.itemName, row.quantity, money(row.value), row.reason]),
      },
    ];

    return buildReportPdfHtml({
      companyName,
      companyLogoUri,
      title: 'Returns Report',
      periodLabel: rangeLabel(range),
      sections,
      totals: [
        { label: 'Sales Returns Value', value: money(report.totalSalesReturnValue) },
        { label: 'Purchase Returns Value', value: money(report.totalPurchaseReturnValue) },
      ],
    });
  },

  /** No monetary total by design — a delivery challan carries no payment/ledger impact, so this
   *  is a count/audit view, not a financial one, matching what the data actually represents. */
  buildChallanReportPdf(report: ChallanReport, range: DateRange, companyName: string, companyLogoUri?: string | null): string {
    const sections: PdfSection[] = [
      {
        columns: [
          { label: 'Challan' },
          { label: 'Date' },
          { label: 'Party' },
          { label: 'Items', align: 'right' },
          { label: 'Quantity', align: 'right' },
          { label: 'Status' },
        ],
        rows: report.challans.map((row) => [row.challanNumber, row.date.toLocaleDateString(), row.partyName, row.itemCount, row.totalQuantity, row.status]),
      },
    ];

    return buildReportPdfHtml({
      companyName,
      companyLogoUri,
      title: 'Delivery Challan Report',
      periodLabel: rangeLabel(range),
      sections,
      totals: [
        { label: 'Active Challans', value: String(report.activeCount) },
        { label: 'Voided Challans', value: String(report.voidCount) },
      ],
    });
  },
};
