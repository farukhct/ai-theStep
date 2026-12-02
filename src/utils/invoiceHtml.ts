import { BangladeshAddress, Order } from '../types';
import { getPaymentChannelName } from '../config/epsPaymentOptions';

export type InvoicePrintFormat = 'a4' | 'a4-landscape' | 'thermal';

export interface InvoicePrintOptions {
  showSku?: boolean;
  showTax?: boolean;
  showFooter?: boolean;
  showEmbeddedToolbar?: boolean;
}

export interface InvoiceContactInfo {
  brand: string;
  tagline: string;
  address: string;
  phone: string;
  phoneHours: string;
  email: string;
}

export const DEFAULT_INVOICE_CONTACT: InvoiceContactInfo = {
  brand: 'TheSteps',
  tagline: 'The Ultimate Online Shopping BD Experience',
  address: 'Horogram Bazar, Rajpara, Rajshahi · Dhaka Hub: Uttara Sector-11',
  phone: '01326052866',
  phoneHours: '01326052866 (9am-6pm)',
  email: 'support@thesteps.com.bd'
};

export const escapeInvoiceHtml = (value: unknown): string =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');

export const getInvoicePaymentStatusLabel = (order: Order): string => {
  if (order.paymentStatus === 'paid') return 'Payment Completed';
  if (order.paymentStatus === 'refunded') return 'Payment Refunded';
  if (order.paymentStatus === 'failed') return 'Payment Failed';
  if (order.paymentMethod === 'bank_transfer') return 'Pending Bank Verification';
  return 'Payment Pending';
};

export const formatInvoiceDate = (rawDate: string | undefined): string => {
  const parsed = rawDate ? new Date(rawDate) : new Date();
  const safeDate = Number.isNaN(parsed.getTime()) ? new Date() : parsed;
  return safeDate.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric'
  });
};

export const formatInvoiceAddressLocation = (addr?: Partial<BangladeshAddress> | null): string => {
  if (!addr) return '';
  const parts = [addr.upazila, addr.district, addr.division]
    .map((p) => String(p || '').trim())
    .filter(Boolean);
  const base = parts.join(', ');
  const postcode = String(addr.postcode || '').trim();
  return postcode ? (base ? `${base} - ${postcode}` : postcode) : base;
};

export const doInvoiceAddressesDiffer = (order: Order): boolean => {
  const ship = order.shippingAddress;
  const bill = order.billingAddress;
  if (!bill || !ship) return false;
  return (
    (bill.fullName || '') !== (ship.fullName || '') ||
    (bill.phone || '') !== (ship.phone || '') ||
    (bill.detailedAddress || '') !== (ship.detailedAddress || '') ||
    (bill.district || '') !== (ship.district || '')
  );
};

export function buildPrintableInvoiceHtml(
  order: Order,
  format: InvoicePrintFormat = 'a4',
  contact: InvoiceContactInfo = DEFAULT_INVOICE_CONTACT,
  options: InvoicePrintOptions = {}
): string {
  const showSku = options.showSku !== false;
  const showTax = options.showTax !== false;
  const showFooter = options.showFooter !== false;
  const showEmbeddedToolbar = options.showEmbeddedToolbar !== false;

  const paymentLabel = getInvoicePaymentStatusLabel(order);
  const formattedDate = formatInvoiceDate(order.orderDate);
  const items = Array.isArray(order.items) ? order.items : [];
  const ship = order.shippingAddress || ({} as Partial<BangladeshAddress>);
  const bill = order.billingAddress || ({} as Partial<BangladeshAddress>);
  const showBilling = doInvoiceAddressesDiffer(order);
  const shipLocation = formatInvoiceAddressLocation(ship);
  const billLocation = formatInvoiceAddressLocation(bill);
  const shipName = ship.fullName || order.customerName || 'Customer';
  const shipPhone = ship.phone || order.contactNumber || '';
  const orderStatusLabel = String(order.orderStatus || 'confirmed').replace(/_/g, ' ');
  const isThermal = format === 'thermal';
  const isLandscape = format === 'a4-landscape';

  const rowsHtml =
    items.length > 0
      ? items
          .map((item) => {
            const skuText = showSku ? `SKU: ${escapeInvoiceHtml(item.variantSku || 'N/A')}` : '';
            const thermalMeta = isThermal
              ? `${escapeInvoiceHtml(item.size || '-')} / ${escapeInvoiceHtml(item.color || '-')}`
              : '';
            const subLine = [skuText, thermalMeta].filter(Boolean).join(' &middot; ');

            return `
          <tr>
            <td>
              <div class="item-name">${escapeInvoiceHtml(item.name || 'Item')}</div>
              ${subLine ? `<div class="item-sku">${subLine}</div>` : ''}
            </td>
            ${isThermal ? '' : `<td>${escapeInvoiceHtml(item.size || '-')} &middot; ${escapeInvoiceHtml(item.color || '-')}</td>`}
            <td class="right mono">&#2547;${Number(item.price || 0).toLocaleString()}</td>
            <td class="center bold">${Number(item.quantity || 1)}</td>
            <td class="right mono bold">&#2547;${Number(item.total || 0).toLocaleString()}</td>
          </tr>
        `;
          })
          .join('')
      : `<tr><td colspan="${isThermal ? 4 : 5}" class="center muted">No line items recorded.</td></tr>`;

  const billingHtml = showBilling
    ? `
        <div class="box">
          <h5>Billed To:</h5>
          <p class="bold">${escapeInvoiceHtml(bill.fullName || order.customerName)}</p>
          ${bill.detailedAddress ? `<p>${escapeInvoiceHtml(bill.detailedAddress)}</p>` : ''}
          ${billLocation ? `<p>${escapeInvoiceHtml(billLocation)}</p>` : ''}
          ${bill.phone ? `<p class="mono bold">Phone: ${escapeInvoiceHtml(bill.phone)}</p>` : ''}
        </div>
      `
    : '';

  const pageCss = isThermal
    ? `@page { size: 80mm auto; margin: 4mm; }`
    : isLandscape
    ? `@page { size: A4 landscape; margin: 10mm; }`
    : `@page { size: A4 portrait; margin: 12mm; }`;

  const sheetMaxWidth = isLandscape ? '1020px' : '780px';
  const previewSurfaceBg = showEmbeddedToolbar ? '#f5f5f5' : '#ffffff';
  const sheetBorder = showEmbeddedToolbar ? '1px solid #e5e5e5' : '0';
  const sheetRadius = showEmbeddedToolbar ? '12px' : '0';
  const sheetPadding = showEmbeddedToolbar ? '36px' : isLandscape ? '28px 36px' : '32px 36px';

  const sheetCss = isThermal
    ? `
    body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #111; background: #fff; margin: 0; padding: 8px; }
    .sheet { width: 72mm; max-width: 100%; margin: 0 auto; background: #fff; padding: 10px 8px; border: ${showEmbeddedToolbar ? '1px dashed #d4d4d4' : '0'}; }
    .header { border-bottom: 1px dashed #a3a3a3; padding-bottom: 10px; }
    .brand { font-size: 20px; font-weight: 900; color: #ff4300; letter-spacing: -0.02em; }
    .brand-sub { font-size: 9px; font-weight: 700; letter-spacing: 0.1em; color: #292933; text-transform: uppercase; margin-left: 4px; }
    .muted { font-size: 10px; color: #525252; margin: 2px 0; }
    .badge { display: inline-block; background: #171717; color: #fff; font-family: ui-monospace, monospace; font-size: 10px; font-weight: 700; padding: 2px 7px; border-radius: 3px; margin: 6px 0 3px; }
    .status { display: inline-block; margin-top: 4px; padding: 2px 8px; border-radius: 999px; font-size: 10px; font-weight: 700; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .status.pending { background: #fffbeb; color: #b45309; border-color: #fde68a; }
    .status.failed { background: #fff1f2; color: #be123c; border-color: #fecdd3; }
    .status.refunded { background: #f0f9ff; color: #0369a1; border-color: #bae6fd; }
    .grid { display: block; padding: 10px 0; border-bottom: 1px dashed #a3a3a3; font-size: 10px; }
    .box { margin-bottom: 8px; }
    .box h5 { margin: 0 0 3px; font-size: 9px; text-transform: uppercase; color: #737373; letter-spacing: 0.05em; }
    .box p { margin: 1px 0; color: #262626; }
    .box.right { text-align: left; }
    table { width: 100%; border-collapse: collapse; margin: 10px 0; font-size: 10px; }
    th { text-align: left; padding: 6px 2px; border-bottom: 1px solid #171717; font-size: 9px; text-transform: uppercase; color: #525252; }
    td { padding: 6px 2px; border-bottom: 1px dashed #e5e5e5; vertical-align: top; }
    .totals-wrap { border-top: 1px dashed #a3a3a3; padding-top: 8px; }
    .totals { width: 100%; font-size: 10px; }
    .totals-grand { display: flex; justify-content: space-between; border-top: 1px solid #171717; padding-top: 6px; margin-top: 6px; font-size: 12px; font-weight: 800; color: #0a0a0a; }
    .footer { margin-top: 12px; padding-top: 8px; border-top: 1px dashed #a3a3a3; text-align: center; font-size: 9px; color: #525252; }
    `
    : `
    body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; color: #171717; background: ${previewSurfaceBg}; margin: 0; padding: ${showEmbeddedToolbar ? '24px' : '0'}; }
    .sheet { max-width: ${sheetMaxWidth}; margin: 0 auto; background: #fff; padding: ${sheetPadding}; border: ${sheetBorder}; border-radius: ${sheetRadius}; }
    .header { display: flex; justify-content: space-between; align-items: flex-start; gap: 24px; border-bottom: 1px solid #e5e5e5; padding-bottom: 24px; }
    .brand { font-size: 28px; font-weight: 900; color: #ff4300; letter-spacing: -0.02em; }
    .brand-sub { font-size: 11px; font-weight: 700; letter-spacing: 0.12em; color: #292933; text-transform: uppercase; margin-left: 6px; }
    .muted { font-size: 12px; color: #737373; margin: 2px 0; }
    .badge { display: inline-block; background: #171717; color: #fff; font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700; padding: 4px 10px; border-radius: 4px; margin-bottom: 6px; }
    .status { display: inline-block; margin-top: 8px; padding: 4px 10px; border-radius: 999px; font-size: 11px; font-weight: 700; background: #ecfdf5; color: #047857; border: 1px solid #a7f3d0; }
    .status.pending { background: #fffbeb; color: #b45309; border-color: #fde68a; }
    .status.failed { background: #fff1f2; color: #be123c; border-color: #fecdd3; }
    .status.refunded { background: #f0f9ff; color: #0369a1; border-color: #bae6fd; }
    .grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 20px; padding: 20px 0; border-bottom: 1px solid #e5e5e5; font-size: 12px; }
    .box h5 { margin: 0 0 6px; font-size: 11px; text-transform: uppercase; color: #a3a3a3; letter-spacing: 0.06em; }
    .box p { margin: 2px 0; color: #404040; }
    table { width: 100%; border-collapse: collapse; margin: 20px 0; font-size: 12px; }
    th { text-align: left; padding: 10px 6px; border-bottom: 2px solid #171717; font-size: 11px; text-transform: uppercase; color: #737373; }
    td { padding: 12px 6px; border-bottom: 1px solid #e5e5e5; vertical-align: top; }
    .totals-wrap { display: flex; justify-content: flex-end; border-top: 1px solid #e5e5e5; padding-top: 14px; }
    .totals { width: 260px; font-size: 12px; }
    .totals-grand { display: flex; justify-content: space-between; border-top: 2px solid #171717; padding-top: 8px; margin-top: 8px; font-size: 15px; font-weight: 800; color: #0a0a0a; }
    .footer { margin-top: 36px; padding-top: 18px; border-top: 1px solid #e5e5e5; text-align: center; font-size: 11px; color: #737373; }
    `;

  const toolbarHtml = showEmbeddedToolbar
    ? `
  <div class="toolbar">
    <button class="print-btn" onclick="window.print()">Print / Save PDF</button>
  </div>`
    : '';

  const taxHtml = showTax
    ? `<div class="totals-row"><span>VAT / Tax (Included):</span><span class="mono">&#2547;${Number(order.tax || 0).toLocaleString()}</span></div>`
    : '';

  const footerHtml = showFooter
    ? `
    <div class="footer">
      <p class="bold" style="color:#404040;">Thank you for shopping with TheSteps Bangladesh (thesteps.com.bd).</p>
      <p>For exchange or inquiries, email ${escapeInvoiceHtml(contact.email)} or call ${escapeInvoiceHtml(contact.phoneHours)} within 7 days of delivery.</p>
      <p class="mono" style="font-size:10px;color:#a3a3a3;margin-top:8px;">This is an authenticated computer-generated invoice requiring no physical signature.</p>
    </div>`
    : '';

  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>Invoice-${escapeInvoiceHtml(order.orderNumber)} - ${escapeInvoiceHtml(contact.brand)}</title>
  <style>
    ${pageCss}
    * { box-sizing: border-box; }
    ${sheetCss}
    .toolbar { max-width: ${sheetMaxWidth}; margin: 0 auto 14px; display: flex; justify-content: flex-end; gap: 8px; }
    .print-btn { background: #171717; color: #fff; border: 0; border-radius: 8px; padding: 9px 16px; font-size: 12px; font-weight: 700; cursor: pointer; }
    .right { text-align: right; }
    .center { text-align: center; }
    .bold { font-weight: 700; color: #0a0a0a; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }
    .item-name { font-weight: 700; color: #171717; }
    .item-sku { font-size: 10px; color: #737373; font-family: ui-monospace, monospace; margin-top: 2px; }
    .totals-row { display: flex; justify-content: space-between; margin-bottom: 7px; color: #525252; }
    thead { display: table-header-group; }
    tr, .totals-wrap, .footer { break-inside: avoid; page-break-inside: avoid; }
    @media print {
      html, body {
        background: #fff !important;
        padding: 0 !important;
        margin: 0 !important;
        -webkit-print-color-adjust: exact !important;
        print-color-adjust: exact !important;
      }
      .toolbar { display: none !important; }
      .sheet { border: 0 !important; border-radius: 0 !important; padding: 0 !important; max-width: 100% !important; box-shadow: none !important; }
    }
  </style>
</head>
<body>${toolbarHtml}
  <div class="sheet" id="invoice-sheet-root">
    <div class="header">
      <div>
        <div><span class="brand">${escapeInvoiceHtml(contact.brand)}</span><span class="brand-sub">BANGLADESH</span></div>
        <p class="muted">${escapeInvoiceHtml(contact.tagline)}</p>
        <p class="muted">BIN / Tax ID: 004918239-0101</p>
        <p class="muted">${escapeInvoiceHtml(contact.address)}</p>
        <p class="muted">${escapeInvoiceHtml(contact.phone)} | ${escapeInvoiceHtml(contact.email)}</p>
      </div>
      <div class="${isThermal ? '' : 'right'}">
        <div class="badge">TAX INVOICE</div>
        <div class="mono bold" style="font-size:${isThermal ? '13px' : '16px'};">${escapeInvoiceHtml(order.orderNumber)}</div>
        <p class="muted">Date: ${escapeInvoiceHtml(formattedDate)}</p>
        <p class="muted">Tracking: <strong class="mono">${escapeInvoiceHtml(order.trackingNumber || 'N/A')}</strong></p>
        <div class="status ${escapeInvoiceHtml(order.paymentStatus)}">${escapeInvoiceHtml(paymentLabel)}</div>
      </div>
    </div>

    <div class="grid">
      <div class="box">
        <h5>Deliver To:</h5>
        <p class="bold">${escapeInvoiceHtml(shipName)}</p>
        ${ship.detailedAddress ? `<p>${escapeInvoiceHtml(ship.detailedAddress)}</p>` : ''}
        ${shipLocation ? `<p>${escapeInvoiceHtml(shipLocation)}</p>` : ''}
        ${shipPhone ? `<p class="mono bold">Phone: ${escapeInvoiceHtml(shipPhone)}</p>` : ''}
        ${ship.email || order.email ? `<p>Email: ${escapeInvoiceHtml(ship.email || order.email)}</p>` : ''}
        ${ship.deliveryNotes ? `<p>Delivery Note: ${escapeInvoiceHtml(ship.deliveryNotes)}</p>` : ''}
      </div>
      ${billingHtml}
      <div class="box right">
        <h5>Payment Breakdown:</h5>
        <p>Method: <span class="bold">${escapeInvoiceHtml(getPaymentChannelName(order.paymentMethod))}</span></p>
        ${order.transactionId ? `<p class="mono">TRX ID: <span class="bold">${escapeInvoiceHtml(order.transactionId)}</span></p>` : ''}
        ${order.emiPlan && order.emiPlan !== 'full' ? `<p>EMI Plan: <span class="bold">${escapeInvoiceHtml(order.emiPlan)}</span></p>` : ''}
        <p>Fulfillment Status: <span class="bold" style="text-transform:capitalize;">${escapeInvoiceHtml(orderStatusLabel)}</span></p>
        ${order.remarks ? `<p style="font-style:italic;color:#737373;">Note: ${escapeInvoiceHtml(order.remarks)}</p>` : ''}
      </div>
    </div>

    <table>
      <thead>
        <tr>
          <th>Item Description</th>
          ${isThermal ? '' : '<th>Size / Color</th>'}
          <th class="right">Unit Price</th>
          <th class="center">Qty</th>
          <th class="right">Total</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>

    <div class="totals-wrap">
      <div class="totals">
        <div class="totals-row"><span>Subtotal:</span><span class="mono bold">&#2547;${Number(order.subtotal || 0).toLocaleString()}</span></div>
        ${Number(order.discount || 0) > 0 ? `<div class="totals-row" style="color:#047857;"><span>Discount${order.couponCode ? ` (${escapeInvoiceHtml(order.couponCode)})` : ''}:</span><span class="mono">-&#2547;${Number(order.discount || 0).toLocaleString()}</span></div>` : ''}
        <div class="totals-row"><span>Delivery Charge:</span><span class="mono">${Number(order.shippingFee || 0) === 0 ? 'FREE' : `&#2547;${Number(order.shippingFee || 0).toLocaleString()}`}</span></div>
        ${taxHtml}
        <div class="totals-grand"><span>Grand Total:</span><span class="mono">&#2547;${Number(order.grandTotal || 0).toLocaleString()}</span></div>
      </div>
    </div>
${footerHtml}
  </div>
</body>
</html>`;
}
