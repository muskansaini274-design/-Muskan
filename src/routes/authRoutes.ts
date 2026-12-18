import crypto from 'crypto';
import { Router } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { storeSettings, users } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';
import {
  AuthRequest,
  getTokenEpoch,
  hashPassword,
  isInitialAdminEmail,
  requireAuth,
  signSessionToken,
  syncFirebaseUser,
  verifyPassword,
} from '../middleware/auth.ts';
import { getStorefrontConfig } from '../lib/storefrontSettingsServer.ts';

const router = Router();
const ADMIN_HASH_SETTING_KEY = 'admin_passcode_hash';

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

router.post('/register', async (req, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');
    const phone = req.body?.phone ? String(req.body.phone).trim() : null;

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Please enter your full name.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Password must be at least 8 characters long.' });
    }

    const existing = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (existing.length > 0) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const uid = `local_${crypto.randomUUID()}`;
    const role = isInitialAdminEmail(email) ? 'admin' : 'customer';
    const passwordHash = hashPassword(password);

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        name,
        phone,
        passwordHash,
        role,
      })
      .returning();

    const [cfg, epoch] = await Promise.all([getStorefrontConfig(), getTokenEpoch()]);
    const token = signSessionToken(
      { uid: created.uid, email: created.email, role: created.role },
      cfg.tokenTtlDays,
      epoch
    );

    res.status(201).json({
      token,
      user: {
        id: created.id,
        uid: created.uid,
        email: created.email,
        name: created.name,
        phone: created.phone,
        role: created.role,
      },
    });
  } catch (err) {
    console.error('Register error:', err);
    res.status(500).json({ error: 'Unable to register account right now.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    const password = String(req.body?.password ?? '');

    if (!isValidEmail(email) || !password) {
      return res.status(400).json({ error: 'Email and password are required.' });
    }

    const found = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = found[0];
    const storedHash = user?.passwordHash;
    if (!user || !storedHash) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    if (!verifyPassword(password, storedHash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const [cfg, epoch] = await Promise.all([getStorefrontConfig(), getTokenEpoch()]);
    const token = signSessionToken(
      { uid: user.uid, email: user.email, role: user.role },
      cfg.tokenTtlDays,
      epoch
    );

    res.json({
      token,
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Login error:', err);
    res.status(500).json({ error: 'Unable to sign in right now.' });
  }
});

router.post('/firebase', async (req, res) => {
  try {
    const idToken = String(req.body?.idToken ?? '').trim();
    if (!idToken) {
      return res.status(400).json({ error: 'Missing Firebase ID token.' });
    }
    const decoded = await adminAuth.verifyIdToken(idToken);
    const email = decoded.email || `${decoded.uid}@firebase.local`;
    const user = await syncFirebaseUser(decoded.uid, email, decoded.name);

    res.json({
      user: {
        id: user.id,
        uid: user.uid,
        email: user.email,
        name: user.name,
        phone: user.phone,
        role: user.role,
      },
    });
  } catch (err) {
    console.error('Firebase sync error:', err);
    res.status(401).json({ error: 'Invalid Google sign-in token.' });
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    const email = String(req.body?.email ?? '').trim().toLowerCase();
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }

    const found = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (found.length > 0) {
      const resetToken = crypto.randomBytes(24).toString('hex');
      const expiresAt = new Date(Date.now() + 1000 * 60 * 30);
      await db
        .update(users)
        .set({ resetToken, resetTokenExpiresAt: expiresAt, updatedAt: new Date() })
        .where(eq(users.id, found[0].id));
    }

    res.json({
      message:
        'If an account exists for that email, password reset instructions have been issued. Contact admin@smridhifashions.in if you need urgent assistance.',
    });
  } catch (err) {
    console.error('Forgot password error:', err);
    res.status(500).json({ error: 'Unable to process password reset request.' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const token = String(req.body?.token ?? '').trim();
    const newPassword = String(req.body?.newPassword ?? '');

    if (!token || newPassword.length < 8) {
      return res.status(400).json({ error: 'Valid reset token and 8+ character password required.' });
    }

    const found = await db.select().from(users).where(eq(users.resetToken, token)).limit(1);
    if (
      found.length === 0 ||
      !found[0].resetTokenExpiresAt ||
      found[0].resetTokenExpiresAt.getTime() < Date.now()
    ) {
      return res.status(400).json({ error: 'Reset token is invalid or has expired.' });
    }

    const passwordHash = hashPassword(newPassword);
    await db
      .update(users)
      .set({
        passwordHash,
        resetToken: null,
        resetTokenExpiresAt: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, found[0].id));

    res.json({ message: 'Your password has been updated. You can now sign in.' });
  } catch (err) {
    console.error('Reset password error:', err);
    res.status(500).json({ error: 'Unable to reset password.' });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  res.json({ user: req.authUser });
});

router.put('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const name = String(req.body?.name ?? '').trim();
    const phone = req.body?.phone ? String(req.body.phone).trim() : null;

    if (!name || name.length < 2) {
      return res.status(400).json({ error: 'Name must be at least 2 characters.' });
    }

    const [updated] = await db
      .update(users)
      .set({ name, phone, updatedAt: new Date() })
      .where(eq(users.id, req.authUser!.id))
      .returning();

    res.json({
      user: {
        id: updated.id,
        uid: updated.uid,
        email: updated.email,
        name: updated.name,
        phone: updated.phone,
        role: updated.role,
      },
    });
  } catch (err) {
    console.error('Update profile error:', err);
    res.status(500).json({ error: 'Unable to update profile.' });
  }
});

// Admin Passcode / First-Run Claim Status (SecureCoder Tier 2 pattern)
router.get('/admin-status', async (_req, res) => {
  try {
    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    if (envPasscode) {
      return res.json({ mode: 'env_passcode', isClaimed: true });
    }
    const existing = await db
      .select()
      .from(storeSettings)
      .where(eq(storeSettings.key, ADMIN_HASH_SETTING_KEY))
      .limit(1);

    return res.json({
      mode: 'claim_or_login',
      isClaimed: existing.length > 0,
    });
  } catch (err) {
    console.error('Admin status error:', err);
    res.status(500).json({ error: 'Unable to verify admin setup status.' });
  }
});

router.post('/claim-admin', async (req, res) => {
  try {
    const passcode = String(req.body?.passcode ?? '');
    if (passcode.length < 8) {
      return res.status(400).json({ error: 'Admin passcode must be at least 8 characters.' });
    }

    const envPasscode = process.env.ADMIN_PASSCODE?.trim();
    let authorized = false;

    if (envPasscode) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      authorized = a.length === b.length && crypto.timingSafeEqual(a, b);
    } else {
      const existing = await db
        .select()
        .from(storeSettings)
        .where(eq(storeSettings.key, ADMIN_HASH_SETTING_KEY))
        .limit(1);

      if (existing.length === 0) {
        // Atomic first-run claim
        const hashed = hashPassword(passcode);
        await db
          .insert(storeSettings)
          .values({ key: ADMIN_HASH_SETTING_KEY, value: hashed })
          .onConflictDoNothing();

        const check = await db
          .select()
          .from(storeSettings)
          .where(eq(storeSettings.key, ADMIN_HASH_SETTING_KEY))
          .limit(1);
        authorized = check.length > 0 && verifyPassword(passcode, check[0].value);
      } else {
        authorized = verifyPassword(passcode, existing[0].value);
      }
    }

    if (!authorized) {
      return res.status(401).json({ error: 'Invalid admin passcode.' });
    }

    const adminEmail = (process.env.ADMIN_EMAIL || 'admin@smridhifashions.in').trim().toLowerCase();
    const adminUser = await syncFirebaseUser('admin_console_owner', adminEmail, 'Smridhi Fashions Admin');
    const [cfg, epoch] = await Promise.all([getStorefrontConfig(), getTokenEpoch()]);
    const token = signSessionToken(
      {
        uid: adminUser.uid,
        email: adminUser.email,
        role: 'admin',
      },
      cfg.tokenTtlDays,
      epoch
    );

    res.json({
      token,
      user: {
        id: adminUser.id,
        uid: adminUser.uid,
        email: adminUser.email,
        name: adminUser.name,
        phone: adminUser.phone,
        role: 'admin',
      },
    });
  } catch (err) {
    console.error('Admin claim/login error:', err);
    res.status(500).json({ error: 'Unable to authenticate admin console.' });
  }
});

export default router;
