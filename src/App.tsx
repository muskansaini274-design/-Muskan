import React, { useEffect, useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { Header } from './components/Header';
import { Footer } from './components/Footer';
import { CartDrawer } from './components/CartDrawer';
import { HomePage } from './pages/HomePage';
import { ShopPage } from './pages/ShopPage';
import { ProductDetailPage } from './pages/ProductDetailPage';
import { CartPage } from './pages/CartPage';
import { CheckoutPage } from './pages/CheckoutPage';
import { OrderConfirmationPage, TrackOrderPage } from './pages/OrderPages';
import { LoginPage, RegisterPage } from './pages/AuthPages';
import { AccountPage, WishlistPage } from './pages/AccountPage';
import { ContactPage } from './pages/ContactPage';
import { AboutPage, FaqPage, PolicyPage, SizeGuidePage } from './pages/InfoPages';
import { AdminPage } from './pages/AdminPage';

function StoreRouter() {
  const { pathname, toast } = useStore();
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);

  useEffect(() => {
    const handler = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', handler);
    return () => window.removeEventListener('gmp-quota-exceeded', handler);
  }, []);

  const renderRoute = () => {
    if (pathname === '/' || pathname === '') {
      return <HomePage />;
    }
    if (pathname === '/shop' || pathname === '/products') {
      return <ShopPage />;
    }
    if (pathname === '/collections/black-jeans') {
      return (
        <ShopPage
          collectionSlug="black-jeans"
          pageTitle="Men's Black Denim Jeans"
          pageDescription="Sulphur-dyed jet-black and charcoal jeans engineered to hold deep colour past 40 washes."
        />
      );
    }
    if (pathname === '/collections/blue-jeans') {
      return (
        <ShopPage
          collectionSlug="blue-jeans"
          pageTitle="Men's Dark Blue Denim Jeans"
          pageDescription="Deep indigo and raw-rinse denim tailored in Slim, Straight, Regular, and Baggy fits."
        />
      );
    }
    if (pathname === '/collections/light-wash-jeans') {
      return (
        <ShopPage
          collectionSlug="light-wash-jeans"
          pageTitle="Men's Light Wash Jeans"
          pageDescription="Sun-faded enzyme stonewash denim crafted for breathable everyday comfort."
        />
      );
    }
    if (pathname === '/collections/new-arrivals') {
      return (
        <ShopPage
          collectionSlug="new-arrivals"
          pageTitle="New Arrivals"
          pageDescription="Fresh denim drops straight from our Tank Road, Delhi studio."
        />
      );
    }
    if (pathname === '/collections/best-sellers') {
      return (
        <ShopPage
          collectionSlug="best-sellers"
          pageTitle="Best Selling Jeans"
          pageDescription="Customer favourites across Delhi NCR, Bengaluru, and Mumbai."
        />
      );
    }
    if (pathname.startsWith('/product/')) {
      const slug = decodeURIComponent(pathname.replace('/product/', ''));
      return <ProductDetailPage slug={slug} />;
    }
    if (pathname === '/cart') {
      return <CartPage />;
    }
    if (pathname === '/checkout') {
      return <CheckoutPage />;
    }
    if (pathname.startsWith('/order-confirmation/')) {
      const orderNumber = decodeURIComponent(pathname.replace('/order-confirmation/', ''));
      return <OrderConfirmationPage orderNumber={orderNumber} />;
    }
    if (pathname === '/track-order') {
      return <TrackOrderPage />;
    }
    if (pathname === '/login') {
      return <LoginPage />;
    }
    if (pathname === '/register') {
      return <RegisterPage />;
    }
    if (pathname === '/account') {
      return <AccountPage />;
    }
    if (pathname === '/wishlist') {
      return <WishlistPage />;
    }
    if (pathname === '/about') {
      return <AboutPage />;
    }
    if (pathname === '/contact') {
      return <ContactPage />;
    }
    if (pathname === '/size-guide') {
      return <SizeGuidePage />;
    }
    if (pathname === '/faqs') {
      return <FaqPage />;
    }
    if (pathname === '/shipping-policy') {
      return <PolicyPage type="shipping" />;
    }
    if (pathname === '/return-policy') {
      return <PolicyPage type="return" />;
    }
    if (pathname === '/privacy-policy') {
      return <PolicyPage type="privacy" />;
    }
    if (pathname === '/terms') {
      return <PolicyPage type="terms" />;
    }
    if (pathname === '/admin') {
      return <AdminPage initialSection="overview" />;
    }
    if (pathname === '/admin/products') {
      return <AdminPage initialSection="products" />;
    }
    if (pathname === '/admin/categories') {
      return <AdminPage initialSection="categories" />;
    }
    if (pathname === '/admin/orders') {
      return <AdminPage initialSection="orders" />;
    }
    if (pathname === '/admin/customers') {
      return <AdminPage initialSection="customers" />;
    }
    if (pathname === '/admin/inventory') {
      return <AdminPage initialSection="inventory" />;
    }
    if (pathname === '/admin/coupons') {
      return <AdminPage initialSection="coupons" />;
    }
    if (pathname === '/admin/enquiries') {
      return <AdminPage initialSection="enquiries" />;
    }
    if (pathname === '/admin/reviews') {
      return <AdminPage initialSection="reviews" />;
    }
    if (pathname === '/admin/subscribers') {
      return <AdminPage initialSection="subscribers" />;
    }
    if (pathname === '/admin/settings') {
      return <AdminPage initialSection="settings" />;
    }
    if (pathname === '/admin/integrations') {
      return <AdminPage initialSection="integrations" />;
    }

    return <HomePage />;
  };

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#171717]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      <Header />
      <main className="flex-1">{renderRoute()}</main>
      <Footer />
      <CartDrawer />

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 px-4 py-3 rounded-lg shadow-lg text-xs font-medium text-white transition-all ${
            toast.type === 'error' ? 'bg-red-700' : 'bg-[#171717]'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}

export default function App() {
  return (
    <StoreProvider>
      <StoreRouter />
    </StoreProvider>
  );
}
