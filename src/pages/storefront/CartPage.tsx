import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Trash2, Minus, Plus, Tag, ArrowRight, Truck, Package } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import { useStore } from '../../context/StoreContext';

interface CartPageProps {
  onOpenCheckout: () => void;
}

export const CartPage: React.FC<CartPageProps> = ({ onOpenCheckout }) => {
  const {
    cart: items,
    subtotal,
    discount,
    shippingFee,
    grandTotal,
    appliedCoupon,
    updateQuantity,
    removeFromCart,
    clearCart,
    applyCouponCode,
    removeCoupon
  } = useCart();
  const { websiteSettings } = useStore();
  const [couponCode, setCouponCode] = useState('');

  const threshold = websiteSettings.freeDeliveryThreshold || 2500;
  const remainingForFree = Math.max(0, threshold - subtotal);
  const progressPct = threshold > 0 ? Math.min(100, Math.round((subtotal / threshold) * 100)) : 100;

  const handleApplyCoupon = (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponCode.trim()) return;
    if (applyCouponCode(couponCode.trim())) {
      setCouponCode('');
    }
  };

  if (items.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <ShoppingBag className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-[#292933]">Your shopping cart is empty</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Explore our latest gadgets, beauty essentials, and home favorites to get started.
        </p>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 mt-6 px-6 py-3 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded transition-colors"
        >
          <span>Start Shopping</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="flex items-end justify-between border-b border-neutral-200 pb-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">Shopping Cart</h1>
          <p className="text-sm text-neutral-500 mt-1">
            <span className="font-mono-num font-medium text-[#292933]">{items.reduce((s, i) => s + i.quantity, 0)}</span> item(s) ready for checkout
          </p>
        </div>
        <button
          type="button"
          onClick={clearCart}
          className="text-xs font-medium text-neutral-500 hover:text-red-600 cursor-pointer"
        >
          Clear Cart
        </button>
      </div>

      {/* Free Delivery Progress */}
      {threshold > 0 && (
        <div className="bg-white border border-neutral-200 rounded-lg p-4 mb-6">
          <div className="flex items-center gap-2 text-sm text-[#292933] mb-2">
            <Truck className="w-4 h-4 text-[#1b8a3a]" />
            {remainingForFree === 0 ? (
              <span className="font-medium text-[#1b8a3a]">
                You unlocked free delivery across Bangladesh.
              </span>
            ) : (
              <span>
                Add <strong className="font-mono-num">{websiteSettings.currencySymbol}{remainingForFree.toLocaleString()}</strong> more for free nationwide delivery.
              </span>
            )}
          </div>
          <div className="h-1.5 w-full bg-neutral-100 rounded-full overflow-hidden">
            <div
              className="h-full bg-[#1b8a3a] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Line Items */}
        <div className="lg:col-span-8 bg-white border border-neutral-200 rounded-lg divide-y divide-neutral-200">
          {items.map((item) => (
            <div key={`${item.productId}-${item.variantId}`} className="p-4 sm:p-5 flex gap-4">
              <Link
                to={`/products/${item.productId}`}
                className="w-20 h-20 sm:w-24 sm:h-24 rounded bg-neutral-100 border border-neutral-200 overflow-hidden shrink-0 flex items-center justify-center"
              >
                {item.image ? (
                  <img src={item.image} alt={item.productName} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                ) : (
                  <Package className="w-6 h-6 text-neutral-300" />
                )}
              </Link>
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <Link
                      to={`/products/${item.productId}`}
                      className="text-sm sm:text-base font-medium text-[#292933] hover:text-[#ff4300] line-clamp-2"
                    >
                      {item.productName}
                    </Link>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {item.color}{item.size && item.size !== 'Standard' ? ` · ${item.size}` : ''} · SKU {item.variantSku}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(item.variantId)}
                    aria-label="Remove item"
                    className="p-1.5 text-neutral-400 hover:text-red-600 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex items-center border border-neutral-300 rounded">
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.variantId, item.quantity - 1)}
                      className="p-1.5 text-neutral-600 hover:text-[#ff4300] cursor-pointer"
                      aria-label="Decrease quantity"
                    >
                      <Minus className="w-3.5 h-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-semibold font-mono-num">{item.quantity}</span>
                    <button
                      type="button"
                      onClick={() => updateQuantity(item.variantId, item.quantity + 1)}
                      className="p-1.5 text-neutral-600 hover:text-[#ff4300] cursor-pointer"
                      aria-label="Increase quantity"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="text-right">
                    <p className="text-sm sm:text-base font-bold text-[#292933] font-mono-num">
                      {websiteSettings.currencySymbol}{(item.discountedPrice * item.quantity).toLocaleString()}
                    </p>
                    <p className="text-[11px] text-neutral-400 font-mono-num">
                      {websiteSettings.currencySymbol}{item.discountedPrice.toLocaleString()} each
                    </p>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Summary */}
        <aside className="lg:col-span-4 bg-white border border-neutral-200 rounded-lg p-5 space-y-5 sticky top-24">
          <h2 className="text-base font-bold text-[#292933]">Order Summary</h2>

          {/* Coupon Entry */}
          <form onSubmit={handleApplyCoupon} className="space-y-2">
            <label className="text-xs font-medium text-neutral-600 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5" />
              Promo or Voucher Code
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={couponCode}
                onChange={(e) => setCouponCode(e.target.value)}
                placeholder="e.g., SMART10"
                className="flex-1 px-3 py-2 text-sm border border-neutral-200 rounded uppercase focus:outline-none focus:border-[#ff4300]"
              />
              <button
                type="submit"
                className="px-4 py-2 bg-[#292933] hover:bg-[#ff4300] text-white text-sm font-semibold rounded cursor-pointer transition-colors"
              >
                Apply
              </button>
            </div>
            {appliedCoupon && (
              <div className="flex items-center justify-between text-xs text-[#1b8a3a] bg-emerald-50 border border-emerald-200 rounded px-2.5 py-1.5">
                <span className="font-medium">Applied: {appliedCoupon.code}</span>
                <button type="button" onClick={removeCoupon} className="underline cursor-pointer">
                  Remove
                </button>
              </div>
            )}
          </form>

          <dl className="space-y-2.5 text-sm border-t border-neutral-200 pt-4">
            <div className="flex justify-between">
              <dt className="text-neutral-500">Subtotal</dt>
              <dd className="font-medium text-[#292933] font-mono-num">
                {websiteSettings.currencySymbol}{subtotal.toLocaleString()}
              </dd>
            </div>
            {discount > 0 && (
              <div className="flex justify-between text-[#1b8a3a]">
                <dt>Discount</dt>
                <dd className="font-medium font-mono-num">
                  -{websiteSettings.currencySymbol}{discount.toLocaleString()}
                </dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-neutral-500">Estimated Shipping</dt>
              <dd className="font-medium text-[#292933] font-mono-num">
                {shippingFee === 0 ? 'Free' : `${websiteSettings.currencySymbol}${shippingFee.toLocaleString()}`}
              </dd>
            </div>
            <div className="flex justify-between pt-3 border-t border-neutral-200 text-base font-bold text-[#292933]">
              <dt>Estimated Total</dt>
              <dd className="text-[#ff4300] font-mono-num">
                {websiteSettings.currencySymbol}{grandTotal.toLocaleString()}
              </dd>
            </div>
          </dl>

          <button
            type="button"
            onClick={onOpenCheckout}
            className="w-full py-3 bg-[#ff4300] hover:bg-[#d93800] text-white font-semibold rounded flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <span>Proceed to Checkout</span>
            <ArrowRight className="w-4 h-4" />
          </button>

          <Link
            to="/products"
            className="block text-center text-xs font-medium text-neutral-500 hover:text-[#ff4300]"
          >
            Continue Shopping
          </Link>
        </aside>
      </div>
    </div>
  );
};
