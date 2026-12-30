import React, { useMemo } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ChevronRight, Clock, Ticket, CheckCircle2, ArrowRight } from 'lucide-react';
import { Product } from '../../types';
import { CAMPAIGNS_SEED } from '../../config/marketplaceData';
import { useStore } from '../../context/StoreContext';
import { useNotification } from '../../context/NotificationContext';
import { ProductCard } from '../../components/storefront/ProductCard';

interface CampaignLandingPageProps {
  onOpenBid?: (product: Product) => void;
}

export const CampaignLandingPage: React.FC<CampaignLandingPageProps> = ({ onOpenBid }) => {
  const { slug } = useParams<{ slug?: string }>();
  const navigate = useNavigate();
  const { products, websiteSettings } = useStore();
  const { addToast } = useNotification();

  const campaign = useMemo(
    () => CAMPAIGNS_SEED.find((c) => c.slug === slug) || CAMPAIGNS_SEED[0],
    [slug]
  );

  const campaignProducts = useMemo(() => {
    const active = products.filter((p) => p.status === 'active');
    if (campaign.filterMode === 'flash') return active.filter((p) => p.isFlashDeal);
    if (campaign.filterMode === 'free-delivery') return active.filter((p) => p.freeDelivery);
    if (campaign.filterMode === 'new-arrival') return active.filter((p) => p.isNewArrival);
    return active.filter((p) => p.isBestSeller || p.isFeatured);
  }, [products, campaign]);

  const copyVoucher = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      addToast('Voucher Copied', `Apply ${code} at cart or checkout.`, 'success');
    } catch {
      addToast('Voucher Code', `Use code ${code} at checkout.`, 'info');
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-8">
      <nav className="flex items-center gap-1.5 text-xs text-neutral-500">
        <Link to="/" className="hover:text-[#ff4300]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to="/campaigns" className="hover:text-[#ff4300]">Campaigns</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#292933] font-medium">{campaign.title}</span>
      </nav>

      {/* Focused Campaign Hero */}
      <section className="rounded-lg bg-[#292933] text-white p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-8 space-y-4">
          <p className="text-xs font-semibold uppercase tracking-wider text-amber-300">
            {campaign.kicker} · {campaign.discountHeadline}
          </p>
          <h1 className="text-3xl sm:text-4xl font-bold leading-tight text-white">
            {campaign.title}
          </h1>
          <p className="text-sm sm:text-base text-neutral-200 max-w-2xl leading-relaxed">
            {campaign.subtitle}
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="#campaign-grid"
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded transition-colors"
            >
              <span>{campaign.ctaLabel}</span>
              <ArrowRight className="w-4 h-4" />
            </a>
            {campaign.voucherCode && (
              <button
                type="button"
                onClick={() => copyVoucher(campaign.voucherCode!)}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 border border-white/25 text-white text-sm font-semibold rounded cursor-pointer transition-colors"
              >
                <Ticket className="w-4 h-4 text-amber-300" />
                <span>Copy Code: <span className="font-mono-num">{campaign.voucherCode}</span></span>
              </button>
            )}
          </div>
        </div>

        <div className="lg:col-span-4 bg-white/5 border border-white/10 rounded-lg p-5 space-y-3 text-sm">
          <p className="flex items-center gap-2 text-amber-300 font-semibold font-mono-num">
            <Clock className="w-4 h-4" />
            <span>Ends in ~{campaign.endsInHours} hours</span>
          </p>
          <ul className="space-y-2 text-xs text-neutral-200">
            {campaign.highlights.map((h) => (
              <li key={h} className="flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                <span>{h}</span>
              </li>
            ))}
          </ul>
          <p className="text-[11px] text-neutral-400 pt-2 border-t border-white/10">
            Prices shown in BDT ({websiteSettings.currencySymbol}) · EPS bKash, Nagad, Cards &amp; COD accepted.
          </p>
        </div>
      </section>

      {/* Switch between campaigns */}
      <div className="flex flex-wrap items-center gap-2">
        {CAMPAIGNS_SEED.map((c) => {
          const active = c.slug === campaign.slug;
          return (
            <Link
              key={c.slug}
              to={`/campaigns/${c.slug}`}
              className={`px-4 py-2 rounded text-xs font-semibold border transition-colors ${
                active
                  ? 'bg-[#ff4300] text-white border-[#ff4300]'
                  : 'bg-white text-[#292933] border-neutral-200 hover:border-[#ff4300]'
              }`}
            >
              {c.title}
            </Link>
          );
        })}
      </div>

      {/* Campaign Product Grid */}
      <section id="campaign-grid" className="space-y-4">
        <div className="flex items-center justify-between border-b border-neutral-200 pb-3">
          <h2 className="text-xl font-bold text-[#292933]">
            Eligible Items <span className="text-sm font-normal text-neutral-500 font-mono-num">({campaignProducts.length})</span>
          </h2>
          <Link to="/products" className="text-sm font-medium text-[#ff4300] hover:underline">
            Explore full catalog
          </Link>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
          {campaignProducts.map((product) => (
            <ProductCard
              key={product.id}
              product={product}
              onSelect={(p) => navigate(`/products/${p.id}`)}
              onOpenBid={onOpenBid}
            />
          ))}
        </div>
      </section>
    </div>
  );
};
