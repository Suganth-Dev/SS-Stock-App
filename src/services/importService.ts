import * as DocumentPicker from 'expo-document-picker';
import { File } from 'expo-file-system';
import * as XLSX from 'xlsx';

import { toFileUri } from '../utils/fileUri';
import { itemService } from './itemService';
import { partyService } from './partyService';
import { categoryService } from './categoryService';
import { unitService } from './unitService';

export type ImportEntity = 'items' | 'customers' | 'suppliers';
export type ImportRowStatus = 'new' | 'duplicate' | 'invalid';

export interface ItemImportInput {
  name: string;
  categoryId: number | null;
  barcode: string | null;
  purchasePrice: number;
  sellingPrice: number;
  mrp: number | null;
  primaryUnitId: number;
  openingStock: number;
  lowStockThreshold: number;
  lowStockAlertEnabled: boolean;
  hsnCode: string | null;
  gstRate: number | null;
  location: string | null;
}

export interface PartyImportInput {
  name: string;
  type: 'customer' | 'supplier';
  mobile: string | null;
  address: string | null;
  gstNumber: string | null;
  openingBalance: number;
  openingBalanceType: 'receivable' | 'payable';
  creditLimit: number | null;
}

export interface ItemImportRow {
  index: number;
  displayName: string;
  status: ImportRowStatus;
  errors: string[];
  input: ItemImportInput;
}

export interface PartyImportRow {
  index: number;
  displayName: string;
  status: ImportRowStatus;
  errors: string[];
  input: PartyImportInput;
}

export interface ImportCommitResult {
  created: number;
  skipped: number;
  failed: number;
  failures: { displayName: string; error: string }[];
}

function toNumber(value: unknown): number | null {
  if (value == null || value === '') return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

function cell(raw: Record<string, unknown>, key: string): string {
  const value = raw[key];
  return value != null ? String(value).trim() : '';
}

const ITEM_TEMPLATE_HEADERS = [
  'Name',
  'Category',
  'Barcode',
  'Purchase Price',
  'Selling Price',
  'MRP',
  'Unit',
  'Opening Stock',
  'Stock Alert Level',
  'HSN Code',
  'GST Rate',
  'Location',
];

const PARTY_TEMPLATE_HEADERS = ['Name', 'Mobile', 'Address', 'GST Number', 'Opening Balance', 'Opening Balance Type', 'Credit Limit'];

export const importService = {
  buildItemTemplateWorkbook(): XLSX.WorkBook {
    const example = ['Sample Item', 'Smartphones', '1234567890123', 5000, 6000, 6500, 'Piece', 10, 2, '8517', 18, 'Rack A'];
    const sheet = XLSX.utils.aoa_to_sheet([ITEM_TEMPLATE_HEADERS, example]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Items');
    return workbook;
  },

  buildPartyTemplateWorkbook(): XLSX.WorkBook {
    const example = ['Sample Party', '9999999999', '123 Main Street', '', 0, 'receivable', ''];
    const sheet = XLSX.utils.aoa_to_sheet([PARTY_TEMPLATE_HEADERS, example]);
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, sheet, 'Parties');
    return workbook;
  },

  async pickFile(): Promise<string | null> {
    const result = await DocumentPicker.getDocumentAsync({ copyToCacheDirectory: true });
    if (result.canceled || !result.assets?.[0]) return null;
    return result.assets[0].uri;
  },

  async parseFile(uri: string): Promise<Record<string, unknown>[]> {
    const bytes = new File(toFileUri(uri)).bytesSync();
    const workbook = XLSX.read(bytes, { type: 'array' });
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    if (!sheet) return [];
    return XLSX.utils.sheet_to_json(sheet, { defval: '' });
  },

  async validateItemRows(rawRows: Record<string, unknown>[], companyId: number): Promise<ItemImportRow[]> {
    const [existingItems, categories, units] = await Promise.all([
      itemService.listItems(companyId),
      categoryService.listCategories(companyId),
      unitService.listUnits(companyId),
    ]);
    const existingByBarcode = new Map(existingItems.filter((i) => i.barcode).map((i) => [i.barcode!.toLowerCase(), i]));
    const existingByName = new Map(existingItems.map((i) => [i.name.trim().toLowerCase(), i]));
    const categoryIdByName = new Map(categories.map((c) => [c.name.trim().toLowerCase(), c.id]));
    const unitIdByName = new Map(units.map((u) => [u.name.trim().toLowerCase(), u.id]));

    const results: ItemImportRow[] = [];
    for (let index = 0; index < rawRows.length; index++) {
      const raw = rawRows[index];
      const errors: string[] = [];
      const name = cell(raw, 'Name');
      if (!name) errors.push('Name is required');

      let categoryId: number | null = null;
      const categoryName = cell(raw, 'Category');
      if (name && categoryName) {
        const key = categoryName.toLowerCase();
        categoryId = categoryIdByName.get(key) ?? null;
        if (categoryId == null) {
          const created = await categoryService.createCategory(companyId, categoryName);
          categoryIdByName.set(key, created.id);
          categoryId = created.id;
        }
      }

      let primaryUnitId = 0;
      const unitName = cell(raw, 'Unit');
      if (!unitName) {
        errors.push('Unit is required');
      } else if (name) {
        const key = unitName.toLowerCase();
        const existingUnitId = unitIdByName.get(key);
        if (existingUnitId != null) {
          primaryUnitId = existingUnitId;
        } else {
          const created = await unitService.addCustomUnit(companyId, unitName);
          unitIdByName.set(key, created.id);
          primaryUnitId = created.id;
        }
      }

      const barcode = cell(raw, 'Barcode');
      const purchasePrice = toNumber(raw['Purchase Price']) ?? 0;
      const sellingPrice = toNumber(raw['Selling Price']) ?? 0;
      const mrp = toNumber(raw['MRP']);
      const openingStock = toNumber(raw['Opening Stock']) ?? 0;
      const lowStockThreshold = toNumber(raw['Stock Alert Level']) ?? 0;
      const hsnCode = cell(raw, 'HSN Code');
      const gstRate = toNumber(raw['GST Rate']);
      const location = cell(raw, 'Location');

      if (purchasePrice < 0) errors.push('Purchase price must be 0 or more');
      if (sellingPrice < 0) errors.push('Selling price must be 0 or more');

      let status: ImportRowStatus = errors.length > 0 ? 'invalid' : 'new';
      if (status === 'new') {
        const barcodeKey = barcode.toLowerCase();
        if (barcode && existingByBarcode.has(barcodeKey)) {
          status = 'duplicate';
        } else if (existingByName.has(name.toLowerCase())) {
          status = 'duplicate';
        }
      }

      results.push({
        index,
        displayName: name || `Row ${index + 1}`,
        status,
        errors,
        input: {
          name,
          categoryId,
          barcode: barcode || null,
          purchasePrice,
          sellingPrice,
          mrp,
          primaryUnitId,
          openingStock,
          lowStockThreshold,
          lowStockAlertEnabled: true,
          hsnCode: hsnCode || null,
          gstRate,
          location: location || null,
        },
      });
    }
    return results;
  },

  async validatePartyRows(rawRows: Record<string, unknown>[], companyId: number, type: 'customer' | 'supplier'): Promise<PartyImportRow[]> {
    const existingParties = await partyService.listParties(companyId);
    const existingByMobile = new Map(existingParties.filter((p) => p.mobile).map((p) => [p.mobile!.trim(), p]));
    const existingByName = new Map(existingParties.map((p) => [p.name.trim().toLowerCase(), p]));

    const results: PartyImportRow[] = [];
    for (let index = 0; index < rawRows.length; index++) {
      const raw = rawRows[index];
      const errors: string[] = [];
      const name = cell(raw, 'Name');
      if (!name) errors.push('Name is required');

      const mobile = cell(raw, 'Mobile');
      const address = cell(raw, 'Address');
      const gstNumber = cell(raw, 'GST Number');
      const openingBalance = toNumber(raw['Opening Balance']) ?? 0;
      const balanceTypeRaw = cell(raw, 'Opening Balance Type').toLowerCase();
      const openingBalanceType: 'receivable' | 'payable' = balanceTypeRaw === 'payable' ? 'payable' : 'receivable';
      const creditLimit = toNumber(raw['Credit Limit']);

      if (openingBalance < 0) errors.push('Opening balance must be 0 or more');

      let status: ImportRowStatus = errors.length > 0 ? 'invalid' : 'new';
      if (status === 'new') {
        if (mobile && existingByMobile.has(mobile)) {
          status = 'duplicate';
        } else if (existingByName.has(name.toLowerCase())) {
          status = 'duplicate';
        }
      }

      results.push({
        index,
        displayName: name || `Row ${index + 1}`,
        status,
        errors,
        input: {
          name,
          type,
          mobile: mobile || null,
          address: address || null,
          gstNumber: gstNumber || null,
          openingBalance,
          openingBalanceType,
          creditLimit,
        },
      });
    }
    return results;
  },

  async commitItemRows(companyId: number, rows: ItemImportRow[], selected: Set<number>): Promise<ImportCommitResult> {
    let created = 0;
    let skipped = 0;
    const failures: { displayName: string; error: string }[] = [];
    for (const row of rows) {
      if (!selected.has(row.index)) {
        skipped++;
        continue;
      }
      try {
        await itemService.createItem(companyId, row.input);
        created++;
      } catch (e) {
        failures.push({ displayName: row.displayName, error: e instanceof Error ? e.message : 'Something went wrong' });
      }
    }
    return { created, skipped, failed: failures.length, failures };
  },

  async commitPartyRows(companyId: number, rows: PartyImportRow[], selected: Set<number>): Promise<ImportCommitResult> {
    let created = 0;
    let skipped = 0;
    const failures: { displayName: string; error: string }[] = [];
    for (const row of rows) {
      if (!selected.has(row.index)) {
        skipped++;
        continue;
      }
      try {
        await partyService.createParty(companyId, row.input);
        created++;
      } catch (e) {
        failures.push({ displayName: row.displayName, error: e instanceof Error ? e.message : 'Something went wrong' });
      }
    }
    return { created, skipped, failed: failures.length, failures };
  },
};
