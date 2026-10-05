import { computeStockAlertState } from '../stockAlert';

describe('computeStockAlertState', () => {
  const threshold = 2;

  it('is NORMAL above the threshold', () => {
    expect(computeStockAlertState(9, threshold)).toBe('NORMAL');
    expect(computeStockAlertState(10, threshold)).toBe('NORMAL');
  });

  it('is LOW_STOCK at or below the threshold but above zero', () => {
    expect(computeStockAlertState(2, threshold)).toBe('LOW_STOCK');
    expect(computeStockAlertState(1, threshold)).toBe('LOW_STOCK');
  });

  it('is OUT_OF_STOCK at zero or below', () => {
    expect(computeStockAlertState(0, threshold)).toBe('OUT_OF_STOCK');
    expect(computeStockAlertState(-1, threshold)).toBe('OUT_OF_STOCK');
  });

  it('can drop straight from NORMAL to OUT_OF_STOCK, skipping LOW_STOCK, in one movement', () => {
    expect(computeStockAlertState(5, threshold)).toBe('NORMAL');
    expect(computeStockAlertState(0, threshold)).toBe('OUT_OF_STOCK');
  });
});

/**
 * Mirrors the transition-dedup rule in stockService.recordMovementSync: a notification only
 * fires when the newly computed state differs from the item's last stored state, and never for
 * a transition back to NORMAL. This matches the exact 7-step matrix from the project plan.
 */
function nextNotifiedState(previousState: string, quantity: number, threshold: number): string | null {
  const newState = computeStockAlertState(quantity, threshold);
  if (newState === previousState) return null;
  if (newState === 'NORMAL') return null;
  return newState;
}

describe('low-stock notification dedup matrix', () => {
  const threshold = 2;

  it('10 -> 9 (NORMAL -> NORMAL): no notification', () => {
    expect(nextNotifiedState('NORMAL', 9, threshold)).toBeNull();
  });

  it('3 -> 2 (NORMAL -> LOW_STOCK): one LOW_STOCK notification', () => {
    expect(nextNotifiedState('NORMAL', 2, threshold)).toBe('LOW_STOCK');
  });

  it('2 -> 1 (LOW_STOCK -> LOW_STOCK): no duplicate', () => {
    expect(nextNotifiedState('LOW_STOCK', 1, threshold)).toBeNull();
  });

  it('1 -> 0 (LOW_STOCK -> OUT_OF_STOCK): one OUT_OF_STOCK notification', () => {
    expect(nextNotifiedState('LOW_STOCK', 0, threshold)).toBe('OUT_OF_STOCK');
  });

  it('0 -> 10 (OUT_OF_STOCK -> NORMAL via restock): no notification, state resets silently', () => {
    expect(nextNotifiedState('OUT_OF_STOCK', 10, threshold)).toBeNull();
    expect(computeStockAlertState(10, threshold)).toBe('NORMAL');
  });

  it('10 -> 2 again after a reset: a fresh LOW_STOCK notification fires', () => {
    expect(nextNotifiedState('NORMAL', 2, threshold)).toBe('LOW_STOCK');
  });

  it('5 -> 0 directly (NORMAL -> OUT_OF_STOCK, skipping LOW_STOCK): exactly one notification', () => {
    expect(nextNotifiedState('NORMAL', 0, threshold)).toBe('OUT_OF_STOCK');
  });
});
