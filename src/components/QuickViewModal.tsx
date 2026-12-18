import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatInr } from '../lib/api';
import { Product } from '../types/store';
import { ResilientImage } from './ResilientImage';

interface QuickViewModalProps {
  product: Product | null;
  onClose: () => void;
}

export function QuickViewModal({ product, onClose }: QuickViewModalProps) {
  const { addToCart, navigate, showToast } = useStore();

  const colors = useMemo(() => {
    if (!product) return [];
    const seen = new Set<string>();
    return product.variants.filter((v) => {
      if (seen.has(v.colorName)) return false;
      seen.add(v.colorName);
      return true;
    });
  }, [product]);

  const [selectedColor, setSelectedColor] = useState<string>('');
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [busy, setBusy] = useState(false);

  if (!product) return null;

  const activeColor = selectedColor || colors[0]?.colorName || '';
  const sizeOptions = product.variants.filter((v) => v.colorName === activeColor);
  const activeVariant =
    sizeOptions.find((v) => v.sizeLabel === selectedSize) ||
    sizeOptions.find((v) => v.stockQty > 0) ||
    sizeOptions[0];

  const handleAdd = async () => {
    if (!activeVariant || activeVariant.stockQty <= 0) {
      showToast('This size is currently out of stock.', 'error');
      return;
    }
    setBusy(true);
    try {
      await addToCart(product.id, activeVariant.id, 1, true);
      onClose();
    } catch (err: any) {
      showToast(err.message || 'Unable to add item.', 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/50" onClick={onClose} />
      <div className="relative z-10 bg-white rounded-xl max-w-3xl w-full overflow-hidden shadow-2xl grid grid-cols-1 md:grid-cols-2">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close quick view"
          className="absolute top-3 right-3 z-20 p-2 bg-white/90 rounded-md text-neutral-600 hover:text-[#171717]"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="aspect-[4/3] md:aspect-auto bg-[#F4F4F4]">
          <ResilientImage
            src={product.images[0]?.imageUrl}
            alt={product.title}
            fallbackLabel={product.title}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="p-6 flex flex-col justify-between gap-5">
          <div>
            <p className="text-xs text-neutral-500">
              {product.fitType} · {product.washColor}
            </p>
            <h3 className="font-display text-xl font-semibold text-[#171717] mt-1">
              {product.title}
            </h3>

            <div className="mt-3 flex items-baseline gap-2.5 tabular-nums">
              <span className="text-lg font-semibold text-[#171717]">
                {formatInr(product.sellingPriceInr)}
              </span>
              {product.discountPercent > 0 && (
                <>
                  <span className="text-sm text-neutral-400 line-through">
                    {formatInr(product.priceInr)}
                  </span>
                  <span className="text-xs font-medium text-[#243B5A]">
                    {product.discountPercent}% off
                  </span>
                </>
              )}
            </div>

            <p className="mt-3 text-sm text-neutral-600 line-clamp-3 leading-relaxed">
              {product.description}
            </p>

            {/* Color Selector */}
            {colors.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-medium text-[#171717] mb-2">
                  Wash: <span className="text-neutral-500">{activeColor}</span>
                </p>
                <div className="flex gap-2">
                  {colors.map((c) => (
                    <button
                      key={c.colorName}
                      type="button"
                      onClick={() => setSelectedColor(c.colorName)}
                      aria-label={c.colorName}
                      className={`w-7 h-7 rounded-full border-2 transition-transform ${
                        activeColor === c.colorName
                          ? 'border-[#171717] scale-110'
                          : 'border-neutral-300'
                      }`}
                      style={{ backgroundColor: c.colorHex }}
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Size Selector */}
            <div className="mt-5">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-medium text-[#171717]">Waist Size</span>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate('/size-guide');
                  }}
                  className="text-xs text-[#243B5A] underline underline-offset-2"
                >
                  Size Guide
                </button>
              </div>
              <div className="grid grid-cols-6 gap-2">
                {sizeOptions.map((v) => {
                  const selected = activeVariant?.id === v.id;
                  const out = v.stockQty <= 0;
                  return (
                    <button
                      key={v.id}
                      type="button"
                      disabled={out}
                      onClick={() => setSelectedSize(v.sizeLabel)}
                      className={`py-2 text-xs font-mono tabular-nums rounded-md border transition-colors ${
                        out
                          ? 'border-neutral-200 text-neutral-300 line-through cursor-not-allowed'
                          : selected
                            ? 'bg-[#171717] text-white border-[#171717]'
                            : 'border-neutral-300 text-[#171717] hover:border-[#171717]'
                      }`}
                    >
                      {v.sizeLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="space-y-2.5 pt-2">
            <button
              type="button"
              disabled={busy || !activeVariant || activeVariant.stockQty <= 0}
              onClick={handleAdd}
              className="w-full py-3 px-4 bg-[#171717] text-white text-sm font-medium rounded-md hover:bg-[#243B5A] transition-colors disabled:opacity-50"
            >
              {busy ? 'Adding...' : 'Add to Shopping Bag'}
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate(`/product/${product.slug}`);
              }}
              className="w-full py-2.5 px-4 border border-neutral-300 text-[#171717] text-xs font-medium rounded-md hover:border-[#171717] transition-colors"
            >
              View Full Product Details
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
