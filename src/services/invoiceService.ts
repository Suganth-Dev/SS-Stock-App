import { companyService } from './companyService';
import { saleService } from './saleService';
import { partyService } from './partyService';
import { itemService } from './itemService';
import { unitService } from './unitService';

export interface InvoiceLineData {
  itemName: string;
  quantity: number;
  unitLabel: string;
  price: number;
  amount: number;
  hsnCode: string | null;
  gstRate: number | null;
  mrp: number | null;
}

export interface InvoiceData {
  companyId: number;
  companyName: string;
  companyAddress: string | null;
  companyPhone: string | null;
  companyGstNumber: string | null;
  companyLogoUri: string | null;
  invoiceNumber: string;
  invoiceDate: Date;
  customerName: string | null;
  customerAddress: string | null;
  lines: InvoiceLineData[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  receivedAmount: number;
  dueAmount: number;
  showGst: boolean;
  showHsn: boolean;
  showMrp: boolean;
  showCustomerAddress: boolean;
  showSignature: boolean;
  footerMessage: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatMoney(value: number): string {
  return `₹${value.toFixed(2)}`;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const invoiceService = {
  async getInvoiceData(saleId: number): Promise<InvoiceData> {
    const sale = await saleService.getSale(saleId);
    if (!sale) {
      throw new Error('Sale not found');
    }
    const company = await companyService.getCompany(sale.companyId);
    if (!company) {
      throw new Error('Business not found');
    }

    const [saleLines, party, units] = await Promise.all([
      saleService.getSaleItems(saleId),
      sale.partyId != null ? partyService.getParty(sale.partyId) : Promise.resolve(undefined),
      unitService.listUnits(sale.companyId),
    ]);

    const lines: InvoiceLineData[] = await Promise.all(
      saleLines.map(async (line) => {
        const item = await itemService.getItem(line.itemId);
        const unit = units.find((u) => u.id === item?.primaryUnitId);
        return {
          itemName: item?.name ?? 'Item',
          quantity: line.quantity,
          unitLabel: unit?.name ?? '',
          price: line.sellingPriceAtSale,
          amount: line.total,
          hsnCode: item?.hsnCode ?? null,
          gstRate: item?.gstRate ?? null,
          mrp: item?.mrp ?? null,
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
      invoiceNumber: sale.invoiceNumber,
      invoiceDate: sale.invoiceDate,
      customerName: party?.name ?? null,
      customerAddress: party?.address ?? null,
      lines,
      subtotal: sale.subtotal,
      discount: sale.discount,
      tax: sale.tax,
      total: sale.total,
      receivedAmount: sale.receivedAmount,
      dueAmount: sale.dueAmount,
      showGst: company.invoiceShowGst,
      showHsn: company.invoiceShowHsn,
      showMrp: company.invoiceShowMrp,
      showCustomerAddress: company.invoiceShowCustomerAddress,
      showSignature: company.invoiceShowSignature,
      footerMessage: company.invoiceFooterMessage,
    };
  },

  buildRegularHtml(data: InvoiceData): string {
    const rows = data.lines
      .map(
        (line, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>
            ${escapeHtml(line.itemName)}
            ${data.showHsn && line.hsnCode ? `<div class="muted">HSN: ${escapeHtml(line.hsnCode)}</div>` : ''}
            ${data.showMrp && line.mrp != null ? `<div class="muted">MRP: ${formatMoney(line.mrp)}</div>` : ''}
          </td>
          <td>${line.quantity} ${escapeHtml(line.unitLabel)}</td>
          <td>${formatMoney(line.price)}</td>
          ${data.showGst ? `<td>${line.gstRate != null ? `${line.gstRate}%` : '-'}</td>` : ''}
          <td>${formatMoney(line.amount)}</td>
        </tr>`,
      )
      .join('');

    const totalQuantity = data.lines.reduce((sum, line) => sum + line.quantity, 0);

    return `
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            * { box-sizing: border-box; }
            body { font-family: Helvetica, Arial, sans-serif; color: #111827; padding: 32px; }
            .top-row { display: flex; justify-content: space-between; align-items: flex-start; }
            .brand-row { display: flex; align-items: center; gap: 12px; }
            .logo { width: 56px; height: 56px; object-fit: contain; border-radius: 6px; }
            .label-muted { color: #9CA3AF; font-size: 11px; letter-spacing: 1px; text-transform: uppercase; }
            .company-name { font-size: 22px; font-weight: 700; color: #1E3A8A; margin: 4px 0; }
            .meta { color: #4B5563; font-size: 13px; margin: 2px 0; }
            .divider { height: 3px; background: #1E3A8A; margin: 16px 0; }
            .info-row { display: flex; justify-content: space-between; background: #EFF3FC; padding: 10px 14px; border-radius: 6px; margin-bottom: 16px; font-size: 13px; }
            .bill-row { display: flex; justify-content: space-between; margin-bottom: 16px; }
            .bill-block { width: 48%; }
            .bill-title { font-size: 11px; font-weight: 700; color: #6B7280; letter-spacing: 1px; margin-bottom: 4px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            thead td { background: #1E3A8A; color: #fff; padding: 8px; text-align: left; font-size: 12px; }
            tbody td { padding: 8px; border-bottom: 1px solid #E5E7EB; vertical-align: top; }
            .muted { color: #9CA3AF; font-size: 11px; }
            .totals { width: 260px; margin-left: auto; margin-top: 16px; font-size: 13px; }
            .totals-row { display: flex; justify-content: space-between; padding: 4px 0; }
            .totals-row.total { font-weight: 700; font-size: 15px; border-top: 2px solid #1E3A8A; margin-top: 4px; padding-top: 8px; }
            .signatures { display: flex; justify-content: space-between; margin-top: 64px; }
            .sign-box { width: 45%; border-top: 1px solid #9CA3AF; padding-top: 6px; font-size: 12px; color: #4B5563; text-align: center; }
            .footer { text-align: center; margin-top: 32px; color: #6B7280; font-size: 13px; }
          </style>
        </head>
        <body>
          <div class="top-row">
            <div class="brand-row">
              ${data.companyLogoUri ? `<img class="logo" src="${data.companyLogoUri}" />` : ''}
              <div>
                <div class="label-muted">Invoice</div>
                <div class="company-name">${escapeHtml(data.companyName)}</div>
                ${data.companyAddress ? `<div class="meta">${escapeHtml(data.companyAddress)}</div>` : ''}
                ${data.companyPhone ? `<div class="meta">Phone: ${escapeHtml(data.companyPhone)}</div>` : ''}
                ${data.showGst && data.companyGstNumber ? `<div class="meta">GSTIN: ${escapeHtml(data.companyGstNumber)}</div>` : ''}
              </div>
            </div>
            <div class="label-muted">Original For Recipient</div>
          </div>

          <div class="divider"></div>

          <div class="info-row">
            <div>Invoice No: <strong>${escapeHtml(data.invoiceNumber)}</strong></div>
            <div>Invoice Date: <strong>${formatDate(data.invoiceDate)}</strong></div>
          </div>

          <div class="bill-row">
            <div class="bill-block">
              <div class="bill-title">BILL TO</div>
              <div>${escapeHtml(data.customerName ?? '-')}</div>
              ${data.showCustomerAddress && data.customerAddress ? `<div class="meta">${escapeHtml(data.customerAddress)}</div>` : ''}
            </div>
            <div class="bill-block">
              <div class="bill-title">SHIP TO</div>
              <div>${escapeHtml(data.customerName ?? '-')}</div>
              ${data.showCustomerAddress && data.customerAddress ? `<div class="meta">${escapeHtml(data.customerAddress)}</div>` : ''}
            </div>
          </div>

          <table>
            <thead>
              <tr>
                <td style="width:6%">SN</td>
                <td>Item</td>
                <td style="width:14%">Qty</td>
                <td style="width:16%">Price/Unit</td>
                ${data.showGst ? '<td style="width:10%">GST</td>' : ''}
                <td style="width:16%">Amount</td>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>

          <div class="totals">
            <div class="totals-row"><span>Sub Total (${totalQuantity})</span><span>${formatMoney(data.subtotal)}</span></div>
            ${data.discount ? `<div class="totals-row"><span>Discount</span><span>-${formatMoney(data.discount)}</span></div>` : ''}
            ${data.tax ? `<div class="totals-row"><span>Tax</span><span>${formatMoney(data.tax)}</span></div>` : ''}
            <div class="totals-row total"><span>Total Amount</span><span>${formatMoney(data.total)}</span></div>
            <div class="totals-row"><span>Received Amount</span><span>${formatMoney(data.receivedAmount)}</span></div>
            <div class="totals-row"><span>Due Balance</span><span>${formatMoney(data.dueAmount)}</span></div>
          </div>

          ${
            data.showSignature
              ? `<div class="signatures">
                  <div class="sign-box">Customer Signature</div>
                  <div class="sign-box">Authorised Signatory For<br/>${escapeHtml(data.companyName)}</div>
                </div>`
              : ''
          }

          <div class="footer">${escapeHtml(data.footerMessage)}</div>
        </body>
      </html>
    `;
  },

  buildThermalHtml(data: InvoiceData): string {
    const itemLines = data.lines
      .map(
        (line) => `
          <div class="item-row"><span>${escapeHtml(line.itemName)}</span></div>
          <div class="item-row muted">
            <span>${line.quantity} x ${formatMoney(line.price)}</span>
            <span>${formatMoney(line.amount)}</span>
          </div>`,
      )
      .join('');

    return `
      <html>
        <head>
          <meta charset="utf-8" />
          <style>
            * { box-sizing: border-box; }
            body { font-family: 'Courier New', monospace; width: 280px; margin: 0 auto; padding: 12px; color: #000; font-size: 12px; }
            .center { text-align: center; }
            .bold { font-weight: 700; }
            .dashed { border-top: 1px dashed #000; margin: 8px 0; }
            .row { display: flex; justify-content: space-between; }
            .item-row { display: flex; justify-content: space-between; }
            .muted { color: #333; margin-bottom: 4px; }
            .totals-row { display: flex; justify-content: space-between; font-weight: 700; }
            .logo { width: 64px; height: 64px; object-fit: contain; display: block; margin: 0 auto 6px; }
          </style>
        </head>
        <body>
          ${data.companyLogoUri ? `<img class="logo" src="${data.companyLogoUri}" />` : ''}
          <div class="center bold">${escapeHtml(data.companyName)}</div>
          ${data.companyAddress ? `<div class="center">${escapeHtml(data.companyAddress)}</div>` : ''}
          ${data.companyPhone ? `<div class="center">${escapeHtml(data.companyPhone)}</div>` : ''}
          <div class="dashed"></div>
          <div class="row"><span>Invoice: ${escapeHtml(data.invoiceNumber)}</span></div>
          <div class="row"><span>${formatDate(data.invoiceDate)}</span></div>
          <div class="dashed"></div>
          ${itemLines}
          <div class="dashed"></div>
          <div class="totals-row"><span>Total</span><span>${formatMoney(data.total)}</span></div>
          <div class="row"><span>Received</span><span>${formatMoney(data.receivedAmount)}</span></div>
          <div class="row"><span>Due</span><span>${formatMoney(data.dueAmount)}</span></div>
          <div class="dashed"></div>
          <div class="center">${escapeHtml(data.footerMessage)}</div>
        </body>
      </html>
    `;
  },
};
