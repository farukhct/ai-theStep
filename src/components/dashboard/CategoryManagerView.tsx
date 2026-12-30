import React, { useState } from 'react';
import { Plus, Trash2, ArrowUp, ArrowDown, Save, FolderTree, Star } from 'lucide-react';
import { StoreCategory } from '../../types';
import { useStore } from '../../context/StoreContext';

const ICON_OPTIONS = [
  'Smartphone',
  'Headphones',
  'Laptop',
  'Wind',
  'Sparkles',
  'Shirt',
  'Armchair',
  'Home',
  'Cpu',
  'Smile',
  'ShoppingBasket',
  'Dumbbell',
  'Tag',
  'Watch',
  'Camera'
];

export const CategoryManagerView: React.FC = () => {
  const { categories, products, saveCategories } = useStore();
  const [draft, setDraft] = useState<StoreCategory[]>(() =>
    [...categories].sort((a, b) => a.sortOrder - b.sortOrder)
  );
  const [saving, setSaving] = useState(false);
  const [newName, setNewName] = useState('');
  const [newNameBn, setNewNameBn] = useState('');
  const [newIcon, setNewIcon] = useState('Tag');
  const [newDesc, setNewDesc] = useState('');
  const [error, setError] = useState('');

  const dirty = JSON.stringify(draft) !== JSON.stringify([...categories].sort((a, b) => a.sortOrder - b.sortOrder));

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const name = newName.trim();
    if (name.length < 2) return;
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    if (draft.some((c) => c.id === slug)) {
      setError(`Category "${slug}" already exists.`);
      return;
    }
    setDraft((prev) => [
      ...prev,
      {
        id: slug,
        name,
        nameBn: newNameBn.trim() || name,
        icon: newIcon,
        description: newDesc.trim(),
        isActive: true,
        isFeatured: false,
        sortOrder: prev.length
      }
    ]);
    setNewName('');
    setNewNameBn('');
    setNewDesc('');
  };

  const updateItem = (idx: number, patch: Partial<StoreCategory>) => {
    setDraft((prev) => prev.map((c, i) => (i === idx ? { ...c, ...patch } : c)));
  };

  const move = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.length) return;
    const next = [...draft];
    [next[idx], next[target]] = [next[target], next[idx]];
    setDraft(next.map((c, i) => ({ ...c, sortOrder: i })));
  };

  const removeItem = (idx: number) => {
    if (draft.length <= 1) {
      setError('At least one category must remain.');
      return;
    }
    setDraft((prev) => prev.filter((_, i) => i !== idx).map((c, i) => ({ ...c, sortOrder: i })));
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    try {
      const saved = await saveCategories(draft.map((c, i) => ({ ...c, sortOrder: i })));
      setDraft(saved);
    } catch (err: any) {
      setError(err?.message || 'Could not save categories.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-[#E6F0FC] dark:bg-[#2C7BE5]/20 text-[#2C7BE5] flex items-center justify-center shrink-0">
            <FolderTree className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 dark:text-white">Category Management</h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Manage storefront departments, display order, and featured visibility.
            </p>
          </div>
        </div>
        <button
          type="button"
          disabled={saving || !dirty}
          onClick={handleSave}
          className="inline-flex items-center gap-2 px-4 py-2 bg-[#2C7BE5] hover:bg-[#2769B8] disabled:opacity-50 text-white text-sm font-semibold rounded-md cursor-pointer transition-colors"
        >
          <Save className="w-4 h-4" />
          <span>{saving ? 'Saving...' : dirty ? 'Publish Changes' : 'Saved'}</span>
        </button>
      </div>

      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-md p-3 text-sm text-red-700 dark:text-red-300">
          {error}
        </div>
      )}

      {/* Add Category */}
      <form
        onSubmit={handleAdd}
        className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg p-5 grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
      >
        <div className="md:col-span-3">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Category Name *</label>
          <input
            type="text"
            required
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g., Gaming Gear"
            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Bangla Label</label>
          <input
            type="text"
            value={newNameBn}
            onChange={(e) => setNewNameBn(e.target.value)}
            placeholder="গেমিং গিয়ার"
            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Icon</label>
          <select
            value={newIcon}
            onChange={(e) => setNewIcon(e.target.value)}
            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
          >
            {ICON_OPTIONS.map((ic) => (
              <option key={ic} value={ic}>{ic}</option>
            ))}
          </select>
        </div>
        <div className="md:col-span-3">
          <label className="block text-xs font-semibold text-slate-600 dark:text-slate-300 mb-1">Description</label>
          <input
            type="text"
            value={newDesc}
            onChange={(e) => setNewDesc(e.target.value)}
            placeholder="Short department description"
            className="w-full px-3 py-2 text-sm bg-slate-50 dark:bg-[#0B1727] border border-slate-200 dark:border-slate-700 rounded-md text-slate-900 dark:text-white focus:outline-none focus:border-[#2C7BE5]"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 bg-[#2C7BE5] hover:bg-[#2769B8] text-white text-sm font-semibold rounded-md cursor-pointer transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>Add</span>
          </button>
        </div>
      </form>

      {/* Category Table */}
      <div className="bg-white dark:bg-[#121E2D] border border-slate-200/80 dark:border-slate-700/60 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-slate-50 dark:bg-[#0B1727]/60 border-b border-slate-200 dark:border-slate-700/60 text-left text-xs font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                <th className="px-4 py-3">Order</th>
                <th className="px-4 py-3">Department</th>
                <th className="px-4 py-3">Slug</th>
                <th className="px-4 py-3 text-right">Products</th>
                <th className="px-4 py-3">Featured</th>
                <th className="px-4 py-3">Active</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-700/50">
              {draft.map((cat, idx) => {
                const count = products.filter((p) => p.category === cat.id).length;
                return (
                  <tr key={cat.id} className="hover:bg-slate-50/70 dark:hover:bg-white/5">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => move(idx, -1)}
                          disabled={idx === 0}
                          className="p-1 text-slate-400 hover:text-[#2C7BE5] disabled:opacity-30 cursor-pointer"
                          aria-label="Move up"
                        >
                          <ArrowUp className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => move(idx, 1)}
                          disabled={idx === draft.length - 1}
                          className="p-1 text-slate-400 hover:text-[#2C7BE5] disabled:opacity-30 cursor-pointer"
                          aria-label="Move down"
                        >
                          <ArrowDown className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3 min-w-[200px]">
                      <input
                        type="text"
                        value={cat.name}
                        onChange={(e) => updateItem(idx, { name: e.target.value })}
                        className="w-full px-2 py-1 text-sm font-medium bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#2C7BE5] rounded text-slate-900 dark:text-white focus:outline-none"
                      />
                      <input
                        type="text"
                        value={cat.nameBn}
                        onChange={(e) => updateItem(idx, { nameBn: e.target.value })}
                        className="w-full px-2 py-0.5 text-xs bg-transparent border border-transparent hover:border-slate-200 dark:hover:border-slate-700 focus:border-[#2C7BE5] rounded text-slate-500 dark:text-slate-400 focus:outline-none"
                      />
                    </td>
                    <td className="px-4 py-3 font-mono-num text-xs text-slate-500 dark:text-slate-400">
                      {cat.id}
                    </td>
                    <td className="px-4 py-3 text-right font-mono-num font-semibold text-slate-800 dark:text-slate-200">
                      {count}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => updateItem(idx, { isFeatured: !cat.isFeatured })}
                        className={`inline-flex items-center gap-1 text-xs font-medium cursor-pointer ${
                          cat.isFeatured ? 'text-amber-500' : 'text-slate-400 hover:text-slate-600'
                        }`}
                      >
                        <Star className={`w-4 h-4 ${cat.isFeatured ? 'fill-current' : ''}`} />
                        <span>{cat.isFeatured ? 'Yes' : 'No'}</span>
                      </button>
                    </td>
                    <td className="px-4 py-3">
                      <input
                        type="checkbox"
                        checked={cat.isActive}
                        onChange={(e) => updateItem(idx, { isActive: e.target.checked })}
                        className="accent-[#2C7BE5] w-4 h-4 cursor-pointer"
                      />
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => removeItem(idx)}
                        className="p-1.5 text-slate-400 hover:text-red-600 cursor-pointer"
                        aria-label={`Delete ${cat.name}`}
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
