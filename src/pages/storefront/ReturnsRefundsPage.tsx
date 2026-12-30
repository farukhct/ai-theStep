import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RotateCcw, Search, CheckCircle2, AlertCircle, ShieldCheck } from 'lucide-react';
import { ReturnRequest } from '../../types';
import { useAuth } from '../../context/AuthContext';
import { useStore } from '../../context/StoreContext';

const RETURN_REASONS = [
  'Wrong size or color received',
  'Damaged or defective on arrival',
  'Item not as described',
  'Missing accessory or item',
  'Changed mind (unused & sealed)'
];

export const ReturnsRefundsPage: React.FC = () => {
  const [searchParams] = useSearchParams();
  const { currentUser } = useAuth();
  const {
    orders,
    websiteSettings,
    submitReturnRequest,
    fetchMyReturnRequests,
    trackReturnRequest
  } = useStore();

  const [orderNumber, setOrderNumber] = useState(searchParams.get('order') || '');
  const [reason, setReason] = useState(RETURN_REASONS[0]);
  const [resolution, setResolution] = useState<ReturnRequest['resolution']>('refund');
  const [refundMethod, setRefundMethod] = useState('bKash');
  const [details, setDetails] = useState('');
  const [customerPhone, setCustomerPhone] = useState(currentUser?.phoneNumber || '');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [submittedRecord, setSubmittedRecord] = useState<ReturnRequest | null>(null);

  const [trackQuery, setTrackQuery] = useState('');
  const [trackResult, setTrackResult] = useState<ReturnRequest | null>(null);
  const [trackError, setTrackError] = useState('');
  const [myReturns, setMyReturns] = useState<ReturnRequest[]>([]);

  useEffect(() => {
    if (currentUser) {
      fetchMyReturnRequests().then(setMyReturns);
    }
  }, [currentUser?.uid]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    setSubmittedRecord(null);
    if (!orderNumber.trim()) {
      setFormError('Please enter your order number (e.g., SD-26-8891).');
      return;
    }
    if (details.trim().length < 10) {
      setFormError('Please describe the issue in at least 10 characters.');
      return;
    }
    setSubmitting(true);
    try {
      const record = await submitReturnRequest({
        orderNumber: orderNumber.trim().toUpperCase(),
        customerName: currentUser?.displayName,
        customerEmail: currentUser?.email,
        customerPhone: customerPhone.trim() || currentUser?.phoneNumber,
        reason,
        resolution,
        details: details.trim(),
        refundMethod: resolution === 'refund' ? refundMethod : 'Exchange / Store Credit'
      });
      setSubmittedRecord(record);
      setMyReturns((prev) => [record, ...prev.filter((r) => r.id !== record.id)]);
      setDetails('');
    } catch (err: any) {
      setFormError(err?.message || 'Could not submit return request.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setTrackError('');
    setTrackResult(null);
    if (!trackQuery.trim()) return;
    const found = await trackReturnRequest(trackQuery.trim());
    if (found) setTrackResult(found);
    else setTrackError('No return request matched that RET number or order ID.');
  };

  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="border-b border-neutral-200 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">Returns &amp; Refunds</h1>
          <p className="text-sm text-neutral-500 mt-1">
            Initiate a 7-day return, size exchange, or refund request and track progress in real time.
          </p>
        </div>
        <Link to="/refund-policy" className="text-sm font-medium text-[#008ED2] hover:underline">
          Read Return &amp; Refund Policy
        </Link>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Submit Return Form */}
        <section className="lg:col-span-7 bg-white border border-neutral-200 rounded-lg p-5 sm:p-6 space-y-4">
          <h2 className="text-lg font-bold text-[#292933] flex items-center gap-2">
            <RotateCcw className="w-5 h-5 text-[#ff4300]" />
            <span>Submit a Return Request</span>
          </h2>

          {submittedRecord && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 text-sm text-emerald-800 space-y-1">
              <p className="font-semibold flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4" />
                Return Request Created: <span className="font-mono-num">{submittedRecord.returnNumber}</span>
              </p>
              <p className="text-xs">
                Order {submittedRecord.orderNumber} · Eligible amount {websiteSettings.currencySymbol}{submittedRecord.refundAmount.toLocaleString()} · Status: <strong className="capitalize">{submittedRecord.status}</strong>
              </p>
            </div>
          )}

          {formError && (
            <div className="bg-red-50 border border-red-200 rounded-lg p-3.5 text-sm text-red-700 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{formError}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Order Number *</label>
                <input
                  type="text"
                  required
                  value={orderNumber}
                  onChange={(e) => setOrderNumber(e.target.value)}
                  placeholder="e.g., SD-26-8891"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded font-mono-num focus:outline-none focus:border-[#ff4300]"
                />
                {orders.length > 0 && (
                  <p className="text-[11px] text-neutral-400 mt-1">
                    Sample: {orders.slice(0, 2).map((o) => (
                      <button
                        key={o.id}
                        type="button"
                        onClick={() => setOrderNumber(o.orderNumber)}
                        className="text-[#008ED2] hover:underline mr-2 cursor-pointer font-mono-num"
                      >
                        {o.orderNumber}
                      </button>
                    ))}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Contact Mobile</label>
                <input
                  type="tel"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded font-mono-num focus:outline-none focus:border-[#ff4300]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Reason *</label>
                <select
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                >
                  {RETURN_REASONS.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Preferred Resolution</label>
                <select
                  value={resolution}
                  onChange={(e) => setResolution(e.target.value as ReturnRequest['resolution'])}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                >
                  <option value="refund">Refund (BDT ৳)</option>
                  <option value="exchange">Size / Item Exchange</option>
                  <option value="store_credit">Store Credit Voucher</option>
                </select>
              </div>
            </div>

            {resolution === 'refund' && (
              <div>
                <label className="block text-xs font-semibold text-neutral-700 mb-1">Preferred Refund Channel</label>
                <select
                  value={refundMethod}
                  onChange={(e) => setRefundMethod(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm bg-white border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
                >
                  <option value="bKash">bKash (2–4 working days)</option>
                  <option value="Nagad">Nagad (2–4 working days)</option>
                  <option value="Rocket">Rocket (2–4 working days)</option>
                  <option value="Bank / Card">Original Card / Bank (5–7 banking days)</option>
                </select>
              </div>
            )}

            <div>
              <label className="block text-xs font-semibold text-neutral-700 mb-1">Issue Details *</label>
              <textarea
                rows={4}
                required
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Tell us the item condition, defect, or desired replacement size..."
                className="w-full px-3 py-2.5 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full sm:w-auto px-6 py-2.5 bg-[#ff4300] hover:bg-[#d93800] disabled:opacity-60 text-white text-sm font-semibold rounded cursor-pointer transition-colors"
            >
              {submitting ? 'Submitting...' : 'Submit Return Request'}
            </button>
          </form>
        </section>

        {/* Track Return & Policy Summary */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-neutral-200 rounded-lg p-5 space-y-3">
            <h2 className="text-base font-bold text-[#292933] flex items-center gap-2">
              <Search className="w-4 h-4 text-[#008ED2]" />
              <span>Track Return Status</span>
            </h2>
            <form onSubmit={handleTrack} className="flex gap-2">
              <input
                type="text"
                value={trackQuery}
                onChange={(e) => setTrackQuery(e.target.value)}
                placeholder="RET-12345 or SD-26-8891"
                className="flex-1 px-3 py-2 text-sm border border-neutral-200 rounded font-mono-num focus:outline-none focus:border-[#008ED2]"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#292933] hover:bg-[#008ED2] text-white text-xs font-semibold rounded cursor-pointer"
              >
                Check
              </button>
            </form>
            {trackError && <p className="text-xs text-red-600">{trackError}</p>}
            {trackResult && (
              <div className="bg-neutral-50 border border-neutral-200 rounded p-3.5 text-xs space-y-1">
                <p className="font-bold text-[#292933] font-mono-num">{trackResult.returnNumber}</p>
                <p className="text-neutral-600">Order: <span className="font-mono-num">{trackResult.orderNumber}</span></p>
                <p className="text-neutral-600">Resolution: <span className="capitalize font-medium text-[#292933]">{trackResult.resolution.replace('_', ' ')}</span></p>
                <p className="text-neutral-600">Status: <span className="capitalize font-semibold text-[#1b8a3a]">{trackResult.status.replace('_', ' ')}</span></p>
                {trackResult.adminNote && <p className="text-neutral-600 pt-1 border-t border-neutral-200">Note: {trackResult.adminNote}</p>}
              </div>
            )}
          </div>

          <div className="bg-white border border-neutral-200 rounded-lg p-5 space-y-2.5 text-xs text-neutral-600">
            <h3 className="text-sm font-bold text-[#292933] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#1b8a3a]" />
              <span>7-Day Buyer Protection Summary</span>
            </h3>
            <p>Items must remain unused with original packaging, accessories, and invoice attached.</p>
            <p>MFS refunds (bKash, Nagad, Rocket) complete in 2–4 working days after inspection.</p>
            <p>Need urgent help? Call <span className="font-mono-num font-medium text-[#292933]">{websiteSettings.supportPhoneHours}</span>.</p>
          </div>
        </aside>
      </div>

      {/* Signed-in Return History */}
      {myReturns.length > 0 && (
        <section className="bg-white border border-neutral-200 rounded-lg p-5 sm:p-6 space-y-4">
          <h2 className="text-base font-bold text-[#292933]">Your Return Requests</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm text-left">
              <thead>
                <tr className="border-b border-neutral-200 text-xs text-neutral-500">
                  <th className="py-2 pr-4">Return ID</th>
                  <th className="py-2 pr-4">Order</th>
                  <th className="py-2 pr-4">Reason</th>
                  <th className="py-2 pr-4">Amount</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {myReturns.map((r) => (
                  <tr key={r.id}>
                    <td className="py-2.5 pr-4 font-mono-num font-semibold text-[#292933]">{r.returnNumber}</td>
                    <td className="py-2.5 pr-4 font-mono-num text-neutral-600">{r.orderNumber}</td>
                    <td className="py-2.5 pr-4 text-neutral-600">{r.reason}</td>
                    <td className="py-2.5 pr-4 font-mono-num text-[#292933]">
                      {websiteSettings.currencySymbol}{r.refundAmount.toLocaleString()}
                    </td>
                    <td className="py-2.5 capitalize font-medium text-[#008ED2]">
                      {r.status.replace('_', ' ')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
};
