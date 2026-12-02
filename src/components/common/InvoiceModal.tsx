import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  Download,
  X,
  CheckCircle,
  ShieldCheck,
  AlertCircle,
  Clock,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Eye,
  FileText
} from 'lucide-react';
import { BangladeshAddress, Order } from '../../types';
import { THESTEPS_CONTACT } from '../../config/constants';
import { getPaymentChannelName } from '../../config/epsPaymentOptions';
import {
  buildPrintableInvoiceHtml,
  doInvoiceAddressesDiffer,
  formatInvoiceAddressLocation,
  formatInvoiceDate,
  getInvoicePaymentStatusLabel,
  type InvoicePrintFormat
} from '../../utils/invoiceHtml';

interface InvoiceModalProps {
  order: Order | null;
  isOpen: boolean;
  onClose: () => void;
}

const ZOOM_PRESETS = [75, 100, 125] as const;

const PAPER_WIDTH_PX: Record<InvoicePrintFormat, number> = {
  a4: 794,
  'a4-landscape': 1040,
  thermal: 320
};

const PAPER_SPEC_LABEL: Record<InvoicePrintFormat, string> = {
  a4: 'A4 Portrait · 210×297mm',
  'a4-landscape': 'A4 Landscape · 297×210mm',
  thermal: '80mm Thermal POS'
};

export const InvoiceModal: React.FC<InvoiceModalProps> = ({ order, isOpen, onClose }) => {
  const [previewEnabled, setPreviewEnabled] = useState<boolean>(true);
  const [printFormat, setPrintFormat] = useState<InvoicePrintFormat>('a4');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [showSku, setShowSku] = useState<boolean>(true);
  const [showTax, setShowTax] = useState<boolean>(true);
  const [showFooter, setShowFooter] = useState<boolean>(true);
  const [previewFrameHeight, setPreviewFrameHeight] = useState<number>(720);
  const [printHint, setPrintHint] = useState<string>('');
  const printFrameRef = useRef<HTMLIFrameElement>(null);

  useEffect(() => {
    if (!isOpen) {
      setPrintHint('');
      return;
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.body.classList.remove('invoice-print-active');
    };
  }, [isOpen, onClose]);

  useEffect(() => {
    setPreviewFrameHeight(
      printFormat === 'thermal' ? 520 : printFormat === 'a4-landscape' ? 580 : 720
    );
  }, [printFormat, order?.id]);

  const syncPreviewFrameHeight = useCallback(() => {
    const frameDoc = printFrameRef.current?.contentDocument;
    if (!frameDoc) return;
    const measuredHeight = Math.max(
      frameDoc.body?.scrollHeight || 0,
      frameDoc.documentElement?.scrollHeight || 0
    );
    if (measuredHeight > 0) {
      setPreviewFrameHeight(Math.max(360, measuredHeight + 12));
    }
  }, []);

  const previewHtml = useMemo(() => {
    if (!order) return '';
    return buildPrintableInvoiceHtml(order, printFormat, THESTEPS_CONTACT, {
      showSku,
      showTax,
      showFooter,
      showEmbeddedToolbar: false
    });
  }, [order, printFormat, showSku, showTax, showFooter]);

  if (!isOpen || !order) return null;

  const billingDiffers = doInvoiceAddressesDiffer(order);
  const ship = order.shippingAddress || ({} as Partial<BangladeshAddress>);
  const bill = order.billingAddress || ({} as Partial<BangladeshAddress>);
  const items = Array.isArray(order.items) ? order.items : [];
  const shipLocation = formatInvoiceAddressLocation(ship);
  const billLocation = formatInvoiceAddressLocation(bill);
  const shipName = ship.fullName || order.customerName || 'Customer';
  const shipPhone = ship.phone || order.contactNumber || '';
  const paperWidthPx = PAPER_WIDTH_PX[printFormat];
  const scaleFactor = zoomLevel / 100;

  const handlePrint = () => {
    setPrintHint('');
    const previousTitle = document.title;
    const invoiceTitle = `Invoice-${order.orderNumber} - ${THESTEPS_CONTACT.brand}`;
    document.title = invoiceTitle;

    let printStarted = false;
    const restoreTitle = () => {
      document.title = previousTitle;
    };

    const frameWindow = printFrameRef.current?.contentWindow;
    const frameDocReady = Boolean(
      frameWindow &&
        frameWindow.document?.readyState === 'complete' &&
        frameWindow.document?.getElementById('invoice-sheet-root')
    );

    if (frameWindow && frameDocReady) {
      try {
        const onFrameAfterPrint = () => {
          printStarted = true;
          restoreTitle();
          frameWindow.removeEventListener('afterprint', onFrameAfterPrint);
        };
        frameWindow.addEventListener('afterprint', onFrameAfterPrint);
        frameWindow.focus();
        frameWindow.print();

        window.setTimeout(() => {
          if (!printStarted) {
            restoreTitle();
            setPrintHint(
              'If the browser preview blocked the print popup, click Save HTML and open the downloaded invoice to print or Save as PDF.'
            );
          }
        }, 700);
        return;
      } catch {
        // Fall back to main-window @media print flow below
      }
    }

    document.body.classList.add('invoice-print-active');
    const cleanupMain = () => {
      printStarted = true;
      document.body.classList.remove('invoice-print-active');
      restoreTitle();
      window.removeEventListener('afterprint', cleanupMain);
    };
    window.addEventListener('afterprint', cleanupMain);

    try {
      window.focus();
      window.print();
    } catch {
      cleanupMain();
      setPrintHint(
        'Unable to open print dialog automatically. Please use Save HTML to print or Save as PDF.'
      );
      return;
    }

    window.setTimeout(() => {
      if (!printStarted) {
        const mediaPrintActive =
          typeof window.matchMedia === 'function' && window.matchMedia('print').matches;
        if (!mediaPrintActive) {
          setPrintHint(
            'If the browser preview blocked the print popup, click Save HTML and open the downloaded invoice to print or Save as PDF.'
          );
        }
      }
    }, 700);
  };

  const handleDownloadInvoice = () => {
    const html = buildPrintableInvoiceHtml(order, printFormat, THESTEPS_CONTACT, {
      showSku,
      showTax,
      showFooter,
      showEmbeddedToolbar: true
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Invoice-${order.orderNumber}.html`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleStepZoom = (delta: number) => {
    setZoomLevel((prev) => Math.min(150, Math.max(50, prev + delta)));
  };

  const StatusIcon =
    order.paymentStatus === 'paid'
      ? CheckCircle
      : order.paymentStatus === 'failed'
      ? AlertCircle
      : Clock;

  const modalMaxWidthClass = previewEnabled
    ? printFormat === 'a4-landscape'
      ? 'max-w-6xl'
      : 'max-w-5xl'
    : printFormat === 'thermal'
    ? 'max-w-md'
    : printFormat === 'a4-landscape'
    ? 'max-w-5xl'
    : 'max-w-3xl';

  const modalContent = (
    <div
      id="invoice-print-portal"
      role="dialog"
      aria-modal="true"
      aria-label={`Tax Invoice ${order.orderNumber}`}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[90] flex items-start justify-center p-3 sm:p-6 bg-neutral-950/65 backdrop-blur-xs overflow-y-auto"
    >
      <div
        className={`invoice-modal-sheet relative w-full ${modalMaxWidthClass} bg-white rounded-2xl shadow-2xl border border-neutral-200 overflow-hidden my-auto animate-in fade-in zoom-in-95 duration-200`}
      >
        {/* Top Control Bar (Hidden during print) */}
        <div className="no-print bg-neutral-900 text-white px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400" />
            <span className="text-xs font-semibold tracking-wide uppercase">
              {previewEnabled ? 'Print Previewer' : 'Official Tax Invoice'} · {order.orderNumber}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-lg bg-neutral-800 p-0.5 border border-neutral-700 text-[11px] font-semibold"
              role="group"
              aria-label="Invoice print format"
            >
              <button
                type="button"
                onClick={() => setPrintFormat('a4')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  printFormat === 'a4'
                    ? 'bg-white text-neutral-900'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                A4 Portrait
              </button>
              <button
                type="button"
                onClick={() => setPrintFormat('a4-landscape')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  printFormat === 'a4-landscape'
                    ? 'bg-white text-neutral-900'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                A4 Landscape
              </button>
              <button
                type="button"
                onClick={() => setPrintFormat('thermal')}
                className={`px-2.5 py-1 rounded-md transition-colors cursor-pointer ${
                  printFormat === 'thermal'
                    ? 'bg-white text-neutral-900'
                    : 'text-neutral-300 hover:text-white'
                }`}
              >
                80mm POS
              </button>
            </div>

            <button
              type="button"
              onClick={() => setPreviewEnabled((prev) => !prev)}
              aria-pressed={previewEnabled}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                previewEnabled
                  ? 'bg-emerald-500/20 text-emerald-200 border-emerald-500/40 hover:bg-emerald-500/30'
                  : 'bg-neutral-800 text-neutral-200 border-neutral-700 hover:bg-neutral-700'
              }`}
              title="Switch between live paper Print Previewer and Sheet View"
            >
              {previewEnabled ? <Eye className="w-3.5 h-3.5" /> : <FileText className="w-3.5 h-3.5" />}
              <span>{previewEnabled ? 'Print Preview' : 'Sheet View'}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadInvoice}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-800 text-white hover:bg-neutral-700 border border-neutral-700 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
              title="Download offline printable HTML invoice"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Save HTML</span>
            </button>

            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-neutral-900 hover:bg-neutral-100 rounded-lg text-xs font-bold transition-colors cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print / Save PDF</span>
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close invoice preview"
              className="p-1.5 text-neutral-400 hover:text-white rounded-lg transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Print Previewer Secondary Controls Bar */}
        {previewEnabled && (
          <div className="no-print bg-neutral-100 border-b border-neutral-200 px-4 sm:px-6 py-2 flex flex-wrap items-center justify-between gap-3 text-xs text-neutral-700">
            {/* Zoom Controls */}
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-500 mr-1">
                Zoom:
              </span>
              <button
                type="button"
                onClick={() => handleStepZoom(-15)}
                disabled={zoomLevel <= 50}
                aria-label="Zoom out preview"
                className="p-1 rounded bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 cursor-pointer"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <div className="inline-flex rounded-md bg-white border border-neutral-300 p-0.5">
                {ZOOM_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setZoomLevel(preset)}
                    className={`px-2 py-0.5 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                      zoomLevel === preset
                        ? 'bg-neutral-900 text-white'
                        : 'text-neutral-600 hover:text-neutral-900'
                    }`}
                  >
                    {preset}%
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => handleStepZoom(15)}
                disabled={zoomLevel >= 150}
                aria-label="Zoom in preview"
                className="p-1 rounded bg-white border border-neutral-300 text-neutral-700 hover:bg-neutral-50 disabled:opacity-40 cursor-pointer"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] font-semibold text-neutral-600 ml-1">
                {zoomLevel}%
              </span>
              {zoomLevel !== 100 && (
                <button
                  type="button"
                  onClick={() => setZoomLevel(100)}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white border border-neutral-300 text-[11px] font-medium text-neutral-600 hover:text-neutral-900 cursor-pointer"
                  title="Reset zoom to 100%"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            {/* Print Visibility Toggles */}
            <div className="flex flex-wrap items-center gap-4">
              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showSku}
                  onChange={(e) => setShowSku(e.target.checked)}
                  className="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                />
                <span className="font-medium text-neutral-700">SKU Codes</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showTax}
                  onChange={(e) => setShowTax(e.target.checked)}
                  className="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                />
                <span className="font-medium text-neutral-700">Tax Row</span>
              </label>

              <label className="inline-flex items-center gap-1.5 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={showFooter}
                  onChange={(e) => setShowFooter(e.target.checked)}
                  className="rounded border-neutral-300 text-neutral-900 focus:ring-neutral-900"
                />
                <span className="font-medium text-neutral-700">Footer</span>
              </label>

              <span className="hidden md:inline-block px-2.5 py-0.5 rounded bg-white border border-neutral-300 font-mono text-[11px] text-neutral-600">
                {PAPER_SPEC_LABEL[printFormat]}
              </span>
            </div>
          </div>
        )}

        {printHint && (
          <div className="no-print bg-amber-50 border-b border-amber-200 px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3 text-xs text-amber-900">
            <span>{printHint}</span>
            <button
              type="button"
              onClick={handleDownloadInvoice}
              className="px-2.5 py-1 rounded bg-amber-900 text-white font-semibold shrink-0 cursor-pointer"
            >
              Save HTML
            </button>
          </div>
        )}

        {/* Live WYSIWYG Print Previewer Desk OR Hidden Print Iframe */}
        {previewEnabled ? (
          <div className="no-print bg-neutral-200/85 p-4 sm:p-8 overflow-auto max-h-[75vh]">
            <div
              className="mx-auto bg-white shadow-xl ring-1 ring-neutral-300 rounded-sm overflow-hidden transition-[width,height] duration-150"
              style={{
                width: `${Math.round(paperWidthPx * scaleFactor)}px`,
                height: `${Math.round(previewFrameHeight * scaleFactor)}px`,
                maxWidth: zoomLevel <= 100 ? '100%' : undefined
              }}
            >
              <div
                style={{
                  width: `${paperWidthPx}px`,
                  height: `${previewFrameHeight}px`,
                  transform: `scale(${scaleFactor})`,
                  transformOrigin: 'top left'
                }}
              >
                <iframe
                  ref={printFrameRef}
                  title={`Print Previewer ${order.orderNumber}`}
                  srcDoc={previewHtml}
                  onLoad={syncPreviewFrameHeight}
                  className="w-full h-full border-0 bg-white block"
                />
              </div>
            </div>
          </div>
        ) : (
          <iframe
            ref={printFrameRef}
            title={`Printable Invoice ${order.orderNumber}`}
            srcDoc={previewHtml}
            className="no-print invoice-hidden-print-frame fixed w-0 h-0 border-0 opacity-0 pointer-events-none"
            aria-hidden="true"
          />
        )}

        {/* Standard React Sheet (displayed in Sheet View or during native Ctrl+P fallback) */}
        <div
          className={`${previewEnabled ? 'hidden print:block ' : ''}${
            printFormat === 'thermal' ? 'p-5 text-[11px]' : 'p-6 sm:p-12'
          } text-neutral-900 bg-white`}
          id="printable-invoice"
        >
          {/* Header */}
          <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-b border-neutral-200 pb-8">
            <div>
              <div className="flex items-baseline gap-2">
                <span className="text-3xl font-black tracking-tight text-[#ff4300]">
                  {THESTEPS_CONTACT.brand}
                </span>
                <span className="text-xs font-bold tracking-widest text-[#292933] uppercase">
                  BANGLADESH
                </span>
              </div>
              <p className="text-xs text-neutral-500 mt-1">{THESTEPS_CONTACT.tagline}</p>
              <p className="text-xs text-neutral-500">BIN / Tax ID: 004918239-0101</p>
              <p className="text-xs text-neutral-500">{THESTEPS_CONTACT.address}</p>
              <p className="text-xs text-neutral-500">
                {THESTEPS_CONTACT.phone} | {THESTEPS_CONTACT.email}
              </p>
            </div>

            <div className={printFormat === 'thermal' ? '' : 'sm:text-right'}>
              <span className="inline-block px-3 py-1 rounded bg-neutral-900 text-white font-mono font-bold text-xs uppercase tracking-wider mb-2">
                TAX INVOICE
              </span>
              <p className="text-base font-bold font-mono text-neutral-950">{order.orderNumber}</p>
              <p className="text-xs text-neutral-500 mt-1">
                Date: {formatInvoiceDate(order.orderDate)}
              </p>
              <p className="text-xs text-neutral-500">
                Tracking:{' '}
                <span className="font-mono font-semibold text-neutral-800">
                  {order.trackingNumber || 'N/A'}
                </span>
              </p>
              <div
                className={`mt-2 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold capitalize border ${
                  order.paymentStatus === 'paid'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : order.paymentStatus === 'refunded'
                    ? 'bg-sky-50 text-sky-700 border-sky-200'
                    : order.paymentStatus === 'failed'
                    ? 'bg-rose-50 text-rose-700 border-rose-200'
                    : 'bg-amber-50 text-amber-700 border-amber-200'
                }`}
              >
                <StatusIcon className="w-3.5 h-3.5" />
                <span>{getInvoicePaymentStatusLabel(order)}</span>
              </div>
            </div>
          </div>

          {/* Customer & Billing Details */}
          <div
            className={`grid grid-cols-1 ${
              printFormat === 'thermal'
                ? 'gap-4'
                : billingDiffers
                ? 'sm:grid-cols-3 gap-6'
                : 'sm:grid-cols-2 gap-6'
            } py-6 border-b border-neutral-200 text-xs`}
          >
            <div>
              <h5 className="font-bold text-neutral-400 uppercase tracking-wider mb-2">
                Deliver To:
              </h5>
              <p className="font-bold text-neutral-950 text-sm">{shipName}</p>
              {ship.detailedAddress && (
                <p className="text-neutral-600 mt-0.5">{ship.detailedAddress}</p>
              )}
              {shipLocation && <p className="text-neutral-600">{shipLocation}</p>}
              {shipPhone && (
                <p className="text-neutral-700 font-mono font-semibold mt-1">
                  Phone: {shipPhone}
                </p>
              )}
              {(ship.email || order.email) && (
                <p className="text-neutral-600">Email: {ship.email || order.email}</p>
              )}
              {ship.deliveryNotes && (
                <p className="text-neutral-500 mt-1">Delivery Note: {ship.deliveryNotes}</p>
              )}
            </div>

            {billingDiffers && (
              <div>
                <h5 className="font-bold text-neutral-400 uppercase tracking-wider mb-2">
                  Billed To:
                </h5>
                <p className="font-bold text-neutral-950 text-sm">
                  {bill.fullName || order.customerName}
                </p>
                {bill.detailedAddress && (
                  <p className="text-neutral-600 mt-0.5">{bill.detailedAddress}</p>
                )}
                {billLocation && <p className="text-neutral-600">{billLocation}</p>}
                {bill.phone && (
                  <p className="text-neutral-700 font-mono font-semibold mt-1">
                    Phone: {bill.phone}
                  </p>
                )}
              </div>
            )}

            <div className={printFormat === 'thermal' ? '' : 'sm:text-right'}>
              <h5 className="font-bold text-neutral-400 uppercase tracking-wider mb-2">
                Payment Breakdown:
              </h5>
              <p className="text-neutral-700">
                Method:{' '}
                <span className="font-bold text-neutral-950">
                  {getPaymentChannelName(order.paymentMethod)}
                </span>
              </p>
              {order.transactionId && (
                <p className="text-neutral-700 font-mono">
                  TRX ID:{' '}
                  <span className="font-semibold text-neutral-900">{order.transactionId}</span>
                </p>
              )}
              {order.emiPlan && order.emiPlan !== 'full' && (
                <p className="text-neutral-700">
                  EMI Plan:{' '}
                  <span className="font-semibold text-neutral-900 uppercase">{order.emiPlan}</span>
                </p>
              )}
              <p className="text-neutral-700">
                Fulfillment Status:{' '}
                <span className="font-semibold text-neutral-900 capitalize">
                  {String(order.orderStatus || 'confirmed').replace(/_/g, ' ')}
                </span>
              </p>
              {order.remarks && (
                <p className="text-neutral-500 italic mt-1 text-[11px]">Note: {order.remarks}</p>
              )}
            </div>
          </div>

          {/* Line Items Table */}
          <div className="py-6">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b-2 border-neutral-900 text-neutral-500 uppercase tracking-wider text-[11px]">
                  <th className="py-2.5">Item Description</th>
                  {printFormat !== 'thermal' && <th className="py-2.5">Size / Color</th>}
                  <th className="py-2.5 text-right">Unit Price</th>
                  <th className="py-2.5 text-center">Qty</th>
                  <th className="py-2.5 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {items.map((item, index) => (
                  <tr
                    key={`${item.variantId || 'item'}-${index}`}
                    className="print-break-inside-avoid"
                  >
                    <td className="py-3 pr-2">
                      <p className="font-bold text-neutral-900">{item.name}</p>
                      {(showSku || printFormat === 'thermal') && (
                        <p className="text-[10px] text-neutral-400 font-mono">
                          {showSku ? `SKU: ${item.variantSku || 'N/A'}` : ''}
                          {printFormat === 'thermal'
                            ? `${showSku ? ' · ' : ''}${item.size} / ${item.color}`
                            : ''}
                        </p>
                      )}
                    </td>
                    {printFormat !== 'thermal' && (
                      <td className="py-3 text-neutral-600">
                        <span className="font-medium text-neutral-900">{item.size}</span> ·{' '}
                        {item.color}
                      </td>
                    )}
                    <td className="py-3 text-right font-mono text-neutral-700">
                      ৳{Number(item.price || 0).toLocaleString()}
                    </td>
                    <td className="py-3 text-center font-bold text-neutral-900">
                      {Number(item.quantity || 1)}
                    </td>
                    <td className="py-3 text-right font-mono font-bold text-neutral-950">
                      ৳{Number(item.total || 0).toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Totals Section */}
          <div className="flex justify-end pt-4 border-t border-neutral-200 print-break-inside-avoid">
            <div className="w-full sm:w-64 space-y-2 text-xs">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal:</span>
                <span className="font-mono text-neutral-900">
                  ৳{Number(order.subtotal || 0).toLocaleString()}
                </span>
              </div>
              {Number(order.discount || 0) > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>
                    Special Discount{order.couponCode ? ` (${order.couponCode})` : ''}:
                  </span>
                  <span className="font-mono">-৳{Number(order.discount || 0).toLocaleString()}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>Delivery Charge:</span>
                <span className="font-mono text-neutral-900">
                  {Number(order.shippingFee || 0) === 0
                    ? 'FREE'
                    : `৳${Number(order.shippingFee || 0).toLocaleString()}`}
                </span>
              </div>
              {showTax && (
                <div className="flex justify-between text-neutral-600">
                  <span>VAT / Tax (Included):</span>
                  <span className="font-mono text-neutral-900">
                    ৳{Number(order.tax || 0).toLocaleString()}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-2 border-t-2 border-neutral-900 font-bold text-base text-neutral-950">
                <span>Grand Total:</span>
                <span className="font-mono">
                  ৳{Number(order.grandTotal || 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Footer note */}
          {showFooter && (
            <div className="mt-12 pt-6 border-t border-neutral-200 text-center text-[11px] text-neutral-500 print-break-inside-avoid">
              <p className="font-semibold text-neutral-700">
                Thank you for shopping with TheSteps Bangladesh (thesteps.com.bd).
              </p>
              <p className="mt-0.5">
                For exchange or inquiries, email {THESTEPS_CONTACT.email} or call{' '}
                {THESTEPS_CONTACT.phoneHours} within 7 days of delivery.
              </p>
              <p className="text-[10px] text-neutral-400 mt-2 font-mono">
                This is an authenticated computer-generated invoice requiring no physical signature.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
