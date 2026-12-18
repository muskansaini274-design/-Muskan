import { Router } from 'express';
import { asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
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
  users,
} from '../db/schema.ts';
import {
  getTokenSecurityStatus,
  requireAdmin,
  revokeAllSessionTokens,
} from '../middleware/auth.ts';
import { DEFAULT_STOREFRONT_CONFIG, mergeStorefrontConfig } from '../lib/storefrontConfig.ts';
import { getStorefrontConfig, saveStorefrontConfig } from '../lib/storefrontSettingsServer.ts';

const router = Router();
router.use(requireAdmin);

const ORDER_STATUSES = [
  'Pending',
  'Confirmed',
  'Processing',
  'Shipped',
  'Out for Delivery',
  'Delivered',
  'Cancelled',
  'Returned',
];

const PAYMENT_STATUSES = ['Pending', 'Paid', 'Failed', 'Refunded'];

// --- Dashboard Overview ---
router.get('/overview', async (_req, res) => {
  try {
    const [allOrders, allCustomers, allProducts, lowStockRows, allOrderItems] = await Promise.all([
      db.select().from(orders).orderBy(desc(orders.createdAt)),
      db.select().from(users).where(eq(users.role, 'customer')),
      db.select().from(products),
      db
        .select({
          variantId: inventory.variantId,
          stockQty: inventory.stockQty,
          lowStockThreshold: inventory.lowStockThreshold,
          productTitle: products.title,
          sizeLabel: productVariants.sizeLabel,
          colorName: productVariants.colorName,
          sku: productVariants.sku,
        })
        .from(inventory)
        .innerJoin(productVariants, eq(inventory.variantId, productVariants.id))
        .innerJoin(products, eq(inventory.productId, products.id))
        .where(sql`${inventory.stockQty} <= ${inventory.lowStockThreshold}`)
        .orderBy(asc(inventory.stockQty)),
      db.select().from(orderItems),
    ]);

    const validOrders = allOrders.filter((o) => o.orderStatus !== 'Cancelled');
    const totalSalesInr = validOrders.reduce((acc, o) => acc + o.totalInr, 0);

    // Group revenue by status for quick analytics
    const statusBreakdown = ORDER_STATUSES.map((status) => ({
      status,
      count: allOrders.filter((o) => o.orderStatus === status).length,
    }));

    // Top products by units sold
    const salesByProduct: Record<string, { title: string; units: number; revenueInr: number }> = {};
    for (const item of allOrderItems) {
      const key = item.productTitle;
      if (!salesByProduct[key]) {
        salesByProduct[key] = { title: key, units: 0, revenueInr: 0 };
      }
      salesByProduct[key].units += item.quantity;
      salesByProduct[key].revenueInr += item.lineTotalInr;
    }

    res.json({
      kpis: {
        totalSalesInr,
        totalOrders: allOrders.length,
        totalCustomers: allCustomers.length,
        totalProducts: allProducts.length,
        lowStockCount: lowStockRows.length,
      },
      lowStockItems: lowStockRows.slice(0, 10),
      recentOrders: allOrders.slice(0, 8),
      statusBreakdown,
      topProducts: Object.values(salesByProduct)
        .sort((a, b) => b.revenueInr - a.revenueInr)
        .slice(0, 5),
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Unable to load dashboard metrics.' });
  }
});

// --- Product Management ---
router.get('/products', async (_req, res) => {
  try {
    const [prodRows, imgRows, varRows, invRows, catRows] = await Promise.all([
      db.select().from(products).orderBy(desc(products.createdAt)),
      db.select().from(productImages).orderBy(asc(productImages.sortOrder)),
      db.select().from(productVariants),
      db.select().from(inventory),
      db.select().from(categories),
    ]);

    const invMap = Object.fromEntries(invRows.map((i) => [i.variantId, i.stockQty]));
    const catMap = Object.fromEntries(catRows.map((c) => [c.id, c.name]));

    const result = prodRows.map((p) => {
      const images = imgRows.filter((img) => img.productId === p.id);
      const variants = varRows
        .filter((v) => v.productId === p.id)
        .map((v) => ({ ...v, stockQty: invMap[v.id] ?? 0 }));
      const totalStock = variants.reduce((s, v) => s + v.stockQty, 0);
      return {
        ...p,
        categoryName: p.categoryId ? catMap[p.categoryId] ?? 'Uncategorized' : 'Uncategorized',
        images,
        variants,
        totalStock,
      };
    });

    res.json(result);
  } catch (err) {
    console.error('Admin products list error:', err);
    res.status(500).json({ error: 'Unable to load products.' });
  }
});

router.post('/products', async (req, res) => {
  try {
    const title = String(req.body?.title ?? '').trim();
    const sku = String(req.body?.sku ?? '').trim().toUpperCase();
    const description = String(req.body?.description ?? '').trim();
    const fitType = String(req.body?.fitType ?? 'Slim Fit').trim();
    const washColor = String(req.body?.washColor ?? 'Dark Blue').trim();
    const fabricDetails = String(
      req.body?.fabricDetails ?? '98% Cotton, 2% Elastane · 12.0 oz Twill'
    ).trim();
    const priceInr = Number(req.body?.priceInr);
    const discountPercent = Math.max(0, Math.min(80, Number(req.body?.discountPercent ?? 0)));
    const categoryId = req.body?.categoryId ? Number(req.body.categoryId) : null;
    const isFeatured = Boolean(req.body?.isFeatured);
    const isBestSeller = Boolean(req.body?.isBestSeller);
    const isNewArrival = Boolean(req.body?.isNewArrival ?? true);
    const isPublished = Boolean(req.body?.isPublished ?? true);
    const imageUrl = String(
      req.body?.imageUrl ?? '/src/assets/images/product_darkblue_jeans_1795845226854.jpg'
    ).trim();
    const colorName = String(req.body?.colorName ?? washColor).trim();
    const colorHex = String(req.body?.colorHex ?? '#243B5A').trim();
    const initialStock = Math.max(0, Number(req.body?.initialStock ?? 15));

    if (!title || !sku || !description || !priceInr || priceInr <= 0) {
      return res.status(400).json({ error: 'Title, SKU, description, and valid MRP are required.' });
    }

    const sellingPriceInr = Math.round(priceInr * (1 - discountPercent / 100));
    const slug =
      title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') +
      '-' +
      Date.now().toString(36).slice(-4);

    const allSizes = await db.select().from(productSizes).orderBy(asc(productSizes.sortOrder));

    const created = await db.transaction(async (tx) => {
      const [prod] = await tx
        .insert(products)
        .values({
          title,
          slug,
          sku,
          description,
          fitType,
          washColor,
          fabricDetails,
          priceInr,
          discountPercent,
          sellingPriceInr,
          categoryId,
          isFeatured,
          isBestSeller,
          isNewArrival,
          isPublished,
        })
        .returning();

      await tx.insert(productImages).values({
        productId: prod.id,
        imageUrl,
        altText: title,
        isPrimary: true,
        sortOrder: 0,
      });

      for (const size of allSizes) {
        const varSku = `${sku}-${colorName.slice(0, 3).toUpperCase()}-${size.label}`;
        const [variant] = await tx
          .insert(productVariants)
          .values({
            productId: prod.id,
            sizeId: size.id,
            sizeLabel: size.label,
            colorName,
            colorHex,
            sku: varSku,
            priceAdjustmentInr: 0,
          })
          .returning();

        await tx.insert(inventory).values({
          variantId: variant.id,
          productId: prod.id,
          stockQty: initialStock,
          lowStockThreshold: 5,
        });
      }

      return prod;
    });

    res.status(201).json(created);
  } catch (err: any) {
    console.error('Create product error:', err);
    if (String(err?.message).includes('unique')) {
      return res.status(409).json({ error: 'A product with that SKU already exists.' });
    }
    res.status(500).json({ error: 'Unable to create product.' });
  }
});

router.put('/products/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(products).where(eq(products.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Product not found.' });

    const priceInr = req.body?.priceInr !== undefined ? Number(req.body.priceInr) : existing.priceInr;
    const discountPercent =
      req.body?.discountPercent !== undefined
        ? Math.max(0, Math.min(80, Number(req.body.discountPercent)))
        : existing.discountPercent;
    const sellingPriceInr = Math.round(priceInr * (1 - discountPercent / 100));

    const [updated] = await db
      .update(products)
      .set({
        title: req.body?.title !== undefined ? String(req.body.title).trim() : existing.title,
        description:
          req.body?.description !== undefined
            ? String(req.body.description).trim()
            : existing.description,
        fitType: req.body?.fitType !== undefined ? String(req.body.fitType).trim() : existing.fitType,
        washColor:
          req.body?.washColor !== undefined ? String(req.body.washColor).trim() : existing.washColor,
        fabricDetails:
          req.body?.fabricDetails !== undefined
            ? String(req.body.fabricDetails).trim()
            : existing.fabricDetails,
        priceInr,
        discountPercent,
        sellingPriceInr,
        isFeatured: req.body?.isFeatured !== undefined ? Boolean(req.body.isFeatured) : existing.isFeatured,
        isBestSeller:
          req.body?.isBestSeller !== undefined ? Boolean(req.body.isBestSeller) : existing.isBestSeller,
        isNewArrival:
          req.body?.isNewArrival !== undefined ? Boolean(req.body.isNewArrival) : existing.isNewArrival,
        isPublished:
          req.body?.isPublished !== undefined ? Boolean(req.body.isPublished) : existing.isPublished,
        updatedAt: new Date(),
      })
      .where(eq(products.id, id))
      .returning();

    if (req.body?.imageUrl) {
      const url = String(req.body.imageUrl).trim();
      const imgs = await db
        .select()
        .from(productImages)
        .where(eq(productImages.productId, id))
        .orderBy(asc(productImages.sortOrder));
      if (imgs.length > 0) {
        await db
          .update(productImages)
          .set({ imageUrl: url })
          .where(eq(productImages.id, imgs[0].id));
      } else {
        await db.insert(productImages).values({
          productId: id,
          imageUrl: url,
          altText: updated.title,
          isPrimary: true,
          sortOrder: 0,
        });
      }
    }

    res.json(updated);
  } catch (err) {
    console.error('Update product error:', err);
    res.status(500).json({ error: 'Unable to update product.' });
  }
});

router.delete('/products/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(products).where(eq(products.id, id));
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete product error:', err);
    res.status(500).json({ error: 'Unable to delete product.' });
  }
});

// --- Inventory Management ---
router.get('/inventory', async (_req, res) => {
  try {
    const rows = await db
      .select({
        variantId: productVariants.id,
        productId: products.id,
        productTitle: products.title,
        fitType: products.fitType,
        washColor: products.washColor,
        sizeLabel: productVariants.sizeLabel,
        colorName: productVariants.colorName,
        sku: productVariants.sku,
        stockQty: inventory.stockQty,
        lowStockThreshold: inventory.lowStockThreshold,
        updatedAt: inventory.updatedAt,
      })
      .from(inventory)
      .innerJoin(productVariants, eq(inventory.variantId, productVariants.id))
      .innerJoin(products, eq(inventory.productId, products.id))
      .orderBy(asc(products.title), asc(productVariants.sizeLabel));

    res.json(rows);
  } catch (err) {
    console.error('Admin inventory error:', err);
    res.status(500).json({ error: 'Unable to fetch inventory.' });
  }
});

router.patch('/inventory/:variantId', async (req, res) => {
  try {
    const variantId = Number(req.params.variantId);
    const stockQty = Math.max(0, Number(req.body?.stockQty));
    const lowStockThreshold =
      req.body?.lowStockThreshold !== undefined
        ? Math.max(1, Number(req.body.lowStockThreshold))
        : undefined;

    if (Number.isNaN(stockQty)) {
      return res.status(400).json({ error: 'Valid stock quantity required.' });
    }

    const updateSet: Partial<typeof inventory.$inferInsert> = {
      stockQty,
      updatedAt: new Date(),
    };
    if (lowStockThreshold !== undefined) {
      updateSet.lowStockThreshold = lowStockThreshold;
    }

    const [updated] = await db
      .update(inventory)
      .set(updateSet)
      .where(eq(inventory.variantId, variantId))
      .returning();

    if (!updated) return res.status(404).json({ error: 'Inventory record not found.' });
    res.json(updated);
  } catch (err) {
    console.error('Update inventory error:', err);
    res.status(500).json({ error: 'Unable to update stock.' });
  }
});

// --- Order Management ---
router.get('/orders', async (req, res) => {
  try {
    const statusFilter = String(req.query.status ?? '').trim();
    const search = String(req.query.search ?? '').trim().toLowerCase();

    const allOrders = await db.select().from(orders).orderBy(desc(orders.createdAt));
    const ordIds = allOrders.map((o) => o.id);
    const allItems =
      ordIds.length > 0
        ? await db.select().from(orderItems).where(inArray(orderItems.orderId, ordIds))
        : [];

    let filtered = allOrders.map((o) => ({
      ...o,
      items: allItems.filter((i) => i.orderId === o.id),
    }));

    if (statusFilter && statusFilter !== 'All') {
      filtered = filtered.filter((o) => o.orderStatus === statusFilter);
    }
    if (search) {
      filtered = filtered.filter(
        (o) =>
          o.orderNumber.toLowerCase().includes(search) ||
          o.customerName.toLowerCase().includes(search) ||
          o.customerEmail.toLowerCase().includes(search) ||
          o.customerPhone.includes(search)
      );
    }

    res.json(filtered);
  } catch (err) {
    console.error('Admin orders error:', err);
    res.status(500).json({ error: 'Unable to load orders.' });
  }
});

router.patch('/orders/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(orders).where(eq(orders.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Order not found.' });

    const nextStatus = req.body?.orderStatus ? String(req.body.orderStatus) : existing.orderStatus;
    const nextPaymentStatus = req.body?.paymentStatus
      ? String(req.body.paymentStatus)
      : existing.paymentStatus;

    if (!ORDER_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid order status.' });
    }
    if (!PAYMENT_STATUSES.includes(nextPaymentStatus)) {
      return res.status(400).json({ error: 'Invalid payment status.' });
    }

    const updated = await db.transaction(async (tx) => {
      // Restore stock if order transitions to Cancelled or Returned from a non-cancelled/returned state
      const wasRestocked = ['Cancelled', 'Returned'].includes(existing.orderStatus);
      const willRestock = ['Cancelled', 'Returned'].includes(nextStatus);
      if (!wasRestocked && willRestock) {
        const items = await tx.select().from(orderItems).where(eq(orderItems.orderId, id));
        for (const li of items) {
          if (li.variantId) {
            await tx
              .update(inventory)
              .set({
                stockQty: sql`${inventory.stockQty} + ${li.quantity}`,
                updatedAt: new Date(),
              })
              .where(eq(inventory.variantId, li.variantId));
          }
        }
      }

      const [row] = await tx
        .update(orders)
        .set({
          orderStatus: nextStatus,
          paymentStatus: nextPaymentStatus,
          trackingNumber:
            req.body?.trackingNumber !== undefined
              ? String(req.body.trackingNumber).trim() || null
              : existing.trackingNumber,
          courierName:
            req.body?.courierName !== undefined
              ? String(req.body.courierName).trim() || null
              : existing.courierName,
          updatedAt: new Date(),
        })
        .where(eq(orders.id, id))
        .returning();

      return row;
    });

    res.json(updated);
  } catch (err) {
    console.error('Update order error:', err);
    res.status(500).json({ error: 'Unable to update order.' });
  }
});

// --- Customer Management ---
router.get('/customers', async (_req, res) => {
  try {
    const [customerRows, orderRows] = await Promise.all([
      db.select().from(users).orderBy(desc(users.createdAt)),
      db.select().from(orders).orderBy(desc(orders.createdAt)),
    ]);

    const result = customerRows.map((c) => {
      const custOrders = orderRows.filter(
        (o) => o.userId === c.id || o.customerEmail.toLowerCase() === c.email.toLowerCase()
      );
      const totalSpentInr = custOrders
        .filter((o) => o.orderStatus !== 'Cancelled')
        .reduce((s, o) => s + o.totalInr, 0);

      return {
        id: c.id,
        name: c.name,
        email: c.email,
        phone: c.phone,
        role: c.role,
        createdAt: c.createdAt,
        orderCount: custOrders.length,
        totalSpentInr,
        recentOrders: custOrders.slice(0, 5),
      };
    });

    res.json(result);
  } catch (err) {
    console.error('Admin customers error:', err);
    res.status(500).json({ error: 'Unable to fetch customers.' });
  }
});

// --- Enquiries ---
router.get('/enquiries', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(contactEnquiries)
      .orderBy(desc(contactEnquiries.createdAt));
    res.json(rows);
  } catch (err) {
    console.error('Enquiries error:', err);
    res.status(500).json({ error: 'Unable to fetch enquiries.' });
  }
});

router.patch('/enquiries/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const status = String(req.body?.status ?? 'Resolved');
    const [updated] = await db
      .update(contactEnquiries)
      .set({ status })
      .where(eq(contactEnquiries.id, id))
      .returning();
    res.json(updated);
  } catch (err) {
    console.error('Update enquiry error:', err);
    res.status(500).json({ error: 'Unable to update enquiry.' });
  }
});

// --- Coupons ---
router.get('/coupons', async (_req, res) => {
  try {
    const rows = await db.select().from(coupons).orderBy(desc(coupons.createdAt));
    res.json(rows);
  } catch (err) {
    console.error('Coupons fetch error:', err);
    res.status(500).json({ error: 'Unable to fetch coupons.' });
  }
});

router.post('/coupons', async (req, res) => {
  try {
    const code = String(req.body?.code ?? '').trim().toUpperCase();
    const description = String(req.body?.description ?? '').trim();
    const discountType = req.body?.discountType === 'fixed' ? 'fixed' : 'percentage';
    const discountValue = Number(req.body?.discountValue);
    const minOrderInr = Math.max(0, Number(req.body?.minOrderInr ?? 0));
    const maxUses = req.body?.maxUses ? Number(req.body.maxUses) : null;
    const expiresAt = req.body?.expiresAt ? new Date(String(req.body.expiresAt)) : null;

    if (!code || !discountValue || discountValue <= 0) {
      return res.status(400).json({ error: 'Valid coupon code and discount value are required.' });
    }

    const [created] = await db
      .insert(coupons)
      .values({
        code,
        description,
        discountType,
        discountValue,
        minOrderInr,
        maxUses,
        expiresAt,
        isActive: true,
      })
      .returning();

    res.status(201).json(created);
  } catch (err: any) {
    console.error('Create coupon error:', err);
    if (String(err?.message).includes('unique')) {
      return res.status(409).json({ error: 'A coupon with this code already exists.' });
    }
    res.status(500).json({ error: 'Unable to create coupon.' });
  }
});

router.patch('/coupons/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const isActive = Boolean(req.body?.isActive);
    const [updated] = await db
      .update(coupons)
      .set({ isActive })
      .where(eq(coupons.id, id))
      .returning();
    res.json(updated);
  } catch (err) {
    console.error('Update coupon error:', err);
    res.status(500).json({ error: 'Unable to update coupon.' });
  }
});

// --- Categories Management ---
router.get('/categories', async (_req, res) => {
  try {
    const rows = await db.select().from(categories).orderBy(asc(categories.sortOrder), asc(categories.id));
    res.json(rows);
  } catch (err) {
    console.error('Admin categories error:', err);
    res.status(500).json({ error: 'Unable to fetch categories.' });
  }
});

router.post('/categories', async (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const rawSlug = String(req.body?.slug ?? name).trim();
    const slug = rawSlug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const description = req.body?.description ? String(req.body.description).trim() : null;
    const imageUrl = req.body?.imageUrl ? String(req.body.imageUrl).trim() : null;
    const sortOrder = Number.isFinite(Number(req.body?.sortOrder)) ? Number(req.body.sortOrder) : 0;

    if (!name || !slug) {
      return res.status(400).json({ error: 'Category name and slug are required.' });
    }

    const [created] = await db
      .insert(categories)
      .values({ name, slug, description, imageUrl, sortOrder })
      .returning();

    res.status(201).json(created);
  } catch (err: any) {
    console.error('Create category error:', err);
    if (String(err?.message).includes('unique')) {
      return res.status(409).json({ error: 'A category with that slug already exists.' });
    }
    res.status(500).json({ error: 'Unable to create category.' });
  }
});

router.put('/categories/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const [existing] = await db.select().from(categories).where(eq(categories.id, id)).limit(1);
    if (!existing) return res.status(404).json({ error: 'Category not found.' });

    const name = req.body?.name !== undefined ? String(req.body.name).trim() : existing.name;
    const rawSlug = req.body?.slug !== undefined ? String(req.body.slug).trim() : existing.slug;
    const slug = rawSlug
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    if (!name || !slug) {
      return res.status(400).json({ error: 'Category name and slug are required.' });
    }

    const [updated] = await db
      .update(categories)
      .set({
        name,
        slug,
        description:
          req.body?.description !== undefined
            ? String(req.body.description).trim() || null
            : existing.description,
        imageUrl:
          req.body?.imageUrl !== undefined
            ? String(req.body.imageUrl).trim() || null
            : existing.imageUrl,
        sortOrder:
          req.body?.sortOrder !== undefined ? Number(req.body.sortOrder) : existing.sortOrder,
      })
      .where(eq(categories.id, id))
      .returning();

    res.json(updated);
  } catch (err: any) {
    console.error('Update category error:', err);
    if (String(err?.message).includes('unique')) {
      return res.status(409).json({ error: 'A category with that slug already exists.' });
    }
    res.status(500).json({ error: 'Unable to update category.' });
  }
});

router.delete('/categories/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(categories).where(eq(categories.id, id));
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete category error:', err);
    res.status(500).json({ error: 'Unable to delete category.' });
  }
});

// --- Reviews Moderation ---
router.get('/reviews', async (_req, res) => {
  try {
    const rows = await db
      .select({
        id: reviews.id,
        productId: reviews.productId,
        productTitle: products.title,
        productSlug: products.slug,
        authorName: reviews.authorName,
        rating: reviews.rating,
        title: reviews.title,
        comment: reviews.comment,
        verifiedPurchase: reviews.verifiedPurchase,
        createdAt: reviews.createdAt,
      })
      .from(reviews)
      .leftJoin(products, eq(reviews.productId, products.id))
      .orderBy(desc(reviews.createdAt));

    res.json(rows);
  } catch (err) {
    console.error('Admin reviews error:', err);
    res.status(500).json({ error: 'Unable to fetch reviews.' });
  }
});

router.delete('/reviews/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(reviews).where(eq(reviews.id, id));
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete review error:', err);
    res.status(500).json({ error: 'Unable to delete review.' });
  }
});

// --- Newsletter Subscribers ---
router.get('/subscribers', async (_req, res) => {
  try {
    const rows = await db
      .select()
      .from(newsletterSubscribers)
      .orderBy(desc(newsletterSubscribers.createdAt));
    res.json(rows);
  } catch (err) {
    console.error('Admin subscribers error:', err);
    res.status(500).json({ error: 'Unable to fetch newsletter subscribers.' });
  }
});

router.patch('/subscribers/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    const isActive = Boolean(req.body?.isActive);
    const [updated] = await db
      .update(newsletterSubscribers)
      .set({ isActive })
      .where(eq(newsletterSubscribers.id, id))
      .returning();
    res.json(updated);
  } catch (err) {
    console.error('Update subscriber error:', err);
    res.status(500).json({ error: 'Unable to update subscriber.' });
  }
});

router.delete('/subscribers/:id', async (req, res) => {
  try {
    const id = Number(req.params.id);
    await db.delete(newsletterSubscribers).where(eq(newsletterSubscribers.id, id));
    res.json({ deleted: true });
  } catch (err) {
    console.error('Delete subscriber error:', err);
    res.status(500).json({ error: 'Unable to remove subscriber.' });
  }
});

// --- Storefront Content & Settings ---
router.get('/settings', async (_req, res) => {
  try {
    const config = await getStorefrontConfig();
    res.json(config);
  } catch (err) {
    console.error('Admin settings load error:', err);
    res.status(500).json({ error: 'Unable to load storefront settings.' });
  }
});

router.put('/settings', async (req, res) => {
  try {
    const body = req.body;
    if (body?.reset === true) {
      const saved = await saveStorefrontConfig(DEFAULT_STOREFRONT_CONFIG);
      return res.json(saved);
    }
    const merged = mergeStorefrontConfig(body);
    const saved = await saveStorefrontConfig(merged);
    res.json(saved);
  } catch (err) {
    console.error('Admin settings save error:', err);
    res.status(500).json({ error: 'Unable to save storefront settings.' });
  }
});

// --- Integrations: Token Security, Razorpay & Shiprocket (Server-Side Proxy & Status) ---
async function getShiprocketAuthToken(): Promise<string> {
  const email = process.env.SHIPROCKET_EMAIL?.trim();
  const password = process.env.SHIPROCKET_PASSWORD?.trim();
  if (!email || !password) {
    throw new Error('SHIPROCKET_NOT_CONFIGURED');
  }

  const res = await fetch('https://apiv2.shiprocket.in/v1/external/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`SHIPROCKET_AUTH_FAILED:${errText.slice(0, 200)}`);
  }
  const data = (await res.json()) as { token?: string };
  if (!data.token) {
    throw new Error('SHIPROCKET_AUTH_FAILED:No token returned');
  }
  return data.token;
}

router.get('/integrations', async (_req, res) => {
  try {
    const [tokenStatus, config, recentPaymentRows] = await Promise.all([
      getTokenSecurityStatus(),
      getStorefrontConfig(),
      db
        .select({
          id: payments.id,
          orderId: payments.orderId,
          orderNumber: orders.orderNumber,
          customerName: orders.customerName,
          gateway: payments.gateway,
          gatewayOrderId: payments.gatewayOrderId,
          gatewayPaymentId: payments.gatewayPaymentId,
          method: payments.method,
          amountInr: payments.amountInr,
          status: payments.status,
          createdAt: payments.createdAt,
        })
        .from(payments)
        .leftJoin(orders, eq(payments.orderId, orders.id))
        .orderBy(desc(payments.createdAt))
        .limit(15),
    ]);

    const rzpKeyId = Boolean(process.env.RAZORPAY_KEY_ID?.trim());
    const rzpKeySecret = Boolean(process.env.RAZORPAY_KEY_SECRET?.trim());
    const rzpWebhookSecret = Boolean(process.env.RAZORPAY_WEBHOOK_SECRET?.trim());
    const srEmail = Boolean(process.env.SHIPROCKET_EMAIL?.trim());
    const srPass = Boolean(process.env.SHIPROCKET_PASSWORD?.trim());
    const srPickupEnv = process.env.SHIPROCKET_PICKUP_LOCATION?.trim() || '';

    res.json({
      auth: {
        ...tokenStatus,
        tokenTtlDays: config.tokenTtlDays,
      },
      razorpay: {
        keyIdConfigured: rzpKeyId,
        keySecretConfigured: rzpKeySecret,
        webhookSecretConfigured: rzpWebhookSecret,
        mode: rzpKeyId && rzpKeySecret ? 'live_or_test_api' : 'sandbox',
        webhookPath: '/api/payments/razorpay/webhook',
        recentPayments: recentPaymentRows,
      },
      shiprocket: {
        emailConfigured: srEmail,
        passwordConfigured: srPass,
        pickupLocationEnvConfigured: Boolean(srPickupEnv),
        effectivePickupLocation: srPickupEnv || config.shiprocketPickupLocation,
        mode: srEmail && srPass ? 'live_api' : 'manual_awb',
      },
      config,
    });
  } catch (err) {
    console.error('Admin integrations load error:', err);
    res.status(500).json({ error: 'Unable to fetch integration diagnostics.' });
  }
});

router.post('/integrations/revoke-tokens', async (_req, res) => {
  try {
    const nextEpoch = await revokeAllSessionTokens();
    res.json({
      tokenEpoch: nextEpoch,
      message: 'All previously issued email/password session tokens have been invalidated.',
    });
  } catch (err) {
    console.error('Revoke tokens error:', err);
    res.status(500).json({ error: 'Unable to revoke active session tokens.' });
  }
});

router.post('/integrations/razorpay-test', async (_req, res) => {
  try {
    const keyId = process.env.RAZORPAY_KEY_ID?.trim();
    const keySecret = process.env.RAZORPAY_KEY_SECRET?.trim();
    if (!keyId || !keySecret) {
      return res.status(400).json({
        error:
          'RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET are not set in server Secrets yet. Checkout currently uses Sandbox mode.',
      });
    }

    const auth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders?count=1', {
      headers: { Authorization: `Basic ${auth}` },
    });
    if (!rzpRes.ok) {
      return res.status(401).json({
        error: 'Razorpay rejected the configured server credentials. Verify RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET.',
      });
    }

    res.json({
      ok: true,
      mode: keyId.startsWith('rzp_live_') ? 'live' : 'test',
      message: `Connected to Razorpay (${keyId.startsWith('rzp_live_') ? 'Live' : 'Test'} mode).`,
    });
  } catch (err) {
    console.error('Razorpay test error:', err);
    res.status(502).json({ error: 'Unable to reach Razorpay API.' });
  }
});

router.post('/integrations/shiprocket-test', async (_req, res) => {
  try {
    const token = await getShiprocketAuthToken();
    const pickupRes = await fetch(
      'https://apiv2.shiprocket.in/v1/external/settings/company/pickup',
      {
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    let pickupLocations: string[] = [];
    if (pickupRes.ok) {
      const pickupData = (await pickupRes.json()) as {
        data?: { shipping_address?: Array<{ pickup_location?: string }> };
      };
      pickupLocations = (pickupData.data?.shipping_address ?? [])
        .map((a) => a.pickup_location)
        .filter((x): x is string => Boolean(x));
    }

    res.json({
      ok: true,
      pickupLocations,
      message: 'Shiprocket server authentication succeeded.',
    });
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (msg === 'SHIPROCKET_NOT_CONFIGURED') {
      return res.status(400).json({
        error:
          'SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD are not set in server Secrets yet. You can still enter AWB numbers manually on any order.',
      });
    }
    console.error('Shiprocket test error:', err);
    res.status(401).json({ error: 'Shiprocket authentication failed. Check server Secrets.' });
  }
});

router.post('/orders/:id/shiprocket', async (req, res) => {
  try {
    const orderId = Number(req.params.id);
    const [order] = await db.select().from(orders).where(eq(orders.id, orderId)).limit(1);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const [items, cfg] = await Promise.all([
      db.select().from(orderItems).where(eq(orderItems.orderId, order.id)),
      getStorefrontConfig(),
    ]);

    const token = await getShiprocketAuthToken();
    const nameParts = order.customerName.trim().split(/\s+/);
    const firstName = nameParts[0] || order.customerName;
    const lastName = nameParts.slice(1).join(' ') || '.';

    const srPayload = {
      order_id: order.orderNumber,
      order_date: new Date(order.createdAt).toISOString().slice(0, 16).replace('T', ' '),
      pickup_location:
        process.env.SHIPROCKET_PICKUP_LOCATION?.trim() || cfg.shiprocketPickupLocation,
      billing_customer_name: firstName,
      billing_last_name: lastName,
      billing_address: order.shippingAddress,
      billing_city: order.shippingCity,
      billing_pincode: order.shippingPincode,
      billing_state: order.shippingState,
      billing_country: 'India',
      billing_email: order.customerEmail,
      billing_phone: order.customerPhone,
      shipping_is_billing: true,
      order_items: items.map((li) => ({
        name: `${li.productTitle} (Size ${li.sizeLabel}, ${li.colorName})`,
        sku: `SF-${li.productId || 0}-${li.sizeLabel}`,
        units: li.quantity,
        selling_price: li.unitPriceInr,
      })),
      payment_method: order.paymentMethod === 'COD' ? 'COD' : 'Prepaid',
      sub_total: order.totalInr,
      length: cfg.shiprocketLengthCm,
      breadth: cfg.shiprocketBreadthCm,
      height: cfg.shiprocketHeightCm,
      weight: Math.max(0.2, Number((cfg.shiprocketWeightKg * Math.max(1, items.length)).toFixed(2))),
    };

    const srRes = await fetch('https://apiv2.shiprocket.in/v1/external/orders/create/adhoc', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(srPayload),
    });

    const srData = (await srRes.json()) as {
      order_id?: number;
      shipment_id?: number;
      awb_code?: string;
      courier_name?: string;
      message?: string;
    };

    if (!srRes.ok) {
      return res.status(400).json({
        error: srData.message || 'Shiprocket rejected the shipment payload.',
      });
    }

    const trackingNumber = srData.awb_code || `SR-${srData.shipment_id || srData.order_id}`;
    const courierName = srData.courier_name || 'Shiprocket';

    const [updated] = await db
      .update(orders)
      .set({
        courierName,
        trackingNumber,
        orderStatus: srData.awb_code ? 'Shipped' : 'Processing',
        updatedAt: new Date(),
      })
      .where(eq(orders.id, order.id))
      .returning();

    res.json({
      order: updated,
      shipmentId: srData.shipment_id,
      awbCode: srData.awb_code || null,
      message: srData.awb_code
        ? `Shiprocket AWB ${srData.awb_code} assigned.`
        : `Shiprocket order #${srData.order_id} created. Assign courier in Shiprocket or refresh AWB.`,
    });
  } catch (err: any) {
    const msg = String(err?.message || '');
    if (msg === 'SHIPROCKET_NOT_CONFIGURED') {
      return res.status(400).json({
        error:
          'Configure SHIPROCKET_EMAIL and SHIPROCKET_PASSWORD in server Secrets to push shipments directly.',
      });
    }
    console.error('Shiprocket order dispatch error:', err);
    res.status(502).json({ error: 'Unable to dispatch order to Shiprocket.' });
  }
});

export default router;
