import React, { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ShieldCheck, ChevronRight, ArrowLeft } from 'lucide-react';
import { Product } from '../../types';
import { BRANDS_SEED } from '../../config/marketplaceData';
import { useStore } from '../../context/StoreContext';
import { ProductCard } from '../../components/storefront/ProductCard';

interface BrandsPageProps {
  onOpenBid?: (product: Product) => void;
}

export const BrandsPage: React.FC<BrandsPageProps> = ({ onOpenBid }) => {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const { products } = useStore();

  const selectedBrand = useMemo(
    () => (slug ? BRANDS_SEED.find((b) => b.slug === slug) : undefined),
    [slug]
  );

  const brandProducts = useMemo(() => {
    if (!selectedBrand) return [];
    const target = selectedBrand.name.toLowerCase();
    return products.filter(
      (p) => p.status === 'active' && (p.brand.toLowerCase() === target || p.brand.toLowerCase().includes(target.split('/')[0].trim()))
    );
  }, [products, selectedBrand]);

  if (selectedBrand) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
        <nav className="flex items-center gap-1.5 text-xs text-neutral-500">
          <Link to="/" className="hover:text-[#ff4300]">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link to="/brands" className="hover:text-[#ff4300]">Brands</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-[#292933] font-medium">{selectedBrand.name}</span>
        </nav>

        <section className="bg-white border border-neutral-200 rounded-lg p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-5">
          <div className="space-y-2 max-w-2xl">
            <p className="text-xs text-neutral-500">
              {selectedBrand.origin} · {selectedBrand.category} · Verified since {selectedBrand.verifiedSince}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">{selectedBrand.name}</h1>
            <p className="text-sm text-neutral-600 leading-relaxed">{selectedBrand.description}</p>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1b8a3a] pt-1">
              <ShieldCheck className="w-4 h-4" />
              <span>{selectedBrand.warrantyNote}</span>
            </p>
          </div>
          <Link
            to="/brands"
            className="inline-flex items-center gap-1.5 px-4 py-2 border border-neutral-300 rounded text-xs font-semibold text-[#292933] hover:border-[#ff4300] shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>All Brands</span>
          </Link>
        </section>

        <section className="space-y-4">
          <h2 className="text-lg font-bold text-[#292933]">
            Products by {selectedBrand.name} <span className="text-sm font-normal text-neutral-500 font-mono-num">({brandProducts.length})</span>
          </h2>
          {brandProducts.length === 0 ? (
            <div className="bg-white border border-neutral-200 rounded-lg p-10 text-center text-sm text-neutral-500">
              No active products listed under this brand right now.
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
              {brandProducts.map((p) => (
                <ProductCard
                  key={p.id}
                  product={p}
                  onSelect={(prod) => navigate(`/products/${prod.id}`)}
                  onOpenBid={onOpenBid}
                />
              ))}
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="border-b border-neutral-200 pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">Brands &amp; Official Manufacturers</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Shop directly from verified brand distributors with backed replacement warranties across Bangladesh.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {BRANDS_SEED.map((brand) => {
          const count = products.filter(
            (p) =>
              p.status === 'active' &&
              (p.brand.toLowerCase() === brand.name.toLowerCase() ||
                p.brand.toLowerCase().includes(brand.name.split('/')[0].trim().toLowerCase()))
          ).length;

          return (
            <Link
              key={brand.slug}
              to={`/brands/${brand.slug}`}
              className="bg-white border border-neutral-200 hover:border-[#ff4300] rounded-lg p-5 flex flex-col justify-between gap-4 transition-colors"
            >
              <div className="space-y-2">
                <p className="text-[11px] text-neutral-500">
                  {brand.origin} · {brand.category}
                </p>
                <h2 className="text-lg font-bold text-[#292933]">{brand.name}</h2>
                <p className="text-xs text-neutral-600 leading-relaxed line-clamp-3">{brand.description}</p>
              </div>
              <div className="pt-3 border-t border-neutral-100 flex items-center justify-between text-xs">
                <span className="inline-flex items-center gap-1 text-[#1b8a3a] font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Official
                </span>
                <span className="font-mono-num text-neutral-500">{count} item(s)</span>
              </div>
            </Link>
          );
        })}
      </div>
    </div>
  );
};
