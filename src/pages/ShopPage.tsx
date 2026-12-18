import React, { useEffect, useMemo, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { apiFetch } from '../lib/api';
import { Product } from '../types/store';
import { ProductCard } from '../components/ProductCard';
import { QuickViewModal } from '../components/QuickViewModal';
import { SeoHead } from '../components/SeoHead';

interface ShopPageProps {
  collectionSlug?: string;
  pageTitle?: string;
  pageDescription?: string;
}

const FIT_OPTIONS = ['Slim Fit', 'Straight Fit', 'Regular Fit', 'Relaxed Fit', 'Baggy Fit'];
const WASH_OPTIONS = ['Black', 'Dark Blue', 'Light Wash'];
const SIZE_OPTIONS = ['28', '30', '32', '34', '36', '38'];

export function ShopPage({ collectionSlug, pageTitle, pageDescription }: ShopPageProps) {
  const { search, categories, sizes } = useStore();
  const params = useMemo(() => new URLSearchParams(search), [search]);

  const [categoryFilter, setCategoryFilter] = useState<string>(
    collectionSlug || params.get('category') || 'all'
  );
  const [fitFilter, setFitFilter] = useState<string>(params.get('fit') || '');
  const [washFilter, setWashFilter] = useState<string>(params.get('wash') || '');
  const [sizeFilter, setSizeFilter] = useState<string>(params.get('size') || '');
  const [maxPrice, setMaxPrice] = useState<string>(params.get('maxPrice') || '');
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>(params.get('search') || '');
  const [sort, setSort] = useState<string>(params.get('sort') || 'featured');

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState<boolean>(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);

  useEffect(() => {
    setCategoryFilter(collectionSlug || params.get('category') || 'all');
    setFitFilter(params.get('fit') || '');
    setSearchQuery(params.get('search') || '');
  }, [collectionSlug, params]);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams();
    if (categoryFilter && categoryFilter !== 'all') qs.set('category', categoryFilter);
    if (fitFilter) qs.set('fit', fitFilter);
    if (washFilter) qs.set('wash', washFilter);
    if (sizeFilter) qs.set('size', sizeFilter);
    if (maxPrice) qs.set('maxPrice', maxPrice);
    if (inStockOnly) qs.set('inStock', 'true');
    if (searchQuery.trim()) qs.set('search', searchQuery.trim());
    if (sort) qs.set('sort', sort);

    apiFetch<Product[]>(`/api/products?${qs.toString()}`)
      .then(setProducts)
      .catch(() => setProducts([]))
      .finally(() => setLoading(false));
  }, [categoryFilter, fitFilter, washFilter, sizeFilter, maxPrice, inStockOnly, searchQuery, sort]);

  const clearFilters = () => {
    setCategoryFilter(collectionSlug || 'all');
    setFitFilter('');
    setWashFilter('');
    setSizeFilter('');
    setMaxPrice('');
    setInStockOnly(false);
    setSearchQuery('');
    setSort('featured');
  };

  const title = pageTitle || 'Shop All Men\'s Denim Jeans';
  const description =
    pageDescription ||
    'Browse men\'s slim, straight, regular, relaxed, and baggy denim jeans by Vibe & Fit by Smridhi Fashions.';

  const FilterPanel = (
    <div className="space-y-6">
      <div>
        <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2">
          Search
        </label>
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search fit, wash, SKU..."
          className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md focus:outline-none focus:border-[#171717]"
        />
      </div>

      {!collectionSlug && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2.5">
            Category
          </p>
          <div className="space-y-1.5">
            <button
              type="button"
              onClick={() => setCategoryFilter('all')}
              className={`block w-full text-left text-sm py-1 ${
                categoryFilter === 'all' ? 'font-semibold text-[#171717]' : 'text-neutral-600 hover:text-[#171717]'
              }`}
            >
              All Men&apos;s Jeans
            </button>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategoryFilter(cat.slug)}
                className={`block w-full text-left text-sm py-1 ${
                  categoryFilter === cat.slug
                    ? 'font-semibold text-[#171717]'
                    : 'text-neutral-600 hover:text-[#171717]'
                }`}
              >
                {cat.name}
              </button>
            ))}
          </div>
        </div>
      )}

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2.5">
          Fit
        </p>
        <div className="flex flex-wrap gap-1.5">
          {FIT_OPTIONS.map((fit) => (
            <button
              key={fit}
              type="button"
              onClick={() => setFitFilter(fitFilter === fit ? '' : fit)}
              className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${
                fitFilter === fit
                  ? 'bg-[#171717] text-white border-[#171717]'
                  : 'border-neutral-300 text-neutral-700 hover:border-[#171717]'
              }`}
            >
              {fit}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2.5">
          Denim Wash
        </p>
        <div className="flex flex-wrap gap-1.5">
          {WASH_OPTIONS.map((w) => (
            <button
              key={w}
              type="button"
              onClick={() => setWashFilter(washFilter === w ? '' : w)}
              className={`px-3 py-1.5 text-xs rounded-md border transition-colors ${
                washFilter === w
                  ? 'bg-[#243B5A] text-white border-[#243B5A]'
                  : 'border-neutral-300 text-neutral-700 hover:border-[#171717]'
              }`}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2.5">
          Waist Size
        </p>
        <div className="grid grid-cols-3 gap-1.5">
          {(sizes.length > 0 ? sizes.map((s) => s.label) : SIZE_OPTIONS).map((sz) => (
            <button
              key={sz}
              type="button"
              onClick={() => setSizeFilter(sizeFilter === sz ? '' : sz)}
              className={`py-1.5 text-xs font-mono tabular-nums rounded-md border transition-colors ${
                sizeFilter === sz
                  ? 'bg-[#171717] text-white border-[#171717]'
                  : 'border-neutral-300 text-neutral-700 hover:border-[#171717]'
              }`}
            >
              {sz}
            </button>
          ))}
        </div>
      </div>

      <div>
        <p className="text-xs font-semibold uppercase tracking-wider text-neutral-500 mb-2.5">
          Price Ceiling
        </p>
        <select
          value={maxPrice}
          onChange={(e) => setMaxPrice(e.target.value)}
          className="w-full px-3 py-2 text-sm border border-neutral-300 rounded-md bg-white focus:outline-none focus:border-[#171717]"
        >
          <option value="">All Prices</option>
          <option value="1600">Under ₹1,600</option>
          <option value="1900">Under ₹1,900</option>
          <option value="2200">Under ₹2,200</option>
        </select>
      </div>

      <label className="flex items-center gap-2.5 text-sm text-[#171717] cursor-pointer">
        <input
          type="checkbox"
          checked={inStockOnly}
          onChange={(e) => setInStockOnly(e.target.checked)}
          className="rounded border-neutral-300 text-[#171717] focus:ring-[#171717]"
        />
        <span>In-stock items only</span>
      </label>

      <button
        type="button"
        onClick={clearFilters}
        className="w-full py-2 text-xs font-medium border border-neutral-300 rounded-md text-neutral-700 hover:border-[#171717]"
      >
        Reset All Filters
      </button>
    </div>
  );

  return (
    <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-10 py-10">
      <SeoHead title={`${title} | Vibe & Fit by Smridhi Fashions`} description={description} />

      <div className="pb-8 border-b border-neutral-200 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-bold text-[#171717] tracking-tight">
            {title}
          </h1>
          <p className="text-sm text-neutral-600 mt-2 max-w-2xl">{description}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen(true)}
            className="lg:hidden inline-flex items-center gap-2 px-4 py-2 text-xs font-medium border border-neutral-300 rounded-md"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" /> Filters
          </button>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            aria-label="Sort products"
            className="px-3 py-2 text-xs font-medium border border-neutral-300 rounded-md bg-white focus:outline-none focus:border-[#171717]"
          >
            <option value="featured">Sort: Featured</option>
            <option value="newest">Sort: Newest</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
          </select>
        </div>
      </div>

      <div className="mt-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
        <aside className="hidden lg:block lg:col-span-3 pr-4 border-r border-neutral-100">
          {FilterPanel}
        </aside>

        <div className="lg:col-span-9">
          <div className="mb-4 text-xs text-neutral-500 tabular-nums">
            Showing {products.length} {products.length === 1 ? 'pair' : 'pairs'}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <div key={n} className="h-80 bg-[#F4F4F4] rounded-lg animate-pulse" />
              ))}
            </div>
          ) : products.length === 0 ? (
            <div className="py-16 text-center bg-[#F4F4F4] rounded-lg px-6">
              <p className="font-display text-lg font-semibold text-[#171717]">
                No jeans match those exact filters
              </p>
              <p className="text-sm text-neutral-600 mt-1">
                Try clearing one of your fit, wash, or size filters to see more styles.
              </p>
              <button
                type="button"
                onClick={clearFilters}
                className="mt-5 px-5 py-2.5 bg-[#171717] text-white text-xs font-medium rounded-md"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-6">
              {products.map((p) => (
                <ProductCard key={p.id} product={p} onQuickView={setQuickViewProduct} />
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Mobile Filter Drawer */}
      {mobileFiltersOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/40"
            onClick={() => setMobileFiltersOpen(false)}
          />
          <div className="relative z-10 w-80 max-w-[85vw] bg-white h-full p-6 overflow-y-auto shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-neutral-200 mb-5">
              <h2 className="font-display font-semibold text-base">Filter Denim</h2>
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="p-1.5 text-neutral-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            {FilterPanel}
          </div>
        </div>
      )}

      <QuickViewModal product={quickViewProduct} onClose={() => setQuickViewProduct(null)} />
    </div>
  );
}
