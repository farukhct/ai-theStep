import React, { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  ChevronRight,
  Heart,
  ShoppingCart,
  Star,
  Truck,
  ShieldCheck,
  RotateCcw,
  Handshake,
  Minus,
  Plus,
  Package,
  Scale,
  Ruler
} from 'lucide-react';
import { Product } from '../../types';
import { useStore } from '../../context/StoreContext';
import { useCart } from '../../context/CartContext';
import { useAuth } from '../../context/AuthContext';
import { ProductCard } from '../../components/storefront/ProductCard';

interface ProductDetailsPageProps {
  onOpenBid?: (product: Product) => void;
  onOpenCheckout?: () => void;
  onOpenSizeGuide?: () => void;
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({
  onOpenBid,
  onOpenCheckout,
  onOpenSizeGuide
}) => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const {
    products,
    categories,
    websiteSettings,
    isWishlisted,
    toggleWishlistItem,
    isCompared,
    toggleCompareItem,
    addProductReview
  } = useStore();
  const { addToCart } = useCart();
  const { currentUser } = useAuth();

  const product = useMemo(
    () => products.find((p) => p.id === id || p.slug === id),
    [products, id]
  );

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedVariantId, setSelectedVariantId] = useState<string>('');
  const [quantity, setQuantity] = useState(1);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewName, setReviewName] = useState(currentUser?.displayName || '');
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    setSelectedImageIdx(0);
    setQuantity(1);
    setImgFailed(false);
    if (product?.variants?.length) {
      const firstInStock =
        product.variants.find((v) => v.stock - (v.reservedStock || 0) > 0) || product.variants[0];
      setSelectedVariantId(firstInStock.id);
    }
  }, [product?.id]);

  if (!product) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-16 text-center">
        <Package className="w-12 h-12 text-neutral-300 mx-auto mb-3" />
        <h1 className="text-2xl font-bold text-[#292933]">Product not found</h1>
        <p className="text-sm text-neutral-500 mt-1">
          This item may have been removed or moved to another department.
        </p>
        <Link
          to="/products"
          className="inline-flex mt-6 px-5 py-2.5 bg-[#ff4300] hover:bg-[#d93800] text-white text-sm font-semibold rounded"
        >
          Browse All Products
        </Link>
      </div>
    );
  }

  const activeVariant =
    product.variants.find((v) => v.id === selectedVariantId) || product.variants[0];
  const availableStock = Math.max(0, (activeVariant?.stock || 0) - (activeVariant?.reservedStock || 0));
  const isOutOfStock = availableStock <= 0;
  const price = activeVariant?.discountedPrice || product.discountedPrice;
  const regularPrice = activeVariant?.regularPrice || product.regularPrice;
  const discountPct = regularPrice > price ? Math.round(((regularPrice - price) / regularPrice) * 100) : 0;
  const saved = isWishlisted(product.id);
  const compared = isCompared(product.id);
  const categoryName = categories.find((c) => c.id === product.category)?.name || product.category;

  const relatedProducts = products
    .filter((p) => p.status === 'active' && p.id !== product.id && p.category === product.category)
    .slice(0, 4);

  const fallbackRelated =
    relatedProducts.length > 0
      ? relatedProducts
      : products.filter((p) => p.status === 'active' && p.id !== product.id).slice(0, 4);

  const handleAddToCart = () => {
    if (!activeVariant || isOutOfStock) return;
    addToCart(product, activeVariant, Math.min(quantity, availableStock));
  };

  const handleBuyNow = () => {
    if (!activeVariant || isOutOfStock) return;
    addToCart(product, activeVariant, Math.min(quantity, availableStock));
    if (onOpenCheckout) onOpenCheckout();
    else navigate('/checkout');
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewComment.trim()) return;
    await addProductReview(product.id, {
      userName: (reviewName || currentUser?.displayName || 'Verified Shopper').trim(),
      rating: reviewRating,
      comment: reviewComment.trim(),
      verifiedPurchase: true
    });
    setReviewComment('');
    setReviewRating(5);
  };

  const mainImage = product.images[selectedImageIdx] || product.images[0];

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-10">
      {/* Breadcrumb */}
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-neutral-500">
        <Link to="/" className="hover:text-[#ff4300]">Home</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to="/products" className="hover:text-[#ff4300]">Products</Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <Link to={`/products?category=${product.category}`} className="hover:text-[#ff4300]">
          {categoryName}
        </Link>
        <ChevronRight className="w-3.5 h-3.5" />
        <span className="text-[#292933] font-medium truncate max-w-xs">{product.name}</span>
      </nav>

      {/* Main PDP Grid */}
      <div className="bg-white border border-neutral-200 rounded-lg p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12">
        {/* Left: Sticky Gallery */}
        <div className="lg:col-span-6 space-y-3 lg:sticky lg:top-24 lg:self-start">
          <div className="relative aspect-square bg-neutral-100 rounded-lg overflow-hidden border border-neutral-200/70 flex items-center justify-center">
            {mainImage && !imgFailed ? (
              <img
                src={mainImage}
                alt={product.name}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover object-center"
              />
            ) : (
              <Package className="w-16 h-16 text-neutral-300" />
            )}
            {discountPct > 0 && (
              <span className="absolute top-3 left-3 bg-[#ff4300] text-white text-xs font-bold font-mono-num px-2.5 py-1 rounded">
                -{discountPct}%
              </span>
            )}
          </div>

          {product.images.length > 1 && (
            <div className="flex items-center gap-2.5 overflow-x-auto pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={`${product.id}-thumb-${idx}`}
                  type="button"
                  onClick={() => {
                    setSelectedImageIdx(idx);
                    setImgFailed(false);
                  }}
                  className={`w-18 h-18 rounded border-2 overflow-hidden shrink-0 cursor-pointer transition-colors ${
                    selectedImageIdx === idx ? 'border-[#ff4300]' : 'border-neutral-200 hover:border-neutral-400'
                  }`}
                >
                  <img src={img} alt="" referrerPolicy="no-referrer" className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right: Product Info & Actions */}
        <div className="lg:col-span-6 flex flex-col gap-5">
          <div>
            <p className="text-xs text-neutral-500 mb-1.5">
              {product.shopName || 'TheSteps Official'} · Brand: {product.brand} · SKU: <span className="font-mono-num">{activeVariant?.sku || product.sku}</span>
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#292933] leading-tight">
              {product.name}
            </h1>
            <div className="flex items-center gap-2 mt-2.5 text-sm">
              <div className="flex items-center gap-0.5 text-amber-400">
                {[1, 2, 3, 4, 5].map((star) => (
                  <Star
                    key={star}
                    className={`w-4 h-4 ${star <= Math.round(product.rating) ? 'fill-current' : 'text-neutral-200'}`}
                  />
                ))}
              </div>
              <span className="font-semibold text-[#292933] font-mono-num">{product.rating.toFixed(1)}</span>
              <span className="text-neutral-400">·</span>
              <span className="text-neutral-500 font-mono-num">{product.reviewsCount} reviews</span>
              <span className="text-neutral-400">·</span>
              <span className={isOutOfStock ? 'text-red-600 font-medium' : 'text-[#1b8a3a] font-medium'}>
                {isOutOfStock ? 'Out of stock' : `${availableStock} in stock`}
              </span>
            </div>
          </div>

          {/* Pricing */}
          <div className="py-4 border-y border-neutral-200 flex items-baseline gap-3">
            <span className="text-3xl font-bold text-[#ff4300] font-mono-num">
              {websiteSettings.currencySymbol}{price.toLocaleString()}
            </span>
            {regularPrice > price && (
              <>
                <span className="text-lg text-neutral-400 line-through font-mono-num">
                  {websiteSettings.currencySymbol}{regularPrice.toLocaleString()}
                </span>
                <span className="text-sm font-medium text-[#1b8a3a]">
                  Save {websiteSettings.currencySymbol}{(regularPrice - price).toLocaleString()}
                </span>
              </>
            )}
          </div>

          {/* Variants */}
          {product.variants.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-[#292933]">
                  Option: <span className="text-neutral-500 font-normal">
                    {activeVariant?.color}{activeVariant?.size && activeVariant.size !== 'Standard' && activeVariant.size !== 'Free' ? ` · ${activeVariant.size}` : ''}
                  </span>
                </span>
                {onOpenSizeGuide && (
                  <button
                    type="button"
                    onClick={onOpenSizeGuide}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#008ED2] hover:underline cursor-pointer"
                  >
                    <Ruler className="w-3.5 h-3.5" />
                    <span>Size Chart</span>
                  </button>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                {product.variants.map((variant) => {
                  const vStock = Math.max(0, variant.stock - (variant.reservedStock || 0));
                  const selected = variant.id === activeVariant?.id;
                  return (
                    <button
                      key={variant.id}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(variant.id);
                        setQuantity(1);
                      }}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded border text-sm transition-colors cursor-pointer ${
                        selected
                          ? 'border-[#ff4300] bg-[#fff2ed] text-[#292933] font-medium'
                          : 'border-neutral-200 bg-white text-neutral-700 hover:border-neutral-400'
                      } ${vStock <= 0 ? 'opacity-50' : ''}`}
                    >
                      {variant.colorHex && (
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-neutral-300 shrink-0"
                          style={{ backgroundColor: variant.colorHex }}
                        />
                      )}
                      <span>{variant.color}</span>
                      {variant.size && variant.size !== 'Standard' && variant.size !== 'Free' && (
                        <span className="text-xs text-neutral-500">({variant.size})</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Quantity + CTAs */}
          <div className="space-y-3 pt-1">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-neutral-300 rounded bg-white">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={quantity <= 1}
                  className="p-2.5 text-neutral-600 hover:text-[#ff4300] disabled:opacity-40 cursor-pointer"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="w-10 text-center text-sm font-semibold font-mono-num">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(Math.max(1, availableStock), q + 1))}
                  disabled={isOutOfStock || quantity >= availableStock}
                  className="p-2.5 text-neutral-600 hover:text-[#ff4300] disabled:opacity-40 cursor-pointer"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleAddToCart}
                className="flex-1 py-3 px-5 bg-[#ff4300] hover:bg-[#d93800] disabled:bg-neutral-300 text-white font-semibold rounded flex items-center justify-center gap-2 cursor-pointer transition-colors"
              >
                <ShoppingCart className="w-4 h-4" />
                <span>Add to Cart</span>
              </button>

              <button
                type="button"
                onClick={() => toggleWishlistItem(product.id)}
                aria-label="Toggle wishlist"
                title="Save to Wishlist"
                className={`p-3 rounded border transition-colors cursor-pointer ${
                  saved
                    ? 'border-[#ff4300] bg-[#fff2ed] text-[#ff4300]'
                    : 'border-neutral-300 bg-white text-neutral-600 hover:text-[#ff4300] hover:border-[#ff4300]'
                }`}
              >
                <Heart className={`w-5 h-5 ${saved ? 'fill-current' : ''}`} />
              </button>

              <button
                type="button"
                onClick={() => toggleCompareItem(product.id)}
                aria-label="Toggle compare"
                title="Compare Product"
                className={`p-3 rounded border transition-colors cursor-pointer ${
                  compared
                    ? 'border-[#008ED2] bg-[#E6F4FB] text-[#008ED2]'
                    : 'border-neutral-300 bg-white text-neutral-600 hover:text-[#008ED2] hover:border-[#008ED2]'
                }`}
              >
                <Scale className="w-5 h-5" />
              </button>
            </div>

            <div className="flex flex-col sm:flex-row gap-2.5">
              <button
                type="button"
                disabled={isOutOfStock}
                onClick={handleBuyNow}
                className="flex-1 py-2.5 px-5 bg-[#292933] hover:bg-[#18181f] disabled:bg-neutral-300 text-white text-sm font-semibold rounded cursor-pointer transition-colors"
              >
                Buy Now
              </button>
              {product.allowBid && onOpenBid && !isOutOfStock && (
                <button
                  type="button"
                  onClick={() => onOpenBid(product)}
                  className="flex-1 py-2.5 px-5 bg-[#E6F4FB] hover:bg-[#008ED2] text-[#008ED2] hover:text-white text-sm font-semibold rounded flex items-center justify-center gap-2 cursor-pointer transition-colors"
                >
                  <Handshake className="w-4 h-4" />
                  <span>Make an Offer</span>
                </button>
              )}
            </div>
          </div>

          {/* Delivery & Warranty */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-3 border-t border-neutral-200 text-xs">
            <Link to="/shipping-policy" className="flex items-start gap-2.5 text-neutral-600 hover:text-[#ff4300] transition-colors">
              <Truck className="w-4 h-4 text-[#1b8a3a] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#292933]">
                  {product.freeDelivery
                    ? 'Free Delivery'
                    : `Free over ${websiteSettings.currencySymbol}${websiteSettings.freeDeliveryThreshold.toLocaleString()}`}
                </p>
                <p>Dhaka {websiteSettings.currencySymbol}{websiteSettings.insideDhakaShippingFee} · Outside {websiteSettings.currencySymbol}{websiteSettings.outsideDhakaShippingFee}</p>
              </div>
            </Link>
            <div className="flex items-start gap-2.5 text-neutral-600">
              <ShieldCheck className="w-4 h-4 text-[#008ED2] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#292933]">Buyer Protection</p>
                <p>{product.warranty || 'Official brand warranty'}</p>
              </div>
            </div>
            <Link to="/refund-policy" className="flex items-start gap-2.5 text-neutral-600 hover:text-[#ff4300] transition-colors">
              <RotateCcw className="w-4 h-4 text-[#ff4300] shrink-0 mt-0.5" />
              <div>
                <p className="font-semibold text-[#292933]">Easy Returns</p>
                <p>7-day return &amp; exchange</p>
              </div>
            </Link>
          </div>

          {/* Description & Specifications */}
          <div className="pt-4 border-t border-neutral-200 space-y-3">
            <h2 className="text-sm font-bold text-[#292933]">Product Overview</h2>
            <p className="text-sm text-neutral-600 leading-relaxed">{product.description}</p>
            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs pt-2">
              {product.fabric && (
                <>
                  <dt className="text-neutral-500">Build / Fabric</dt>
                  <dd className="text-[#292933] font-medium">{product.fabric}</dd>
                </>
              )}
              {product.material && (
                <>
                  <dt className="text-neutral-500">Key Specs</dt>
                  <dd className="text-[#292933] font-medium">{product.material}</dd>
                </>
              )}
              {product.weight && (
                <>
                  <dt className="text-neutral-500">Weight</dt>
                  <dd className="text-[#292933] font-medium font-mono-num">{product.weight}</dd>
                </>
              )}
            </dl>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="bg-white border border-neutral-200 rounded-lg p-5 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-7 space-y-4">
          <h2 className="text-lg font-bold text-[#292933]">
            Customer Reviews <span className="text-neutral-400 font-normal font-mono-num">({product.reviewsCount})</span>
          </h2>
          {product.reviews && product.reviews.length > 0 ? (
            <div className="divide-y divide-neutral-200">
              {product.reviews.map((rev) => (
                <div key={rev.id} className="py-4 first:pt-0">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#292933]">{rev.userName}</span>
                    <span className="text-xs text-neutral-400 font-mono-num">{rev.date}</span>
                  </div>
                  <div className="flex items-center gap-0.5 text-amber-400 my-1">
                    {[1, 2, 3, 4, 5].map((s) => (
                      <Star key={s} className={`w-3.5 h-3.5 ${s <= rev.rating ? 'fill-current' : 'text-neutral-200'}`} />
                    ))}
                  </div>
                  <p className="text-sm text-neutral-600">{rev.comment}</p>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-neutral-500">
              Rated <span className="font-mono-num font-semibold text-[#292933]">{product.rating.toFixed(1)}/5</span> by verified buyers. Be the first to write a detailed review.
            </p>
          )}
        </div>

        <form onSubmit={handleSubmitReview} className="lg:col-span-5 space-y-3 bg-neutral-50 border border-neutral-200 rounded-lg p-5">
          <h3 className="text-sm font-bold text-[#292933]">Write a Review</h3>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Your Name</label>
            <input
              type="text"
              value={reviewName}
              onChange={(e) => setReviewName(e.target.value)}
              placeholder="e.g., Tanvir Ahmed"
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Rating</label>
            <div className="flex items-center gap-1">
              {[1, 2, 3, 4, 5].map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setReviewRating(s)}
                  className="p-0.5 cursor-pointer"
                >
                  <Star className={`w-5 h-5 ${s <= reviewRating ? 'fill-amber-400 text-amber-400' : 'text-neutral-300'}`} />
                </button>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium text-neutral-600 mb-1">Comment</label>
            <textarea
              required
              rows={3}
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share what you liked about quality, delivery, or packaging..."
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-200 rounded focus:outline-none focus:border-[#ff4300]"
            />
          </div>
          <button
            type="submit"
            className="w-full py-2.5 bg-[#292933] hover:bg-[#ff4300] text-white text-sm font-semibold rounded cursor-pointer transition-colors"
          >
            Submit Review
          </button>
        </form>
      </section>

      {/* Related Products */}
      {fallbackRelated.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-[#292933]">You May Also Like</h2>
            <Link to="/products" className="text-sm font-medium text-[#ff4300] hover:underline">
              View all products
            </Link>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-4">
            {fallbackRelated.map((rel) => (
              <ProductCard
                key={rel.id}
                product={rel}
                onSelect={(p) => navigate(`/products/${p.id}`)}
                onOpenBid={onOpenBid}
              />
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
