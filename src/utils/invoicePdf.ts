import { jsPDF } from 'jspdf';
import { apiRequest } from '../services/apiClient';
import type { BangladeshAddress, Order, PrintSetupConfig } from '../types';
import { getPaymentChannelName } from '../config/epsPaymentOptions';
import {
  DEFAULT_INVOICE_CONTACT,
  doInvoiceAddressesDiffer,
  formatInvoiceAddressLocation,
  formatInvoiceDate,
  getInvoicePaymentStatusLabel,
  type InvoiceContactInfo,
  type InvoicePrintFormat,
  type InvoicePrintOptions
} from './invoiceHtml';

export interface GeneratedPdfResult {
  blob: Blob;
  fileName: string;
  pageCount: number;
  pageDataUrls: string[];
}

export interface SalesReportPdfPayload {
  brandName: string;
  windowLabel: string;
  currencySymbol: string;
  revenue: number;
  netProfit: number;
  aov: number;
  unitsSold: number;
  discounts: number;
  orderCount: number;
  categoryRows: Array<{ label: string; value: number }>;
  paymentRows: Array<{ label: string; count: number; total: number }>;
}

const FONT_SANS = "'Poppins', 'Hind Siliguri', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";
const FONT_MONO = "'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace";

const sanitizeFileName = (value: string): string =>
  String(value || 'invoice').replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '') || 'invoice';

const formatMoney = (amount: number, symbol = '৳'): string =>
  `${symbol}${Number(amount || 0).toLocaleString('en-US')}`;

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const raw = String(text ?? '').trim();
  if (!raw) return [];
  const paragraphs = raw.split(/\r?\n/);
  const lines: string[] = [];

  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) continue;
    let current = words[0];

    for (let i = 1; i < words.length; i++) {
      const candidate = `${current} ${words[i]}`;
      if (ctx.measureText(candidate).width <= maxWidth) {
        current = candidate;
      } else {
        lines.push(current);
        // Break oversized single tokens gracefully
        if (ctx.measureText(words[i]).width > maxWidth) {
          let chunk = '';
          for (const ch of words[i]) {
            if (ctx.measureText(chunk + ch).width > maxWidth && chunk) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk += ch;
            }
          }
          current = chunk;
        } else {
          current = words[i];
        }
      }
    }
    if (current) lines.push(current);
  }
  return lines;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  fill?: string,
  stroke?: string,
  lineWidth = 1
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  if (stroke) {
    ctx.lineWidth = lineWidth;
    ctx.strokeStyle = stroke;
    ctx.stroke();
  }
}

function getStatusColors(status: Order['paymentStatus']): { bg: string; border: string; text: string } {
  if (status === 'paid') return { bg: '#ecfdf5', border: '#a7f3d0', text: '#047857' };
  if (status === 'refunded') return { bg: '#f0f9ff', border: '#bae6fd', text: '#0369a1' };
  if (status === 'failed') return { bg: '#fff1f2', border: '#fecdd3', text: '#be123c' };
  return { bg: '#fffbeb', border: '#fde68a', text: '#b45309' };
}

function createCanvas(widthPx: number, heightPx: number, scale: number): {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
} {
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(widthPx * scale);
  canvas.height = Math.round(heightPx * scale);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context is unavailable.');
  ctx.scale(scale, scale);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, widthPx, heightPx);
  ctx.textBaseline = 'top';
  return { canvas, ctx };
}

async function waitForFonts(): Promise<void> {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    try {
      await Promise.race([
        document.fonts.ready,
        new Promise((resolve) => window.setTimeout(resolve, 450))
      ]);
    } catch {
      // Fall back to already-loaded system fonts
    }
  }
}

/**
 * Generates a crisp, real binary PDF invoice (application/pdf) with full BDT (৳)
 * and Bengali Unicode support by rendering onto high-DPI canvases and embedding
 * into a multi-page jsPDF document.
 */
export async function generateInvoicePdfBlob(
  order: Order,
  format: InvoicePrintFormat = 'a4',
  contact: InvoiceContactInfo = DEFAULT_INVOICE_CONTACT,
  options: InvoicePrintOptions = {}
): Promise<GeneratedPdfResult> {
  await waitForFonts();

  const showSku = options.showSku !== false;
  const showTax = options.showTax !== false;
  const showFooter = options.showFooter !== false;

  const isThermal = format === 'thermal';
  const isLandscape = format === 'a4-landscape';

  const pageWidthMm = isThermal ? 80 : isLandscape ? 297 : 210;
  const pageHeightMm = isThermal ? 200 : isLandscape ? 210 : 297;
  const pageWidthPx = isThermal ? 302 : isLandscape ? 1122 : 794;
  const pageHeightPx = isThermal ? 1600 : isLandscape ? 794 : 1122;
  const marginX = isThermal ? 14 : 44;
  const marginY = isThermal ? 14 : 40;
  const contentW = pageWidthPx - marginX * 2;
  const SCALE = isThermal ? 3 : 2.25;

  const items = Array.isArray(order.items) ? order.items : [];
  const ship = order.shippingAddress || ({} as Partial<BangladeshAddress>);
  const bill = order.billingAddress || ({} as Partial<BangladeshAddress>);
  const billingDiffers = doInvoiceAddressesDiffer(order);
  const shipLocation = formatInvoiceAddressLocation(ship);
  const billLocation = formatInvoiceAddressLocation(bill);
  const shipName = ship.fullName || order.customerName || 'Customer';
  const shipPhone = ship.phone || order.contactNumber || '';
  const paymentLabel = getInvoicePaymentStatusLabel(order);
  const statusColors = getStatusColors(order.paymentStatus);
  const orderDateText = formatInvoiceDate(order.orderDate);
  const statusText = String(order.orderStatus || 'confirmed').replace(/_/g, ' ');

  // Measure pass helper
  const measureCanvas = document.createElement('canvas');
  const mctx = measureCanvas.getContext('2d');
  if (!mctx) throw new Error('Unable to initialize PDF renderer.');

  // Column geometry
  const colWidths = isThermal
    ? {
        desc: contentW * 0.48,
        size: 0,
        price: contentW * 0.2,
        qty: contentW * 0.1,
        total: contentW * 0.22
      }
    : {
        desc: contentW * 0.42,
        size: contentW * 0.2,
        price: contentW * 0.14,
        qty: contentW * 0.08,
        total: contentW * 0.16
      };

  const colX = {
    desc: marginX,
    size: marginX + colWidths.desc,
    price: marginX + colWidths.desc + colWidths.size,
    qty: marginX + colWidths.desc + colWidths.size + colWidths.price,
    total: marginX + colWidths.desc + colWidths.size + colWidths.price + colWidths.qty
  };

  // Pre-measure table rows
  const itemFont = isThermal ? `700 9.5px ${FONT_SANS}` : `700 11.5px ${FONT_SANS}`;
  const skuFont = isThermal ? `500 8px ${FONT_MONO}` : `500 9.5px ${FONT_MONO}`;
  const metaFont = `500 11px ${FONT_SANS}`;
  const lineHItem = isThermal ? 12 : 15;
  const lineHSku = isThermal ? 10 : 12;

  const measuredItems = items.map((item) => {
    mctx.font = itemFont;
    const nameLines = wrapLines(mctx, item.name || 'Item', colWidths.desc - 8);
    const subParts: string[] = [];
    if (showSku) subParts.push(`SKU: ${item.variantSku || 'N/A'}`);
    if (isThermal) subParts.push(`${item.size || '-'} / ${item.color || '-'}`);
    const subText = subParts.join(' · ');
    mctx.font = skuFont;
    const subLines = subText ? wrapLines(mctx, subText, colWidths.desc - 8) : [];
    mctx.font = metaFont;
    const sizeLines = isThermal
      ? []
      : wrapLines(mctx, `${item.size || '-'} · ${item.color || '-'}`, colWidths.size - 8);

    const rowHeight = Math.max(
      nameLines.length * lineHItem + subLines.length * lineHSku + (subLines.length ? 3 : 0),
      sizeLines.length * 14
    ) + (isThermal ? 10 : 18);

    return { item, nameLines, subLines, sizeLines, rowHeight };
  });

  // Painter helpers for sections
  const pages: HTMLCanvasElement[] = [];
  let current = createCanvas(pageWidthPx, pageHeightPx, SCALE);
  let ctx = current.ctx;
  let y = marginY;

  const startNewPage = () => {
    pages.push(current.canvas);
    current = createCanvas(pageWidthPx, pageHeightPx, SCALE);
    ctx = current.ctx;
    y = marginY;
  };

  const drawTableHeader = () => {
    const headerH = isThermal ? 20 : 28;
    ctx.font = isThermal ? `700 8px ${FONT_SANS}` : `700 10px ${FONT_SANS}`;
    ctx.fillStyle = '#737373';
    ctx.textAlign = 'left';
    ctx.fillText('ITEM DESCRIPTION', colX.desc, y + (isThermal ? 4 : 6));
    if (!isThermal) {
      ctx.fillText('SIZE / COLOR', colX.size + 4, y + 6);
    }
    ctx.textAlign = 'right';
    ctx.fillText('UNIT', colX.price + colWidths.price - 4, y + (isThermal ? 4 : 6));
    ctx.textAlign = 'center';
    ctx.fillText('QTY', colX.qty + colWidths.qty / 2, y + (isThermal ? 4 : 6));
    ctx.textAlign = 'right';
    ctx.fillText('TOTAL', colX.total + colWidths.total, y + (isThermal ? 4 : 6));
    ctx.textAlign = 'left';

    ctx.strokeStyle = '#171717';
    ctx.lineWidth = isThermal ? 1 : 1.8;
    ctx.beginPath();
    ctx.moveTo(marginX, y + headerH);
    ctx.lineTo(marginX + contentW, y + headerH);
    ctx.stroke();
    y += headerH + 2;
  };

  const drawHeader = () => {
    if (isThermal) {
      ctx.fillStyle = '#ff4300';
      ctx.font = `900 18px ${FONT_SANS}`;
      ctx.fillText(contact.brand, marginX, y);
      const brandW = ctx.measureText(contact.brand).width;
      ctx.fillStyle = '#292933';
      ctx.font = `700 8px ${FONT_SANS}`;
      ctx.fillText('BANGLADESH', marginX + brandW + 4, y + 7);
      y += 22;

      ctx.fillStyle = '#525252';
      ctx.font = `400 8.5px ${FONT_SANS}`;
      for (const line of wrapLines(ctx, contact.tagline, contentW)) {
        ctx.fillText(line, marginX, y);
        y += 11;
      }
      ctx.fillText('BIN / Tax ID: 004918239-0101', marginX, y); y += 11;
      for (const line of wrapLines(ctx, contact.address, contentW)) {
        ctx.fillText(line, marginX, y);
        y += 11;
      }
      ctx.fillText(`${contact.phone} | ${contact.email}`, marginX, y); y += 14;

      drawRoundedRect(ctx, marginX, y, 82, 16, 3, '#171717');
      ctx.fillStyle = '#ffffff';
      ctx.font = `700 8.5px ${FONT_MONO}`;
      ctx.fillText('TAX INVOICE', marginX + 8, y + 3.5);
      y += 20;

      ctx.fillStyle = '#0a0a0a';
      ctx.font = `700 12px ${FONT_MONO}`;
      ctx.fillText(order.orderNumber, marginX, y); y += 15;

      ctx.fillStyle = '#525252';
      ctx.font = `400 8.5px ${FONT_SANS}`;
      ctx.fillText(`Date: ${orderDateText}`, marginX, y); y += 11;
      ctx.fillText(`Tracking: ${order.trackingNumber || 'N/A'}`, marginX, y); y += 14;

      ctx.font = `700 8.5px ${FONT_SANS}`;
      const pillW = Math.min(contentW, ctx.measureText(paymentLabel).width + 16);
      drawRoundedRect(ctx, marginX, y, pillW, 16, 8, statusColors.bg, statusColors.border, 1);
      ctx.fillStyle = statusColors.text;
      ctx.fillText(paymentLabel, marginX + 8, y + 3.5);
      y += 24;

      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = '#a3a3a3';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(marginX, y);
      ctx.lineTo(marginX + contentW, y);
      ctx.stroke();
      ctx.setLineDash([]);
      y += 10;
      return;
    }

    // Standard A4 Portrait / Landscape Header
    const startY = y;
    ctx.fillStyle = '#ff4300';
    ctx.font = `900 26px ${FONT_SANS}`;
    ctx.fillText(contact.brand, marginX, startY);
    const brandW = ctx.measureText(contact.brand).width;
    ctx.fillStyle = '#292933';
    ctx.font = `700 10px ${FONT_SANS}`;
    ctx.fillText('BANGLADESH', marginX + brandW + 7, startY + 12);

    let ly = startY + 34;
    ctx.fillStyle = '#737373';
    ctx.font = `400 11px ${FONT_SANS}`;
    ctx.fillText(contact.tagline, marginX, ly); ly += 15;
    ctx.fillText('BIN / Tax ID: 004918239-0101', marginX, ly); ly += 15;
    for (const line of wrapLines(ctx, contact.address, contentW * 0.56)) {
      ctx.fillText(line, marginX, ly);
      ly += 15;
    }
    ctx.fillText(`${contact.phone}  |  ${contact.email}`, marginX, ly); ly += 15;

    // Right block
    let ry = startY;
    const rightEdge = marginX + contentW;
    const badgeW = 98;
    drawRoundedRect(ctx, rightEdge - badgeW, ry, badgeW, 22, 4, '#171717');
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 10px ${FONT_MONO}`;
    ctx.textAlign = 'center';
    ctx.fillText('TAX INVOICE', rightEdge - badgeW / 2, ry + 6);
    ry += 28;

    ctx.textAlign = 'right';
    ctx.fillStyle = '#0a0a0a';
    ctx.font = `700 15px ${FONT_MONO}`;
    ctx.fillText(order.orderNumber, rightEdge, ry); ry += 20;

    ctx.fillStyle = '#737373';
    ctx.font = `400 11px ${FONT_SANS}`;
    ctx.fillText(`Date: ${orderDateText}`, rightEdge, ry); ry += 15;
    ctx.fillText(`Tracking: ${order.trackingNumber || 'N/A'}`, rightEdge, ry); ry += 18;

    ctx.font = `700 10.5px ${FONT_SANS}`;
    const pillW = ctx.measureText(paymentLabel).width + 20;
    drawRoundedRect(ctx, rightEdge - pillW, ry, pillW, 21, 10.5, statusColors.bg, statusColors.border, 1);
    ctx.fillStyle = statusColors.text;
    ctx.textAlign = 'center';
    ctx.fillText(paymentLabel, rightEdge - pillW / 2, ry + 5);
    ctx.textAlign = 'left';
    ry += 26;

    y = Math.max(ly, ry) + 14;
    ctx.strokeStyle = '#e5e5e5';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(marginX, y);
    ctx.lineTo(marginX + contentW, y);
    ctx.stroke();
    y += 18;
  };

  const drawAddresses = () => {
    const drawBlockLines = (
      x: number,
      startY: number,
      w: number,
      title: string,
      lines: Array<{ text: string; font: string; color: string }>,
      align: 'left' | 'right' = 'left'
    ): number => {
      let cy = startY;
      ctx.textAlign = align;
      const anchorX = align === 'right' ? x + w : x;
      ctx.fillStyle = '#a3a3a3';
      ctx.font = isThermal ? `700 8px ${FONT_SANS}` : `700 10px ${FONT_SANS}`;
      ctx.fillText(title, anchorX, cy);
      cy += isThermal ? 12 : 16;

      for (const entry of lines) {
        if (!entry.text) continue;
        ctx.font = entry.font;
        ctx.fillStyle = entry.color;
        for (const wrapped of wrapLines(ctx, entry.text, w)) {
          ctx.fillText(wrapped, anchorX, cy);
          cy += isThermal ? 11 : 15;
        }
      }
      ctx.textAlign = 'left';
      return cy;
    };

    const nameFont = isThermal ? `700 9.5px ${FONT_SANS}` : `700 12px ${FONT_SANS}`;
    const bodyFont = isThermal ? `400 8.5px ${FONT_SANS}` : `400 11px ${FONT_SANS}`;
    const monoFont = isThermal ? `600 8.5px ${FONT_MONO}` : `600 11px ${FONT_MONO}`;

    const deliverLines: Array<{ text: string; font: string; color: string }> = [
      { text: shipName, font: nameFont, color: '#0a0a0a' },
      { text: ship.detailedAddress || '', font: bodyFont, color: '#525252' },
      { text: shipLocation, font: bodyFont, color: '#525252' },
      { text: shipPhone ? `Phone: ${shipPhone}` : '', font: monoFont, color: '#262626' },
      { text: ship.email || order.email ? `Email: ${ship.email || order.email}` : '', font: bodyFont, color: '#525252' },
      { text: ship.deliveryNotes ? `Note: ${ship.deliveryNotes}` : '', font: bodyFont, color: '#737373' }
    ];

    const billingLines: Array<{ text: string; font: string; color: string }> = [
      { text: bill.fullName || order.customerName || '', font: nameFont, color: '#0a0a0a' },
      { text: bill.detailedAddress || '', font: bodyFont, color: '#525252' },
      { text: billLocation, font: bodyFont, color: '#525252' },
      { text: bill.phone ? `Phone: ${bill.phone}` : '', font: monoFont, color: '#262626' }
    ];

    const paymentLines: Array<{ text: string; font: string; color: string }> = [
      { text: `Method: ${getPaymentChannelName(order.paymentMethod)}`, font: nameFont, color: '#171717' },
      { text: order.transactionId ? `TRX ID: ${order.transactionId}` : '', font: monoFont, color: '#262626' },
      { text: order.emiPlan && order.emiPlan !== 'full' ? `EMI Plan: ${order.emiPlan.toUpperCase()}` : '', font: bodyFont, color: '#262626' },
      { text: `Status: ${statusText.replace(/\b\w/g, (c) => c.toUpperCase())}`, font: bodyFont, color: '#404040' },
      { text: order.remarks ? `Note: ${order.remarks}` : '', font: bodyFont, color: '#737373' }
    ];

    if (isThermal) {
      y = drawBlockLines(marginX, y, contentW, 'DELIVER TO:', deliverLines) + 6;
      if (billingDiffers) {
        y = drawBlockLines(marginX, y, contentW, 'BILLED TO:', billingLines) + 6;
      }
      y = drawBlockLines(marginX, y, contentW, 'PAYMENT BREAKDOWN:', paymentLines) + 8;
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = '#a3a3a3';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(marginX, y);
      ctx.lineTo(marginX + contentW, y);
      ctx.stroke();
      ctx.setLineDash([]);
      y += 10;
      return;
    }

    const colCount = billingDiffers ? 3 : 2;
    const gap = 22;
    const colW = (contentW - gap * (colCount - 1)) / colCount;
    let maxY = drawBlockLines(marginX, y, colW, 'DELIVER TO:', deliverLines);
    if (billingDiffers) {
      maxY = Math.max(maxY, drawBlockLines(marginX + colW + gap, y, colW, 'BILLED TO:', billingLines));
    }
    const payX = marginX + (colCount - 1) * (colW + gap);
    maxY = Math.max(maxY, drawBlockLines(payX, y, colW, 'PAYMENT BREAKDOWN:', paymentLines, 'right'));

    y = maxY + 14;
    ctx.strokeStyle = '#e5e5e5';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(marginX, y);
    ctx.lineTo(marginX + contentW, y);
    ctx.stroke();
    y += 18;
  };

  // Paint document
  drawHeader();
  drawAddresses();
  drawTableHeader();

  const bottomLimit = isThermal ? pageHeightPx - 140 : pageHeightPx - marginY - 24;

  if (measuredItems.length === 0) {
    ctx.font = bodyFontSafe(isThermal);
    ctx.fillStyle = '#737373';
    ctx.textAlign = 'center';
    ctx.fillText('No line items recorded.', marginX + contentW / 2, y + 12);
    ctx.textAlign = 'left';
    y += 32;
  } else {
    for (const row of measuredItems) {
      if (!isThermal && y + row.rowHeight > bottomLimit) {
        startNewPage();
        ctx.fillStyle = '#737373';
        ctx.font = `600 9.5px ${FONT_MONO}`;
        ctx.fillText(`${contact.brand} · TAX INVOICE ${order.orderNumber} (Continued)`, marginX, y);
        y += 20;
        drawTableHeader();
      }

      const rowTop = y + (isThermal ? 4 : 8);
      ctx.textAlign = 'left';
      ctx.fillStyle = '#171717';
      ctx.font = itemFont;
      let ty = rowTop;
      for (const line of row.nameLines) {
        ctx.fillText(line, colX.desc, ty);
        ty += lineHItem;
      }
      if (row.subLines.length > 0) {
        ty += 2;
        ctx.fillStyle = '#737373';
        ctx.font = skuFont;
        for (const line of row.subLines) {
          ctx.fillText(line, colX.desc, ty);
          ty += lineHSku;
        }
      }

      if (!isThermal) {
        ctx.fillStyle = '#525252';
        ctx.font = metaFont;
        let sy = rowTop;
        for (const line of row.sizeLines) {
          ctx.fillText(line, colX.size + 4, sy);
          sy += 14;
        }
      }

      ctx.fillStyle = '#404040';
      ctx.font = isThermal ? `500 8.5px ${FONT_MONO}` : `500 11px ${FONT_MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(formatMoney(row.item.price), colX.price + colWidths.price - 4, rowTop);

      ctx.fillStyle = '#171717';
      ctx.font = isThermal ? `700 9px ${FONT_SANS}` : `700 11px ${FONT_SANS}`;
      ctx.textAlign = 'center';
      ctx.fillText(String(Number(row.item.quantity || 1)), colX.qty + colWidths.qty / 2, rowTop);

      ctx.fillStyle = '#0a0a0a';
      ctx.font = isThermal ? `700 9px ${FONT_MONO}` : `700 11px ${FONT_MONO}`;
      ctx.textAlign = 'right';
      ctx.fillText(formatMoney(row.item.total), colX.total + colWidths.total, rowTop);
      ctx.textAlign = 'left';

      y += row.rowHeight;
      if (isThermal) ctx.setLineDash([2, 2]);
      ctx.strokeStyle = '#e5e5e5';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(marginX, y);
      ctx.lineTo(marginX + contentW, y);
      ctx.stroke();
      ctx.setLineDash([]);
    }
  }

  // Totals block height estimate
  const totalsRows: Array<{ label: string; value: string; color?: string }> = [
    { label: 'Subtotal:', value: formatMoney(order.subtotal) }
  ];
  if (Number(order.discount || 0) > 0) {
    totalsRows.push({
      label: `Discount${order.couponCode ? ` (${order.couponCode})` : ''}:`,
      value: `-${formatMoney(order.discount)}`,
      color: '#047857'
    });
  }
  totalsRows.push({
    label: 'Delivery Charge:',
    value: Number(order.shippingFee || 0) === 0 ? 'FREE' : formatMoney(order.shippingFee)
  });
  if (showTax) {
    totalsRows.push({ label: 'VAT / Tax (Included):', value: formatMoney(order.tax) });
  }

  const totalsHeight = totalsRows.length * (isThermal ? 15 : 21) + (isThermal ? 32 : 42);
  const footerHeight = showFooter ? (isThermal ? 56 : 74) : 0;

  if (!isThermal && y + 18 + totalsHeight + footerHeight > pageHeightPx - marginY) {
    startNewPage();
    ctx.fillStyle = '#737373';
    ctx.font = `600 9.5px ${FONT_MONO}`;
    ctx.fillText(`${contact.brand} · TAX INVOICE ${order.orderNumber} (Summary)`, marginX, y);
    y += 24;
  }

  // Totals
  y += isThermal ? 10 : 18;
  const boxW = isThermal ? contentW : 265;
  const boxX = isThermal ? marginX : marginX + contentW - boxW;

  for (const row of totalsRows) {
    ctx.font = isThermal ? `400 9px ${FONT_SANS}` : `400 11.5px ${FONT_SANS}`;
    ctx.fillStyle = row.color || '#525252';
    ctx.textAlign = 'left';
    ctx.fillText(row.label, boxX, y);
    ctx.font = isThermal ? `600 9px ${FONT_MONO}` : `600 11.5px ${FONT_MONO}`;
    ctx.fillStyle = row.color || '#171717';
    ctx.textAlign = 'right';
    ctx.fillText(row.value, boxX + boxW, y);
    y += isThermal ? 15 : 21;
  }

  ctx.strokeStyle = '#171717';
  ctx.lineWidth = isThermal ? 1.2 : 1.8;
  ctx.beginPath();
  ctx.moveTo(boxX, y + 2);
  ctx.lineTo(boxX + boxW, y + 2);
  ctx.stroke();
  y += isThermal ? 8 : 10;

  ctx.font = isThermal ? `800 11.5px ${FONT_SANS}` : `800 14.5px ${FONT_SANS}`;
  ctx.fillStyle = '#0a0a0a';
  ctx.textAlign = 'left';
  ctx.fillText('Grand Total:', boxX, y);
  ctx.font = isThermal ? `800 11.5px ${FONT_MONO}` : `800 14.5px ${FONT_MONO}`;
  ctx.textAlign = 'right';
  ctx.fillText(formatMoney(order.grandTotal), boxX + boxW, y);
  ctx.textAlign = 'left';
  y += isThermal ? 24 : 36;

  // Footer
  if (showFooter) {
    if (isThermal) ctx.setLineDash([3, 3]);
    ctx.strokeStyle = isThermal ? '#a3a3a3' : '#e5e5e5';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(marginX, y);
    ctx.lineTo(marginX + contentW, y);
    ctx.stroke();
    ctx.setLineDash([]);
    y += isThermal ? 10 : 18;

    ctx.textAlign = 'center';
    const cx = marginX + contentW / 2;
    ctx.fillStyle = '#404040';
    ctx.font = isThermal ? `700 8.5px ${FONT_SANS}` : `700 11px ${FONT_SANS}`;
    for (const line of wrapLines(ctx, `Thank you for shopping with ${contact.brand} Bangladesh (thesteps.com.bd).`, contentW)) {
      ctx.fillText(line, cx, y);
      y += isThermal ? 11 : 15;
    }
    ctx.fillStyle = '#737373';
    ctx.font = isThermal ? `400 7.5px ${FONT_SANS}` : `400 10px ${FONT_SANS}`;
    for (const line of wrapLines(ctx, `For exchange or inquiries, email ${contact.email} or call ${contact.phoneHours} within 7 days of delivery.`, contentW)) {
      ctx.fillText(line, cx, y);
      y += isThermal ? 10 : 14;
    }
    ctx.fillStyle = '#a3a3a3';
    ctx.font = isThermal ? `400 7px ${FONT_MONO}` : `400 9px ${FONT_MONO}`;
    for (const line of wrapLines(ctx, 'Authenticated computer-generated invoice requiring no physical signature.', contentW)) {
      ctx.fillText(line, cx, y + 3);
      y += isThermal ? 9 : 12;
    }
    ctx.textAlign = 'left';
  }

  // Trim thermal canvas height tightly to content
  if (isThermal) {
    const trimmedH = Math.max(220, Math.min(pageHeightPx, Math.ceil(y + marginY)));
    const trimmed = document.createElement('canvas');
    trimmed.width = current.canvas.width;
    trimmed.height = Math.round(trimmedH * SCALE);
    const tctx = trimmed.getContext('2d');
    if (tctx) {
      tctx.fillStyle = '#ffffff';
      tctx.fillRect(0, 0, trimmed.width, trimmed.height);
      tctx.drawImage(current.canvas, 0, 0, trimmed.width, trimmed.height, 0, 0, trimmed.width, trimmed.height);
      pages.push(trimmed);
    } else {
      pages.push(current.canvas);
    }
  } else {
    pages.push(current.canvas);
  }

  const finalPageHeightMm = isThermal
    ? Math.max(60, Math.round((pages[0].height / SCALE / pageWidthPx) * pageWidthMm))
    : pageHeightMm;

  const pdf = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: isThermal ? [pageWidthMm, finalPageHeightMm] : 'a4',
    compress: true
  });

  pdf.setProperties({
    title: `Invoice-${order.orderNumber}`,
    subject: `${contact.brand} Official Tax Invoice`,
    creator: contact.brand
  });

  const pageDataUrls: string[] = [];
  pages.forEach((canvas, idx) => {
    if (idx > 0) {
      pdf.addPage([pageWidthMm, finalPageHeightMm], isLandscape ? 'landscape' : 'portrait');
    }
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    pageDataUrls.push(imgData);
    pdf.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, finalPageHeightMm, undefined, 'FAST');
  });

  // Trigger browser PDF viewer print dialog when opened directly in a tab
  pdf.autoPrint({ variant: 'non-conform' });

  const blob = pdf.output('blob');
  const fileName = `Invoice-${sanitizeFileName(order.orderNumber)}.pdf`;
  return { blob, fileName, pageCount: pages.length, pageDataUrls };
}

function bodyFontSafe(isThermal: boolean): string {
  return isThermal ? `400 9px ${FONT_SANS}` : `400 11.5px ${FONT_SANS}`;
}

/**
 * Generates a real binary PDF Sales Report (application/pdf) for direct viewing & printing.
 */
export async function generateSalesReportPdfBlob(
  payload: SalesReportPdfPayload
): Promise<GeneratedPdfResult> {
  await waitForFonts();

  const pageWidthPx = 794;
  const pageHeightPx = 1122;
  const marginX = 44;
  const marginY = 40;
  const contentW = pageWidthPx - marginX * 2;
  const SCALE = 2.25;

  const { canvas, ctx } = createCanvas(pageWidthPx, pageHeightPx, SCALE);
  let y = marginY;

  ctx.fillStyle = '#ff4300';
  ctx.font = `900 24px ${FONT_SANS}`;
  ctx.fillText(payload.brandName, marginX, y);
  ctx.fillStyle = '#171717';
  ctx.font = `700 18px ${FONT_SANS}`;
  ctx.textAlign = 'right';
  ctx.fillText('SALES REPORT', marginX + contentW, y + 3);
  ctx.textAlign = 'left';
  y += 32;

  ctx.fillStyle = '#64748b';
  ctx.font = `500 11px ${FONT_SANS}`;
  ctx.fillText(`Range: ${payload.windowLabel}  ·  Generated: ${formatInvoiceDate(new Date().toISOString())}`, marginX, y);
  y += 22;

  ctx.strokeStyle = '#e2e8f0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marginX, y);
  ctx.lineTo(marginX + contentW, y);
  ctx.stroke();
  y += 20;

  // KPI cards
  const kpis = [
    { label: 'Gross Revenue', value: formatMoney(payload.revenue, payload.currencySymbol), sub: `${payload.orderCount} active orders` },
    { label: 'Est. Gross Profit', value: formatMoney(payload.netProfit, payload.currencySymbol), sub: `${payload.revenue > 0 ? Math.round((payload.netProfit / payload.revenue) * 100) : 0}% margin` },
    { label: 'Avg. Order Value', value: formatMoney(payload.aov, payload.currencySymbol), sub: `${payload.unitsSold} units sold` },
    { label: 'Discounts Given', value: formatMoney(payload.discounts, payload.currencySymbol), sub: 'Applied vouchers' }
  ];
  const gap = 12;
  const cardW = (contentW - gap * 3) / 4;
  kpis.forEach((kpi, idx) => {
    const cx = marginX + idx * (cardW + gap);
    drawRoundedRect(ctx, cx, y, cardW, 74, 8, '#f8fafc', '#e2e8f0', 1);
    ctx.fillStyle = '#64748b';
    ctx.font = `600 9.5px ${FONT_SANS}`;
    ctx.fillText(kpi.label, cx + 12, y + 12);
    ctx.fillStyle = '#0f172a';
    ctx.font = `700 15px ${FONT_MONO}`;
    ctx.fillText(kpi.value, cx + 12, y + 30);
    ctx.fillStyle = '#64748b';
    ctx.font = `400 9px ${FONT_SANS}`;
    ctx.fillText(kpi.sub, cx + 12, y + 53);
  });
  y += 98;

  // Category breakdown
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 13px ${FONT_SANS}`;
  ctx.fillText('Revenue by Department', marginX, y);
  y += 22;

  const maxCat = Math.max(1, ...payload.categoryRows.map((c) => c.value));
  for (const row of payload.categoryRows.slice(0, 12)) {
    ctx.fillStyle = '#334155';
    ctx.font = `600 11px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(row.label, marginX, y);
    ctx.font = `600 11px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(formatMoney(row.value, payload.currencySymbol), marginX + contentW, y);
    ctx.textAlign = 'left';
    y += 17;
    drawRoundedRect(ctx, marginX, y, contentW, 7, 3.5, '#e2e8f0');
    drawRoundedRect(ctx, marginX, y, Math.max(6, (row.value / maxCat) * contentW), 7, 3.5, '#2C7BE5');
    y += 16;
  }

  y += 18;
  ctx.fillStyle = '#0f172a';
  ctx.font = `700 13px ${FONT_SANS}`;
  ctx.fillText('Payment Method Breakdown', marginX, y);
  y += 22;

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.font = `700 10px ${FONT_SANS}`;
  ctx.fillStyle = '#64748b';
  ctx.fillText('METHOD', marginX, y);
  ctx.textAlign = 'center';
  ctx.fillText('ORDERS', marginX + contentW * 0.62, y);
  ctx.textAlign = 'right';
  ctx.fillText('TOTAL', marginX + contentW, y);
  ctx.textAlign = 'left';
  y += 18;
  ctx.beginPath();
  ctx.moveTo(marginX, y);
  ctx.lineTo(marginX + contentW, y);
  ctx.stroke();
  y += 8;

  for (const row of payload.paymentRows.slice(0, 12)) {
    if (y > pageHeightPx - marginY - 40) break;
    ctx.fillStyle = '#1e293b';
    ctx.font = `600 11px ${FONT_SANS}`;
    ctx.fillText(row.label, marginX, y);
    ctx.textAlign = 'center';
    ctx.font = `500 11px ${FONT_MONO}`;
    ctx.fillText(String(row.count), marginX + contentW * 0.62, y);
    ctx.textAlign = 'right';
    ctx.font = `700 11px ${FONT_MONO}`;
    ctx.fillText(formatMoney(row.total, payload.currencySymbol), marginX + contentW, y);
    ctx.textAlign = 'left';
    y += 22;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(marginX, y - 5);
    ctx.lineTo(marginX + contentW, y - 5);
    ctx.stroke();
  }

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  pdf.setProperties({ title: `Sales Report - ${payload.windowLabel}`, creator: payload.brandName });
  const imgData = canvas.toDataURL('image/jpeg', 0.94);
  pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  pdf.autoPrint({ variant: 'non-conform' });

  return {
    blob: pdf.output('blob'),
    fileName: `Sales-Report-${sanitizeFileName(payload.windowLabel)}.pdf`,
    pageCount: 1,
    pageDataUrls: [imgData]
  };
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('Could not encode PDF for browser viewing.'));
    reader.readAsDataURL(blob);
  });
}

/**
 * Registers a generated PDF with the server so it can be opened in a new browser
 * tab via a real HTTPS `Content-Disposition: inline` URL (avoids blob: restrictions
 * inside sandboxed preview iframes). Falls back to a local blob: URL if offline.
 */
export async function createInlinePdfUrl(
  blob: Blob,
  fileName: string
): Promise<{ url: string; isServerUrl: boolean }> {
  try {
    const pdfBase64 = await blobToBase64(blob);
    const data = await apiRequest<{ url?: string }>('/api/commerce/pdf-preview', {
      method: 'POST',
      body: { fileName, pdfBase64 }
    });
    if (data?.url && data.url.startsWith('/api/commerce/pdf-preview/')) {
      return { url: data.url, isServerUrl: true };
    }
  } catch {
    // Fall back to local object URL if backend is unreachable
  }
  return { url: URL.createObjectURL(blob), isServerUrl: false };
}

/**
 * Generates a crisp calibration/test print PDF matching the configured printer profile,
 * paper size (A4 Portrait / A4 Landscape / 58mm or 80mm Thermal), margins, and toggles.
 */
export async function generateTestPrintPdfBlob(
  config: PrintSetupConfig,
  brandName = 'TheSteps'
): Promise<GeneratedPdfResult> {
  await waitForFonts();

  const isThermal = config.defaultFormat === 'thermal';
  const isLandscape = config.defaultFormat === 'a4-landscape';
  const thermalMm = config.receiptWidthMm === 58 ? 58 : 80;

  const pageWidthMm = isThermal ? thermalMm : isLandscape ? 297 : 210;
  const pageHeightMm = isThermal ? 135 : isLandscape ? 210 : 297;
  const pageWidthPx = isThermal ? (thermalMm === 58 ? 220 : 302) : isLandscape ? 1122 : 794;
  const pageHeightPx = isThermal ? 510 : isLandscape ? 794 : 1122;
  const marginPx = isThermal
    ? 12
    : Math.max(16, Math.round((config.marginMm / 25.4) * 96));
  const contentW = pageWidthPx - marginPx * 2;
  const SCALE = isThermal ? 3 : 2;

  const { canvas, ctx } = createCanvas(pageWidthPx, pageHeightPx, SCALE);

  // Subtle print margin boundary guide
  ctx.save();
  ctx.setLineDash([4, 4]);
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 1;
  ctx.strokeRect(marginPx, marginPx, contentW, pageHeightPx - marginPx * 2);
  ctx.restore();

  let y = marginPx + (isThermal ? 10 : 28);
  const x = marginPx + (isThermal ? 6 : 24);
  const innerW = contentW - (isThermal ? 12 : 48);

  ctx.fillStyle = '#ff4300';
  ctx.font = isThermal ? `900 15px ${FONT_SANS}` : `900 24px ${FONT_SANS}`;
  ctx.fillText(brandName, x, y);
  y += isThermal ? 20 : 32;

  ctx.fillStyle = '#0f172a';
  ctx.font = isThermal ? `700 11px ${FONT_SANS}` : `700 18px ${FONT_SANS}`;
  ctx.fillText('PRINTER CALIBRATION TEST PAGE', x, y);
  y += isThermal ? 16 : 28;

  ctx.fillStyle = '#64748b';
  ctx.font = isThermal ? `400 8px ${FONT_SANS}` : `400 11px ${FONT_SANS}`;
  ctx.fillText(`Generated: ${formatInvoiceDate(new Date().toISOString())}`, x, y);
  y += isThermal ? 16 : 24;

  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(x, y);
  ctx.lineTo(x + innerW, y);
  ctx.stroke();
  y += isThermal ? 12 : 20;

  const paperLabel = isThermal
    ? `${thermalMm}mm Thermal Receipt`
    : isLandscape
    ? 'A4 Landscape (297 × 210 mm)'
    : 'A4 Portrait (210 × 297 mm)';
  const rows: Array<[string, string]> = [
    ['Printer Name', config.printerName],
    ['Printer Type', config.printerType === 'thermal_pos' ? 'Thermal POS' : config.printerType === 'inkjet' ? 'Inkjet' : 'Laser / Office'],
    ['Paper Format', paperLabel],
    ['Margins', `${config.marginMm} mm`],
    ['Default Copies', String(config.copies)],
    ['Default Action', config.defaultAction === 'open_pdf' ? 'Open PDF in Browser' : 'Direct to Printer'],
    ['SKU Codes', config.showSku ? 'Shown' : 'Hidden'],
    ['VAT / Tax Row', config.showTax ? 'Shown' : 'Hidden'],
    ['Invoice Footer', config.showFooter ? 'Shown' : 'Hidden'],
    ['Currency Test', '৳12,450 · বাংলা ফন্ট পরীক্ষা']
  ];

  for (const [label, value] of rows) {
    ctx.fillStyle = '#64748b';
    ctx.font = isThermal ? `600 8px ${FONT_SANS}` : `600 11.5px ${FONT_SANS}`;
    ctx.textAlign = 'left';
    ctx.fillText(label, x, y);

    ctx.fillStyle = '#0f172a';
    ctx.font = isThermal ? `600 8px ${FONT_MONO}` : `600 11.5px ${FONT_MONO}`;
    ctx.textAlign = 'right';
    ctx.fillText(value, x + innerW, y);
    ctx.textAlign = 'left';
    y += isThermal ? 18 : 26;

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(x, y - (isThermal ? 5 : 7));
    ctx.lineTo(x + innerW, y - (isThermal ? 5 : 7));
    ctx.stroke();
  }

  y += isThermal ? 10 : 20;
  ctx.fillStyle = '#047857';
  drawRoundedRect(ctx, x, y, innerW, isThermal ? 28 : 42, 6, '#ecfdf5', '#a7f3d0', 1);
  ctx.fillStyle = '#065f46';
  ctx.font = isThermal ? `600 7.5px ${FONT_SANS}` : `600 11px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('If borders align cleanly, your printer setup is ready.', x + innerW / 2, y + (isThermal ? 10 : 14));
  ctx.textAlign = 'left';
  y += isThermal ? 40 : 60;

  if (config.showFooter && config.invoiceFooterNote) {
    ctx.fillStyle = '#64748b';
    ctx.font = isThermal ? `400 7.5px ${FONT_SANS}` : `400 10.5px ${FONT_SANS}`;
    ctx.textAlign = 'center';
    for (const line of wrapLines(ctx, config.invoiceFooterNote, innerW)) {
      ctx.fillText(line, x + innerW / 2, y);
      y += isThermal ? 11 : 15;
    }
    ctx.textAlign = 'left';
  }

  const pdf = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'mm',
    format: isThermal ? [pageWidthMm, pageHeightMm] : 'a4',
    compress: true
  });
  pdf.setProperties({ title: 'Print Setup Test Page', creator: brandName });
  const imgData = canvas.toDataURL('image/jpeg', 0.94);
  pdf.addImage(imgData, 'JPEG', 0, 0, pageWidthMm, pageHeightMm, undefined, 'FAST');
  if (config.autoPrintPdf) {
    pdf.autoPrint({ variant: 'non-conform' });
  }

  return {
    blob: pdf.output('blob'),
    fileName: `Print-Setup-Test-${isThermal ? `${thermalMm}mm` : isLandscape ? 'A4-Landscape' : 'A4'}.pdf`,
    pageCount: 1,
    pageDataUrls: [imgData]
  };
}
