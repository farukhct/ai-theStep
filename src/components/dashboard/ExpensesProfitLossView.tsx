import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Download,
  TrendingUp,
  TrendingDown,
  Wallet,
  Receipt,
  Calendar
} from 'lucide-react';
import { ExpenseCategory, ExpenseRecord, ProfitLossSummary } from '../../types';
import { apiRequest, ApiError } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Product Purchasing',
  'Marketing',
  'Delivery',
  'Packaging',
  'Employee Salary',
  'Office Rent',
  'Hosting',
  'Electricity',
  'Internet',
  'Other Expenses'
];

const PAYMENT_METHODS = ['bKash', 'Nagad', 'Sonali Bank', 'Bank Transfer', 'Cash', 'Card'];

function escapeCsvCell(value: string | number): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatDhakaDate(dateStr: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(dateStr || '');
  if (!match) return dateStr || '-';
  return `${match[3]}-${match[2]}-${match[1]}`;
}

export const ExpensesProfitLossView: React.FC = () => {
  const { refreshSessionUser } = useAuth();
  const { addToast } = useNotification();

  const [expenses, setExpenses] = useState<ExpenseRecord[]>([]);
  const [summary, setSummary] = useState<ProfitLossSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [filterCategory, setFilterCategory] = useState<string>('all');

  const [category, setCategory] = useState<ExpenseCategory>('Marketing');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('bKash');
  const [reference, setReference] = useState('');
  const [expenseDate, setExpenseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [submitting, setSubmitting] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const qs = new URLSearchParams();
      if (startDate) qs.set('startDate', startDate);
      if (endDate) qs.set('endDate', endDate);
      const [expRes, plRes] = await Promise.all([
        apiRequest<{ expenses: ExpenseRecord[] }>('/api/commerce/expenses'),
        apiRequest<{ summary: ProfitLossSummary }>(
          `/api/commerce/finance/profit-loss${qs.toString() ? `?${qs.toString()}` : ''}`
        )
      ]);
      setExpenses(expRes.expenses);
      setSummary(plRes.summary);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401) {
        addToast('Session Expired', 'Please sign in again to view financial reports.', 'warning');
        refreshSessionUser().catch(() => { /* handled by guard */ });
        return;
      }
      addToast('Load Failed', err?.message || 'Unable to load expenses and P&L data.', 'error');
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, addToast, refreshSessionUser]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      if (filterCategory !== 'all' && e.category !== filterCategory) return false;
      if (startDate && e.expenseDate < startDate) return false;
      if (endDate && e.expenseDate > endDate) return false;
      return true;
    });
  }, [expenses, filterCategory, startDate, endDate]);

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!description.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      addToast('Invalid Expense', 'Enter a description and positive BDT amount.', 'warning');
      return;
    }
    setSubmitting(true);
    try {
      await apiRequest('/api/commerce/expenses', {
        method: 'POST',
        body: {
          category,
          description: description.trim(),
          amount: numericAmount,
          paymentMethod,
          reference: reference.trim(),
          expenseDate
        }
      });
      setDescription('');
      setAmount('');
      setReference('');
      addToast('Expense Recorded', `${category} expense of ৳${numericAmount.toLocaleString()} saved.`, 'success');
      await loadData();
    } catch (err: any) {
      addToast('Save Failed', err?.message || 'Could not record expense.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/commerce/expenses/${id}`, { method: 'DELETE' });
      addToast('Expense Removed', 'Expense record deleted.', 'info');
      await loadData();
    } catch (err: any) {
      addToast('Delete Failed', err?.message || 'Unable to delete expense.', 'error');
    }
  };

  const handleExportCsv = () => {
    const header = ['Date (DD-MM-YYYY)', 'Category', 'Description', 'Payment Method', 'Reference', 'Amount (BDT)', 'Created By'];
    const rows = filteredExpenses.map((e) => [
      formatDhakaDate(e.expenseDate),
      e.category,
      e.description,
      e.paymentMethod,
      e.reference || '',
      e.amount.toFixed(2),
      e.createdBy
    ]);
    const csv = [header, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `thesteps-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const isPositiveProfit = (summary?.netProfit ?? 0) >= 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#E6F0FC] dark:bg-[#2C7BE5]/20 text-[#2C7BE5] flex items-center justify-center shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Expenses &amp; Profit / Loss (BDT ৳)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live P&amp;L derived from recognized orders (excluding cancelled &amp; refunded), COGS, and logged operating expenses · Asia/Dhaka.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 text-xs">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-xs"
            />
            <span className="text-slate-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="px-2.5 py-1.5 bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-xs"
            />
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 text-xs font-semibold rounded-md cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {/* P&L KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Net Sales Revenue</p>
          <p className="text-xl font-bold font-mono-num text-slate-900 dark:text-white mt-1">
            ৳{(summary?.netSalesRevenue ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-slate-500 mt-1">
            {summary?.recognizedOrderCount ?? 0} recognized · {summary?.cancelledOrderCount ?? 0} cancelled
          </p>
        </div>
        <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Gross Profit (after COGS)</p>
          <p className="text-xl font-bold font-mono-num text-emerald-700 dark:text-emerald-400 mt-1">
            ৳{(summary?.grossProfit ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono-num">
            COGS: ৳{(summary?.costOfGoodsSold ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-4">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Operating Expenses</p>
          <p className="text-xl font-bold font-mono-num text-rose-600 dark:text-rose-400 mt-1">
            ৳{(summary?.operatingExpenses ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono-num">
            Refunds: ৳{(summary?.refundsTotal ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-4">
          <div className="flex items-center justify-between">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">Net Profit</p>
            {isPositiveProfit ? (
              <TrendingUp className="w-4 h-4 text-emerald-600" />
            ) : (
              <TrendingDown className="w-4 h-4 text-rose-600" />
            )}
          </div>
          <p
            className={`text-xl font-bold font-mono-num mt-1 ${
              isPositiveProfit ? 'text-emerald-700 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
            }`}
          >
            ৳{(summary?.netProfit ?? 0).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 font-mono-num">
            COD Pending: ৳{(summary?.pendingCodReceivables ?? 0).toLocaleString()}
          </p>
        </div>
      </div>

      {/* Add Expense Form */}
      <form
        onSubmit={handleAddExpense}
        className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4"
      >
        <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2">
          <Receipt className="w-4 h-4 text-[#2C7BE5]" />
          <span>Record Operating Expense</span>
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end">
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Category</label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as ExpenseCategory)}
              className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Description *</label>
            <input
              type="text"
              required
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="e.g. Facebook campaign boost or packaging cartons"
              className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Amount (৳ BDT) *</label>
            <input
              type="number"
              required
              min="0.01"
              step="0.01"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder="0.00"
              className="w-full px-2.5 py-2 text-xs font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Method</label>
            <select
              value={paymentMethod}
              onChange={(e) => setPaymentMethod(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>{pm}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">Date</label>
            <input
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className="w-full px-2.5 py-2 text-xs bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>
        </div>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <input
            type="text"
            value={reference}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Transaction / Voucher Reference (Optional)"
            className="w-full sm:w-80 px-2.5 py-2 text-xs font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
          />
          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#2C7BE5] hover:bg-[#2769B8] disabled:opacity-50 text-white text-xs font-semibold rounded-md cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{submitting ? 'Saving...' : 'Add Expense'}</span>
          </button>
        </div>
      </form>

      {/* Expenses Ledger Table */}
      <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-700/60 flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            Expense Ledger ({filteredExpenses.length})
          </h3>
          <select
            value={filterCategory}
            onChange={(e) => setFilterCategory(e.target.value)}
            className="px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
          >
            <option value="all">All Categories</option>
            {EXPENSE_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>

        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading financial records...</div>
        ) : filteredExpenses.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No expenses logged yet</p>
            <p className="text-xs text-slate-500">Record your first operating expense above to track accurate net profit.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-[#0B1727] text-slate-500 uppercase tracking-wide text-[10px]">
                <tr>
                  <th className="px-4 py-2.5">Date</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Description</th>
                  <th className="px-4 py-2.5">Method</th>
                  <th className="px-4 py-2.5">Ref</th>
                  <th className="px-4 py-2.5 text-right">Amount</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
                {filteredExpenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                    <td className="px-4 py-2.5 font-mono-num whitespace-nowrap">{formatDhakaDate(exp.expenseDate)}</td>
                    <td className="px-4 py-2.5 font-semibold text-slate-800 dark:text-slate-200">{exp.category}</td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">{exp.description}</td>
                    <td className="px-4 py-2.5 text-slate-500">{exp.paymentMethod}</td>
                    <td className="px-4 py-2.5 font-mono-num text-slate-500">{exp.reference || '-'}</td>
                    <td className="px-4 py-2.5 text-right font-mono-num font-bold text-rose-600 dark:text-rose-400">
                      ৳{exp.amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
                    </td>
                    <td className="px-4 py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(exp.id)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        title="Delete expense"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
