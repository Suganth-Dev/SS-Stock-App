export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface PdfColumn {
  label: string;
  align?: 'left' | 'right';
}

export interface PdfSection {
  heading?: string;
  columns: PdfColumn[];
  rows: (string | number)[][];
}

export interface PdfTotal {
  label: string;
  value: string;
}

export interface BuildReportPdfInput {
  companyName: string;
  companyLogoUri?: string | null;
  title: string;
  periodLabel?: string;
  landscape?: boolean;
  sections: PdfSection[];
  totals?: PdfTotal[];
}

const REPORT_CSS = `
  * { box-sizing: border-box; }
  body { font-family: Helvetica, Arial, sans-serif; color: #111827; font-size: 11px; margin: 0; }
  table { width: 100%; border-collapse: collapse; margin-bottom: 8px; }
  .report-brand-row { display: flex; align-items: center; gap: 8px; }
  .report-logo { width: 28px; height: 28px; object-fit: contain; border-radius: 4px; }
  .report-company { font-size: 13px; font-weight: 700; padding: 2px 0; }
  .report-title { font-size: 16px; font-weight: 700; color: #1E3A8A; padding: 2px 0; }
  .report-meta { font-size: 10px; color: #6B7280; padding: 2px 0; }
  .header-spacer { height: 10px; }
  .col-headers th { background: #1E3A8A; color: #fff; padding: 6px; text-align: left; font-size: 10px; }
  .col-headers th.align-right { text-align: right; }
  tbody tr { break-inside: avoid; page-break-inside: avoid; }
  tbody td { padding: 6px; border-bottom: 1px solid #E5E7EB; }
  td.align-right { text-align: right; }
  .section-title { font-size: 13px; font-weight: 700; margin: 4px 0 8px; }
  .totals { margin-top: 12px; width: 280px; margin-left: auto; font-size: 12px; }
  .totals-row { display: flex; justify-content: space-between; padding: 3px 0; }
  .totals-row.grand { font-weight: 700; border-top: 2px solid #1E3A8A; margin-top: 4px; padding-top: 6px; }
  .section-break { page-break-before: always; }
`;

/**
 * The report's identity (company, title, period, generated-at) is baked into every table's
 * own <thead>, which print engines reliably repeat on every page a table spans — this is how
 * "every page repeats company/title/period" is achieved. A literal "Page X of Y" counter is
 * NOT included: expo-print's HTML-to-PDF pipeline (a platform WebView print renderer, not a
 * dedicated PDF engine like Puppeteer) doesn't expose page-count information to CSS/JS, so a
 * counter would either be fake or wrong. "Generated: <timestamp>" repeats instead.
 */
function buildHeaderRows(
  companyName: string,
  companyLogoUri: string | null | undefined,
  title: string,
  periodLabel: string | undefined,
  columnCount: number,
): string {
  const generated = new Date().toLocaleString();
  return `
    <tr><td colspan="${columnCount}">
      <div class="report-brand-row">
        ${companyLogoUri ? `<img class="report-logo" src="${companyLogoUri}" />` : ''}
        <span class="report-company">${escapeHtml(companyName)}</span>
      </div>
    </td></tr>
    <tr><td colspan="${columnCount}" class="report-title">${escapeHtml(title)}</td></tr>
    ${periodLabel ? `<tr><td colspan="${columnCount}" class="report-meta">${escapeHtml(periodLabel)}</td></tr>` : ''}
    <tr><td colspan="${columnCount}" class="report-meta">Generated: ${escapeHtml(generated)}</td></tr>
    <tr><td colspan="${columnCount}" class="header-spacer"></td></tr>
  `;
}

function buildSectionHtml(
  section: PdfSection,
  companyName: string,
  companyLogoUri: string | null | undefined,
  title: string,
  periodLabel: string | undefined,
  isFirst: boolean,
): string {
  const columnCount = section.columns.length;
  const columnHeaderRow = `<tr class="col-headers">${section.columns
    .map((col) => `<th class="${col.align === 'right' ? 'align-right' : ''}">${escapeHtml(col.label)}</th>`)
    .join('')}</tr>`;

  const bodyRows = section.rows.length
    ? section.rows
        .map(
          (row) =>
            `<tr>${row
              .map((cell, cellIndex) => {
                const align = section.columns[cellIndex]?.align === 'right' ? ' class="align-right"' : '';
                return `<td${align}>${escapeHtml(String(cell))}</td>`;
              })
              .join('')}</tr>`,
        )
        .join('')
    : `<tr><td colspan="${columnCount}" style="text-align:center;color:#9CA3AF;padding:16px;">No data for this period.</td></tr>`;

  return `
    <div${isFirst ? '' : ' class="section-break"'}>
      ${section.heading ? `<div class="section-title">${escapeHtml(section.heading)}</div>` : ''}
      <table>
        <thead>
          ${buildHeaderRows(companyName, companyLogoUri, title, periodLabel, columnCount)}
          ${columnHeaderRow}
        </thead>
        <tbody>${bodyRows}</tbody>
      </table>
    </div>
  `;
}

export function buildReportPdfHtml(input: BuildReportPdfInput): string {
  const sectionsHtml = input.sections
    .map((section, index) =>
      buildSectionHtml(section, input.companyName, input.companyLogoUri, input.title, input.periodLabel, index === 0),
    )
    .join('');

  const totalsHtml = input.totals?.length
    ? `<div class="totals">${input.totals
        .map(
          (row, index) =>
            `<div class="totals-row${index === input.totals!.length - 1 ? ' grand' : ''}"><span>${escapeHtml(row.label)}</span><span>${escapeHtml(row.value)}</span></div>`,
        )
        .join('')}</div>`
    : '';

  return `
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          @page { size: A4 ${input.landscape ? 'landscape' : 'portrait'}; margin: 14mm; }
          ${REPORT_CSS}
        </style>
      </head>
      <body>
        ${sectionsHtml}
        ${totalsHtml}
      </body>
    </html>
  `;
}
