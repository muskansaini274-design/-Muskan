# Vibe & Fit by Smridhi Fashions — Men's Denim E-Commerce Platform

**Tagline:** *Everyday Fits. Effortless Style.*  
**Brand:** Smridhi Fashions (`6180, Block No. 1, Gali No. 3, Dev Nagar, Tank Road, Delhi, India`)  
**Support & Wholesale:** `+91 9313739650` | `admin@smridhifashions.in`

---

## Architecture & Stack Summary

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4 (`Outfit` + `DM Sans` + `JetBrains Mono`), `@vis.gl/react-google-maps`, Lucide icons
- **Backend:** Express (`server.ts`) on port `3000` with Vite middleware in development and static `dist/` serving in production
- **Database:** PostgreSQL + Drizzle ORM (`src/db/schema.ts` — 19 normalized tables covering users, addresses, categories, products, images, variants, sizes, size-wise inventory, carts, cart items, orders, order items, payments, coupons, reviews, wishlist, newsletter subscribers, contact enquiries, and store settings)
- **Authentication:** Firebase Authentication (Google Sign-In / ID tokens via `firebase-admin`) + email/password (`crypto.scryptSync` + HMAC-SHA256 Bearer tokens held in memory) + Admin Passcode claim flow
- **Payments & Shipping:** Razorpay Checkout (`POST /api/payments/razorpay/create-order` & `POST /api/payments/razorpay/verify`) + Cash on Delivery (COD) + Pincode serviceability check + Shiprocket-ready tracking integration
- **SEO:** Dynamic route titles/meta/canonical tags (`SeoHead.tsx`), OpenGraph & Twitter cards, JSON-LD `ClothingStore` and `Product` schemas, dynamic `/sitemap.xml`, and `/robots.txt`

> **Stack Note:** Built on **PostgreSQL + Drizzle ORM + Firebase Auth + Express/Vite** (selected instead of Next.js/Prisma to align natively with AI Studio Cloud SQL and Firebase runtime integrations).

---

## Key Features Implemented

1. **Storefront Pages (30 Routes):**
   - Home (`/`) with hero campaign, Shop by Category (10 denim categories), Featured Drops, Best Sellers, New Arrivals, Editorial Brand Story, Why Smridhi, Customer Testimonials, Social Grid, Newsletter
   - Shop & Collections (`/shop`, `/products`, `/collections/black-jeans`, `/collections/blue-jeans`, `/collections/light-wash-jeans`, `/collections/new-arrivals`, `/collections/best-sellers`) with multi-criteria filters (Category, Fit, Colour, Size 28–38, Price Range, In-Stock), search, sorting, Quick View modal, and Wishlist toggle
   - Product Detail (`/product/:slug`) with multi-image zoom gallery, colour & waist size selector, interactive Size Guide modal, fabric/fit specs, live stock indicators, Add to Cart, Buy Now, customer reviews, Related & Recently Viewed products
   - Cart Drawer & Full Cart (`/cart`) with coupon validation (`VIBE10`, `DENIM200`, `SMRIDHI15`), free shipping threshold (₹1,999+), and quantity updates
   - Checkout (`/checkout`), Order Confirmation (`/order-confirmation/:orderNumber`), Order Tracking (`/track-order`), Auth (`/login`, `/register`), Customer Account (`/account`), Wishlist (`/wishlist`)
   - Brand & Policies (`/about`, `/contact` with Google Maps Tank Road Pin & WhatsApp CTA, `/size-guide`, `/faqs`, `/shipping-policy`, `/return-policy`, `/privacy-policy`, `/terms`)
2. **Admin Dashboard (`/admin`, `/admin/products`, `/admin/orders`, `/admin/customers`, `/admin/inventory`, `/admin/coupons`, `/admin/enquiries`):**
   - Live KPIs (Revenue, Orders, Customers, Low-Stock alerts), top-selling styles, CRUD for denim products & size-wise stock adjustments, order status & AWB tracking updates, coupon management, customer directory, and enquiry resolution.

---

## API Endpoints Overview

### Public & Customer Storefront (`/api/*`)
- `GET /api/health` — Database and service health check
- `GET /api/categories` — Active denim categories
- `GET /api/products` — Filtered/sorted product catalog (`category`, `fit`, `color`, `size`, `minPrice`, `maxPrice`, `inStock`, `featured`, `bestSeller`, `newArrival`, `q`, `sort`, `page`, `limit`)
- `GET /api/products/:slug` — Full product details, variants, size stock, reviews, and related products
- `POST /api/products/:slug/reviews` — Submit product review (authenticated)
- `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:id`, `DELETE /api/cart/items/:id`, `DELETE /api/cart` — Persistent shopping cart
- `POST /api/coupons/validate` — Server-side coupon discount verification
- `POST /api/shipping/check-pincode` — Estimated delivery window & COD availability
- `POST /api/orders`, `GET /api/orders/track?orderNumber=...&contact=...`, `GET /api/orders/my`, `GET /api/orders/:orderNumber` — Order creation, tracking, and history
- `POST /api/payments/razorpay/create-order`, `POST /api/payments/razorpay/verify` — Razorpay payment order & HMAC signature verification
- `GET/POST/DELETE /api/wishlist` — Customer saved wishlist
- `GET/POST/PATCH/DELETE /api/account/addresses` & `GET/PATCH /api/account/profile` — Profile and address book
- `POST /api/newsletter` & `POST /api/contact` — Newsletter subscription and wholesale/support enquiry submission

### Authentication (`/api/auth/*`)
- `POST /api/auth/register` — Create customer account
- `POST /api/auth/login` — Email/password login returning short-lived HMAC Bearer token
- `POST /api/auth/sync` — Sync Firebase ID token user profile into PostgreSQL
- `POST /api/auth/claim-admin` — Claim admin privileges using `ADMIN_PASSCODE`
- `GET /api/auth/me` — Fetch authenticated user profile & role

### Admin (`/api/admin/*`, requires `role = 'admin'`)
- `GET /api/admin/overview` — Store metrics, low-stock variants, recent orders
- `GET/POST /api/admin/products`, `PATCH/DELETE /api/admin/products/:id` — Product management
- `GET/PATCH /api/admin/inventory` — Size-wise SKU stock updates
- `GET /api/admin/orders`, `PATCH /api/admin/orders/:id` — Fulfillment status, payment state, courier & tracking number updates
- `GET /api/admin/customers` — Customer list & order spend summary
- `GET/POST /api/admin/coupons`, `PATCH /api/admin/coupons/:id` — Coupon lifecycle management
- `GET /api/admin/enquiries`, `PATCH /api/admin/enquiries/:id` — Customer & wholesale enquiry inbox

---

## Local Development, Testing & Deployment

### 1. Environment Variables
Copy `.env.example` to `.env` and configure:
- `SQL_HOST`, `SQL_USER`, `SQL_PASSWORD`, `SQL_DB_NAME` (automatically injected in AI Studio Cloud SQL)
- `AUTH_TOKEN_SECRET` (random 32+ byte secret for HMAC session tokens)
- `ADMIN_PASSCODE` (set a strong passphrase to claim admin access on `/login` or `/admin` if not signing in with `admin@smridhifashions.in` / `muskansaini274@gmail.com`)
- `VITE_GOOGLE_MAPS_API_KEY` (automatically injected when Maps is provisioned)
- `RAZORPAY_KEY_ID` & `RAZORPAY_KEY_SECRET` (optional for live Razorpay payments; COD works out of the box)

### 2. Commands
```bash
npm install
npm run dev      # Starts Express + Vite on http://localhost:3000
npm run lint     # TypeScript check (tsc --noEmit)
npm run build    # Production Vite bundle into dist/
npm start        # Starts production server (NODE_ENV=production tsx server.ts)
```

### 3. Verification Checklist
- Verify `GET /api/health` returns `{"ok":true,"db":"connected"}`
- Browse `/shop`, filter by fit/wash/size, open Quick View, add to cart, apply `VIBE10`
- Place a Cash on Delivery order at `/checkout` and track it on `/track-order`
- Log in to `/admin` using the owner account or `ADMIN_PASSCODE` to manage products, inventory, orders, coupons, and enquiries
