import React from 'react';
import { Link } from 'react-router-dom';
import { ShieldCheck, Truck, CreditCard, MapPin, ArrowRight, CheckCircle2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { STORE_LOCATIONS_SEED } from '../../config/marketplaceData';

export const AboutUsPage: React.FC = () => {
  const { products, categories, websiteSettings } = useStore();

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-10">
      <section className="bg-white border border-neutral-200 rounded-lg p-6 sm:p-10 space-y-5">
        <p className="text-xs font-semibold uppercase tracking-wider text-[#ff4300]">
          About {websiteSettings.siteName}
        </p>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#292933] max-w-3xl leading-tight">
          Making authentic global and local products effortless to buy across all 64 districts of Bangladesh.
        </h1>
        <p className="text-sm sm:text-base text-neutral-600 max-w-3xl leading-relaxed">
          Headquartered at {websiteSettings.address}, {websiteSettings.siteName} connects shoppers directly with verified official distributors, smart-tech innovators, skincare importers, and Bangladeshi heritage makers. Every checkout settles transparently in Bangladeshi Taka (৳ BDT) through EPS—supporting bKash, Nagad, Rocket, cards, internet banking, and Cash on Delivery.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <Link
            to="/products"
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded transition-colors"
          >
            <span>Explore Catalog</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            to="/contact"
            className="inline-flex items-center gap-2 px-5 py-2.5 border border-neutral-300 hover:border-[#292933] text-[#292933] text-sm font-semibold rounded transition-colors"
          >
            Contact Support
          </Link>
        </div>
      </section>

      {/* Metrics Strip */}
      <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          { label: 'Districts Covered', value: '64', note: 'Nationwide courier dispatch' },
          { label: 'Active Departments', value: String(categories.filter((c) => c.isActive).length), note: 'Tech, home, beauty & fashion' },
          { label: 'Verified Hub Points', value: String(STORE_LOCATIONS_SEED.length), note: 'Pickup & warranty drop-off' },
          { label: 'Catalog SKUs Ready', value: String(products.length), note: 'Batch-verified inventory' }
        ].map((stat) => (
          <div key={stat.label} className="bg-white border border-neutral-200 rounded-lg p-5">
            <p className="text-2xl sm:text-3xl font-bold text-[#292933] font-mono-num">{stat.value}</p>
            <p className="text-sm font-semibold text-[#292933] mt-1">{stat.label}</p>
            <p className="text-xs text-neutral-500 mt-0.5">{stat.note}</p>
          </div>
        ))}
      </section>

      {/* Mission & Pillars */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-neutral-200 rounded-lg p-6 space-y-2.5">
          <ShieldCheck className="w-6 h-6 text-[#008ED2]" />
          <h2 className="text-base font-bold text-[#292933]">Verified Authenticity</h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Every batch of electronics and K-Beauty skincare passes distributor seal verification before leaving our Savar and Dhaka hubs.
          </p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-lg p-6 space-y-2.5">
          <CreditCard className="w-6 h-6 text-[#1b8a3a]" />
          <h2 className="text-base font-bold text-[#292933]">Transparent BDT Payments</h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Zero hidden currency markups. Pay instantaneously with bKash, Nagad, Rocket, Upay, local cards, bank slips, or Cash on Delivery.
          </p>
        </div>
        <div className="bg-white border border-neutral-200 rounded-lg p-6 space-y-2.5">
          <Truck className="w-6 h-6 text-[#ff4300]" />
          <h2 className="text-base font-bold text-[#292933]">Dependable Fulfillment</h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            Real-time order tracking, downloadable VAT-ready invoices, and a clear 7-day return and exchange desk keep every purchase stress-free.
          </p>
        </div>
      </section>

      {/* Brand Commitments */}
      <section className="bg-white border border-neutral-200 rounded-lg p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        <div className="space-y-2">
          <h2 className="text-xl font-bold text-[#292933]">Why Shoppers Choose Us</h2>
          <p className="text-sm text-neutral-600 leading-relaxed">
            We built our storefront around clarity: upfront shipping fees, honest product specs, side-by-side comparison, direct price bidding on eligible items, and human support reachable every business day.
          </p>
        </div>
        <ul className="space-y-2.5 text-sm text-neutral-700">
          {[
            'Direct warranty backing printed cleanly on every invoice',
            'Side-by-side product comparison before checkout',
            'Easy online return requests with RET tracking numbers',
            'Dedicated Savar HQ plus Dhaka, Rajshahi, Chattogram & Sylhet desks'
          ].map((item) => (
            <li key={item} className="flex items-start gap-2.5">
              <CheckCircle2 className="w-4 h-4 text-[#1b8a3a] shrink-0 mt-0.5" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      <div className="flex flex-wrap items-center justify-between gap-4 bg-neutral-100 border border-neutral-200 rounded-lg p-5 text-sm">
        <div className="flex items-center gap-2 text-neutral-700">
          <MapPin className="w-4 h-4 text-[#ff4300]" />
          <span>Looking for a nearby pickup point or warranty desk?</span>
        </div>
        <Link to="/stores" className="font-semibold text-[#ff4300] hover:underline">
          View Store &amp; Hub Locator
        </Link>
      </div>
    </div>
  );
};
