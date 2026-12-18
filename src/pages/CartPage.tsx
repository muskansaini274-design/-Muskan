import React, { useState } from 'react';
import { Minus, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../lib/api';
import { ResilientImage } from '../components/ResilientImage';
import { SeoHead } from '../components/SeoHead';

export function CartPage() {
  const { cart, updateCartQty, removeCartItem, applyCoupon, navigate, showToast, storeConfig } =
    useStore();
  const [couponCode, setCouponCode] = useState('');
  const [busy, setBusy] = useState(false);

  const items = cart?.items ?? [];

  const handleCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      await applyCoupon(couponCode);
      setCouponCode('');
    } catch (err: any) {
      showToast(err.message || 'Unable to apply coupon.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <SeoHead
        title="Shopping Bag | Vibe & Fit by Smridhi Fashions"
        description="Review your selected men's denim jeans, apply discount coupons, and proceed to checkout."
      />

      <h1 className="font-display text-3xl font-bold text-[#171717]">Shopping Bag</h1>

      {items.length === 0 ? (
        <div className="mt-8 py-16 px-6 bg-[#F4F4F4] rounded-lg text-center">
          <p className="text-lg font-semibold text-[#171717]">Your shopping bag is currently empty.</p>
          <p className="text-sm text-neutral-600 mt-1">
            Add your favourite fits to unlock free pan-India shipping above ₹
            {storeConfig.freeShippingThresholdInr.toLocaleString('en-IN')}.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-6 px-6 py-3 bg-[#171717] text-white text-sm font-medium rounded-md hover:bg-[#243B5A]"
          >
            Continue Shopping
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-8 space-y-4">
            {items.map((item) => (
              <div
                key={item.id}
                className="flex flex-col sm:flex-row gap-5 p-5 border border-neutral-200 rounded-lg bg-white"
              >
                <div className="w-full sm:w-32 aspect-[4/3] bg-[#F4F4F4] rounded-md overflow-hidden shrink-0">
                  <ResilientImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 flex flex-col justify-between gap-3">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <a
                        href={`/product/${item.slug}`}
                        onClick={(e) => {
                          e.preventDefault();
                          navigate(`/product/${item.slug}`);
                        }}
                        className="font-display text-base font-semibold text-[#171717] hover:text-[#243B5A]"
                      >
                        {item.title}
                      </a>
                      <p className="text-xs text-neutral-500 mt-1">
                        {item.fitType} · Wash: {item.colorName} · Waist Size: {item.sizeLabel}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      className="text-neutral-400 hover:text-red-600 p-1"
                      aria-label="Remove item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <div className="flex items-center justify-between pt-2">
                    <div className="inline-flex items-center border border-neutral-300 rounded-md">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity - 1)}
                        className="p-2 text-neutral-600 hover:text-[#171717]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-4 text-xs font-mono tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity + 1)}
                        disabled={item.quantity >= item.stockQty}
                        className="p-2 text-neutral-600 hover:text-[#171717] disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <div className="text-right font-mono tabular-nums">
                      <p className="text-base font-semibold text-[#171717]">
                        {formatInr(item.lineTotalInr)}
                      </p>
                      <p className="text-xs text-neutral-500">
                        {formatInr(item.unitPriceInr)} each
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <div className="lg:col-span-4">
            <div className="p-6 bg-[#F4F4F4] rounded-lg space-y-5">
              <h2 className="font-display text-lg font-bold text-[#171717]">Order Summary</h2>

              <form onSubmit={handleCoupon} className="flex gap-2">
                <input
                  type="text"
                  value={couponCode}
                  onChange={(e) => setCouponCode(e.target.value)}
                  placeholder="Enter coupon (VIBE10, DENIM200)"
                  className="flex-1 px-3 py-2 text-xs bg-white border border-neutral-300 rounded-md uppercase"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 text-xs font-medium bg-[#171717] text-white rounded-md hover:bg-[#243B5A]"
                >
                  Apply
                </button>
              </form>

              {cart?.couponCode && (
                <div className="flex items-center justify-between text-xs text-[#243B5A] bg-white px-3 py-2 rounded-md border border-neutral-200">
                  <span>Applied: {cart.couponCode}</span>
                  <button
                    type="button"
                    onClick={() => applyCoupon('')}
                    className="underline font-medium"
                  >
                    Remove
                  </button>
                </div>
              )}

              <div className="space-y-2 text-sm border-t border-neutral-200 pt-4">
                <div className="flex justify-between text-neutral-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatInr(cart?.subtotalInr ?? 0)}</span>
                </div>
                {(cart?.discountInr ?? 0) > 0 && (
                  <div className="flex justify-between text-[#243B5A]">
                    <span>Coupon Discount</span>
                    <span className="font-mono tabular-nums">
                      -{formatInr(cart?.discountInr ?? 0)}
                    </span>
                  </div>
                )}
                <div className="flex justify-between text-neutral-600">
                  <span>Shipping</span>
                  <span className="font-mono tabular-nums">
                    {cart?.shippingInr === 0 ? 'FREE' : formatInr(cart?.shippingInr ?? 0)}
                  </span>
                </div>
                <div className="flex justify-between text-base font-bold text-[#171717] pt-3 border-t border-neutral-300">
                  <span>Total</span>
                  <span className="font-mono tabular-nums">{formatInr(cart?.totalInr ?? 0)}</span>
                </div>
              </div>

              <div className="space-y-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => navigate('/checkout')}
                  className="w-full py-3 bg-[#171717] text-white text-sm font-semibold rounded-md hover:bg-[#243B5A] transition-colors"
                >
                  Proceed to Checkout
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/shop')}
                  className="w-full py-2.5 border border-neutral-300 bg-white text-[#171717] text-xs font-medium rounded-md hover:border-[#171717]"
                >
                  Continue Shopping
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
