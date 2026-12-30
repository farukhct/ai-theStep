import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  PhoneCall,
  Mail,
  MapPin,
  ShieldCheck,
  FileText,
  ExternalLink,
  Home,
  LayoutGrid,
  ShoppingCart,
  User,
  MessageCircle
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useNotification } from '../../context/NotificationContext';
import { useCart } from '../../context/CartContext';

interface FooterProps {
  onOpenDevDocs: () => void;
  onOpenGdpr: () => void;
  onOpenEpsOptions: () => void;
  onOpenTrackOrder: () => void;
  onOpenVoucherCenter: () => void;
  onOpenCart: () => void;
  onOpenPortal: () => void;
  onScrollTop: () => void;
}

export const Footer: React.FC<FooterProps> = ({
  onOpenDevDocs,
  onOpenGdpr,
  onOpenEpsOptions,
  onOpenVoucherCenter,
  onOpenCart,
  onOpenPortal,
  onScrollTop
}) => {
  const { websiteSettings } = useStore();
  const { addToast } = useNotification();
  const { itemCount } = useCart();
  const [email, setEmail] = useState('');

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.includes('@')) {
      addToast('Invalid Email', 'Please enter a valid email address.', 'warning');
      return;
    }
    addToast('Subscribed!', 'You will receive Flash Sale alerts and weekly vouchers.', 'success');
    setEmail('');
  };

  return (
    <>
      <footer className="bg-[#292933] text-neutral-300 pt-12 pb-20 sm:pb-10 mt-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10 border-b border-white/10 text-xs">
            {/* Brand & Address */}
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-2xl font-extrabold text-white tracking-tight">
                  {websiteSettings.siteName === 'TheSteps' ? (
                    <>The<span className="text-[#ff4300]">Steps</span></>
                  ) : (
                    websiteSettings.siteName
                  )}
                </span>
              </div>
              <p className="text-neutral-400 leading-relaxed">
                {websiteSettings.tagline}. Trusted marketplace across all 64 districts of Bangladesh.
              </p>
              <div className="space-y-1.5 text-neutral-300 pt-1">
                <p className="flex items-start gap-2">
                  <MapPin className="w-4 h-4 text-[#ff4300] shrink-0 mt-0.5" />
                  <span>{websiteSettings.address}</span>
                </p>
                <p className="flex items-center gap-2">
                  <PhoneCall className="w-4 h-4 text-[#ff4300] shrink-0" />
                  <span className="font-mono-num">{websiteSettings.supportPhoneHours}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-[#ff4300] shrink-0" />
                  <span>{websiteSettings.supportEmail}</span>
                </p>
              </div>
            </div>

            {/* Storefront Links */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">Marketplace</h4>
              <ul className="space-y-2 text-neutral-400">
                <li><Link to="/products" className="hover:text-[#ff4300]">All Products</Link></li>
                <li><Link to="/campaigns/super-deals" className="hover:text-[#ff4300]">SuperDeals &amp; Campaigns</Link></li>
                <li><Link to="/brands" className="hover:text-[#ff4300]">Brands &amp; Manufacturers</Link></li>
                <li><Link to="/compare" className="hover:text-[#ff4300]">Compare Products</Link></li>
                <li><Link to="/wishlist" className="hover:text-[#ff4300]">Wishlist</Link></li>
                <li><Link to="/blog" className="hover:text-[#ff4300]">Buying Guides &amp; Blog</Link></li>
                <li><Link to="/stores" className="hover:text-[#ff4300]">Store &amp; Hub Locator</Link></li>
                <li>
                  <button type="button" onClick={onOpenVoucherCenter} className="hover:text-[#ff4300] cursor-pointer">
                    Voucher Center
                  </button>
                </li>
              </ul>
            </div>

            {/* Customer Care & Compliance */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">Support &amp; Policies</h4>
              <ul className="space-y-2 text-neutral-400">
                <li><Link to="/about" className="hover:text-[#ff4300]">About Us</Link></li>
                <li><Link to="/contact" className="hover:text-[#ff4300]">Contact Us</Link></li>
                <li><Link to="/faq" className="hover:text-[#ff4300]">FAQ</Link></li>
                <li><Link to="/my-orders" className="hover:text-[#ff4300]">Order History</Link></li>
                <li><Link to="/track-order" className="hover:text-[#ff4300]">Track Your Order</Link></li>
                <li><Link to="/returns" className="hover:text-[#ff4300]">Returns &amp; Refunds</Link></li>
                <li><Link to="/terms" className="hover:text-[#ff4300]">Terms &amp; Conditions</Link></li>
                <li><Link to="/privacy" className="hover:text-[#ff4300]">Privacy Policy</Link></li>
                <li><Link to="/shipping-policy" className="hover:text-[#ff4300]">Shipping Policy</Link></li>
                <li><Link to="/refund-policy" className="hover:text-[#ff4300]">Return &amp; Refund Policy</Link></li>
                <li><Link to="/sitemap" className="hover:text-[#ff4300]">Sitemap</Link></li>
              </ul>
            </div>

            {/* Newsletter & Quick Tools */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold uppercase tracking-wider text-white">Get Flash Deal Alerts</h4>
              <p className="text-neutral-400">Subscribe for exclusive voucher drops and flash sale alerts.</p>
              <form onSubmit={handleSubscribe} className="flex gap-2">
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="Your email address"
                  className="flex-1 px-3 py-2 rounded bg-[#1b1b28] border border-white/15 text-xs text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#ff4300]"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 rounded bg-[#ff4300] hover:bg-[#d93800] text-white font-semibold text-xs cursor-pointer shrink-0"
                >
                  Join
                </button>
              </form>
              <div className="pt-2 space-y-1.5 text-[11px]">
                <button type="button" onClick={onOpenGdpr} className="hover:text-[#ff4300] inline-flex items-center gap-1 cursor-pointer block">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>GDPR &amp; Privacy Center</span>
                </button>
                <button type="button" onClick={onOpenEpsOptions} className="hover:text-[#ff4300] inline-flex items-center gap-1 cursor-pointer block">
                  <ExternalLink className="w-3.5 h-3.5 text-[#008ED2]" />
                  <span>EPS Payment Gateway Options</span>
                </button>
                <button type="button" onClick={onOpenDevDocs} className="hover:text-[#ff4300] inline-flex items-center gap-1 cursor-pointer block">
                  <FileText className="w-3.5 h-3.5" />
                  <span>API &amp; Architecture Docs</span>
                </button>
              </div>
            </div>
          </div>

          {/* Payment Strip & Copyright */}
          <div className="pt-6 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-[11px] text-neutral-400">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-white">Payment Methods (EPS · BDT ৳):</span>
              <span>VISA · Mastercard · AMEX · bKash · Nagad · Rocket · Upay · Internet Banking · COD</span>
            </div>
            <p>{websiteSettings.footerCopyright}</p>
          </div>
        </div>
      </footer>

      {/* Direct Support Floating Button (Desktop) */}
      <a
        href={`tel:${websiteSettings.supportPhone}`}
        title={`Call Support: ${websiteSettings.supportPhoneHours}`}
        className="hidden sm:flex fixed bottom-5 right-5 z-30 items-center gap-2 px-3.5 py-2.5 rounded-full bg-[#1b8a3a] hover:bg-[#15702f] text-white text-xs font-semibold shadow-lg transition-transform hover:scale-105"
      >
        <MessageCircle className="w-4 h-4" />
        <span>Help · {websiteSettings.supportPhone}</span>
      </a>

      {/* Compact Mobile Sticky Bottom Bar (well within <=15% viewport height) */}
      <nav className="sm:hidden fixed bottom-0 left-0 right-0 z-40 h-14 bg-white border-t border-neutral-200 grid grid-cols-4 text-[10px] font-medium text-neutral-600">
        <button type="button" onClick={onScrollTop} className="flex flex-col items-center justify-center gap-0.5 text-[#ff4300]">
          <Home className="w-4 h-4" />
          <span>Home</span>
        </button>
        <button type="button" onClick={onOpenVoucherCenter} className="flex flex-col items-center justify-center gap-0.5">
          <LayoutGrid className="w-4 h-4" />
          <span>Vouchers</span>
        </button>
        <button type="button" onClick={onOpenCart} className="relative flex flex-col items-center justify-center gap-0.5">
          <ShoppingCart className="w-4 h-4" />
          {itemCount > 0 && (
            <span className="absolute top-1.5 right-6 min-w-4 h-4 px-1 bg-[#ff4300] text-white text-[9px] font-bold rounded-full flex items-center justify-center">
              {itemCount}
            </span>
          )}
          <span>Cart</span>
        </button>
        <button type="button" onClick={onOpenPortal} className="flex flex-col items-center justify-center gap-0.5">
          <User className="w-4 h-4" />
          <span>Account</span>
        </button>
      </nav>
    </>
  );
};
