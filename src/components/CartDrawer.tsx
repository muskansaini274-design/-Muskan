import React, { useState } from 'react';
import { Minus, Plus, Trash2, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../lib/api';
import { ResilientImage } from './ResilientImage';

export function CartDrawer() {
  const {
    cart,
    cartOpen,
    setCartOpen,
    updateCartQty,
    removeCartItem,
    applyCoupon,
    navigate,
    showToast,
    storeConfig,
  } = useStore();
  const [couponInput, setCouponInput] = useState('');
  const [couponBusy, setCouponBusy] = useState(false);

  if (!cartOpen) return null;

  const items = cart?.items ?? [];
  const subtotal = cart?.subtotalInr ?? 0;
  const threshold = cart?.freeShippingThresholdInr ?? storeConfig.freeShippingThresholdInr;
  const remainingForFree = Math.max(0, threshold - (subtotal - (cart?.discountInr ?? 0)));

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponBusy(true);
    try {
      await applyCoupon(couponInput);
      setCouponInput('');
    } catch (err: any) {
      showToast(err.message || 'Invalid coupon code.', 'error');
    } finally {
      setCouponBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      <div
        className="fixed inset-0 bg-black/45 transition-opacity"
        onClick={() => setCartOpen(false)}
      />
      <aside className="relative z-10 w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        <div className="px-6 py-4 border-b border-neutral-200 flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold text-[#171717]">
            Shopping Bag ({items.reduce((s, i) => s + i.quantity, 0)})
          </h2>
          <button
            type="button"
            onClick={() => setCartOpen(false)}
            aria-label="Close bag"
            className="p-2 text-neutral-500 hover:text-[#171717]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {items.length > 0 && (
          <div className="px-6 py-2.5 bg-[#F4F4F4] border-b border-neutral-200 text-xs text-[#171717]">
            {remainingForFree === 0
              ? 'You unlocked complimentary Pan-India Express Shipping.'
              : `Add ${formatInr(remainingForFree)} more to unlock free Pan-India shipping.`}
          </div>
        )}

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {items.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center py-12">
              <p className="text-base font-medium text-[#171717]">Your shopping bag is empty</p>
              <p className="text-sm text-neutral-500 mt-1 max-w-xs">
                Explore tailored slim, straight, relaxed, and baggy denim fits crafted for daily wear.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/shop');
                }}
                className="mt-6 px-6 py-2.5 bg-[#171717] text-white text-xs font-medium rounded-md hover:bg-[#243B5A] transition-colors"
              >
                Browse Men&apos;s Jeans
              </button>
            </div>
          ) : (
            items.map((item) => (
              <div
                key={item.id}
                className="flex gap-4 pb-5 border-b border-neutral-100 last:border-b-0"
              >
                <div className="w-24 h-20 bg-[#F4F4F4] rounded-md overflow-hidden shrink-0">
                  <ResilientImage
                    src={item.imageUrl}
                    alt={item.title}
                    fallbackLabel={item.title}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <a
                      href={`/product/${item.slug}`}
                      onClick={(e) => {
                        e.preventDefault();
                        setCartOpen(false);
                        navigate(`/product/${item.slug}`);
                      }}
                      className="text-sm font-semibold text-[#171717] hover:text-[#243B5A] line-clamp-1"
                    >
                      {item.title}
                    </a>
                    <button
                      type="button"
                      onClick={() => removeCartItem(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="text-neutral-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <p className="text-xs text-neutral-500 mt-0.5">
                    Size {item.sizeLabel} · {item.colorName}
                  </p>

                  <div className="mt-3 flex items-center justify-between">
                    <div className="inline-flex items-center border border-neutral-200 rounded-md">
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity - 1)}
                        aria-label="Decrease quantity"
                        className="p-1.5 text-neutral-600 hover:text-[#171717]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="px-3 text-xs font-mono tabular-nums">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(item.id, item.quantity + 1)}
                        disabled={item.quantity >= item.stockQty}
                        aria-label="Increase quantity"
                        className="p-1.5 text-neutral-600 hover:text-[#171717] disabled:opacity-40"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                    <span className="text-sm font-semibold font-mono tabular-nums text-[#171717]">
                      {formatInr(item.lineTotalInr)}
                    </span>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {items.length > 0 && (
          <div className="border-t border-neutral-200 p-6 bg-white space-y-4">
            <form onSubmit={handleApplyCoupon} className="flex gap-2">
              <input
                type="text"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value)}
                placeholder={cart?.couponCode ? `Applied: ${cart.couponCode}` : 'Coupon code (e.g. VIBE10)'}
                className="flex-1 px-3 py-2 text-xs border border-neutral-300 rounded-md focus:outline-none focus:border-[#171717] uppercase"
              />
              <button
                type="submit"
                disabled={couponBusy}
                className="px-4 py-2 text-xs font-medium bg-[#F4F4F4] text-[#171717] border border-neutral-300 rounded-md hover:bg-neutral-200 whitespace-nowrap shrink-0"
              >
                Apply
              </button>
            </form>

            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-neutral-600">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatInr(cart?.subtotalInr ?? 0)}</span>
              </div>
              {(cart?.discountInr ?? 0) > 0 && (
                <div className="flex justify-between text-[#243B5A]">
                  <span>Discount ({cart?.couponCode})</span>
                  <span className="font-mono tabular-nums">-{formatInr(cart?.discountInr ?? 0)}</span>
                </div>
              )}
              <div className="flex justify-between text-neutral-600">
                <span>Shipping</span>
                <span className="font-mono tabular-nums">
                  {cart?.shippingInr === 0 ? 'FREE' : formatInr(cart?.shippingInr ?? 0)}
                </span>
              </div>
              <div className="flex justify-between font-semibold text-[#171717] pt-2 border-t border-neutral-200">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatInr(cart?.totalInr ?? 0)}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 pt-1">
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/cart');
                }}
                className="py-2.5 px-4 border border-[#171717] text-[#171717] text-xs font-medium rounded-md hover:bg-[#F4F4F4] transition-colors"
              >
                View Full Bag
              </button>
              <button
                type="button"
                onClick={() => {
                  setCartOpen(false);
                  navigate('/checkout');
                }}
                className="py-2.5 px-4 bg-[#171717] text-white text-xs font-medium rounded-md hover:bg-[#243B5A] transition-colors"
              >
                Checkout
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}
