export type PaymentStatus = 'Paid' | 'Partially Paid' | 'Unpaid';

/** Pure derivation from a document's own paid/due amounts — never re-sums line items. */
export function getPaymentStatus(paidAmount: number, dueAmount: number): PaymentStatus {
  if (dueAmount <= 0) return 'Paid';
  if (paidAmount <= 0) return 'Unpaid';
  return 'Partially Paid';
}
