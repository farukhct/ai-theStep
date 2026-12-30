import React, { useState } from 'react';
import { Plus, Trash2, TicketPercent, ToggleLeft, ToggleRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

export const CouponsManagerView: React.FC = () => {
  const { coupons, websiteSettings, addCoupon, toggleCouponStatus, deleteCoupon } = useStore();
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState(10);
  const [minOrderAmount, setMinOrderAmount] = useState(1000);
  const [maxDiscount, setMaxDiscount] = useState<string>('500');
  const [expiryDate, setExpiryDate] = useState('2026-12-31');
  const [usageLimit, setUsageLimit] = useState(200);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const curr = websiteSettings.currencySymbol;

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await addCoupon({
        code: code.trim().toUpperCase(),
        title: title.trim() || `${code.trim().toUpperCase()} Discount`,
        shopName: websiteSettings.siteName,
        discountType,
        discountValue: Number(discountValue),
        minOrderAmount: Number(minOrderAmount),
        maxDiscount: discountType === 'percentage' && Number(maxDiscount) > 0 ? Number(maxDiscount) : undefined,
        expiryDate,
        usageLimit: Number(usageLimit),
        isActive: true
      });
      setCode('');
      setTitle('');
    } catch (err: any) {
      setError(err?.message || 'Unable to create coupon.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3 bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
        <div className="w-10 h-10 rounded-lg bg-[#E6F0FC] dark:bg-[#2C7BE5]/20 text-[#2C7BE5] flex items-center justify-center shrink-0">
          <TicketPercent className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-white">Coupons & Discounts</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create promo codes, set minimum spend limits, track redemption counts, and toggle active status.
          </p>
        </div>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Create Form */}
      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-white">Create New Coupon</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Code *</label>
            <input
              type="text"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="SAVE20"
              className="w-full px-3 py-2 text-sm uppercase bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Campaign Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Winter Flash Offer"
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Type</label>
            <select
              value={discountType}
              onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            >
              <option value="percentage">Percentage (%)</option>
              <option value="fixed">Fixed Amount ({curr})</option>
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Discount Value ({discountType === 'percentage' ? '%' : curr}) *
            </label>
            <input
              type="number"
              required
              min={1}
              value={discountValue}
              onChange={(e) => setDiscountValue(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Min Order ({curr})</label>
            <input
              type="number"
              min={0}
              value={minOrderAmount}
              onChange={(e) => setMinOrderAmount(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
          {discountType === 'percentage' && (
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Max Discount ({curr})</label>
              <input
                type="number"
                min={0}
                value={maxDiscount}
                onChange={(e) => setMaxDiscount(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
              />
            </div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Expiry Date *</label>
            <input
              type="date"
              required
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">Usage Limit</label>
            <input
              type="number"
              min={0}
              value={usageLimit}
              onChange={(e) => setUsageLimit(Number(e.target.value))}
              className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
            />
          </div>
        </div>
        <div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#2C7BE5] hover:bg-[#2769B8] disabled:opacity-50 text-white text-sm font-semibold rounded-md cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>{saving ? 'Creating...' : 'Create Coupon'}</span>
          </button>
        </div>
      </form>

      {/* Coupons Table */}
      <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0B1727]/60 border-b border-slate-200 dark:border-slate-700/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Code</th>
                <th className="px-4 py-3">Discount</th>
                <th className="px-4 py-3">Min Order</th>
                <th className="px-4 py-3">Usage</th>
                <th className="px-4 py-3">Expires</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {coupons.map((c) => {
                const isExpired = Boolean(c.expiryDate && new Date(`${c.expiryDate}T23:59:59Z`).getTime() < Date.now());
                const pctUsed = c.usageLimit > 0 ? Math.min(100, Math.round((c.usageCount / c.usageLimit) * 100)) : 0;
                return (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-white/5">
                    <td className="px-4 py-3">
                      <p className="font-mono-num font-bold text-[#2C7BE5]">{c.code}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{c.title}</p>
                    </td>
                    <td className="px-4 py-3 font-mono-num font-semibold text-slate-900 dark:text-white">
                      {c.discountType === 'percentage' ? `${c.discountValue}%` : `${curr}${c.discountValue.toLocaleString()}`}
                      {c.maxDiscount ? <span className="block text-[11px] font-normal text-slate-400">max {curr}{c.maxDiscount}</span> : null}
                    </td>
                    <td className="px-4 py-3 font-mono-num text-slate-600 dark:text-slate-300">
                      {curr}{c.minOrderAmount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 min-w-[140px]">
                      <div className="flex justify-between text-xs font-mono-num text-slate-600 dark:text-slate-300 mb-1">
                        <span>{c.usageCount}</span>
                        <span>/ {c.usageLimit || '∞'}</span>
                      </div>
                      <div className="h-1.5 bg-slate-100 dark:bg-slate-700 rounded-full overflow-hidden">
                        <div className="h-full bg-[#2C7BE5]" style={{ width: `${pctUsed}%` }} />
                      </div>
                    </td>
                    <td className="px-4 py-3 font-mono-num text-xs text-slate-600 dark:text-slate-300">
                      {c.expiryDate}
                      {isExpired && <span className="block text-red-500 font-semibold">Expired</span>}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleCouponStatus(c.id)}
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer ${
                          c.isActive && !isExpired ? 'text-emerald-600 dark:text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {c.isActive ? <ToggleRight className="w-5 h-5" /> : <ToggleLeft className="w-5 h-5" />}
                        <span>{c.isActive ? 'Active' : 'Paused'}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => deleteCoupon(c.id)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label={`Delete ${c.code}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
              {coupons.length === 0 && (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-sm text-slate-400">
                    No coupons created yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
