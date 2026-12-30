import React, { useEffect, useState } from 'react';
import { RotateCcw, RefreshCw } from 'lucide-react';
import { ReturnStatus } from '../../types';
import { useStore } from '../../context/StoreContext';

const STATUS_OPTIONS: ReturnStatus[] = [
  'requested',
  'reviewing',
  'approved',
  'pickup_scheduled',
  'refunded',
  'rejected'
];

export const ReturnRequestsPanel: React.FC = () => {
  const { returnRequests, websiteSettings, refreshReturnRequests, updateReturnRequestStatus } = useStore();
  const [filterStatus, setFilterStatus] = useState<'all' | ReturnStatus>('all');
  const [notes, setNotes] = useState<Record<string, string>>({});

  useEffect(() => {
    refreshReturnRequests();
  }, []);

  const visible = returnRequests.filter((r) => filterStatus === 'all' || r.status === filterStatus);

  return (
    <div className="bg-white dark:bg-[#121E2D] border border-[#D8E2EF] dark:border-[#232E3C] rounded-lg p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-base font-semibold text-[#344050] dark:text-[#EDF2F9] flex items-center gap-2">
            <RotateCcw className="w-4 h-4 text-[#2C7BE5]" />
            <span>Customer Return &amp; Refund Requests</span>
            <span className="text-xs font-mono-num text-[#748194]">({returnRequests.length})</span>
          </h3>
          <p className="text-xs text-[#748194] mt-0.5">
            Review and process customer return, exchange, and BDT refund requests submitted from the storefront.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <select
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value as any)}
            className="px-2.5 py-1.5 text-xs bg-white dark:bg-[#0B1727] border border-[#D8E2EF] dark:border-[#232E3C] rounded text-[#344050] dark:text-[#EDF2F9]"
          >
            <option value="all">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s} value={s}>{s.replace('_', ' ')}</option>
            ))}
          </select>
          <button
            type="button"
            onClick={refreshReturnRequests}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-[#EDF2F9] dark:bg-[#232E3C] text-[#344050] dark:text-[#EDF2F9] rounded hover:opacity-90 cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="text-xs text-[#748194] py-6 text-center">
          No customer return requests match this filter.
        </p>
      ) : (
        <div className="divide-y divide-[#EDF2F9] dark:divide-[#232E3C]">
          {visible.map((req) => (
            <div key={req.id} className="py-4 first:pt-0 space-y-2.5 text-xs">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="font-semibold text-[#344050] dark:text-[#EDF2F9]">
                    <span className="font-mono-num">{req.returnNumber}</span> · Order{' '}
                    <span className="font-mono-num">{req.orderNumber}</span> · {req.customerName}
                  </p>
                  <p className="text-[#748194] mt-0.5">
                    {req.reason} · Resolution: <span className="capitalize">{req.resolution.replace('_', ' ')}</span> ·{' '}
                    <span className="font-mono-num font-semibold text-[#2C7BE5]">
                      {websiteSettings.currencySymbol}{req.refundAmount.toLocaleString()}
                    </span>{' '}
                    ({req.refundMethod})
                  </p>
                  <p className="text-[#5E6E82] dark:text-[#9DA9BB] mt-1">{req.details}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={req.status}
                    onChange={(e) =>
                      updateReturnRequestStatus(req.id, e.target.value as ReturnStatus, notes[req.id] ?? req.adminNote)
                    }
                    className="px-2.5 py-1.5 rounded border border-[#D8E2EF] dark:border-[#232E3C] bg-white dark:bg-[#0B1727] text-[#344050] dark:text-[#EDF2F9] font-medium capitalize"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s.replace('_', ' ')}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={notes[req.id] ?? req.adminNote ?? ''}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [req.id]: e.target.value }))}
                  placeholder="Optional admin resolution note..."
                  className="flex-1 min-w-[200px] px-2.5 py-1.5 rounded border border-[#D8E2EF] dark:border-[#232E3C] bg-[#F9FAFD] dark:bg-[#0B1727] text-[#344050] dark:text-[#EDF2F9]"
                />
                <button
                  type="button"
                  onClick={() => updateReturnRequestStatus(req.id, req.status, notes[req.id] ?? req.adminNote ?? '')}
                  className="px-3 py-1.5 rounded bg-[#2C7BE5] hover:bg-[#1E63C1] text-white font-medium cursor-pointer"
                >
                  Save Note
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
