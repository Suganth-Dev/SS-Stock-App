import { signedOpening, signedPayment, signedPurchase, signedSale } from '../partyLedgerMath';

describe('signedOpening', () => {
  it('is positive (receivable) when the party owed the business at signup', () => {
    expect(signedOpening({ openingBalance: 500, openingBalanceType: 'receivable' })).toBe(500);
  });

  it('is negative (payable) when the business owed the party at signup', () => {
    expect(signedOpening({ openingBalance: 500, openingBalanceType: 'payable' })).toBe(-500);
  });

  it('is zero when there is no opening balance type', () => {
    expect(signedOpening({ openingBalance: 0, openingBalanceType: null })).toBe(0);
  });
});

describe('signedPayment', () => {
  it('reduces the balance when money comes in', () => {
    expect(signedPayment({ amount: 300, paymentType: 'in' })).toBe(-300);
  });

  it('increases the balance when money goes out', () => {
    expect(signedPayment({ amount: 300, paymentType: 'out' })).toBe(300);
  });
});

describe('signedPurchase / signedSale', () => {
  it('a purchase increases what the business owes the party', () => {
    expect(signedPurchase({ total: 1000 })).toBe(-1000);
  });

  it('a sale increases what the party owes the business', () => {
    expect(signedSale({ total: 1000 })).toBe(1000);
  });
});

describe('end-to-end ledger scenarios', () => {
  it('nets to zero for a fully paid sale', () => {
    const sale = { total: 1000 };
    const payment = { amount: 1000, paymentType: 'in' as const };
    expect(signedSale(sale) + signedPayment(payment)).toBe(0);
  });

  it('leaves the unpaid portion as receivable for a partially paid sale', () => {
    const sale = { total: 1000 };
    const payment = { amount: 400, paymentType: 'in' as const };
    expect(signedSale(sale) + signedPayment(payment)).toBe(600);
  });

  it('voiding a fully paid sale nets to zero: the sale drops out, and the reversal payment cancels the original', () => {
    const originalPayment = { amount: 1000, paymentType: 'in' as const };
    const reversalPayment = { amount: 1000, paymentType: 'out' as const };
    // The voided sale itself contributes 0 (callers filter status !== 'ACTIVE' out entirely).
    const total = signedPayment(originalPayment) + signedPayment(reversalPayment);
    expect(total).toBe(0);
  });

  it('voiding a partially paid sale also nets to zero', () => {
    const originalPayment = { amount: 400, paymentType: 'in' as const };
    const reversalPayment = { amount: 400, paymentType: 'out' as const };
    expect(signedPayment(originalPayment) + signedPayment(reversalPayment)).toBe(0);
  });

  it('a purchase paid in full nets to zero the same way a sale does', () => {
    const purchase = { total: 800 };
    const payment = { amount: 800, paymentType: 'out' as const };
    expect(signedPurchase(purchase) + signedPayment(payment)).toBe(0);
  });
});
