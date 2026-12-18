# Hosting Vibe & Fit by Smridhi Fashions on Hostinger

This full-stack storefront uses **Express + React (Vite) + PostgreSQL**. Because it runs a live Node.js API server (`/api/*`), choose either **Hostinger Node.js Web App Hosting** (Business/Cloud plans) or a **Hostinger VPS**.

> **Note:** Hostinger basic Shared Web Hosting (PHP/static-only plans without Node.js) cannot run the Express backend or PostgreSQL server.

---

## Option 1: Hostinger Node.js Web App (hPanel / Git Deploy)

1. **Provision a PostgreSQL Database**
   - Hostinger hPanel shared databases default to MySQL, so either use a managed PostgreSQL provider (such as **Neon**, **Supabase**, or **Aiven** free/starter tier) or a **Hostinger VPS** running PostgreSQL.
   - Copy your PostgreSQL connection URI (`DATABASE_URL`, e.g., `postgresql://user:pass@host:5432/dbname?sslmode=require`).

2. **Upload or Connect Git Repository in hPanel**
   - Go to **Hostinger hPanel → Websites → Add Website / Node.js Web App**.
   - Select **Node.js 20 or 22 LTS**.
   - Configure the build and startup commands:
     - **Build command:** `npm run build` (compiles `dist/` and `server.js`)
     - **Start command:** `npm start` (runs `NODE_ENV=production node server.js`)
     - **Entry file:** `server.js`

3. **Add Environment Variables in Hostinger**
   Add these variables in the Hostinger Node.js Environment Variables panel (refer to `.env.example`):
   - `NODE_ENV=production`
   - `APP_URL=https://your-hostinger-domain.com`
   - `DATABASE_URL=postgresql://...` *(or set `SQL_HOST`, `SQL_PORT`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_SSL=true`)*
   - `AUTH_TOKEN_SECRET` *(generate a random 32+ character string, e.g., `openssl rand -hex 32`)*
   - `ADMIN_EMAIL=admin@smridhifashions.in`
   - `ADMIN_PASSCODE` *(strong admin passphrase)*
   - `VITE_GOOGLE_MAPS_API_KEY` *(if you want the store locator map active on `/contact`; rebuild after setting `VITE_*` variables)*
   - Optional live integrations: `RAZORPAY_KEY_ID`, `RAZORPAY_KEY_SECRET`, `RAZORPAY_WEBHOOK_SECRET`, `SHIPROCKET_EMAIL`, `SHIPROCKET_PASSWORD`, `SHIPROCKET_PICKUP_LOCATION`

4. **Push Database Schema (One-Time)**
   From SSH or locally against your production `.env`:
   ```bash
   npm run db:push
   ```
   The storefront catalog, categories, sizes, and coupons seed automatically on the first request.

---

## Option 2: Hostinger VPS (Ubuntu + PostgreSQL + PM2 + Nginx)

1. **Install Node.js 22, PostgreSQL, and PM2**
   ```bash
   curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
   sudo apt-get install -y nodejs postgresql nginx
   sudo npm install -g pm2
   ```

2. **Create Database & User**
   ```bash
   sudo -u postgres psql -c "CREATE USER smridhi WITH PASSWORD 'CHANGE_ME_STRONG_PASSWORD';"
   sudo -u postgres psql -c "CREATE DATABASE vibefit OWNER smridhi;"
   ```

3. **Configure `.env`, Push Schema, Build & Start**
   ```bash
   cp .env.example .env
   nano .env
   npm install
   npm run db:push
   npm run build
   pm2 start ecosystem.config.cjs
   pm2 save
   pm2 startup
   ```

4. **Nginx Reverse Proxy Example**
   ```nginx
   server {
       listen 80;
       server_name your-domain.com www.your-domain.com;

       location / {
           proxy_pass http://127.0.0.1:3000;
           proxy_http_version 1.1;
           proxy_set_header Upgrade $http_upgrade;
           proxy_set_header Connection 'upgrade';
           proxy_set_header Host $host;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header X-Forwarded-Proto $scheme;
       }
   }
   ```
   Enable HTTPS using Certbot (`sudo certbot --nginx -d your-domain.com -d www.your-domain.com`).

---

## Post-Deploy Domain Checklist

- **Firebase Auth:** In **Firebase Console → Authentication → Settings → Authorized domains**, add your live Hostinger domain so Google Sign-In works.
- **Google Maps:** In **Google Cloud Console → Credentials**, add `https://your-domain.com/*` to HTTP referrers for `VITE_GOOGLE_MAPS_API_KEY`.
- **Razorpay Webhook:** Point Razorpay webhooks to `https://your-domain.com/api/payments/razorpay/webhook`.
- **Health Check:** Visit `https://your-domain.com/api/health` — it should return `{"ok":true,"db":"connected",...}`.
