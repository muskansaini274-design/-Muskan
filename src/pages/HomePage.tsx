import React, { useEffect, useState } from 'react';
import { ArrowRight, Check, ShieldCheck, Truck, RefreshCw } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { Product } from '../types/store';
import { ProductCard } from '../components/ProductCard';
import { QuickViewModal } from '../components/QuickViewModal';
import { ResilientImage } from '../components/ResilientImage';
import { SeoHead } from '../components/SeoHead';

const IMG = {
  hero: '/src/assets/images/hero_denim_campaign_1795845225631.jpg',
  black: '/src/assets/images/product_black_jeans_1795845225608.jpg',
  darkBlue: '/src/assets/images/product_darkblue_jeans_1795845226854.jpg',
  lightWash: '/src/assets/images/product_lightwash_jeans_1795845227013.jpg',
  baggy: '/src/assets/images/product_baggy_denim_1795845227419.jpg',
  craft: '/src/assets/images/editorial_craftsmanship_denim_1795845227935.jpg',
};

export function HomePage() {
  const { navigate, storeConfig, categories } = useStore();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'featured' | 'bestsellers' | 'new'>('featured');
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  useEffect(() => {
    apiFetch<Product[]>('/api/products')
      .then(setProducts)
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const displayedProducts = products
    .filter((p) => {
      if (activeTab === 'bestsellers') return p.isBestSeller;
      if (activeTab === 'new') return p.isNewArrival;
      return p.isFeatured;
    })
    .slice(0, 6);

  const washCollections = [
    {
      title: 'Black Jeans',
      subtitle: 'Sulphur-dyed jet black & charcoal',
      href: '/collections/black-jeans',
      image: IMG.black,
    },
    {
      title: 'Dark Blue Jeans',
      subtitle: 'Deep indigo straight & slim cuts',
      href: '/collections/blue-jeans',
      image: IMG.darkBlue,
    },
    {
      title: 'Light Wash Jeans',
      subtitle: 'Sun-faded everyday stonewash',
      href: '/collections/light-wash-jeans',
      image: IMG.lightWash,
    },
    {
      title: 'Baggy & Relaxed',
      subtitle: 'Structured wide-leg street silhouettes',
      href: '/shop?fit=Baggy+Fit',
      image: IMG.baggy,
    },
  ];

  return (
    <div>
      <SeoHead
        title="Vibe & Fit by Smridhi Fashions | Everyday Fits. Effortless Style."
        description="Shop men's black, dark blue, and light wash denim jeans online at Vibe & Fit by Smridhi Fashions. Tailored fits from Delhi delivered across India."
      />

      {/* Section 1: Editorial Campaign Hero */}
      <section className="relative bg-[#171717] text-white overflow-hidden">
        <div className="max-w-[1440px] mx-auto grid grid-cols-1 lg:grid-cols-12 items-stretch min-h-[540px] lg:min-h-[620px]">
          <div className="lg:col-span-5 px-6 sm:px-10 lg:px-14 py-14 lg:py-20 flex flex-col justify-center">
            <p className="text-xs font-medium uppercase tracking-[0.18em] text-[#D8C8B5]">
              {storeConfig.heroEyebrow}
            </p>
            <h1 className="font-display text-4xl sm:text-5xl font-bold tracking-tight leading-[1.08] mt-4 text-balance">
              {storeConfig.heroHeadline}
            </h1>
            <p className="mt-5 text-base text-neutral-300 leading-relaxed max-w-md">
              {storeConfig.heroSubtitle}
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => navigate('/shop')}
                className="inline-flex items-center gap-2 px-6 py-3 bg-white text-[#171717] text-sm font-semibold rounded-md hover:bg-[#D8C8B5] transition-colors whitespace-nowrap shrink-0"
              >
                {storeConfig.heroCtaLabel} <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => navigate('/size-guide')}
                className="inline-flex items-center gap-2 px-5 py-3 border border-neutral-600 text-white text-sm font-medium rounded-md hover:border-white transition-colors whitespace-nowrap shrink-0"
              >
                Find Your Fit
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 relative min-h-[340px] lg:min-h-full">
            <ResilientImage
              src={storeConfig.heroImageUrl || IMG.hero}
              alt={`${storeConfig.storeName} by ${storeConfig.brandName}`}
              fallbackLabel="Vibe & Fit Campaign"
              className="w-full h-full object-cover object-top"
            />
            <div className="hidden lg:block absolute inset-y-0 left-0 w-24 bg-gradient-to-r from-[#171717] to-transparent pointer-events-none" />
          </div>
        </div>
      </section>

      {/* Section 2: Shop by Wash & Silhouette */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-14">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#171717] tracking-tight">
              Shop by Wash &amp; Silhouette
            </h2>
            <p className="text-sm text-neutral-600 mt-1">
              Five signature fits across jet black, deep indigo, and enzyme stonewash denim.
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="text-sm font-medium text-[#243B5A] hover:text-[#171717] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            View All {categories.length || 10} Categories <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {washCollections.map((col) => (
            <a
              key={col.title}
              href={col.href}
              onClick={(e) => {
                e.preventDefault();
                navigate(col.href);
              }}
              className="group block border border-neutral-200 rounded-lg overflow-hidden bg-white hover:shadow-md transition-all"
            >
              <div className="aspect-[4/3] bg-[#F4F4F4] overflow-hidden">
                <ResilientImage
                  src={col.image}
                  alt={col.title}
                  fallbackLabel={col.title}
                  className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4 flex items-center justify-between gap-2">
                <div>
                  <h3 className="font-display text-base font-semibold text-[#171717]">{col.title}</h3>
                  <p className="text-xs text-neutral-500 mt-0.5">{col.subtitle}</p>
                </div>
                <ArrowRight className="w-4 h-4 text-neutral-400 group-hover:text-[#171717] shrink-0" />
              </div>
            </a>
          ))}
        </div>
      </section>

      {/* Section 3: Curated Product Showcase (Featured / Best Sellers / New Arrivals) */}
      <section className="bg-[#F4F4F4] py-16">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-5 mb-8">
            <div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#171717] tracking-tight">
                Curated Men&apos;s Denim
              </h2>
              <p className="text-sm text-neutral-600 mt-1">
                Waist sizes 28 to 38 in stock · Free shipping above ₹
                {storeConfig.freeShippingThresholdInr.toLocaleString('en-IN')}
              </p>
            </div>

            <div className="inline-flex items-center gap-1 p-1 bg-white border border-neutral-200 rounded-lg self-start">
              {[
                { key: 'featured', label: 'Featured' },
                { key: 'bestsellers', label: 'Best Sellers' },
                { key: 'new', label: 'New Arrivals' },
              ].map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key as typeof activeTab)}
                  className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    activeTab === tab.key
                      ? 'bg-[#171717] text-white'
                      : 'text-neutral-600 hover:text-[#171717]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {[1, 2, 3].map((n) => (
                <div key={n} className="bg-white rounded-lg h-80 animate-pulse border border-neutral-200" />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {displayedProducts.map((product) => (
                <ProductCard
                  key={product.id}
                  product={product}
                  onQuickView={setQuickViewProduct}
                />
              ))}
            </div>
          )}

          <div className="mt-10 text-center">
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="px-6 py-3 bg-[#171717] text-white text-sm font-medium rounded-md hover:bg-[#243B5A] transition-colors"
            >
              Explore Full Denim Catalog
            </button>
          </div>
        </div>
      </section>

      {/* Section 4: Brand Craftsmanship Story & Why Shop With Us */}
      <section className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
          <div className="lg:col-span-6 rounded-lg overflow-hidden bg-[#F4F4F4] min-h-[340px]">
            <ResilientImage
              src={storeConfig.storyImageUrl || IMG.craft}
              alt={`${storeConfig.brandName} atelier craftsmanship`}
              fallbackLabel="Smridhi Fashions Atelier"
              className="w-full h-full object-cover"
            />
          </div>

          <div className="lg:col-span-6 flex flex-col justify-center">
            <p className="text-xs font-medium uppercase tracking-[0.16em] text-[#243B5A]">
              {storeConfig.storyEyebrow}
            </p>
            <h2 className="font-display text-3xl font-bold text-[#171717] tracking-tight mt-2 text-balance">
              {storeConfig.storyHeading}
            </h2>
            <p className="mt-4 text-base text-neutral-600 leading-relaxed">
              {storeConfig.storyBody}
            </p>

            <div className="mt-8 grid grid-cols-1 sm:grid-cols-3 gap-6 pt-6 border-t border-neutral-200">
              <div>
                <Truck className="w-5 h-5 text-[#243B5A] mb-2" />
                <h3 className="text-sm font-semibold text-[#171717]">Pan-India Dispatch</h3>
                <p className="text-xs text-neutral-600 mt-1">
                  Free express shipping on orders ₹
                  {storeConfig.freeShippingThresholdInr.toLocaleString('en-IN')}+ with Cash on Delivery.
                </p>
              </div>
              <div>
                <RefreshCw className="w-5 h-5 text-[#243B5A] mb-2" />
                <h3 className="text-sm font-semibold text-[#171717]">7-Day Size Exchange</h3>
                <p className="text-xs text-neutral-600 mt-1">
                  Effortless doorstep pickup if you need a tighter or roomier waist.
                </p>
              </div>
              <div>
                <ShieldCheck className="w-5 h-5 text-[#243B5A] mb-2" />
                <h3 className="text-sm font-semibold text-[#171717]">Colour-Lock Tested</h3>
                <p className="text-xs text-neutral-600 mt-1">
                  Pre-shrunk and enzyme-washed to hold fit and shade past 40 washes.
                </p>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => navigate('/about')}
                className="px-5 py-2.5 bg-[#171717] text-white text-xs font-medium rounded-md hover:bg-[#243B5A] transition-colors"
              >
                Read Our Story
              </button>
              <button
                type="button"
                onClick={() => navigate('/contact')}
                className="px-5 py-2.5 border border-neutral-300 text-[#171717] text-xs font-medium rounded-md hover:border-[#171717] transition-colors"
              >
                Visit Delhi Studio
              </button>
            </div>
          </div>
        </div>

        {/* Testimonials Row */}
        <div className="mt-16 pt-12 border-t border-neutral-200">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#171717]">
                Worn Across India
              </h2>
              <p className="text-sm text-neutral-600 mt-1">
                Verified feedback from customers in Delhi NCR, Bengaluru, and Mumbai.
              </p>
            </div>
            <span className="text-xs font-mono text-neutral-500 tabular-nums">
              4.8 / 5.0 average rating · @smridhifashions
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              {
                quote:
                  'Switched from ₹4,000 mall denim to Vibe & Fit Jet Black Slim. After three months of weekly office wear, the black has barely faded and the waist still holds.',
                name: 'Rohan Malhotra',
                meta: 'Software Engineer · New Delhi · Waist 32',
              },
              {
                quote:
                  'Finding a clean wide-leg baggy jean in India that drapes properly over sneakers without costing a fortune used to be tough. Metro Slate Baggy nailed the leg opening.',
                name: 'Devansh Sharma',
                meta: 'Architecture Student · Gurugram · Waist 30',
              },
              {
                quote:
                  'Ordered two pairs of Deep Indigo Straight Fit via COD to Bengaluru. The 12.5 oz cotton feels sturdy yet breathable even in humid weather.',
                name: 'Arjun Nair',
                meta: 'Product Consultant · Bengaluru · Waist 34',
              },
            ].map((item) => (
              <div
                key={item.name}
                className="p-6 bg-[#F4F4F4] rounded-lg flex flex-col justify-between gap-4"
              >
                <p className="text-sm text-[#171717] leading-relaxed">&ldquo;{item.quote}&rdquo;</p>
                <div className="flex items-center gap-2 text-xs text-neutral-600 pt-3 border-t border-neutral-200/80">
                  <Check className="w-3.5 h-3.5 text-[#243B5A] shrink-0" />
                  <span className="font-semibold text-[#171717]">{item.name}</span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate">{item.meta}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      <QuickViewModal product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
    </div>
  );
}
