import { companyRepository } from '../db/repositories/companyRepository';
import { partyLedgerService } from './partyLedgerService';
import type { PaymentMethod } from '../db/schema';

export interface AccountBalances {
  cash: number;
  bank: number;
  upi: number;
  other: number;
}

/** 'card' has no dedicated opening balance/bucket — it folds into 'other'. */
export function bucketFor(method: PaymentMethod): keyof AccountBalances {
  if (method === 'cash') return 'cash';
  if (method === 'bank') return 'bank';
  if (method === 'upi') return 'upi';
  return 'other';
}

export const accountService = {
  async getBalances(companyId: number): Promise<AccountBalances> {
    const company = await companyRepository.getById(companyId);
    const balances: AccountBalances = {
      cash: company?.cashOpeningBalance ?? 0,
      bank: company?.bankOpeningBalance ?? 0,
      upi: company?.upiOpeningBalance ?? 0,
      other: company?.otherOpeningBalance ?? 0,
    };

    const payments = await partyLedgerService.listPayments(companyId);
    for (const payment of payments) {
      if (payment.status === 'VOID') continue;
      const bucket = bucketFor(payment.paymentMethod);
      balances[bucket] += payment.paymentType === 'in' ? payment.amount : -payment.amount;
    }

    return balances;
  },
};
