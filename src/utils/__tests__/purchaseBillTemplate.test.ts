import { buildPurchaseBillHtml, type PurchaseBillData, type PurchaseBillLineData } from '../purchaseBillTemplate';

function baseLine(overrides: Partial<PurchaseBillLineData> = {}): PurchaseBillLineData {
  return {
    itemName: 'Sample Item',
    quantity: 2,
    unitLabel: 'Piece',
    price: 100,
    amount: 200,
    hsnCode: '8517',
    gstRate: 18,
    mrp: 150,
    ...overrides,
  };
}

function baseData(overrides: Partial<PurchaseBillData> = {}): PurchaseBillData {
  return {
    companyId: 1,
    companyName: 'SS Mobiles',
    companyAddress: '123 Market Street',
    companyPhone: '9999999999',
    companyGstNumber: '27ABCDE1234F1Z5',
    companyLogoUri: 'file:///logo.jpg',
    purchaseNumber: 'PUR-1',
    purchaseDate: new Date('2026-01-15'),
    supplierName: 'Acme Distributors',
    supplierAddress: '456 Industrial Area',
    supplierGstNumber: '29XYZAB5678C1Z3',
    supplierPhone: '8888888888',
    lines: [baseLine()],
    subtotal: 200,
    discount: 0,
    tax: 36,
    total: 236,
    paidAmount: 236,
    dueAmount: 0,
    paymentMethod: 'cash',
    notes: null,
    showGst: true,
    showHsn: true,
    showMrp: true,
    showSupplierAddress: true,
    ...overrides,
  };
}

describe('buildPurchaseBillHtml', () => {
  it('renders a fully-paid GST purchase with all fields present', () => {
    const html = buildPurchaseBillHtml(baseData());
    expect(html).toContain('SS Mobiles');
    expect(html).toContain('Acme Distributors');
    expect(html).toContain('PUR-1');
    expect(html).toContain('27ABCDE1234F1Z5');
    expect(html).toContain('29XYZAB5678C1Z3');
    expect(html).toContain('HSN: 8517');
    expect(html).toContain('MRP: Rs. 150.00');
    expect(html).toContain('Rs. 236.00');
    expect(html).toContain('Paid');
    expect(html).toContain('<img class="logo" src="file:///logo.jpg" />');
  });

  it('never mutates the input data object', () => {
    const data = baseData();
    const snapshot = JSON.parse(JSON.stringify(data));
    buildPurchaseBillHtml(data);
    expect(JSON.parse(JSON.stringify(data))).toEqual(snapshot);
  });

  it('handles no logo without rendering a broken img tag', () => {
    const html = buildPurchaseBillHtml(baseData({ companyLogoUri: null }));
    expect(html).not.toContain('<img');
  });

  it('handles missing business and supplier GSTIN by omitting the GSTIN lines entirely', () => {
    const html = buildPurchaseBillHtml(baseData({ companyGstNumber: null, supplierGstNumber: null }));
    expect(html).not.toContain('GSTIN:');
  });

  it('hides GST column and GST-related fields when showGst is false, even if data exists', () => {
    const html = buildPurchaseBillHtml(baseData({ showGst: false }));
    expect(html).not.toContain('GSTIN:');
    expect(html).not.toContain('<td style="width:10%">GST</td>');
  });

  it('omits the discount row entirely when discount is zero (does not print "Rs. 0.00" discount)', () => {
    const html = buildPurchaseBillHtml(baseData({ discount: 0 }));
    expect(html).not.toContain('Discount');
  });

  it('shows the discount row when discount is non-zero', () => {
    const html = buildPurchaseBillHtml(baseData({ discount: 50, subtotal: 200, total: 186 }));
    expect(html).toContain('Discount');
    expect(html).toContain('-Rs. 50.00');
  });

  it('handles a non-GST purchase (zero tax) by omitting the GST totals row', () => {
    const html = buildPurchaseBillHtml(baseData({ tax: 0, total: 200 }));
    expect(html.match(/<span>GST<\/span>/g)).toBeNull();
  });

  it('renders Unpaid status when nothing has been paid', () => {
    const html = buildPurchaseBillHtml(baseData({ paidAmount: 0, dueAmount: 236 }));
    expect(html).toContain('Unpaid');
  });

  it('renders Partially Paid status when some but not all is paid', () => {
    const html = buildPurchaseBillHtml(baseData({ paidAmount: 100, dueAmount: 136 }));
    expect(html).toContain('Partially Paid');
  });

  it('escapes HTML-significant characters in free-text fields (no injection into the document)', () => {
    const html = buildPurchaseBillHtml(
      baseData({
        companyName: '<script>alert(1)</script> & Co',
        notes: 'Delivered <urgently> & signed',
      }),
    );
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('&amp; Co');
    expect(html).toContain('&lt;urgently&gt;');
  });

  it('handles very long business, supplier and item names without throwing, and preserves the full text', () => {
    const longName = 'A'.repeat(300);
    const html = buildPurchaseBillHtml(
      baseData({
        companyName: longName,
        supplierName: longName,
        lines: [baseLine({ itemName: longName })],
      }),
    );
    expect(html).toContain(longName);
  });

  it('handles large financial values without losing precision or breaking formatting', () => {
    const html = buildPurchaseBillHtml(
      baseData({ subtotal: 9999999, tax: 1800000, total: 11799999, paidAmount: 11799999, dueAmount: 0 }),
    );
    expect(html).toContain('Rs. 11799999.00');
  });

  it('renders many line items without truncation', () => {
    const lines = Array.from({ length: 50 }, (_, i) => baseLine({ itemName: `Item ${i + 1}`, amount: 10 * (i + 1) }));
    const html = buildPurchaseBillHtml(baseData({ lines }));
    for (const line of lines) {
      expect(html).toContain(line.itemName);
    }
  });

  it('renders an item with no HSN/GST/MRP data (optional fields all null) without crashing', () => {
    const html = buildPurchaseBillHtml(baseData({ lines: [baseLine({ hsnCode: null, gstRate: null, mrp: null })] }));
    expect(html).toContain('Sample Item');
    expect(html).not.toContain('HSN:');
    expect(html).not.toContain('MRP:');
  });

  it('omits the notes block entirely when notes is null', () => {
    const html = buildPurchaseBillHtml(baseData({ notes: null }));
    expect(html).not.toContain('Notes:');
  });

  it('shows notes when present', () => {
    const html = buildPurchaseBillHtml(baseData({ notes: 'Handle with care' }));
    expect(html).toContain('Notes: Handle with care');
  });
});
