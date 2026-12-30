import React, { useEffect, useRef, useState } from 'react';
import {
  Printer,
  Save,
  RotateCcw,
  CheckCircle2,
  AlertCircle,
  Loader2,
  ExternalLink,
  X,
  FileText,
  Receipt
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { DEFAULT_PRINT_SETUP } from '../../config/commerceSeed';
import type { PrintDefaultAction, PrintPaperFormat, PrintSetupConfig, PrinterType } from '../../types';
import { createInlinePdfUrl, generateTestPrintPdfBlob } from '../../utils/invoicePdf';

const PRINTER_TYPES: Array<{ id: PrinterType; label: string; desc: string }> = [
  { id: 'laser', label: 'Laser / Office', desc: 'Standard A4 invoice & report printers' },
  { id: 'inkjet', label: 'Inkjet', desc: 'Color office & home printers' },
  { id: 'thermal_pos', label: 'Thermal POS', desc: '58mm / 80mm receipt roll printers' }
];

const PAPER_FORMATS: Array<{ id: PrintPaperFormat; label: string; spec: string }> = [
  { id: 'a4', label: 'A4 Portrait', spec: '210 × 297 mm' },
  { id: 'a4-landscape', label: 'A4 Landscape', spec: '297 × 210 mm' },
  { id: 'thermal', label: 'Thermal Receipt', spec: '58mm / 80mm Roll' }
];

export const PrintSetupView: React.FC = () => {
  const { websiteSettings, saveWebsiteSettings } = useStore();
  const [config, setConfig] = useState<PrintSetupConfig>({
    ...DEFAULT_PRINT_SETUP,
    ...(websiteSettings.printSetup || {})
  });
  const [isSaving, setIsSaving] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; message: string } | null>(null);
  const [testPdf, setTestPdf] = useState<{ url: string; fileName: string; pageDataUrls: string[] } | null>(null);
  const pdfUrlRef = useRef<string | null>(null);
  const pdfIsServerRef = useRef<boolean>(false);

  useEffect(() => {
    if (websiteSettings.printSetup) {
      setConfig({
        ...DEFAULT_PRINT_SETUP,
        ...websiteSettings.printSetup
      });
    }
  }, [websiteSettings.printSetup]);

  const revokeTestUrl = () => {
    if (pdfUrlRef.current && !pdfIsServerRef.current) {
      URL.revokeObjectURL(pdfUrlRef.current);
    }
    pdfUrlRef.current = null;
    pdfIsServerRef.current = false;
  };

  useEffect(() => () => revokeTestUrl(), []);

  const update = <K extends keyof PrintSetupConfig>(key: K, value: PrintSetupConfig[K]) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
    setFeedback(null);
  };

  const handleSave = async () => {
    if (!config.printerName.trim()) {
      setFeedback({ type: 'error', message: 'Please enter a printer profile name before saving.' });
      return;
    }
    setIsSaving(true);
    setFeedback(null);
    try {
      await saveWebsiteSettings({
        printSetup: {
          ...config,
          printerName: config.printerName.trim(),
          marginMm: Math.min(25, Math.max(2, Math.round(Number(config.marginMm) || 12))),
          copies: Math.min(10, Math.max(1, Math.round(Number(config.copies) || 1))),
          invoiceFooterNote: config.invoiceFooterNote.trim()
        }
      });
      setFeedback({
        type: 'success',
        message: 'Print Setup saved. All new invoices will automatically use these printer defaults.'
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        message: err instanceof Error ? err.message : 'Unable to save Print Setup settings.'
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleReset = () => {
    setConfig({ ...DEFAULT_PRINT_SETUP });
    setFeedback({ type: 'success', message: 'Defaults loaded. Click Save Print Setup to apply.' });
  };

  const openTestPdf = async () => {
    if (isTesting) return;
    setIsTesting(true);
    setFeedback(null);
    try {
      const { blob, fileName, pageDataUrls } = await generateTestPrintPdfBlob(
        config,
        websiteSettings.siteName || 'TheSteps'
      );
      revokeTestUrl();
      const { url, isServerUrl } = await createInlinePdfUrl(blob, fileName);
      pdfUrlRef.current = url;
      pdfIsServerRef.current = isServerUrl;
      setTestPdf({ url, fileName, pageDataUrls });
    } catch {
      setFeedback({ type: 'error', message: 'Could not generate test print page right now.' });
    } finally {
      setIsTesting(false);
    }
  };

  const handleTestPrint = () => {
    if (config.defaultAction === 'open_pdf') {
      void openTestPdf();
      return;
    }
    const styleId = 'thesteps-test-page-style';
    document.getElementById(styleId)?.remove();
    const style = document.createElement('style');
    style.id = styleId;
    style.textContent =
      config.defaultFormat === 'thermal'
        ? `@page { size: ${config.receiptWidthMm}mm auto; margin: ${Math.min(config.marginMm, 6)}mm; }`
        : config.defaultFormat === 'a4-landscape'
        ? `@page { size: A4 landscape; margin: ${config.marginMm}mm; }`
        : `@page { size: A4 portrait; margin: ${config.marginMm}mm; }`;
    document.head.appendChild(style);

    let dialogSeen = false;
    const cleanup = () => {
      document.getElementById(styleId)?.remove();
      window.removeEventListener('beforeprint', onBefore);
      window.removeEventListener('afterprint', onAfter);
    };
    const onBefore = () => {
      dialogSeen = true;
    };
    const onAfter = () => {
      dialogSeen = true;
      cleanup();
    };
    window.addEventListener('beforeprint', onBefore);
    window.addEventListener('afterprint', onAfter);

    try {
      window.focus();
      window.print();
    } catch {
      cleanup();
      void openTestPdf();
      return;
    }

    window.setTimeout(() => {
      const printMedia = typeof window.matchMedia === 'function' && window.matchMedia('print').matches;
      if (!dialogSeen && !printMedia) {
        cleanup();
        void openTestPdf();
      }
    }, 650);
  };

  const previewAspectClass =
    config.defaultFormat === 'thermal'
      ? config.receiptWidthMm === 58
        ? 'w-44 min-h-[260px]'
        : 'w-56 min-h-[290px]'
      : config.defaultFormat === 'a4-landscape'
      ? 'w-full max-w-[380px] aspect-[297/210]'
      : 'w-full max-w-[260px] aspect-[210/297]';

  return (
    <div className="space-y-6">
      {/* Test Print PDF Modal */}
      {testPdf && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Test Print PDF Preview"
          className="no-print fixed inset-0 z-[95] bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) {
              revokeTestUrl();
              setTestPdf(null);
            }
          }}
        >
          <div className="w-full max-w-3xl bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200">
            <div className="bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold">{testPdf.fileName}</span>
              <div className="flex items-center gap-2">
                <a
                  href={testPdf.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2C7BE5] hover:bg-[#2769B8] text-white text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open PDF in Browser</span>
                </a>
                <button
                  type="button"
                  onClick={() => {
                    revokeTestUrl();
                    setTestPdf(null);
                  }}
                  aria-label="Close test PDF preview"
                  className="p-1 text-slate-300 hover:text-white cursor-pointer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="bg-neutral-700 p-4 overflow-auto max-h-[75vh] space-y-4">
              {testPdf.pageDataUrls.map((src, idx) => (
                <div
                  key={`test-pdf-${idx}`}
                  className="mx-auto bg-white shadow-2xl"
                  style={{
                    maxWidth: config.defaultFormat === 'thermal' ? '300px' : config.defaultFormat === 'a4-landscape' ? '720px' : '540px'
                  }}
                >
                  <img src={src} alt={`Test print page ${idx + 1}`} className="w-full h-auto block" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#E6F0FC] dark:bg-[#2C7BE5]/20 text-[#2C7BE5] flex items-center justify-center shrink-0">
            <Printer className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Print Setup</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure default printer profile, paper size, thermal roll width, margins, and invoice print behavior.
            </p>
          </div>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:border-slate-400 rounded-md text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Defaults
          </button>
          <button
            type="button"
            onClick={handleTestPrint}
            disabled={isTesting}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-[#2C7BE5]/40 bg-[#E6F0FC]/60 dark:bg-[#2C7BE5]/15 text-[#2C7BE5] dark:text-[#66A3F2] hover:bg-[#E6F0FC] rounded-md disabled:opacity-70 cursor-pointer"
          >
            {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Printer className="w-3.5 h-3.5" />}
            Test Print
          </button>
          <button
            type="button"
            onClick={() => void handleSave()}
            disabled={isSaving}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold bg-[#2C7BE5] hover:bg-[#2769B8] text-white rounded-md disabled:opacity-70 cursor-pointer"
          >
            {isSaving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Save className="w-3.5 h-3.5" />}
            {isSaving ? 'Saving…' : 'Save Print Setup'}
          </button>
        </div>
      </div>

      {feedback && (
        <div
          className={`flex items-center gap-2.5 px-4 py-3 rounded-lg border text-xs font-medium ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900 dark:bg-emerald-950/30 dark:border-emerald-800 dark:text-emerald-200'
              : 'bg-rose-50 border-rose-200 text-rose-900 dark:bg-rose-950/30 dark:border-rose-800 dark:text-rose-200'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0 text-rose-600" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Printer & Paper Configuration */}
        <div className="lg:col-span-7 space-y-6">
          {/* Printer Profile */}
          <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Printer Profile</h3>

            <div>
              <label
                htmlFor="print-setup-name"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Printer Name / Label
              </label>
              <input
                id="print-setup-name"
                type="text"
                maxLength={100}
                value={config.printerName}
                onChange={(e) => update('printerName', e.target.value)}
                placeholder="e.g., HP LaserJet Pro M404 or Xprinter XP-80C"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
            </div>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Printer Type
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                {PRINTER_TYPES.map((pt) => {
                  const active = config.printerType === pt.id;
                  return (
                    <button
                      key={pt.id}
                      type="button"
                      onClick={() => {
                        update('printerType', pt.id);
                        if (pt.id === 'thermal_pos') {
                          update('defaultFormat', 'thermal');
                        }
                      }}
                      className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#2C7BE5] bg-[#E6F0FC]/60 dark:bg-[#2C7BE5]/15'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300 dark:hover:border-slate-600'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold text-slate-900 dark:text-white">
                        {pt.id === 'thermal_pos' ? (
                          <Receipt className={`w-3.5 h-3.5 ${active ? 'text-[#2C7BE5]' : 'text-slate-400'}`} />
                        ) : (
                          <FileText className={`w-3.5 h-3.5 ${active ? 'text-[#2C7BE5]' : 'text-slate-400'}`} />
                        )}
                        <span>{pt.label}</span>
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-1">{pt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {PAPER_FORMATS.map((fmt) => {
                const active = config.defaultFormat === fmt.id;
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => update('defaultFormat', fmt.id)}
                    className={`text-left px-3 py-2.5 rounded-lg border transition-colors cursor-pointer ${
                      active
                        ? 'border-[#2C7BE5] bg-[#E6F0FC]/60 dark:bg-[#2C7BE5]/15 text-[#2C7BE5] dark:text-[#66A3F2]'
                        : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300 hover:border-slate-300'
                    }`}
                  >
                    <p className="text-xs font-bold">{fmt.label}</p>
                    <p className="text-[11px] font-mono-num opacity-80">{fmt.spec}</p>
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
              {config.defaultFormat === 'thermal' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5">
                    Thermal Roll Width
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {([58, 80] as const).map((w) => (
                      <button
                        key={w}
                        type="button"
                        onClick={() => update('receiptWidthMm', w)}
                        className={`py-2 text-xs font-bold rounded-md border cursor-pointer ${
                          config.receiptWidthMm === w
                            ? 'border-[#2C7BE5] bg-[#2C7BE5] text-white'
                            : 'border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {w}mm
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label
                  htmlFor="print-setup-margin"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Page Margin (mm)
                </label>
                <input
                  id="print-setup-margin"
                  type="number"
                  min={2}
                  max={25}
                  value={config.marginMm}
                  onChange={(e) => update('marginMm', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                />
              </div>

              <div>
                <label
                  htmlFor="print-setup-copies"
                  className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
                >
                  Default Copies
                </label>
                <input
                  id="print-setup-copies"
                  type="number"
                  min={1}
                  max={10}
                  value={config.copies}
                  onChange={(e) => update('copies', Number(e.target.value))}
                  className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
                />
              </div>
            </div>
          </div>

          {/* Print Behavior & Content Defaults */}
          <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
            <h3 className="text-sm font-bold text-slate-900 dark:text-white">Print Behavior &amp; Invoice Defaults</h3>

            <div>
              <span className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-2">
                Default Print Action
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {([
                  {
                    id: 'direct_print',
                    label: 'Direct to Printer',
                    desc: 'Send invoice straight to the printer dialog'
                  },
                  {
                    id: 'open_pdf',
                    label: 'Open PDF in Browser',
                    desc: 'Open inline PDF tab first (no download)'
                  }
                ] as Array<{ id: PrintDefaultAction; label: string; desc: string }>).map((opt) => {
                  const active = config.defaultAction === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => update('defaultAction', opt.id)}
                      className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'border-[#2C7BE5] bg-[#E6F0FC]/60 dark:bg-[#2C7BE5]/15'
                          : 'border-slate-200 dark:border-slate-700 hover:border-slate-300'
                      }`}
                    >
                      <p className="text-xs font-bold text-slate-900 dark:text-white">{opt.label}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{opt.desc}</p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {[
                { key: 'showSku' as const, label: 'Show SKU Codes on Invoices' },
                { key: 'showTax' as const, label: 'Show VAT / Tax Breakdown Row' },
                { key: 'showFooter' as const, label: 'Show Thank-You Footer Note' },
                { key: 'autoPrintPdf' as const, label: 'Auto-Trigger PDF Print Dialog' }
              ].map((item) => (
                <label
                  key={item.key}
                  className="flex items-center gap-2.5 px-3 py-2.5 rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-[#0B1727] cursor-pointer select-none"
                >
                  <input
                    type="checkbox"
                    checked={config[item.key]}
                    onChange={(e) => update(item.key, e.target.checked)}
                    className="rounded border-slate-300 text-[#2C7BE5] focus:ring-[#2C7BE5]"
                  />
                  <span className="text-xs font-medium text-slate-800 dark:text-slate-200">{item.label}</span>
                </label>
              ))}
            </div>

            <div>
              <label
                htmlFor="print-setup-footer"
                className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1.5"
              >
                Custom Invoice Footer Note
              </label>
              <input
                id="print-setup-footer"
                type="text"
                maxLength={240}
                value={config.invoiceFooterNote}
                onChange={(e) => update('invoiceFooterNote', e.target.value)}
                placeholder="Thank you for shopping with TheSteps Bangladesh."
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
            </div>
          </div>
        </div>

        {/* Right: Live Page Layout Preview */}
        <div className="lg:col-span-5">
          <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 sticky top-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-bold text-slate-900 dark:text-white">Live Paper Preview</h3>
              <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-mono-num text-slate-600 dark:text-slate-300">
                {config.defaultFormat === 'thermal'
                  ? `${config.receiptWidthMm}mm Roll`
                  : config.defaultFormat === 'a4-landscape'
                  ? 'A4 Landscape'
                  : 'A4 Portrait'}
              </span>
            </div>

            <div className="bg-slate-100 dark:bg-[#0B1727] rounded-lg p-6 flex items-center justify-center min-h-[340px]">
              <div
                className={`${previewAspectClass} bg-white shadow-lg border border-slate-200 rounded-xs flex flex-col justify-between text-slate-800 transition-all duration-200`}
                style={{ padding: `${Math.max(8, Math.min(26, config.marginMm * 1.1))}px` }}
              >
                <div className="space-y-2 border border-dashed border-slate-300 p-2.5 flex-1 flex flex-col justify-between">
                  <div>
                    <div className="flex items-start justify-between border-b border-slate-200 pb-2">
                      <div>
                        <p className="text-xs font-black text-[#ff4300]">
                          {websiteSettings.siteName || 'TheSteps'}
                        </p>
                        <p className="text-[8px] text-slate-400 truncate max-w-[120px]">
                          {config.printerName || 'Printer'}
                        </p>
                      </div>
                      <span className="text-[8px] font-mono-num font-bold bg-slate-900 text-white px-1.5 py-0.5 rounded-xs">
                        INVOICE
                      </span>
                    </div>

                    <div className="mt-2.5 space-y-1.5 text-[8px]">
                      <div className="flex justify-between font-medium">
                        <span>Sample Item</span>
                        <span className="font-mono-num">৳1,450</span>
                      </div>
                      {config.showSku && (
                        <p className="text-[7px] font-mono-num text-slate-400">SKU: TS-SAMPLE-01</p>
                      )}
                      {config.showTax && (
                        <div className="flex justify-between text-slate-500 pt-1 border-t border-slate-100">
                          <span>VAT / Tax</span>
                          <span className="font-mono-num">৳0</span>
                        </div>
                      )}
                      <div className="flex justify-between font-bold text-slate-900 pt-1 border-t border-slate-900">
                        <span>Total</span>
                        <span className="font-mono-num">৳1,450</span>
                      </div>
                    </div>
                  </div>

                  {config.showFooter && (
                    <p className="text-[7px] text-center text-slate-400 pt-2 border-t border-slate-100 line-clamp-2">
                      {config.invoiceFooterNote || 'Thank you for your purchase.'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2 text-[11px] text-slate-600 dark:text-slate-400">
              <div className="bg-slate-50 dark:bg-[#0B1727] rounded-md px-3 py-2 border border-slate-200/70 dark:border-slate-700/60">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Margins</p>
                <p className="font-bold font-mono-num text-slate-900 dark:text-white">{config.marginMm} mm</p>
              </div>
              <div className="bg-slate-50 dark:bg-[#0B1727] rounded-md px-3 py-2 border border-slate-200/70 dark:border-slate-700/60">
                <p className="text-[10px] uppercase tracking-wider text-slate-400">Copies</p>
                <p className="font-bold font-mono-num text-slate-900 dark:text-white">{config.copies}</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
