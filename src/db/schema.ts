import { sql } from 'drizzle-orm';
import { integer, real, sqliteTable, text } from 'drizzle-orm/sqlite-core';

const timestamps = {
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
  updatedAt: integer('updated_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
};

export const paymentMethods = ['cash', 'bank', 'upi', 'card', 'other'] as const;
export type PaymentMethod = (typeof paymentMethods)[number];

export const companies = sqliteTable('companies', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  name: text('name').notNull(),
  businessType: text('business_type'),
  phone: text('phone'),
  email: text('email'),
  address: text('address'),
  gstNumber: text('gst_number'),
  logoUri: text('logo_uri'),
  currency: text('currency').notNull().default('INR'),
  financialYearStartMonth: integer('financial_year_start_month').notNull().default(4),
  invoicePrefix: text('invoice_prefix').notNull().default('INV'),
  invoiceNextNumber: integer('invoice_next_number').notNull().default(1),
  invoiceShowGst: integer('invoice_show_gst', { mode: 'boolean' }).notNull().default(true),
  invoiceShowHsn: integer('invoice_show_hsn', { mode: 'boolean' }).notNull().default(true),
  invoiceShowMrp: integer('invoice_show_mrp', { mode: 'boolean' }).notNull().default(false),
  invoiceShowCustomerAddress: integer('invoice_show_customer_address', { mode: 'boolean' }).notNull().default(true),
  invoiceShowSignature: integer('invoice_show_signature', { mode: 'boolean' }).notNull().default(true),
  invoiceFooterMessage: text('invoice_footer_message').notNull().default('Thank You For Your Business!'),
  challanPrefix: text('challan_prefix').notNull().default('DC'),
  challanNextNumber: integer('challan_next_number').notNull().default(1),
  defaultGstRate: real('default_gst_rate'),
  thermalPrinterId: text('thermal_printer_id'),
  thermalPrinterName: text('thermal_printer_name'),
  defaultLowStockThreshold: integer('default_low_stock_threshold').notNull().default(2),
  lowStockAlertsEnabled: integer('low_stock_alerts_enabled', { mode: 'boolean' }).notNull().default(true),
  outOfStockAlertsEnabled: integer('out_of_stock_alerts_enabled', { mode: 'boolean' }).notNull().default(true),
  notificationSoundEnabled: integer('notification_sound_enabled', { mode: 'boolean' }).notNull().default(true),
  notificationVibrationEnabled: integer('notification_vibration_enabled', { mode: 'boolean' }).notNull().default(true),
  cashOpeningBalance: real('cash_opening_balance').notNull().default(0),
  bankOpeningBalance: real('bank_opening_balance').notNull().default(0),
  upiOpeningBalance: real('upi_opening_balance').notNull().default(0),
  otherOpeningBalance: real('other_opening_balance').notNull().default(0),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  ...timestamps,
});

export const categories = sqliteTable('categories', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  name: text('name').notNull(),
  ...timestamps,
});

export const units = sqliteTable('units', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  name: text('name').notNull(),
  symbol: text('symbol'),
  isCustom: integer('is_custom', { mode: 'boolean' }).notNull().default(false),
  ...timestamps,
});

export const stockAlertStates = ['NORMAL', 'LOW_STOCK', 'OUT_OF_STOCK'] as const;
export type StockAlertState = (typeof stockAlertStates)[number];

export const items = sqliteTable('items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  categoryId: integer('category_id').references(() => categories.id),
  name: text('name').notNull(),
  imageUri: text('image_uri'),
  purchasePrice: real('purchase_price').notNull().default(0),
  mrp: real('mrp'),
  sellingPrice: real('selling_price').notNull().default(0),
  primaryUnitId: integer('primary_unit_id').references(() => units.id),
  secondaryUnitId: integer('secondary_unit_id').references(() => units.id),
  secondaryUnitConversion: real('secondary_unit_conversion'),
  barcode: text('barcode'),
  hsnCode: text('hsn_code'),
  gstRate: real('gst_rate'),
  lowStockThreshold: integer('low_stock_threshold').notNull().default(2),
  lowStockAlertEnabled: integer('low_stock_alert_enabled', { mode: 'boolean' }).notNull().default(true),
  stockAlertState: text('stock_alert_state', { enum: stockAlertStates }).notNull().default('NORMAL'),
  openingStock: real('opening_stock').notNull().default(0),
  location: text('location'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  ...timestamps,
});

export const partyTypes = ['customer', 'supplier', 'both', 'transporter'] as const;
export type PartyType = (typeof partyTypes)[number];

export const balanceTypes = ['receivable', 'payable'] as const;
export type BalanceType = (typeof balanceTypes)[number];

export const parties = sqliteTable('parties', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  name: text('name').notNull(),
  type: text('type', { enum: partyTypes }).notNull(),
  mobile: text('mobile'),
  address: text('address'),
  gstNumber: text('gst_number'),
  openingBalance: real('opening_balance').notNull().default(0),
  openingBalanceType: text('opening_balance_type', { enum: balanceTypes }),
  creditLimit: real('credit_limit'),
  isActive: integer('is_active', { mode: 'boolean' }).notNull().default(true),
  ...timestamps,
});

export const stockMovementTypes = [
  'OPENING',
  'PURCHASE',
  'PURCHASE_RETURN',
  'SALE',
  'SALE_RETURN',
  'ADJUSTMENT_IN',
  'ADJUSTMENT_OUT',
  'EDIT_DELTA',
  'CHALLAN_OUT',
] as const;
export type StockMovementType = (typeof stockMovementTypes)[number];

export const stockMovements = sqliteTable('stock_movements', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  itemId: integer('item_id')
    .notNull()
    .references(() => items.id),
  type: text('type', { enum: stockMovementTypes }).notNull(),
  quantity: real('quantity').notNull(),
  unitPriceAtMovement: real('unit_price_at_movement'),
  referenceType: text('reference_type'),
  referenceId: integer('reference_id'),
  reason: text('reason'),
  batchNumber: text('batch_number'),
  expiryDate: integer('expiry_date', { mode: 'timestamp' }),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const recordStatuses = ['ACTIVE', 'VOID'] as const;
export type RecordStatus = (typeof recordStatuses)[number];

export const sales = sqliteTable('sales', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  partyId: integer('party_id').references(() => parties.id),
  invoiceNumber: text('invoice_number').notNull(),
  invoiceDate: integer('invoice_date', { mode: 'timestamp' }).notNull(),
  subtotal: real('subtotal').notNull().default(0),
  discount: real('discount').notNull().default(0),
  tax: real('tax').notNull().default(0),
  total: real('total').notNull().default(0),
  receivedAmount: real('received_amount').notNull().default(0),
  dueAmount: real('due_amount').notNull().default(0),
  paymentMethod: text('payment_method', { enum: paymentMethods }).notNull().default('cash'),
  notes: text('notes'),
  status: text('status', { enum: recordStatuses }).notNull().default('ACTIVE'),
  voidReason: text('void_reason'),
  ...timestamps,
});

export const saleItems = sqliteTable('sale_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  saleId: integer('sale_id')
    .notNull()
    .references(() => sales.id),
  itemId: integer('item_id')
    .notNull()
    .references(() => items.id),
  quantity: real('quantity').notNull(),
  unit: text('unit'),
  sellingPriceAtSale: real('selling_price_at_sale').notNull(),
  purchaseCostAtSale: real('purchase_cost_at_sale').notNull(),
  discount: real('discount').notNull().default(0),
  tax: real('tax').notNull().default(0),
  total: real('total').notNull(),
});

export const purchases = sqliteTable('purchases', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  partyId: integer('party_id').references(() => parties.id),
  purchaseNumber: text('purchase_number').notNull(),
  purchaseDate: integer('purchase_date', { mode: 'timestamp' }).notNull(),
  subtotal: real('subtotal').notNull().default(0),
  discount: real('discount').notNull().default(0),
  tax: real('tax').notNull().default(0),
  total: real('total').notNull().default(0),
  paidAmount: real('paid_amount').notNull().default(0),
  dueAmount: real('due_amount').notNull().default(0),
  paymentMethod: text('payment_method', { enum: paymentMethods }).notNull().default('cash'),
  notes: text('notes'),
  status: text('status', { enum: recordStatuses }).notNull().default('ACTIVE'),
  voidReason: text('void_reason'),
  ...timestamps,
});

export const purchaseItems = sqliteTable('purchase_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  purchaseId: integer('purchase_id')
    .notNull()
    .references(() => purchases.id),
  itemId: integer('item_id')
    .notNull()
    .references(() => items.id),
  quantity: real('quantity').notNull(),
  unit: text('unit'),
  purchasePriceAtPurchase: real('purchase_price_at_purchase').notNull(),
  mrp: real('mrp'),
  total: real('total').notNull(),
});

export const deliveryChallans = sqliteTable('delivery_challans', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  partyId: integer('party_id').references(() => parties.id),
  challanNumber: text('challan_number').notNull(),
  challanDate: integer('challan_date', { mode: 'timestamp' }).notNull(),
  notes: text('notes'),
  status: text('status', { enum: recordStatuses }).notNull().default('ACTIVE'),
  voidReason: text('void_reason'),
  ...timestamps,
});

export const deliveryChallanItems = sqliteTable('delivery_challan_items', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  challanId: integer('challan_id')
    .notNull()
    .references(() => deliveryChallans.id),
  itemId: integer('item_id')
    .notNull()
    .references(() => items.id),
  quantity: real('quantity').notNull(),
  unit: text('unit'),
});

export const paymentTypes = ['in', 'out'] as const;
export type PaymentType = (typeof paymentTypes)[number];

export const payments = sqliteTable('payments', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  partyId: integer('party_id').references(() => parties.id),
  referenceType: text('reference_type'),
  referenceId: integer('reference_id'),
  amount: real('amount').notNull(),
  paymentType: text('payment_type', { enum: paymentTypes }).notNull(),
  paymentMethod: text('payment_method', { enum: paymentMethods }).notNull(),
  notes: text('notes'),
  paymentDate: integer('payment_date', { mode: 'timestamp' }).notNull(),
  status: text('status', { enum: recordStatuses }).notNull().default('ACTIVE'),
  voidReason: text('void_reason'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const expenses = sqliteTable('expenses', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  category: text('category'),
  description: text('description'),
  amount: real('amount').notNull(),
  paymentMethod: text('payment_method', { enum: paymentMethods }),
  expenseDate: integer('expense_date', { mode: 'timestamp' }).notNull(),
  notes: text('notes'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const notificationTypes = ['LOW_STOCK', 'OUT_OF_STOCK'] as const;
export type NotificationType = (typeof notificationTypes)[number];

export const notifications = sqliteTable('notifications', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  itemId: integer('item_id').references(() => items.id),
  type: text('type', { enum: notificationTypes }).notNull(),
  title: text('title').notNull(),
  message: text('message').notNull(),
  isRead: integer('is_read', { mode: 'boolean' }).notNull().default(false),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
});

export const activityEntityTypes = ['item', 'sale', 'purchase', 'party', 'stock', 'delivery_challan'] as const;
export type ActivityEntityType = (typeof activityEntityTypes)[number];

export const activityLogs = sqliteTable('activity_logs', {
  id: integer('id').primaryKey({ autoIncrement: true }),
  companyId: integer('company_id')
    .notNull()
    .references(() => companies.id),
  entityType: text('entity_type', { enum: activityEntityTypes }).notNull(),
  entityId: integer('entity_id').notNull(),
  action: text('action').notNull(),
  fieldChanged: text('field_changed'),
  oldValue: text('old_value'),
  newValue: text('new_value'),
  description: text('description'),
  createdAt: integer('created_at', { mode: 'timestamp' })
    .notNull()
    .default(sql`(unixepoch())`),
});
