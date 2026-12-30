import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { Search, CheckCircle2, Clock, Package, Truck, Printer, AlertCircle, RotateCcw } from 'lucide-react';
import { Order } from '../../types';
import { useStore } from '../../context/StoreContext';
import { apiRequest } from '../../services/apiClient';

interface OrderTrackingPageProps {
  onPreviewInvoice: (order: Order) => void;
}

const TIMELINE_STEPS = [
  { key: 'pending_payment', label: 'Order Placed', icon: Clock },
  { key: 'confirmed', label: 'Confirmed', icon: CheckCircle2 },
  { key: 'processing', label: 'Processing', icon: Package },
  { key: 'shipped', label: 'Shipped', icon: Truck },
  { key: 'delivered', label: 'Delivered', icon: CheckCircle2 }
];

function getStepIndex(status: Order['orderStatus']): number {
  if (status === 'pending_payment' || status === 'paid') return 0;
  if (status === 'confirmed') return 1;
  if (status === 'processing' || status === 'packed') return 2;
  if (status === 'shipped') return 3;
  if (status === 'delivered') return 4;
  return -1;
}

export const OrderTrackingPage: React.FC<OrderTrackingPageProps> = ({ onPreviewInvoice }) => {
  const { orders, websiteSettings } = useStore();
  const { orderNumber } = useParams<{ orderNumber?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = orderNumber || searchParams.get('q') || '';
  const [query, setQuery] = useState(initialQuery);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<Order | null>(null);

  const performLookup = async (raw: string) => {
    const clean = raw.trim();
    if (!clean) return;
    setLoading(true);
    setError('');
    setResult(null);
    try {
      const res = await apiRequest<{ order: Order }>(`/api/commerce/orders/track/${encodeURIComponent(clean)}`);
      if (res?.order) {
        setResult(res.order);
        return;
      }
    } catch {
      // Fallback to local orders list
      const lower = clean.toLowerCase();
      const digits = lower.replace(/\D/g, '');
      const localMatch = orders.find(
        (o) =>
          o.orderNumber.toLowerCase() === lower ||
          (o.trackingNumber || '').toLowerCase() === lower ||
          (digits.length >= 6 && o.contactNumber.replace(/\D/g, '').endsWith(digits))
      );
      if (localMatch) {
        setResult(localMatch);
        return;
      }
      setError('No matching order found. Double-check your Order ID (e.g., SD-26-8891), tracking code, or phone number.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialQuery) {
      performLookup(initialQuery);
    }
  }, [initialQuery]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!query.trim()) return;
    setSearchParams({ q: query.trim() }, { replace: true });
    performLookup(query.trim());
  };

  const activeIdx = result ? getStepIndex(result.orderStatus) : -1;

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="text-center max-w-2xl mx-auto">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">Track Your Order</h1>
        <p className="text-sm text-neutral-500 mt-1.5">
          Enter your order number, courier tracking ID, or mobile number to check live delivery status.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-neutral-200 rounded-lg p-4 sm:p-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g., SD-26-8891 or SD-TRK-88912 or 01712998877"
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
          />
        </div>
        <button
          type="submit"
          disabled={loading}
          className="px-6 py-2.5 bg-[#ff4300] hover:bg-[#d93800] disabled:opacity-60 text-white text-sm font-semibold rounded cursor-pointer transition-colors"
        >
          {loading ? 'Checking...' : 'Track Order'}
        </button>
      </form>

      {/* Quick sample helper */}
      {!result && !error && orders.length > 0 && (
        <p className="text-center text-xs text-neutral-500">
          Try sample order:{' '}
          {orders.slice(0, 2).map((o, i) => (
            <React.Fragment key={o.id}>
              {i > 0 && ' · '}
              <button
                type="button"
                onClick={() => {
                  setQuery(o.orderNumber);
                  setSearchParams({ q: o.orderNumber }, { replace: true });
                  performLookup(o.orderNumber);
                }}
                className="font-mono-num font-medium text-[#ff4300] hover:underline cursor-pointer"
              >
                {o.orderNumber}
              </button>
            </React.Fragment>
          ))}
        </p>
      )}

      {error && (
        <div className="bg-red-50 border border-red-200 rounded-lg p-4 flex items-start gap-2.5 text-sm text-red-700">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {result && (
        <div className="bg-white border border-neutral-200 rounded-lg p-5 sm:p-8 space-y-8">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-neutral-200 pb-5">
            <div>
              <p className="text-xs text-neutral-500">Order Reference</p>
              <h2 className="text-xl font-bold text-[#292933] font-mono-num">{result.orderNumber}</h2>
              <p className="text-xs text-neutral-500 mt-1">
                Placed {new Date(result.orderDate).toLocaleDateString()} · Tracking{' '}
                <span className="font-mono-num text-[#292933]">{result.trackingNumber || 'Pending assignment'}</span> · Payment:{' '}
                <span className="capitalize font-medium text-[#292933]">{result.paymentStatus}</span>
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                to={`/returns?order=${encodeURIComponent(result.orderNumber)}`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-neutral-300 hover:border-[#ff4300] hover:text-[#ff4300] rounded text-sm font-medium text-[#292933] transition-colors"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Request Return</span>
              </Link>
              <button
                type="button"
                onClick={() => onPreviewInvoice(result)}
                className="inline-flex items-center gap-2 px-4 py-2 border border-neutral-300 hover:border-[#292933] rounded text-sm font-medium text-[#292933] cursor-pointer transition-colors"
              >
                <Printer className="w-4 h-4" />
                <span>View / Print Invoice</span>
              </button>
            </div>
          </div>

          {/* Step Timeline */}
          {activeIdx >= 0 ? (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
              {TIMELINE_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const completed = idx <= activeIdx;
                return (
                  <div key={step.key} className="flex flex-col items-center text-center gap-2">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center border-2 ${
                        completed
                          ? 'bg-[#1b8a3a] border-[#1b8a3a] text-white'
                          : 'bg-white border-neutral-200 text-neutral-400'
                      }`}
                    >
                      <Icon className="w-5 h-5" />
                    </div>
                    <span className={`text-xs font-medium ${completed ? 'text-[#292933]' : 'text-neutral-400'}`}>
                      {step.label}
                    </span>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="bg-amber-50 border border-amber-200 rounded p-3.5 text-sm text-amber-800">
              Current status: <strong className="uppercase">{result.orderStatus}</strong>
            </div>
          )}

          {/* Items & Address */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 border-t border-neutral-200 pt-6">
            <div className="md:col-span-7 space-y-3">
              <h3 className="text-sm font-bold text-[#292933]">Order Items</h3>
              <div className="divide-y divide-neutral-200">
                {result.items.map((item, idx) => (
                  <div key={`${item.variantId}-${idx}`} className="py-2.5 flex items-center justify-between gap-3 text-sm">
                    <div className="min-w-0">
                      <p className="font-medium text-[#292933] truncate">{item.name}</p>
                      <p className="text-xs text-neutral-500">
                        {item.color} · Qty <span className="font-mono-num">{item.quantity}</span>
                      </p>
                    </div>
                    <span className="font-mono-num font-semibold text-[#292933] shrink-0">
                      {websiteSettings.currencySymbol}{item.total.toLocaleString()}
                    </span>
                  </div>
                ))}
              </div>
              <div className="flex justify-between pt-3 border-t border-neutral-200 text-sm font-bold text-[#292933]">
                <span>Total</span>
                <span className="font-mono-num text-[#ff4300]">
                  {websiteSettings.currencySymbol}{result.grandTotal.toLocaleString()}
                </span>
              </div>
            </div>

            <div className="md:col-span-5 space-y-4">
              <div>
                <h3 className="text-sm font-bold text-[#292933] mb-1">Shipping Address</h3>
                <p className="text-sm text-neutral-600">{result.shippingAddress.fullName}</p>
                <p className="text-xs text-neutral-500 mt-0.5 leading-relaxed">
                  {result.shippingAddress.detailedAddress}, {result.shippingAddress.upazila}, {result.shippingAddress.district}, {result.shippingAddress.division}
                </p>
                <p className="text-xs text-neutral-500 font-mono-num mt-0.5">{result.contactNumber}</p>
              </div>

              {result.statusHistory?.length > 0 && (
                <div>
                  <h3 className="text-sm font-bold text-[#292933] mb-2">Status Log</h3>
                  <div className="space-y-2 text-xs">
                    {result.statusHistory.slice().reverse().map((h, i) => (
                      <div key={i} className="flex items-start justify-between gap-2 text-neutral-600">
                        <span className="capitalize font-medium text-[#292933]">{h.status.replace('_', ' ')}</span>
                        <span className="text-neutral-400 font-mono-num shrink-0">
                          {new Date(h.timestamp).toLocaleDateString()}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
