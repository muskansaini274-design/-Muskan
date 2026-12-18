import React, { useState } from 'react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';

export function Footer() {
  const { navigate, showToast, storeConfig } = useStore();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) return;
    setSubmitting(true);
    try {
      const res = await apiFetch<{ message: string }>('/api/newsletter', {
        method: 'POST',
        body: JSON.stringify({ email }),
      });
      setEmail('');
      showToast(res.message);
    } catch (err: any) {
      showToast(err.message || 'Unable to subscribe.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const linkClass = 'text-sm text-neutral-400 hover:text-white transition-colors text-left';

  return (
    <footer className="bg-[#171717] text-white border-t border-neutral-800">
      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-10">
        <div>
          <h3 className="font-display text-lg font-bold tracking-tight">{storeConfig.storeName}</h3>
          <p className="text-xs text-[#D8C8B5] mt-1">
            by {storeConfig.brandName} · {storeConfig.tagline}
          </p>
          <p className="text-sm text-neutral-400 mt-4 leading-relaxed">
            Tailored men&apos;s denim jeans crafted in Delhi for modern Indian wardrobes. Comfort stretch, honest pricing, and lasting washes.
          </p>
          <form onSubmit={handleSubscribe} className="mt-5 flex gap-2">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Your email for drops & 10% off"
              className="w-full px-3 py-2 text-xs bg-neutral-900 border border-neutral-700 rounded-md text-white placeholder:text-neutral-500 focus:outline-none focus:border-[#D8C8B5]"
            />
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 text-xs font-medium bg-white text-[#171717] rounded-md hover:bg-[#D8C8B5] transition-colors whitespace-nowrap shrink-0"
            >
              {submitting ? 'Joining...' : 'Join'}
            </button>
          </form>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-4">
            Shop Denim
          </h4>
          <ul className="space-y-2.5">
            {[
              { label: 'All Men\'s Jeans', href: '/shop' },
              { label: 'Black Jeans', href: '/collections/black-jeans' },
              { label: 'Dark Blue Jeans', href: '/collections/blue-jeans' },
              { label: 'Light Wash Jeans', href: '/collections/light-wash-jeans' },
              { label: 'New Arrivals', href: '/collections/new-arrivals' },
              { label: 'Best Sellers', href: '/collections/best-sellers' },
            ].map((item) => (
              <li key={item.href}>
                <button type="button" onClick={() => navigate(item.href)} className={linkClass}>
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-4">
            Support &amp; Policies
          </h4>
          <ul className="space-y-2.5">
            {[
              { label: 'Track Your Order', href: '/track-order' },
              { label: 'Denim Size Guide', href: '/size-guide' },
              { label: 'FAQs', href: '/faqs' },
              { label: 'Shipping Policy', href: '/shipping-policy' },
              { label: 'Returns & Exchanges', href: '/return-policy' },
              { label: 'Privacy Policy', href: '/privacy-policy' },
              { label: 'Terms & Conditions', href: '/terms' },
              { label: 'Admin Console', href: '/admin' },
            ].map((item) => (
              <li key={item.href}>
                <button type="button" onClick={() => navigate(item.href)} className={linkClass}>
                  {item.label}
                </button>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-semibold uppercase tracking-wider text-neutral-300 mb-4">
            {storeConfig.brandName} Studio
          </h4>
          <div className="space-y-3 text-sm text-neutral-400">
            <p className="leading-relaxed">{storeConfig.contactAddress}</p>
            <p>
              <a
                href={`tel:${storeConfig.contactPhone.replace(/\s+/g, '')}`}
                className="hover:text-white transition-colors tabular-nums"
              >
                {storeConfig.contactPhone}
              </a>
            </p>
            <p>
              <a href={`mailto:${storeConfig.contactEmail}`} className="hover:text-white transition-colors">
                {storeConfig.contactEmail}
              </a>
            </p>
            <div className="pt-2 flex flex-wrap gap-3">
              <a
                href={`https://wa.me/${storeConfig.whatsappNumber}?text=Hi%20${encodeURIComponent(storeConfig.brandName)}%2C%20I%20have%20a%20question%20about%20jeans.`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-3 py-1.5 text-xs font-medium bg-neutral-800 text-white rounded-md hover:bg-[#243B5A] transition-colors"
              >
                WhatsApp Support
              </a>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="inline-flex items-center px-3 py-1.5 text-xs font-medium border border-neutral-700 text-neutral-200 rounded-md hover:border-white transition-colors"
              >
                Store Directions
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="border-t border-neutral-800 py-5 px-4 sm:px-6 lg:px-10">
        <div className="max-w-[1440px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500">
          <p>© {new Date().getFullYear()} Smridhi Fashions. All rights reserved.</p>
          <p>Vibe &amp; Fit · Men&apos;s Denim Atelier, Tank Road, Delhi</p>
        </div>
      </div>
    </footer>
  );
}
