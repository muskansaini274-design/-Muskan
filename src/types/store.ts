export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string | null;
  imageUrl: string | null;
  sortOrder: number;
}

export interface ProductSize {
  id: number;
  label: string;
  waistInches: string;
  inseamInches: string;
  hipInches: string;
  sortOrder: number;
}

export interface ProductImage {
  id: number;
  productId: number;
  imageUrl: string;
  altText: string;
  isPrimary: boolean;
  sortOrder: number;
}

export interface ProductVariant {
  id: number;
  productId: number;
  sizeId: number;
  sizeLabel: string;
  colorName: string;
  colorHex: string;
  sku: string;
  priceAdjustmentInr: number;
  stockQty: number;
}

export interface ProductReview {
  id: number;
  productId: number;
  userId: number | null;
  authorName: string;
  rating: number;
  title: string;
  comment: string;
  verifiedPurchase: boolean;
  createdAt: string;
}

export interface Product {
  id: number;
  title: string;
  slug: string;
  sku: string;
  description: string;
  fitType: string;
  washColor: string;
  fabricDetails: string;
  careInstructions: string;
  priceInr: number;
  discountPercent: number;
  sellingPriceInr: number;
  isFeatured: boolean;
  isBestSeller: boolean;
  isNewArrival: boolean;
  isPublished: boolean;
  categoryId: number | null;
  category: Category | null;
  images: ProductImage[];
  variants: ProductVariant[];
  totalStock: number;
  avgRating: number;
  reviewCount: number;
  reviews?: ProductReview[];
  relatedProducts?: Product[];
}

export interface CartItem {
  id: number;
  productId: number;
  slug: string;
  title: string;
  fitType: string;
  variantId: number;
  sizeLabel: string;
  colorName: string;
  colorHex: string;
  imageUrl: string;
  unitPriceInr: number;
  mrpInr: number;
  quantity: number;
  lineTotalInr: number;
  stockQty: number;
}

export interface Cart {
  id: number;
  sessionId: string | null;
  couponCode: string | null;
  items: CartItem[];
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  totalInr: number;
  freeShippingThresholdInr: number;
}

export interface User {
  id: number;
  uid: string;
  email: string;
  name: string;
  phone: string | null;
  role: 'customer' | 'admin' | string;
}

export interface Address {
  id: number;
  userId: number;
  fullName: string;
  phone: string;
  addressLine1: string;
  addressLine2: string | null;
  city: string;
  state: string;
  pincode: string;
  isDefault: boolean;
}

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number | null;
  variantId: number | null;
  productTitle: string;
  sizeLabel: string;
  colorName: string;
  unitPriceInr: number;
  quantity: number;
  lineTotalInr: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number | null;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress: string;
  shippingCity: string;
  shippingState: string;
  shippingPincode: string;
  subtotalInr: number;
  discountInr: number;
  shippingInr: number;
  totalInr: number;
  couponCode: string | null;
  paymentMethod: string;
  paymentStatus: string;
  orderStatus: string;
  trackingNumber: string | null;
  courierName: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
  items?: OrderItem[];
}

export interface Coupon {
  id: number;
  code: string;
  description: string | null;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderInr: number;
  maxUses: number | null;
  usedCount: number;
  expiresAt: string | null;
  isActive: boolean;
}
