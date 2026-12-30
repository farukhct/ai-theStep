import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Heart, ShoppingCart, Trash2, ArrowRight, Package } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { useCart } from '../../context/CartContext';

export const WishlistPage: React.FC = () => {
  const { products, wishlistIds, toggleWishlistItem, clearWishlist, websiteSettings } = useStore();
  const { addToCart } = useCart();
  const navigate = useNavigate();

  const savedProducts = products.filter((p) => wishlistIds.includes(p.id));

  const handleMoveToCart = (productId: string) => {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const variant = product.variants.find((v) => v.stock - (v.reservedStock || 0) > 0) || product.variants[0];
    if (variant) {
      addToCart(product, variant, 1);
      toggleWishlistItem(productId);
    }
  };

  if (savedProducts.length === 0) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <Heart className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-[#292933]">Your wishlist is empty</h1>
        <p className="text-sm text-neutral-500 mt-1">
          Tap the heart icon on any product to save it here for later.
        </p>
        <Link
          to="/products"
          className="inline-flex items-center gap-2 mt-6 px-6 py-3 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded transition-colors"
        >
          <span>Explore Products</span>
          <ArrowRight className="w-4 h-4" />
        </Link>
      </div>
    );
  }

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8">
      <div className="flex items-end justify-between border-b border-neutral-200 pb-4 mb-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#292933]">Wishlist</h1>
          <p className="text-sm text-neutral-500 mt-1">
            <span className="font-mono-num font-medium text-[#292933]">{savedProducts.length}</span> saved item(s)
          </p>
        </div>
        <button
          type="button"
          onClick={clearWishlist}
          className="text-xs font-medium text-neutral-500 hover:text-red-600 cursor-pointer"
        >
          Clear All
        </button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {savedProducts.map((product) => {
          const inStock = product.variants.some((v) => v.stock - (v.reservedStock || 0) > 0);
          return (
            <div key={product.id} className="bg-white border border-neutral-200 rounded-lg overflow-hidden flex flex-col">
              <div
                onClick={() => navigate(`/products/${product.id}`)}
                className="relative aspect-square bg-neutral-100 cursor-pointer flex items-center justify-center overflow-hidden"
              >
                {product.images[0] ? (
                  <img
                    src={product.images[0]}
                    alt={product.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover hover:scale-105 transition-transform duration-300"
                  />
                ) : (
                  <Package className="w-10 h-10 text-neutral-300" />
                )}
              </div>
              <div className="p-4 flex-1 flex flex-col justify-between gap-3">
                <div>
                  <p className="text-[11px] text-neutral-500 truncate">{product.brand}</p>
                  <Link
                    to={`/products/${product.id}`}
                    className="text-sm font-medium text-[#292933] hover:text-[#ff4300] line-clamp-2 mt-0.5"
                  >
                    {product.name}
                  </Link>
                  <div className="flex items-baseline gap-2 mt-2">
                    <span className="text-base font-bold text-[#ff4300] font-mono-num">
                      {websiteSettings.currencySymbol}{product.discountedPrice.toLocaleString()}
                    </span>
                    {product.regularPrice > product.discountedPrice && (
                      <span className="text-xs text-neutral-400 line-through font-mono-num">
                        {websiteSettings.currencySymbol}{product.regularPrice.toLocaleString()}
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={!inStock}
                    onClick={() => handleMoveToCart(product.id)}
                    className="flex-1 py-2 px-3 bg-[#ff4300] hover:bg-[#d93800] disabled:bg-neutral-300 text-white text-xs font-semibold rounded flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>{inStock ? 'Move to Cart' : 'Sold Out'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleWishlistItem(product.id)}
                    aria-label="Remove from wishlist"
                    className="p-2 border border-neutral-200 rounded text-neutral-500 hover:text-red-600 hover:border-red-200 cursor-pointer transition-colors"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
