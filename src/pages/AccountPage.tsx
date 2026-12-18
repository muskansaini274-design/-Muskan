import React, { useEffect, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, formatInr } from '../lib/api';
import { Address, Order, Product } from '../types/store';
import { ProductCard } from '../components/ProductCard';
import { QuickViewModal } from '../components/QuickViewModal';
import { SeoHead } from '../components/SeoHead';

export function AccountPage() {
  const { user, authLoading, logout, navigate, refreshUser, showToast } = useStore();
  const [tab, setTab] = useState<'orders' | 'addresses' | 'profile'>('orders');
  const [orders, setOrders] = useState<Order[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);

  const [newAddr, setNewAddr] = useState({
    fullName: '',
    phone: '',
    addressLine1: '',
    city: '',
    state: '',
    pincode: '',
    isDefault: true,
  });

  useEffect(() => {
    if (user) {
      setName(user.name);
      setPhone(user.phone || '');
      apiFetch<Order[]>('/api/orders/my').then(setOrders).catch(() => {});
      apiFetch<Address[]>('/api/addresses').then(setAddresses).catch(() => {});
    }
  }, [user]);

  if (authLoading) {
    return (
      <div className="max-w-[1440px] mx-auto px-6 py-16">
        <div className="h-48 bg-[#F4F4F4] rounded-lg animate-pulse" />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="max-w-md mx-auto px-6 py-20 text-center">
        <h1 className="font-display text-2xl font-bold text-[#171717]">Sign in to My Account</h1>
        <p className="text-sm text-neutral-600 mt-2">
          View your orders, saved addresses, and account settings.
        </p>
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="mt-6 px-6 py-2.5 bg-[#171717] text-white text-xs font-medium rounded-md"
        >
          Go to Sign In
        </button>
      </div>
    );
  }

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      await apiFetch('/api/auth/profile', {
        method: 'PUT',
        body: JSON.stringify({ name, phone }),
      });
      await refreshUser();
      showToast('Profile updated.');
    } catch (err: any) {
      showToast(err.message || 'Unable to update profile.', 'error');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const created = await apiFetch<Address>('/api/addresses', {
        method: 'POST',
        body: JSON.stringify(newAddr),
      });
      setAddresses((prev) => [created, ...prev]);
      setNewAddr({
        fullName: '',
        phone: '',
        addressLine1: '',
        city: '',
        state: '',
        pincode: '',
        isDefault: false,
      });
      showToast('Address saved.');
    } catch (err: any) {
      showToast(err.message || 'Unable to save address.', 'error');
    }
  };

  const handleDeleteAddress = async (id: number) => {
    await apiFetch(`/api/addresses/${id}`, { method: 'DELETE' });
    setAddresses((prev) => prev.filter((a) => a.id !== id));
    showToast('Address removed.');
  };

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <SeoHead
        title="My Account | Vibe & Fit by Smridhi Fashions"
        description="Manage your Vibe & Fit profile, saved Indian delivery addresses, and order history."
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <h1 className="font-display text-3xl font-bold text-[#171717]">
            Welcome, {user.name}
          </h1>
          <p className="text-sm text-neutral-600 mt-1">{user.email}</p>
        </div>

        <div className="flex flex-wrap gap-2">
          {user.role === 'admin' && (
            <button
              type="button"
              onClick={() => navigate('/admin')}
              className="px-4 py-2 bg-[#243B5A] text-white text-xs font-medium rounded-md"
            >
              Open Admin Dashboard
            </button>
          )}
          <button
            type="button"
            onClick={() => navigate('/wishlist')}
            className="px-4 py-2 border border-neutral-300 text-xs font-medium rounded-md hover:border-[#171717]"
          >
            Wishlist
          </button>
          <button
            type="button"
            onClick={logout}
            className="px-4 py-2 border border-neutral-300 text-xs font-medium rounded-md hover:border-red-600 hover:text-red-600"
          >
            Sign Out
          </button>
        </div>
      </div>

      <div className="mt-6 flex gap-2 border-b border-neutral-200">
        {[
          { key: 'orders', label: `Orders (${orders.length})` },
          { key: 'addresses', label: `Saved Addresses (${addresses.length})` },
          { key: 'profile', label: 'Profile Settings' },
        ].map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key as typeof tab)}
            className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors ${
              tab === t.key
                ? 'border-[#171717] text-[#171717]'
                : 'border-transparent text-neutral-500 hover:text-[#171717]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="mt-8">
        {tab === 'orders' && (
          <div className="space-y-4">
            {orders.length === 0 ? (
              <div className="p-10 bg-[#F4F4F4] rounded-lg text-center">
                <p className="text-sm text-neutral-600">You have not placed any orders yet.</p>
                <button
                  type="button"
                  onClick={() => navigate('/shop')}
                  className="mt-4 px-5 py-2 bg-[#171717] text-white text-xs font-medium rounded-md"
                >
                  Explore Jeans
                </button>
              </div>
            ) : (
              orders.map((o) => (
                <div key={o.id} className="p-5 border border-neutral-200 rounded-lg space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-neutral-100">
                    <div>
                      <span className="font-mono font-semibold text-sm text-[#171717]">
                        {o.orderNumber}
                      </span>
                      <span className="text-xs text-neutral-500 ml-3">
                        {new Date(o.createdAt).toLocaleDateString('en-IN')}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs">
                      <span className="font-semibold text-[#243B5A]">{o.orderStatus}</span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatInr(o.totalInr)}
                      </span>
                      <button
                        type="button"
                        onClick={() => navigate(`/order-confirmation/${o.orderNumber}`)}
                        className="underline text-[#171717]"
                      >
                        Details
                      </button>
                    </div>
                  </div>
                  {(o.items || []).map((li) => (
                    <div key={li.id} className="flex justify-between text-xs text-neutral-600">
                      <span>
                        {li.productTitle} (Size {li.sizeLabel}, {li.colorName}) × {li.quantity}
                      </span>
                      <span className="font-mono tabular-nums">{formatInr(li.lineTotalInr)}</span>
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        )}

        {tab === 'addresses' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-3">
              {addresses.length === 0 ? (
                <p className="text-sm text-neutral-500">No saved addresses yet.</p>
              ) : (
                addresses.map((a) => (
                  <div
                    key={a.id}
                    className="p-4 border border-neutral-200 rounded-lg flex items-start justify-between gap-4"
                  >
                    <div className="text-sm space-y-0.5">
                      <p className="font-semibold text-[#171717]">
                        {a.fullName} {a.isDefault && '· Default'}
                      </p>
                      <p className="text-neutral-600">{a.addressLine1}</p>
                      <p className="text-neutral-600">
                        {a.city}, {a.state} - {a.pincode}
                      </p>
                      <p className="text-xs font-mono text-neutral-500">{a.phone}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteAddress(a.id)}
                      className="text-neutral-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>

            <form
              onSubmit={handleAddAddress}
              className="lg:col-span-5 p-6 bg-[#F4F4F4] rounded-lg space-y-3"
            >
              <h3 className="font-display font-semibold text-base text-[#171717]">
                Add New Address
              </h3>
              <input
                type="text"
                required
                placeholder="Recipient Full Name"
                value={newAddr.fullName}
                onChange={(e) => setNewAddr({ ...newAddr, fullName: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md"
              />
              <input
                type="tel"
                required
                maxLength={10}
                placeholder="10-Digit Mobile"
                value={newAddr.phone}
                onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value.replace(/\D/g, '') })}
                className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md font-mono"
              />
              <input
                type="text"
                required
                placeholder="Street Address / Landmark"
                value={newAddr.addressLine1}
                onChange={(e) => setNewAddr({ ...newAddr, addressLine1: e.target.value })}
                className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md"
              />
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="text"
                  required
                  placeholder="City"
                  value={newAddr.city}
                  onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                  className="px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md"
                />
                <input
                  type="text"
                  required
                  placeholder="State"
                  value={newAddr.state}
                  onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                  className="px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md"
                />
                <input
                  type="text"
                  required
                  maxLength={6}
                  placeholder="PIN"
                  value={newAddr.pincode}
                  onChange={(e) =>
                    setNewAddr({ ...newAddr, pincode: e.target.value.replace(/\D/g, '') })
                  }
                  className="px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md font-mono"
                />
              </div>
              <button
                type="submit"
                className="w-full py-2.5 bg-[#171717] text-white text-xs font-semibold rounded-md hover:bg-[#243B5A]"
              >
                Save Address
              </button>
            </form>
          </div>
        )}

        {tab === 'profile' && (
          <form onSubmit={handleSaveProfile} className="max-w-md space-y-4">
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Full Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Phone</label>
              <input
                type="tel"
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md font-mono"
              />
            </div>
            <button
              type="submit"
              disabled={savingProfile}
              className="px-5 py-2.5 bg-[#171717] text-white text-xs font-semibold rounded-md"
            >
              {savingProfile ? 'Saving...' : 'Update Profile'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function WishlistPage() {
  const { user, navigate } = useStore();
  const [items, setItems] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [quickView, setQuickView] = useState<Product | null>(null);

  useEffect(() => {
    if (!user) {
      setLoading(false);
      return;
    }
    apiFetch<Product[]>('/api/wishlist')
      .then(setItems)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [user]);

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-12">
      <SeoHead
        title="Wishlist | Vibe & Fit by Smridhi Fashions"
        description="Your saved men's denim jeans on Vibe & Fit by Smridhi Fashions."
      />
      <h1 className="font-display text-3xl font-bold text-[#171717]">Saved Wishlist</h1>

      {!user ? (
        <div className="mt-8 p-10 bg-[#F4F4F4] rounded-lg text-center">
          <p className="text-sm text-neutral-600">Sign in to view and manage your saved denim styles.</p>
          <button
            type="button"
            onClick={() => navigate('/login')}
            className="mt-4 px-5 py-2.5 bg-[#171717] text-white text-xs font-medium rounded-md"
          >
            Sign In
          </button>
        </div>
      ) : loading ? (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-6">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-80 bg-[#F4F4F4] rounded-lg animate-pulse" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <div className="mt-8 p-10 bg-[#F4F4F4] rounded-lg text-center">
          <p className="text-sm text-neutral-600">No saved items yet. Tap the heart icon on any pair of jeans to save it here.</p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="mt-4 px-5 py-2.5 bg-[#171717] text-white text-xs font-medium rounded-md"
          >
            Browse Jeans
          </button>
        </div>
      ) : (
        <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {items.map((p) => (
            <ProductCard key={p.id} product={p} onQuickView={setQuickView} />
          ))}
        </div>
      )}

      <QuickViewModal product={quickView} onClose={() => setQuickView(null)} />
    </div>
  );
}
