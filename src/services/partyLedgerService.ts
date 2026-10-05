import { paymentRepository, type Payment } from '../db/repositories/paymentRepository';
import { partyRepository } from '../db/repositories/partyRepository';
import { purchaseRepository } from '../db/repositories/purchaseRepository';
import { saleRepository } from '../db/repositories/saleRepository';
import { activityService } from './activityService';
import type { PaymentMethod } from '../db/schema';
import { signedOpening, signedPayment, signedPurchase, signedSale } from '../utils/partyLedgerMath';
import { assertBelongsToCompany } from '../utils/companyGuard';

export interface LedgerEntry {
  id: string;
  date: Date;
  label: string;
  /** Signed delta: positive means the party owes more, negative means they owe less. */
  amount: number;
  balanceAfter: number;
  kind: 'opening' | 'payment_in' | 'payment_out' | 'purchase' | 'sale';
  /** Voided payments still show in the ledger (never hidden) but never affect the running balance. */
  voided?: boolean;
}

export interface RecordPaymentInput {
  companyId: number;
  partyId: number;
  amount: number;
  paymentType: 'in' | 'out';
  paymentMethod: PaymentMethod;
  notes?: string | null;
  paymentDate?: Date;
}

export const partyLedgerService = {
  async getBalance(partyId: number): Promise<number> {
    const party = await partyRepository.getById(partyId);
    if (!party) return 0;
    const [payments, purchases, sales] = await Promise.all([
      paymentRepository.listByParty(partyId),
      purchaseRepository.listByParty(partyId),
      saleRepository.listByParty(partyId),
    ]);
    let balance = signedOpening(party);
    balance += payments.filter((p) => p.status === 'ACTIVE').reduce((total, payment) => total + signedPayment(payment), 0);
    balance += purchases.filter((p) => p.status === 'ACTIVE').reduce((total, purchase) => total + signedPurchase(purchase), 0);
    balance += sales.filter((s) => s.status === 'ACTIVE').reduce((total, sale) => total + signedSale(sale), 0);
    return balance;
  },

  async getLedger(partyId: number): Promise<{ balance: number; entries: LedgerEntry[] }> {
    const party = await partyRepository.getById(partyId);
    if (!party) return { balance: 0, entries: [] };

    const [payments, purchases, sales] = await Promise.all([
      paymentRepository.listByParty(partyId),
      purchaseRepository.listByParty(partyId),
      saleRepository.listByParty(partyId),
    ]);

    const chronological = [
      ...payments.map((payment) => ({
        date: payment.paymentDate,
        label: payment.paymentType === 'in' ? 'Payment Received' : 'Payment Paid',
        amount: signedPayment(payment),
        id: `payment-${payment.id}`,
        kind: (payment.paymentType === 'in' ? 'payment_in' : 'payment_out') as LedgerEntry['kind'],
        voided: payment.status === 'VOID',
      })),
      ...purchases
        .filter((purchase) => purchase.status === 'ACTIVE')
        .map((purchase) => ({
          date: purchase.purchaseDate,
          label: `Purchase ${purchase.purchaseNumber}`,
          amount: signedPurchase(purchase),
          id: `purchase-${purchase.id}`,
          kind: 'purchase' as LedgerEntry['kind'],
          voided: false,
        })),
      ...sales
        .filter((sale) => sale.status === 'ACTIVE')
        .map((sale) => ({
          date: sale.invoiceDate,
          label: `Sale ${sale.invoiceNumber}`,
          amount: signedSale(sale),
          id: `sale-${sale.id}`,
          kind: 'sale' as LedgerEntry['kind'],
          voided: false,
        })),
    ].sort((a, b) => a.date.getTime() - b.date.getTime());

    let running = signedOpening(party);
    const entries: LedgerEntry[] = [
      {
        id: 'opening',
        date: party.createdAt,
        label: 'Opening Balance',
        amount: running,
        balanceAfter: running,
        kind: 'opening',
      },
    ];

    for (const entry of chronological) {
      if (!entry.voided) {
        running += entry.amount;
      }
      entries.push({ ...entry, balanceAfter: running });
    }

    return { balance: running, entries: entries.reverse() };
  },

  async recordPayment(input: RecordPaymentInput): Promise<Payment> {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error('Amount must be greater than 0');
    }
    const party = await partyRepository.getById(input.partyId);
    assertBelongsToCompany(party, input.companyId, 'Party');
    const payment = await paymentRepository.create({
      companyId: input.companyId,
      partyId: input.partyId,
      referenceType: null,
      referenceId: null,
      amount: input.amount,
      paymentType: input.paymentType,
      paymentMethod: input.paymentMethod,
      notes: input.notes ?? null,
      paymentDate: input.paymentDate ?? new Date(),
    });
    await activityService.log({
      companyId: input.companyId,
      entityType: 'party',
      entityId: input.partyId,
      action: 'payment_recorded',
      description: `${party?.name ?? 'Party'} — payment ${input.paymentType === 'in' ? 'received' : 'paid'}: ₹${input.amount.toFixed(2)} (${input.paymentMethod})`,
    });
    return payment;
  },

  async listPayments(companyId: number): Promise<Payment[]> {
    return paymentRepository.listByCompany(companyId);
  },

  async getPayment(id: number): Promise<Payment | undefined> {
    return paymentRepository.getById(id);
  },

  /** Void-never-delete, same integrity guarantee sales/purchases already have — a mistaken
   *  payment stays in the record with a reason, excluded from every balance/ledger sum. */
  async voidPayment(id: number, reason: string): Promise<void> {
    const payment = await paymentRepository.getById(id);
    if (!payment) {
      throw new Error('Payment not found');
    }
    if (payment.status === 'VOID') {
      throw new Error('This payment is already voided');
    }
    await paymentRepository.void(id, reason);

    // A walk-in sale/purchase payment has no party to attribute the log entry to — log it
    // against the sale/purchase it belongs to instead, so the NOT NULL entityId is always valid.
    if (payment.partyId != null) {
      const party = await partyRepository.getById(payment.partyId);
      await activityService.log({
        companyId: payment.companyId,
        entityType: 'party',
        entityId: payment.partyId,
        action: 'payment_voided',
        description: `${party?.name ?? 'Party'} — payment of ₹${payment.amount.toFixed(2)} voided: ${reason}`,
      });
    } else if (payment.referenceType === 'sale' && payment.referenceId != null) {
      await activityService.log({
        companyId: payment.companyId,
        entityType: 'sale',
        entityId: payment.referenceId,
        action: 'payment_voided',
        description: `Walk-in payment of ₹${payment.amount.toFixed(2)} voided: ${reason}`,
      });
    } else if (payment.referenceType === 'purchase' && payment.referenceId != null) {
      await activityService.log({
        companyId: payment.companyId,
        entityType: 'purchase',
        entityId: payment.referenceId,
        action: 'payment_voided',
        description: `Payment of ₹${payment.amount.toFixed(2)} voided: ${reason}`,
      });
    }
  },

  async getCompanyBalanceOverview(companyId: number): Promise<{ totalReceivable: number; totalPayable: number }> {
    const partyList = await partyRepository.listByCompany(companyId);
    const balances = await Promise.all(partyList.map((party) => partyLedgerService.getBalance(party.id)));
    let totalReceivable = 0;
    let totalPayable = 0;
    for (const balance of balances) {
      if (balance > 0) totalReceivable += balance;
      else totalPayable += -balance;
    }
    return { totalReceivable, totalPayable };
  },
};
