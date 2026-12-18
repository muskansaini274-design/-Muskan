export interface StorefrontConfig {
  storeName: string;
  brandName: string;
  tagline: string;
  announcementEnabled: boolean;
  announcementText: string;
  heroEyebrow: string;
  heroHeadline: string;
  heroSubtitle: string;
  heroCtaLabel: string;
  heroImageUrl: string;
  storyEyebrow: string;
  storyHeading: string;
  storyBody: string;
  storyImageUrl: string;
  contactAddress: string;
  contactPhone: string;
  whatsappNumber: string;
  contactEmail: string;
  businessHours: string;
  freeShippingThresholdInr: number;
  standardShippingInr: number;
  shippingPolicyNote: string;
  returnPolicyNote: string;
  // Operational integration preferences (non-secret; API keys stay in server env)
  tokenTtlDays: number;
  enableOnlinePayments: boolean;
  enableCod: boolean;
  shiprocketEnabled: boolean;
  shiprocketPickupLocation: string;
  shiprocketOriginPincode: string;
  shiprocketWeightKg: number;
  shiprocketLengthCm: number;
  shiprocketBreadthCm: number;
  shiprocketHeightCm: number;
}

export const DEFAULT_STOREFRONT_CONFIG: StorefrontConfig = {
  storeName: 'VIBE & FIT',
  brandName: 'Smridhi Fashions',
  tagline: 'Everyday Fits. Effortless Style.',
  announcementEnabled: true,
  announcementText: 'Free Pan-India Delivery Above ₹1,499 · Code VIBE10 for 10% Off',
  heroEyebrow: "Smridhi Fashions · Men's Denim",
  heroHeadline: 'Everyday Fits. Effortless Style.',
  heroSubtitle:
    'Tailored in Tank Road, Delhi from 11.75–13.5 oz breathable cotton denim. Built for crisp daily silhouettes across Slim, Straight, Regular, Relaxed, and Baggy fits.',
  heroCtaLabel: 'Shop All Jeans',
  heroImageUrl: '/src/assets/images/hero_denim_campaign_1795845225631.jpg',
  storyEyebrow: 'From Tank Road, Delhi',
  storyHeading: 'Honest Denim Craft Without Retail Markups',
  storyBody:
    'Smridhi Fashions cuts, washes, and finishes every pair in-house at our Dev Nagar studio in Delhi. By selling directly through Vibe & Fit, we deliver heavyweight twill, reinforced bar-tack stitching, and colour-locked black and indigo dyes at accessible everyday pricing.',
  storyImageUrl: '/src/assets/images/editorial_craftsmanship_denim_1795845227935.jpg',
  contactAddress: '6180, Block No. 1, Gali No. 3, Dev Nagar, Tank Road, Delhi, India',
  contactPhone: '+91 9313739650',
  whatsappNumber: '919313739650',
  contactEmail: 'admin@smridhifashions.in',
  businessHours: 'Monday – Saturday: 10:00 AM – 7:30 PM IST · Sunday: Closed (Online open 24/7)',
  freeShippingThresholdInr: 1499,
  standardShippingInr: 99,
  shippingPolicyNote:
    'All orders placed before 2:00 PM IST Monday–Saturday are dispatched the same business day from our Tank Road, Delhi fulfillment center.',
  returnPolicyNote:
    'Smridhi Fashions offers a hassle-free 7-day return and size exchange window from the date of delivery for unworn, unwashed pairs with tags intact.',
  tokenTtlDays: 7,
  enableOnlinePayments: true,
  enableCod: true,
  shiprocketEnabled: true,
  shiprocketPickupLocation: 'Tank Road Studio',
  shiprocketOriginPincode: '110005',
  shiprocketWeightKg: 0.65,
  shiprocketLengthCm: 34,
  shiprocketBreadthCm: 26,
  shiprocketHeightCm: 6,
};

export function mergeStorefrontConfig(raw: unknown): StorefrontConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_STOREFRONT_CONFIG };
  }
  const obj = raw as Partial<StorefrontConfig>;
  return {
    ...DEFAULT_STOREFRONT_CONFIG,
    ...obj,
    announcementEnabled:
      typeof obj.announcementEnabled === 'boolean'
        ? obj.announcementEnabled
        : DEFAULT_STOREFRONT_CONFIG.announcementEnabled,
    freeShippingThresholdInr:
      typeof obj.freeShippingThresholdInr === 'number' && obj.freeShippingThresholdInr >= 0
        ? Math.round(obj.freeShippingThresholdInr)
        : DEFAULT_STOREFRONT_CONFIG.freeShippingThresholdInr,
    standardShippingInr:
      typeof obj.standardShippingInr === 'number' && obj.standardShippingInr >= 0
        ? Math.round(obj.standardShippingInr)
        : DEFAULT_STOREFRONT_CONFIG.standardShippingInr,
    tokenTtlDays:
      typeof obj.tokenTtlDays === 'number' && obj.tokenTtlDays >= 1 && obj.tokenTtlDays <= 90
        ? Math.round(obj.tokenTtlDays)
        : DEFAULT_STOREFRONT_CONFIG.tokenTtlDays,
    enableOnlinePayments:
      typeof obj.enableOnlinePayments === 'boolean'
        ? obj.enableOnlinePayments
        : DEFAULT_STOREFRONT_CONFIG.enableOnlinePayments,
    enableCod:
      typeof obj.enableCod === 'boolean' ? obj.enableCod : DEFAULT_STOREFRONT_CONFIG.enableCod,
    shiprocketEnabled:
      typeof obj.shiprocketEnabled === 'boolean'
        ? obj.shiprocketEnabled
        : DEFAULT_STOREFRONT_CONFIG.shiprocketEnabled,
    shiprocketWeightKg:
      typeof obj.shiprocketWeightKg === 'number' && obj.shiprocketWeightKg > 0
        ? Number(obj.shiprocketWeightKg.toFixed(2))
        : DEFAULT_STOREFRONT_CONFIG.shiprocketWeightKg,
    shiprocketLengthCm:
      typeof obj.shiprocketLengthCm === 'number' && obj.shiprocketLengthCm > 0
        ? Math.round(obj.shiprocketLengthCm)
        : DEFAULT_STOREFRONT_CONFIG.shiprocketLengthCm,
    shiprocketBreadthCm:
      typeof obj.shiprocketBreadthCm === 'number' && obj.shiprocketBreadthCm > 0
        ? Math.round(obj.shiprocketBreadthCm)
        : DEFAULT_STOREFRONT_CONFIG.shiprocketBreadthCm,
    shiprocketHeightCm:
      typeof obj.shiprocketHeightCm === 'number' && obj.shiprocketHeightCm > 0
        ? Math.round(obj.shiprocketHeightCm)
        : DEFAULT_STOREFRONT_CONFIG.shiprocketHeightCm,
  };
}
