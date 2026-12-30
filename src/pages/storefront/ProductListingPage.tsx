import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { Search, SlidersHorizontal, X, ChevronRight, PackageOpen, Scale } from 'lucide-react';
import { Product } from '../../types';
import { useStore } from '../../context/StoreContext';
import { POPULAR_SEARCH_KEYWORDS } from '../../config/constants';
import { ProductCard } from '../../components/storefront/ProductCard';

interface ProductListingPageProps {
  onOpenBid?: (product: Product) => void;
  searchMode?: boolean;
}

type SortOption = 'featured' | 'price-asc' | 'price-desc' | 'rating' | 'discount';

export const ProductListingPage: React.FC<ProductListingPageProps> = ({ onOpenBid, searchMode = false }) => {
  const { products, categories, websiteSettings, compareIds } = useStore();
  const { slug } = useParams<{ slug?: string }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  const activeCategory = slug || searchParams.get('category') || 'all';
  const queryParam = searchParams.get('q') || '';
  const sortParam = (searchParams.get('sort') as SortOption) || 'featured';

  const [maxPrice, setMaxPrice] = useState<number>(30000);
  const [selectedBrand, setSelectedBrand] = useState<string>('all');
  const [selectedSize, setSelectedSize] = useState<string>('all');
  const [freeDeliveryOnly, setFreeDeliveryOnly] = useState(false);
  const [inStockOnly, setInStockOnly] = useState(false);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);

  const activeCategories = useMemo(
    () => categories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder),
    [categories]
  );

  const brands = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.brand) set.add(p.brand);
    });
    return Array.from(set).sort();
  }, [products]);

  const sizes = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      p.variants.forEach((v) => {
        if (v.size) set.add(v.size);
      });
    });
    return Array.from(set).sort();
  }, [products]);

  const setParam = (key: string, value: string) => {
    if (key === 'category' && slug) {
      navigate(value === 'all' ? '/products' : `/categories/${encodeURIComponent(value)}`);
      return;
    }
    const next = new URLSearchParams(searchParams);
    if (!value || value === 'all' || (key === 'sort' && value === 'featured')) {
      next.delete(key);
    } else {
      next.set(key, value);
    }
    setSearchParams(next, { replace: true });
  };

  const clearAllFilters = () => {
    if (slug) navigate('/products');
    else setSearchParams({}, { replace: true });
    setMaxPrice(30000);
    setSelectedBrand('all');
    setSelectedSize('all');
    setFreeDeliveryOnly(false);
    setInStockOnly(false);
  };

  const filteredProducts = useMemo(() => {
    const q = queryParam.trim().toLowerCase();
    const list = products.filter((p) => {
      if (p.status !== 'active') return false;
      if (activeCategory !== 'all' && p.category !== activeCategory) return false;
      if (selectedBrand !== 'all' && p.brand !== selectedBrand) return false;
      if (selectedSize !== 'all' && !p.variants.some((v) => v.size === selectedSize)) return false;
      if (freeDeliveryOnly && !p.freeDelivery) return false;
      if (p.discountedPrice > maxPrice) return false;
      if (inStockOnly) {
        const stock = p.variants.reduce((acc, v) => acc + Math.max(0, v.stock - (v.reservedStock || 0)), 0);
        if (stock <= 0) return false;
      }
      if (q) {
        const haystack = `${p.name} ${p.brand} ${p.category} ${p.subcategory || ''} ${p.description} ${p.sku}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    const sorted = [...list];
    if (sortParam === 'price-asc') sorted.sort((a, b) => a.discountedPrice - b.discountedPrice);
    else if (sortParam === 'price-desc') sorted.sort((a, b) => b.discountedPrice - a.discountedPrice);
    else if (sortParam === 'rating') sorted.sort((a, b) => b.rating - a.rating);
    else if (sortParam === 'discount') {
      sorted.sort((a, b) => {
        const da = a.regularPrice > 0 ? (a.regularPrice - a.discountedPrice) / a.regularPrice : 0;
        const db = b.regularPrice > 0 ? (b.regularPrice - b.discountedPrice) / b.regularPrice : 0;
        return db - da;
      });
    } else {
      sorted.sort((a, b) => Number(b.isFeatured) - Number(a.isFeatured));
    }
    return sorted;
  }, [products, activeCategory, queryParam, selectedBrand, selectedSize, freeDeliveryOnly, maxPrice, inStockOnly, sortParam]);

  const activeCategoryName =
    activeCategory === 'all'
      ? 'All Products'
      : activeCategories.find((c) => c.id === activeCategory)?.name || activeCategory;

  const filtersPanel = (
    <div className="space-y-6">
      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-3">Departments</h3>
        <div className="space-y-1">
          <button
            type="button"
            onClick={() => setParam('category', 'all')}
            className={`w-full text-left px-3 py-1.5 rounded text-sm transition-colors cursor-pointer ${
              activeCategory === 'all'
                ? 'bg-[#fff2ed] text-[#ff4300] font-semibold'
                : 'text-neutral-700 hover:bg-neutral-100'
            }`}
          >
            All Products
          </button>
          {activeCategories.map((cat) => {
            const count = products.filter((p) => p.status === 'active' && p.category === cat.id).length;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  setParam('category', cat.id);
                  setMobileFiltersOpen(false);
                }}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded text-sm transition-colors cursor-pointer ${
                  activeCategory === cat.id
                    ? 'bg-[#fff2ed] text-[#ff4300] font-semibold'
                    : 'text-neutral-700 hover:bg-neutral-100'
                }`}
              >
                <span className="truncate">{cat.name}</span>
                <span className="text-xs text-neutral-400 font-mono-num ml-2">{count}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="border-t border-neutral-200 pt-5">
        <div className="flex items-center justify-between mb-2">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500">Max Price</h3>
          <span className="text-xs font-semibold text-[#292933] font-mono-num">
            {websiteSettings.currencySymbol}{maxPrice.toLocaleString()}
          </span>
        </div>
        <input
          type="range"
          min={500}
          max={30000}
          step={500}
          value={maxPrice}
          onChange={(e) => setMaxPrice(Number(e.target.value))}
          className="w-full accent-[#ff4300] cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-neutral-400 font-mono-num mt-1">
          <span>{websiteSettings.currencySymbol}500</span>
          <span>{websiteSettings.currencySymbol}30,000+</span>
        </div>
      </div>

      <div className="border-t border-neutral-200 pt-5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2.5">Brand</h3>
        <select
          value={selectedBrand}
          onChange={(e) => setSelectedBrand(e.target.value)}
          className="w-full px-3 py-2 text-sm bg-white border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
        >
          <option value="all">All Brands</option>
          {brands.map((brand) => (
            <option key={brand} value={brand}>
              {brand}
            </option>
          ))}
        </select>
      </div>

      {sizes.length > 0 && (
        <div className="border-t border-neutral-200 pt-5">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2.5">Size / Edition</h3>
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => setSelectedSize('all')}
              className={`px-2.5 py-1 text-xs rounded border cursor-pointer transition-colors ${
                selectedSize === 'all'
                  ? 'border-[#ff4300] bg-[#fff2ed] text-[#ff4300] font-semibold'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
              }`}
            >
              All
            </button>
            {sizes.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => setSelectedSize(size)}
                className={`px-2.5 py-1 text-xs rounded border cursor-pointer transition-colors ${
                  selectedSize === size
                    ? 'border-[#ff4300] bg-[#fff2ed] text-[#ff4300] font-semibold'
                    : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                }`}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="border-t border-neutral-200 pt-5 space-y-2.5">
        <h3 className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1">Availability & Perks</h3>
        <label className="flex items-center gap-2.5 text-sm text-neutral-700 cursor-pointer">
          <input
            type="checkbox"
            checked={freeDeliveryOnly}
            onChange={(e) => setFreeDeliveryOnly(e.target.checked)}
            className="rounded border-neutral-300 accent-[#ff4300]"
          />
          <span>Free delivery eligible</span>
        </label>
        <label className="flex items-center gap-2.5 text-sm text-neutral-700 cursor-pointer">
          <input
            type="checkbox"
            checked={inStockOnly}
            onChange={(e) => setInStockOnly(e.target.checked)}
            className="rounded border-neutral-300 accent-[#ff4300]"
          />
          <span>In stock only</span>
        </label>
      </div>

      <button
        type="button"
        onClick={clearAllFilters}
        className="w-full py-2 text-xs font-semibold text-neutral-600 hover:text-[#ff4300] border border-neutral-200 rounded hover:border-[#ff4300] transition-colors cursor-pointer"
      >
        Reset Filters
      </button>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-1.5 text-xs text-neutral-500 mb-4">
        <Link to="/" className="hover:text-[#ff4300]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#292933] font-medium">{activeCategoryName}</span>
        {queryParam && (
          <>
            <ChevronRight className="w-3.5 h-3.5" />
            <span className="text-neutral-600">Search: &ldquo;{queryParam}&rdquo;</span>
          </>
        )}
      </nav>

      {/* Header Row */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-5 mb-6 border-b border-neutral-200">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#292933] tracking-tight">
            {queryParam
              ? `Search results for "${queryParam}"`
              : searchMode
              ? 'Search Marketplace'
              : activeCategoryName}
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            <span className="font-mono-num font-medium text-[#292933]">{filteredProducts.length}</span> products available
            {activeCategory !== 'all' && ' · filtered by department'}
            {selectedSize !== 'all' && ` · size ${selectedSize}`}
            {queryParam && ' · matching your search'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative flex-1 sm:flex-none sm:w-64">
            <Search className="w-4 h-4 text-neutral-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryParam}
              onChange={(e) => setParam('q', e.target.value)}
              placeholder="Search products, brands..."
              className="w-full pl-9 pr-8 py-2 text-sm bg-white border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
            />
            {queryParam && (
              <button
                type="button"
                onClick={() => setParam('q', '')}
                aria-label="Clear search"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-700 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <select
            value={sortParam}
            onChange={(e) => setParam('sort', e.target.value)}
            aria-label="Sort products"
            className="px-3 py-2 text-sm bg-white border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300] cursor-pointer"
          >
            <option value="featured">Sort: Featured</option>
            <option value="price-asc">Price: Low to High</option>
            <option value="price-desc">Price: High to Low</option>
            <option value="rating">Top Rated</option>
            <option value="discount">Biggest Discount</option>
          </select>

          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium bg-white border border-neutral-200 rounded text-[#292933] cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Filters
          </button>
        </div>
      </div>

      {/* Popular Search Keywords & Compare Shortcut */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-neutral-500 font-medium">Popular searches:</span>
          {POPULAR_SEARCH_KEYWORDS.slice(0, 6).map((kw) => (
            <button
              key={kw.label}
              type="button"
              onClick={() => setParam('q', kw.label)}
              className={`px-2.5 py-1 rounded border cursor-pointer transition-colors ${
                queryParam.toLowerCase() === kw.label.toLowerCase()
                  ? 'border-[#ff4300] bg-[#fff2ed] text-[#ff4300] font-semibold'
                  : 'border-neutral-200 bg-white text-neutral-600 hover:border-[#ff4300] hover:text-[#ff4300]'
              }`}
            >
              {kw.label}
            </button>
          ))}
        </div>

        {compareIds.length > 0 && (
          <Link
            to="/compare"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded bg-[#008ED2] hover:bg-[#0074ad] text-white text-xs font-semibold transition-colors whitespace-nowrap"
          >
            <Scale className="w-3.5 h-3.5" />
            <span>Compare Selected ({compareIds.length}/4)</span>
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:block lg:col-span-3">
          <div className="bg-white border border-neutral-200 rounded-lg p-5 sticky top-24">
            {filtersPanel}
          </div>
        </aside>

        {/* Product Grid */}
        <section className="lg:col-span-9">
          {filteredProducts.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-lg p-12 text-center">
              <PackageOpen className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
              <h2 className="text-lg font-semibold text-[#292933]">No matching products found</h2>
              <p className="text-sm text-neutral-500 mt-1 max-w-md mx-auto">
                Try clearing a filter, checking your spelling, or exploring another department.
              </p>
              <button
                type="button"
                onClick={clearAllFilters}
                className="mt-5 px-5 py-2.5 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded cursor-pointer transition-colors"
              >
                Show All Products
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-4 gap-3.5 sm:gap-4">
              {filteredProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onSelect={(p) => navigate(`/products/${p.id}`)}
                  onOpenBid={onOpenBid}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Mobile Filters Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div className="fixed inset-0 bg-black/40" onClick={() => setMobileFiltersOpen(false)} />
          <div className="relative z-10 w-80 max-w-[85vw] bg-white h-full overflow-y-auto p-5 shadow-xl">
            <div className="flex items-center justify-between pb-4 mb-4 border-b border-neutral-200">
              <h2 className="text-base font-bold text-[#292933]">Filter Products</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 text-neutral-500 hover:text-neutral-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {filtersPanel}
          </div>
        </div>
      )}
    </div>
  );
};
