import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Search, HelpCircle } from 'lucide-react';
import { FAQ_ITEMS_SEED } from '../../config/marketplaceData';

const FAQ_CATEGORIES = [
  'All',
  'Shipping & Delivery',
  'Payments & EPS',
  'Returns & Refunds',
  'Sizing & Authenticity',
  'Orders & Account'
] as const;

export const FaqPage: React.FC = () => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState<string>(FAQ_ITEMS_SEED[0].id);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return FAQ_ITEMS_SEED.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (q && !`${item.question} ${item.answer} ${item.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [selectedCategory, query]);

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-6">
      <div className="text-center space-y-2 max-w-2xl mx-auto">
        <HelpCircle className="w-8 h-8 text-[#ff4300] mx-auto" />
        <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">Frequently Asked Questions</h1>
        <p className="text-sm text-neutral-500">
          Quick answers on shipping across Bangladesh, EPS payments (BDT), returns, sizing, and invoices.
        </p>
      </div>

      <div className="bg-white border border-neutral-200 rounded-lg p-4 space-y-3">
        <div className="relative">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search questions (e.g., bKash, free delivery, refund)..."
            className="w-full pl-10 pr-4 py-2.5 text-sm border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
          />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {FAQ_CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded text-xs font-medium cursor-pointer transition-colors ${
                selectedCategory === cat
                  ? 'bg-[#292933] text-white'
                  : 'bg-neutral-100 text-neutral-700 hover:bg-neutral-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200">
        {filtered.length === 0 ? (
          <p className="p-8 text-center text-sm text-neutral-500">No FAQs match your search term.</p>
        ) : (
          filtered.map((item) => {
            const expanded = openId === item.id;
            return (
              <div key={item.id}>
                <button
                  type="button"
                  onClick={() => setOpenId(expanded ? '' : item.id)}
                  className="w-full px-5 py-4 flex items-center justify-between gap-4 text-left cursor-pointer hover:bg-neutral-50 transition-colors"
                >
                  <div>
                    <p className="text-[11px] font-medium text-neutral-400">{item.category}</p>
                    <p className="text-sm font-semibold text-[#292933] mt-0.5">{item.question}</p>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-neutral-400 shrink-0 transition-transform ${expanded ? 'rotate-180 text-[#ff4300]' : ''}`}
                  />
                </button>
                {expanded && (
                  <div className="px-5 pb-4 text-sm text-neutral-600 leading-relaxed">
                    {item.answer}
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      <div className="bg-neutral-100 border border-neutral-200 rounded-lg p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm">
        <p className="text-neutral-700">Still have a question about your order or product warranty?</p>
        <div className="flex items-center gap-3">
          <Link to="/returns" className="text-[#008ED2] font-medium hover:underline">Returns &amp; Refunds</Link>
          <Link to="/contact" className="px-4 py-2 bg-[#ff4300] text-white text-xs font-semibold rounded">
            Contact Support
          </Link>
        </div>
      </div>
    </div>
  );
};
