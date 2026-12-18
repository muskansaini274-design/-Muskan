import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, formatInr } from '../lib/api';
import { Address, Order } from '../types/store';
import { SeoHead } from '../components/SeoHead';

export function CheckoutPage() {
  const { cart, user, navigate, refreshCart, showToast, applyCoupon, storeConfig } = useStore();
  const [savedAddresses, setSavedAddresses] = useState<Address[]>([]);

  const [customerName, setCustomerName] = useState(user?.name || '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');
  const [shippingAddress, setShippingAddress] = useState('');
  const [shippingCity, setShippingCity] = useState('');
  const [shippingState, setShippingState] = useState('');
  const [shippingPincode, setShippingPincode] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'COD' | 'UPI' | 'CARD' | 'NETBANKING'>('UPI');
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [sandboxModal, setSandboxModal] = useState<{
    orderNumber: string;
    razorpayOrderId: string;
    amountInr: number;
  } | null>(null);

  useEffect(() => {
    if (user) {
      setCustomerName((prev) => prev || user.name);
      setCustomerEmail((prev) => prev || user.email);
      setCustomerPhone((prev) => prev || user.phone || '');
      apiFetch<Address[]>('/api/addresses')
        .then((rows) => {
          setSavedAddresses(rows);
          const def = rows.find((a) => a.isDefault) || rows[0];
          if (def) {
            setCustomerName(def.fullName);
            setCustomerPhone(def.phone);
            setShippingAddress([def.addressLine1, def.addressLine2].filter(Boolean).join(', '));
            setShippingCity(def.city);
            setShippingState(def.state);
            setShippingPincode(def.pincode);
          }
        })
        .catch(() => {});
    }
  }, [user]);

  useEffect(() => {
    if (!storeConfig.enableOnlinePayments && storeConfig.enableCod && paymentMethod !== 'COD') {
      setPaymentMethod('COD');
    } else if (!storeConfig.enableCod && paymentMethod === 'COD') {
      setPaymentMethod('UPI');
    }
  }, [storeConfig.enableOnlinePayments, storeConfig.enableCod, paymentMethod]);

  const items = cart?.items ?? [];

  const handleSelectAddress = (addr: Address) => {
    setCustomerName(addr.fullName);
    setCustomerPhone(addr.phone);
    setShippingAddress([addr.addressLine1, addr.addressLine2].filter(Boolean).join(', '));
    setShippingCity(addr.city);
    setShippingState(addr.state);
    setShippingPincode(addr.pincode);
  };

  const handlePlaceOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (items.length === 0) {
      showToast('Your shopping bag is empty.', 'error');
      return;
    }

    setSubmitting(true);
    try {
      const order = await apiFetch<Order>('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          shippingCity,
          shippingState,
          shippingPincode,
          paymentMethod,
          couponCode: cart?.couponCode || null,
          notes,
        }),
      });

      if (paymentMethod === 'COD') {
        await refreshCart();
        navigate(`/order-confirmation/${order.orderNumber}`);
        return;
      }

      // Online payment flow (Razorpay Live/Test or Sandbox)
      const rzpInit = await apiFetch<{
        mode: 'razorpay' | 'sandbox';
        keyId?: string;
        razorpayOrderId: string;
        amountPaise: number;
        orderNumber: string;
      }>('/api/payments/razorpay/create-order', {
        method: 'POST',
        body: JSON.stringify({ orderNumber: order.orderNumber }),
      });

      if (rzpInit.mode === 'sandbox') {
        setSandboxModal({
          orderNumber: rzpInit.orderNumber,
          razorpayOrderId: rzpInit.razorpayOrderId,
          amountInr: order.totalInr,
        });
      } else {
        // Load Razorpay Checkout script dynamically if live/test keys configured
        const script = document.createElement('script');
        script.src = 'https://checkout.razorpay.com/v1/checkout.js';
        script.onload = () => {
          const RazorpayCtor = (window as any).Razorpay;
          const rzp = new RazorpayCtor({
            key: rzpInit.keyId,
            amount: rzpInit.amountPaise,
            currency: 'INR',
            name: 'Vibe & Fit by Smridhi Fashions',
            description: `Order ${rzpInit.orderNumber}`,
            order_id: rzpInit.razorpayOrderId,
            prefill: {
              name: customerName,
              email: customerEmail,
              contact: customerPhone,
            },
            handler: async (response: any) => {
              await apiFetch('/api/payments/razorpay/verify', {
                method: 'POST',
                body: JSON.stringify({
                  orderNumber: rzpInit.orderNumber,
                  razorpayOrderId: response.razorpay_order_id,
                  razorpayPaymentId: response.razorpay_payment_id,
                  razorpaySignature: response.razorpay_signature,
                }),
              });
              await refreshCart();
              navigate(`/order-confirmation/${rzpInit.orderNumber}`);
            },
          });
          rzp.open();
        };
        document.body.appendChild(script);
      }
    } catch (err: any) {
      showToast(err.message || 'Unable to place order.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleConfirmSandboxPayment = async () => {
    if (!sandboxModal) return;
    setSubmitting(true);
    try {
      await apiFetch('/api/payments/razorpay/verify', {
        method: 'POST',
        body: JSON.stringify({
          orderNumber: sandboxModal.orderNumber,
          razorpayOrderId: sandboxModal.razorpayOrderId,
          razorpayPaymentId: `pay_sandbox_${Date.now()}`,
          razorpaySignature: 'sandbox_verified',
        }),
      });
      await refreshCart();
      const ordNum = sandboxModal.orderNumber;
      setSandboxModal(null);
      navigate(`/order-confirmation/${ordNum}`);
    } catch (err: any) {
      showToast(err.message || 'Payment verification failed.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <SeoHead
        title="Checkout | Vibe & Fit by Smridhi Fashions"
        description="Complete your order with Cash on Delivery, UPI, Debit/Credit Card, or Net Banking."
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-6 border-b border-neutral-200">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#171717]">Checkout</h1>
          <p className="text-sm text-neutral-600 mt-1">
            {user ? `Signed in as ${user.email}` : 'Checking out as Guest · Or sign in for faster saved addresses'}
          </p>
        </div>
        {!user && (
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="text-xs font-medium text-[#243B5A] underline underline-offset-4 self-start"
          >
            Sign in to existing account
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mt-10 p-12 bg-[#F4F4F4] rounded-lg text-center">
          <p className="text-base font-semibold text-[#171717]">No items in your bag to check out.</p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-4 px-6 py-2.5 bg-[#171717] text-white text-xs font-medium rounded-md"
          >
            Shop Men&apos;s Jeans
          </button>
        </div>
      ) : (
        <form onSubmit={handlePlaceOrder} className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-10">
          <div className="lg:col-span-7 space-y-8">
            {savedAddresses.length > 0 && (
              <div>
                <h2 className="font-display text-base font-semibold text-[#171717] mb-3">
                  Saved Delivery Addresses
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {savedAddresses.map((addr) => (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => handleSelectAddress(addr)}
                      className="text-left p-3.5 border border-neutral-300 rounded-md hover:border-[#171717] text-xs space-y-1"
                    >
                      <p className="font-semibold text-[#171717]">{addr.fullName}</p>
                      <p className="text-neutral-600">{addr.addressLine1}</p>
                      <p className="text-neutral-600">
                        {addr.city}, {addr.state} - {addr.pincode}
                      </p>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#171717]">
                Contact &amp; Delivery Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">Full Name *</label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">Email *</label>
                  <input
                    type="email"
                    required
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    10-Digit Mobile Number *
                  </label>
                  <input
                    type="tel"
                    required
                    maxLength={10}
                    pattern="[6-9][0-9]{9}"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value.replace(/\D/g, ''))}
                    placeholder="98XXXXXXXX"
                    className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    6-Digit PIN Code *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={6}
                    pattern="[1-9][0-9]{5}"
                    value={shippingPincode}
                    onChange={(e) => setShippingPincode(e.target.value.replace(/\D/g, ''))}
                    placeholder="110005"
                    className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Street Address / House No. / Landmark *
                </label>
                <input
                  type="text"
                  required
                  value={shippingAddress}
                  onChange={(e) => setShippingAddress(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">City *</label>
                  <input
                    type="text"
                    required
                    value={shippingCity}
                    onChange={(e) => setShippingCity(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">State *</label>
                  <input
                    type="text"
                    required
                    value={shippingState}
                    onChange={(e) => setShippingState(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Delivery Instructions (Optional)
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Call before delivery, leave with security..."
                  className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
                />
              </div>
            </div>

            <div className="space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#171717]">Payment Method</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {[
                  {
                    id: 'UPI',
                    label: 'UPI (GPay, PhonePe, Paytm)',
                    sub: 'Instant verification via Razorpay',
                    online: true,
                  },
                  {
                    id: 'CARD',
                    label: 'Debit / Credit Card',
                    sub: 'Visa, Mastercard, RuPay',
                    online: true,
                  },
                  {
                    id: 'NETBANKING',
                    label: 'Net Banking',
                    sub: 'All major Indian banks',
                    online: true,
                  },
                  {
                    id: 'COD',
                    label: 'Cash on Delivery (COD)',
                    sub: 'Pay cash/UPI at doorstep',
                    online: false,
                  },
                ]
                  .filter((m) => (m.online ? storeConfig.enableOnlinePayments : storeConfig.enableCod))
                  .map((m) => (
                    <label
                      key={m.id}
                      className={`p-4 border rounded-lg cursor-pointer transition-colors flex items-start gap-3 ${
                        paymentMethod === m.id
                          ? 'border-[#171717] bg-[#F4F4F4]'
                          : 'border-neutral-300 hover:border-neutral-400'
                      }`}
                    >
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === m.id}
                        onChange={() => setPaymentMethod(m.id as typeof paymentMethod)}
                        className="mt-1"
                      />
                      <div>
                        <p className="text-sm font-semibold text-[#171717]">{m.label}</p>
                        <p className="text-xs text-neutral-500 mt-0.5">{m.sub}</p>
                      </div>
                    </label>
                  ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="p-6 bg-[#F4F4F4] rounded-lg space-y-5 sticky top-24">
              <h2 className="font-display text-lg font-bold text-[#171717]">Order Summary</h2>

              <div className="space-y-3 max-h-64 overflow-y-auto pr-1">
                {items.map((item) => (
                  <div key={item.id} className="flex justify-between gap-3 text-sm">
                    <div>
                      <p className="font-medium text-[#171717]">{item.title}</p>
                      <p className="text-xs text-neutral-500">
                        Size {item.sizeLabel} · {item.colorName} × {item.quantity}
                      </p>
                    </div>
                    <span className="font-mono tabular-nums font-medium shrink-0">
                      {formatInr(item.lineTotalInr)}
                    </span>
                  </div>
                ))}
              </div>

              <div className="flex gap-2 pt-2 border-t border-neutral-200">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder={cart?.couponCode ? `Applied: ${cart.couponCode}` : 'Coupon code (e.g. VIBE10)'}
                  className="flex-1 px-3 py-2 text-xs bg-white border border-neutral-300 rounded-md uppercase"
                />
                <button
                  type="button"
                  onClick={async () => {
                    try {
                      await applyCoupon(couponInput);
                      setCouponInput('');
                    } catch (err: any) {
                      showToast(err.message || 'Invalid coupon.', 'error');
                    }
                  }}
                  className="px-4 py-2 text-xs font-medium bg-white border border-neutral-300 rounded-md hover:border-[#171717]"
                >
                  Apply
                </button>
              </div>

              <div className="space-y-2 text-sm border-t border-neutral-200 pt-4">
                <div className="flex justify-between text-neutral-600">
                  <span>Subtotal</span>
                  <span className="font-mono tabular-nums">{formatInr(cart?.subtotalInr ?? 0)}</span>
                </div>
                {(cart?.discountInr ?? 0) > 0 && (
                  <div className="flex justify-between text-[#243B5A]">
                    <span>Discount</span>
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
                  <span>Payable Total</span>
                  <span className="font-mono tabular-nums">{formatInr(cart?.totalInr ?? 0)}</span>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full py-3.5 bg-[#171717] text-white text-sm font-semibold rounded-md hover:bg-[#243B5A] transition-colors disabled:opacity-50"
              >
                {submitting
                  ? 'Processing Order...'
                  : paymentMethod === 'COD'
                    ? `Place COD Order (${formatInr(cart?.totalInr ?? 0)})`
                    : `Pay ${formatInr(cart?.totalInr ?? 0)} Securely`}
              </button>

              <p className="text-xs text-neutral-500 flex items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-[#243B5A]" />
                Server-verified pricing &amp; encrypted Razorpay checkout
              </p>
            </div>
          </div>
        </form>
      )}

      {/* Razorpay Sandbox Verification Modal (used when Razorpay live keys are not yet configured) */}
      {sandboxModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/55" />
          <div className="relative z-10 bg-white rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <p className="text-xs font-medium uppercase tracking-wider text-[#243B5A]">
              Razorpay Sandbox Checkout
            </p>
            <h3 className="font-display text-xl font-bold text-[#171717]">
              Complete Test Payment ({formatInr(sandboxModal.amountInr)})
            </h3>
            <p className="text-xs text-neutral-600 leading-relaxed">
              Order <span className="font-mono font-semibold">{sandboxModal.orderNumber}</span> created. Confirm below to simulate payment authorization and server-side signature verification.
            </p>
            <div className="p-3 bg-[#F4F4F4] rounded-md text-xs font-mono space-y-1">
              <div>Method: {paymentMethod}</div>
              <div>Gateway Ref: {sandboxModal.razorpayOrderId}</div>
            </div>
            <div className="flex gap-3 pt-2">
              <button
                type="button"
                onClick={() => setSandboxModal(null)}
                className="flex-1 py-2.5 border border-neutral-300 rounded-md text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={handleConfirmSandboxPayment}
                className="flex-1 py-2.5 bg-[#171717] text-white rounded-md text-xs font-semibold hover:bg-[#243B5A]"
              >
                {submitting ? 'Verifying...' : 'Authorize & Verify'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
