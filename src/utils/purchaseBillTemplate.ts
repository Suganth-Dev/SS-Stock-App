import { colors } from '../theme';
import { getPaymentStatus } from './paymentStatus';
import type { PaymentMethod } from '../db/schema';

export interface PurchaseBillLineData {
  itemName: string;
  quantity: number;
  unitLabel: string;
  price: number;
  amount: number;
  hsnCode: string | null;
  gstRate: number | null;
  mrp: number | null;
}

export interface PurchaseBillData {
  companyId: number;
  companyName: string;
  companyAddress: string | null;
  companyPhone: string | null;
  companyGstNumber: string | null;
  companyLogoUri: string | null;
  purchaseNumber: string;
  purchaseDate: Date;
  supplierName: string | null;
  supplierAddress: string | null;
  supplierGstNumber: string | null;
  supplierPhone: string | null;
  lines: PurchaseBillLineData[];
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
  paidAmount: number;
  dueAmount: number;
  paymentMethod: PaymentMethod;
  notes: string | null;
  showGst: boolean;
  showHsn: boolean;
  showMrp: boolean;
  showSupplierAddress: boolean;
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
  return `Rs. ${value.toFixed(2)}`;
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export function buildPurchaseBillHtml(data: PurchaseBillData): string {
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
  const status = getPaymentStatus(data.paidAmount, data.dueAmount);
  const paymentMethodLabel = data.paymentMethod.charAt(0).toUpperCase() + data.paymentMethod.slice(1);

  return `
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          * { box-sizing: border-box; }
          body { font-family: Helvetica, Arial, sans-serif; color: ${colors.textPrimary}; padding: 32px; }
          .top-row { display: flex; justify-content: space-between; align-items: flex-start; }
          .brand-row { display: flex; align-items: center; gap: 12px; }
          .logo { width: 56px; height: 56px; object-fit: contain; border-radius: 6px; }
          .label-muted { color: ${colors.textMuted}; font-size: 11px; letter-spacing: 1px; text-transform: uppercase; }
          .company-name { font-size: 20px; font-weight: 700; color: ${colors.textPrimary}; margin: 4px 0; }
          .meta { color: ${colors.textSecondary}; font-size: 13px; margin: 2px 0; }
          .divider { height: 1px; background: ${colors.borderStrong}; margin: 16px 0; }
          .info-row { display: flex; justify-content: space-between; background: ${colors.backgroundSecondary}; padding: 10px 14px; border-radius: 6px; margin-bottom: 16px; font-size: 13px; }
          .bill-block { margin-bottom: 16px; }
          .bill-title { font-size: 11px; font-weight: 700; color: ${colors.textSecondary}; letter-spacing: 1px; margin-bottom: 4px; }
          table { width: 100%; border-collapse: collapse; font-size: 13px; }
          thead td { background: ${colors.backgroundSecondary}; color: ${colors.textPrimary}; padding: 8px; text-align: left; font-size: 12px; font-weight: 700; border-bottom: 2px solid ${colors.borderStrong}; }
          tbody td { padding: 8px; border-bottom: 1px solid ${colors.border}; vertical-align: top; }
          .muted { color: ${colors.textMuted}; font-size: 11px; }
          .totals { width: 280px; margin-left: auto; margin-top: 16px; font-size: 13px; }
          .totals-row { display: flex; justify-content: space-between; padding: 4px 0; }
          .totals-row.total { font-weight: 700; font-size: 16px; border-top: 2px solid ${colors.textPrimary}; margin-top: 4px; padding-top: 8px; }
          .payment-block { margin-top: 24px; font-size: 13px; color: ${colors.textSecondary}; }
          .payment-row { display: flex; justify-content: space-between; padding: 2px 0; max-width: 280px; margin-left: auto; }
          .status { font-weight: 700; color: ${colors.textPrimary}; }
          .notes { margin-top: 16px; font-size: 13px; color: ${colors.textSecondary}; }
        </style>
      </head>
      <body>
        <div class="top-row">
          <div class="brand-row">
            ${data.companyLogoUri ? `<img class="logo" src="${data.companyLogoUri}" />` : ''}
            <div>
              <div class="label-muted">Purchase Bill</div>
              <div class="company-name">${escapeHtml(data.companyName)}</div>
              ${data.companyAddress ? `<div class="meta">${escapeHtml(data.companyAddress)}</div>` : ''}
              ${data.companyPhone ? `<div class="meta">Phone: ${escapeHtml(data.companyPhone)}</div>` : ''}
              ${data.showGst && data.companyGstNumber ? `<div class="meta">GSTIN: ${escapeHtml(data.companyGstNumber)}</div>` : ''}
            </div>
          </div>
          <div class="label-muted">For Internal Records</div>
        </div>

        <div class="divider"></div>

        <div class="info-row">
          <div>Purchase No: <strong>${escapeHtml(data.purchaseNumber)}</strong></div>
          <div>Purchase Date: <strong>${formatDate(data.purchaseDate)}</strong></div>
        </div>

        <div class="bill-block">
          <div class="bill-title">SUPPLIER</div>
          <div>${escapeHtml(data.supplierName ?? '-')}</div>
          ${data.showSupplierAddress && data.supplierAddress ? `<div class="meta">${escapeHtml(data.supplierAddress)}</div>` : ''}
          ${data.supplierPhone ? `<div class="meta">Phone: ${escapeHtml(data.supplierPhone)}</div>` : ''}
          ${data.showGst && data.supplierGstNumber ? `<div class="meta">GSTIN: ${escapeHtml(data.supplierGstNumber)}</div>` : ''}
        </div>

        <table>
          <thead>
            <tr>
              <td style="width:6%">SN</td>
              <td>Item</td>
              <td style="width:14%">Qty</td>
              <td style="width:16%">Rate</td>
              ${data.showGst ? '<td style="width:10%">GST</td>' : ''}
              <td style="width:16%">Amount</td>
            </tr>
          </thead>
          <tbody>
            ${rows}
          </tbody>
        </table>

        <div class="totals">
          <div class="totals-row"><span>Subtotal (${totalQuantity})</span><span>${formatMoney(data.subtotal)}</span></div>
          ${data.discount ? `<div class="totals-row"><span>Discount</span><span>-${formatMoney(data.discount)}</span></div>` : ''}
          ${data.tax ? `<div class="totals-row"><span>GST</span><span>${formatMoney(data.tax)}</span></div>` : ''}
          <div class="totals-row total"><span>Grand Total</span><span>${formatMoney(data.total)}</span></div>
        </div>

        <div class="payment-block">
          <div class="payment-row"><span>Payment Method</span><span>${escapeHtml(paymentMethodLabel)}</span></div>
          <div class="payment-row"><span>Paid</span><span>${formatMoney(data.paidAmount)}</span></div>
          <div class="payment-row"><span>Balance Due</span><span>${formatMoney(data.dueAmount)}</span></div>
          <div class="payment-row"><span>Status</span><span class="status">${status}</span></div>
        </div>

        ${data.notes ? `<div class="notes">Notes: ${escapeHtml(data.notes)}</div>` : ''}
      </body>
    </html>
  `;
}
