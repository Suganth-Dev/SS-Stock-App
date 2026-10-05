import { expenseRepository, type Expense } from '../db/repositories/expenseRepository';
import type { PaymentMethod } from '../db/schema';

export interface CreateExpenseInput {
  category?: string | null;
  description?: string | null;
  amount: number;
  paymentMethod?: PaymentMethod | null;
  expenseDate?: Date;
  notes?: string | null;
}

export const expenseService = {
  async listExpenses(companyId: number): Promise<Expense[]> {
    return expenseRepository.listByCompany(companyId);
  },

  async createExpense(companyId: number, input: CreateExpenseInput): Promise<Expense> {
    if (!Number.isFinite(input.amount) || input.amount <= 0) {
      throw new Error('Amount must be greater than 0');
    }
    return expenseRepository.create({
      companyId,
      category: input.category?.trim() || null,
      description: input.description?.trim() || null,
      amount: input.amount,
      paymentMethod: input.paymentMethod ?? null,
      expenseDate: input.expenseDate ?? new Date(),
      notes: input.notes?.trim() || null,
    });
  },

  async deleteExpense(id: number): Promise<void> {
    await expenseRepository.remove(id);
  },
};
