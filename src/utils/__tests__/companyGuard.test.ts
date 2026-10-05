import { assertBelongsToCompany } from '../companyGuard';

describe('assertBelongsToCompany', () => {
  it('does not throw when the record belongs to the expected company', () => {
    expect(() => assertBelongsToCompany({ companyId: 1 }, 1, 'Customer')).not.toThrow();
  });

  it('throws when the record belongs to a different company', () => {
    expect(() => assertBelongsToCompany({ companyId: 2 }, 1, 'Customer')).toThrow('Customer belongs to a different business.');
  });

  it('throws a not-found error when the record is null', () => {
    expect(() => assertBelongsToCompany(null, 1, 'Item')).toThrow('Item not found.');
  });

  it('throws a not-found error when the record is undefined', () => {
    expect(() => assertBelongsToCompany(undefined, 1, 'Category')).toThrow('Category not found.');
  });
});
