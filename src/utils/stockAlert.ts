import type { StockAlertState } from '../db/schema';

export function computeStockAlertState(quantity: number, threshold: number): StockAlertState {
  if (quantity <= 0) return 'OUT_OF_STOCK';
  if (quantity <= threshold) return 'LOW_STOCK';
  return 'NORMAL';
}
