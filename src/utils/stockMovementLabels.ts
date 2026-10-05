import type { StockMovementType } from '../db/schema';

export const MOVEMENT_TYPE_LABELS: Record<StockMovementType, string> = {
  OPENING: 'Opening Stock',
  PURCHASE: 'Purchase',
  PURCHASE_RETURN: 'Purchase Return',
  SALE: 'Sale',
  SALE_RETURN: 'Sale Return',
  ADJUSTMENT_IN: 'Stock In',
  ADJUSTMENT_OUT: 'Stock Out',
  EDIT_DELTA: 'Adjustment',
  CHALLAN_OUT: 'Delivery Challan',
};
