import 'dotenv/config';
import express, { Request, Response, NextFunction } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { eq } from 'drizzle-orm';
import { db } from './src/db/index.ts';
import { categories, products } from './src/db/schema.ts';
import { ensureDatabaseSeeded } from './src/db/seed.ts';
import authRoutes from './src/routes/authRoutes.ts';
import storeRoutes from './src/routes/storeRoutes.ts';
import adminRoutes from './src/routes/adminRoutes.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PORT = Number(process.env.PORT) || 3000;

// Simple in-memory rate limiter for sensitive endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const key = `${req.ip || 'unknown'}:${req.baseUrl}${req.path}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment and try again.' });
    }
    bucket.count += 1;
    return next();
  };
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  // Security headers (omitting X-Frame-Options to remain compatible with preview iframes)
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=()');
    next();
  });

  app.use(express.json({ limit: '2mb' }));

  // Ensure catalog seed is applied lazily on first API/SEO request
  let seeded = false;
  app.use(['/api', '/sitemap.xml'], async (_req, _res, next) => {
    if (!seeded) {
      await ensureDatabaseSeeded();
      seeded = true;
    }
    next();
  });

  // Rate limit auth and enquiry submissions
  app.use('/api/auth/login', rateLimit(20, 60_000));
  app.use('/api/auth/register', rateLimit(15, 60_000));
  app.use('/api/auth/forgot-password', rateLimit(10, 60_000));
  app.use('/api/auth/claim-admin', rateLimit(15, 60_000));
  app.use('/api/contact', rateLimit(10, 60_000));

  // API Routes
  app.use('/api/auth', authRoutes);
  app.use('/api/admin', adminRoutes);
  app.use('/api', storeRoutes);

  // Dynamic SEO Sitemap & Robots
  app.get('/robots.txt', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    res.type('text/plain').send(
      `User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /checkout\nDisallow: /account\n\nSitemap: ${baseUrl}/sitemap.xml\n`
    );
  });

  app.get('/sitemap.xml', async (req, res) => {
    try {
      const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
      const [prodRows, catRows] = await Promise.all([
        db.select({ slug: products.slug, updatedAt: products.updatedAt }).from(products).where(eq(products.isPublished, true)),
        db.select({ slug: categories.slug }).from(categories),
      ]);

      const staticPaths = [
        '/',
        '/shop',
        '/collections/black-jeans',
        '/collections/blue-jeans',
        '/collections/light-wash-jeans',
        '/collections/new-arrivals',
        '/collections/best-sellers',
        '/about',
        '/contact',
        '/size-guide',
        '/faqs',
        '/track-order',
        '/shipping-policy',
        '/return-policy',
        '/privacy-policy',
        '/terms',
      ];

      const urls = [
        ...staticPaths.map((p) => `<url><loc>${baseUrl}${p}</loc><changefreq>weekly</changefreq><priority>${p === '/' ? '1.0' : '0.8'}</priority></url>`),
        ...catRows.map((c) => `<url><loc>${baseUrl}/shop?category=${encodeURIComponent(c.slug)}</loc><changefreq>weekly</changefreq><priority>0.7</priority></url>`),
        ...prodRows.map((p) => `<url><loc>${baseUrl}/product/${encodeURIComponent(p.slug)}</loc><lastmod>${p.updatedAt.toISOString()}</lastmod><changefreq>daily</changefreq><priority>0.9</priority></url>`),
      ].join('\n');

      res
        .type('application/xml')
        .send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>`);
    } catch (err) {
      console.error('Sitemap generation error:', err);
      res.status(500).send('Unable to generate sitemap');
    }
  });

  // Health endpoint (verifies Express + PostgreSQL connectivity)
  app.get('/api/health', async (_req, res) => {
    try {
      const { pool } = await import('./src/db/index.ts');
      await pool.query('SELECT 1');
      res.json({ ok: true, db: 'connected', store: 'Vibe & Fit by Smridhi Fashions' });
    } catch (err) {
      console.error('Health check DB error:', err);
      res.status(503).json({ ok: false, db: 'disconnected', store: 'Vibe & Fit by Smridhi Fashions' });
    }
  });

  // Frontend middleware / static assets
  const distPath = path.resolve(__dirname, 'dist');
  const distIndex = path.join(distPath, 'index.html');
  const isCompiledServer = path.basename(__filename) === 'server.js';
  const isProduction =
    process.env.NODE_ENV === 'production' || (isCompiledServer && fs.existsSync(distIndex));

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(
      express.static(distPath, {
        index: false,
        maxAge: '7d',
      })
    );
    app.get('*', (_req, res) => {
      if (fs.existsSync(distIndex)) {
        res.setHeader('Cache-Control', 'no-cache');
        res.sendFile(distIndex);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`Vibe & Fit by Smridhi Fashions running on http://0.0.0.0:${PORT}`);
  });

  const shutdown = async () => {
    server.close(async () => {
      try {
        const { pool } = await import('./src/db/index.ts');
        await pool.end();
      } catch {
        // ignore pool close errors on exit
      }
      process.exit(0);
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer();
