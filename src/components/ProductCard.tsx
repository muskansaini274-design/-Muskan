import React from 'react';
import { Eye, Heart } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../lib/api';
import { Product } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface ProductCardProps {
  product: Product;
  onQuickView?: (product: Product) => void;
}

export function ProductCard({ product, onQuickView }: ProductCardProps) {
  const { navigate, wishlistIds, toggleWishlist } = useStore();
  const isSaved = wishlistIds.includes(product.id);
  const primaryImage = product.images[0]?.imageUrl;

  const statusText =
    product.totalStock <= 0
      ? 'Out of Stock'
      : product.isBestSeller
        ? 'Best Seller'
        : product.isNewArrival
          ? 'New Arrival'
          : null;

  return (
    <article className="group flex flex-col bg-white border border-neutral-200/80 rounded-lg overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md">
      <div className="relative aspect-[4/3] bg-[#F4F4F4] overflow-hidden">
        <a
          href={`/product/${product.slug}`}
          onClick={(e) => {
            e.preventDefault();
            navigate(`/product/${product.slug}`);
          }}
          className="block w-full h-full"
        >
          <ResilientImage
            src={primaryImage}
            alt={product.title}
            fallbackLabel={product.title}
            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </a>

        <div className="absolute top-3 right-3 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={isSaved ? 'Remove from wishlist' : 'Save to wishlist'}
            className={`p-2 rounded-md bg-white/95 border border-neutral-200 transition-colors ${
              isSaved ? 'text-red-600' : 'text-[#171717] hover:text-[#243B5A]'
            }`}
          >
            <Heart className={`w-4 h-4 ${isSaved ? 'fill-current' : ''}`} />
          </button>
          {onQuickView && (
            <button
              type="button"
              onClick={() => onQuickView(product)}
              aria-label="Quick view"
              className="p-2 rounded-md bg-white/95 border border-neutral-200 text-[#171717] hover:text-[#243B5A] transition-colors"
            >
              <Eye className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="p-4 flex flex-col flex-1 justify-between gap-3">
        <div>
          <div className="flex items-center gap-1.5 text-xs text-neutral-500 truncate">
            <span>{product.fitType}</span>
            <span aria-hidden="true">·</span>
            <span>{product.washColor}</span>
            {statusText && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-[#243B5A] font-medium">{statusText}</span>
              </>
            )}
          </div>

          <a
            href={`/product/${product.slug}`}
            onClick={(e) => {
              e.preventDefault();
              navigate(`/product/${product.slug}`);
            }}
            className="mt-1.5 block text-[15px] font-semibold text-[#171717] leading-snug hover:text-[#243B5A] transition-colors line-clamp-2"
          >
            {product.title}
          </a>
        </div>

        <div className="flex items-baseline justify-between gap-2 pt-1 border-t border-neutral-100">
          <div className="flex items-baseline gap-2 tabular-nums">
            <span className="text-sm font-semibold text-[#171717]">
              {formatInr(product.sellingPriceInr)}
            </span>
            {product.discountPercent > 0 && (
              <>
                <span className="text-xs text-neutral-400 line-through">
                  {formatInr(product.priceInr)}
                </span>
                <span className="text-xs font-medium text-[#243B5A]">
                  {product.discountPercent}% off
                </span>
              </>
            )}
          </div>

          <button
            type="button"
            onClick={() =>
              onQuickView ? onQuickView(product) : navigate(`/product/${product.slug}`)
            }
            className="text-xs font-medium text-[#171717] hover:text-[#243B5A] underline underline-offset-4 whitespace-nowrap shrink-0"
          >
            Select Size
          </button>
        </div>
      </div>
    </article>
  );
}
