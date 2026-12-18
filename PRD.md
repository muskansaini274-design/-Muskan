# Product Requirements Document (PRD)
## Vibe & Fit by Smridhi Fashions — Men's Denim E-Commerce Platform

**Brand Name:** Smridhi Fashions  
**Storefront Name:** Vibe & Fit by Smridhi Fashions  
**Tagline:** *Everyday Fits. Effortless Style.*  
**Primary Category:** Men's Denim Jeans (India D2C E-Commerce)  
**Headquarters:** 6180, Block No. 1, Gali No. 3, Dev Nagar, Tank Road, Delhi, India  
**Contact:** +91 9313739650 | admin@smridhifashions.in  

---

## 1. Project Overview
Vibe & Fit by Smridhi Fashions is a direct-to-consumer (D2C) men's denim e-commerce web application built for the Indian retail market. Operating out of Delhi's renowned Tank Road denim hub, Smridhi Fashions delivers tailored, comfortable, and durable men's jeans across five core fits (Regular, Slim, Straight, Relaxed, Baggy) and curated washes (Jet Black, Dark Indigo Blue, Light Stonewash, Slate Charcoal, Stretchable Everyday Denim) at accessible pricing (₹999–₹2,499).

---

## 2. Business Objectives
1. Establish a modern, high-trust digital flagship for Smridhi Fashions.
2. Enable frictionless discovery, size selection, and online purchasing of men's jeans on mobile and desktop.
3. Support India-first payment rails (Cash on Delivery, UPI, Debit/Credit Cards, Net Banking via Razorpay) and 6-digit PIN code delivery checks.
4. Empower store administrators with real-time catalog, size-wise inventory, order fulfillment, customer CRM, and coupon management.
5. Capture organic search intent for men's jeans in India through semantic HTML, JSON-LD structured data, dynamic sitemaps, and fast page loads.
6. Provide a modular relational database and REST API foundation ready for expansion into shirts, jackets, and chinos.

---

## 3. Target Audience & User Personas
- **Aarav (22, College Student, Delhi NCR):** Shops for baggy and light-wash denim on mobile; values clear fit guides, transparent pricing under ₹1,600, and UPI/COD checkout.
- **Rohan (29, Software Engineer, Bengaluru):** Prefers dark blue slim and straight stretch denim for smart-casual office wear; relies on fabric GSM details, size charts, and saved addresses.
- **Vikram (36, Retail Buyer / Everyday Shopper, Jaipur):** Seeks durable black and regular-fit jeans with easy returns/exchanges, WhatsApp support, and reliable order tracking.
- **Muskan / Store Admin (Business Owner, Delhi):** Manages stock across waist sizes 28–38, updates shipping tracking IDs, creates seasonal discount coupons, and monitors daily revenue.

---

## 4. Functional Requirements
### 4.1 Storefront & Discovery
- Editorial hero campaign, category quick-shop, featured collection, best sellers, new arrivals, atelier craftsmanship story, social proof testimonials, and newsletter signup.
- Multi-facet filtering on `/shop`: Category, Fit (`Regular Fit`, `Slim Fit`, `Straight Fit`, `Relaxed Fit`, `Baggy Fit`), Wash/Colour (`Black`, `Dark Blue`, `Light Wash`, `Charcoal`), Waist Size (`28`–`38`), Price range, Stock availability, Search query, and Sorting.
- Quick View modal and one-click Wishlist saving.

### 4.2 Product Detail Experience
- Multi-angle product image gallery with interactive zoom.
- MRP, discount percentage, and selling price in INR (`₹`).
- Interactive Colour and Waist Size (`28`–`38`) selectors backed by per-variant live stock counts.
- Inline Size Guide modal (waist, hip, inseam in inches & cm), Fit & Fabric specs, PIN code delivery estimator, and Return/Exchange summary.
- Customer reviews list and authenticated review submission, plus Related & Recently Viewed products.

### 4.3 Cart, Checkout & Payments
- Persistent PostgreSQL-backed cart supporting both guest sessions and logged-in users (with automatic merge on login).
- Coupon validation (percentage & fixed-value discounts, minimum order thresholds, expiry dates, usage caps).
- Free shipping on orders ≥ ₹1,499; flat ₹99 standard shipping below threshold.
- Guest and authenticated checkout supporting COD, UPI, Card, and Net Banking with Razorpay order creation, HMAC signature verification, and webhook support (plus Sandbox simulation mode when test keys are not yet configured).
- Atomic server-side stock deduction on order confirmation and automatic stock restoration on cancellation/return.

### 4.4 Customer Accounts & Support
- Google Sign-In (Firebase Authentication) and Email/Password registration, login, forgot password, and password reset.
- Customer profile management, multiple saved Indian delivery addresses, order history, live order tracking timeline (`/track-order`), and wishlist management.
- Contact Us page with clickable WhatsApp (`9313739650`), click-to-call, email (`admin@smridhifashions.in`), interactive Google Map of Tank Road Delhi with directions, and persisted enquiry form.

### 4.5 Admin Dashboard (`/admin`)
- Protected role-based admin portal (`role = 'admin'`).
- **Overview:** Total revenue, total orders, total customers, published products, low-stock alerts, revenue & category breakdown analytics, recent orders.
- **Products:** Create, edit, publish/unpublish, delete products, manage multi-image galleries, set MRP/discount, toggle Featured/Best Seller/New Arrival.
- **Inventory:** Size-wise and colour-wise variant stock matrix with instant quantity updates and low-stock highlights.
- **Orders:** Search, filter by status, inspect line items, update order status (`Pending` → `Confirmed` → `Processing` → `Shipped` → `Out for Delivery` → `Delivered` / `Cancelled` / `Returned`), update payment status, attach courier & tracking IDs.
- **Customers & Enquiries:** Customer directory with order counts and lifetime spend; contact enquiry status management.
- **Coupons:** Create, toggle, and monitor promotional discount codes.

---

## 5. Non-Functional Requirements
- **Performance:** Vite-bundled SPA with lazy asset fallbacks, indexed PostgreSQL queries, and ≤200ms UI interaction feedback.
- **Security:** Scrypt password hashing, Firebase ID token verification, HMAC-SHA256 session tokens in memory, parameterized Drizzle queries, server-side price/coupon/stock validation, rate limiting, and zero secret exposure in frontend code.
- **Accessibility & Responsiveness:** Mobile-first 375px to 1440px desktop layout, WCAG AA contrast, `tabular-nums` on all currency/inventory metrics, keyboard focus rings.
- **SEO:** Semantic URLs, dynamic `<title>` & meta descriptions, Open Graph & Twitter tags, `Product`, `Organization`, and `BreadcrumbList` JSON-LD schemas, dynamic `/sitemap.xml` and `/robots.txt`.

---

## 6. Website Sitemap
- `/` — Home
- `/shop` & `/products` — All Products Catalog
- `/collections/black-jeans` — Black Jeans
- `/collections/blue-jeans` — Dark Blue Jeans
- `/collections/light-wash-jeans` — Light Wash Jeans
- `/collections/new-arrivals` — New Arrivals
- `/collections/best-sellers` — Best Sellers
- `/product/:slug` — Product Details
- `/cart` — Shopping Cart
- `/checkout` — Checkout
- `/order-confirmation/:orderNumber` — Order Confirmation
- `/account` — My Account (Profile, Addresses, Orders)
- `/login`, `/register` — Authentication & Password Reset
- `/wishlist` — Saved Items
- `/track-order` — Public Order Tracking
- `/about` — About Smridhi Fashions
- `/contact` — Contact Us & Store Map
- `/size-guide` — Denim Fit & Size Guide
- `/faqs` — Frequently Asked Questions
- `/shipping-policy`, `/return-policy`, `/privacy-policy`, `/terms` — Store Policies
- `/admin`, `/admin/products`, `/admin/orders`, `/admin/customers`, `/admin/inventory` — Admin Operations

---

## 7. User Journey Diagrams
```text
[Discovery] Home / Collection / Search ──► [Filter & Quick View] ──► [Product Detail]
                                                                          │
   ┌──────────────────────────────────────────────────────────────────────┘
   ▼
[Select Wash + Waist Size] ──► [Add to Bag / Buy Now] ──► [Cart + Coupon Check]
                                                                 │
   ┌─────────────────────────────────────────────────────────────┘
   ▼
[Checkout: Address + PIN + Payment (COD / Razorpay UPI/Card)] ──► [Server Stock Lock & Order Creation]
                                                                          │
   ┌──────────────────────────────────────────────────────────────────────┘
   ▼
[Order Confirmation] ──► [Track Order Timeline] ──► [Delivered / Exchange]

[Admin] Sign In (Admin Role) ──► [Dashboard KPIs] ──► [Manage Products / Size Stock / Orders / Coupons]
```

---

## 8. Technology Stack & Architecture Rationale
- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Lucide Icons, `@vis.gl/react-google-maps` (History API SPA routing).
- **Backend:** Express.js (`server.ts`) serving REST APIs under `/api/*`, dynamic `/sitemap.xml` & `/robots.txt`, and Vite middleware in development / static bundle in production.
- **Database & ORM:** Managed Cloud SQL **PostgreSQL** with **Drizzle ORM** (`drizzle-orm/node-postgres` + `pg` pool) — selected for native compatibility with AI Studio Cloud SQL and full type-safe relational modeling across 19 tables.
- **Authentication:** Firebase Authentication (Google Sign-In) + Server-side Scrypt Email/Password Auth & HMAC Bearer Tokens.
- **Payments:** Razorpay Orders & Signature Verification API (with Sandbox fallback for development).

---

## 9. Database Schema Summary
19 normalized PostgreSQL tables in `src/db/schema.ts`:
`users`, `store_settings`, `categories`, `products`, `product_images`, `product_sizes`, `product_variants`, `inventory`, `addresses`, `carts`, `cart_items`, `coupons`, `orders`, `order_items`, `payments`, `wishlist`, `reviews`, `contact_enquiries`, `newsletter_subscribers`.

---

## 10. API Endpoints Overview
- **Auth:** `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/firebase`, `POST /api/auth/forgot-password`, `POST /api/auth/reset-password`, `GET /api/auth/me`, `PUT /api/auth/profile`, `GET /api/auth/admin-status`, `POST /api/auth/claim-admin`
- **Catalog:** `GET /api/categories`, `GET /api/sizes`, `GET /api/products`, `GET /api/products/:slug`, `POST /api/products/:id/reviews`
- **Cart & Coupons:** `GET /api/cart`, `POST /api/cart/items`, `PATCH /api/cart/items/:id`, `DELETE /api/cart/items/:id`, `POST /api/cart/apply-coupon`, `POST /api/coupons/validate`
- **Wishlist & Addresses:** `GET /api/wishlist`, `POST /api/wishlist/toggle`, `GET /api/addresses`, `POST /api/addresses`, `DELETE /api/addresses/:id`
- **Checkout, Orders & Payments:** `POST /api/shipping/check-pincode`, `POST /api/orders`, `GET /api/orders/track`, `GET /api/orders/my`, `GET /api/orders/:orderNumber`, `POST /api/payments/razorpay/create-order`, `POST /api/payments/razorpay/verify`, `POST /api/payments/razorpay/webhook`
- **Enquiries & Newsletter:** `POST /api/contact`, `POST /api/newsletter`
- **Admin:** `GET /api/admin/overview`, `GET/POST/PUT/DELETE /api/admin/products`, `GET/PATCH /api/admin/inventory`, `GET/PATCH /api/admin/orders`, `GET /api/admin/customers`, `GET/PATCH /api/admin/enquiries`, `GET/POST/PATCH /api/admin/coupons`
- **SEO:** `GET /sitemap.xml`, `GET /robots.txt`

---

## 11. Testing, Deployment & Future Roadmap
- **Testing:** Automated build/typecheck (`npm run lint`, `npm run build`), database schema verification (`information_schema.columns`), end-to-end checkout, coupon validation, inventory deduction, and admin CRUD verification.
- **Deployment:** Single-command `npm run build` + `npm start` (`tsx server.ts`) targeting Cloud Run / Node.js hosting with Cloud SQL PostgreSQL.
- **Future Roadmap:** Shiprocket live AWB label generation, GST invoice PDF export, WhatsApp automated order alerts, and category expansion into men's denim jackets & oxford shirts.
