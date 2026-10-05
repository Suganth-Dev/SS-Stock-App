/**
 * Balance convention: positive = the party owes the business (receivable),
 * negative = the business owes the party (payable). A purchase increases what the
 * business owes the party (-= total); a sale mirrors this with += total. Voided
 * purchases/sales are excluded entirely by callers, and voiding also inserts an
 * offsetting payment entry, so both sides of a voided transaction net back out to
 * zero once summed.
 */
export function signedOpening(party: { openingBalance: number; openingBalanceType: 'receivable' | 'payable' | null }): number {
  if (!party.openingBalanceType) return 0;
  return party.openingBalanceType === 'receivable' ? party.openingBalance : -party.openingBalance;
}

export function signedPayment(payment: { amount: number; paymentType: 'in' | 'out' }): number {
  // 'in' = the business received money, so whatever the party owed decreases (or what
  // the business owes increases); 'out' is the mirror image.
  return payment.paymentType === 'in' ? -payment.amount : payment.amount;
}

export function signedPurchase(purchase: { total: number }): number {
  return -purchase.total;
}

export function signedSale(sale: { total: number }): number {
  return sale.total;
}
