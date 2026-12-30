import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ShoppingCart,
  Search,
  Bell,
  User,
  Globe,
  Layers,
  ChevronDown,
  Ticket,
  Truck,
  Flame,
  CreditCard,
  Menu,
  X,
  LogIn,
  UserPlus,
  LogOut,
  Heart,
  Headphones,
  Store,
  Package,
  Scale,
  Tag,
  BookOpen,
  MapPin,
  HelpCircle
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';
import { useNotification } from '../../context/NotificationContext';
import { POPULAR_SEARCH_KEYWORDS } from '../../config/constants';

interface HeaderProps {
  onOpenCart: () => void;
  onOpenNotifications: () => void;
  onOpenAuth: (mode?: 'signin' | 'register') => void;
  onOpenPortal: () => void;
  onOpenDashboard: () => void;
  onOpenVoucherCenter: () => void;
  onOpenTrackOrder: () => void;
  onOpenEpsOptions: () => void;
  onScrollToFlashSale: () => void;
  selectedCategory: string;
  onSelectCategory: (cat: string) => void;
  searchQuery: string;
  setSearchQuery: (q: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  onOpenCart,
  onOpenNotifications,
  onOpenAuth,
  onOpenPortal,
  onOpenDashboard,
  onOpenVoucherCenter,
  onOpenTrackOrder,
  onOpenEpsOptions,
  onScrollToFlashSale,
  selectedCategory,
  onSelectCategory,
  searchQuery,
  setSearchQuery
}) => {
  const { language, setLanguage, t } = useLanguage();
  const { currentUser, isManager, signOut } = useAuth();
  const { itemCount, grandTotal } = useCart();
  const { products, categories, websiteSettings, wishlistIds, compareIds } = useStore();
  const { unreadCount } = useNotification();
  const { addToast } = useNotification();
  const navigate = useNavigate();

  const activeCategories = categories.filter((c) => c.isActive).sort((a, b) => a.sortOrder - b.sortOrder);
  const searchMatches = searchQuery.trim().length > 1
    ? products
        .filter((p) =>
          p.status === 'active' &&
          `${p.name} ${p.brand} ${p.category} ${p.sku}`.toLowerCase().includes(searchQuery.trim().toLowerCase())
        )
        .slice(0, 5)
    : [];

  const submitSearch = (q?: string) => {
    const term = (q !== undefined ? q : searchQuery).trim();
    setShowPopularSearch(false);
    if (term) {
      setSearchQuery(term);
      navigate(`/search?q=${encodeURIComponent(term)}`);
    } else {
      navigate('/search');
    }
  };

  const [showCategoryMenu, setShowCategoryMenu] = useState(false);
  const [showPopularSearch, setShowPopularSearch] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const searchBoxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target as Node)) {
        setShowPopularSearch(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSignOut = async () => {
    await signOut();
    addToast('Signed Out', 'You have been signed out of your TheSteps account.', 'info');
  };

  return (
    <header className="sticky top-0 z-40 bg-white shadow-xs">
      {/* TheSteps Top Utility Strip */}
      <div className="bg-[#f7f8fa] border-b border-neutral-200 text-[11px] text-[#292933]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-8 flex items-center justify-between gap-3">
          <div className="flex items-center gap-4 min-w-0">
            <button
              type="button"
              onClick={onOpenVoucherCenter}
              className="inline-flex items-center gap-1.5 font-semibold text-[#ff4300] hover:text-[#d93800] whitespace-nowrap cursor-pointer"
            >
              <Ticket className="w-3.5 h-3.5" />
              <span>Get Extra Discount</span>
            </button>
            {websiteSettings.announcementEnabled && (
              <>
                <span className="hidden md:inline text-neutral-400">|</span>
                <span className="hidden md:inline text-neutral-600 truncate">
                  {websiteSettings.announcementText}
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-3 sm:gap-4 shrink-0">
            <Link
              to="/track-order"
              className="inline-flex items-center gap-1 text-neutral-600 hover:text-[#ff4300] whitespace-nowrap"
            >
              <Truck className="w-3.5 h-3.5" />
              <span>{t('trackOrder')}</span>
            </Link>
            <Link
              to="/contact"
              className="hidden sm:inline-flex items-center gap-1 text-neutral-600 hover:text-[#ff4300] whitespace-nowrap"
            >
              <Headphones className="w-3.5 h-3.5" />
              <span>Support</span>
            </Link>

            {!currentUser ? (
              <div className="hidden sm:flex items-center gap-2 text-neutral-600">
                <button
                  type="button"
                  onClick={() => onOpenAuth('signin')}
                  className="hover:text-[#ff4300] font-semibold whitespace-nowrap cursor-pointer"
                >
                  Sign In
                </button>
                <span className="text-neutral-300">/</span>
                <button
                  type="button"
                  onClick={() => onOpenAuth('register')}
                  className="text-[#ff4300] hover:text-[#d93800] font-semibold whitespace-nowrap cursor-pointer"
                >
                  Register
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onOpenPortal}
                className="hidden sm:inline text-neutral-700 hover:text-[#ff4300] font-medium whitespace-nowrap cursor-pointer"
              >
                Hello, {currentUser.displayName.split(' ')[0]}
              </button>
            )}

            {/* EN | বাং Switcher */}
            <div className="flex items-center gap-1 bg-white border border-neutral-200 rounded px-1.5 py-0.5">
              <Globe className="w-3 h-3 text-neutral-400" />
              <button
                type="button"
                onClick={() => setLanguage('en')}
                className={`px-1 rounded cursor-pointer ${language === 'en' ? 'text-[#ff4300] font-bold' : 'text-neutral-500'}`}
              >
                EN
              </button>
              <span className="text-neutral-300">/</span>
              <button
                type="button"
                onClick={() => setLanguage('bn')}
                className={`px-1 rounded cursor-pointer ${language === 'bn' ? 'text-[#ff4300] font-bold' : 'text-neutral-500'}`}
              >
                বাং
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Navigation Row */}
      <div className="max-w-7xl mx-auto px-3 sm:px-6 py-3 flex items-center justify-between gap-2 sm:gap-5">
        {/* Left: Mobile Menu + Brand SVG + Categories Mega Dropdown */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowMobileMenu(!showMobileMenu)}
            className="lg:hidden p-1.5 rounded border border-neutral-200 text-[#292933] hover:bg-neutral-100 cursor-pointer"
            aria-label="Toggle menu"
          >
            {showMobileMenu ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>

          <Link
            to="/"
            onClick={() => {
              onSelectCategory('all');
              setSearchQuery('');
            }}
            className="flex items-center gap-2 cursor-pointer text-left"
          >
            {/* TheSteps Brand Mark SVG */}
            <svg width="32" height="32" viewBox="0 0 36 36" fill="none" aria-hidden="true" className="shrink-0">
              <rect width="36" height="36" rx="7" fill="#ff4300" />
              <rect x="8" y="21" width="6" height="6" rx="1.2" fill="white" />
              <rect x="15" y="15" width="6" height="12" rx="1.2" fill="white" />
              <rect x="22" y="9" width="6" height="18" rx="1.2" fill="white" />
            </svg>
            <div className="leading-none">
              <span className="text-lg sm:text-2xl font-extrabold tracking-tight text-[#292933]">
                {websiteSettings.siteName === 'TheSteps' ? (
                  <>The<span className="text-[#ff4300]">Steps</span></>
                ) : (
                  websiteSettings.siteName
                )}
              </span>
              <span className="block text-[9px] font-medium text-neutral-500 tracking-wide truncate max-w-[140px]">
                {websiteSettings.supportEmail.replace(/^support@/, '') || 'thesteps.com.bd'}
              </span>
            </div>
          </Link>

          {/* Staggered Hamburger Categories Dropdown */}
          <div className="relative hidden lg:block ml-2">
            <button
              type="button"
              onClick={() => setShowCategoryMenu(!showCategoryMenu)}
              className="flex items-center gap-2 px-3 py-2 rounded-[5px] border border-neutral-200 hover:border-[#ff4300] bg-white text-xs font-semibold text-[#292933] cursor-pointer transition-colors"
            >
              <span className="flex flex-col gap-[3px] w-4">
                <span className="h-[2px] w-4 bg-[#ff4300] rounded"></span>
                <span className="h-[2px] w-2.5 bg-[#292933] rounded"></span>
                <span className="h-[2px] w-3.5 bg-[#ff4300] rounded"></span>
              </span>
              <span>Categories</span>
              <ChevronDown className="w-3.5 h-3.5 text-neutral-500" />
            </button>

            {showCategoryMenu && (
              <div
                onMouseLeave={() => setShowCategoryMenu(false)}
                className="absolute left-0 top-full mt-1.5 w-64 bg-white border border-neutral-200 rounded-lg shadow-xl py-2 z-50"
              >
                <button
                  type="button"
                  onClick={() => {
                    onSelectCategory('all');
                    setShowCategoryMenu(false);
                    navigate('/products');
                  }}
                  className="w-full text-left px-4 py-2 text-xs font-semibold flex items-center justify-between cursor-pointer text-[#292933] hover:bg-neutral-50 hover:text-[#ff4300]"
                >
                  <span>{language === 'bn' ? 'সকল পণ্য' : 'All Products'}</span>
                  <span className="text-neutral-400">›</span>
                </button>
                {activeCategories.map((cat) => (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => {
                      onSelectCategory(cat.id);
                      setShowCategoryMenu(false);
                      navigate(`/products?category=${encodeURIComponent(cat.id)}`);
                    }}
                    className={`w-full text-left px-4 py-2 text-xs flex items-center justify-between cursor-pointer transition-colors ${
                      selectedCategory === cat.id
                        ? 'bg-[#ff4300]/10 text-[#ff4300] font-semibold'
                        : 'text-[#292933] hover:bg-neutral-50 hover:text-[#ff4300]'
                    }`}
                  >
                    <span>{language === 'bn' ? cat.nameBn : cat.name}</span>
                    <span className="text-neutral-400">›</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Center: Squared Search Bar + "Popular Right Now" Trending Dropdown */}
        <div ref={searchBoxRef} className="flex-1 max-w-xl relative hidden sm:block">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submitSearch();
            }}
            className="flex items-stretch border-2 border-[#ff4300] rounded-[5px] overflow-hidden bg-white"
          >
            <input
              type="text"
              value={searchQuery}
              onFocus={() => setShowPopularSearch(true)}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t('searchPlaceholder')}
              className="flex-1 px-3.5 py-2 text-xs text-[#292933] placeholder:text-neutral-400 focus:outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="px-2 text-neutral-400 hover:text-[#292933] text-xs cursor-pointer"
                aria-label="Clear search"
              >
                ✕
              </button>
            )}
            <button
              type="submit"
              className="px-4 py-2 bg-[#ff4300] hover:bg-[#d93800] text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
            >
              <Search className="w-3.5 h-3.5" />
              <span>Search</span>
            </button>
          </form>

          {showPopularSearch && (
            <div className="absolute left-0 right-0 top-full mt-1 bg-white border border-neutral-200 rounded-lg shadow-xl p-4 z-50 space-y-3">
              {searchMatches.length > 0 && (
                <div className="space-y-1.5 pb-3 border-b border-neutral-100">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-neutral-500">Matching Products</p>
                  {searchMatches.map((prod) => (
                    <Link
                      key={prod.id}
                      to={`/products/${prod.id}`}
                      onClick={() => setShowPopularSearch(false)}
                      className="flex items-center justify-between gap-3 px-2 py-1.5 rounded hover:bg-neutral-50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {prod.images[0] ? (
                          <img src={prod.images[0]} alt="" referrerPolicy="no-referrer" className="w-8 h-8 rounded object-cover shrink-0 bg-neutral-100" />
                        ) : (
                          <div className="w-8 h-8 rounded bg-neutral-100 flex items-center justify-center shrink-0">
                            <Package className="w-4 h-4 text-neutral-400" />
                          </div>
                        )}
                        <span className="text-xs font-medium text-[#292933] truncate">{prod.name}</span>
                      </div>
                      <span className="text-xs font-bold text-[#ff4300] font-mono-num shrink-0">
                        {websiteSettings.currencySymbol}{prod.discountedPrice.toLocaleString()}
                      </span>
                    </Link>
                  ))}
                </div>
              )}

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-500 flex items-center gap-1.5">
                    <Flame className="w-3.5 h-3.5 text-[#ff4300]" />
                    <span>Popular Right Now</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowPopularSearch(false)}
                    className="text-[11px] text-neutral-400 hover:text-[#292933] cursor-pointer"
                  >
                    Close
                  </button>
                </div>
                <div className="flex flex-wrap gap-2">
                  {POPULAR_SEARCH_KEYWORDS.map((kw) => (
                    <button
                      key={kw.label}
                      type="button"
                      onClick={() => submitSearch(kw.label)}
                      className={`px-3 py-1 rounded text-xs border cursor-pointer transition-colors ${
                        kw.hot
                          ? 'border-[#ff4300]/40 bg-[#ff4300]/5 text-[#ff4300] font-semibold'
                          : 'border-neutral-200 bg-neutral-50 text-[#292933] hover:border-[#ff4300]'
                      }`}
                    >
                      {kw.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Right Controls: Admin (Managers Only), Notifications, Sign In / Register OR Account, Cart */}
        <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
          {isManager && (
            <button
              type="button"
              onClick={onOpenDashboard}
              className="hidden md:flex items-center gap-1.5 px-3 py-2 bg-[#292933] hover:bg-[#1b1b28] text-white text-xs font-semibold rounded-[5px] cursor-pointer transition-colors whitespace-nowrap shrink-0"
            >
              <Layers className="w-3.5 h-3.5 text-[#ff4300]" />
              <span>{currentUser?.role === 'seller' ? t('sellerPanel') : t('dashboard')}</span>
            </button>
          )}

          <Link
            to="/wishlist"
            className="relative p-2 text-[#292933] hover:text-[#ff4300] rounded-full hover:bg-neutral-100 transition-colors shrink-0"
            title="Wishlist"
            aria-label="Wishlist"
          >
            <Heart className="w-5 h-5" />
            {wishlistIds.length > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 bg-[#ff4300] text-white text-[10px] font-bold rounded-full flex items-center justify-center font-mono-num">
                {wishlistIds.length}
              </span>
            )}
          </Link>

          <Link
            to="/compare"
            className="hidden sm:flex relative p-2 text-[#292933] hover:text-[#008ED2] rounded-full hover:bg-neutral-100 transition-colors shrink-0"
            title="Compare Products"
            aria-label="Compare Products"
          >
            <Scale className="w-5 h-5" />
            {compareIds.length > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 bg-[#008ED2] text-white text-[10px] font-bold rounded-full flex items-center justify-center font-mono-num">
                {compareIds.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={onOpenNotifications}
            className="relative p-2 text-[#292933] hover:text-[#ff4300] rounded-full hover:bg-neutral-100 cursor-pointer transition-colors shrink-0"
            title="Notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-0.5 right-0.5 min-w-4 h-4 px-1 bg-[#ff4300] text-white text-[10px] font-bold rounded-full flex items-center justify-center font-mono-num">
                {unreadCount}
              </span>
            )}
          </button>

          {!currentUser ? (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={() => onOpenAuth('signin')}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-[5px] border border-neutral-300 hover:border-[#ff4300] bg-white text-[#292933] hover:text-[#ff4300] text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 rounded-[5px] bg-[#292933] hover:bg-[#1b1b28] text-white text-[11px] sm:text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <UserPlus className="w-3.5 h-3.5 text-[#ff4300]" />
                <span>Register</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={onOpenPortal}
                className="flex items-center gap-2 px-2 py-1.5 rounded-[5px] hover:bg-neutral-100 text-[#292933] cursor-pointer transition-colors whitespace-nowrap shrink-0"
                title="My TheSteps Account"
              >
                <div className="w-7 h-7 rounded-full bg-[#E6F4FB] border border-[#008ED2]/30 flex items-center justify-center text-xs font-bold text-[#008ED2] overflow-hidden shrink-0">
                  {currentUser.photoURL ? (
                    <img src={currentUser.photoURL} alt={currentUser.displayName} className="w-full h-full object-cover" />
                  ) : currentUser.displayName ? (
                    currentUser.displayName.charAt(0).toUpperCase()
                  ) : (
                    <User className="w-4 h-4" />
                  )}
                </div>
                <div className="text-left hidden xl:block leading-tight">
                  <span className="block text-[10px] text-neutral-500">My Account</span>
                  <span className="block text-xs font-semibold truncate max-w-[90px]">
                    {currentUser.displayName.split(' ')[0]}
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={handleSignOut}
                title="Sign Out"
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-2 rounded-[5px] border border-neutral-200 hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700 text-neutral-600 text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden lg:inline">Sign Out</span>
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={onOpenCart}
            className="flex items-center gap-2 px-2.5 sm:px-3 py-2 bg-[#ff4300] hover:bg-[#d93800] text-white rounded-[5px] cursor-pointer transition-colors shadow-xs whitespace-nowrap shrink-0"
            title="Shopping Cart"
          >
            <div className="relative">
              <ShoppingCart className="w-4 h-4" />
              {itemCount > 0 && (
                <span className="absolute -top-2 -right-2 min-w-4 h-4 px-1 bg-[#292933] text-white text-[10px] font-bold rounded-full flex items-center justify-center font-mono-num">
                  {itemCount}
                </span>
              )}
            </div>
            <span className="text-xs font-bold font-mono-num hidden sm:inline">৳{grandTotal.toLocaleString()}</span>
          </button>
        </div>
      </div>

      {/* Mobile Search Bar */}
      <div className="sm:hidden px-3 pb-2.5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            submitSearch();
          }}
          className="flex items-stretch border-2 border-[#ff4300] rounded-[5px] overflow-hidden bg-white"
        >
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={`Search in ${websiteSettings.siteName}...`}
            className="flex-1 px-3 py-1.5 text-xs text-[#292933] focus:outline-none"
          />
          <button
            type="submit"
            className="px-3 bg-[#ff4300] text-white flex items-center justify-center"
            aria-label="Search"
          >
            <Search className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* Quick Action Bar (Single-Line Nav Links) */}
      <div className="bg-[#292933] text-white text-xs overflow-x-auto no-scrollbar">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-9 flex items-center justify-between gap-6 whitespace-nowrap">
          <div className="flex items-center gap-5 sm:gap-6">
            <Link to="/products" className="inline-flex items-center gap-1.5 font-semibold hover:text-[#ff4300] transition-colors">
              <Store className="w-3.5 h-3.5 text-[#ff4300]" />
              <span>All Products</span>
            </Link>
            <Link to="/campaigns/super-deals" className="inline-flex items-center gap-1.5 font-semibold text-[#ff4300] hover:text-white transition-colors">
              <Flame className="w-3.5 h-3.5" />
              <span>Campaigns</span>
            </Link>
            <Link to="/brands" className="inline-flex items-center gap-1.5 hover:text-[#ff4300] transition-colors">
              <Tag className="w-3.5 h-3.5 text-amber-300" />
              <span>Brands</span>
            </Link>
            <Link to="/blog" className="inline-flex items-center gap-1.5 hover:text-[#ff4300] transition-colors">
              <BookOpen className="w-3.5 h-3.5 text-sky-300" />
              <span>Guides</span>
            </Link>
            <Link to="/stores" className="inline-flex items-center gap-1.5 hover:text-[#ff4300] transition-colors">
              <MapPin className="w-3.5 h-3.5 text-emerald-400" />
              <span>Stores</span>
            </Link>
            <button
              type="button"
              onClick={onOpenVoucherCenter}
              className="inline-flex items-center gap-1.5 hover:text-[#ff4300] cursor-pointer transition-colors"
            >
              <Ticket className="w-3.5 h-3.5 text-[#EC1561]" />
              <span>Vouchers</span>
            </button>
            <Link to="/my-orders" className="inline-flex items-center gap-1.5 hover:text-[#ff4300] transition-colors">
              <Package className="w-3.5 h-3.5 text-amber-300" />
              <span>My Orders</span>
            </Link>
            <Link to="/track-order" className="inline-flex items-center gap-1.5 hover:text-[#ff4300] transition-colors">
              <Truck className="w-3.5 h-3.5 text-[#008ED2]" />
              <span>Track Order</span>
            </Link>
            <Link to="/faq" className="inline-flex items-center gap-1.5 hover:text-[#ff4300] transition-colors">
              <HelpCircle className="w-3.5 h-3.5 text-neutral-300" />
              <span>FAQ</span>
            </Link>
            <Link to="/contact" className="inline-flex items-center gap-1.5 hover:text-[#ff4300] transition-colors">
              <Headphones className="w-3.5 h-3.5 text-emerald-400" />
              <span>Contact</span>
            </Link>
            <button
              type="button"
              onClick={onOpenEpsOptions}
              className="inline-flex items-center gap-1.5 hover:text-[#ff4300] cursor-pointer transition-colors"
            >
              <CreditCard className="w-3.5 h-3.5 text-emerald-400" />
              <span>Payment Options</span>
            </button>
            {isManager && (
              <button
                type="button"
                onClick={onOpenDashboard}
                className="inline-flex items-center gap-1.5 text-amber-300 hover:text-white font-semibold cursor-pointer transition-colors"
              >
                <Layers className="w-3.5 h-3.5" />
                <span>{currentUser?.role === 'seller' ? t('sellerPanel') : t('dashboard')}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Mobile Categories & Account Drawer */}
      {showMobileMenu && (
        <div className="lg:hidden border-t border-neutral-200 bg-white max-h-80 overflow-y-auto px-4 py-3 space-y-3">
          {!currentUser ? (
            <div className="grid grid-cols-2 gap-2 pb-2 border-b border-neutral-100">
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  onOpenAuth('signin');
                }}
                className="py-2 px-3 rounded border border-neutral-300 text-xs font-semibold text-[#292933] flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  onOpenAuth('register');
                }}
                className="py-2 px-3 rounded bg-[#ff4300] text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Register</span>
              </button>
            </div>
          ) : (
            <div className="flex items-center justify-between pb-2 border-b border-neutral-100 text-xs">
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  onOpenPortal();
                }}
                className="font-semibold text-[#292933] cursor-pointer"
              >
                My Account ({currentUser.displayName})
              </button>
              <button
                type="button"
                onClick={() => {
                  setShowMobileMenu(false);
                  handleSignOut();
                }}
                className="text-rose-600 font-semibold cursor-pointer"
              >
                Sign Out
              </button>
            </div>
          )}

          <div className="grid grid-cols-2 gap-2">
            {activeCategories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => {
                  onSelectCategory(cat.id);
                  setShowMobileMenu(false);
                  navigate(`/products?category=${encodeURIComponent(cat.id)}`);
                }}
                className={`text-left px-3 py-2 rounded text-xs cursor-pointer ${
                  selectedCategory === cat.id
                    ? 'bg-[#ff4300] text-white font-semibold'
                    : 'bg-neutral-50 text-[#292933] hover:bg-neutral-100'
                }`}
              >
                {language === 'bn' ? cat.nameBn : cat.name}
              </button>
            ))}
          </div>
        </div>
      )}
    </header>
  );
};
