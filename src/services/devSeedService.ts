import dayjs from 'dayjs';
import { and, eq, inArray } from 'drizzle-orm';
import * as SecureStore from 'expo-secure-store';

import { db } from '../db/client';
import {
  activityLogs,
  deliveryChallanItems,
  deliveryChallans,
  expenses,
  items,
  parties,
  payments,
  purchaseItems,
  purchases,
  saleItems,
  sales,
  stockMovements,
} from '../db/schema';
import { categoryService } from './categoryService';
import { unitService } from './unitService';
import { itemService } from './itemService';
import { partyService } from './partyService';
import { stockService } from './stockService';
import { purchaseService } from './purchaseService';
import { saleService } from './saleService';
import { partyLedgerService } from './partyLedgerService';
import { deliveryChallanService } from './deliveryChallanService';
import { expenseService } from './expenseService';
import { categoryRepository } from '../db/repositories/categoryRepository';
import type { PaymentMethod } from '../db/schema';

export interface SeedSummary {
  categories: number;
  items: number;
  parties: number;
  stockAdjustments: number;
  purchases: number;
  sales: number;
  payments: number;
  challans: number;
  expenses: number;
}

export interface RemoveSummary extends SeedSummary {
  /** Seeded items left in place because the user has since used them in real (non-seed) records. */
  skippedItems: number;
  /** Seeded parties left in place because the user has since used them in real (non-seed) records. */
  skippedParties: number;
}

interface SeedRecordIds {
  companyId: number;
  categoryIds: number[];
  itemIds: number[];
  partyIds: number[];
  saleIds: number[];
  purchaseIds: number[];
  challanIds: number[];
  expenseIds: number[];
  standalonePaymentIds: number[];
  standaloneStockMovementIds: number[];
}

const SEED_NOTE_TAG = '[SEED]';
const secureStoreKey = (companyId: number) => `dev_seed_ids_company_${companyId}`;

async function loadRecord(companyId: number): Promise<SeedRecordIds | null> {
  const raw = await SecureStore.getItemAsync(secureStoreKey(companyId));
  if (!raw) return null;
  try {
    return JSON.parse(raw) as SeedRecordIds;
  } catch {
    return null;
  }
}

async function saveRecord(record: SeedRecordIds): Promise<void> {
  await SecureStore.setItemAsync(secureStoreKey(record.companyId), JSON.stringify(record));
}

async function clearRecord(companyId: number): Promise<void> {
  await SecureStore.deleteItemAsync(secureStoreKey(companyId));
}

/**
 * SQLite foreign keys are never enforced in this app (no PRAGMA foreign_keys), so hard-deleting
 * a seeded item/party the user has since used in a real sale/purchase/challan/stock adjustment
 * would silently orphan that real record instead of failing loudly. Called only AFTER every
 * tracked seed record (sales, purchases, challans, standalone payments/movements) has already
 * been deleted, so anything still referencing the item/party at this point must be real,
 * non-seed data — in which case the item/party is left in place rather than deleted.
 */
async function isItemStillReferenced(itemId: number): Promise<boolean> {
  const [inSale] = await db.select({ id: saleItems.id }).from(saleItems).where(eq(saleItems.itemId, itemId)).limit(1);
  if (inSale) return true;
  const [inPurchase] = await db
    .select({ id: purchaseItems.id })
    .from(purchaseItems)
    .where(eq(purchaseItems.itemId, itemId))
    .limit(1);
  if (inPurchase) return true;
  const [inChallan] = await db
    .select({ id: deliveryChallanItems.id })
    .from(deliveryChallanItems)
    .where(eq(deliveryChallanItems.itemId, itemId))
    .limit(1);
  if (inChallan) return true;
  const [inMovement] = await db
    .select({ id: stockMovements.id })
    .from(stockMovements)
    .where(eq(stockMovements.itemId, itemId))
    .limit(1);
  return Boolean(inMovement);
}

async function isPartyStillReferenced(partyId: number): Promise<boolean> {
  const [inSale] = await db.select({ id: sales.id }).from(sales).where(eq(sales.partyId, partyId)).limit(1);
  if (inSale) return true;
  const [inPurchase] = await db.select({ id: purchases.id }).from(purchases).where(eq(purchases.partyId, partyId)).limit(1);
  if (inPurchase) return true;
  const [inPayment] = await db.select({ id: payments.id }).from(payments).where(eq(payments.partyId, partyId)).limit(1);
  if (inPayment) return true;
  const [inChallan] = await db
    .select({ id: deliveryChallans.id })
    .from(deliveryChallans)
    .where(eq(deliveryChallans.partyId, partyId))
    .limit(1);
  return Boolean(inChallan);
}

async function isCategoryStillReferenced(categoryId: number): Promise<boolean> {
  const [inItem] = await db.select({ id: items.id }).from(items).where(eq(items.categoryId, categoryId)).limit(1);
  return Boolean(inItem);
}

/**
 * Create-or-adopt by exact name, so a seed run that's retried after a partial failure (see the
 * try/catch around seedDemoData below) never creates duplicate categories/items/parties — it
 * just reuses whatever the earlier attempt already made.
 */
async function getOrCreateCategory(companyId: number, name: string) {
  const existing = await categoryService.listCategories(companyId);
  const found = existing.find((c) => c.name === name);
  if (found) return found;
  return categoryService.createCategory(companyId, name);
}

async function getOrCreateItem(companyId: number, input: Parameters<typeof itemService.createItem>[1]) {
  const existing = await itemService.listItems(companyId);
  const found = existing.find((i) => i.name === input.name);
  if (found) return found;
  return itemService.createItem(companyId, input);
}

async function getOrCreateParty(companyId: number, input: Parameters<typeof partyService.createParty>[1]) {
  const existing = await partyService.listParties(companyId);
  const found = existing.find((p) => p.name === input.name);
  if (found) return found;
  return partyService.createParty(companyId, input);
}

export const devSeedService = {
  async hasDemoData(companyId: number): Promise<boolean> {
    const record = await loadRecord(companyId);
    return record != null;
  },

  /**
   * Drives the exact same service layer every screen uses (never writes to the DB directly)
   * so every derived number stays consistent with a real user having entered all of this by
   * hand. Spreads roughly a year of sales/purchases across 12 months so monthly/yearly reports
   * and trends have something real to show, while tracking every created id so removeDemoData
   * can undo precisely this and nothing else.
   */
  async seedDemoData(companyId: number): Promise<SeedSummary> {
    const existing = await loadRecord(companyId);
    if (existing) {
      throw new Error('Demo data already exists for this business. Remove it first before seeding again.');
    }

    const record: SeedRecordIds = {
      companyId,
      categoryIds: [],
      itemIds: [],
      partyIds: [],
      saleIds: [],
      purchaseIds: [],
      challanIds: [],
      expenseIds: [],
      standalonePaymentIds: [],
      standaloneStockMovementIds: [],
    };

    // Wrapped so that ANY failure below — this specific bug or an unforeseen future one —
    // still saves whatever was already created before re-throwing. Without this, a partial
    // failure would leave real records in the database with no tracked id list, making
    // "Remove Demo Data" unable to find them (exactly the bug this fixes).
    try {
    const units = await unitService.listUnits(companyId);
    const pieceUnit = units[0];
    if (!pieceUnit) {
      throw new Error('No unit found for this business — cannot seed items.');
    }

    // Categories
    const catMobiles = await getOrCreateCategory(companyId, 'Mobiles');
    const catAccessories = await getOrCreateCategory(companyId, 'Accessories');
    const catChargers = await getOrCreateCategory(companyId, 'Chargers');
    record.categoryIds.push(catMobiles.id, catAccessories.id, catChargers.id);

    // Items — a deliberate mix: with/without GST & HSN & barcode, normal/low/out-of-stock
    const galaxyA55 = await getOrCreateItem(companyId, {
      name: 'Samsung Galaxy A55',
      categoryId: catMobiles.id,
      purchasePrice: 18000,
      mrp: 24999,
      sellingPrice: 22000,
      primaryUnitId: pieceUnit.id,
      barcode: '8901234500011',
      hsnCode: '8517',
      gstRate: 18,
      lowStockThreshold: 2,
      lowStockAlertEnabled: true,
      location: 'Rack A1',
      openingStock: 5,
    });
    const iphone13 = await getOrCreateItem(companyId, {
      name: 'iPhone 13',
      categoryId: catMobiles.id,
      purchasePrice: 42000,
      mrp: 54999,
      sellingPrice: 52000,
      primaryUnitId: pieceUnit.id,
      barcode: '8901234500028',
      hsnCode: '8517',
      gstRate: 18,
      lowStockThreshold: 1,
      lowStockAlertEnabled: true,
      location: 'Rack A2',
      openingStock: 2,
    });
    const usbCable = await getOrCreateItem(companyId, {
      name: 'USB-C Cable',
      categoryId: catAccessories.id,
      purchasePrice: 50,
      mrp: 150,
      sellingPrice: 120,
      primaryUnitId: pieceUnit.id,
      gstRate: 12,
      lowStockThreshold: 10,
      lowStockAlertEnabled: true,
      location: 'Bin C1',
      openingStock: 30,
    });
    const earbuds = await getOrCreateItem(companyId, {
      name: 'Bluetooth Earbuds',
      categoryId: catAccessories.id,
      purchasePrice: 400,
      mrp: 1200,
      sellingPrice: 999,
      primaryUnitId: pieceUnit.id,
      barcode: '8901234500035',
      gstRate: 18,
      lowStockThreshold: 5,
      lowStockAlertEnabled: true,
      location: 'Bin C2',
      openingStock: 12,
    });
    const phoneCase = await getOrCreateItem(companyId, {
      name: 'Phone Case',
      categoryId: catAccessories.id,
      purchasePrice: 30,
      mrp: 200,
      sellingPrice: 150,
      primaryUnitId: pieceUnit.id,
      lowStockThreshold: 10,
      lowStockAlertEnabled: true,
      location: 'Bin C3',
      openingStock: 25,
    });
    const charger20w = await getOrCreateItem(companyId, {
      name: '20W Fast Charger',
      categoryId: catChargers.id,
      purchasePrice: 250,
      mrp: 999,
      sellingPrice: 699,
      primaryUnitId: pieceUnit.id,
      gstRate: 18,
      lowStockThreshold: 5,
      lowStockAlertEnabled: true,
      location: 'Bin D1',
      openingStock: 15,
    });
    const carCharger = await getOrCreateItem(companyId, {
      name: 'Car Charger',
      categoryId: catChargers.id,
      purchasePrice: 150,
      mrp: 499,
      sellingPrice: 349,
      primaryUnitId: pieceUnit.id,
      gstRate: 18,
      lowStockThreshold: 3,
      lowStockAlertEnabled: true,
      location: 'Bin D2',
      openingStock: 1, // deliberately LOW_STOCK — never touched again below
    });
    const screenProtector = await getOrCreateItem(companyId, {
      name: 'Screen Protector',
      categoryId: catAccessories.id,
      purchasePrice: 20,
      mrp: 199,
      sellingPrice: 99,
      primaryUnitId: pieceUnit.id,
      lowStockThreshold: 5,
      lowStockAlertEnabled: true,
      location: 'Bin C4',
      openingStock: 0, // deliberately OUT_OF_STOCK — never touched again below
    });
    record.itemIds.push(
      galaxyA55.id,
      iphone13.id,
      usbCable.id,
      earbuds.id,
      phoneCase.id,
      charger20w.id,
      carCharger.id,
      screenProtector.id,
    );

    // Parties
    const rahul = await getOrCreateParty(companyId, {
      name: 'Rahul Sharma',
      type: 'customer',
      mobile: '9812345001',
      address: '12 MG Road, Pune',
      openingBalance: 0,
      openingBalanceType: 'receivable',
    });
    const priya = await getOrCreateParty(companyId, {
      name: 'Priya Traders',
      type: 'customer',
      mobile: '9812345002',
      address: '45 Station Road, Pune',
      openingBalance: 500,
      openingBalanceType: 'receivable',
    });
    const supplier = await getOrCreateParty(companyId, {
      name: 'Global Mobile Distributors',
      type: 'supplier',
      mobile: '9812345003',
      address: 'Wholesale Market, Mumbai',
      gstNumber: '27ABCDE1234F1Z5',
      openingBalance: 0,
      openingBalanceType: 'payable',
    });
    const transporter = await getOrCreateParty(companyId, {
      name: 'Sri Transport',
      type: 'transporter',
      mobile: '9812345004',
      openingBalance: 0,
      openingBalanceType: 'receivable',
    });
    record.partyIds.push(rahul.id, priya.id, supplier.id, transporter.id);

    // Everything below is generated as one all-or-nothing block, keyed off whether a
    // [SEED]-tagged purchase already exists for this company. If a previous attempt got this
    // far and then failed partway through (a bug, or the app being killed mid-seed), retrying
    // would otherwise create a second full year of duplicate purchases/sales — so instead, when
    // evidence of a prior run is found, everything taggable is adopted by scanning for the tag
    // rather than regenerated, and only genuinely-missing pieces (e.g. a challan or expenses
    // that never got created before the earlier failure) are created fresh.
    const priorSeedPurchases = (await purchaseService.listPurchases(companyId)).filter((p) =>
      p.notes?.includes(SEED_NOTE_TAG),
    );
    const transactionalPhaseAlreadyRan = priorSeedPurchases.length > 0;

    // Standalone stock adjustments (independent of any purchase/sale)
    if (transactionalPhaseAlreadyRan) {
      const existingMovements = (await stockService.listAllMovements(companyId)).filter(
        (m) => m.referenceType == null && m.reason?.includes(SEED_NOTE_TAG),
      );
      record.standaloneStockMovementIds.push(...existingMovements.map((m) => m.id));
    } else {
      const stockInResult = await stockService.stockIn({
        companyId,
        itemId: phoneCase.id,
        quantity: 10,
        unitPrice: phoneCase.purchasePrice,
        reason: `${SEED_NOTE_TAG} Extra stock received from old inventory count`,
      });
      const stockOutResult = await stockService.stockOut({
        companyId,
        itemId: usbCable.id,
        quantity: 3,
        reason: `${SEED_NOTE_TAG} Damaged in transit`,
      });
      record.standaloneStockMovementIds.push(stockInResult.movement.id, stockOutResult.movement.id);
    }

    // Delivery challan — created here, right after items exist and before anything below can
    // deplete iphone13's stock, so it can never fail with "insufficient stock" on a fresh run.
    // (This is what actually broke the first version of this generator: the challan used to run
    // at the very end, by which point the occasional-phone-sale loop below could already have
    // sold both of iphone13's opening-stock units.) On a *recovery* run — retrying after an
    // earlier attempt already got through the whole year and genuinely sold iphone13 down to 0 —
    // that's no longer possible either, so this checks real current stock and falls back to a
    // high-volume item (always freely restocked, never a plausible out-of-stock candidate)
    // rather than ever repeating the same crash.
    const existingChallans = (await deliveryChallanService.listChallans(companyId)).filter((c) =>
      c.notes?.includes(SEED_NOTE_TAG),
    );
    let usedIphoneForChallan = false;
    if (existingChallans.length > 0) {
      record.challanIds.push(...existingChallans.map((c) => c.id));
    } else {
      const iphoneStock = await stockService.getCurrentStock(iphone13.id);
      usedIphoneForChallan = iphoneStock >= 1;
      const challanItem = usedIphoneForChallan ? iphone13 : usbCable;
      const challan = await deliveryChallanService.createChallan(companyId, {
        partyId: transporter.id,
        items: [{ itemId: challanItem.id, quantity: 1 }],
        notes: `${SEED_NOTE_TAG} Sent for service/replacement`,
      });
      record.challanIds.push(challan.id);
    }

    // Track in-memory running stock for the year-long generator below, seeded from real opening
    // stock, so every generated sale is guaranteed not to exceed what's actually available.
    // iphone13 only starts a unit down if the challan above actually took it from iphone13 —
    // when it fell back to usbCable instead, iphone13's opening stock is untouched. Either way
    // this tracker is only ever consulted below when transactionalPhaseAlreadyRan is false,
    // which is exactly when the challan-fallback branch above cannot have triggered.
    const stockTracker = new Map<number, number>([
      [galaxyA55.id, galaxyA55.openingStock],
      [iphone13.id, iphone13.openingStock - (usedIphoneForChallan ? 1 : 0)],
      [usbCable.id, usbCable.openingStock + 10 - 3],
      [earbuds.id, earbuds.openingStock],
      [phoneCase.id, phoneCase.openingStock + 10],
      [charger20w.id, charger20w.openingStock],
    ]);

    const highVolumeItems = [usbCable, phoneCase, earbuds, charger20w];
    const occasionalItems = [galaxyA55, iphone13];
    const customerCycle: (number | null)[] = [rahul.id, priya.id, null];
    const methodCycle: PaymentMethod[] = ['cash', 'upi', 'bank', 'cash', 'upi'];
    const salesPerMonth = [14, 16, 18, 20, 15, 17, 19, 14, 16, 18, 20, 15];

    if (transactionalPhaseAlreadyRan) {
      record.purchaseIds.push(...priorSeedPurchases.map((p) => p.id));
      const allSales = await saleService.listSales(companyId);
      record.saleIds.push(...allSales.filter((s) => s.notes?.includes(SEED_NOTE_TAG)).map((s) => s.id));
      const allPayments = await partyLedgerService.listPayments(companyId);
      record.standalonePaymentIds.push(
        ...allPayments.filter((p) => p.referenceType == null && p.notes?.includes(SEED_NOTE_TAG)).map((p) => p.id),
      );
    } else {
      // Two hand-picked, clearly-labelled "recent" transactions so Today/This Week views have
      // obvious, easy-to-recognise examples alongside the year of historical spread below.
      const partialSale = await saleService.createSale(companyId, {
        partyId: rahul.id,
        items: [{ itemId: galaxyA55.id, quantity: 1, sellingPriceAtSale: galaxyA55.sellingPrice }],
        tax: 3960,
        receivedAmount: 15000,
        paymentMethod: 'cash',
        notes: `${SEED_NOTE_TAG} Recent partial-payment sale`,
      });
      record.saleIds.push(partialSale.id);
      stockTracker.set(galaxyA55.id, (stockTracker.get(galaxyA55.id) ?? 0) - 1);

      const unpaidSale = await saleService.createSale(companyId, {
        partyId: null,
        items: [{ itemId: earbuds.id, quantity: 1, sellingPriceAtSale: earbuds.sellingPrice }],
        tax: 179.82,
        receivedAmount: 0,
        paymentMethod: 'bank',
        notes: `${SEED_NOTE_TAG} Recent unpaid walk-in sale`,
      });
      record.saleIds.push(unpaidSale.id);
      stockTracker.set(earbuds.id, (stockTracker.get(earbuds.id) ?? 0) - 1);

      // A year of monthly activity: oldest month first, so each month's restock purchase always
      // lands before that month's sales draw the stock back down.
      for (let monthOffset = 11; monthOffset >= 0; monthOffset--) {
        const monthStart = dayjs().subtract(monthOffset, 'month').startOf('month');
        const monthIndex = 11 - monthOffset;

        const restockLines = highVolumeItems.map((item) => ({
          itemId: item.id,
          quantity: 40,
          purchasePriceAtPurchase: item.purchasePrice,
        }));
        const restockSubtotal = restockLines.reduce((sum, line) => sum + line.quantity * line.purchasePriceAtPurchase, 0);
        const restockTax =
          Math.round(
            highVolumeItems.reduce((sum, item) => sum + 40 * item.purchasePrice * ((item.gstRate ?? 0) / 100), 0) * 100,
          ) / 100;
        const restockTotal = restockSubtotal + restockTax;
        const restockPurchase = await purchaseService.createPurchase(companyId, {
          partyId: supplier.id,
          purchaseDate: monthStart.add(1, 'day').toDate(),
          items: restockLines,
          tax: restockTax,
          paidAmount: restockTotal,
          paymentMethod: 'bank',
          notes: `${SEED_NOTE_TAG} Monthly restock`,
        });
        record.purchaseIds.push(restockPurchase.id);
        for (const item of highVolumeItems) {
          stockTracker.set(item.id, (stockTracker.get(item.id) ?? 0) + 40);
        }

        const salesThisMonth = salesPerMonth[monthIndex];
        for (let i = 0; i < salesThisMonth; i++) {
          const item = highVolumeItems[i % highVolumeItems.length];
          const available = stockTracker.get(item.id) ?? 0;
          if (available < 1) continue;
          const quantity = Math.min(2, available);
          const dayOfMonth = 1 + (i % 27);
          const saleDate = monthStart.date(dayOfMonth).toDate();
          const partyId = customerCycle[i % customerCycle.length];
          const method = methodCycle[i % methodCycle.length];
          const lineTotal = quantity * item.sellingPrice;
          const tax = item.gstRate ? Math.round(lineTotal * (item.gstRate / 100) * 100) / 100 : 0;
          const total = lineTotal + tax;
          const paidRatio = i % 5 === 0 ? 0 : i % 5 === 1 ? 0.5 : 1;
          const received = Math.round(total * paidRatio);

          const sale = await saleService.createSale(companyId, {
            partyId,
            invoiceDate: saleDate,
            items: [{ itemId: item.id, quantity, sellingPriceAtSale: item.sellingPrice }],
            tax,
            receivedAmount: received,
            paymentMethod: method,
            notes: SEED_NOTE_TAG,
          });
          record.saleIds.push(sale.id);
          stockTracker.set(item.id, available - quantity);
        }

        // An occasional phone sale — phones are never restocked in this loop, so this naturally
        // tapers off once original opening stock runs out, exactly like a real small shop.
        if (monthIndex % 3 === 0) {
          const phone = occasionalItems[monthIndex % occasionalItems.length];
          const available = stockTracker.get(phone.id) ?? 0;
          if (available >= 1) {
            const phoneTax = phone.gstRate ? Math.round(phone.sellingPrice * (phone.gstRate / 100) * 100) / 100 : 0;
            const phoneSale = await saleService.createSale(companyId, {
              partyId: customerCycle[monthIndex % 2],
              invoiceDate: monthStart.date(10).toDate(),
              items: [{ itemId: phone.id, quantity: 1, sellingPriceAtSale: phone.sellingPrice }],
              tax: phoneTax,
              receivedAmount: phone.sellingPrice + phoneTax,
              paymentMethod: 'bank',
              notes: `${SEED_NOTE_TAG} Occasional phone sale`,
            });
            record.saleIds.push(phoneSale.id);
            stockTracker.set(phone.id, available - 1);
          }
        }
      }

      // Standalone payments (not tied to a specific sale/purchase)
      const paymentIn = await partyLedgerService.recordPayment({
        companyId,
        partyId: priya.id,
        amount: 300,
        paymentType: 'in',
        paymentMethod: 'cash',
        notes: `${SEED_NOTE_TAG} Payment against receivable`,
      });
      const paymentOut = await partyLedgerService.recordPayment({
        companyId,
        partyId: supplier.id,
        amount: 1000,
        paymentType: 'out',
        paymentMethod: 'bank',
        notes: `${SEED_NOTE_TAG} Payment against payable`,
      });
      record.standalonePaymentIds.push(paymentIn.id, paymentOut.id);
    }

    // Expenses — idempotent, same reasoning as the challan above.
    const existingExpenses = (await expenseService.listExpenses(companyId)).filter((e) =>
      e.description?.includes(SEED_NOTE_TAG),
    );
    if (existingExpenses.length > 0) {
      record.expenseIds.push(...existingExpenses.map((e) => e.id));
    } else {
      const rent = await expenseService.createExpense(companyId, {
        category: 'Rent',
        description: `${SEED_NOTE_TAG} Shop rent - monthly`,
        amount: 5000,
        paymentMethod: 'cash',
      });
      const electricity = await expenseService.createExpense(companyId, {
        category: 'Utilities',
        description: `${SEED_NOTE_TAG} Electricity bill`,
        amount: 800,
        paymentMethod: 'upi',
      });
      record.expenseIds.push(rent.id, electricity.id);
    }

    await saveRecord(record);
    } catch (error) {
      const createdAnything =
        record.categoryIds.length > 0 ||
        record.itemIds.length > 0 ||
        record.partyIds.length > 0 ||
        record.saleIds.length > 0 ||
        record.purchaseIds.length > 0 ||
        record.challanIds.length > 0 ||
        record.expenseIds.length > 0 ||
        record.standalonePaymentIds.length > 0 ||
        record.standaloneStockMovementIds.length > 0;
      if (createdAnything) {
        await saveRecord(record);
      }
      throw error;
    }

    return {
      categories: record.categoryIds.length,
      items: record.itemIds.length,
      parties: record.partyIds.length,
      stockAdjustments: record.standaloneStockMovementIds.length,
      purchases: record.purchaseIds.length,
      sales: record.saleIds.length,
      payments: record.standalonePaymentIds.length,
      challans: record.challanIds.length,
      expenses: record.expenseIds.length,
    };
  },

  /**
   * Removes exactly what seedDemoData created for this business, identified by the tracked id
   * list saved at seed time — never touches anything created through normal use of the app,
   * even if it shares a name or id with a seeded record (entityId/referenceId are shared,
   * auto-incrementing columns reused across sales/purchases/parties/etc., so every lookup below
   * is scoped by its type column too, not just the id). Deletes in dependency order (line items
   * and stock movements before their parent documents) so nothing is ever left orphaned. Items,
   * parties and categories are only hard-deleted once nothing else in the database still points
   * at them — if the user has since used a seeded item/party in a real record, it's left in
   * place rather than risking an orphaned reference in that real record (this app never enables
   * SQLite foreign-key enforcement, so such a dangling reference would fail silently, not loudly).
   */
  async removeDemoData(companyId: number): Promise<RemoveSummary> {
    const record = await loadRecord(companyId);
    if (!record) {
      throw new Error('No demo data found for this business.');
    }

    if (record.saleIds.length > 0) {
      await db.delete(saleItems).where(inArray(saleItems.saleId, record.saleIds));
      await db
        .delete(stockMovements)
        .where(and(eq(stockMovements.referenceType, 'sale'), inArray(stockMovements.referenceId, record.saleIds)));
      await db.delete(payments).where(and(eq(payments.referenceType, 'sale'), inArray(payments.referenceId, record.saleIds)));
      await db.delete(activityLogs).where(and(eq(activityLogs.entityType, 'sale'), inArray(activityLogs.entityId, record.saleIds)));
      await db.delete(sales).where(inArray(sales.id, record.saleIds));
    }

    if (record.purchaseIds.length > 0) {
      await db.delete(purchaseItems).where(inArray(purchaseItems.purchaseId, record.purchaseIds));
      await db
        .delete(stockMovements)
        .where(and(eq(stockMovements.referenceType, 'purchase'), inArray(stockMovements.referenceId, record.purchaseIds)));
      await db
        .delete(payments)
        .where(and(eq(payments.referenceType, 'purchase'), inArray(payments.referenceId, record.purchaseIds)));
      await db
        .delete(activityLogs)
        .where(and(eq(activityLogs.entityType, 'purchase'), inArray(activityLogs.entityId, record.purchaseIds)));
      await db.delete(purchases).where(inArray(purchases.id, record.purchaseIds));
    }

    if (record.challanIds.length > 0) {
      await db.delete(deliveryChallanItems).where(inArray(deliveryChallanItems.challanId, record.challanIds));
      await db
        .delete(stockMovements)
        .where(and(eq(stockMovements.referenceType, 'delivery_challan'), inArray(stockMovements.referenceId, record.challanIds)));
      await db
        .delete(activityLogs)
        .where(and(eq(activityLogs.entityType, 'delivery_challan'), inArray(activityLogs.entityId, record.challanIds)));
      await db.delete(deliveryChallans).where(inArray(deliveryChallans.id, record.challanIds));
    }

    if (record.standalonePaymentIds.length > 0) {
      await db.delete(payments).where(inArray(payments.id, record.standalonePaymentIds));
    }

    if (record.standaloneStockMovementIds.length > 0) {
      await db.delete(stockMovements).where(inArray(stockMovements.id, record.standaloneStockMovementIds));
    }

    if (record.expenseIds.length > 0) {
      await db.delete(expenses).where(inArray(expenses.id, record.expenseIds));
    }

    // From here on, every tracked sale/purchase/challan/payment/movement is already gone, so
    // anything still referencing a seeded item/party/category must be a real record the user
    // created since seeding — those are left alone.
    let deletedItems = 0;
    let skippedItems = 0;
    for (const itemId of record.itemIds) {
      if (await isItemStillReferenced(itemId)) {
        skippedItems += 1;
        continue;
      }
      await db.delete(activityLogs).where(and(eq(activityLogs.entityType, 'item'), eq(activityLogs.entityId, itemId)));
      await db.delete(items).where(eq(items.id, itemId));
      deletedItems += 1;
    }

    let deletedParties = 0;
    let skippedParties = 0;
    for (const partyId of record.partyIds) {
      if (await isPartyStillReferenced(partyId)) {
        skippedParties += 1;
        continue;
      }
      await db.delete(activityLogs).where(and(eq(activityLogs.entityType, 'party'), eq(activityLogs.entityId, partyId)));
      await db.delete(parties).where(eq(parties.id, partyId));
      deletedParties += 1;
    }

    let deletedCategories = 0;
    for (const categoryId of record.categoryIds) {
      if (await isCategoryStillReferenced(categoryId)) continue;
      await categoryRepository.remove(categoryId);
      deletedCategories += 1;
    }

    await clearRecord(companyId);

    return {
      categories: deletedCategories,
      items: deletedItems,
      parties: deletedParties,
      stockAdjustments: record.standaloneStockMovementIds.length,
      purchases: record.purchaseIds.length,
      sales: record.saleIds.length,
      payments: record.standalonePaymentIds.length,
      challans: record.challanIds.length,
      expenses: record.expenseIds.length,
      skippedItems,
      skippedParties,
    };
  },
};
