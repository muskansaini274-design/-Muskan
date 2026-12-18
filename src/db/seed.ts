import { count, eq } from 'drizzle-orm';
import { db } from './index.ts';
import {
  categories,
  coupons,
  inventory,
  orderItems,
  orders,
  payments,
  productImages,
  productSizes,
  productVariants,
  products,
  reviews,
  users,
} from './schema.ts';

const IMG = {
  hero: '/src/assets/images/hero_denim_campaign_1795845225631.jpg',
  black: '/src/assets/images/product_black_jeans_1795845225608.jpg',
  darkBlue: '/src/assets/images/product_darkblue_jeans_1795845226854.jpg',
  lightWash: '/src/assets/images/product_lightwash_jeans_1795845227013.jpg',
  baggy: '/src/assets/images/product_baggy_denim_1795845227419.jpg',
  craft: '/src/assets/images/editorial_craftsmanship_denim_1795845227935.jpg',
};

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      console.error('Database seed warning:', err);
    });
  }
  return seedPromise;
}

async function runSeed() {
  const existingProducts = await db.select({ value: count() }).from(products);
  if ((existingProducts[0]?.value ?? 0) > 0) {
    return;
  }

  console.log('Seeding Vibe & Fit by Smridhi Fashions catalog...');

  // 1. Seed Categories (all 10 brand categories)
  const categoryData = [
    { name: 'Black Jeans', slug: 'black-jeans', description: 'Sharp jet-black and charcoal denim crafted for versatile day-to-night wear.', imageUrl: IMG.black, sortOrder: 1 },
    { name: 'Dark Blue Jeans', slug: 'blue-jeans', description: 'Deep indigo and raw-rinse denim engineered for crisp structure and rich fading.', imageUrl: IMG.darkBlue, sortOrder: 2 },
    { name: 'Light Wash Jeans', slug: 'light-wash-jeans', description: 'Sun-faded ice blue and stonewashed denim for effortless weekend comfort.', imageUrl: IMG.lightWash, sortOrder: 3 },
    { name: 'Regular Fit Jeans', slug: 'regular-fit-jeans', description: 'Classic straight-through-the-hip silhouette with timeless everyday proportions.', imageUrl: IMG.darkBlue, sortOrder: 4 },
    { name: 'Slim Fit Jeans', slug: 'slim-fit-jeans', description: 'Clean tapered leg with 2% comfort elastane for sharp urban tailoring.', imageUrl: IMG.hero, sortOrder: 5 },
    { name: 'Straight Fit Jeans', slug: 'straight-fit-jeans', description: 'Heritage straight cut from knee to hem built in 12.5 oz cotton twill.', imageUrl: IMG.darkBlue, sortOrder: 6 },
    { name: 'Relaxed Fit Jeans', slug: 'relaxed-fit-jeans', description: 'Roomier seat and thigh profile built for all-day movement.', imageUrl: IMG.lightWash, sortOrder: 7 },
    { name: 'Baggy Fit Jeans', slug: 'baggy-fit-jeans', description: 'Wide-leg street silhouette with structured drape and dropped rise.', imageUrl: IMG.baggy, sortOrder: 8 },
    { name: 'Stretchable Denim', slug: 'stretchable-denim', description: 'High-recovery 4-way comfort stretch denim that holds shape past 12 hours.', imageUrl: IMG.black, sortOrder: 9 },
    { name: 'Everyday Casual Denim', slug: 'everyday-casual-denim', description: 'Pre-washed breathable cotton denim made for daily Indian commutes.', imageUrl: IMG.craft, sortOrder: 10 },
  ];

  const insertedCategories = await db
    .insert(categories)
    .values(categoryData)
    .onConflictDoNothing()
    .returning();

  const allCategories =
    insertedCategories.length > 0 ? insertedCategories : await db.select().from(categories);
  const catBySlug = Object.fromEntries(allCategories.map((c) => [c.slug, c.id]));

  // 2. Seed Sizes
  const sizeData = [
    { label: '28', waistInches: '28.5"', inseamInches: '30.5"', hipInches: '36.0"', sortOrder: 1 },
    { label: '30', waistInches: '30.5"', inseamInches: '31.0"', hipInches: '38.0"', sortOrder: 2 },
    { label: '32', waistInches: '32.5"', inseamInches: '31.5"', hipInches: '40.0"', sortOrder: 3 },
    { label: '34', waistInches: '34.5"', inseamInches: '32.0"', hipInches: '42.0"', sortOrder: 4 },
    { label: '36', waistInches: '36.5"', inseamInches: '32.0"', hipInches: '44.0"', sortOrder: 5 },
    { label: '38', waistInches: '38.5"', inseamInches: '32.5"', hipInches: '46.0"', sortOrder: 6 },
  ];

  const insertedSizes = await db
    .insert(productSizes)
    .values(sizeData)
    .onConflictDoNothing()
    .returning();
  const allSizes = insertedSizes.length > 0 ? insertedSizes : await db.select().from(productSizes);

  // 3. Seed 8 Men's Denim Products
  const catalog = [
    {
      title: 'Tank Road Signature Jet Black Slim Jeans',
      slug: 'tank-road-signature-jet-black-slim-jeans',
      sku: 'SF-BLK-SLM-01',
      description:
        'Cut from 11.75 oz sulphur-dyed black cotton stretch denim that resists fading through 40+ washes. Designed with tonal matte-black rivets, clean five-pocket architecture, and a tailored taper from knee to ankle.',
      fitType: 'Slim Fit',
      washColor: 'Black',
      fabricDetails: '98% Combed Ring-Spun Cotton, 2% Lycra Elastane · 11.75 oz Twill · Matte Black Hardware',
      priceInr: 2299,
      discountPercent: 26,
      sellingPriceInr: 1699,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      categorySlug: 'black-jeans',
      images: [IMG.black, IMG.craft],
      colors: [
        { name: 'Jet Black', hex: '#141414' },
        { name: 'Washed Charcoal', hex: '#36383B' },
      ],
    },
    {
      title: 'Dev Nagar Deep Indigo Straight Fit Jeans',
      slug: 'dev-nagar-deep-indigo-straight-fit-jeans',
      sku: 'SF-IND-STR-02',
      description:
        'Our heritage straight-fit jean tailored in rich dark indigo rope-dyed denim with authentic tobacco contrast stitching and reinforced copper rivets. Built to mold naturally to your stride while keeping a sharp crease.',
      fitType: 'Straight Fit',
      washColor: 'Dark Blue',
      fabricDetails: '100% Breathable Long-Staple Cotton · 12.5 oz Rigid-Feel Twill · Heavy Chain-Stitch Hem',
      priceInr: 2499,
      discountPercent: 24,
      sellingPriceInr: 1899,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: false,
      categorySlug: 'blue-jeans',
      images: [IMG.darkBlue, IMG.hero],
      colors: [
        { name: 'Deep Indigo', hex: '#1E314D' },
        { name: 'Midnight Rinse', hex: '#182438' },
      ],
    },
    {
      title: 'Ice Stonewash Relaxed Everyday Jeans',
      slug: 'ice-stonewash-relaxed-everyday-jeans',
      sku: 'SF-LGT-RLX-03',
      description:
        'Enzyme-stonewashed for an easy broken-in handfeel from day one. Features natural thigh whiskering, a roomy relaxed seat, and breathable 11.2 oz cotton built for warm Indian afternoons.',
      fitType: 'Relaxed Fit',
      washColor: 'Light Wash',
      fabricDetails: '99% Cotton, 1% Comfort Elastane · 11.2 oz Enzyme Stonewash · Brushed Nickel Buttons',
      priceInr: 2199,
      discountPercent: 27,
      sellingPriceInr: 1599,
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: true,
      categorySlug: 'light-wash-jeans',
      images: [IMG.lightWash, IMG.craft],
      colors: [
        { name: 'Ice Blue', hex: '#8EB2D0' },
        { name: 'Vintage Sky', hex: '#A4C1DA' },
      ],
    },
    {
      title: 'Metro Wide-Leg Baggy Slate Jeans',
      slug: 'metro-wide-leg-baggy-slate-jeans',
      sku: 'SF-BLU-BGY-04',
      description:
        'Contemporary wide-leg baggy silhouette engineered for clean architectural drape over sneakers. Mid-rise waist with structured 13 oz slate-indigo twill that holds volume without sagging.',
      fitType: 'Baggy Fit',
      washColor: 'Dark Blue',
      fabricDetails: '100% Heavyweight Carded Cotton · 13.0 oz Structured Denim · Dropped Back Yoke',
      priceInr: 2599,
      discountPercent: 23,
      sellingPriceInr: 1999,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: true,
      categorySlug: 'baggy-fit-jeans',
      images: [IMG.baggy, IMG.lightWash],
      colors: [
        { name: 'Slate Blue', hex: '#4B6988' },
        { name: 'Faded Indigo', hex: '#39516C' },
      ],
    },
    {
      title: 'Carbon Stretch 360 Slim Tapered Jeans',
      slug: 'carbon-stretch-360-slim-tapered-jeans',
      sku: 'SF-BLK-STR-05',
      description:
        'High-recovery dual-core stretch denim engineered for 14-hour commutes and travel. Deep carbon black pigment with zero knee bagging and a clean 14-inch leg opening.',
      fitType: 'Slim Fit',
      washColor: 'Black',
      fabricDetails: '96% Cotton, 4% Dual-Core T400 Elastane · 11.5 oz High-Recovery Twill',
      priceInr: 2399,
      discountPercent: 25,
      sellingPriceInr: 1799,
      isFeatured: false,
      isBestSeller: true,
      isNewArrival: true,
      categorySlug: 'stretchable-denim',
      images: [IMG.black, IMG.hero],
      colors: [
        { name: 'Carbon Black', hex: '#1B1B1D' },
      ],
    },
    {
      title: 'Connaught Classic Regular Fit Indigo Jeans',
      slug: 'connaught-classic-regular-fit-indigo-jeans',
      sku: 'SF-IND-REG-06',
      description:
        'A dependable everyday regular fit with balanced rise and straight leg comfort. Pre-shrunk dark blue rinse pairs effortlessly with Oxford shirts, polos, and casual overshirts.',
      fitType: 'Regular Fit',
      washColor: 'Dark Blue',
      fabricDetails: '98% Cotton, 2% Elastane · 12.0 oz Sanforized Rinse Denim',
      priceInr: 1999,
      discountPercent: 25,
      sellingPriceInr: 1499,
      isFeatured: true,
      isBestSeller: false,
      isNewArrival: false,
      categorySlug: 'regular-fit-jeans',
      images: [IMG.hero, IMG.darkBlue],
      colors: [
        { name: 'Classic Indigo', hex: '#243B5A' },
      ],
    },
    {
      title: 'Sandstone Fade Light Wash Straight Jeans',
      slug: 'sandstone-fade-light-wash-straight-jeans',
      sku: 'SF-LGT-STR-07',
      description:
        'Crisp straight-leg profile finished in a subtle sandstone light wash. Breathable mid-weight weave with clean hems and minimal distressing for smart-casual versatility.',
      fitType: 'Straight Fit',
      washColor: 'Light Wash',
      fabricDetails: '100% Organic Indian Cotton · 11.8 oz Natural Stonewash',
      priceInr: 2099,
      discountPercent: 24,
      sellingPriceInr: 1599,
      isFeatured: false,
      isBestSeller: false,
      isNewArrival: true,
      categorySlug: 'everyday-casual-denim',
      images: [IMG.lightWash, IMG.baggy],
      colors: [
        { name: 'Sandstone Wash', hex: '#9BB8D3' },
      ],
    },
    {
      title: 'Atelier Raw Selvedge-Look Dark Blue Jeans',
      slug: 'atelier-raw-selvedge-dark-blue-jeans',
      sku: 'SF-IND-SLM-08',
      description:
        'Crafted in limited batches at our Tank Road studio using dense 13.5 oz dark indigo denim with signature red-ticked inner seam tape, custom embossed leather patch, and crisp slim-straight tailoring.',
      fitType: 'Slim Fit',
      washColor: 'Dark Blue',
      fabricDetails: '99% Premium Ring-Spun Cotton, 1% Elastane · 13.5 oz Atelier Indigo Twill',
      priceInr: 2799,
      discountPercent: 21,
      sellingPriceInr: 2199,
      isFeatured: true,
      isBestSeller: true,
      isNewArrival: true,
      categorySlug: 'blue-jeans',
      images: [IMG.darkBlue, IMG.craft],
      colors: [
        { name: 'Raw Indigo', hex: '#1B2D47' },
      ],
    },
  ];

  const createdProductIds: number[] = [];

  for (let i = 0; i < catalog.length; i++) {
    const item = catalog[i];
    const [prod] = await db
      .insert(products)
      .values({
        title: item.title,
        slug: item.slug,
        sku: item.sku,
        description: item.description,
        fitType: item.fitType,
        washColor: item.washColor,
        fabricDetails: item.fabricDetails,
        priceInr: item.priceInr,
        discountPercent: item.discountPercent,
        sellingPriceInr: item.sellingPriceInr,
        isFeatured: item.isFeatured,
        isBestSeller: item.isBestSeller,
        isNewArrival: item.isNewArrival,
        isPublished: true,
        categoryId: catBySlug[item.categorySlug] ?? null,
      })
      .returning();

    createdProductIds.push(prod.id);

    for (let imgIdx = 0; imgIdx < item.images.length; imgIdx++) {
      await db.insert(productImages).values({
        productId: prod.id,
        imageUrl: item.images[imgIdx],
        altText: `${item.title} - View ${imgIdx + 1}`,
        isPrimary: imgIdx === 0,
        sortOrder: imgIdx,
      });
    }

    for (const color of item.colors) {
      for (const size of allSizes) {
        const variantSku = `${item.sku}-${color.name.slice(0, 3).toUpperCase()}-${size.label}`;
        const [variant] = await db
          .insert(productVariants)
          .values({
            productId: prod.id,
            sizeId: size.id,
            sizeLabel: size.label,
            colorName: color.name,
            colorHex: color.hex,
            sku: variantSku,
            priceAdjustmentInr: 0,
          })
          .returning();

        // Vary stock realistically, including low stock on size 38 and a few 28s
        let stock = 18;
        if (size.label === '38') stock = 3;
        else if (size.label === '28' && i % 2 === 0) stock = 4;
        else if (size.label === '32') stock = 26;

        await db.insert(inventory).values({
          variantId: variant.id,
          productId: prod.id,
          stockQty: stock,
          lowStockThreshold: 5,
        });
      }
    }
  }

  // 4. Seed Coupons
  await db
    .insert(coupons)
    .values([
      {
        code: 'VIBE10',
        description: '10% off on orders above ₹1,499',
        discountType: 'percentage',
        discountValue: 10,
        minOrderInr: 1499,
        maxUses: 500,
        usedCount: 24,
        isActive: true,
      },
      {
        code: 'DENIM200',
        description: 'Flat ₹200 off on orders above ₹1,999',
        discountType: 'fixed',
        discountValue: 200,
        minOrderInr: 1999,
        maxUses: 300,
        usedCount: 12,
        isActive: true,
      },
      {
        code: 'SMRIDHI15',
        description: '15% inaugural discount above ₹2,500',
        discountType: 'percentage',
        discountValue: 15,
        minOrderInr: 2500,
        maxUses: 200,
        usedCount: 8,
        isActive: true,
      },
    ])
    .onConflictDoNothing();

  // 5. Seed Verified Customer Reviews
  if (createdProductIds.length >= 4) {
    await db.insert(reviews).values([
      {
        productId: createdProductIds[0],
        authorName: 'Rohan Malhotra',
        rating: 5,
        title: 'Jet black stays black after multiple washes',
        comment: 'Ordered waist 32. Taper is super clean with Chelsea boots and sneakers alike. Zero colour bleed so far.',
        verifiedPurchase: true,
      },
      {
        productId: createdProductIds[0],
        authorName: 'Kabir Verma',
        rating: 5,
        title: 'Comfortable stretch for all-day office wear',
        comment: 'Fabric feels substantial yet flexible. Size guide matched my exact waist measurement.',
        verifiedPurchase: true,
      },
      {
        productId: createdProductIds[1],
        authorName: 'Arjun Nair',
        rating: 5,
        title: 'Proper 12.5 oz straight denim',
        comment: 'Rare to find authentic dark indigo straight jeans at this price in India. Stitching is rock solid.',
        verifiedPurchase: true,
      },
      {
        productId: createdProductIds[3],
        authorName: 'Devansh Sharma',
        rating: 5,
        title: 'Best baggy drape under ₹2,000',
        comment: 'Sits right over chunky sneakers without dragging. Delivered to South Delhi in 2 days.',
        verifiedPurchase: true,
      },
    ]);
  }

  // 6. Seed Sample Customer & Orders for realistic Admin Dashboard history
  const [sampleCustomer] = await db
    .insert(users)
    .values({
      uid: 'seed_customer_rohan',
      email: 'rohan.malhotra@example.in',
      name: 'Rohan Malhotra',
      phone: '9811245670',
      role: 'customer',
    })
    .onConflictDoNothing()
    .returning();

  const [sampleCustomer2] = await db
    .insert(users)
    .values({
      uid: 'seed_customer_arjun',
      email: 'arjun.nair@example.in',
      name: 'Arjun Nair',
      phone: '9845091234',
      role: 'customer',
    })
    .onConflictDoNothing()
    .returning();

  if (sampleCustomer && createdProductIds.length >= 2) {
    const [ord1] = await db
      .insert(orders)
      .values({
        orderNumber: 'VF-2026-1041',
        userId: sampleCustomer.id,
        customerName: 'Rohan Malhotra',
        customerEmail: 'rohan.malhotra@example.in',
        customerPhone: '9811245670',
        shippingAddress: 'B-42, Lajpat Nagar II',
        shippingCity: 'New Delhi',
        shippingState: 'Delhi',
        shippingPincode: '110024',
        subtotalInr: 3598,
        discountInr: 360,
        shippingInr: 0,
        totalInr: 3238,
        couponCode: 'VIBE10',
        paymentMethod: 'UPI',
        paymentStatus: 'Paid',
        orderStatus: 'Delivered',
        trackingNumber: 'SR-DL-992841',
        courierName: 'BlueDart Express',
      })
      .returning();

    await db.insert(orderItems).values([
      {
        orderId: ord1.id,
        productId: createdProductIds[0],
        productTitle: 'Tank Road Signature Jet Black Slim Jeans',
        sizeLabel: '32',
        colorName: 'Jet Black',
        unitPriceInr: 1699,
        quantity: 1,
        lineTotalInr: 1699,
      },
      {
        orderId: ord1.id,
        productId: createdProductIds[1],
        productTitle: 'Dev Nagar Deep Indigo Straight Fit Jeans',
        sizeLabel: '32',
        colorName: 'Deep Indigo',
        unitPriceInr: 1899,
        quantity: 1,
        lineTotalInr: 1899,
      },
    ]);

    await db.insert(payments).values({
      orderId: ord1.id,
      gateway: 'razorpay',
      gatewayOrderId: 'order_seed_1041',
      gatewayPaymentId: 'pay_seed_1041',
      method: 'UPI',
      amountInr: 3238,
      status: 'Paid',
    });
  }

  if (sampleCustomer2 && createdProductIds.length >= 4) {
    const [ord2] = await db
      .insert(orders)
      .values({
        orderNumber: 'VF-2026-1042',
        userId: sampleCustomer2.id,
        customerName: 'Arjun Nair',
        customerEmail: 'arjun.nair@example.in',
        customerPhone: '9845091234',
        shippingAddress: '14, 12th Main Road, Indiranagar',
        shippingCity: 'Bengaluru',
        shippingState: 'Karnataka',
        shippingPincode: '560038',
        subtotalInr: 1999,
        discountInr: 0,
        shippingInr: 0,
        totalInr: 1999,
        paymentMethod: 'COD',
        paymentStatus: 'Pending',
        orderStatus: 'Shipped',
        trackingNumber: 'SR-BLR-774210',
        courierName: 'Delhivery Surface',
      })
      .returning();

    await db.insert(orderItems).values([
      {
        orderId: ord2.id,
        productId: createdProductIds[3],
        productTitle: 'Metro Wide-Leg Baggy Slate Jeans',
        sizeLabel: '34',
        colorName: 'Slate Blue',
        unitPriceInr: 1999,
        quantity: 1,
        lineTotalInr: 1999,
      },
    ]);

    await db.insert(payments).values({
      orderId: ord2.id,
      gateway: 'cod',
      method: 'COD',
      amountInr: 1999,
      status: 'Pending',
    });
  }

  console.log('Vibe & Fit database seeded successfully.');
}
