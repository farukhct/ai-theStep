import React from 'react';
import { Link } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import { BRANDS_SEED, CAMPAIGNS_SEED } from '../../config/marketplaceData';

export const SitemapPage: React.FC = () => {
  const { categories } = useStore();
  const activeCategories = categories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);

  const groups: Array<{ title: string; links: Array<{ to: string; label: string }> }> = [
    {
      title: 'Core Shopping',
      links: [
        { to: '/', label: 'Homepage' },
        { to: '/products', label: 'All Products' },
        { to: '/search', label: 'Search Products' },
        { to: '/compare', label: 'Product Comparison' },
        { to: '/wishlist', label: 'Wishlist' },
        { to: '/cart', label: 'Shopping Cart' },
        { to: '/checkout', label: 'Checkout (BDT)' }
      ]
    },
    {
      title: 'Campaigns & Discovery',
      links: [
        ...CAMPAIGNS_SEED.map((c) => ({ to: `/campaigns/${c.slug}`, label: c.title })),
        { to: '/brands', label: 'Brands & Manufacturers' },
        { to: '/blog', label: 'Buying Guides & Blog' },
        { to: '/stores', label: 'Store & Hub Locator' }
      ]
    },
    {
      title: 'Account & Orders',
      links: [
        { to: '/login', label: 'Sign In' },
        { to: '/register', label: 'Create Account' },
        { to: '/forgot-password', label: 'Forgot Password' },
        { to: '/account/profile', label: 'Account Dashboard' },
        { to: '/my-orders', label: 'Order History' },
        { to: '/track-order', label: 'Track Order' },
        { to: '/returns', label: 'Returns & Refunds' }
      ]
    },
    {
      title: 'Trust, Support & Policies',
      links: [
        { to: '/about', label: 'About Us' },
        { to: '/contact', label: 'Contact Us' },
        { to: '/faq', label: 'FAQ' },
        { to: '/terms', label: 'Terms & Conditions' },
        { to: '/privacy', label: 'Privacy Policy' },
        { to: '/shipping-policy', label: 'Shipping Policy' },
        { to: '/refund-policy', label: 'Return & Refund Policy' }
      ]
    }
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-12 space-y-8">
      <div className="border-b border-neutral-200 pb-4">
        <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">Website Sitemap</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Complete directory of shopping pages, departments, brands, account portals, and compliance policies.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {groups.map((group) => (
          <section key={group.title} className="bg-white border border-neutral-200 rounded-lg p-5 space-y-3">
            <h2 className="text-sm font-bold text-[#292933] pb-2 border-b border-neutral-100">{group.title}</h2>
            <ul className="space-y-2 text-sm text-neutral-600">
              {group.links.map((l) => (
                <li key={l.to}>
                  <Link to={l.to} className="hover:text-[#ff4300] hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="bg-white border border-neutral-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#292933] pb-2 border-b border-neutral-100">Product Departments</h2>
          <div className="grid grid-cols-2 gap-2 text-sm text-neutral-600">
            {activeCategories.map((c) => (
              <Link key={c.id} to={`/categories/${c.id}`} className="hover:text-[#ff4300] hover:underline">
                {c.name}
              </Link>
            ))}
          </div>
        </section>

        <section className="bg-white border border-neutral-200 rounded-lg p-5 space-y-3">
          <h2 className="text-sm font-bold text-[#292933] pb-2 border-b border-neutral-100">Featured Brands</h2>
          <div className="grid grid-cols-2 gap-2 text-sm text-neutral-600">
            {BRANDS_SEED.map((b) => (
              <Link key={b.slug} to={`/brands/${b.slug}`} className="hover:text-[#ff4300] hover:underline">
                {b.name}
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
};
