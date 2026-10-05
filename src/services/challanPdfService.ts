import { companyService } from './companyService';
import { deliveryChallanService } from './deliveryChallanService';
import { partyService } from './partyService';
import { itemService } from './itemService';
import { unitService } from './unitService';

export interface ChallanLineData {
  itemName: string;
  quantity: number;
  unitLabel: string;
}

export interface ChallanData {
  companyName: string;
  companyAddress: string | null;
  companyPhone: string | null;
  companyLogoUri: string | null;
  challanNumber: string;
  challanDate: Date;
  partyName: string | null;
  partyAddress: string | null;
  lines: ChallanLineData[];
  notes: string | null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDate(date: Date): string {
  return date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
}

export const challanPdfService = {
  async getChallanData(challanId: number): Promise<ChallanData> {
    const challan = await deliveryChallanService.getChallan(challanId);
    if (!challan) {
      throw new Error('Delivery challan not found');
    }
    const company = await companyService.getCompany(challan.companyId);
    if (!company) {
      throw new Error('Business not found');
    }

    const [challanLines, party, units] = await Promise.all([
      deliveryChallanService.getChallanItems(challanId),
      challan.partyId != null ? partyService.getParty(challan.partyId) : Promise.resolve(undefined),
      unitService.listUnits(challan.companyId),
    ]);

    const lines: ChallanLineData[] = await Promise.all(
      challanLines.map(async (line) => {
        const item = await itemService.getItem(line.itemId);
        const unit = units.find((u) => u.id === item?.primaryUnitId);
        return {
          itemName: item?.name ?? 'Item',
          quantity: line.quantity,
          unitLabel: line.unit ?? unit?.name ?? '',
        };
      }),
    );

    return {
      companyName: company.name,
      companyAddress: company.address,
      companyPhone: company.phone,
      companyLogoUri: company.logoUri,
      challanNumber: challan.challanNumber,
      challanDate: challan.challanDate,
      partyName: party?.name ?? null,
      partyAddress: party?.address ?? null,
      lines,
      notes: challan.notes,
    };
  },

  buildChallanHtml(data: ChallanData): string {
    const rows = data.lines
      .map(
        (line, index) => `
        <tr>
          <td>${index + 1}</td>
          <td>${escapeHtml(line.itemName)}</td>
          <td>${line.quantity} ${escapeHtml(line.unitLabel)}</td>
        </tr>`,
      )
      .join('');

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
            .bill-block { margin-bottom: 16px; }
            .bill-title { font-size: 11px; font-weight: 700; color: #6B7280; letter-spacing: 1px; margin-bottom: 4px; }
            table { width: 100%; border-collapse: collapse; font-size: 13px; }
            thead td { background: #1E3A8A; color: #fff; padding: 8px; text-align: left; font-size: 12px; }
            tbody td { padding: 8px; border-bottom: 1px solid #E5E7EB; vertical-align: top; }
            .notes { margin-top: 16px; font-size: 13px; color: #4B5563; }
            .signatures { display: flex; justify-content: space-between; margin-top: 64px; }
            .sign-box { width: 45%; border-top: 1px solid #9CA3AF; padding-top: 6px; font-size: 12px; color: #4B5563; text-align: center; }
          </style>
        </head>
        <body>
          <div class="top-row">
            <div class="brand-row">
              ${data.companyLogoUri ? `<img class="logo" src="${data.companyLogoUri}" />` : ''}
              <div>
                <div class="label-muted">Delivery Challan</div>
                <div class="company-name">${escapeHtml(data.companyName)}</div>
                ${data.companyAddress ? `<div class="meta">${escapeHtml(data.companyAddress)}</div>` : ''}
                ${data.companyPhone ? `<div class="meta">Phone: ${escapeHtml(data.companyPhone)}</div>` : ''}
              </div>
            </div>
          </div>

          <div class="divider"></div>

          <div class="info-row">
            <div>Challan No: <strong>${escapeHtml(data.challanNumber)}</strong></div>
            <div>Date: <strong>${formatDate(data.challanDate)}</strong></div>
          </div>

          <div class="bill-block">
            <div class="bill-title">DELIVER TO</div>
            <div>${escapeHtml(data.partyName ?? '-')}</div>
            ${data.partyAddress ? `<div class="meta">${escapeHtml(data.partyAddress)}</div>` : ''}
          </div>

          <table>
            <thead>
              <tr>
                <td style="width:8%">SN</td>
                <td>Item</td>
                <td style="width:30%">Quantity</td>
              </tr>
            </thead>
            <tbody>
              ${rows}
            </tbody>
          </table>

          ${data.notes ? `<div class="notes">Note: ${escapeHtml(data.notes)}</div>` : ''}

          <div class="signatures">
            <div class="sign-box">Receiver Signature</div>
            <div class="sign-box">Authorised Signatory For<br/>${escapeHtml(data.companyName)}</div>
          </div>
        </body>
      </html>
    `;
  },
};
