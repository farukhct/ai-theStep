import React from 'react';
import { Link } from 'react-router-dom';
import { Scale, X, ShoppingCart, Package, Star, Check, Minus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useCart } from '../../context/CartContext';

export const ProductComparePage: React.FC = () => {
  const { products, categories, websiteSettings, compareIds, toggleCompareItem, clearCompare } = useStore();
  const { addToCart } = useCart();

  const comparedProducts = compareIds
    .map((id) => products.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const suggestions = products
    .filter((p) => p.status === 'active' && !compareIds.includes(p.id))
    .slice(0, 4);

  const getCategoryName = (catId: string) =>
    categories.find((c) => c.id === catId)?.name || catId;

  const rows: Array<{
    label: string;
    render: (p: typeof comparedProducts[number]) => React.ReactNode;
  }> = [
    {
      label: 'Price (BDT)',
      render: (p) => (
        <div className="font-mono-num">
          <span className="text-base font-bold text-[#ff4300]">
            {websiteSettings.currencySymbol}{p.discountedPrice.toLocaleString()}
          </span>
          {p.regularPrice > p.discountedPrice && (
            <span className="block text-xs text-neutral-400 line-through">
              {websiteSettings.currencySymbol}{p.regularPrice.toLocaleString()}
            </span>
          )}
        </div>
      )
    },
    {
      label: 'Rating',
      render: (p) => (
        <span className="inline-flex items-center gap-1 text-sm font-mono-num">
          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
          <span className="font-semibold text-[#292933]">{p.rating.toFixed(1)}</span>
          <span className="text-neutral-400">({p.reviewsCount})</span>
        </span>
      )
    },
    { label: 'Brand', render: (p) => p.brand },
    { label: 'Department', render: (p) => getCategoryName(p.category) },
    { label: 'Store / Seller', render: (p) => p.shopName || 'TheSteps Official' },
    { label: 'Key Specs', render: (p) => p.material || '—' },
    { label: 'Build / Fabric', render: (p) => p.fabric || '—' },
    { label: 'Warranty', render: (p) => p.warranty || 'Official warranty' },
    { label: 'Weight', render: (p) => <span className="font-mono-num">{p.weight || '—'}</span> },
    {
      label: 'Free Delivery',
      render: (p) =>
        p.freeDelivery ? (
          <span className="inline-flex items-center gap-1 text-[#1b8a3a] font-medium text-xs">
            <Check className="w-4 h-4" /> Eligible
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-neutral-400 text-xs">
            <Minus className="w-4 h-4" /> Standard fee
          </span>
        )
    },
    {
      label: 'Available Options',
      render: (p) => p.variants.map((v) => v.color).join(', ')
    },
    {
      label: 'Stock',
      render: (p) => {
        const qty = p.variants.reduce((acc, v) => acc + Math.max(0, v.stock - (v.reservedStock || 0)), 0);
        return (
          <span className={`font-mono-num text-xs font-semibold ${qty > 0 ? 'text-[#1b8a3a]' : 'text-red-600'}`}>
            {qty > 0 ? `${qty} in stock` : 'Out of stock'}
          </span>
        );
      }
    }
  ];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-neutral-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#292933] flex items-center gap-2.5">
            <Scale className="w-6 h-6 text-[#008ED2]" />
            <span>Compare Products</span>
          </h1>
          <p className="text-sm text-neutral-500 mt-1">
            Inspect specifications, prices (BDT), warranties, and delivery perks for up to 4 items side by side.
          </p>
        </div>
        {comparedProducts.length > 0 && (
          <button
            type="button"
            onClick={clearCompare}
            className="text-xs font-semibold text-neutral-500 hover:text-red-600 cursor-pointer"
          >
            Clear all ({comparedProducts.length})
          </button>
        )}
      </div>

      {comparedProducts.length === 0 ? (
        <div className="bg-white border border-neutral-200 rounded-lg p-12 text-center space-y-3">
          <Scale className="w-10 h-10 text-neutral-300 mx-auto" />
          <h2 className="text-lg font-semibold text-[#292933]">No products selected yet</h2>
          <p className="text-sm text-neutral-500 max-w-md mx-auto">
            Click the Compare icon on any product card or pick from the suggestions below.
          </p>
          <Link
            to="/products"
            className="inline-flex mt-2 px-5 py-2.5 bg-[#ff4300] text-white text-sm font-semibold rounded"
          >
            Browse Products
          </Link>
        </div>
      ) : (
        <div className="bg-white border border-neutral-200 rounded-lg overflow-x-auto">
          <table className="w-full min-w-[680px] text-sm border-collapse">
            <thead>
              <tr className="border-b border-neutral-200 align-top">
                <th className="w-44 p-4 text-left text-xs font-semibold uppercase tracking-wider text-neutral-500 bg-neutral-50">
                  Product
                </th>
                {comparedProducts.map((p) => {
                  const firstVar = p.variants.find((v) => v.stock - (v.reservedStock || 0) > 0) || p.variants[0];
                  return (
                    <th key={p.id} className="p-4 text-left min-w-[200px] border-l border-neutral-100">
                      <div className="relative mb-3">
                        <button
                          type="button"
                          onClick={() => toggleCompareItem(p.id)}
                          aria-label={`Remove ${p.name} from compare`}
                          className="absolute -top-1 -right-1 w-6 h-6 rounded-full bg-neutral-100 hover:bg-red-50 hover:text-red-600 flex items-center justify-center cursor-pointer"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                        <Link to={`/products/${p.id}`} className="block w-full h-32 bg-neutral-100 rounded overflow-hidden flex items-center justify-center">
                          {p.images[0] ? (
                            <img src={p.images[0]} alt={p.name} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                          ) : (
                            <Package className="w-8 h-8 text-neutral-300" />
                          )}
                        </Link>
                      </div>
                      <Link to={`/products/${p.id}`} className="text-sm font-semibold text-[#292933] hover:text-[#ff4300] line-clamp-2">
                        {p.name}
                      </Link>
                      <button
                        type="button"
                        disabled={!firstVar}
                        onClick={() => firstVar && addToCart(p, firstVar, 1)}
                        className="mt-3 w-full py-2 bg-[#ff4300] hover:bg-[#d93800] disabled:bg-neutral-300 text-white text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        <ShoppingCart className="w-3.5 h-3.5" />
                        <span>Add to Cart</span>
                      </button>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className="p-3.5 text-xs font-semibold text-neutral-500 bg-neutral-50 align-top">
                    {row.label}
                  </td>
                  {comparedProducts.map((p) => (
                    <td key={`${row.label}-${p.id}`} className="p-3.5 text-xs text-neutral-700 border-l border-neutral-100 align-top">
                      {row.render(p)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {comparedProducts.length < 4 && suggestions.length > 0 && (
        <section className="space-y-3">
          <h2 className="text-base font-bold text-[#292933]">Add another product to compare</h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
            {suggestions.map((p) => (
              <div key={p.id} className="bg-white border border-neutral-200 rounded-lg p-3.5 flex flex-col justify-between gap-2.5">
                <div>
                  <p className="text-[11px] text-neutral-500">{p.brand}</p>
                  <p className="text-xs font-semibold text-[#292933] line-clamp-2 mt-0.5">{p.name}</p>
                  <p className="text-sm font-bold text-[#ff4300] font-mono-num mt-1">
                    {websiteSettings.currencySymbol}{p.discountedPrice.toLocaleString()}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => toggleCompareItem(p.id)}
                  className="w-full py-1.5 border border-[#008ED2] text-[#008ED2] hover:bg-[#008ED2] hover:text-white text-xs font-semibold rounded cursor-pointer transition-colors"
                >
                  + Add to Compare
                </button>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
