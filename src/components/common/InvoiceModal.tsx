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
  FileText,
  Copy,
  Check,
  Loader2,
  ArrowLeft,
  ExternalLink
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
import { createInlinePdfUrl, generateInvoicePdfBlob } from '../../utils/invoicePdf';
import { useStore } from '../../context/StoreContext';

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
  const { websiteSettings } = useStore();
  const printSetup = websiteSettings.printSetup;
  const [previewEnabled, setPreviewEnabled] = useState<boolean>(true);
  const [printFormat, setPrintFormat] = useState<InvoicePrintFormat>(printSetup?.defaultFormat || 'a4');
  const [zoomLevel, setZoomLevel] = useState<number>(100);
  const [showSku, setShowSku] = useState<boolean>(printSetup?.showSku ?? true);
  const [showTax, setShowTax] = useState<boolean>(printSetup?.showTax ?? true);
  const [showFooter, setShowFooter] = useState<boolean>(printSetup?.showFooter ?? true);
  const [previewFrameHeight, setPreviewFrameHeight] = useState<number>(720);
  const [printHint, setPrintHint] = useState<string>('');
  const [copiedSummary, setCopiedSummary] = useState<boolean>(false);
  const [isGeneratingPdf, setIsGeneratingPdf] = useState<boolean>(false);
  const [pdfPreview, setPdfPreview] = useState<{
    url: string;
    fileName: string;
    pageCount: number;
    pageDataUrls: string[];
  } | null>(null);
  const printFrameRef = useRef<HTMLIFrameElement>(null);
  const pdfUrlRef = useRef<string | null>(null);
  const pdfUrlIsServerRef = useRef<boolean>(false);

  const revokePdfUrl = useCallback(() => {
    if (pdfUrlRef.current && !pdfUrlIsServerRef.current) {
      URL.revokeObjectURL(pdfUrlRef.current);
    }
    pdfUrlRef.current = null;
    pdfUrlIsServerRef.current = false;
  }, []);

  const clearPdfPreview = useCallback(() => {
    revokePdfUrl();
    setPdfPreview(null);
  }, [revokePdfUrl]);

  const removeDynamicPageStyle = useCallback(() => {
    const existing = document.getElementById('thesteps-dynamic-page-style');
    if (existing) existing.remove();
  }, []);

  const applyDynamicPageStyle = useCallback((format: InvoicePrintFormat) => {
    removeDynamicPageStyle();
    const style = document.createElement('style');
    style.id = 'thesteps-dynamic-page-style';
    const marginMm = printSetup?.marginMm ?? 12;
    const rollWidthMm = printSetup?.receiptWidthMm === 58 ? 58 : 80;
    style.textContent =
      format === 'thermal'
        ? `@page { size: ${rollWidthMm}mm auto; margin: ${Math.min(marginMm, 6)}mm; }`
        : format === 'a4-landscape'
        ? `@page { size: A4 landscape; margin: ${marginMm}mm; }`
        : `@page { size: A4 portrait; margin: ${marginMm}mm; }`;
    document.head.appendChild(style);
  }, [removeDynamicPageStyle, printSetup?.marginMm, printSetup?.receiptWidthMm]);

  useEffect(() => {
    if (!isOpen) {
      setPrintHint('');
      setCopiedSummary(false);
      setIsGeneratingPdf(false);
      clearPdfPreview();
      document.body.classList.remove('invoice-print-active');
      removeDynamicPageStyle();
      return;
    }
    if (printSetup) {
      setPrintFormat(printSetup.defaultFormat || 'a4');
      setShowSku(printSetup.showSku);
      setShowTax(printSetup.showTax);
      setShowFooter(printSetup.showFooter);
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
      removeDynamicPageStyle();
    };
  }, [isOpen, onClose, removeDynamicPageStyle, clearPdfPreview]);

  useEffect(() => {
    return () => {
      revokePdfUrl();
    };
  }, [revokePdfUrl]);

  useEffect(() => {
    setPreviewFrameHeight(
      printFormat === 'thermal' ? 520 : printFormat === 'a4-landscape' ? 580 : 720
    );
    clearPdfPreview();
  }, [printFormat, order?.id, showSku, showTax, showFooter, clearPdfPreview]);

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

  const handleOpenPdfInBrowser = useCallback(async (fromBlockedPrint = false) => {
    if (!order || isGeneratingPdf) return;
    setCopiedSummary(false);
    setIsGeneratingPdf(true);

    try {
      const { blob, fileName, pageCount, pageDataUrls } = await generateInvoicePdfBlob(
        order,
        printFormat,
        THESTEPS_CONTACT,
        { showSku, showTax, showFooter }
      );
      revokePdfUrl();
      const { url: pdfUrl, isServerUrl } = await createInlinePdfUrl(blob, fileName);
      pdfUrlRef.current = pdfUrl;
      pdfUrlIsServerRef.current = isServerUrl;
      setPdfPreview({ url: pdfUrl, fileName, pageCount, pageDataUrls });
      setPrintHint(
        fromBlockedPrint
          ? `Your browser preview frame does not allow direct printing. ${fileName} is ready below — click "Open PDF in Browser" to open it in a tab and print straight to your printer (no download needed).`
          : `PDF ready (${fileName}, ${pageCount} page${pageCount > 1 ? 's' : ''}) — no download needed. Click "Open PDF in Browser" to open and print directly.`
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Could not generate PDF.';
      setPrintHint(`Unable to prepare PDF view (${msg}). Click Save HTML to export and print.`);
    } finally {
      setIsGeneratingPdf(false);
    }
  }, [order, isGeneratingPdf, printFormat, showSku, showTax, showFooter, revokePdfUrl]);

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
    if (printSetup?.defaultAction === 'open_pdf') {
      void handleOpenPdfInBrowser(false);
      return;
    }
    setPrintHint('');
    setCopiedSummary(false);

    const previousTitle = document.title;
    const invoiceTitle = `Invoice-${order.orderNumber} - ${THESTEPS_CONTACT.brand}`;
    let printDialogDetected = false;
    let cleanedUp = false;

    applyDynamicPageStyle(printFormat);
    document.body.classList.add('invoice-print-active');
    document.title = invoiceTitle;

    const cleanupMain = () => {
      if (cleanedUp) return;
      cleanedUp = true;
      document.body.classList.remove('invoice-print-active');
      document.title = previousTitle;
      removeDynamicPageStyle();
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', onAfterPrint);
    };

    const onBeforePrint = () => {
      printDialogDetected = true;
    };

    const onAfterPrint = () => {
      printDialogDetected = true;
      cleanupMain();
    };

    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', onAfterPrint);

    let mainPrintThrew = false;
    try {
      window.focus();
      window.print();
    } catch {
      mainPrintThrew = true;
    }

    if (mainPrintThrew) {
      cleanupMain();
      void handleOpenPdfInBrowser(true);
      return;
    }

    window.setTimeout(() => {
      const mediaPrintActive =
        typeof window.matchMedia === 'function' && window.matchMedia('print').matches;
      if (!printDialogDetected && !mediaPrintActive) {
        cleanupMain();
        void handleOpenPdfInBrowser(true);
      }
    }, 650);
  };

  const handleCopySummary = async () => {
    const lines = [
      `${THESTEPS_CONTACT.brand} - Tax Invoice ${order.orderNumber}`,
      `Date: ${formatInvoiceDate(order.orderDate)} | Status: ${getInvoicePaymentStatusLabel(order)}`,
      `Customer: ${shipName}${shipPhone ? ` (${shipPhone})` : ''}`,
      ship.detailedAddress ? `Address: ${ship.detailedAddress}${shipLocation ? `, ${shipLocation}` : ''}` : '',
      '---',
      ...items.map((item) => `${item.name} x${item.quantity} - ৳${Number(item.total || 0).toLocaleString()}`),
      '---',
      `Subtotal: ৳${Number(order.subtotal || 0).toLocaleString()}`,
      Number(order.discount || 0) > 0 ? `Discount: -৳${Number(order.discount || 0).toLocaleString()}` : '',
      `Delivery: ${Number(order.shippingFee || 0) === 0 ? 'FREE' : `৳${Number(order.shippingFee || 0).toLocaleString()}`}`,
      `Grand Total: ৳${Number(order.grandTotal || 0).toLocaleString()}`
    ].filter(Boolean);

    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopiedSummary(true);
      window.setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      setPrintHint('Unable to copy automatically. Please use Save HTML to export this invoice.');
    }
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

            {pdfPreview ? (
              <a
                href={pdfPreview.url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-1.5 px-3 py-1.5 bg-emerald-600 text-white hover:bg-emerald-500 border border-emerald-500 rounded-lg text-xs font-bold transition-colors cursor-pointer"
                title="Open the real PDF in a new browser tab to print directly"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Open PDF in Browser</span>
              </a>
            ) : (
              <button
                type="button"
                onClick={() => void handleOpenPdfInBrowser(false)}
                disabled={isGeneratingPdf}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-neutral-800 text-white hover:bg-neutral-700 border border-neutral-700 disabled:opacity-70 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                title="Open PDF directly in browser without downloading"
              >
                {isGeneratingPdf ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <ExternalLink className="w-3.5 h-3.5" />
                )}
                <span>{isGeneratingPdf ? 'Preparing PDF…' : 'Open PDF'}</span>
              </button>
            )}

            <button
              type="button"
              onClick={handlePrint}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-white text-neutral-900 hover:bg-neutral-100 rounded-lg text-xs font-bold transition-colors cursor-pointer"
              title="Send invoice directly to your printer"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print</span>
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
          <div className="no-print bg-emerald-50 border-b border-emerald-200 px-4 sm:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-950">
            <span>{printHint}</span>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {pdfPreview && (
                <>
                  <button
                    type="button"
                    onClick={clearPdfPreview}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 bg-white text-emerald-900 font-semibold hover:bg-emerald-100 cursor-pointer"
                  >
                    <ArrowLeft className="w-3.5 h-3.5" />
                    <span>Back to Preview</span>
                  </button>
                  <a
                    href={pdfPreview.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-emerald-800 text-white font-semibold hover:bg-emerald-900 cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open PDF in Browser</span>
                  </a>
                </>
              )}
              <button
                type="button"
                onClick={handleCopySummary}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-emerald-300 bg-white text-emerald-900 font-semibold hover:bg-emerald-100 cursor-pointer"
              >
                {copiedSummary ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedSummary ? 'Copied' : 'Copy Text'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadInvoice}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-neutral-300 bg-neutral-900 text-white font-semibold hover:bg-neutral-800 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Save HTML</span>
              </button>
            </div>
          </div>
        )}

        {/* In-Browser PDF Page Viewer (always renders crisp pages — zero plugin block, zero auto-download) */}
        {pdfPreview ? (
          <div className="no-print bg-neutral-700 p-4 sm:p-6 overflow-auto max-h-[75vh] space-y-5">
            {pdfPreview.pageDataUrls.map((src, idx) => (
              <div
                key={`pdf-page-${idx}`}
                className="mx-auto bg-white shadow-2xl rounded-xs overflow-hidden"
                style={{
                  maxWidth: printFormat === 'thermal' ? '340px' : printFormat === 'a4-landscape' ? '960px' : '794px'
                }}
              >
                <img
                  src={src}
                  alt={`PDF Invoice ${order.orderNumber} page ${idx + 1}`}
                  className="w-full h-auto block"
                />
              </div>
            ))}
          </div>
        ) : (
          previewEnabled && (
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
          )
        )}

        {/* Standard React Sheet (displayed in Sheet View and native Ctrl+P) */}
        <div
          className={`${pdfPreview || previewEnabled ? 'hidden print:block ' : ''}${
            printFormat === 'thermal' ? 'p-5 text-[11px]' : 'p-6 sm:p-12'
          } text-neutral-900 bg-white`}
          id="printable-invoice"
          data-print-format={printFormat}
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
                {printSetup?.invoiceFooterNote || 'Thank you for shopping with TheSteps Bangladesh (thesteps.com.bd).'}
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
