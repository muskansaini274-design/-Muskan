import React, { useEffect, useState } from 'react';
import { CheckCircle2, Package, Search, Truck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, formatInr } from '../lib/api';
import { Order } from '../types/store';
import { SeoHead } from '../components/SeoHead';

export function OrderConfirmationPage({ orderNumber }: { orderNumber: string }) {
  const { navigate } = useStore();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiFetch<Order>(`/api/orders/${encodeURIComponent(orderNumber)}`)
      .then(setOrder)
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div className="h-64 bg-[#F4F4F4] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!order) {
    return (
      <div className="max-w-2xl mx-auto px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#171717]">Order Not Found</h1>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="mt-5 px-6 py-2.5 bg-[#171717] text-white text-xs font-medium rounded-md"
        >
          Return to Store
        </button>
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
      <SeoHead
        title={`Order ${order.orderNumber} Confirmed | Vibe & Fit`}
        description="Your Vibe & Fit by Smridhi Fashions order confirmation and receipt."
      />

      <div className="p-8 border border-neutral-200 rounded-xl bg-white space-y-6">
        <div className="flex items-start gap-4 pb-6 border-b border-neutral-200">
          <CheckCircle2 className="w-8 h-8 text-[#243B5A] shrink-0 mt-0.5" />
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#243B5A]">
              Order Confirmed
            </p>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#171717] mt-1">
              Thank you, {order.customerName}
            </h1>
            <p className="text-sm text-neutral-600 mt-1">
              Order <span className="font-mono font-semibold text-[#171717]">{order.orderNumber}</span> · Status: {order.orderStatus} · Payment: {order.paymentMethod} ({order.paymentStatus})
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 text-sm">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1.5">
              Shipping Address
            </p>
            <p className="font-medium text-[#171717]">{order.customerName}</p>
            <p className="text-neutral-600">{order.shippingAddress}</p>
            <p className="text-neutral-600">
              {order.shippingCity}, {order.shippingState} - {order.shippingPincode}
            </p>
            <p className="text-neutral-600 font-mono mt-1">{order.customerPhone}</p>
          </div>

          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-1.5">
              Payment Summary
            </p>
            <div className="space-y-1 text-neutral-600">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatInr(order.subtotalInr)}</span>
              </div>
              {order.discountInr > 0 && (
                <div className="flex justify-between text-[#243B5A]">
                  <span>Discount</span>
                  <span className="font-mono tabular-nums">-{formatInr(order.discountInr)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Shipping</span>
                <span className="font-mono tabular-nums">
                  {order.shippingInr === 0 ? 'FREE' : formatInr(order.shippingInr)}
                </span>
              </div>
              <div className="flex justify-between font-bold text-[#171717] pt-1 border-t border-neutral-200">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatInr(order.totalInr)}</span>
              </div>
            </div>
          </div>
        </div>

        <div className="border-t border-neutral-200 pt-5 space-y-3">
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500">
            Items Ordered
          </p>
          {(order.items || []).map((item) => (
            <div key={item.id} className="flex justify-between text-sm py-2 border-b border-neutral-100 last:border-b-0">
              <div>
                <p className="font-medium text-[#171717]">{item.productTitle}</p>
                <p className="text-xs text-neutral-500">
                  Size {item.sizeLabel} · {item.colorName} × {item.quantity}
                </p>
              </div>
              <span className="font-mono tabular-nums font-medium">
                {formatInr(item.lineTotalInr)}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap gap-3 pt-4">
          <button
            type="button"
            onClick={() => navigate(`/track-order?order=${encodeURIComponent(order.orderNumber)}`)}
            className="px-5 py-2.5 bg-[#171717] text-white text-xs font-medium rounded-md hover:bg-[#243B5A]"
          >
            Track Shipment
          </button>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="px-5 py-2.5 border border-neutral-300 text-[#171717] text-xs font-medium rounded-md hover:border-[#171717]"
          >
            Continue Shopping
          </button>
        </div>
      </div>
    </div>
  );
}

const TIMELINE_STEPS = ['Confirmed', 'Processing', 'Shipped', 'Out for Delivery', 'Delivered'];

export function TrackOrderPage() {
  const { search } = useStore();
  const params = new URLSearchParams(search);
  const [orderNumber, setOrderNumber] = useState(params.get('order') || '');
  const [contact, setContact] = useState('');
  const [result, setResult] = useState<Order | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const data = await apiFetch<Order>(
        `/api/orders/track?orderNumber=${encodeURIComponent(orderNumber)}&contact=${encodeURIComponent(contact)}`
      );
      setResult(data);
    } catch (err: any) {
      setError(err.message || 'Unable to locate order.');
    } finally {
      setLoading(false);
    }
  };

  const currentIdx = result ? TIMELINE_STEPS.indexOf(result.orderStatus) : -1;

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
      <SeoHead
        title="Track Your Order | Vibe & Fit by Smridhi Fashions"
        description="Track your Smridhi Fashions denim shipment live using your Order ID and mobile or email."
      />

      <div className="text-center max-w-xl mx-auto">
        <Package className="w-8 h-8 text-[#243B5A] mx-auto mb-3" />
        <h1 className="font-display text-3xl font-bold text-[#171717]">Track Your Order</h1>
        <p className="text-sm text-neutral-600 mt-2">
          Enter your order number (e.g. VF-2026-1041) and the email or 10-digit phone number used at checkout.
        </p>
      </div>

      <form
        onSubmit={handleTrack}
        className="mt-8 p-6 bg-[#F4F4F4] rounded-lg grid grid-cols-1 sm:grid-cols-12 gap-3"
      >
        <input
          type="text"
          required
          value={orderNumber}
          onChange={(e) => setOrderNumber(e.target.value)}
          placeholder="Order Number (VF-2026-...)"
          className="sm:col-span-5 px-3 py-2.5 text-sm bg-white border border-neutral-300 rounded-md font-mono uppercase"
        />
        <input
          type="text"
          required
          value={contact}
          onChange={(e) => setContact(e.target.value)}
          placeholder="Email or 10-digit Mobile"
          className="sm:col-span-5 px-3 py-2.5 text-sm bg-white border border-neutral-300 rounded-md"
        />
        <button
          type="submit"
          disabled={loading}
          className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 bg-[#171717] text-white text-xs font-semibold rounded-md hover:bg-[#243B5A]"
        >
          <Search className="w-3.5 h-3.5" /> {loading ? '...' : 'Track'}
        </button>
      </form>

      {error && (
        <div className="mt-4 p-4 border border-red-200 bg-red-50 text-red-700 text-sm rounded-md">
          {error}
        </div>
      )}

      {result && (
        <div className="mt-8 p-6 border border-neutral-200 rounded-xl bg-white space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-neutral-200">
            <div>
              <p className="text-xs text-neutral-500">Order Number</p>
              <p className="font-mono text-lg font-bold text-[#171717]">{result.orderNumber}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-neutral-500">Current Status</p>
              <p className="text-sm font-semibold text-[#243B5A]">{result.orderStatus}</p>
            </div>
          </div>

          {!['Cancelled', 'Returned', 'Pending'].includes(result.orderStatus) && (
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {TIMELINE_STEPS.map((step, idx) => {
                const reached = idx <= currentIdx;
                return (
                  <div key={step} className="text-center">
                    <div
                      className={`h-1.5 rounded-full mb-2 ${
                        reached ? 'bg-[#243B5A]' : 'bg-neutral-200'
                      }`}
                    />
                    <span
                      className={`text-xs ${
                        reached ? 'font-semibold text-[#171717]' : 'text-neutral-400'
                      }`}
                    >
                      {step}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {result.trackingNumber && (
            <div className="p-4 bg-[#F4F4F4] rounded-md flex items-center gap-3 text-sm">
              <Truck className="w-5 h-5 text-[#243B5A] shrink-0" />
              <div>
                <p className="font-medium text-[#171717]">
                  Courier: {result.courierName || 'Express Partner'}
                </p>
                <p className="text-xs text-neutral-600 font-mono">
                  AWB / Tracking ID: {result.trackingNumber}
                </p>
              </div>
            </div>
          )}

          <div className="space-y-2 pt-2 border-t border-neutral-100">
            {(result.items || []).map((item) => (
              <div key={item.id} className="flex justify-between text-sm">
                <span>
                  {item.productTitle} (Size {item.sizeLabel}, {item.colorName}) × {item.quantity}
                </span>
                <span className="font-mono tabular-nums">{formatInr(item.lineTotalInr)}</span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
