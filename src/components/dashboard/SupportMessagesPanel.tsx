import React from 'react';
import { Inbox, RefreshCw } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { SupportMessage } from '../../types';

export const SupportMessagesPanel: React.FC = () => {
  const { supportMessages, refreshSupportMessages, updateSupportMessageStatus } = useStore();

  return (
    <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Inbox className="w-5 h-5 text-[#2C7BE5]" />
          <div>
            <h3 className="text-base font-bold text-slate-900 dark:text-white">
              Customer Support Messages ({supportMessages.length})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Live inquiries submitted from the storefront Contact & Support page.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={refreshSupportMessages}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold border border-slate-200 dark:border-slate-700 hover:border-[#2C7BE5] rounded-md text-slate-700 dark:text-slate-200 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          Refresh
        </button>
      </div>

      {supportMessages.length === 0 ? (
        <p className="text-sm text-slate-400 py-6 text-center">
          No customer support messages received yet.
        </p>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-700/50">
          {supportMessages.map((msg) => (
            <div key={msg.id} className="py-4 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="font-mono-num font-bold text-[#2C7BE5]">{msg.ticketNumber}</span>
                  <span className="text-slate-400">·</span>
                  <span className="font-semibold text-slate-900 dark:text-white">{msg.name}</span>
                  <span className="text-slate-500">({msg.email})</span>
                  {msg.orderNumber && (
                    <>
                      <span className="text-slate-400">·</span>
                      <span className="font-mono-num text-slate-600 dark:text-slate-300">Order {msg.orderNumber}</span>
                    </>
                  )}
                </div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">{msg.subject}</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{msg.message}</p>
                <p className="text-[11px] text-slate-400 font-mono-num">
                  {new Date(msg.createdAt).toLocaleString()}
                </p>
              </div>
              <select
                value={msg.status}
                onChange={(e) => updateSupportMessageStatus(msg.id, e.target.value as SupportMessage['status'])}
                className="px-2.5 py-1.5 text-xs font-medium bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-800 dark:text-slate-200 shrink-0 cursor-pointer"
              >
                <option value="open">Open</option>
                <option value="in_progress">In Progress</option>
                <option value="resolved">Resolved</option>
              </select>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
