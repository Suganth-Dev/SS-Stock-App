import { toByteArray } from 'base64-js';
import { Directory, File, Paths } from 'expo-file-system';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as XLSX from 'xlsx';

const EXCEL_MIME_TYPE = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const CSV_MIME_TYPE = 'text/csv';

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9-_]/g, '_');
}

function getExportsDirectory(): Directory {
  const directory = new Directory(Paths.document, 'exports');
  if (!directory.exists) {
    directory.create({ intermediates: true, idempotent: true });
  }
  return directory;
}

async function generatePdf(html: string, filename: string): Promise<string> {
  const result = await Print.printToFileAsync({ html, base64: false });
  const destination = new File(getExportsDirectory(), `${sanitizeFilename(filename)}.pdf`);
  await new File(result.uri).copy(destination);
  return destination.uri;
}

function generateExcel(workbook: XLSX.WorkBook, filename: string): string {
  const base64 = XLSX.write(workbook, { type: 'base64', bookType: 'xlsx' }) as string;
  const bytes = toByteArray(base64);
  const destination = new File(getExportsDirectory(), `${sanitizeFilename(filename)}.xlsx`);
  destination.write(bytes);
  return destination.uri;
}

/**
 * Reuses the same workbook every report already builds for Excel — no parallel CSV-building
 * logic. `sheetName` names which sheet holds the report's actual detail rows (e.g. 'Sales',
 * 'Transactions', 'Movements') — CSV is a single flat table, so it exports that one sheet in
 * full, never the Summary sheet, since a CSV of summary metrics isn't what "export as CSV"
 * means for a report. Falls back to the workbook's first sheet only for reports with no detail
 * rows at all (e.g. GST, which is summary-only by design).
 */
function generateCsv(workbook: XLSX.WorkBook, filename: string, sheetName?: string): string {
  const resolvedName = sheetName && workbook.Sheets[sheetName] ? sheetName : workbook.SheetNames[0];
  const sheet = workbook.Sheets[resolvedName];
  const csv = XLSX.utils.sheet_to_csv(sheet);
  const destination = new File(getExportsDirectory(), `${sanitizeFilename(filename)}.csv`);
  destination.write(csv);
  return destination.uri;
}

export const exportService = {
  /**
   * Expo has no direct "save to public Downloads" API without extra SAF permissions, so
   * Download and Share both generate the same file and hand it to the native share sheet —
   * Download's sheet just opens with a "Save" framing so the user can pick where it lands.
   */
  async downloadPdf(html: string, filename: string): Promise<void> {
    const uri = await generatePdf(html, filename);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Save Invoice' });
    }
  },

  async sharePdf(html: string, filename: string): Promise<void> {
    const uri = await generatePdf(html, filename);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'Share Invoice' });
    }
  },

  async printPdf(html: string): Promise<void> {
    await Print.printAsync({ html });
  },

  async downloadExcel(workbook: XLSX.WorkBook, filename: string): Promise<void> {
    const uri = generateExcel(workbook, filename);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: EXCEL_MIME_TYPE, dialogTitle: 'Save Report' });
    }
  },

  async shareExcel(workbook: XLSX.WorkBook, filename: string): Promise<void> {
    const uri = generateExcel(workbook, filename);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: EXCEL_MIME_TYPE, dialogTitle: 'Share Report' });
    }
  },

  async downloadCsv(workbook: XLSX.WorkBook, filename: string, sheetName?: string): Promise<void> {
    const uri = generateCsv(workbook, filename, sheetName);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: CSV_MIME_TYPE, dialogTitle: 'Save Report' });
    }
  },

  async shareCsv(workbook: XLSX.WorkBook, filename: string, sheetName?: string): Promise<void> {
    const uri = generateCsv(workbook, filename, sheetName);
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: CSV_MIME_TYPE, dialogTitle: 'Share Report' });
    }
  },
};
