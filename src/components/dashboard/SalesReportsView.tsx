import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Printer, BarChart3, Loader2, X, ExternalLink } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { getPaymentChannelName } from '../../config/epsPaymentOptions';
import { createInlinePdfUrl, generateSalesReportPdfBlob } from '../../utils/invoicePdf';

type ReportWindow = '7days' | '30days' | '90days' | 'all';

export const SalesReportsView: React.FC = () => {
  const { orders, products, categories, websiteSettings, exportSalesCsv, exportFinancialCsv } = useStore();
  const [windowKey, setWindowKey] = useState<ReportWindow>('all');

  const filteredOrders = useMemo(() => {
    const now = Date.now();
    return orders.filter((ord) => {
      if (ord.orderStatus === 'cancelled') return false;
      if (windowKey === 'all') return true;
      const days = windowKey === '7days' ? 7 : windowKey === '30days' ? 30 : 90;
      return now - new Date(ord.orderDate).getTime() <= days * 86400 * 1000;
    });
  }, [orders, windowKey]);

  const metrics = useMemo(() => {
    const revenue = filteredOrders.reduce((s, o) => s + o.grandTotal, 0);
    const discounts = filteredOrders.reduce((s, o) => s + o.discount, 0);
    const shipping = filteredOrders.reduce((s, o) => s + o.shippingFee, 0);
    const cogs = filteredOrders.reduce(
      (s, o) => s + o.items.reduce((is, it) => is + (it.purchasePrice || 0) * it.quantity, 0),
      0
    );
    const netProfit = Math.max(0, revenue - shipping - cogs);
    const unitsSold = filteredOrders.reduce(
      (s, o) => s + o.items.reduce((is, it) => is + it.quantity, 0),
      0
    );
    const aov = filteredOrders.length > 0 ? Math.round(revenue / filteredOrders.length) : 0;
    return { revenue, discounts, shipping, cogs, netProfit, unitsSold, aov };
  }, [filteredOrders]);

  const byCategory = useMemo(() => {
    const map = new Map<string, { name: string; revenue: number; units: number }>();
    filteredOrders.forEach((o) => {
      o.items.forEach((item) => {
        const prod = products.find((p) => p.id === item.productId);
        const catId = prod?.category || 'other';
        const catName = categories.find((c) => c.id === catId)?.name || catId;
        const curr = map.get(catId) || { name: catName, revenue: 0, units: 0 };
        curr.revenue += item.total || item.price * item.quantity;
        curr.units += item.quantity;
        map.set(catId, curr);
      });
    });
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders, products, categories]);

  const byPayment = useMemo(() => {
    const map = new Map<string, { channel: string; orders: number; revenue: number }>();
    filteredOrders.forEach((o) => {
      const label = getPaymentChannelName(o.paymentMethod);
      const curr = map.get(label) || { channel: label, orders: 0, revenue: 0 };
      curr.orders += 1;
      curr.revenue += o.grandTotal;
      map.set(label, curr);
    });
    return Array.from(map.values()).sort((a, b) => b.revenue - a.revenue);
  }, [filteredOrders]);

  const downloadCsv = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const curr = websiteSettings.currencySymbol;
  const [isGeneratingPdf, setIsGeneratingPdf] = useState(false);
  const [pdfError, setPdfError] = useState('');
  const [reportPdf, setReportPdf] = useState<{
    url: string;
    fileName: string;
    pageDataUrls: string[];
  } | null>(null);
  const pdfUrlRef = useRef<string | null>(null);
  const pdfUrlIsServerRef = useRef<boolean>(false);

  const revokeReportPdfUrl = () => {
    if (pdfUrlRef.current && !pdfUrlIsServerRef.current) {
      URL.revokeObjectURL(pdfUrlRef.current);
    }
    pdfUrlRef.current = null;
    pdfUrlIsServerRef.current = false;
  };

  useEffect(() => {
    return () => {
      revokeReportPdfUrl();
    };
  }, []);

  const closeReportPdf = () => {
    revokeReportPdfUrl();
    setReportPdf(null);
  };

  const handleOpenReportPdf = async () => {
    if (isGeneratingPdf) return;
    setPdfError('');
    setIsGeneratingPdf(true);
    try {
      const labelMap: Record<ReportWindow, string> = {
        '7days': 'Last 7 Days',
        '30days': 'Last 30 Days',
        '90days': 'Last 90 Days',
        all: 'All Time'
      };
      const { blob, fileName, pageDataUrls } = await generateSalesReportPdfBlob({
        brandName: websiteSettings.siteName || 'TheSteps',
        windowLabel: labelMap[windowKey],
        currencySymbol: curr,
        revenue: metrics.revenue,
        netProfit: metrics.netProfit,
        aov: metrics.aov,
        unitsSold: metrics.unitsSold,
        discounts: metrics.discounts,
        orderCount: filteredOrders.length,
        categoryRows: byCategory.map((c) => ({ label: c.name, value: c.revenue })),
        paymentRows: byPayment.map((p) => ({ label: p.channel, count: p.orders, total: p.revenue }))
      });
      revokeReportPdfUrl();
      const { url, isServerUrl } = await createInlinePdfUrl(blob, fileName);
      pdfUrlRef.current = url;
      pdfUrlIsServerRef.current = isServerUrl;
      setReportPdf({ url, fileName, pageDataUrls });
    } catch {
      setPdfError('Unable to prepare PDF right now. Please try exporting Sales CSV or P&L CSV.');
    } finally {
      setIsGeneratingPdf(false);
    }
  };

  const handlePrintReport = () => {
    setPdfError('');
    let opened = false;
    const onBefore = () => { opened = true; };
    const onAfter = () => {
      opened = true;
      window.removeEventListener('beforeprint', onBefore);
      window.removeEventListener('afterprint', onAfter);
    };
    window.addEventListener('beforeprint', onBefore);
    window.addEventListener('afterprint', onAfter);
    try {
      window.focus();
      window.print();
    } catch {
      onAfter();
      void handleOpenReportPdf();
      return;
    }
    window.setTimeout(() => {
      const active = typeof window.matchMedia === 'function' && window.matchMedia('print').matches;
      if (!opened && !active) {
        onAfter();
        void handleOpenReportPdf();
      }
    }, 650);
  };

  return (
    <div className="space-y-6">
      {pdfError && (
        <div className="no-print bg-rose-50 border border-rose-200 text-rose-900 rounded-lg px-4 py-2.5 text-xs flex items-center justify-between gap-2">
          <span>{pdfError}</span>
          <button
            type="button"
            onClick={() => setPdfError('')}
            className="font-semibold underline cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      {reportPdf && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Sales Report PDF"
          className="fixed inset-0 z-[95] bg-neutral-950/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) closeReportPdf();
          }}
        >
          <div className="w-full max-w-4xl bg-white rounded-2xl overflow-hidden shadow-2xl border border-slate-200">
            <div className="bg-slate-900 text-white px-4 py-3 flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-semibold">{reportPdf.fileName}</span>
              <div className="flex items-center gap-2">
                <a
                  href={reportPdf.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#2C7BE5] hover:bg-[#2769B8] text-white text-xs font-semibold"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Open PDF in Browser</span>
                </a>
                <button
                  type="button"
                  onClick={closeReportPdf}
                  className="p-1 text-slate-300 hover:text-white cursor-pointer"
                  aria-label="Close PDF viewer"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>
            <div className="bg-neutral-700 p-4 overflow-auto max-h-[76vh] space-y-4">
              {reportPdf.pageDataUrls.map((src, idx) => (
                <div key={`report-page-${idx}`} className="mx-auto max-w-[794px] bg-white shadow-2xl">
                  <img
                    src={src}
                    alt={`Sales Report page ${idx + 1}`}
                    className="w-full h-auto block"
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#E6F0FC] dark:bg-[#2C7BE5]/20 text-[#2C7BE5] flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Sales Reports</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Revenue breakdown, profit margin, department performance, and payment channel exports.
            </p>
          </div>
        </div>
        <div className="no-print flex flex-wrap items-center gap-2">
          <select
            value={windowKey}
            onChange={(e) => setWindowKey(e.target.value as ReportWindow)}
            className="px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
          >
            <option value="7days">Last 7 Days</option>
            <option value="30days">Last 30 Days</option>
            <option value="90days">Last 90 Days</option>
            <option value="all">All Time</option>
          </select>
          <button
            type="button"
            onClick={() => downloadCsv(exportSalesCsv(), `sales-report-${windowKey}.csv`)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:border-[#2C7BE5] rounded-md text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Sales CSV
          </button>
          <button
            type="button"
            onClick={() => downloadCsv(exportFinancialCsv(), `pnl-report-${windowKey}.csv`)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:border-[#2C7BE5] rounded-md text-slate-700 dark:text-slate-200 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            P&L CSV
          </button>
          <button
            type="button"
            onClick={() => void handleOpenReportPdf()}
            disabled={isGeneratingPdf}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:border-[#2C7BE5] rounded-md text-slate-700 dark:text-slate-200 disabled:opacity-70 cursor-pointer"
          >
            {isGeneratingPdf ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <ExternalLink className="w-3.5 h-3.5" />}
            {isGeneratingPdf ? 'Preparing…' : 'Open PDF'}
          </button>
          <button
            type="button"
            onClick={handlePrintReport}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-[#2C7BE5] hover:bg-[#2769B8] text-white rounded-md cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            Print
          </button>
        </div>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Gross Revenue</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono-num mt-1">
            {curr}{metrics.revenue.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono-num">{filteredOrders.length} active orders</p>
        </div>
        <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Est. Gross Profit</p>
          <p className="text-2xl font-bold text-emerald-600 dark:text-emerald-400 font-mono-num mt-1">
            {curr}{metrics.netProfit.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono-num">
            {metrics.revenue > 0 ? Math.round((metrics.netProfit / metrics.revenue) * 100) : 0}% margin
          </p>
        </div>
        <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Avg. Order Value</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono-num mt-1">
            {curr}{metrics.aov.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono-num">{metrics.unitsSold} units sold</p>
        </div>
        <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
          <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Discounts Given</p>
          <p className="text-2xl font-bold text-slate-900 dark:text-white font-mono-num mt-1">
            {curr}{metrics.discounts.toLocaleString()}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono-num">Shipping: {curr}{metrics.shipping.toLocaleString()}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Category Revenue Chart */}
        <div className="lg:col-span-7 bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Revenue by Category</h3>
          <div className="space-y-4">
            {byCategory.length === 0 ? (
              <div className="h-56 flex items-center justify-center text-sm text-slate-400">
                No sales in selected period.
              </div>
            ) : (
              (() => {
                const maxRev = Math.max(...byCategory.map((c) => c.revenue), 1);
                return byCategory.map((cat) => {
                  const pct = Math.max(4, Math.round((cat.revenue / maxRev) * 100));
                  return (
                    <div key={cat.name} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs gap-3">
                        <span className="font-medium text-slate-800 dark:text-slate-200 truncate">
                          {cat.name} <span className="text-slate-400 font-mono-num">({cat.units} sold)</span>
                        </span>
                        <span className="font-mono-num font-bold text-slate-900 dark:text-white shrink-0">
                          {curr}{cat.revenue.toLocaleString()}
                        </span>
                      </div>
                      <div className="h-2.5 w-full bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-[#2C7BE5] rounded-full transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                });
              })()
            )}
          </div>
        </div>

        {/* Payment Channel Breakdown */}
        <div className="lg:col-span-5 bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white mb-4">Revenue by Payment Channel</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700 text-left text-xs text-slate-500">
                  <th className="pb-2">Channel</th>
                  <th className="pb-2 text-right">Orders</th>
                  <th className="pb-2 text-right">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {byPayment.map((row) => (
                  <tr key={row.channel}>
                    <td className="py-2.5 text-slate-800 dark:text-slate-200 font-medium">{row.channel}</td>
                    <td className="py-2.5 text-right font-mono-num text-slate-500">{row.orders}</td>
                    <td className="py-2.5 text-right font-mono-num font-semibold text-slate-900 dark:text-white">
                      {curr}{row.revenue.toLocaleString()}
                    </td>
                  </tr>
                ))}
                {byPayment.length === 0 && (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-slate-400 text-xs">
                      No payment records for this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};
