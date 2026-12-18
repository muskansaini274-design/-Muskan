import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, signInWithPopup, signOut } from 'firebase/auth';
import { auth, googleAuthProvider } from '../lib/firebase';
import { apiFetch, setInMemoryToken } from '../lib/api';
import { DEFAULT_STOREFRONT_CONFIG, StorefrontConfig } from '../lib/storefrontConfig';
import { Cart, Category, Product, ProductSize, User } from '../types/store';

interface ToastMessage {
  id: number;
  text: string;
  type: 'info' | 'error';
}

interface StoreContextValue {
  pathname: string;
  search: string;
  navigate: (to: string) => void;
  user: User | null;
  authLoading: boolean;
  loginWithGoogle: () => Promise<User>;
  loginWithEmail: (email: string, password: string) => Promise<User>;
  registerWithEmail: (payload: {
    name: string;
    email: string;
    password: string;
    phone?: string;
  }) => Promise<User>;
  setAdminSession: (token: string, adminUser: User) => void;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  cart: Cart | null;
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  addToCart: (productId: number, variantId: number, quantity?: number, openDrawer?: boolean) => Promise<void>;
  updateCartQty: (itemId: number, quantity: number) => Promise<void>;
  removeCartItem: (itemId: number) => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  refreshCart: () => Promise<void>;
  categories: Category[];
  refreshCategories: () => Promise<void>;
  storeConfig: StorefrontConfig;
  refreshStoreConfig: () => Promise<void>;
  sizes: ProductSize[];
  wishlistIds: number[];
  toggleWishlist: (productId: number) => Promise<void>;
  recentlyViewed: Product[];
  markViewed: (product: Product) => void;
  toast: ToastMessage | null;
  showToast: (text: string, type?: 'info' | 'error') => void;
}

const StoreContext = createContext<StoreContextValue | undefined>(undefined);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname || '/');
  const [search, setSearch] = useState<string>(() => window.location.search || '');
  const [user, setUser] = useState<User | null>(null);
  const [authLoading, setAuthLoading] = useState<boolean>(true);
  const [cart, setCart] = useState<Cart | null>(null);
  const [cartOpen, setCartOpen] = useState<boolean>(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [storeConfig, setStoreConfig] = useState<StorefrontConfig>(DEFAULT_STOREFRONT_CONFIG);
  const [sizes, setSizes] = useState<ProductSize[]>([]);
  const [wishlistIds, setWishlistIds] = useState<number[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<Product[]>([]);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const showToast = useCallback((text: string, type: 'info' | 'error' = 'info') => {
    const id = Date.now();
    setToast({ id, text, type });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3600);
  }, []);

  const navigate = useCallback((to: string) => {
    const url = new URL(to, window.location.origin);
    if (url.pathname + url.search !== window.location.pathname + window.location.search) {
      window.history.pushState({}, '', url.pathname + url.search);
    }
    setPathname(url.pathname);
    setSearch(url.search);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setPathname(window.location.pathname || '/');
      setSearch(window.location.search || '');
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const refreshCart = useCallback(async () => {
    try {
      const data = await apiFetch<Cart>('/api/cart');
      setCart(data);
    } catch {
      // ignore initial transient
    }
  }, []);

  const loadWishlist = useCallback(async () => {
    try {
      const rows = await apiFetch<Product[]>('/api/wishlist');
      setWishlistIds(rows.map((p) => p.id));
    } catch {
      setWishlistIds([]);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const res = await apiFetch<{ user: User }>('/api/auth/me');
      setUser(res.user);
      await loadWishlist();
    } catch {
      setUser(null);
      setWishlistIds([]);
    }
  }, [loadWishlist]);

  // Listen to Firebase Auth state changes
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser) {
        try {
          const idToken = await fbUser.getIdToken();
          const res = await apiFetch<{ user: User }>('/api/auth/firebase', {
            method: 'POST',
            body: JSON.stringify({ idToken }),
          });
          setUser(res.user);
          await loadWishlist();
          await refreshCart();
        } catch {
          // fallback if custom session is active
        }
      }
      setAuthLoading(false);
    });
    return () => unsub();
  }, [loadWishlist, refreshCart]);

  const refreshCategories = useCallback(async () => {
    try {
      const rows = await apiFetch<Category[]>('/api/categories');
      setCategories(rows);
    } catch {
      // ignore initial transient
    }
  }, []);

  const refreshStoreConfig = useCallback(async () => {
    try {
      const cfg = await apiFetch<StorefrontConfig>('/api/settings');
      setStoreConfig(cfg);
    } catch {
      // fallback to defaults
    }
  }, []);

  // Load categories, sizes, store settings, and initial cart
  useEffect(() => {
    Promise.all([
      refreshCategories(),
      refreshStoreConfig(),
      apiFetch<ProductSize[]>('/api/sizes').then(setSizes).catch(() => {}),
      refreshCart(),
    ]);
  }, [refreshCart, refreshCategories, refreshStoreConfig]);

  const loginWithGoogle = useCallback(async () => {
    const cred = await signInWithPopup(auth, googleAuthProvider);
    const idToken = await cred.user.getIdToken();
    setInMemoryToken(null);
    const res = await apiFetch<{ user: User }>('/api/auth/firebase', {
      method: 'POST',
      body: JSON.stringify({ idToken }),
    });
    setUser(res.user);
    await loadWishlist();
    await refreshCart();
    return res.user;
  }, [loadWishlist, refreshCart]);

  const loginWithEmail = useCallback(
    async (email: string, password: string) => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setInMemoryToken(res.token);
      setUser(res.user);
      await loadWishlist();
      await refreshCart();
      return res.user;
    },
    [loadWishlist, refreshCart]
  );

  const registerWithEmail = useCallback(
    async (payload: { name: string; email: string; password: string; phone?: string }) => {
      const res = await apiFetch<{ token: string; user: User }>('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setInMemoryToken(res.token);
      setUser(res.user);
      await loadWishlist();
      await refreshCart();
      return res.user;
    },
    [loadWishlist, refreshCart]
  );

  const setAdminSession = useCallback((token: string, adminUser: User) => {
    setInMemoryToken(token);
    setUser(adminUser);
  }, []);

  const logout = useCallback(async () => {
    setInMemoryToken(null);
    try {
      await signOut(auth);
    } catch {
      // ignore
    }
    setUser(null);
    setWishlistIds([]);
    await refreshCart();
    showToast('Signed out successfully.');
  }, [refreshCart, showToast]);

  const addToCart = useCallback(
    async (productId: number, variantId: number, quantity = 1, openDrawer = true) => {
      const updated = await apiFetch<Cart>('/api/cart/items', {
        method: 'POST',
        body: JSON.stringify({ productId, variantId, quantity }),
      });
      setCart(updated);
      if (openDrawer) {
        setCartOpen(true);
      }
      showToast('Added to shopping bag.');
    },
    [showToast]
  );

  const updateCartQty = useCallback(async (itemId: number, quantity: number) => {
    const updated = await apiFetch<Cart>(`/api/cart/items/${itemId}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity }),
    });
    setCart(updated);
  }, []);

  const removeCartItem = useCallback(
    async (itemId: number) => {
      const updated = await apiFetch<Cart>(`/api/cart/items/${itemId}`, {
        method: 'DELETE',
      });
      setCart(updated);
      showToast('Removed from bag.');
    },
    [showToast]
  );

  const applyCoupon = useCallback(
    async (code: string) => {
      const updated = await apiFetch<Cart>('/api/cart/apply-coupon', {
        method: 'POST',
        body: JSON.stringify({ code }),
      });
      setCart(updated);
      showToast(code ? `Coupon ${code.toUpperCase()} applied.` : 'Coupon removed.');
    },
    [showToast]
  );

  const toggleWishlist = useCallback(
    async (productId: number) => {
      if (!user) {
        showToast('Sign in to save jeans to your wishlist.');
        navigate('/login');
        return;
      }
      const res = await apiFetch<{ saved: boolean }>('/api/wishlist/toggle', {
        method: 'POST',
        body: JSON.stringify({ productId }),
      });
      setWishlistIds((prev) =>
        res.saved ? [...new Set([...prev, productId])] : prev.filter((id) => id !== productId)
      );
      showToast(res.saved ? 'Saved to your wishlist.' : 'Removed from wishlist.');
    },
    [navigate, showToast, user]
  );

  const markViewed = useCallback((product: Product) => {
    setRecentlyViewed((prev) => {
      const filtered = prev.filter((p) => p.id !== product.id);
      return [product, ...filtered].slice(0, 4);
    });
  }, []);

  return (
    <StoreContext.Provider
      value={{
        pathname,
        search,
        navigate,
        user,
        authLoading,
        loginWithGoogle,
        loginWithEmail,
        registerWithEmail,
        setAdminSession,
        logout,
        refreshUser,
        cart,
        cartOpen,
        setCartOpen,
        addToCart,
        updateCartQty,
        removeCartItem,
        applyCoupon,
        refreshCart,
        categories,
        refreshCategories,
        storeConfig,
        refreshStoreConfig,
        sizes,
        wishlistIds,
        toggleWishlist,
        recentlyViewed,
        markViewed,
        toast,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
