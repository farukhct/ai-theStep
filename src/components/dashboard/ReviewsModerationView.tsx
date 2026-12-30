import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Star, CheckCircle2, XCircle, Trash2, ShieldCheck, MessageSquare } from 'lucide-react';
import { ProductReviewRecord, ReviewModerationStatus } from '../../types';
import { apiRequest, ApiError } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

export const ReviewsModerationView: React.FC = () => {
  const { refreshSessionUser } = useAuth();
  const { addToast } = useNotification();

  const [reviews, setReviews] = useState<ProductReviewRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState<'all' | ReviewModerationStatus>('all');
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});

  const loadReviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiRequest<{ reviews: ProductReviewRecord[] }>('/api/commerce/reviews');
      setReviews(res.reviews);
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401) {
        addToast('Session Expired', 'Please sign in again to moderate reviews.', 'warning');
        refreshSessionUser().catch(() => { /* handled by guard */ });
        return;
      }
      addToast('Load Failed', err?.message || 'Unable to load product reviews.', 'error');
    } finally {
      setLoading(false);
    }
  }, [addToast, refreshSessionUser]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  const filtered = useMemo(
    () => reviews.filter((r) => statusFilter === 'all' || r.status === statusFilter),
    [reviews, statusFilter]
  );

  const handleModerate = async (id: string, status: ReviewModerationStatus) => {
    try {
      const adminReply = replyDrafts[id]?.trim();
      const res = await apiRequest<{ review: ProductReviewRecord }>(`/api/commerce/reviews/${id}`, {
        method: 'PATCH',
        body: adminReply ? { status, adminReply } : { status }
      });
      setReviews((prev) => prev.map((r) => (r.id === id ? res.review : r)));
      addToast('Review Updated', `Review marked as ${status}.`, 'success');
    } catch (err: any) {
      addToast('Update Failed', err?.message || 'Could not moderate review.', 'error');
    }
  };

  const handleSaveReply = async (id: string) => {
    const adminReply = (replyDrafts[id] || '').trim();
    if (!adminReply) return;
    try {
      const res = await apiRequest<{ review: ProductReviewRecord }>(`/api/commerce/reviews/${id}`, {
        method: 'PATCH',
        body: { adminReply }
      });
      setReviews((prev) => prev.map((r) => (r.id === id ? res.review : r)));
      addToast('Reply Saved', 'Admin response attached to review.', 'success');
    } catch (err: any) {
      addToast('Reply Failed', err?.message || 'Unable to save reply.', 'error');
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await apiRequest(`/api/commerce/reviews/${id}`, { method: 'DELETE' });
      setReviews((prev) => prev.filter((r) => r.id !== id));
      addToast('Review Deleted', 'Review removed from moderation queue.', 'info');
    } catch (err: any) {
      addToast('Delete Failed', err?.message || 'Unable to delete review.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#E6F0FC] dark:bg-[#2C7BE5]/20 text-[#2C7BE5] flex items-center justify-center shrink-0">
            <MessageSquare className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              Reviews &amp; Ratings Moderation
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Approve authentic customer reviews, spot verified purchases, reply publicly, and remove inappropriate submissions.
            </p>
          </div>
        </div>
        <div className="flex items-center gap-1.5 text-xs">
          {(['all', 'pending', 'approved', 'rejected'] as const).map((tab) => (
            <button
              key={tab}
              type="button"
              onClick={() => setStatusFilter(tab)}
              className={`px-3 py-1.5 rounded-md font-semibold capitalize cursor-pointer transition-colors ${
                statusFilter === tab
                  ? 'bg-[#2C7BE5] text-white'
                  : 'bg-slate-100 dark:bg-[#0B1727] text-slate-600 dark:text-slate-300'
              }`}
            >
              {tab}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg divide-y divide-slate-100 dark:divide-slate-700/50">
        {loading ? (
          <div className="p-8 text-center text-xs text-slate-500">Loading reviews...</div>
        ) : filtered.length === 0 ? (
          <div className="p-10 text-center space-y-1">
            <Star className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">No reviews in this queue</p>
            <p className="text-xs text-slate-500">
              New customer product reviews submitted on the storefront will appear here for moderation.
            </p>
          </div>
        ) : (
          filtered.map((rev) => (
            <div key={rev.id} className="p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-sm font-bold text-slate-900 dark:text-white">{rev.title}</span>
                    <span className="text-xs font-mono-num text-amber-500">
                      {'★'.repeat(rev.rating)}{'☆'.repeat(5 - rev.rating)}
                    </span>
                    {rev.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-700 dark:text-emerald-400">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        Verified Purchase
                      </span>
                    )}
                    <span className="text-[10px] font-bold uppercase text-slate-500">
                      {rev.status}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {rev.customerName} on <span className="font-semibold text-slate-700 dark:text-slate-300">{rev.productName}</span>
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => handleModerate(rev.id, 'approved')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => handleModerate(rev.id, 'rejected')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold bg-amber-50 hover:bg-amber-100 text-amber-700 rounded cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    Reject
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(rev.id)}
                    className="p-1.5 text-slate-400 hover:text-rose-600 rounded cursor-pointer"
                    title="Delete review"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
              <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">{rev.comment}</p>
              {rev.adminReply && (
                <p className="text-xs bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded px-3 py-2 text-slate-600 dark:text-slate-300">
                  <strong className="text-slate-900 dark:text-white">Store Reply:</strong> {rev.adminReply}
                </p>
              )}
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={replyDrafts[rev.id] ?? ''}
                  onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [rev.id]: e.target.value }))}
                  placeholder="Write an official store reply..."
                  className="flex-1 px-2.5 py-1.5 text-xs bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
                />
                <button
                  type="button"
                  onClick={() => handleSaveReply(rev.id)}
                  className="px-3 py-1.5 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-md cursor-pointer"
                >
                  Reply
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
