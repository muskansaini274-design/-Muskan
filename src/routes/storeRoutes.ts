import crypto from 'crypto';
import { Router } from 'express';
import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  addresses,
  cartItems,
  carts,
  categories,
  contactEnquiries,
  coupons,
  inventory,
  newsletterSubscribers,
  orderItems,
  orders,
  payments,
  productImages,
  productSizes,
  productVariants,
  products,
  reviews,
  wishlist,
} from '../db/schema.ts';
import { AuthRequest, optionalAuth, requireAuth } from '../middleware/auth.ts';
import { getStorefrontConfig } from '../lib/storefrontSettingsServer.ts';

const router = Router();

function computeShipping(
  subtotalInr: number,
  thresholdInr: number,
  standardFeeInr: number
): number {
  if (subtotalInr <= 0) return 0;
  return subtotalInr >= thresholdInr ? 0 : standardFeeInr;
}

async function hydrateProducts(productRows: typeof products.$inferSelect[]) {
  if (productRows.length === 0) return [];
  const productIds = productRows.map((p) => p.id);

  const [allImages, allVariants, allInventory, allReviews, allCats] = await Promise.all([
    db
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, productIds))
      .orderBy(asc(productImages.sortOrder)),
    db
      .select()
      .from(productVariants)
      .where(inArray(productVariants.productId, productIds)),
    db
      .select()
      .from(inventory)
      .where(inArray(inventory.productId, productIds)),
    db
      .select()
      .from(reviews)
      .where(inArray(reviews.productId, productIds))
      .orderBy(desc(reviews.createdAt)),
    db.select().from(categories),
  ]);

  const stockByVariant = Object.fromEntries(allInventory.map((inv) => [inv.variantId, inv.stockQty]));
  const catMap = Object.fromEntries(allCats.map((c) => [c.id, c]));

  return productRows.map((p) => {
    const imgs = allImages.filter((i) => i.productId === p.id);
    const vars = allVariants
      .filter((v) => v.productId === p.id)
      .map((v) => ({
        ...v,
        stockQty: stockByVariant[v.id] ?? 0,
      }));
    const prodReviews = allReviews.filter((r) => r.productId === p.id);
    const avgRating =
      prodReviews.length > 0
        ? Number((prodReviews.reduce((acc, r) => acc + r.rating, 0) / prodReviews.length).toFixed(1))
        : 4.8;
    const totalStock = vars.reduce((acc, v) => acc + v.stockQty, 0);

    return {
      ...p,
      category: p.categoryId ? catMap[p.categoryId] ?? null : null,
      images: imgs,
      variants: vars,
      totalStock,
      avgRating,
      reviewCount: prodReviews.length,
    };
  });
}

async function resolveOrCreateCart(req: AuthRequest) {
  const sessionId = String(req.headers['x-cart-session'] ?? '').trim();

  if (req.authUser) {
    const userCart = await db
      .select()
      .from(carts)
      .where(eq(carts.userId, req.authUser.id))
      .limit(1);
    if (userCart.length > 0) return userCart[0];

    if (sessionId) {
      const guestCart = await db
        .select()
        .from(carts)
        .where(eq(carts.sessionId, sessionId))
        .limit(1);
      if (guestCart.length > 0) {
        const [updated] = await db
          .update(carts)
          .set({ userId: req.authUser.id, updatedAt: new Date() })
          .where(eq(carts.id, guestCart[0].id))
          .returning();
        return updated;
      }
    }

    const [created] = await db
      .insert(carts)
      .values({ userId: req.authUser.id })
      .returning();
    return created;
  }

  if (sessionId) {
    const existing = await db.select().from(carts).where(eq(carts.sessionId, sessionId)).limit(1);
    if (existing.length > 0) return existing[0];
    const [created] = await db.insert(carts).values({ sessionId }).returning();
    return created;
  }

  const newSession = `sess_${crypto.randomUUID()}`;
  const [created] = await db.insert(carts).values({ sessionId: newSession }).returning();
  return created;
}

async function computeCouponDiscount(code: string | null | undefined, subtotalInr: number) {
  if (!code) return { discountInr: 0, coupon: null as null | typeof coupons.$inferSelect, error: null as string | null };
  const normalized = code.trim().toUpperCase();
  if (!normalized) return { discountInr: 0, coupon: null, error: null };

  const found = await db.select().from(coupons).where(eq(coupons.code, normalized)).limit(1);
  if (found.length === 0 || !found[0].isActive) {
    return { discountInr: 0, coupon: null, error: 'Coupon code is invalid or inactive.' };
  }
  const c = found[0];
  if (c.expiresAt && c.expiresAt.getTime() < Date.now()) {
    return { discountInr: 0, coupon: null, error: 'This coupon has expired.' };
  }
  if (c.maxUses !== null && c.usedCount >= c.maxUses) {
    return { discountInr: 0, coupon: null, error: 'This coupon has reached its usage limit.' };
  }
  if (subtotalInr < c.minOrderInr) {
    return {
      discountInr: 0,
      coupon: null,
      error: `Minimum order value of ₹${c.minOrderInr.toLocaleString('en-IN')} required for ${c.code}.`,
    };
  }

  let discountInr = 0;
  if (c.discountType === 'percentage') {
    discountInr = Math.round((subtotalInr * c.discountValue) / 100);
  } else {
    discountInr = Math.min(subtotalInr, c.discountValue);
  }

  return { discountInr, coupon: c, error: null };
}

async function buildCartResponse(cartId: number) {
  const [cartRow] = await db.select().from(carts).where(eq(carts.id, cartId)).limit(1);
  const items = await db
    .select()
    .from(cartItems)
    .where(eq(cartItems.cartId, cartId))
    .orderBy(asc(cartItems.createdAt));

  const cfg = await getStorefrontConfig();

  if (items.length === 0) {
    return {
      id: cartRow.id,
      sessionId: cartRow.sessionId,
      couponCode: cartRow.couponCode,
      items: [],
      subtotalInr: 0,
      discountInr: 0,
      shippingInr: 0,
      totalInr: 0,
      freeShippingThresholdInr: cfg.freeShippingThresholdInr,
    };
  }

  const productIds = [...new Set(items.map((i) => i.productId))];
  const variantIds = [...new Set(items.map((i) => i.variantId))];

  const [prodRows, varRows, imgRows, invRows] = await Promise.all([
    db.select().from(products).where(inArray(products.id, productIds)),
    db.select().from(productVariants).where(inArray(productVariants.id, variantIds)),
    db
      .select()
      .from(productImages)
      .where(inArray(productImages.productId, productIds))
      .orderBy(asc(productImages.sortOrder)),
    db.select().from(inventory).where(inArray(inventory.variantId, variantIds)),
  ]);

  const prodMap = Object.fromEntries(prodRows.map((p) => [p.id, p]));
  const varMap = Object.fromEntries(varRows.map((v) => [v.id, v]));
  const invMap = Object.fromEntries(invRows.map((inv) => [inv.variantId, inv.stockQty]));

  const detailedItems = items
    .map((item) => {
      const prod = prodMap[item.productId];
      const variant = varMap[item.variantId];
      if (!prod || !variant) return null;
      const img = imgRows.find((r) => r.productId === prod.id);
      const unitPriceInr = prod.sellingPriceInr + variant.priceAdjustmentInr;
      const stockQty = invMap[variant.id] ?? 0;

      return {
        id: item.id,
        productId: prod.id,
        slug: prod.slug,
        title: prod.title,
        fitType: prod.fitType,
        variantId: variant.id,
        sizeLabel: variant.sizeLabel,
        colorName: variant.colorName,
        colorHex: variant.colorHex,
        imageUrl: img?.imageUrl ?? '',
        unitPriceInr,
        mrpInr: prod.priceInr,
        quantity: item.quantity,
        lineTotalInr: unitPriceInr * item.quantity,
        stockQty,
      };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  const subtotalInr = detailedItems.reduce((sum, i) => sum + i.lineTotalInr, 0);
  const couponResult = await computeCouponDiscount(cartRow.couponCode, subtotalInr);
  const effectiveCouponCode = couponResult.error ? null : cartRow.couponCode;
  const discountInr = couponResult.error ? 0 : couponResult.discountInr;
  const shippingInr = computeShipping(
    subtotalInr - discountInr,
    cfg.freeShippingThresholdInr,
    cfg.standardShippingInr
  );
  const totalInr = Math.max(0, subtotalInr - discountInr + shippingInr);

  return {
    id: cartRow.id,
    sessionId: cartRow.sessionId,
    couponCode: effectiveCouponCode,
    items: detailedItems,
    subtotalInr,
    discountInr,
    shippingInr,
    totalInr,
    freeShippingThresholdInr: cfg.freeShippingThresholdInr,
  };
}

// --- Public Storefront Settings ---
router.get('/settings', async (_req, res) => {
  try {
    const config = await getStorefrontConfig();
    res.json(config);
  } catch (err) {
    console.error('Settings load error:', err);
    res.status(500).json({ error: 'Unable to load store configuration.' });
  }
});

// --- Catalog Routes ---
router.get('/categories', async (_req, res) => {
  try {
    const rows = await db.select().from(categories).orderBy(asc(categories.sortOrder));
    res.json(rows);
  } catch (err) {
    console.error('Categories error:', err);
    res.status(500).json({ error: 'Unable to load categories.' });
  }
});

router.get('/sizes', async (_req, res) => {
  try {
    const rows = await db.select().from(productSizes).orderBy(asc(productSizes.sortOrder));
    res.json(rows);
  } catch (err) {
    console.error('Sizes error:', err);
    res.status(500).json({ error: 'Unable to load size chart.' });
  }
});

router.get('/products', async (req, res) => {
  try {
    const categorySlug = String(req.query.category ?? '').trim();
    const fit = String(req.query.fit ?? '').trim();
    const wash = String(req.query.wash ?? '').trim();
    const size = String(req.query.size ?? '').trim();
    const search = String(req.query.search ?? '').trim();
    const minPrice = req.query.minPrice ? Number(req.query.minPrice) : null;
    const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;
    const inStock = req.query.inStock === 'true';
    const featured = req.query.featured === 'true';
    const bestSeller = req.query.bestSeller === 'true';
    const newArrival = req.query.newArrival === 'true';
    const sort = String(req.query.sort ?? 'featured');

    const conditions = [eq(products.isPublished, true)];

    if (categorySlug && categorySlug !== 'all') {
      if (categorySlug === 'black-jeans') {
        conditions.push(eq(products.washColor, 'Black'));
      } else if (categorySlug === 'blue-jeans') {
        conditions.push(eq(products.washColor, 'Dark Blue'));
      } else if (categorySlug === 'light-wash-jeans') {
        conditions.push(eq(products.washColor, 'Light Wash'));
      } else if (categorySlug === 'new-arrivals') {
        conditions.push(eq(products.isNewArrival, true));
      } else if (categorySlug === 'best-sellers') {
        conditions.push(eq(products.isBestSeller, true));
      } else {
        const cat = await db
          .select()
          .from(categories)
          .where(eq(categories.slug, categorySlug))
          .limit(1);
        if (cat.length > 0) {
          conditions.push(eq(products.categoryId, cat[0].id));
        }
      }
    }

    if (fit) conditions.push(eq(products.fitType, fit));
    if (wash) conditions.push(eq(products.washColor, wash));
    if (featured) conditions.push(eq(products.isFeatured, true));
    if (bestSeller) conditions.push(eq(products.isBestSeller, true));
    if (newArrival) conditions.push(eq(products.isNewArrival, true));
    if (search) {
      conditions.push(
        or(
          ilike(products.title, `%${search}%`),
          ilike(products.fitType, `%${search}%`),
          ilike(products.washColor, `%${search}%`),
          ilike(products.description, `%${search}%`)
        )!
      );
    }

    const orderByClause =
      sort === 'price_asc'
        ? asc(products.sellingPriceInr)
        : sort === 'price_desc'
          ? desc(products.sellingPriceInr)
          : sort === 'newest'
            ? desc(products.createdAt)
            : desc(products.isFeatured);

    const rows = await db
      .select()
      .from(products)
      .where(and(...conditions))
      .orderBy(orderByClause, desc(products.id));

    let hydrated = await hydrateProducts(rows);

    if (minPrice !== null && !Number.isNaN(minPrice)) {
      hydrated = hydrated.filter((p) => p.sellingPriceInr >= minPrice);
    }
    if (maxPrice !== null && !Number.isNaN(maxPrice)) {
      hydrated = hydrated.filter((p) => p.sellingPriceInr <= maxPrice);
    }
    if (size) {
      hydrated = hydrated.filter((p) =>
        p.variants.some((v) => v.sizeLabel === size && v.stockQty > 0)
      );
    }
    if (inStock) {
      hydrated = hydrated.filter((p) => p.totalStock > 0);
    }

    res.json(hydrated);
  } catch (err) {
    console.error('Products list error:', err);
    res.status(500).json({ error: 'Unable to load products.' });
  }
});

router.get('/products/:slug', async (req, res) => {
  try {
    const slug = String(req.params.slug ?? '').trim();
    const found = await db
      .select()
      .from(products)
      .where(and(eq(products.slug, slug), eq(products.isPublished, true)))
      .limit(1);

    if (found.length === 0) {
      return res.status(404).json({ error: 'Product not found.' });
    }

    const [hydrated] = await hydrateProducts(found);
    const prodReviews = await db
      .select()
      .from(reviews)
      .where(eq(reviews.productId, found[0].id))
      .orderBy(desc(reviews.createdAt));

    const relatedRows = await db
      .select()
      .from(products)
      .where(and(eq(products.isPublished, true), sql`${products.id} != ${found[0].id}`))
      .limit(4);
    const related = await hydrateProducts(relatedRows);

    res.json({
      ...hydrated,
      reviews: prodReviews,
      relatedProducts: related,
    });
  } catch (err) {
    console.error('Product detail error:', err);
    res.status(500).json({ error: 'Unable to load product details.' });
  }
});

router.post('/products/:id/reviews', requireAuth, async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.params.id);
    const rating = Number(req.body?.rating);
    const title = String(req.body?.title ?? '').trim();
    const comment = String(req.body?.comment ?? '').trim();

    if (!productId || rating < 1 || rating > 5 || !title || !comment) {
      return res.status(400).json({ error: 'Please provide a rating (1-5), title, and review.' });
    }

    // Check if user has a completed order containing this product
    const userOrders = await db
      .select({ id: orders.id })
      .from(orders)
      .where(eq(orders.userId, req.authUser!.id));
    let verifiedPurchase = false;
    if (userOrders.length > 0) {
      const ordIds = userOrders.map((o) => o.id);
      const bought = await db
        .select()
        .from(orderItems)
        .where(and(inArray(orderItems.orderId, ordIds), eq(orderItems.productId, productId)))
        .limit(1);
      verifiedPurchase = bought.length > 0;
    }

    const [created] = await db
      .insert(reviews)
      .values({
        productId,
        userId: req.authUser!.id,
        authorName: req.authUser!.name,
        rating: Math.round(rating),
        title,
        comment,
        verifiedPurchase,
      })
      .returning();

    res.status(201).json(created);
  } catch (err) {
    console.error('Create review error:', err);
    res.status(500).json({ error: 'Unable to submit review.' });
  }
});

// --- Cart Routes ---
router.get('/cart', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const cart = await resolveOrCreateCart(req);
    const payload = await buildCartResponse(cart.id);
    res.json(payload);
  } catch (err) {
    console.error('Get cart error:', err);
    res.status(500).json({ error: 'Unable to fetch shopping bag.' });
  }
});

router.post('/cart/items', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.body?.productId);
    const variantId = Number(req.body?.variantId);
    const quantity = Math.max(1, Math.min(10, Number(req.body?.quantity ?? 1)));

    if (!productId || !variantId) {
      return res.status(400).json({ error: 'Product and size variant are required.' });
    }

    const [inv] = await db
      .select()
      .from(inventory)
      .where(eq(inventory.variantId, variantId))
      .limit(1);

    if (!inv || inv.stockQty < quantity) {
      return res.status(400).json({ error: 'Selected size is out of stock or insufficient quantity.' });
    }

    const cart = await resolveOrCreateCart(req);
    const existingItem = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.cartId, cart.id), eq(cartItems.variantId, variantId)))
      .limit(1);

    if (existingItem.length > 0) {
      const nextQty = Math.min(inv.stockQty, existingItem[0].quantity + quantity);
      await db
        .update(cartItems)
        .set({ quantity: nextQty })
        .where(eq(cartItems.id, existingItem[0].id));
    } else {
      await db.insert(cartItems).values({
        cartId: cart.id,
        productId,
        variantId,
        quantity,
      });
    }

    const payload = await buildCartResponse(cart.id);
    res.json(payload);
  } catch (err) {
    console.error('Add to cart error:', err);
    res.status(500).json({ error: 'Unable to add item to bag.' });
  }
});

router.patch('/cart/items/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const itemId = Number(req.params.id);
    const quantity = Number(req.body?.quantity);
    const cart = await resolveOrCreateCart(req);

    const existing = await db
      .select()
      .from(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)))
      .limit(1);

    if (existing.length === 0) {
      return res.status(404).json({ error: 'Cart item not found.' });
    }

    if (quantity <= 0) {
      await db.delete(cartItems).where(eq(cartItems.id, itemId));
    } else {
      const [inv] = await db
        .select()
        .from(inventory)
        .where(eq(inventory.variantId, existing[0].variantId))
        .limit(1);
      const maxAvailable = inv?.stockQty ?? 0;
      if (quantity > maxAvailable) {
        return res.status(400).json({ error: `Only ${maxAvailable} units available in stock.` });
      }
      await db.update(cartItems).set({ quantity }).where(eq(cartItems.id, itemId));
    }

    const payload = await buildCartResponse(cart.id);
    res.json(payload);
  } catch (err) {
    console.error('Update cart item error:', err);
    res.status(500).json({ error: 'Unable to update item quantity.' });
  }
});

router.delete('/cart/items/:id', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const itemId = Number(req.params.id);
    const cart = await resolveOrCreateCart(req);
    await db
      .delete(cartItems)
      .where(and(eq(cartItems.id, itemId), eq(cartItems.cartId, cart.id)));
    const payload = await buildCartResponse(cart.id);
    res.json(payload);
  } catch (err) {
    console.error('Delete cart item error:', err);
    res.status(500).json({ error: 'Unable to remove item.' });
  }
});

router.post('/cart/apply-coupon', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const code = String(req.body?.code ?? '').trim().toUpperCase();
    const cart = await resolveOrCreateCart(req);

    if (!code) {
      await db
        .update(carts)
        .set({ couponCode: null, updatedAt: new Date() })
        .where(eq(carts.id, cart.id));
      return res.json(await buildCartResponse(cart.id));
    }

    const currentCart = await buildCartResponse(cart.id);
    const result = await computeCouponDiscount(code, currentCart.subtotalInr);
    if (result.error) {
      return res.status(400).json({ error: result.error });
    }

    await db
      .update(carts)
      .set({ couponCode: code, updatedAt: new Date() })
      .where(eq(carts.id, cart.id));

    res.json(await buildCartResponse(cart.id));
  } catch (err) {
    console.error('Apply coupon error:', err);
    res.status(500).json({ error: 'Unable to apply coupon.' });
  }
});

// --- Wishlist Routes ---
router.get('/wishlist', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(wishlist)
      .where(eq(wishlist.userId, req.authUser!.id))
      .orderBy(desc(wishlist.createdAt));

    if (rows.length === 0) return res.json([]);
    const prodIds = rows.map((r) => r.productId);
    const prodRows = await db.select().from(products).where(inArray(products.id, prodIds));
    const hydrated = await hydrateProducts(prodRows);
    res.json(hydrated);
  } catch (err) {
    console.error('Wishlist fetch error:', err);
    res.status(500).json({ error: 'Unable to fetch wishlist.' });
  }
});

router.post('/wishlist/toggle', requireAuth, async (req: AuthRequest, res) => {
  try {
    const productId = Number(req.body?.productId);
    if (!productId) return res.status(400).json({ error: 'Product ID required.' });

    const existing = await db
      .select()
      .from(wishlist)
      .where(and(eq(wishlist.userId, req.authUser!.id), eq(wishlist.productId, productId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(wishlist).where(eq(wishlist.id, existing[0].id));
      return res.json({ saved: false });
    }

    await db.insert(wishlist).values({ userId: req.authUser!.id, productId });
    res.json({ saved: true });
  } catch (err) {
    console.error('Wishlist toggle error:', err);
    res.status(500).json({ error: 'Unable to update wishlist.' });
  }
});

// --- Address Routes ---
router.get('/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(addresses)
      .where(eq(addresses.userId, req.authUser!.id))
      .orderBy(desc(addresses.isDefault), desc(addresses.createdAt));
    res.json(rows);
  } catch (err) {
    console.error('Get addresses error:', err);
    res.status(500).json({ error: 'Unable to load addresses.' });
  }
});

router.post('/addresses', requireAuth, async (req: AuthRequest, res) => {
  try {
    const fullName = String(req.body?.fullName ?? '').trim();
    const phone = String(req.body?.phone ?? '').trim();
    const addressLine1 = String(req.body?.addressLine1 ?? '').trim();
    const addressLine2 = req.body?.addressLine2 ? String(req.body.addressLine2).trim() : null;
    const city = String(req.body?.city ?? '').trim();
    const state = String(req.body?.state ?? '').trim();
    const pincode = String(req.body?.pincode ?? '').trim();
    const isDefault = Boolean(req.body?.isDefault);

    if (!fullName || !/^[6-9]\d{9}$/.test(phone) || !addressLine1 || !city || !state || !/^\d{6}$/.test(pincode)) {
      return res.status(400).json({
        error: 'Please enter valid Indian address details (10-digit mobile and 6-digit PIN code).',
      });
    }

    if (isDefault) {
      await db
        .update(addresses)
        .set({ isDefault: false })
        .where(eq(addresses.userId, req.authUser!.id));
    }

    const [created] = await db
      .insert(addresses)
      .values({
        userId: req.authUser!.id,
        fullName,
        phone,
        addressLine1,
        addressLine2,
        city,
        state,
        pincode,
        isDefault,
      })
      .returning();

    res.status(201).json(created);
  } catch (err) {
    console.error('Create address error:', err);
    res.status(500).json({ error: 'Unable to save address.' });
  }
});

router.delete('/addresses/:id', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    await db
      .delete(addresses)
      .where(and(eq(addresses.id, id), eq(addresses.userId, req.authUser!.id)));
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete address error:', err);
    res.status(500).json({ error: 'Unable to remove address.' });
  }
});

// --- Shipping PIN Check ---
router.post('/shipping/check-pincode', async (req, res) => {
  const pincode = String(req.body?.pincode ?? '').trim();
  if (!/^[1-9]\d{5}$/.test(pincode)) {
    return res.status(400).json({ error: 'Enter a valid 6-digit Indian PIN code.' });
  }

  const cfg = await getStorefrontConfig();
  const firstDigit = pincode[0];
  let estimatedDays = '3–5 business days';
  let zone = 'Pan-India Express';

  if (firstDigit === '1') {
    estimatedDays = '1–2 business days';
    zone = 'Delhi NCR & North Express';
  } else if (['2', '3'].includes(firstDigit)) {
    estimatedDays = '2–4 business days';
    zone = 'North & West Metro';
  } else if (['4', '5'].includes(firstDigit)) {
    estimatedDays = '3–4 business days';
    zone = 'West & South Express';
  }

  res.json({
    serviceable: true,
    codAvailable: true,
    pincode,
    zone,
    estimatedDays,
    freeShippingAboveInr: cfg.freeShippingThresholdInr,
    standardFeeInr: cfg.standardShippingInr,
  });
});

// --- Orders & Checkout ---
router.post('/orders', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const cfg = await getStorefrontConfig();
    const customerName = String(req.body?.customerName ?? '').trim();
    const customerEmail = String(req.body?.customerEmail ?? '').trim().toLowerCase();
    const customerPhone = String(req.body?.customerPhone ?? '').trim();
    const shippingAddress = String(req.body?.shippingAddress ?? '').trim();
    const shippingCity = String(req.body?.shippingCity ?? '').trim();
    const shippingState = String(req.body?.shippingState ?? '').trim();
    const shippingPincode = String(req.body?.shippingPincode ?? '').trim();
    const paymentMethod = String(req.body?.paymentMethod ?? 'COD').toUpperCase();
    const couponCode = req.body?.couponCode ? String(req.body.couponCode).trim().toUpperCase() : null;
    const notes = req.body?.notes ? String(req.body.notes).trim() : null;

    if (!customerName || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(customerEmail)) {
      return res.status(400).json({ error: 'Valid customer name and email are required.' });
    }
    if (!/^[6-9]\d{9}$/.test(customerPhone)) {
      return res.status(400).json({ error: 'Valid 10-digit Indian mobile number is required.' });
    }
    if (!shippingAddress || !shippingCity || !shippingState || !/^[1-9]\d{5}$/.test(shippingPincode)) {
      return res.status(400).json({ error: 'Complete address and valid 6-digit PIN code are required.' });
    }
    if (!['COD', 'UPI', 'CARD', 'NETBANKING'].includes(paymentMethod)) {
      return res.status(400).json({ error: 'Unsupported payment method.' });
    }
    if (paymentMethod === 'COD' && !cfg.enableCod) {
      return res.status(400).json({ error: 'Cash on Delivery is currently disabled by store admin.' });
    }
    if (paymentMethod !== 'COD' && !cfg.enableOnlinePayments) {
      return res.status(400).json({ error: 'Online payments are currently disabled by store admin.' });
    }

    const cart = await resolveOrCreateCart(req);
    const itemsInCart = await db.select().from(cartItems).where(eq(cartItems.cartId, cart.id));

    if (itemsInCart.length === 0) {
      return res.status(400).json({ error: 'Your shopping bag is empty.' });
    }

    const createdOrder = await db.transaction(async (tx) => {
      let subtotalInr = 0;
      const lineItemsToInsert: Array<{
        productId: number;
        variantId: number;
        productTitle: string;
        sizeLabel: string;
        colorName: string;
        unitPriceInr: number;
        quantity: number;
        lineTotalInr: number;
      }> = [];

      for (const ci of itemsInCart) {
        const [prod] = await tx
          .select()
          .from(products)
          .where(eq(products.id, ci.productId))
          .limit(1);
        const [variant] = await tx
          .select()
          .from(productVariants)
          .where(eq(productVariants.id, ci.variantId))
          .limit(1);
        const [inv] = await tx
          .select()
          .from(inventory)
          .where(eq(inventory.variantId, ci.variantId))
          .limit(1);

        if (!prod || !variant || !inv || inv.stockQty < ci.quantity) {
          throw new Error(
            `INSUFFICIENT_STOCK:${prod?.title || 'Item'} (${variant?.sizeLabel || ''}) has insufficient stock.`
          );
        }

        const unitPriceInr = prod.sellingPriceInr + variant.priceAdjustmentInr;
        const lineTotalInr = unitPriceInr * ci.quantity;
        subtotalInr += lineTotalInr;

        lineItemsToInsert.push({
          productId: prod.id,
          variantId: variant.id,
          productTitle: prod.title,
          sizeLabel: variant.sizeLabel,
          colorName: variant.colorName,
          unitPriceInr,
          quantity: ci.quantity,
          lineTotalInr,
        });
      }

      // Validate coupon server-side
      let discountInr = 0;
      let appliedCouponCode: string | null = null;
      if (couponCode) {
        const couponCheck = await computeCouponDiscount(couponCode, subtotalInr);
        if (couponCheck.error) {
          throw new Error(`COUPON_INVALID:${couponCheck.error}`);
        }
        discountInr = couponCheck.discountInr;
        appliedCouponCode = couponCheck.coupon?.code ?? null;

        if (couponCheck.coupon) {
          await tx
            .update(coupons)
            .set({ usedCount: couponCheck.coupon.usedCount + 1 })
            .where(eq(coupons.id, couponCheck.coupon.id));
        }
      }

      const shippingInr = computeShipping(
        subtotalInr - discountInr,
        cfg.freeShippingThresholdInr,
        cfg.standardShippingInr
      );
      const totalInr = Math.max(0, subtotalInr - discountInr + shippingInr);
      const orderNumber = `VF-${new Date().getFullYear()}-${Math.floor(100000 + Math.random() * 900000)}`;

      const isCod = paymentMethod === 'COD';
      const [order] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: req.authUser?.id ?? null,
          customerName,
          customerEmail,
          customerPhone,
          shippingAddress,
          shippingCity,
          shippingState,
          shippingPincode,
          subtotalInr,
          discountInr,
          shippingInr,
          totalInr,
          couponCode: appliedCouponCode,
          paymentMethod,
          paymentStatus: 'Pending',
          orderStatus: isCod ? 'Confirmed' : 'Pending',
          notes,
        })
        .returning();

      for (const li of lineItemsToInsert) {
        await tx.insert(orderItems).values({
          orderId: order.id,
          ...li,
        });

        // Deduct inventory immediately for COD confirmed orders; online payments deduct on verify
        if (isCod) {
          await tx
            .update(inventory)
            .set({
              stockQty: sql`${inventory.stockQty} - ${li.quantity}`,
              updatedAt: new Date(),
            })
            .where(eq(inventory.variantId, li.variantId));
        }
      }

      await tx.insert(payments).values({
        orderId: order.id,
        gateway: isCod ? 'cod' : 'razorpay',
        method: paymentMethod,
        amountInr: totalInr,
        status: 'Pending',
      });

      if (isCod) {
        await tx.delete(cartItems).where(eq(cartItems.cartId, cart.id));
        await tx
          .update(carts)
          .set({ couponCode: null, updatedAt: new Date() })
          .where(eq(carts.id, cart.id));
      }

      return order;
    });

    res.status(201).json(createdOrder);
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (msg.startsWith('INSUFFICIENT_STOCK:') || msg.startsWith('COUPON_INVALID:')) {
      return res.status(400).json({ error: msg.split(':').slice(1).join(':') });
    }
    console.error('Create order error:', err);
    res.status(500).json({ error: 'Unable to place order right now.' });
  }
});

// --- Razorpay Payment Integration ---
router.post('/payments/razorpay/create-order', async (req, res) => {
  try {
    const orderNumber = String(req.body?.orderNumber ?? '').trim();
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (!order) {
      return res.status(404).json({ error: 'Order not found.' });
    }

    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();

    if (keyId && keySecret) {
      const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
      const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          amount: order.totalInr * 100, // paise
          currency: 'INR',
          receipt: order.orderNumber,
        }),
      });

      if (!rzpRes.ok) {
        const text = await rzpRes.text();
        console.error('Razorpay API error:', text);
        return res.status(502).json({ error: 'Unable to initialize Razorpay payment.' });
      }
      const rzpOrder = (await rzpRes.json()) as { id: string; amount: number; currency: string };

      await db
        .update(payments)
        .set({ gatewayOrderId: rzpOrder.id, updatedAt: new Date() })
        .where(eq(payments.orderId, order.id));

      return res.json({
        mode: 'razorpay',
        keyId,
        razorpayOrderId: rzpOrder.id,
        amountPaise: rzpOrder.amount,
        currency: rzpOrder.currency,
        orderNumber: order.orderNumber,
      });
    }

    // Sandbox test mode when Razorpay keys are not yet configured in environment
    const sandboxOrderId = `order_sandbox_${crypto.randomBytes(8).toString('hex')}`;
    await db
      .update(payments)
      .set({ gatewayOrderId: sandboxOrderId, updatedAt: new Date() })
      .where(eq(payments.orderId, order.id));

    return res.json({
      mode: 'sandbox',
      razorpayOrderId: sandboxOrderId,
      amountPaise: order.totalInr * 100,
      currency: 'INR',
      orderNumber: order.orderNumber,
    });
  } catch (err) {
    console.error('Razorpay create order error:', err);
    res.status(500).json({ error: 'Unable to initiate payment.' });
  }
});

router.post('/payments/razorpay/verify', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const orderNumber = String(req.body?.orderNumber ?? '').trim();
    const razorpayOrderId = String(req.body?.razorpayOrderId ?? '').trim();
    const razorpayPaymentId = String(req.body?.razorpayPaymentId ?? '').trim();
    const razorpaySignature = String(req.body?.razorpaySignature ?? '').trim();

    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (keySecret) {
      const expected = crypto
        .createHmac('sha256', keySecret)
        .update(`${razorpayOrderId}|${razorpayPaymentId}`)
        .digest('hex');
      if (expected !== razorpaySignature) {
        return res.status(400).json({ error: 'Payment signature verification failed.' });
      }
    } else if (!razorpayOrderId.startsWith('order_sandbox_')) {
      return res.status(400).json({ error: 'Invalid sandbox payment verification request.' });
    }

    await db.transaction(async (tx) => {
      if (order.paymentStatus !== 'Paid') {
        const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, order.id));
        for (const li of items) {
          if (li.variantId) {
            await tx
              .update(inventory)
              .set({
                stockQty: sql`GREATEST(0, ${inventory.stockQty} - ${li.quantity})`,
                updatedAt: new Date(),
              })
              .where(eq(inventory.variantId, li.variantId));
          }
        }
      }

      await tx
        .update(orders)
        .set({ paymentStatus: 'Paid', orderStatus: 'Confirmed', updatedAt: new Date() })
        .where(eq(orders.id, order.id));

      await tx
        .update(payments)
        .set({
          gatewayPaymentId: razorpayPaymentId || `pay_sandbox_${crypto.randomBytes(6).toString('hex')}`,
          gatewaySignature: razorpaySignature || 'sandbox_verified',
          status: 'Paid',
          updatedAt: new Date(),
        })
        .where(eq(payments.orderId, order.id));
    });

    // Clear user's cart
    const cart = await resolveOrCreateCart(req);
    await db.delete(cartItems).where(eq(cartItems.cartId, cart.id));
    await db
      .update(carts)
      .set({ couponCode: null, updatedAt: new Date() })
      .where(eq(carts.id, cart.id));

    const [updated] = await db.select().from(orders).where(eq(orders.id, order.id)).limit(1);
    res.json({ verified: true, order: updated });
  } catch (err) {
    console.error('Payment verify error:', err);
    res.status(500).json({ error: 'Payment verification failed.' });
  }
});

router.post('/payments/razorpay/webhook', async (req, res) => {
  try {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
    if (!webhookSecret) {
      return res.status(503).json({ error: 'Webhook secret not configured.' });
    }
    const signature = String(req.headers['x-razorpay-signature'] ?? '');
    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(JSON.stringify(req.body))
      .digest('hex');

    if (signature !== expected) {
      return res.status(400).json({ error: 'Invalid webhook signature.' });
    }

    const event = req.body?.event;
    const paymentEntity = req.body?.payload?.payment?.entity;
    if (event === 'payment.captured' && paymentEntity?.order_id) {
      const [payRow] = await db
        .select()
        .from(payments)
        .where(eq(payments.gatewayOrderId, paymentEntity.order_id))
        .limit(1);
      if (payRow) {
        await db
          .update(payments)
          .set({ status: 'Paid', gatewayPaymentId: paymentEntity.id, updatedAt: new Date() })
          .where(eq(payments.id, payRow.id));
        await db
          .update(orders)
          .set({ paymentStatus: 'Paid', orderStatus: 'Confirmed', updatedAt: new Date() })
          .where(eq(orders.id, payRow.orderId));
      }
    }

    res.json({ received: true });
  } catch (err) {
    console.error('Webhook error:', err);
    res.status(500).json({ error: 'Webhook processing error.' });
  }
});

// --- Customer Orders & Tracking ---
router.get('/orders/my', requireAuth, async (req: AuthRequest, res) => {
  try {
    const userOrders = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, req.authUser!.id))
      .orderBy(desc(orders.createdAt));

    if (userOrders.length === 0) return res.json([]);
    const ordIds = userOrders.map((o) => o.id);
    const items = await db.select().from(orderItems).where(inArray(orderItems.orderId, ordIds));

    res.json(
      userOrders.map((o) => ({
        ...o,
        items: items.filter((i) => i.orderId === o.id),
      }))
    );
  } catch (err) {
    console.error('My orders error:', err);
    res.status(500).json({ error: 'Unable to fetch order history.' });
  }
});

router.get('/orders/track', async (req, res) => {
  try {
    const orderNumber = String(req.query.orderNumber ?? '').trim().toUpperCase();
    const contact = String(req.query.contact ?? '').trim().toLowerCase();

    if (!orderNumber || !contact) {
      return res.status(400).json({ error: 'Order number and phone/email are required.' });
    }

    const found = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (found.length === 0) {
      return res.status(404).json({ error: 'No order found with that order number.' });
    }

    const order = found[0];
    const matchesContact =
      order.customerEmail.toLowerCase() === contact || order.customerPhone === contact;

    if (!matchesContact) {
      return res.status(403).json({ error: 'Email or phone number does not match this order.' });
    }

    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    res.json({
      orderNumber: order.orderNumber,
      orderStatus: order.orderStatus,
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      totalInr: order.totalInr,
      shippingCity: order.shippingCity,
      shippingState: order.shippingState,
      shippingPincode: order.shippingPincode,
      trackingNumber: order.trackingNumber,
      courierName: order.courierName,
      createdAt: order.createdAt,
      updatedAt: order.updatedAt,
      items,
    });
  } catch (err) {
    console.error('Track order error:', err);
    res.status(500).json({ error: 'Unable to track order.' });
  }
});

router.get('/orders/:orderNumber', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const orderNumber = String(req.params.orderNumber ?? '').trim().toUpperCase();
    const [order] = await db
      .select()
      .from(orders)
      .where(eq(orders.orderNumber, orderNumber))
      .limit(1);

    if (!order) return res.status(404).json({ error: 'Order not found.' });
    const items = await db.select().from(orderItems).where(eq(orderItems.orderId, order.id));
    res.json({ ...order, items });
  } catch (err) {
    console.error('Order lookup error:', err);
    res.status(500).json({ error: 'Unable to fetch order details.' });
  }
});

// --- Contact & Newsletter ---
router.post('/contact', async (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const phone = req.body?.phone ? String(req.body.phone).trim() : null;
    const subject = String(req.body?.subject ?? '').trim();
    const message = String(req.body?.message ?? '').trim();

    if (!name || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !subject || !message) {
      return res.status(400).json({ error: 'Please complete all required enquiry fields.' });
    }

    const [created] = await db
      .insert(contactEnquiries)
      .values({ name, email, phone, subject, message })
      .returning();

    res.status(201).json({
      id: created.id,
      message: 'Thank you for reaching out to Smridhi Fashions. Our Delhi team will reply shortly.',
    });
  } catch (err) {
    console.error('Contact enquiry error:', err);
    res.status(500).json({ error: 'Unable to submit your enquiry.' });
  }
});

router.post('/newsletter', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    await db
      .insert(newsletterSubscribers)
      .values({ email })
      .onConflictDoUpdate({
        target: newsletterSubscribers.email,
        set: { isActive: true },
      });

    res.json({ message: 'Welcome to Vibe & Fit. Use code VIBE10 for 10% off your first pair.' });
  } catch (err) {
    console.error('Newsletter error:', err);
    res.status(500).json({ error: 'Unable to subscribe right now.' });
  }
});

export default router;
