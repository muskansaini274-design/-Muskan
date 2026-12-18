import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CreditCard,
  Edit2,
  KeyRound,
  Plus,
  RotateCcw,
  Star,
  Trash2,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch, formatInr } from '../lib/api';
import { DEFAULT_STOREFRONT_CONFIG, StorefrontConfig } from '../lib/storefrontConfig';
import { Category, Coupon, Order, Product, User } from '../types/store';
import { SeoHead } from '../components/SeoHead';

interface OverviewData {
  kpis: {
    totalSalesInr: number;
    totalOrders: number;
    totalCustomers: number;
    totalProducts: number;
    lowStockCount: number;
  };
  lowStockItems: Array<{
    variantId: number;
    stockQty: number;
    lowStockThreshold: number;
    productTitle: string;
    sizeLabel: string;
    colorName: string;
    sku: string;
  }>;
  recentOrders: Order[];
  statusBreakdown: Array<{ status: string; count: number }>;
  topProducts: Array<{ title: string; units: number; revenueInr: number }>;
}

interface InventoryRow {
  variantId: number;
  productId: number;
  productTitle: string;
  fitType: string;
  washColor: string;
  sizeLabel: string;
  colorName: string;
  sku: string;
  stockQty: number;
  lowStockThreshold: number;
}

interface AdminCustomer {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  role: string;
  createdAt: string;
  orderCount: number;
  totalSpentInr: number;
}

interface EnquiryRow {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  subject: string;
  message: string;
  status: string;
  createdAt: string;
}

interface AdminReviewRow {
  id: number;
  productId: number;
  productTitle: string | null;
  productSlug: string | null;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

interface SubscriberRow {
  id: number;
  email: string;
  isActive: boolean;
  createdAt: string;
}

interface IntegrationStatus {
  auth: {
    authSecretConfigured: boolean;
    adminPasscodeConfigured: boolean;
    adminClaimedInDb: boolean;
    tokenEpoch: number;
    tokenTtlDays: number;
  };
  razorpay: {
    keyIdConfigured: boolean;
    keySecretConfigured: boolean;
    webhookSecretConfigured: boolean;
    mode: 'live_or_test_api' | 'sandbox';
    webhookPath: string;
    recentPayments: Array<{
      id: number;
      orderId: number;
      orderNumber: string | null;
      customerName: string | null;
      gateway: string;
      gatewayOrderId: string | null;
      gatewayPaymentId: string | null;
      method: string;
      amountInr: number;
      status: string;
      createdAt: string;
    }>;
  };
  shiprocket: {
    emailConfigured: boolean;
    passwordConfigured: boolean;
    pickupLocationEnvConfigured: boolean;
    effectivePickupLocation: string;
    mode: 'live_api' | 'manual_awb';
  };
  config: StorefrontConfig;
}

type AdminSection =
  | 'overview'
  | 'products'
  | 'categories'
  | 'inventory'
  | 'orders'
  | 'customers'
  | 'coupons'
  | 'enquiries'
  | 'reviews'
  | 'subscribers'
  | 'settings'
  | 'integrations';

const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
];

const STUDIO_IMAGES = [
  { label: 'Dark Indigo Studio', url: '/src/assets/images/product_darkblue_jeans_1795845226854.jpg' },
  { label: 'Jet Black Studio', url: '/src/assets/images/product_black_jeans_1795845225608.jpg' },
  { label: 'Light Stonewash', url: '/src/assets/images/product_lightwash_jeans_1795845227013.jpg' },
  { label: 'Baggy Slate Denim', url: '/src/assets/images/product_baggy_denim_1795845227419.jpg' },
  { label: 'Campaign Slim Fit', url: '/src/assets/images/hero_denim_campaign_1795845225631.jpg' },
  { label: 'Atelier Craftsmanship', url: '/src/assets/images/editorial_craftsmanship_denim_1795845227935.jpg' },
];

export function AdminPage({
  initialSection = 'overview',
}: {
  initialSection?: AdminSection;
}) {
  const {
    user,
    navigate,
    loginWithGoogle,
    setAdminSession,
    categories,
    refreshCategories,
    storeConfig,
    refreshStoreConfig,
    refreshCart,
    showToast,
  } = useStore();

  const [section, setSection] = useState<AdminSection>(initialSection);
  const [adminStatus, setAdminStatus] = useState<{ mode: string; isClaimed: boolean } | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [adminCategories, setAdminCategories] = useState<Category[]>([]);
  const [inventoryRows, setInventoryRows] = useState<InventoryRow[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customers, setCustomers] = useState<AdminCustomer[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [enquiries, setEnquiries] = useState<EnquiryRow[]>([]);
  const [reviewsList, setReviewsList] = useState<AdminReviewRow[]>([]);
  const [subscribers, setSubscribers] = useState<SubscriberRow[]>([]);
  const [settingsForm, setSettingsForm] = useState<StorefrontConfig>(storeConfig);
  const [savingSettings, setSavingSettings] = useState(false);
  const [integrations, setIntegrations] = useState<IntegrationStatus | null>(null);
  const [integrationBusy, setIntegrationBusy] = useState<string | null>(null);
  const [shiprocketPickupResult, setShiprocketPickupResult] = useState<string[] | null>(null);

  // Category Form State
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catForm, setCatForm] = useState({
    name: '',
    slug: '',
    description: '',
    imageUrl: STUDIO_IMAGES[0].url,
    sortOrder: '1',
  });

  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState('All');
  const [invFilter, setInvFilter] = useState<'all' | 'low' | 'out'>('all');
  const [stockDrafts, setStockDrafts] = useState<Record<number, string>>({});

  // Product Form Modal
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [pForm, setPForm] = useState({
    title: '',
    sku: '',
    description: '',
    fitType: 'Slim Fit',
    washColor: 'Dark Blue',
    fabricDetails: '98% Combed Cotton, 2% Elastane · 12.0 oz Twill',
    priceInr: '2299',
    discountPercent: '20',
    categoryId: '',
    imageUrl: STUDIO_IMAGES[0].url,
    initialStock: '18',
    isFeatured: true,
    isBestSeller: false,
    isNewArrival: true,
    isPublished: true,
  });

  // Coupon Form
  const [cForm, setCForm] = useState({
    code: '',
    description: '',
    discountType: 'percentage',
    discountValue: '15',
    minOrderInr: '1499',
    maxUses: '100',
    expiresAt: '',
  });

  useEffect(() => {
    setSection(initialSection);
  }, [initialSection]);

  useEffect(() => {
    apiFetch<{ mode: string; isClaimed: boolean }>('/api/auth/admin-status')
      .then(setAdminStatus)
      .catch(() => {});
  }, []);

  const loadSectionData = useCallback(async () => {
    if (!user || user.role !== 'admin') return;
    try {
      if (section === 'overview') {
        const data = await apiFetch<OverviewData>('/api/admin/overview');
        setOverview(data);
      } else if (section === 'products') {
        const data = await apiFetch<Product[]>('/api/admin/products');
        setProducts(data);
      } else if (section === 'categories') {
        const data = await apiFetch<Category[]>('/api/admin/categories');
        setAdminCategories(data);
      } else if (section === 'inventory') {
        const data = await apiFetch<InventoryRow[]>('/api/admin/inventory');
        setInventoryRows(data);
      } else if (section === 'orders') {
        const qs = new URLSearchParams();
        if (orderStatusFilter !== 'All') qs.set('status', orderStatusFilter);
        if (orderSearch.trim()) qs.set('search', orderSearch.trim());
        const data = await apiFetch<Order[]>(`/api/admin/orders?${qs.toString()}`);
        setOrders(data);
      } else if (section === 'customers') {
        const data = await apiFetch<AdminCustomer[]>('/api/admin/customers');
        setCustomers(data);
      } else if (section === 'coupons') {
        const data = await apiFetch<Coupon[]>('/api/admin/coupons');
        setCoupons(data);
      } else if (section === 'enquiries') {
        const data = await apiFetch<EnquiryRow[]>('/api/admin/enquiries');
        setEnquiries(data);
      } else if (section === 'reviews') {
        const data = await apiFetch<AdminReviewRow[]>('/api/admin/reviews');
        setReviewsList(data);
      } else if (section === 'subscribers') {
        const data = await apiFetch<SubscriberRow[]>('/api/admin/subscribers');
        setSubscribers(data);
      } else if (section === 'settings') {
        const data = await apiFetch<StorefrontConfig>('/api/admin/settings');
        setSettingsForm(data);
      } else if (section === 'integrations') {
        const data = await apiFetch<IntegrationStatus>('/api/admin/integrations');
        setIntegrations(data);
        setSettingsForm(data.config);
      }
    } catch (err: any) {
      showToast(err.message || 'Unable to load admin data.', 'error');
    }
  }, [user, section, orderStatusFilter, orderSearch, showToast]);

  useEffect(() => {
    loadSectionData();
  }, [loadSectionData]);

  const handlePasscodeAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthBusy(true);
    try {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/claim-admin', {
        method: 'POST',
        body: JSON.stringify({ passcode }),
      });
      setAdminSession(res.token, res.user);
      setPasscode('');
      showToast('Admin console unlocked.');
    } catch (err: any) {
      showToast(err.message || 'Invalid passcode.', 'error');
    } finally {
      setAuthBusy(false);
    }
  };

  if (!user || user.role !== 'admin') {
    return (
      <div className="max-w-md mx-auto px-4 sm:px-6 py-16">
        <SeoHead
          title="Admin Console | Vibe & Fit by Smridhi Fashions"
          description="Protected store operations console for Smridhi Fashions."
        />
        <div className="p-8 border border-neutral-200 rounded-xl bg-white shadow-sm space-y-5">
          <div>
            <p className="text-xs font-medium uppercase tracking-wider text-[#243B5A]">
              Smridhi Fashions Operations
            </p>
            <h1 className="font-display text-2xl font-bold text-[#171717] mt-1">
              Admin Console Access
            </h1>
            <p className="text-sm text-neutral-600 mt-1">
              {user && user.role !== 'admin'
                ? `Signed in as ${user.email} (Customer). Sign in with an administrator account or passcode.`
                : 'Sign in with your administrator Google account or store passcode.'}
            </p>
          </div>

          <button
            type="button"
            disabled={authBusy}
            onClick={async () => {
              setAuthBusy(true);
              try {
                await loginWithGoogle();
              } catch (err: any) {
                showToast(err.message || 'Google sign-in failed.', 'error');
              } finally {
                setAuthBusy(false);
              }
            }}
            className="w-full py-2.5 px-4 border border-neutral-300 rounded-md text-sm font-medium text-[#171717] hover:bg-[#F4F4F4]"
          >
            Sign in with Google (Owner)
          </button>

          <div className="flex items-center gap-3 text-xs text-neutral-400">
            <div className="flex-1 h-px bg-neutral-200" />
            <span>or passcode</span>
            <div className="flex-1 h-px bg-neutral-200" />
          </div>

          <form onSubmit={handlePasscodeAuth} className="space-y-3">
            <label className="block text-xs font-medium text-neutral-700">
              {adminStatus && !adminStatus.isClaimed
                ? 'First-Run Setup: Create Admin Passcode (min 8 chars)'
                : 'Enter Admin Passcode'}
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="••••••••"
              className="w-full px-3 py-2.5 text-sm border border-neutral-300 rounded-md"
            />
            <button
              type="submit"
              disabled={authBusy}
              className="w-full py-2.5 bg-[#171717] text-white text-sm font-semibold rounded-md hover:bg-[#243B5A]"
            >
              {authBusy
                ? 'Verifying...'
                : adminStatus && !adminStatus.isClaimed
                  ? 'Claim & Open Admin Console'
                  : 'Unlock Admin Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const openNewProduct = () => {
    setEditingProduct(null);
    setPForm({
      title: '',
      sku: `SF-DNM-${Math.floor(100 + Math.random() * 899)}`,
      description: '',
      fitType: 'Slim Fit',
      washColor: 'Dark Blue',
      fabricDetails: '98% Combed Cotton, 2% Elastane · 12.0 oz Twill',
      priceInr: '2299',
      discountPercent: '20',
      categoryId: categories[0]?.id ? String(categories[0].id) : '',
      imageUrl: STUDIO_IMAGES[0].url,
      initialStock: '18',
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
      isPublished: true,
    });
    setProductModalOpen(true);
  };

  const openEditProduct = (p: Product) => {
    setEditingProduct(p);
    setPForm({
      title: p.title,
      sku: p.sku,
      description: p.description,
      fitType: p.fitType,
      washColor: p.washColor,
      fabricDetails: p.fabricDetails,
      priceInr: String(p.priceInr),
      discountPercent: String(p.discountPercent),
      categoryId: p.categoryId ? String(p.categoryId) : '',
      imageUrl: p.images[0]?.imageUrl || STUDIO_IMAGES[0].url,
      initialStock: '18',
      isFeatured: p.isFeatured,
      isBestSeller: p.isBestSeller,
      isNewArrival: p.isNewArrival,
      isPublished: p.isPublished,
    });
    setProductModalOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...pForm,
        priceInr: Number(pForm.priceInr),
        discountPercent: Number(pForm.discountPercent),
        categoryId: pForm.categoryId ? Number(pForm.categoryId) : null,
        initialStock: Number(pForm.initialStock),
      };
      if (editingProduct) {
        await apiFetch(`/api/admin/products/${editingProduct.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Product updated.');
      } else {
        await apiFetch('/api/admin/products', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Product created across sizes 28–38.');
      }
      setProductModalOpen(false);
      loadSectionData();
    } catch (err: any) {
      showToast(err.message || 'Unable to save product.', 'error');
    }
  };

  const handleToggleProductFlag = async (
    p: Product,
    field: 'isPublished' | 'isFeatured' | 'isBestSeller'
  ) => {
    await apiFetch(`/api/admin/products/${p.id}`, {
      method: 'PUT',
      body: JSON.stringify({ [field]: !p[field] }),
    });
    loadSectionData();
  };

  const handleDeleteProduct = async (p: Product) => {
    await apiFetch(`/api/admin/products/${p.id}`, { method: 'DELETE' });
    showToast(`Deleted ${p.title}.`);
    loadSectionData();
  };

  const handleUpdateStock = async (variantId: number, qty: number) => {
    await apiFetch(`/api/admin/inventory/${variantId}`, {
      method: 'PATCH',
      body: JSON.stringify({ stockQty: qty }),
    });
    showToast('Inventory updated.');
    loadSectionData();
  };

  const handleUpdateOrder = async (
    orderId: number,
    patch: { orderStatus?: string; paymentStatus?: string; trackingNumber?: string; courierName?: string }
  ) => {
    await apiFetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify(patch),
    });
    showToast('Order updated.');
    loadSectionData();
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/api/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: cForm.code,
          description: cForm.description,
          discountType: cForm.discountType,
          discountValue: Number(cForm.discountValue),
          minOrderInr: Number(cForm.minOrderInr),
          maxUses: cForm.maxUses ? Number(cForm.maxUses) : null,
          expiresAt: cForm.expiresAt || null,
        }),
      });
      setCForm({
        code: '',
        description: '',
        discountType: 'percentage',
        discountValue: '15',
        minOrderInr: '1499',
        maxUses: '100',
        expiresAt: '',
      });
      showToast('Coupon created.');
      loadSectionData();
    } catch (err: any) {
      showToast(err.message || 'Unable to create coupon.', 'error');
    }
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        name: catForm.name,
        slug: catForm.slug || catForm.name,
        description: catForm.description,
        imageUrl: catForm.imageUrl,
        sortOrder: Number(catForm.sortOrder || 0),
      };
      if (editingCat) {
        await apiFetch(`/api/admin/categories/${editingCat.id}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        });
        showToast('Category updated.');
      } else {
        await apiFetch('/api/admin/categories', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Category added.');
      }
      setEditingCat(null);
      setCatForm({
        name: '',
        slug: '',
        description: '',
        imageUrl: STUDIO_IMAGES[0].url,
        sortOrder: String(adminCategories.length + 1),
      });
      await refreshCategories();
      loadSectionData();
    } catch (err: any) {
      showToast(err.message || 'Unable to save category.', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      const updated = await apiFetch<StorefrontConfig>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm),
      });
      setSettingsForm(updated);
      await Promise.all([refreshStoreConfig(), refreshCart()]);
      showToast('Storefront settings saved.');
    } catch (err: any) {
      showToast(err.message || 'Unable to save storefront settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleResetSettings = async () => {
    setSavingSettings(true);
    try {
      const resetCfg = await apiFetch<StorefrontConfig>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify({ reset: true }),
      });
      setSettingsForm(resetCfg);
      await Promise.all([refreshStoreConfig(), refreshCart()]);
      showToast('Storefront settings restored to defaults.');
    } catch (err: any) {
      showToast(err.message || 'Unable to reset settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleDispatchShiprocket = async (orderId: number) => {
    setIntegrationBusy(`sr_${orderId}`);
    try {
      const res = await apiFetch<{ message: string }>(`/api/admin/orders/${orderId}/shiprocket`, {
        method: 'POST',
      });
      showToast(res.message);
      loadSectionData();
    } catch (err: any) {
      showToast(err.message || 'Unable to dispatch via Shiprocket.', 'error');
    } finally {
      setIntegrationBusy(null);
    }
  };

  const handleSaveIntegrationPrefs = async (e: React.FormEvent) => {
    e.preventDefault();
    setIntegrationBusy('save_prefs');
    try {
      const updated = await apiFetch<StorefrontConfig>('/api/admin/settings', {
        method: 'PUT',
        body: JSON.stringify(settingsForm),
      });
      setSettingsForm(updated);
      await refreshStoreConfig();
      const refreshed = await apiFetch<IntegrationStatus>('/api/admin/integrations');
      setIntegrations(refreshed);
      showToast('Payment, shipping, and token preferences saved.');
    } catch (err: any) {
      showToast(err.message || 'Unable to save integration preferences.', 'error');
    } finally {
      setIntegrationBusy(null);
    }
  };

  const navTabs: Array<{ key: AdminSection; label: string; href: string }> = [
    { key: 'overview', label: 'Overview', href: '/admin' },
    { key: 'products', label: 'Products', href: '/admin/products' },
    { key: 'categories', label: 'Categories', href: '/admin/categories' },
    { key: 'inventory', label: 'Inventory', href: '/admin/inventory' },
    { key: 'orders', label: 'Orders', href: '/admin/orders' },
    { key: 'customers', label: 'Customers', href: '/admin/customers' },
    { key: 'coupons', label: 'Coupons', href: '/admin/coupons' },
    { key: 'enquiries', label: 'Enquiries', href: '/admin/enquiries' },
    { key: 'reviews', label: 'Reviews', href: '/admin/reviews' },
    { key: 'subscribers', label: 'Newsletter', href: '/admin/subscribers' },
    { key: 'settings', label: 'Storefront & Settings', href: '/admin/settings' },
    { key: 'integrations', label: 'Tokens, Razorpay & Shiprocket', href: '/admin/integrations' },
  ];

  const filteredInventory = inventoryRows.filter((row) => {
    if (invFilter === 'low') return row.stockQty > 0 && row.stockQty <= row.lowStockThreshold;
    if (invFilter === 'out') return row.stockQty === 0;
    return true;
  });

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
      <SeoHead
        title="Admin Console | Vibe & Fit by Smridhi Fashions"
        description="Manage products, size-wise inventory, customer orders, and coupons."
      />

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-neutral-200">
        <div>
          <p className="text-xs font-medium uppercase tracking-wider text-[#243B5A]">
            Smridhi Fashions Operations
          </p>
          <h1 className="font-display text-3xl font-bold text-[#171717]">Admin Dashboard</h1>
        </div>
        <button
          type="button"
          onClick={() => navigate('/shop')}
          className="px-4 py-2 border border-neutral-300 text-xs font-medium rounded-md hover:border-[#171717] self-start"
        >
          View Live Storefront
        </button>
      </div>

      {/* Sub-navigation tabs */}
      <div className="mt-4 flex flex-wrap gap-1 border-b border-neutral-200">
        {navTabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => {
              setSection(t.key as typeof section);
              window.history.pushState({}, '', t.href);
            }}
            className={`px-4 py-2.5 text-xs font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 ${
              section === t.key
                ? 'border-[#171717] text-[#171717]'
                : 'border-transparent text-neutral-500 hover:text-[#171717]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* OVERVIEW */}
      {section === 'overview' && overview && (
        <div className="mt-8 space-y-8">
          <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
            {[
              { label: 'Total Sales', value: formatInr(overview.kpis.totalSalesInr) },
              { label: 'Total Orders', value: String(overview.kpis.totalOrders) },
              { label: 'Customers', value: String(overview.kpis.totalCustomers) },
              { label: 'Products', value: String(overview.kpis.totalProducts) },
              { label: 'Low Stock Variants', value: String(overview.kpis.lowStockCount) },
            ].map((kpi) => (
              <div key={kpi.label} className="p-5 bg-[#F4F4F4] rounded-lg border border-neutral-200/70">
                <p className="text-xs text-neutral-500">{kpi.label}</p>
                <p className="font-display text-2xl font-bold text-[#171717] mt-1 font-mono tabular-nums">
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Revenue Analytics by Top Products */}
            <div className="lg:col-span-6 p-6 border border-neutral-200 rounded-lg bg-white space-y-4">
              <h2 className="font-display text-lg font-semibold text-[#171717]">
                Top Denim Styles by Revenue
              </h2>
              {overview.topProducts.length === 0 ? (
                <p className="text-sm text-neutral-500">No sales recorded yet.</p>
              ) : (
                <div className="space-y-3">
                  {overview.topProducts.map((tp) => {
                    const maxRev = Math.max(...overview.topProducts.map((x) => x.revenueInr), 1);
                    const pct = Math.round((tp.revenueInr / maxRev) * 100);
                    return (
                      <div key={tp.title} className="space-y-1">
                        <div className="flex justify-between text-xs">
                          <span className="font-medium text-[#171717] truncate pr-3">{tp.title}</span>
                          <span className="font-mono tabular-nums text-neutral-600 shrink-0">
                            {formatInr(tp.revenueInr)} ({tp.units} sold)
                          </span>
                        </div>
                        <div className="h-2 bg-[#F4F4F4] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[#243B5A] rounded-full"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Low Stock Alerts */}
            <div className="lg:col-span-6 p-6 border border-neutral-200 rounded-lg bg-white space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-lg font-semibold text-[#171717] flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-600" /> Low Stock Variants
                </h2>
                <button
                  type="button"
                  onClick={() => setSection('inventory')}
                  className="text-xs font-medium text-[#243B5A] underline"
                >
                  Manage Inventory
                </button>
              </div>
              <div className="divide-y divide-neutral-100 text-xs">
                {overview.lowStockItems.slice(0, 6).map((item) => (
                  <div key={item.variantId} className="py-2.5 flex items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-[#171717]">{item.productTitle}</p>
                      <p className="text-neutral-500 font-mono">
                        Size {item.sizeLabel} · {item.colorName} · {item.sku}
                      </p>
                    </div>
                    <span className="font-mono font-semibold tabular-nums text-amber-700">
                      {item.stockQty} left
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Orders */}
          <div className="p-6 border border-neutral-200 rounded-lg bg-white">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display text-lg font-semibold text-[#171717]">Recent Orders</h2>
              <button
                type="button"
                onClick={() => setSection('orders')}
                className="text-xs font-medium text-[#243B5A] underline"
              >
                Manage All Orders
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-neutral-200 text-neutral-500">
                    <th className="py-2 font-semibold">Order #</th>
                    <th className="py-2 font-semibold">Customer</th>
                    <th className="py-2 font-semibold">Payment</th>
                    <th className="py-2 font-semibold">Status</th>
                    <th className="py-2 font-semibold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-100">
                  {overview.recentOrders.map((o) => (
                    <tr key={o.id}>
                      <td className="py-2.5 font-mono font-semibold">{o.orderNumber}</td>
                      <td className="py-2.5">{o.customerName}</td>
                      <td className="py-2.5">
                        {o.paymentMethod} · {o.paymentStatus}
                      </td>
                      <td className="py-2.5 font-medium text-[#243B5A]">{o.orderStatus}</td>
                      <td className="py-2.5 text-right font-mono tabular-nums font-semibold">
                        {formatInr(o.totalInr)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PRODUCTS */}
      {section === 'products' && (
        <div className="mt-8 space-y-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-bold text-[#171717]">
              Catalog ({products.length})
            </h2>
            <button
              type="button"
              onClick={openNewProduct}
              className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#171717] text-white text-xs font-semibold rounded-md hover:bg-[#243B5A]"
            >
              <Plus className="w-4 h-4" /> Add Product
            </button>
          </div>

          <div className="overflow-x-auto border border-neutral-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F4F4] text-neutral-600 uppercase">
                <tr>
                  <th className="py-3 px-4 font-semibold">Product</th>
                  <th className="py-3 px-4 font-semibold">Fit &amp; Wash</th>
                  <th className="py-3 px-4 font-semibold">Price</th>
                  <th className="py-3 px-4 font-semibold">Stock</th>
                  <th className="py-3 px-4 font-semibold">Flags</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {products.map((p) => (
                  <tr key={p.id}>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#171717]">{p.title}</p>
                      <p className="text-neutral-500 font-mono">{p.sku}</p>
                    </td>
                    <td className="py-3 px-4">
                      {p.fitType} · {p.washColor}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      <span className="font-semibold">{formatInr(p.sellingPriceInr)}</span>{' '}
                      <span className="text-neutral-400 line-through">{formatInr(p.priceInr)}</span>
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">{p.totalStock} pcs</td>
                    <td className="py-3 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleToggleProductFlag(p, 'isPublished')}
                          className={`px-2 py-0.5 rounded border ${
                            p.isPublished
                              ? 'bg-[#171717] text-white border-[#171717]'
                              : 'border-neutral-300 text-neutral-500'
                          }`}
                        >
                          {p.isPublished ? 'Published' : 'Draft'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleProductFlag(p, 'isFeatured')}
                          className={`px-2 py-0.5 rounded border ${
                            p.isFeatured
                              ? 'border-[#243B5A] text-[#243B5A] font-semibold'
                              : 'border-neutral-200 text-neutral-400'
                          }`}
                        >
                          Featured
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleProductFlag(p, 'isBestSeller')}
                          className={`px-2 py-0.5 rounded border ${
                            p.isBestSeller
                              ? 'border-[#243B5A] text-[#243B5A] font-semibold'
                              : 'border-neutral-200 text-neutral-400'
                          }`}
                        >
                          Best Seller
                        </button>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => openEditProduct(p)}
                        className="p-1.5 text-neutral-600 hover:text-[#171717]"
                        aria-label="Edit product"
                      >
                        <Edit2 className="w-3.5 h-3.5 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(p)}
                        className="p-1.5 text-neutral-400 hover:text-red-600"
                        aria-label="Delete product"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* INVENTORY */}
      {section === 'inventory' && (
        <div className="mt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold text-[#171717]">
              Size-Wise Inventory Matrix
            </h2>
            <div className="inline-flex p-1 bg-[#F4F4F4] rounded-md">
              {[
                { key: 'all', label: 'All Variants' },
                { key: 'low', label: 'Low Stock' },
                { key: 'out', label: 'Out of Stock' },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setInvFilter(f.key as typeof invFilter)}
                  className={`px-3 py-1 text-xs font-medium rounded ${
                    invFilter === f.key ? 'bg-white text-[#171717] shadow-sm' : 'text-neutral-600'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto border border-neutral-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F4F4] text-neutral-600 uppercase">
                <tr>
                  <th className="py-3 px-4 font-semibold">SKU</th>
                  <th className="py-3 px-4 font-semibold">Product</th>
                  <th className="py-3 px-4 font-semibold">Colour</th>
                  <th className="py-3 px-4 font-semibold">Waist Size</th>
                  <th className="py-3 px-4 font-semibold">Stock Qty</th>
                  <th className="py-3 px-4 font-semibold text-right">Update</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {filteredInventory.map((row) => {
                  const val = stockDrafts[row.variantId] ?? String(row.stockQty);
                  const isLow = row.stockQty <= row.lowStockThreshold;
                  return (
                    <tr key={row.variantId}>
                      <td className="py-2.5 px-4 font-mono">{row.sku}</td>
                      <td className="py-2.5 px-4 font-medium text-[#171717]">{row.productTitle}</td>
                      <td className="py-2.5 px-4">{row.colorName}</td>
                      <td className="py-2.5 px-4 font-mono font-semibold">{row.sizeLabel}</td>
                      <td className="py-2.5 px-4">
                        <input
                          type="number"
                          min={0}
                          value={val}
                          onChange={(e) =>
                            setStockDrafts((prev) => ({
                              ...prev,
                              [row.variantId]: e.target.value,
                            }))
                          }
                          className={`w-20 px-2 py-1 border rounded font-mono tabular-nums ${
                            row.stockQty === 0
                              ? 'border-red-300 bg-red-50 text-red-700'
                              : isLow
                                ? 'border-amber-300 bg-amber-50 text-amber-800'
                                : 'border-neutral-300'
                          }`}
                        />
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleUpdateStock(row.variantId, Number(val))}
                          className="inline-flex items-center gap-1 px-3 py-1 bg-[#171717] text-white rounded hover:bg-[#243B5A]"
                        >
                          <Check className="w-3 h-3" /> Save
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ORDERS */}
      {section === 'orders' && (
        <div className="mt-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <h2 className="font-display text-xl font-bold text-[#171717]">Order Management</h2>
            <div className="flex flex-wrap gap-3">
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order #, name, phone..."
                className="px-3 py-2 text-xs border border-neutral-300 rounded-md"
              />
              <select
                value={orderStatusFilter}
                onChange={(e) => setOrderStatusFilter(e.target.value)}
                className="px-3 py-2 text-xs border border-neutral-300 rounded-md bg-white"
              >
                <option value="All">All Statuses</option>
                {ORDER_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="space-y-4">
            {orders.map((o) => (
              <div key={o.id} className="p-5 border border-neutral-200 rounded-lg bg-white space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <p className="font-mono font-bold text-sm text-[#171717]">{o.orderNumber}</p>
                    <p className="text-xs text-neutral-600 mt-0.5">
                      {o.customerName} · {o.customerPhone} · {o.customerEmail}
                    </p>
                    <p className="text-xs text-neutral-500 mt-0.5">
                      {o.shippingAddress}, {o.shippingCity}, {o.shippingState} - {o.shippingPincode}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-base font-bold text-[#171717]">{formatInr(o.totalInr)}</p>
                    <p className="text-xs text-neutral-500">
                      {o.paymentMethod} · {o.paymentStatus}
                    </p>
                  </div>
                </div>

                <div className="text-xs text-neutral-600 bg-[#F4F4F4] p-3 rounded space-y-1">
                  {(o.items || []).map((li) => (
                    <div key={li.id} className="flex justify-between">
                      <span>
                        {li.productTitle} (Size {li.sizeLabel}, {li.colorName}) × {li.quantity}
                      </span>
                      <span className="font-mono tabular-nums">{formatInr(li.lineTotalInr)}</span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 pt-2 border-t border-neutral-100">
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">Order Status</label>
                    <select
                      value={o.orderStatus}
                      onChange={(e) => handleUpdateOrder(o.id, { orderStatus: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-300 rounded bg-white"
                    >
                      {ORDER_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">Payment Status</label>
                    <select
                      value={o.paymentStatus}
                      onChange={(e) => handleUpdateOrder(o.id, { paymentStatus: e.target.value })}
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-300 rounded bg-white"
                    >
                      {['Pending', 'Paid', 'Failed', 'Refunded'].map((s) => (
                        <option key={s} value={s}>
                          {s}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">Courier Partner</label>
                    <input
                      type="text"
                      defaultValue={o.courierName || ''}
                      onBlur={(e) => {
                        if (e.target.value !== (o.courierName || '')) {
                          handleUpdateOrder(o.id, { courierName: e.target.value });
                        }
                      }}
                      placeholder="BlueDart / Delhivery"
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-300 rounded"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-500 mb-1">Tracking Number</label>
                    <input
                      type="text"
                      defaultValue={o.trackingNumber || ''}
                      onBlur={(e) => {
                        if (e.target.value !== (o.trackingNumber || '')) {
                          handleUpdateOrder(o.id, { trackingNumber: e.target.value });
                        }
                      }}
                      placeholder="AWB Tracking ID"
                      className="w-full px-2.5 py-1.5 text-xs border border-neutral-300 rounded font-mono"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-neutral-100">
                  <span className="text-[11px] text-neutral-500">
                    {o.trackingNumber
                      ? `Assigned AWB: ${o.trackingNumber} (${o.courierName || 'Courier'})`
                      : 'No AWB assigned yet'}
                  </span>
                  <button
                    type="button"
                    disabled={integrationBusy === `sr_${o.id}`}
                    onClick={() => handleDispatchShiprocket(o.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-neutral-300 text-xs font-medium rounded hover:border-[#171717] text-[#171717]"
                  >
                    <Truck className="w-3.5 h-3.5 text-[#243B5A]" />
                    {integrationBusy === `sr_${o.id}`
                      ? 'Dispatching...'
                      : 'Dispatch via Shiprocket'}
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* CUSTOMERS */}
      {section === 'customers' && (
        <div className="mt-8 overflow-x-auto border border-neutral-200 rounded-lg">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#F4F4F4] text-neutral-600 uppercase">
              <tr>
                <th className="py-3 px-4 font-semibold">Customer</th>
                <th className="py-3 px-4 font-semibold">Email</th>
                <th className="py-3 px-4 font-semibold">Phone</th>
                <th className="py-3 px-4 font-semibold">Role</th>
                <th className="py-3 px-4 font-semibold">Orders</th>
                <th className="py-3 px-4 font-semibold text-right">Lifetime Spend</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="py-3 px-4 font-semibold text-[#171717]">{c.name}</td>
                  <td className="py-3 px-4">{c.email}</td>
                  <td className="py-3 px-4 font-mono">{c.phone || '—'}</td>
                  <td className="py-3 px-4 capitalize">{c.role}</td>
                  <td className="py-3 px-4 font-mono tabular-nums">{c.orderCount}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                    {formatInr(c.totalSpentInr)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* COUPONS */}
      {section === 'coupons' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 overflow-x-auto border border-neutral-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F4F4] text-neutral-600 uppercase">
                <tr>
                  <th className="py-3 px-4 font-semibold">Code</th>
                  <th className="py-3 px-4 font-semibold">Discount</th>
                  <th className="py-3 px-4 font-semibold">Min Order</th>
                  <th className="py-3 px-4 font-semibold">Uses</th>
                  <th className="py-3 px-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {coupons.map((cp) => (
                  <tr key={cp.id}>
                    <td className="py-3 px-4 font-mono font-bold text-[#171717]">{cp.code}</td>
                    <td className="py-3 px-4 font-mono">
                      {cp.discountType === 'percentage'
                        ? `${cp.discountValue}%`
                        : formatInr(cp.discountValue)}
                    </td>
                    <td className="py-3 px-4 font-mono tabular-nums">{formatInr(cp.minOrderInr)}</td>
                    <td className="py-3 px-4 font-mono tabular-nums">
                      {cp.usedCount} / {cp.maxUses ?? '∞'}
                    </td>
                    <td className="py-3 px-4">
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/coupons/${cp.id}`, {
                            method: 'PATCH',
                            body: JSON.stringify({ isActive: !cp.isActive }),
                          });
                          loadSectionData();
                        }}
                        className={`px-2.5 py-1 rounded border text-xs ${
                          cp.isActive
                            ? 'bg-[#171717] text-white border-[#171717]'
                            : 'border-neutral-300 text-neutral-500'
                        }`}
                      >
                        {cp.isActive ? 'Active' : 'Paused'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleCreateCoupon}
            className="lg:col-span-5 p-6 bg-[#F4F4F4] rounded-lg space-y-3"
          >
            <h3 className="font-display font-semibold text-base text-[#171717]">
              Create Promotional Coupon
            </h3>
            <input
              type="text"
              required
              placeholder="Coupon Code (e.g. WINTER20)"
              value={cForm.code}
              onChange={(e) => setCForm({ ...cForm, code: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md font-mono uppercase"
            />
            <input
              type="text"
              placeholder="Description"
              value={cForm.description}
              onChange={(e) => setCForm({ ...cForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={cForm.discountType}
                onChange={(e) => setCForm({ ...cForm, discountType: e.target.value })}
                className="px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md"
              >
                <option value="percentage">Percentage (%)</option>
                <option value="fixed">Fixed Amount (₹)</option>
              </select>
              <input
                type="number"
                required
                min={1}
                placeholder="Value"
                value={cForm.discountValue}
                onChange={(e) => setCForm({ ...cForm, discountValue: e.target.value })}
                className="px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md font-mono"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="number"
                min={0}
                placeholder="Min Order (₹)"
                value={cForm.minOrderInr}
                onChange={(e) => setCForm({ ...cForm, minOrderInr: e.target.value })}
                className="px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md font-mono"
              />
              <input
                type="number"
                min={1}
                placeholder="Max Uses"
                value={cForm.maxUses}
                onChange={(e) => setCForm({ ...cForm, maxUses: e.target.value })}
                className="px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md font-mono"
              />
            </div>
            <input
              type="date"
              value={cForm.expiresAt}
              onChange={(e) => setCForm({ ...cForm, expiresAt: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md"
            />
            <button
              type="submit"
              className="w-full py-2.5 bg-[#171717] text-white text-xs font-semibold rounded-md hover:bg-[#243B5A]"
            >
              Create Coupon
            </button>
          </form>
        </div>
      )}

      {/* ENQUIRIES */}
      {section === 'enquiries' && (
        <div className="mt-8 space-y-4">
          {enquiries.length === 0 ? (
            <p className="text-sm text-neutral-500">No customer enquiries yet.</p>
          ) : (
            enquiries.map((enq) => (
              <div key={enq.id} className="p-5 border border-neutral-200 rounded-lg bg-white space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-semibold text-sm text-[#171717]">{enq.subject}</span>
                    <span className="text-xs text-neutral-500 ml-3">
                      from {enq.name} ({enq.email} {enq.phone ? `· ${enq.phone}` : ''})
                    </span>
                  </div>
                  <select
                    value={enq.status}
                    onChange={async (e) => {
                      await apiFetch(`/api/admin/enquiries/${enq.id}`, {
                        method: 'PATCH',
                        body: JSON.stringify({ status: e.target.value }),
                      });
                      loadSectionData();
                    }}
                    className="px-2.5 py-1 text-xs border border-neutral-300 rounded bg-white"
                  >
                    <option value="New">New</option>
                    <option value="In Progress">In Progress</option>
                    <option value="Resolved">Resolved</option>
                  </select>
                </div>
                <p className="text-sm text-neutral-600">{enq.message}</p>
              </div>
            ))
          )}
        </div>
      )}

      {/* CATEGORIES */}
      {section === 'categories' && (
        <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
          <div className="lg:col-span-7 overflow-x-auto border border-neutral-200 rounded-lg">
            <table className="w-full text-left text-xs">
              <thead className="bg-[#F4F4F4] text-neutral-600 uppercase">
                <tr>
                  <th className="py-3 px-4 font-semibold">Order</th>
                  <th className="py-3 px-4 font-semibold">Category</th>
                  <th className="py-3 px-4 font-semibold">Slug</th>
                  <th className="py-3 px-4 font-semibold text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {adminCategories.map((cat) => (
                  <tr key={cat.id}>
                    <td className="py-3 px-4 font-mono tabular-nums">{cat.sortOrder}</td>
                    <td className="py-3 px-4">
                      <p className="font-semibold text-[#171717]">{cat.name}</p>
                      {cat.description && (
                        <p className="text-neutral-500 line-clamp-1">{cat.description}</p>
                      )}
                    </td>
                    <td className="py-3 px-4 font-mono text-neutral-600">{cat.slug}</td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCat(cat);
                          setCatForm({
                            name: cat.name,
                            slug: cat.slug,
                            description: cat.description || '',
                            imageUrl: cat.imageUrl || STUDIO_IMAGES[0].url,
                            sortOrder: String(cat.sortOrder),
                          });
                        }}
                        className="p-1.5 text-neutral-600 hover:text-[#171717]"
                        aria-label="Edit category"
                      >
                        <Edit2 className="w-3.5 h-3.5 inline" />
                      </button>
                      <button
                        type="button"
                        onClick={async () => {
                          await apiFetch(`/api/admin/categories/${cat.id}`, { method: 'DELETE' });
                          await refreshCategories();
                          showToast(`Removed category ${cat.name}.`);
                          loadSectionData();
                        }}
                        className="p-1.5 text-neutral-400 hover:text-red-600"
                        aria-label="Delete category"
                      >
                        <Trash2 className="w-3.5 h-3.5 inline" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form
            onSubmit={handleSaveCategory}
            className="lg:col-span-5 p-6 bg-[#F4F4F4] rounded-lg space-y-3 self-start"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display font-semibold text-base text-[#171717]">
                {editingCat ? `Edit Category: ${editingCat.name}` : 'Add Denim Category'}
              </h3>
              {editingCat && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingCat(null);
                    setCatForm({
                      name: '',
                      slug: '',
                      description: '',
                      imageUrl: STUDIO_IMAGES[0].url,
                      sortOrder: '1',
                    });
                  }}
                  className="text-xs text-neutral-500 underline"
                >
                  Cancel
                </button>
              )}
            </div>
            <input
              type="text"
              required
              placeholder="Category Name (e.g. Cargo Jeans)"
              value={catForm.name}
              onChange={(e) => setCatForm({ ...catForm, name: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md"
            />
            <div className="grid grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Slug (auto if blank)"
                value={catForm.slug}
                onChange={(e) => setCatForm({ ...catForm, slug: e.target.value })}
                className="col-span-2 px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md font-mono"
              />
              <input
                type="number"
                placeholder="Order"
                value={catForm.sortOrder}
                onChange={(e) => setCatForm({ ...catForm, sortOrder: e.target.value })}
                className="px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md font-mono"
              />
            </div>
            <textarea
              rows={2}
              placeholder="Short collection description"
              value={catForm.description}
              onChange={(e) => setCatForm({ ...catForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md"
            />
            <select
              value={catForm.imageUrl}
              onChange={(e) => setCatForm({ ...catForm, imageUrl: e.target.value })}
              className="w-full px-3 py-2 text-sm bg-white border border-neutral-300 rounded-md"
            >
              {STUDIO_IMAGES.map((img) => (
                <option key={img.url} value={img.url}>
                  {img.label}
                </option>
              ))}
            </select>
            <button
              type="submit"
              className="w-full py-2.5 bg-[#171717] text-white text-xs font-semibold rounded-md hover:bg-[#243B5A]"
            >
              {editingCat ? 'Update Category' : 'Add Category'}
            </button>
          </form>
        </div>
      )}

      {/* REVIEWS MODERATION */}
      {section === 'reviews' && (
        <div className="mt-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#171717]">
            Customer Reviews ({reviewsList.length})
          </h2>
          {reviewsList.length === 0 ? (
            <p className="text-sm text-neutral-500">No product reviews yet.</p>
          ) : (
            <div className="space-y-3">
              {reviewsList.map((rev) => (
                <div
                  key={rev.id}
                  className="p-5 border border-neutral-200 rounded-lg bg-white flex flex-col sm:flex-row sm:items-start justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="inline-flex items-center gap-1 font-mono font-semibold text-[#243B5A]">
                        <Star className="w-3.5 h-3.5 fill-current" /> {rev.rating}/5
                      </span>
                      <span className="font-semibold text-[#171717]">{rev.title}</span>
                      {rev.verifiedPurchase && (
                        <span className="text-[11px] text-emerald-700 font-medium">
                          Verified Buyer
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-neutral-600">{rev.comment}</p>
                    <p className="text-xs text-neutral-500">
                      By {rev.authorName} · Product: {rev.productTitle || `#${rev.productId}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await apiFetch(`/api/admin/reviews/${rev.id}`, { method: 'DELETE' });
                      showToast('Review removed.');
                      loadSectionData();
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs text-red-600 border border-red-200 rounded-md hover:bg-red-50 self-start shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" /> Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* NEWSLETTER SUBSCRIBERS */}
      {section === 'subscribers' && (
        <div className="mt-8 space-y-4">
          <h2 className="font-display text-xl font-bold text-[#171717]">
            Newsletter Subscribers ({subscribers.length})
          </h2>
          {subscribers.length === 0 ? (
            <p className="text-sm text-neutral-500">No newsletter signups yet.</p>
          ) : (
            <div className="overflow-x-auto border border-neutral-200 rounded-lg">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F4F4F4] text-neutral-600 uppercase">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Email</th>
                    <th className="py-3 px-4 font-semibold">Joined</th>
                    <th className="py-3 px-4 font-semibold">Status</th>
                    <th className="py-3 px-4 font-semibold text-right">Remove</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-neutral-200">
                  {subscribers.map((sub) => (
                    <tr key={sub.id}>
                      <td className="py-3 px-4 font-medium text-[#171717]">{sub.email}</td>
                      <td className="py-3 px-4 font-mono text-neutral-500">
                        {new Date(sub.createdAt).toLocaleDateString('en-IN')}
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/subscribers/${sub.id}`, {
                              method: 'PATCH',
                              body: JSON.stringify({ isActive: !sub.isActive }),
                            });
                            loadSectionData();
                          }}
                          className={`px-2.5 py-1 rounded border text-xs ${
                            sub.isActive
                              ? 'bg-[#171717] text-white border-[#171717]'
                              : 'border-neutral-300 text-neutral-500'
                          }`}
                        >
                          {sub.isActive ? 'Subscribed' : 'Unsubscribed'}
                        </button>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <button
                          type="button"
                          onClick={async () => {
                            await apiFetch(`/api/admin/subscribers/${sub.id}`, {
                              method: 'DELETE',
                            });
                            showToast('Subscriber deleted.');
                            loadSectionData();
                          }}
                          className="p-1.5 text-neutral-400 hover:text-red-600"
                          aria-label="Delete subscriber"
                        >
                          <Trash2 className="w-3.5 h-3.5 inline" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* STOREFRONT & SETTINGS */}
      {section === 'settings' && (
        <form onSubmit={handleSaveSettings} className="mt-8 space-y-8 max-w-4xl">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-display text-xl font-bold text-[#171717]">
                Storefront Content &amp; Business Settings
              </h2>
              <p className="text-xs text-neutral-500 mt-0.5">
                Edit hero copy, announcement bar, brand story, contact info, and shipping rates anytime.
              </p>
            </div>
            <button
              type="button"
              disabled={savingSettings}
              onClick={handleResetSettings}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 border border-neutral-300 text-xs font-medium rounded-md hover:border-[#171717]"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Restore Defaults
            </button>
          </div>

          <div className="p-6 border border-neutral-200 rounded-lg bg-white space-y-4">
            <h3 className="font-display font-semibold text-base text-[#171717]">
              Brand Identity &amp; Announcement Bar
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Store Wordmark</label>
                <input
                  type="text"
                  required
                  value={settingsForm.storeName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, storeName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Parent Brand</label>
                <input
                  type="text"
                  required
                  value={settingsForm.brandName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, brandName: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Brand Tagline</label>
                <input
                  type="text"
                  required
                  value={settingsForm.tagline}
                  onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
                />
              </div>
            </div>
            <div className="space-y-2 pt-2">
              <label className="inline-flex items-center gap-2 text-xs font-medium text-neutral-700">
                <input
                  type="checkbox"
                  checked={settingsForm.announcementEnabled}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, announcementEnabled: e.target.checked })
                  }
                />
                Show top announcement bar across storefront
              </label>
              <input
                type="text"
                value={settingsForm.announcementText}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, announcementText: e.target.value })
                }
                placeholder="Announcement bar message"
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
              />
            </div>
          </div>

          <div className="p-6 border border-neutral-200 rounded-lg bg-white space-y-4">
            <h3 className="font-display font-semibold text-base text-[#171717]">
              Homepage Hero &amp; Brand Story
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Hero Eyebrow</label>
                <input
                  type="text"
                  value={settingsForm.heroEyebrow}
                  onChange={(e) => setSettingsForm({ ...settingsForm, heroEyebrow: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Hero CTA Button</label>
                <input
                  type="text"
                  value={settingsForm.heroCtaLabel}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, heroCtaLabel: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Hero Headline</label>
              <input
                type="text"
                value={settingsForm.heroHeadline}
                onChange={(e) => setSettingsForm({ ...settingsForm, heroHeadline: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Hero Subtitle</label>
              <textarea
                rows={2}
                value={settingsForm.heroSubtitle}
                onChange={(e) => setSettingsForm({ ...settingsForm, heroSubtitle: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">Hero Image URL</label>
              <input
                type="text"
                value={settingsForm.heroImageUrl}
                onChange={(e) => setSettingsForm({ ...settingsForm, heroImageUrl: e.target.value })}
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-md font-mono"
              />
            </div>

            <div className="pt-4 border-t border-neutral-100 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Brand Story Eyebrow
                  </label>
                  <input
                    type="text"
                    value={settingsForm.storyEyebrow}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, storyEyebrow: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Brand Story Heading
                  </label>
                  <input
                    type="text"
                    value={settingsForm.storyHeading}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, storyHeading: e.target.value })
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Brand Story Body
                </label>
                <textarea
                  rows={3}
                  value={settingsForm.storyBody}
                  onChange={(e) => setSettingsForm({ ...settingsForm, storyBody: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Brand Story Image URL
                </label>
                <input
                  type="text"
                  value={settingsForm.storyImageUrl}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, storyImageUrl: e.target.value })
                  }
                  className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-md font-mono"
                />
              </div>
            </div>
          </div>

          <div className="p-6 border border-neutral-200 rounded-lg bg-white space-y-4">
            <h3 className="font-display font-semibold text-base text-[#171717]">
              Contact Info, Shipping Rules &amp; Policies
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Support Email</label>
                <input
                  type="email"
                  value={settingsForm.contactEmail}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, contactEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">Phone Display</label>
                <input
                  type="text"
                  value={settingsForm.contactPhone}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, contactPhone: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  WhatsApp Digits (with country code)
                </label>
                <input
                  type="text"
                  value={settingsForm.whatsappNumber}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, whatsappNumber: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Business Hours
                </label>
                <input
                  type="text"
                  value={settingsForm.businessHours}
                  onChange={(e) =>
                    setSettingsForm({ ...settingsForm, businessHours: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Studio / Business Address
              </label>
              <input
                type="text"
                value={settingsForm.contactAddress}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, contactAddress: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Free Shipping Above (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={settingsForm.freeShippingThresholdInr}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      freeShippingThresholdInr: Number(e.target.value || 0),
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-neutral-700 mb-1">
                  Standard Shipping Fee (₹)
                </label>
                <input
                  type="number"
                  min={0}
                  value={settingsForm.standardShippingInr}
                  onChange={(e) =>
                    setSettingsForm({
                      ...settingsForm,
                      standardShippingInr: Number(e.target.value || 0),
                    })
                  }
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Shipping Policy Note
              </label>
              <textarea
                rows={2}
                value={settingsForm.shippingPolicyNote}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, shippingPolicyNote: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-neutral-700 mb-1">
                Return &amp; Exchange Policy Note
              </label>
              <textarea
                rows={2}
                value={settingsForm.returnPolicyNote}
                onChange={(e) =>
                  setSettingsForm({ ...settingsForm, returnPolicyNote: e.target.value })
                }
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
              />
            </div>
          </div>

          <div className="flex items-center gap-4">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-6 py-3 bg-[#171717] text-white text-sm font-semibold rounded-md hover:bg-[#243B5A] transition-colors"
            >
              {savingSettings ? 'Saving...' : 'Save Storefront Settings'}
            </button>
            <button
              type="button"
              onClick={() => setSettingsForm(DEFAULT_STOREFRONT_CONFIG)}
              className="text-xs text-neutral-500 underline"
            >
              Preview Defaults in Form
            </button>
          </div>
        </form>
      )}

      {/* INTEGRATIONS: TOKEN SECURITY, RAZORPAY & SHIPROCKET */}
      {section === 'integrations' && integrations && (
        <div className="mt-8 space-y-8 max-w-5xl">
          <div className="p-4 bg-[#F4F4F4] border border-neutral-200 rounded-lg text-xs text-neutral-700 leading-relaxed">
            <strong className="text-[#171717]">Server-Side Credential Security:</strong> Private
            secrets (<code className="font-mono">AUTH_TOKEN_SECRET</code>,{' '}
            <code className="font-mono">ADMIN_PASSCODE</code>,{' '}
            <code className="font-mono">RAZORPAY_KEY_ID</code>,{' '}
            <code className="font-mono">RAZORPAY_KEY_SECRET</code>,{' '}
            <code className="font-mono">RAZORPAY_WEBHOOK_SECRET</code>,{' '}
            <code className="font-mono">SHIPROCKET_EMAIL</code>,{' '}
            <code className="font-mono">SHIPROCKET_PASSWORD</code>) stay strictly in server{' '}
            <strong>Settings &rarr; Secrets</strong> (or <code className="font-mono">.env</code>) and
            are never entered or returned in the browser. Non-secret settings like{' '}
            <code className="font-mono">SHIPROCKET_PICKUP_LOCATION</code>, parcel defaults, and
            payment toggles can be edited below anytime.
          </div>

          <form onSubmit={handleSaveIntegrationPrefs} className="space-y-6">
            {/* 1. Token & Session Security */}
            <div className="p-6 border border-neutral-200 rounded-lg bg-white space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <KeyRound className="w-4 h-4 text-[#243B5A]" />
                  <h2 className="font-display text-lg font-bold text-[#171717]">
                    Token Secret &amp; Session Controls
                  </h2>
                </div>
                <span
                  className={`px-2.5 py-1 text-[11px] font-medium rounded border ${
                    integrations.auth.authSecretConfigured
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-amber-300 bg-amber-50 text-amber-800'
                  }`}
                >
                  {integrations.auth.authSecretConfigured
                    ? 'AUTH_TOKEN_SECRET: Configured in Server Env'
                    : 'AUTH_TOKEN_SECRET: Ephemeral Runtime Key'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="p-3.5 bg-[#F4F4F4] rounded-md">
                  <p className="text-neutral-500">Admin Passcode Mode</p>
                  <p className="font-semibold text-[#171717] mt-1">
                    {integrations.auth.adminPasscodeConfigured
                      ? 'Server Env Passcode Active'
                      : integrations.auth.adminClaimedInDb
                        ? 'Claimed in Database'
                        : 'Awaiting Setup'}
                  </p>
                </div>
                <div className="p-3.5 bg-[#F4F4F4] rounded-md">
                  <p className="text-neutral-500">Active Token Epoch</p>
                  <p className="font-mono font-semibold text-[#171717] mt-1">
                    v{integrations.auth.tokenEpoch}
                  </p>
                </div>
                <div className="p-3.5 bg-[#F4F4F4] rounded-md">
                  <label className="block text-neutral-500 mb-1">Session Token TTL (Days)</label>
                  <input
                    type="number"
                    min={1}
                    max={90}
                    value={settingsForm.tokenTtlDays}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        tokenTtlDays: Math.max(1, Math.min(90, Number(e.target.value || 7))),
                      })
                    }
                    className="w-24 px-2 py-1 text-xs bg-white border border-neutral-300 rounded font-mono"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100">
                <p className="text-xs text-neutral-600">
                  Incrementing the token epoch immediately signs out all previously issued
                  email/password sessions across devices.
                </p>
                <button
                  type="button"
                  disabled={integrationBusy === 'revoke'}
                  onClick={async () => {
                    setIntegrationBusy('revoke');
                    try {
                      const res = await apiFetch<{ tokenEpoch: number; message: string }>(
                        '/api/admin/integrations/revoke-tokens',
                        { method: 'POST' }
                      );
                      showToast(res.message);
                      loadSectionData();
                    } catch (err: any) {
                      showToast(err.message || 'Unable to revoke tokens.', 'error');
                    } finally {
                      setIntegrationBusy(null);
                    }
                  }}
                  className="px-4 py-2 border border-red-300 text-red-700 text-xs font-medium rounded-md hover:bg-red-50"
                >
                  {integrationBusy === 'revoke' ? 'Revoking...' : 'Revoke All Active Tokens'}
                </button>
              </div>
            </div>

            {/* 2. Razorpay Payments */}
            <div className="p-6 border border-neutral-200 rounded-lg bg-white space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#243B5A]" />
                  <h2 className="font-display text-lg font-bold text-[#171717]">
                    Razorpay Payment Gateway
                  </h2>
                </div>
                <span
                  className={`px-2.5 py-1 text-[11px] font-medium rounded border ${
                    integrations.razorpay.mode === 'live_or_test_api'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-amber-300 bg-amber-50 text-amber-800'
                  }`}
                >
                  {integrations.razorpay.mode === 'live_or_test_api'
                    ? 'Razorpay API Keys Configured'
                    : 'Sandbox Test Checkout Active'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-[#F4F4F4] rounded-md flex items-center justify-between">
                  <span className="font-mono">RAZORPAY_KEY_ID</span>
                  <span className="font-semibold">
                    {integrations.razorpay.keyIdConfigured ? 'Set' : 'Missing'}
                  </span>
                </div>
                <div className="p-3 bg-[#F4F4F4] rounded-md flex items-center justify-between">
                  <span className="font-mono">RAZORPAY_KEY_SECRET</span>
                  <span className="font-semibold">
                    {integrations.razorpay.keySecretConfigured ? 'Set' : 'Missing'}
                  </span>
                </div>
                <div className="p-3 bg-[#F4F4F4] rounded-md flex items-center justify-between">
                  <span className="font-mono">RAZORPAY_WEBHOOK_SECRET</span>
                  <span className="font-semibold">
                    {integrations.razorpay.webhookSecretConfigured ? 'Set' : 'Missing'}
                  </span>
                </div>
              </div>

              <div className="flex flex-wrap gap-6 pt-1 text-xs">
                <label className="inline-flex items-center gap-2 font-medium text-[#171717]">
                  <input
                    type="checkbox"
                    checked={settingsForm.enableOnlinePayments}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, enableOnlinePayments: e.target.checked })
                    }
                  />
                  Enable Online Payments (UPI / Card / NetBanking)
                </label>
                <label className="inline-flex items-center gap-2 font-medium text-[#171717]">
                  <input
                    type="checkbox"
                    checked={settingsForm.enableCod}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, enableCod: e.target.checked })
                    }
                  />
                  Enable Cash on Delivery (COD)
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100 text-xs">
                <span className="text-neutral-600">
                  Webhook Endpoint:{' '}
                  <code className="font-mono bg-[#F4F4F4] px-2 py-0.5 rounded">
                    {window.location.origin}
                    {integrations.razorpay.webhookPath}
                  </code>
                </span>
                <button
                  type="button"
                  disabled={integrationBusy === 'rzp_test'}
                  onClick={async () => {
                    setIntegrationBusy('rzp_test');
                    try {
                      const res = await apiFetch<{ message: string }>(
                        '/api/admin/integrations/razorpay-test',
                        { method: 'POST' }
                      );
                      showToast(res.message);
                    } catch (err: any) {
                      showToast(err.message || 'Razorpay connection test failed.', 'error');
                    } finally {
                      setIntegrationBusy(null);
                    }
                  }}
                  className="px-4 py-2 border border-neutral-300 text-xs font-medium rounded-md hover:border-[#171717]"
                >
                  {integrationBusy === 'rzp_test' ? 'Testing...' : 'Verify Razorpay Connection'}
                </button>
              </div>
            </div>

            {/* 3. Shiprocket Logistics */}
            <div className="p-6 border border-neutral-200 rounded-lg bg-white space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Truck className="w-4 h-4 text-[#243B5A]" />
                  <h2 className="font-display text-lg font-bold text-[#171717]">
                    Shiprocket Shipping &amp; Dispatch
                  </h2>
                </div>
                <span
                  className={`px-2.5 py-1 text-[11px] font-medium rounded border ${
                    integrations.shiprocket.mode === 'live_api'
                      ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
                      : 'border-amber-300 bg-amber-50 text-amber-800'
                  }`}
                >
                  {integrations.shiprocket.mode === 'live_api'
                    ? 'Shiprocket API Connected'
                    : 'Manual Courier / AWB Mode'}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-[#F4F4F4] rounded-md flex items-center justify-between">
                  <span className="font-mono">SHIPROCKET_EMAIL</span>
                  <span className="font-semibold">
                    {integrations.shiprocket.emailConfigured ? 'Set' : 'Missing'}
                  </span>
                </div>
                <div className="p-3 bg-[#F4F4F4] rounded-md flex items-center justify-between">
                  <span className="font-mono">SHIPROCKET_PASSWORD</span>
                  <span className="font-semibold">
                    {integrations.shiprocket.passwordConfigured ? 'Set' : 'Missing'}
                  </span>
                </div>
                <div className="p-3 bg-[#F4F4F4] rounded-md flex items-center justify-between gap-2">
                  <span className="font-mono truncate">SHIPROCKET_PICKUP_LOCATION</span>
                  <span className="font-semibold shrink-0">
                    {integrations.shiprocket.pickupLocationEnvConfigured
                      ? 'Env Override'
                      : 'Admin Setting'}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Pickup Location Name
                  </label>
                  <input
                    type="text"
                    value={settingsForm.shiprocketPickupLocation}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        shiprocketPickupLocation: e.target.value,
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Origin Studio PIN Code
                  </label>
                  <input
                    type="text"
                    maxLength={6}
                    value={settingsForm.shiprocketOriginPincode}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        shiprocketOriginPincode: e.target.value.replace(/\D/g, ''),
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Default Weight / Pair (kg)
                  </label>
                  <input
                    type="number"
                    step="0.05"
                    min="0.1"
                    value={settingsForm.shiprocketWeightKg}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        shiprocketWeightKg: Number(e.target.value || 0.65),
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Parcel Length (cm)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={settingsForm.shiprocketLengthCm}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        shiprocketLengthCm: Number(e.target.value || 34),
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Parcel Breadth (cm)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={settingsForm.shiprocketBreadthCm}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        shiprocketBreadthCm: Number(e.target.value || 26),
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-neutral-700 mb-1">
                    Parcel Height (cm)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={settingsForm.shiprocketHeightCm}
                    onChange={(e) =>
                      setSettingsForm({
                        ...settingsForm,
                        shiprocketHeightCm: Number(e.target.value || 6),
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                  />
                </div>
              </div>

              {shiprocketPickupResult && shiprocketPickupResult.length > 0 && (
                <p className="text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 px-3 py-2 rounded">
                  Verified Shiprocket Pickup Locations: {shiprocketPickupResult.join(', ')}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-neutral-100">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#171717]">
                  <input
                    type="checkbox"
                    checked={settingsForm.shiprocketEnabled}
                    onChange={(e) =>
                      setSettingsForm({ ...settingsForm, shiprocketEnabled: e.target.checked })
                    }
                  />
                  Enable one-click Shiprocket dispatch on Orders tab
                </label>
                <button
                  type="button"
                  disabled={integrationBusy === 'sr_test'}
                  onClick={async () => {
                    setIntegrationBusy('sr_test');
                    try {
                      const res = await apiFetch<{
                        message: string;
                        pickupLocations?: string[];
                      }>('/api/admin/integrations/shiprocket-test', { method: 'POST' });
                      setShiprocketPickupResult(res.pickupLocations || null);
                      showToast(res.message);
                    } catch (err: any) {
                      showToast(err.message || 'Shiprocket test failed.', 'error');
                    } finally {
                      setIntegrationBusy(null);
                    }
                  }}
                  className="px-4 py-2 border border-neutral-300 text-xs font-medium rounded-md hover:border-[#171717]"
                >
                  {integrationBusy === 'sr_test' ? 'Testing...' : 'Verify Shiprocket Connection'}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={integrationBusy === 'save_prefs'}
              className="px-6 py-3 bg-[#171717] text-white text-sm font-semibold rounded-md hover:bg-[#243B5A] transition-colors"
            >
              {integrationBusy === 'save_prefs'
                ? 'Saving...'
                : 'Save Token, Razorpay & Shiprocket Preferences'}
            </button>
          </form>

          {/* Recent Payment Transactions Ledger */}
          <div className="p-6 border border-neutral-200 rounded-lg bg-white space-y-4">
            <h3 className="font-display text-base font-bold text-[#171717]">
              Recent Payment Ledger
            </h3>
            {integrations.razorpay.recentPayments.length === 0 ? (
              <p className="text-xs text-neutral-500">No payment records yet.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#F4F4F4] text-neutral-600 uppercase">
                    <tr>
                      <th className="py-2.5 px-3 font-semibold">Order #</th>
                      <th className="py-2.5 px-3 font-semibold">Gateway</th>
                      <th className="py-2.5 px-3 font-semibold">Method</th>
                      <th className="py-2.5 px-3 font-semibold">Gateway Ref</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-neutral-100">
                    {integrations.razorpay.recentPayments.map((pay) => (
                      <tr key={pay.id}>
                        <td className="py-2.5 px-3 font-mono font-semibold">
                          {pay.orderNumber || `#${pay.orderId}`}
                        </td>
                        <td className="py-2.5 px-3 uppercase">{pay.gateway}</td>
                        <td className="py-2.5 px-3">{pay.method}</td>
                        <td className="py-2.5 px-3 font-mono text-neutral-500">
                          {pay.gatewayPaymentId || pay.gatewayOrderId || '—'}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-[#243B5A]">{pay.status}</td>
                        <td className="py-2.5 px-3 text-right font-mono tabular-nums font-semibold">
                          {formatInr(pay.amountInr)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Add / Edit Product Modal */}
      {productModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/50" onClick={() => setProductModalOpen(false)} />
          <form
            onSubmit={handleSaveProduct}
            className="relative z-10 bg-white rounded-xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <h3 className="font-display text-lg font-bold text-[#171717]">
              {editingProduct ? 'Edit Product' : 'Add New Men\'s Denim'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Product Title"
                value={pForm.title}
                onChange={(e) => setPForm({ ...pForm, title: e.target.value })}
                className="px-3 py-2 text-sm border border-neutral-300 rounded-md"
              />
              <input
                type="text"
                required
                disabled={Boolean(editingProduct)}
                placeholder="SKU (e.g. SF-BLK-09)"
                value={pForm.sku}
                onChange={(e) => setPForm({ ...pForm, sku: e.target.value.toUpperCase() })}
                className="px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
              />
            </div>
            <textarea
              required
              rows={3}
              placeholder="Product Description"
              value={pForm.description}
              onChange={(e) => setPForm({ ...pForm, description: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md"
            />
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <select
                value={pForm.fitType}
                onChange={(e) => setPForm({ ...pForm, fitType: e.target.value })}
                className="px-3 py-2 text-sm border border-neutral-300 rounded-md bg-white"
              >
                {['Slim Fit', 'Straight Fit', 'Regular Fit', 'Relaxed Fit', 'Baggy Fit'].map(
                  (f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  )
                )}
              </select>
              <select
                value={pForm.washColor}
                onChange={(e) => setPForm({ ...pForm, washColor: e.target.value })}
                className="px-3 py-2 text-sm border border-neutral-300 rounded-md bg-white"
              >
                {['Black', 'Dark Blue', 'Light Wash', 'Charcoal'].map((w) => (
                  <option key={w} value={w}>
                    {w}
                  </option>
                ))}
              </select>
              <select
                value={pForm.categoryId}
                onChange={(e) => setPForm({ ...pForm, categoryId: e.target.value })}
                className="px-3 py-2 text-sm border border-neutral-300 rounded-md bg-white"
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] text-neutral-500 mb-1">MRP (₹)</label>
                <input
                  type="number"
                  required
                  value={pForm.priceInr}
                  onChange={(e) => setPForm({ ...pForm, priceInr: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                />
              </div>
              <div>
                <label className="block text-[11px] text-neutral-500 mb-1">Discount (%)</label>
                <input
                  type="number"
                  min={0}
                  max={80}
                  value={pForm.discountPercent}
                  onChange={(e) => setPForm({ ...pForm, discountPercent: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                />
              </div>
              {!editingProduct && (
                <div>
                  <label className="block text-[11px] text-neutral-500 mb-1">Stock / Size</label>
                  <input
                    type="number"
                    min={0}
                    value={pForm.initialStock}
                    onChange={(e) => setPForm({ ...pForm, initialStock: e.target.value })}
                    className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md font-mono"
                  />
                </div>
              )}
            </div>
            <div>
              <label className="block text-[11px] text-neutral-500 mb-1">Product Image</label>
              <select
                value={pForm.imageUrl}
                onChange={(e) => setPForm({ ...pForm, imageUrl: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md bg-white mb-2"
              >
                {STUDIO_IMAGES.map((img) => (
                  <option key={img.url} value={img.url}>
                    {img.label}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={pForm.imageUrl}
                onChange={(e) => setPForm({ ...pForm, imageUrl: e.target.value })}
                placeholder="Or paste image URL"
                className="w-full px-3 py-2 text-xs border border-neutral-300 rounded-md font-mono"
              />
            </div>
            <div className="flex flex-wrap gap-4 text-xs">
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={pForm.isPublished}
                  onChange={(e) => setPForm({ ...pForm, isPublished: e.target.checked })}
                />{' '}
                Published
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={pForm.isFeatured}
                  onChange={(e) => setPForm({ ...pForm, isFeatured: e.target.checked })}
                />{' '}
                Featured
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={pForm.isBestSeller}
                  onChange={(e) => setPForm({ ...pForm, isBestSeller: e.target.checked })}
                />{' '}
                Best Seller
              </label>
              <label className="flex items-center gap-1.5">
                <input
                  type="checkbox"
                  checked={pForm.isNewArrival}
                  onChange={(e) => setPForm({ ...pForm, isNewArrival: e.target.checked })}
                />{' '}
                New Arrival
              </label>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                className="px-4 py-2 border border-neutral-300 rounded-md text-xs font-medium"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-[#171717] text-white rounded-md text-xs font-semibold hover:bg-[#243B5A]"
              >
                Save Product
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
