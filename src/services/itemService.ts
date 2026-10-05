import { itemRepository, type Item, type ListItemsOptions } from '../db/repositories/itemRepository';
import { categoryRepository } from '../db/repositories/categoryRepository';
import { unitRepository } from '../db/repositories/unitRepository';
import { stockService } from './stockService';
import { activityService } from './activityService';
import { imageService } from './imageService';
import { computeStockAlertState } from '../utils/stockAlert';
import { assertBelongsToCompany } from '../utils/companyGuard';

export interface ItemFormInput {
  name: string;
  categoryId?: number | null;
  imageUri?: string | null;
  purchasePrice: number;
  mrp?: number | null;
  sellingPrice: number;
  primaryUnitId: number;
  secondaryUnitId?: number | null;
  secondaryUnitConversion?: number | null;
  barcode?: string | null;
  hsnCode?: string | null;
  gstRate?: number | null;
  lowStockThreshold: number;
  lowStockAlertEnabled: boolean;
  location?: string | null;
}

export interface CreateItemInput extends ItemFormInput {
  openingStock: number;
}

/** Fields worth a diff line in the item's Activity tab — category/unit fields are skipped since
 *  logging them meaningfully would need extra name-resolution lookups. */
const DIFF_FIELDS: Array<{ key: keyof ItemFormInput; label: string; format?: (value: unknown) => string }> = [
  { key: 'name', label: 'Name' },
  { key: 'purchasePrice', label: 'Purchase price', format: (v) => `₹${Number(v).toFixed(2)}` },
  { key: 'sellingPrice', label: 'Selling price', format: (v) => `₹${Number(v).toFixed(2)}` },
  { key: 'mrp', label: 'MRP', format: (v) => (v == null ? '—' : `₹${Number(v).toFixed(2)}`) },
  { key: 'lowStockThreshold', label: 'Stock alert level' },
  { key: 'lowStockAlertEnabled', label: 'Stock alerts', format: (v) => (v ? 'On' : 'Off') },
  { key: 'location', label: 'Location', format: (v) => (v == null || v === '' ? '—' : String(v)) },
  { key: 'barcode', label: 'Barcode', format: (v) => (v == null || v === '' ? '—' : String(v)) },
  { key: 'hsnCode', label: 'HSN code', format: (v) => (v == null || v === '' ? '—' : String(v)) },
  { key: 'gstRate', label: 'GST rate', format: (v) => (v == null ? '—' : `${v}%`) },
];

function validate(input: ItemFormInput) {
  if (!input.name.trim()) {
    throw new Error('Item name is required');
  }
  if (!input.primaryUnitId || input.primaryUnitId <= 0) {
    throw new Error('Primary unit is required');
  }
  if (!Number.isFinite(input.purchasePrice) || input.purchasePrice < 0) {
    throw new Error('Purchase price must be 0 or more');
  }
  if (!Number.isFinite(input.sellingPrice) || input.sellingPrice < 0) {
    throw new Error('Selling price must be 0 or more');
  }
  if (!Number.isInteger(input.lowStockThreshold) || input.lowStockThreshold < 0) {
    throw new Error('Stock alert level must be 0 or more');
  }
  if (input.secondaryUnitId != null && (!input.secondaryUnitConversion || input.secondaryUnitConversion <= 0)) {
    throw new Error('Enter how many primary units make up one secondary unit');
  }
}

/** Re-derives imageUri against the current install's document directory — see imageService.resolveUri. */
function withResolvedImage(item: Item): Item {
  return { ...item, imageUri: imageService.resolveUri(item.imageUri) };
}

async function assertReferencesBelongToCompany(input: ItemFormInput, companyId: number): Promise<void> {
  if (input.categoryId != null) {
    assertBelongsToCompany(await categoryRepository.getById(input.categoryId), companyId, 'Category');
  }
  assertBelongsToCompany(await unitRepository.getById(input.primaryUnitId), companyId, 'Unit');
  if (input.secondaryUnitId != null) {
    assertBelongsToCompany(await unitRepository.getById(input.secondaryUnitId), companyId, 'Secondary unit');
  }
}

export const itemService = {
  async listItems(companyId: number, options?: ListItemsOptions): Promise<Item[]> {
    const rows = await itemRepository.listByCompany(companyId, options);
    return rows.map(withResolvedImage);
  },

  async getItem(id: number): Promise<Item | undefined> {
    const row = await itemRepository.getById(id);
    return row ? withResolvedImage(row) : undefined;
  },

  async findByBarcode(companyId: number, barcode: string): Promise<Item | undefined> {
    const row = await itemRepository.findByBarcode(companyId, barcode);
    return row ? withResolvedImage(row) : undefined;
  },

  async createItem(companyId: number, input: CreateItemInput): Promise<Item> {
    validate(input);
    await assertReferencesBelongToCompany(input, companyId);
    const openingStock = Number.isFinite(input.openingStock) ? input.openingStock : 0;
    const item = await itemRepository.create({
      companyId,
      categoryId: input.categoryId ?? null,
      name: input.name.trim(),
      imageUri: input.imageUri ?? null,
      purchasePrice: input.purchasePrice,
      mrp: input.mrp ?? null,
      sellingPrice: input.sellingPrice,
      primaryUnitId: input.primaryUnitId,
      secondaryUnitId: input.secondaryUnitId ?? null,
      secondaryUnitConversion: input.secondaryUnitConversion ?? null,
      barcode: input.barcode?.trim() || null,
      hsnCode: input.hsnCode?.trim() || null,
      gstRate: input.gstRate ?? null,
      lowStockThreshold: input.lowStockThreshold,
      lowStockAlertEnabled: input.lowStockAlertEnabled,
      stockAlertState: computeStockAlertState(openingStock, input.lowStockThreshold),
      openingStock,
      location: input.location?.trim() || null,
    });
    // The ledger, not this column, is the real source of truth from here on — this just anchors it.
    await stockService.recordMovement({
      companyId,
      itemId: item.id,
      type: 'OPENING',
      quantity: openingStock,
    });
    await activityService.log({
      companyId,
      entityType: 'item',
      entityId: item.id,
      action: 'created',
      description: 'Item created',
    });
    return withResolvedImage(item);
  },

  async updateItem(id: number, input: ItemFormInput): Promise<Item> {
    validate(input);
    const existing = await itemRepository.getById(id);
    if (!existing) {
      throw new Error('Item not found');
    }
    await assertReferencesBelongToCompany(input, existing.companyId);
    const currentStock = await stockService.getCurrentStock(id);
    const stockAlertState = await stockService.resolveAlertState(existing, currentStock, input.lowStockThreshold, input.lowStockAlertEnabled);
    const updated = await itemRepository.update(id, {
      categoryId: input.categoryId ?? null,
      name: input.name.trim(),
      imageUri: input.imageUri ?? null,
      purchasePrice: input.purchasePrice,
      mrp: input.mrp ?? null,
      sellingPrice: input.sellingPrice,
      primaryUnitId: input.primaryUnitId,
      secondaryUnitId: input.secondaryUnitId ?? null,
      secondaryUnitConversion: input.secondaryUnitConversion ?? null,
      barcode: input.barcode?.trim() || null,
      hsnCode: input.hsnCode?.trim() || null,
      gstRate: input.gstRate ?? null,
      lowStockThreshold: input.lowStockThreshold,
      lowStockAlertEnabled: input.lowStockAlertEnabled,
      // Recomputed via the shared state machine so a threshold-only edit (no stock
      // movement involved) still flips the alert state — and notifies — when it should.
      stockAlertState,
      location: input.location?.trim() || null,
    });

    for (const field of DIFF_FIELDS) {
      const oldValue = existing[field.key as keyof Item];
      const newValue = updated[field.key as keyof Item];
      if (oldValue === newValue) continue;
      const format = field.format ?? ((v: unknown) => (v == null || v === '' ? '—' : String(v)));
      await activityService.log({
        companyId: existing.companyId,
        entityType: 'item',
        entityId: id,
        action: 'field_changed',
        fieldChanged: field.key,
        oldValue: format(oldValue),
        newValue: format(newValue),
        description: `${field.label} changed`,
      });
    }

    return withResolvedImage(updated);
  },

  /**
   * Dedicated "Stock Transfer" action distinct from the general Edit Item form — the item's
   * location is a single freeform field (no per-location quantity split exists anywhere in the
   * schema), so a transfer never touches the stock ledger; it's a location update plus a
   * clearly-labeled audit entry.
   */
  async transferLocation(itemId: number, newLocation: string, note?: string | null): Promise<Item> {
    const existing = await itemRepository.getById(itemId);
    if (!existing) {
      throw new Error('Item not found');
    }
    const trimmed = newLocation.trim();
    if (!trimmed) {
      throw new Error('New location is required');
    }
    const updated = await itemRepository.update(itemId, { location: trimmed });
    const oldLocation = existing.location?.trim() || 'Unassigned';
    await activityService.log({
      companyId: existing.companyId,
      entityType: 'item',
      entityId: itemId,
      action: 'transferred',
      fieldChanged: 'location',
      oldValue: oldLocation,
      newValue: trimmed,
      description: note?.trim()
        ? `Transferred from ${oldLocation} to ${trimmed} — ${note.trim()}`
        : `Transferred from ${oldLocation} to ${trimmed}`,
    });
    return withResolvedImage(updated);
  },

  async archiveItem(id: number): Promise<void> {
    const existing = await itemRepository.getById(id);
    await itemRepository.archive(id);
    if (existing) {
      await activityService.log({
        companyId: existing.companyId,
        entityType: 'item',
        entityId: id,
        action: 'archived',
        description: 'Item archived',
      });
    }
  },
};
