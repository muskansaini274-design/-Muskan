import React, { useState } from 'react';
import { Heart, Menu, Search, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export function Header() {
  const { navigate, pathname, cart, setCartOpen, user, wishlistIds, storeConfig } = useStore();
  const [bannerVisible, setBannerVisible] = useState(true);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const bagCount = cart?.items.reduce((sum, item) => sum + item.quantity, 0) ?? 0;

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    setSearchOpen(false);
    navigate(q ? `/shop?search=${encodeURIComponent(q)}` : '/shop');
  };

  const navLinks = [
    { label: 'Shop', href: '/shop' },
    { label: 'Black Jeans', href: '/collections/black-jeans' },
    { label: 'Blue Jeans', href: '/collections/blue-jeans' },
    { label: 'Size Guide', href: '/size-guide' },
    { label: 'Contact', href: '/contact' },
  ];

  return (
    <>
      {storeConfig.announcementEnabled && bannerVisible && (
        <div className="bg-[#171717] text-white text-xs py-2 px-4 flex items-center justify-center relative">
          <p className="text-center tracking-wide truncate pr-6">{storeConfig.announcementText}</p>
          <button
            type="button"
            onClick={() => setBannerVisible(false)}
            aria-label="Dismiss announcement"
            className="absolute right-3 p-1 text-white/70 hover:text-white transition-colors"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-neutral-200">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 h-16 flex items-center justify-between gap-4 lg:gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Open menu"
              className="md:hidden p-2 -ml-2 text-[#171717] hover:bg-[#F4F4F4] rounded-md"
            >
              <Menu className="w-5 h-5" />
            </button>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="font-display text-xl font-bold tracking-tight text-[#171717] whitespace-nowrap shrink-0"
            >
              {storeConfig.storeName}
            </a>
          </div>

          {/* Zone 2: 5 concise single-line nav links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-neutral-600">
            {navLinks.map((link) => {
              const active = pathname === link.href;
              return (
                <a
                  key={link.href}
                  href={link.href}
                  onClick={(e) => {
                    e.preventDefault();
                    navigate(link.href);
                  }}
                  className={`whitespace-nowrap shrink-0 py-1 transition-colors border-b-2 ${
                    active
                      ? 'text-[#171717] border-[#171717]'
                      : 'border-transparent hover:text-[#171717] hover:border-neutral-300'
                  }`}
                >
                  {link.label}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Functional Actions + Primary Bag CTA */}
          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen((v) => !v)}
              aria-label="Search jeans"
              className="p-2 text-[#171717] hover:bg-[#F4F4F4] rounded-md transition-colors"
            >
              <Search className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => navigate('/wishlist')}
              aria-label="Wishlist"
              className="relative p-2 text-[#171717] hover:bg-[#F4F4F4] rounded-md transition-colors hidden sm:inline-flex"
            >
              <Heart className="w-4 h-4" />
              {wishlistIds.length > 0 && (
                <span className="absolute top-1 right-1 text-[10px] font-mono font-semibold text-[#243B5A] tabular-nums">
                  {wishlistIds.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => navigate(user ? (user.role === 'admin' ? '/admin' : '/account') : '/login')}
              aria-label={user ? 'Account' : 'Sign in'}
              className="p-2 text-[#171717] hover:bg-[#F4F4F4] rounded-md transition-colors inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap shrink-0"
            >
              <UserIcon className="w-4 h-4" />
              <span className="hidden lg:inline">
                {user ? (user.role === 'admin' ? 'Admin' : user.name.split(' ')[0]) : 'Sign In'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2 bg-[#171717] text-white text-xs font-medium rounded-md hover:bg-[#243B5A] transition-colors whitespace-nowrap shrink-0"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>Bag</span>
              <span className="font-mono tabular-nums">({bagCount})</span>
            </button>
          </div>
        </div>

        {/* Inline Search Strip */}
        {searchOpen && (
          <div className="border-t border-neutral-200 bg-white px-4 sm:px-6 lg:px-10 py-3">
            <form onSubmit={handleSearchSubmit} className="max-w-2xl mx-auto flex items-center gap-3">
              <Search className="w-4 h-4 text-neutral-400 shrink-0" />
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search slim fit, jet black, indigo, baggy, stonewash..."
                className="w-full text-sm text-[#171717] placeholder:text-neutral-400 focus:outline-none py-1.5"
              />
              <button
                type="submit"
                className="px-4 py-1.5 text-xs font-medium bg-[#171717] text-white rounded-md hover:bg-[#243B5A] whitespace-nowrap shrink-0"
              >
                Search
              </button>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="p-1.5 text-neutral-500 hover:text-[#171717]"
              >
                <X className="w-4 h-4" />
              </button>
            </form>
          </div>
        )}
      </header>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <div className="relative w-72 max-w-[85vw] bg-white h-full flex flex-col justify-between p-6 shadow-xl z-10 overflow-y-auto">
            <div>
              <div className="flex items-center justify-between pb-4 border-b border-neutral-200">
                <span className="font-display text-lg font-bold tracking-tight">VIBE &amp; FIT</span>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close menu"
                  className="p-1.5 text-neutral-600"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
              <nav className="mt-6 flex flex-col gap-4">
                {[
                  { label: 'Shop All Jeans', href: '/shop' },
                  { label: 'Black Jeans', href: '/collections/black-jeans' },
                  { label: 'Dark Blue Jeans', href: '/collections/blue-jeans' },
                  { label: 'Light Wash Jeans', href: '/collections/light-wash-jeans' },
                  { label: 'New Arrivals', href: '/collections/new-arrivals' },
                  { label: 'Best Sellers', href: '/collections/best-sellers' },
                  { label: 'Size Guide', href: '/size-guide' },
                  { label: 'Track Order', href: '/track-order' },
                  { label: 'About Smridhi Fashions', href: '/about' },
                  { label: 'Contact Us', href: '/contact' },
                ].map((item) => (
                  <a
                    key={item.href}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      setMobileMenuOpen(false);
                      navigate(item.href);
                    }}
                    className="text-sm font-medium text-[#171717] py-1 hover:text-[#243B5A]"
                  >
                    {item.label}
                  </a>
                ))}
              </nav>
            </div>
            <div className="pt-6 border-t border-neutral-200 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate(user ? '/account' : '/login');
                }}
                className="w-full py-2.5 px-4 bg-[#171717] text-white text-xs font-medium rounded-md"
              >
                {user ? `Account (${user.name})` : 'Sign In / Register'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  navigate('/admin');
                }}
                className="w-full py-2.5 px-4 border border-neutral-300 text-[#171717] text-xs font-medium rounded-md"
              >
                Admin Console
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
