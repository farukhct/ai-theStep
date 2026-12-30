import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Home, ShoppingBag, HelpCircle } from 'lucide-react';

export const NotFoundPage: React.FC = () => {
  const navigate = useNavigate();
  const [term, setTerm] = useState('');

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = term.trim();
    navigate(clean ? `/search?q=${encodeURIComponent(clean)}` : '/products');
  };

  return (
    <div className="max-w-2xl mx-auto px-4 py-16 sm:py-24 text-center space-y-6">
      <p className="text-6xl font-bold text-[#ff4300] font-mono-num">404</p>
      <div className="space-y-2">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">We could not find that page</h1>
        <p className="text-sm text-neutral-500 max-w-md mx-auto">
          The link may be outdated or mistyped. Search for a product below or jump back into the marketplace.
        </p>
      </div>

      <form onSubmit={handleSearch} className="max-w-md mx-auto flex gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Search products, brands..."
            className="w-full pl-9 pr-3 py-2.5 text-sm bg-white border border-neutral-300 rounded focus:outline-none focus:border-[#ff4300]"
          />
        </div>
        <button
          type="submit"
          className="px-4 py-2.5 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded cursor-pointer"
        >
          Search
        </button>
      </form>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#292933] hover:bg-[#18181f] text-white text-sm font-semibold rounded"
        >
          <Home className="w-4 h-4" />
          <span>Back to Homepage</span>
        </Link>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 px-5 py-2.5 border border-neutral-300 hover:border-[#ff4300] text-[#292933] text-sm font-semibold rounded bg-white"
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Browse Products</span>
        </Link>
        <Link
          to="/contact"
          className="inline-flex items-center gap-2 px-5 py-2.5 border border-neutral-300 hover:border-[#008ED2] text-[#292933] text-sm font-semibold rounded bg-white"
        >
          <HelpCircle className="w-4 h-4" />
          <span>Contact Support</span>
        </Link>
      </div>
    </div>
  );
};
