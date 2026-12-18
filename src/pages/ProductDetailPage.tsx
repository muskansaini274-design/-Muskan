import React, { useEffect, useMemo, useState } from 'react';
import { Heart, Minus, Plus, RefreshCw, ShieldCheck, Star, Truck, ZoomIn } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, formatInr } from '../lib/api';
import { Product } from '../types/store';
import { ProductCard } from '../components/ProductCard';
import { ResilientImage } from '../components/ResilientImage';
import { SeoHead } from '../components/SeoHead';

export function ProductDetailPage({ slug }: { slug: string }) {
  const {
    navigate,
    addToCart,
    wishlistIds,
    toggleWishlist,
    markViewed,
    recentlyViewed,
    sizes,
    storeConfig,
    user,
    showToast,
  } = useStore();

  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [selectedColor, setSelectedColor] = useState('');
  const [selectedSize, setSelectedSize] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [sizeModalOpen, setSizeModalOpen] = useState(false);

  const [pincode, setPincode] = useState('');
  const [pinResult, setPinResult] = useState<string | null>(null);

  const [reviewRating, setReviewRating] = useState(5);
  const [reviewTitle, setReviewTitle] = useState('');
  const [reviewComment, setReviewComment] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    setActiveImageIdx(0);
    setQuantity(1);
    apiFetch<Product>(`/api/products/${encodeURIComponent(slug)}`)
      .then((data) => {
        setProduct(data);
        markViewed(data);
        const firstColor = data.variants[0]?.colorName ?? '';
        setSelectedColor(firstColor);
        const firstInStock = data.variants.find(
          (v) => v.colorName === firstColor && v.stockQty > 0
        );
        setSelectedSize(firstInStock?.sizeLabel ?? data.variants[0]?.sizeLabel ?? '');
      })
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [slug, markViewed]);

  const colors = useMemo(() => {
    if (!product) return [];
    const seen = new Set<string>();
    return product.variants.filter((v) => {
      if (seen.has(v.colorName)) return false;
      seen.add(v.colorName);
      return true;
    });
  }, [product]);

  if (loading) {
    return (
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 aspect-[4/3] bg-[#F4F4F4] rounded-lg animate-pulse" />
          <div className="lg:col-span-5 h-96 bg-[#F4F4F4] rounded-lg animate-pulse" />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#171717]">Product Not Found</h1>
        <p className="text-sm text-neutral-600 mt-2">
          This denim style may have been archived or moved.
        </p>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-6 px-6 py-2.5 bg-[#171717] text-white text-xs font-medium rounded-md"
        >
          Back to All Jeans
        </button>
      </div>
    );
  }

  const sizeOptions = product.variants.filter((v) => v.colorName === selectedColor);
  const activeVariant =
    sizeOptions.find((v) => v.sizeLabel === selectedSize) || sizeOptions[0];
  const isSaved = wishlistIds.includes(product.id);
  const activeImage = product.images[activeImageIdx]?.imageUrl ?? product.images[0]?.imageUrl;

  const handleAddToBag = async (buyNow = false) => {
    if (!activeVariant || activeVariant.stockQty <= 0) {
      showToast('Please pick an in-stock size.', 'error');
      return;
    }
    try {
      await addToCart(product.id, activeVariant.id, quantity, !buyNow);
      if (buyNow) {
        navigate('/checkout');
      }
    } catch (err: any) {
      showToast(err.message || 'Unable to add to bag.', 'error');
    }
  };

  const handleCheckPincode = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ estimatedDays: string; zone: string; codAvailable: boolean }>(
        '/api/shipping/check-pincode',
        {
          method: 'POST',
          body: JSON.stringify({ pincode }),
        }
      );
      setPinResult(`Delivery in ${res.estimatedDays} (${res.zone}) · COD Available`);
    } catch (err: any) {
      setPinResult(err.message || 'Invalid PIN code.');
    }
  };

  const handleReviewSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setReviewSubmitting(true);
    try {
      const created = await apiFetch<any>(`/api/products/${product.id}/reviews`, {
        method: 'POST',
        body: JSON.stringify({
          rating: reviewRating,
          title: reviewTitle,
          comment: reviewComment,
        }),
      });
      setProduct((prev) =>
        prev
          ? {
              ...prev,
              reviews: [created, ...(prev.reviews || [])],
              reviewCount: prev.reviewCount + 1,
            }
          : prev
      );
      setReviewTitle('');
      setReviewComment('');
      showToast('Review submitted. Thank you!');
    } catch (err: any) {
      showToast(err.message || 'Unable to submit review.', 'error');
    } finally {
      setReviewSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
      <SeoHead
        title={`${product.title} | Vibe & Fit by Smridhi Fashions`}
        description={product.description.slice(0, 155)}
        jsonLd={[
          {
            '@context': 'https://schema.org',
            '@type': 'Product',
            name: product.title,
            sku: product.sku,
            description: product.description,
            brand: { '@type': 'Brand', name: 'Vibe & Fit by Smridhi Fashions' },
            offers: {
              '@type': 'Offer',
              priceCurrency: 'INR',
              price: product.sellingPriceInr,
              availability:
                product.totalStock > 0
                  ? 'https://schema.org/InStock'
                  : 'https://schema.org/OutOfStock',
            },
          },
          {
            '@context': 'https://schema.org',
            '@type': 'BreadcrumbList',
            itemListElement: [
              { '@type': 'ListItem', position: 1, name: 'Home', item: window.location.origin },
              {
                '@type': 'ListItem',
                position: 2,
                name: 'Shop',
                item: `${window.location.origin}/shop`,
              },
              {
                '@type': 'ListItem',
                position: 3,
                name: product.title,
                item: window.location.href,
              },
            ],
          },
        ]}
      />

      {/* Breadcrumbs */}
      <nav className="text-xs text-neutral-500 flex items-center gap-2 mb-6">
        <button type="button" onClick={() => navigate('/')} className="hover:text-[#171717]">
          Home
        </button>
        <span>/</span>
        <button type="button" onClick={() => navigate('/shop')} className="hover:text-[#171717]">
          Men&apos;s Jeans
        </button>
        <span>/</span>
        <span className="text-[#171717] font-medium truncate">{product.title}</span>
      </nav>

      {/* Main Split Module */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        {/* Sticky Gallery Left */}
        <div className="lg:col-span-7 space-y-4">
          <div
            onClick={() => setZoomed((z) => !z)}
            className="relative aspect-[4/3] bg-[#F4F4F4] rounded-lg overflow-hidden cursor-zoom-in border border-neutral-200"
          >
            <ResilientImage
              src={activeImage}
              alt={product.title}
              fallbackLabel={product.title}
              className={`w-full h-full object-cover transition-transform duration-300 ${
                zoomed ? 'scale-150 cursor-zoom-out' : 'scale-100'
              }`}
            />
            <span className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 bg-white/90 rounded-md text-xs font-medium text-[#171717] border border-neutral-200">
              <ZoomIn className="w-3.5 h-3.5" /> {zoomed ? 'Reset Zoom' : 'Click to Zoom'}
            </span>
          </div>

          {product.images.length > 1 && (
            <div className="grid grid-cols-4 gap-3">
              {product.images.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => {
                    setActiveImageIdx(idx);
                    setZoomed(false);
                  }}
                  className={`aspect-[4/3] rounded-md overflow-hidden border-2 transition-colors ${
                    idx === activeImageIdx ? 'border-[#171717]' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <ResilientImage src={img.imageUrl} alt={img.altText} className="w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Purchase Module Right */}
        <div className="lg:col-span-5 lg:sticky lg:top-24 self-start space-y-6">
          <div>
            <div className="flex items-center gap-2 text-xs text-neutral-500">
              <span>{product.fitType}</span>
              <span aria-hidden="true">·</span>
              <span>{product.washColor}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
            </div>

            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171717] mt-1.5 tracking-tight">
              {product.title}
            </h1>

            <div className="mt-3 flex items-center gap-4">
              <div className="flex items-baseline gap-2.5 tabular-nums">
                <span className="text-2xl font-bold text-[#171717]">
                  {formatInr(product.sellingPriceInr)}
                </span>
                {product.discountPercent > 0 && (
                  <>
                    <span className="text-sm text-neutral-400 line-through">
                      {formatInr(product.priceInr)}
                    </span>
                    <span className="text-xs font-semibold text-[#243B5A]">
                      Save {product.discountPercent}%
                    </span>
                  </>
                )}
              </div>

              <div className="flex items-center gap-1 text-xs text-neutral-600 ml-auto tabular-nums">
                <Star className="w-3.5 h-3.5 fill-[#171717] text-[#171717]" />
                <span className="font-semibold text-[#171717]">{product.avgRating}</span>
                <span>({product.reviewCount})</span>
              </div>
            </div>
            <p className="text-xs text-neutral-500 mt-1">Inclusive of all taxes</p>
          </div>

          <p className="text-sm text-neutral-700 leading-relaxed">{product.description}</p>

          {/* Colour Selector */}
          {colors.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-[#171717] mb-2">
                Wash Shade: <span className="font-normal text-neutral-600">{selectedColor}</span>
              </p>
              <div className="flex items-center gap-2.5">
                {colors.map((c) => (
                  <button
                    key={c.colorName}
                    type="button"
                    onClick={() => setSelectedColor(c.colorName)}
                    className={`flex items-center gap-2 px-3 py-1.5 rounded-md border text-xs transition-colors ${
                      selectedColor === c.colorName
                        ? 'border-[#171717] font-medium bg-[#F4F4F4]'
                        : 'border-neutral-200 hover:border-neutral-400'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-neutral-300"
                      style={{ backgroundColor: c.colorHex }}
                    />
                    {c.colorName}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Size Selector */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold text-[#171717]">
                Select Waist Size
              </span>
              <button
                type="button"
                onClick={() => setSizeModalOpen(true)}
                className="text-xs font-medium text-[#243B5A] underline underline-offset-4"
              >
                View Size Guide
              </button>
            </div>
            <div className="grid grid-cols-6 gap-2">
              {sizeOptions.map((v) => {
                const selected = activeVariant?.id === v.id;
                const out = v.stockQty <= 0;
                return (
                  <button
                    key={v.id}
                    type="button"
                    disabled={out}
                    onClick={() => setSelectedSize(v.sizeLabel)}
                    className={`py-2.5 text-sm font-mono tabular-nums rounded-md border transition-colors ${
                      out
                        ? 'border-neutral-200 text-neutral-300 line-through cursor-not-allowed'
                        : selected
                          ? 'bg-[#171717] text-white border-[#171717]'
                          : 'border-neutral-300 text-[#171717] hover:border-[#171717]'
                    }`}
                  >
                    {v.sizeLabel}
                  </button>
                );
              })}
            </div>
            {activeVariant && (
              <p className="text-xs mt-2 text-neutral-600 tabular-nums">
                {activeVariant.stockQty === 0
                  ? 'Out of stock in this size'
                  : activeVariant.stockQty <= 5
                    ? `Low stock: Only ${activeVariant.stockQty} pairs left in Size ${activeVariant.sizeLabel}`
                    : `In stock (${activeVariant.stockQty} available)`}
              </p>
            )}
          </div>

          {/* Quantity & Actions */}
          <div className="space-y-3 pt-2">
            <div className="flex items-center gap-3">
              <div className="inline-flex items-center border border-neutral-300 rounded-md">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  className="p-3 text-neutral-600 hover:text-[#171717]"
                  aria-label="Decrease quantity"
                >
                  <Minus className="w-4 h-4" />
                </button>
                <span className="px-4 text-sm font-mono tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() =>
                    setQuantity((q) => Math.min(activeVariant?.stockQty || 1, q + 1))
                  }
                  className="p-3 text-neutral-600 hover:text-[#171717]"
                  aria-label="Increase quantity"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>

              <button
                type="button"
                disabled={!activeVariant || activeVariant.stockQty <= 0}
                onClick={() => handleAddToBag(false)}
                className="flex-1 py-3 px-6 bg-[#171717] text-white text-sm font-semibold rounded-md hover:bg-[#243B5A] transition-colors disabled:opacity-50"
              >
                Add to Shopping Bag
              </button>

              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                aria-label="Save to wishlist"
                className={`p-3 border rounded-md transition-colors ${
                  isSaved
                    ? 'border-red-300 text-red-600 bg-red-50'
                    : 'border-neutral-300 text-[#171717] hover:border-[#171717]'
                }`}
              >
                <Heart className={`w-5 h-5 ${isSaved ? 'fill-current' : ''}`} />
              </button>
            </div>

            <button
              type="button"
              disabled={!activeVariant || activeVariant.stockQty <= 0}
              onClick={() => handleAddToBag(true)}
              className="w-full py-3 px-6 border border-[#171717] text-[#171717] text-sm font-semibold rounded-md hover:bg-[#F4F4F4] transition-colors disabled:opacity-50"
            >
              Buy Now
            </button>
          </div>

          {/* PIN Code Delivery Check */}
          <div className="p-4 bg-[#F4F4F4] rounded-lg space-y-2.5">
            <p className="text-xs font-semibold text-[#171717]">Check Delivery &amp; COD Availability</p>
            <form onSubmit={handleCheckPincode} className="flex gap-2">
              <input
                type="text"
                maxLength={6}
                value={pincode}
                onChange={(e) => setPincode(e.target.value.replace(/\D/g, ''))}
                placeholder="Enter 6-digit PIN code (e.g. 110005)"
                className="flex-1 px-3 py-2 text-xs bg-white border border-neutral-300 rounded-md font-mono focus:outline-none focus:border-[#171717]"
              />
              <button
                type="submit"
                className="px-4 py-2 text-xs font-medium bg-[#171717] text-white rounded-md hover:bg-[#243B5A]"
              >
                Check
              </button>
            </form>
            {pinResult && <p className="text-xs text-[#243B5A] font-medium">{pinResult}</p>}
          </div>

          {/* Fabric, Fit & Policy */}
          <div className="border-t border-neutral-200 pt-5 space-y-3 text-xs text-neutral-600">
            <div>
              <span className="font-semibold text-[#171717]">Fabric &amp; Construction: </span>
              {product.fabricDetails}
            </div>
            <div>
              <span className="font-semibold text-[#171717]">Care: </span>
              {product.careInstructions}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2">
              <div className="flex items-center gap-1.5">
                <Truck className="w-3.5 h-3.5 text-[#243B5A]" /> Free delivery ₹
                {storeConfig.freeShippingThresholdInr.toLocaleString('en-IN')}+
              </div>
              <div className="flex items-center gap-1.5">
                <RefreshCw className="w-3.5 h-3.5 text-[#243B5A]" /> 7-day easy exchange
              </div>
              <div className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-[#243B5A]" /> COD &amp; UPI ready
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Reviews Section */}
      <section className="mt-16 pt-12 border-t border-neutral-200 grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-5">
          <h2 className="font-display text-2xl font-bold text-[#171717]">Customer Reviews</h2>
          <p className="text-sm text-neutral-600 mt-1">
            Rated {product.avgRating} out of 5 based on {product.reviewCount} reviews.
          </p>

          {user ? (
            <form onSubmit={handleReviewSubmit} className="mt-6 p-5 bg-[#F4F4F4] rounded-lg space-y-3">
              <h3 className="text-sm font-semibold text-[#171717]">Write a Review</h3>
              <div>
                <label className="block text-xs text-neutral-600 mb-1">Rating</label>
                <select
                  value={reviewRating}
                  onChange={(e) => setReviewRating(Number(e.target.value))}
                  className="w-full px-3 py-2 text-xs bg-white border border-neutral-300 rounded-md"
                >
                  <option value={5}>5 Stars — Perfect Fit &amp; Fabric</option>
                  <option value={4}>4 Stars — Very Good</option>
                  <option value={3}>3 Stars — Decent</option>
                  <option value={2}>2 Stars — Below Expectation</option>
                  <option value={1}>1 Star — Poor</option>
                </select>
              </div>
              <input
                type="text"
                required
                value={reviewTitle}
                onChange={(e) => setReviewTitle(e.target.value)}
                placeholder="Review headline"
                className="w-full px-3 py-2 text-xs bg-white border border-neutral-300 rounded-md"
              />
              <textarea
                required
                rows={3}
                value={reviewComment}
                onChange={(e) => setReviewComment(e.target.value)}
                placeholder="Share how the waist size, length, and wash feel..."
                className="w-full px-3 py-2 text-xs bg-white border border-neutral-300 rounded-md"
              />
              <button
                type="submit"
                disabled={reviewSubmitting}
                className="px-4 py-2 bg-[#171717] text-white text-xs font-medium rounded-md hover:bg-[#243B5A]"
              >
                {reviewSubmitting ? 'Submitting...' : 'Post Review'}
              </button>
            </form>
          ) : (
            <div className="mt-6 p-5 bg-[#F4F4F4] rounded-lg">
              <p className="text-xs text-neutral-600">Sign in to share your fit &amp; fabric review.</p>
              <button
                type="button"
                onClick={() => navigate('/login')}
                className="mt-3 px-4 py-2 bg-[#171717] text-white text-xs font-medium rounded-md"
              >
                Sign In to Review
              </button>
            </div>
          )}
        </div>

        <div className="lg:col-span-7 space-y-4">
          {(product.reviews || []).length === 0 ? (
            <p className="text-sm text-neutral-500">No reviews yet. Be the first to review this pair.</p>
          ) : (
            product.reviews!.map((r) => (
              <div key={r.id} className="p-5 border border-neutral-200 rounded-lg">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="text-sm font-semibold text-[#171717]">{r.authorName}</span>
                    {r.verifiedPurchase && (
                      <span className="text-xs text-[#243B5A] font-medium">· Verified Buyer</span>
                    )}
                  </div>
                  <span className="text-xs font-mono tabular-nums text-[#171717]">
                    {r.rating} / 5 ★
                  </span>
                </div>
                <p className="text-sm font-semibold text-[#171717] mt-2">{r.title}</p>
                <p className="text-sm text-neutral-600 mt-1 leading-relaxed">{r.comment}</p>
              </div>
            ))
          )}
        </div>
      </section>

      {/* Related Products */}
      {product.relatedProducts && product.relatedProducts.length > 0 && (
        <section className="mt-16 pt-12 border-t border-neutral-200">
          <h2 className="font-display text-2xl font-bold text-[#171717] mb-6">
            You May Also Like
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {product.relatedProducts.map((rp) => (
              <ProductCard key={rp.id} product={rp} />
            ))}
          </div>
        </section>
      )}

      {/* Recently Viewed */}
      {recentlyViewed.filter((p) => p.id !== product.id).length > 0 && (
        <section className="mt-16 pt-12 border-t border-neutral-200">
          <h2 className="font-display text-xl font-bold text-[#171717] mb-6">
            Recently Viewed
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {recentlyViewed
              .filter((p) => p.id !== product.id)
              .map((rv) => (
                <ProductCard key={rv.id} product={rv} />
              ))}
          </div>
        </section>
      )}

      {/* Size Guide Modal */}
      {sizeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50" onClick={() => setSizeModalOpen(false)} />
          <div className="relative z-10 bg-white rounded-xl max-w-xl w-full p-6 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-neutral-200">
              <h3 className="font-display text-lg font-bold text-[#171717]">
                Men&apos;s Denim Size Chart
              </h3>
              <button
                type="button"
                onClick={() => setSizeModalOpen(false)}
                className="text-xs font-medium text-neutral-500 hover:text-[#171717]"
              >
                Close
              </button>
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-2 font-semibold">Size</th>
                    <th className="py-2 font-semibold">Waist</th>
                    <th className="py-2 font-semibold">Hip</th>
                    <th className="py-2 font-semibold">Inseam</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100 font-mono tabular-nums">
                  {sizes.map((s) => (
                    <tr key={s.id}>
                      <td className="py-2.5 font-semibold">{s.label}</td>
                      <td className="py-2.5">{s.waistInches}</td>
                      <td className="py-2.5">{s.hipInches}</td>
                      <td className="py-2.5">{s.inseamInches}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="text-xs text-neutral-500 mt-4">
              Tip: For Slim and Stretchable fits, choose your true waist size. For Relaxed or Baggy fits, choose your regular size for the intended wide drape.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
