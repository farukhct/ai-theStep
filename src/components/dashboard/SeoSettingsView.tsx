import React, { useCallback, useEffect, useState } from 'react';
import { Search, Save, Globe } from 'lucide-react';
import { SeoSettings } from '../../types';
import { DEFAULT_SEO_SETTINGS } from '../../config/commerceSeed';
import { apiRequest, ApiError } from '../../services/apiClient';
import { useAuth } from '../../context/AuthContext';
import { useNotification } from '../../context/NotificationContext';

export const SeoSettingsView: React.FC = () => {
  const { refreshSessionUser } = useAuth();
  const { addToast } = useNotification();

  const [form, setForm] = useState<SeoSettings>({ ...DEFAULT_SEO_SETTINGS });
  const [saving, setSaving] = useState(false);

  const loadSeo = useCallback(async () => {
    try {
      const res = await apiRequest<{ seo: SeoSettings }>('/api/commerce/seo');
      setForm({ ...DEFAULT_SEO_SETTINGS, ...res.seo });
    } catch (err: any) {
      if (err instanceof ApiError && err.status === 401) {
        refreshSessionUser().catch(() => { /* handled by guard */ });
      }
    }
  }, [refreshSessionUser]);

  useEffect(() => {
    loadSeo();
  }, [loadSeo]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await apiRequest<{ seo: SeoSettings }>('/api/commerce/seo', {
        method: 'PUT',
        body: { seo: form }
      });
      setForm(res.seo);
      addToast('SEO Saved', 'Storefront metadata and indexing settings updated.', 'success');
    } catch (err: any) {
      addToast('Save Failed', err?.message || 'Could not update SEO settings.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const robotsPreview = form.robotsIndex
    ? `User-agent: *\nAllow: /\nDisallow: /admin/\nSitemap: ${(form.canonicalBaseUrl || 'https://www.thesteps.com.bd').replace(/\/$/, '')}/sitemap`
    : `User-agent: *\nDisallow: /`;

  return (
    <form onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#E6F0FC] dark:bg-[#2C7BE5]/20 text-[#2C7BE5] flex items-center justify-center shrink-0">
            <Search className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">
              SEO &amp; Search Management
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage default meta tags, Open Graph social image, canonical domain, indexing rules, and analytics verification.
            </p>
          </div>
        </div>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-1.5 px-5 py-2 bg-[#2C7BE5] hover:bg-[#2769B8] disabled:opacity-50 text-white text-sm font-semibold rounded-md cursor-pointer"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : 'Save SEO Settings'}</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white flex items-center gap-2 border-b border-slate-100 dark:border-slate-700/60 pb-2">
            <Globe className="w-4 h-4 text-[#2C7BE5]" />
            <span>Search Appearance &amp; Metadata</span>
          </h3>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Default Meta Title ({form.metaTitle.length}/160)
            </label>
            <input
              type="text"
              required
              maxLength={160}
              value={form.metaTitle}
              onChange={(e) => setForm({ ...form, metaTitle: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Meta Description ({form.metaDescription.length}/320)
            </label>
            <textarea
              rows={3}
              maxLength={320}
              value={form.metaDescription}
              onChange={(e) => setForm({ ...form, metaDescription: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Default Keywords (comma-separated)
            </label>
            <input
              type="text"
              value={form.defaultKeywords}
              onChange={(e) => setForm({ ...form, defaultKeywords: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Canonical Base URL
              </label>
              <input
                type="url"
                value={form.canonicalBaseUrl}
                onChange={(e) => setForm({ ...form, canonicalBaseUrl: e.target.value })}
                placeholder="https://www.thesteps.com.bd"
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Open Graph Image URL
              </label>
              <input
                type="url"
                value={form.ogImageUrl}
                onChange={(e) => setForm({ ...form, ogImageUrl: e.target.value })}
                placeholder="https://..."
                className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
          </div>
        </section>

        <section className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white border-b border-slate-100 dark:border-slate-700/60 pb-2">
            Indexing &amp; Webmaster Tools
          </h3>
          <label className="flex items-center gap-2.5 text-sm text-slate-700 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={form.robotsIndex}
              onChange={(e) => setForm({ ...form, robotsIndex: e.target.checked })}
              className="accent-[#2C7BE5] w-4 h-4"
            />
            <span>Allow search engines to index public storefront pages</span>
          </label>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Google Analytics Measurement ID
              </label>
              <input
                type="text"
                value={form.googleAnalyticsId}
                onChange={(e) => setForm({ ...form, googleAnalyticsId: e.target.value })}
                placeholder="G-XXXXXXXXXX"
                className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Search Console Verification Token
              </label>
              <input
                type="text"
                value={form.searchConsoleVerification}
                onChange={(e) => setForm({ ...form, searchConsoleVerification: e.target.value })}
                placeholder="Verification code..."
                className="w-full px-3 py-2 text-sm font-mono-num bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">robots.txt Preview</p>
            <pre className="p-3 bg-slate-900 text-slate-100 rounded-md text-xs font-mono-num overflow-x-auto">
              {robotsPreview}
            </pre>
          </div>
        </section>
      </div>
    </form>
  );
};
