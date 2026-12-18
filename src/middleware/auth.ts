import crypto from 'crypto';
import { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { adminAuth } from '../lib/firebase-admin.ts';
import { db } from '../db/index.ts';
import { storeSettings, users } from '../db/schema.ts';

// Runtime signing secret for custom email/password session tokens.
// Falls back to an ephemeral 32-byte key in dev when AUTH_TOKEN_SECRET is unset.
const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
const TOKEN_EPOCH_KEY = 'auth_token_epoch';
let cachedTokenEpoch = 1;
let lastEpochCheckAt = 0;

function getSigningSecret(): string {
  return process.env.AUTH_TOKEN_SECRET?.trim() || EPHEMERAL_SECRET;
}

export async function getTokenEpoch(): Promise<number> {
  if (Date.now() - lastEpochCheckAt < 10_000) {
    return cachedTokenEpoch;
  }
  try {
    const rows = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.key, TOKEN_EPOCH_KEY))
      .limit(1);
    const val = rows.length > 0 ? Number(rows[0].value) : 1;
    cachedTokenEpoch = Number.isFinite(val) && val >= 1 ? val : 1;
    lastEpochCheckAt = Date.now();
  } catch {
    // keep cached value
  }
  return cachedTokenEpoch;
}

export async function revokeAllSessionTokens(): Promise<number> {
  const current = await getTokenEpoch();
  const next = current + 1;
  await db
    .insert(storeSettings)
    .values({ key: TOKEN_EPOCH_KEY, value: String(next) })
    .onConflictDoUpdate({
      target: storeSettings.key,
      set: { value: String(next), updatedAt: new Date() },
    });
  cachedTokenEpoch = next;
  lastEpochCheckAt = Date.now();
  return next;
}

export async function getTokenSecurityStatus() {
  const tokenEpoch = await getTokenEpoch();
  const adminHashRows = await db
    .select()
    .from(storeSettings)
    .where(eq(storeSettings.key, 'admin_passcode_hash'))
    .limit(1);

  return {
    authSecretConfigured: Boolean(process.env.AUTH_TOKEN_SECRET?.trim()),
    adminPasscodeConfigured: Boolean(process.env.ADMIN_PASSCODE?.trim()),
    adminClaimedInDb: adminHashRows.length > 0,
    tokenEpoch,
  };
}

export interface AuthUser {
  id: number;
  uid: string;
  email: string;
  name: string;
  phone: string | null;
  role: string;
}

export interface AuthRequest extends Request {
  authUser?: AuthUser;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  const keyBuffer = Buffer.from(keyHex, 'hex');
  const derivedBuffer = crypto.scryptSync(password, salt, 64);
  if (keyBuffer.length !== derivedBuffer.length) return false;
  return crypto.timingSafeEqual(keyBuffer, derivedBuffer);
}

export function signSessionToken(
  payload: { uid: string; email: string; role: string },
  ttlDays = 7,
  epoch = cachedTokenEpoch
): string {
  const safeDays = Math.max(1, Math.min(90, Math.round(ttlDays)));
  const exp = Date.now() + 1000 * 60 * 60 * 24 * safeDays;
  const body = Buffer.from(JSON.stringify({ ...payload, exp, epoch })).toString('base64url');
  const sig = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('base64url');
  return `vf_${body}.${sig}`;
}

export function verifySessionToken(
  token: string,
  expectedEpoch = cachedTokenEpoch
): { uid: string; email: string; role: string } | null {
  if (!token.startsWith('vf_')) return null;
  const raw = token.slice(3);
  const [body, sig] = raw.split('.');
  if (!body || !sig) return null;

  const expectedSig = crypto.createHmac('sha256', getSigningSecret()).update(body).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed.exp || Date.now() > parsed.exp) return null;
    if (typeof parsed.epoch === 'number' && parsed.epoch < expectedEpoch) return null;
    return { uid: String(parsed.uid), email: String(parsed.email), role: String(parsed.role || 'customer') };
  } catch {
    return null;
  }
}

export function isInitialAdminEmail(email: string): boolean {
  const normalized = email.trim().toLowerCase();
  const configuredAdmin = (process.env.ADMIN_EMAIL || 'admin@smridhifashions.in').trim().toLowerCase();
  return (
    normalized === configuredAdmin ||
    normalized === 'admin@smridhifashions.in' ||
    normalized === 'muskansaini274@gmail.com'
  );
}

export async function syncFirebaseUser(uid: string, email: string, name?: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const defaultRole = isInitialAdminEmail(normalizedEmail) ? 'admin' : 'customer';

  const existingByUid = await db.select().from(users).where(eq(users.uid, uid)).limit(1);
  if (existingByUid.length > 0) {
    const current = existingByUid[0];
    if (defaultRole === 'admin' && current.role !== 'admin') {
      const updated = await db
        .update(users)
        .set({ role: 'admin', updatedAt: new Date() })
        .where(eq(users.id, current.id))
        .returning();
      return updated[0];
    }
    return current;
  }

  const existingByEmail = await db.select().from(users).where(eq(users.email, normalizedEmail)).limit(1);
  if (existingByEmail.length > 0) {
    const updated = await db
      .update(users)
      .set({
        uid,
        name: name || existingByEmail[0].name,
        role: defaultRole === 'admin' ? 'admin' : existingByEmail[0].role,
        updatedAt: new Date(),
      })
      .where(eq(users.id, existingByEmail[0].id))
      .returning();
    return updated[0];
  }

  const inserted = await db
    .insert(users)
    .values({
      uid,
      email: normalizedEmail,
      name: name || normalizedEmail.split('@')[0],
      role: defaultRole,
    })
    .onConflictDoUpdate({
      target: users.uid,
      set: { email: normalizedEmail, updatedAt: new Date() },
    })
    .returning();

  return inserted[0];
}

async function resolveAuthUser(req: AuthRequest): Promise<AuthUser | undefined> {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return undefined;
  }
  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) return undefined;

  // 1. Check custom signed session token first
  if (token.startsWith('vf_')) {
    const currentEpoch = await getTokenEpoch();
    const verified = verifySessionToken(token, currentEpoch);
    if (!verified) return undefined;
    const found = await db.select().from(users).where(eq(users.uid, verified.uid)).limit(1);
    if (found.length === 0) return undefined;
    const u = found[0];
    return {
      id: u.id,
      uid: u.uid,
      email: u.email,
      name: u.name,
      phone: u.phone,
      role: u.role,
    };
  }

  // 2. Otherwise verify Firebase ID token
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const email = decoded.email || `${decoded.uid}@firebase.local`;
    const u = await syncFirebaseUser(decoded.uid, email, decoded.name);
    return {
      id: u.id,
      uid: u.uid,
      email: u.email,
      name: u.name,
      phone: u.phone,
      role: u.role,
    };
  } catch {
    return undefined;
  }
}

export const optionalAuth = async (req: AuthRequest, _res: Response, next: NextFunction) => {
  try {
    req.authUser = await resolveAuthUser(req);
  } catch {
    req.authUser = undefined;
  }
  next();
};

export const requireAuth = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await resolveAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Authentication required. Please sign in.' });
    }
    req.authUser = user;
    next();
  } catch (err) {
    console.error('Auth verification error:', err);
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
};

export const requireAdmin = async (req: AuthRequest, res: Response, next: NextFunction) => {
  try {
    const user = await resolveAuthUser(req);
    if (!user) {
      return res.status(401).json({ error: 'Admin authentication required.' });
    }
    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Administrator access required.' });
    }
    req.authUser = user;
    next();
  } catch (err) {
    console.error('Admin auth error:', err);
    return res.status(401).json({ error: 'Invalid or expired admin token.' });
  }
};
