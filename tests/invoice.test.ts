import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { buildPrintableInvoiceHtml, escapeInvoiceHtml } from '../src/utils/invoiceHtml.ts';
import type { Order } from '../src/types';

describe('TheSteps Printable Invoice Generation & Safety', () => {
  const sampleOrder: Order = {
    id: 'ord_test_1',
    orderNumber: 'TS-26-9001',
    orderDate: '2026-11-28T10:00:00.000Z',
    customerId: 'cust_test_1',
    customerName: 'Nusrat <script>alert(1)</script> Jahan',
    contactNumber: '01711223344',
    email: 'nusrat@example.com',
    shippingAddress: {
      fullName: 'Nusrat Jahan',
      phone: '01711223344',
      email: 'nusrat@example.com',
      division: 'Dhaka',
      district: 'Dhaka City',
      upazila: 'Banani',
      detailedAddress: 'Road 11, House 24',
      postcode: '1213',
      deliveryNotes: 'Call before arrival'
    },
    billingAddress: {
      fullName: 'Nusrat Corporate Billing',
      phone: '01811223344',
      email: 'billing@example.com',
      division: 'Dhaka',
      district: 'Dhaka City',
      upazila: 'Gulshan',
      detailedAddress: 'Gulshan Avenue 45'
    },
    items: [
      {
        productId: 'prod_1',
        variantId: 'var_1',
        name: 'Classic Cotton Panjabi <b>Deluxe</b>',
        image: '',
        size: 'L',
        color: 'Ivory',
        quantity: 2,
        purchasePrice: 950,
        price: 1450,
        total: 2900,
        variantSku: 'PANJ-IVR-L'
      }
    ],
    subtotal: 2900,
    discount: 200,
    couponCode: 'SMART10',
    shippingFee: 0,
    tax: 138,
    grandTotal: 2700,
    paymentMethod: 'bkash',
    paymentStatus: 'paid',
    transactionId: 'TRX889100',
    orderStatus: 'confirmed',
    statusHistory: [
      {
        status: 'confirmed',
        timestamp: '2026-11-28T10:00:00.000Z',
        note: 'Order placed',
        updatedBy: 'customer'
      }
    ],
    trackingNumber: 'TRK-889100',
    remarks: 'Gift wrap requested'
  };

  it('escapes HTML entities in invoice output to prevent markup injection', () => {
    assert.equal(
      escapeInvoiceHtml('<script>alert("x")</script>'),
      '&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;'
    );
    const html = buildPrintableInvoiceHtml(sampleOrder, 'a4');
    assert.ok(!html.includes('<script>alert(1)</script>'));
    assert.ok(!html.includes('<b>Deluxe</b>'));
    assert.ok(html.includes('&lt;b&gt;Deluxe&lt;/b&gt;'));
  });

  it('renders complete A4 invoice with billing, shipping, tax, discount, and print media CSS', () => {
    const html = buildPrintableInvoiceHtml(sampleOrder, 'a4');
    assert.ok(html.includes('@page { size: A4 portrait; margin: 12mm; }'));
    assert.ok(html.includes('TS-26-9001'));
    assert.ok(html.includes('Billed To:'));
    assert.ok(html.includes('Deliver To:'));
    assert.ok(html.includes('TRX889100'));
    assert.ok(html.includes('SMART10'));
    assert.ok(html.includes('FREE'));
    assert.ok(html.includes('2,700'));
  });

  it('supports 80mm thermal POS layout and safely handles partial/empty order fields', () => {
    const partialOrder: Order = {
      ...sampleOrder,
      billingAddress: sampleOrder.shippingAddress,
      items: [],
      discount: 0,
      shippingFee: 80,
      orderDate: 'invalid-date'
    };
    const html = buildPrintableInvoiceHtml(partialOrder, 'thermal');
    assert.ok(html.includes('@page { size: 80mm auto; margin: 4mm; }'));
    assert.ok(!html.includes('Billed To:'));
    assert.ok(html.includes('No line items recorded.'));
    assert.ok(html.includes('&#2547;80'));
  });

  it('supports A4 landscape layout and print previewer element visibility options', () => {
    const landscapeHtml = buildPrintableInvoiceHtml(sampleOrder, 'a4-landscape', undefined, {
      showSku: false,
      showTax: false,
      showFooter: false,
      showEmbeddedToolbar: false
    });
    assert.ok(landscapeHtml.includes('@page { size: A4 landscape; margin: 10mm; }'));
    assert.ok(!landscapeHtml.includes('SKU: PANJ-IVR-L'));
    assert.ok(!landscapeHtml.includes('VAT / Tax (Included):'));
    assert.ok(!landscapeHtml.includes('Thank you for shopping with TheSteps Bangladesh'));
    assert.ok(!landscapeHtml.includes('<div class="toolbar">'));
  });
});
