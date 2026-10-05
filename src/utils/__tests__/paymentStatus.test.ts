import { getPaymentStatus } from '../paymentStatus';

describe('getPaymentStatus', () => {
  it('is Paid when nothing is due, regardless of amount paid', () => {
    expect(getPaymentStatus(1000, 0)).toBe('Paid');
    expect(getPaymentStatus(1000, -50)).toBe('Paid');
  });

  it('is Unpaid when nothing has been paid yet', () => {
    expect(getPaymentStatus(0, 1000)).toBe('Unpaid');
  });

  it('is Partially Paid when some amount is paid but a balance remains', () => {
    expect(getPaymentStatus(400, 600)).toBe('Partially Paid');
  });
});
