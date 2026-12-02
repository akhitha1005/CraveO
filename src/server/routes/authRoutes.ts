import crypto from 'node:crypto';
import { Router } from 'express';
import { z } from 'zod';
import {
  type AuthRequest,
  hashPassword,
  requireAuth,
  signToken,
  toPublicUser,
  verifyPassword,
} from '../auth.ts';
import { db } from '../db.ts';
import { createNotification, ensureCustomerProfile } from '../helpers.ts';

export const authRouter = Router();

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(80),
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  phone: z.string().trim().min(7, 'Phone number is required').max(20),
  password: z.string().min(6, 'Password must be at least 6 characters').max(100),
  role: z.enum(['customer', 'restaurant', 'delivery_partner']).default('customer'),
  restaurantName: z.string().trim().max(100).optional(),
  cuisine: z.string().trim().max(80).optional(),
  restaurantAddress: z.string().trim().max(160).optional(),
  city: z.string().trim().max(60).optional(),
  vehicleType: z.string().trim().max(50).optional(),
  vehicleNumber: z.string().trim().max(30).optional(),
});

authRouter.post('/register', (req, res) => {
  const parsed = registerSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid registration data' });
    return;
  }

  const data = parsed.data;
  const existing = db.getState().users.find((u) => u.email === data.email);
  if (existing) {
    res.status(409).json({ error: 'An account with this email already exists.' });
    return;
  }

  const now = new Date().toISOString();
  const userId = db.nextId('usr');
  const passwordHash = hashPassword(data.password);

  const created = db.mutate((draft) => {
    const newUser = {
      id: userId,
      name: data.name,
      email: data.email,
      phone: data.phone,
      passwordHash,
      role: data.role,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    draft.users.push(newUser);

    if (data.role === 'customer') {
      ensureCustomerProfile(draft, userId);
    } else if (data.role === 'restaurant') {
      const restId = db.nextId('rest');
      draft.restaurants.push({
        id: restId,
        ownerUserId: userId,
        name: data.restaurantName || `${data.name}'s Kitchen`,
        cuisine: data.cuisine || 'Multi-Cuisine',
        description: 'Freshly prepared dishes crafted for local delivery on CraveO.',
        address: data.restaurantAddress || 'Main Avenue, Central District',
        city: data.city || 'Hyderabad',
        phone: data.phone,
        imageUrl: '/src/assets/images/dish_butter_chicken_1796194079748.jpg',
        rating: 4.5,
        reviewCount: 0,
        deliveryTimeMin: 30,
        minOrderAmount: 149,
        deliveryFee: draft.settings.baseDeliveryFee,
        isOpen: true,
        isPureVeg: false,
        approvalStatus: 'pending',
        createdAt: now,
        updatedAt: now,
      });

      const admins = draft.users.filter((u) => u.role === 'admin');
      for (const admin of admins) {
        createNotification(draft, {
          userId: admin.id,
          title: 'New Restaurant Registration',
          message: `${data.restaurantName || data.name} submitted a restaurant account for approval.`,
          type: 'system',
          link: '/dashboard/admin?tab=restaurants',
        });
      }
    } else if (data.role === 'delivery_partner') {
      draft.deliveryPartners.push({
        id: db.nextId('dp'),
        userId,
        vehicleType: data.vehicleType || 'Two-Wheeler',
        vehicleNumber: data.vehicleNumber || 'TS 09 CR 1001',
        isOnline: true,
        currentZone: data.city || 'Hyderabad Central',
        totalDeliveries: 0,
        totalEarnings: 0,
        rating: 5.0,
        createdAt: now,
      });
    }

    createNotification(draft, {
      userId,
      title: 'Welcome to CraveO',
      message: 'Your account is ready. Explore fresh dishes or manage your workspace.',
      type: 'system',
    });

    return toPublicUser(newUser);
  });

  const token = signToken(created.id, created.role);
  res.status(201).json({ token, user: created });
});

const loginSchema = z.object({
  email: z.string().trim().email('Valid email is required').toLowerCase(),
  password: z.string().min(1, 'Password is required'),
});

authRouter.post('/login', (req, res) => {
  const parsed = loginSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid login credentials' });
    return;
  }

  const user = db.getState().users.find((u) => u.email === parsed.data.email);
  if (!user || !verifyPassword(parsed.data.password, user.passwordHash)) {
    res.status(401).json({ error: 'Invalid email or password.' });
    return;
  }

  if (!user.isActive) {
    res.status(403).json({ error: 'This account has been deactivated. Contact support.' });
    return;
  }

  const token = signToken(user.id, user.role);
  res.json({ token, user: toPublicUser(user) });
});

authRouter.post('/forgot-password', (req, res) => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (!email) {
    res.status(400).json({ error: 'Email is required.' });
    return;
  }

  const existing = db.getState().users.find((u) => u.email === email);
  if (!existing) {
    // Generic message to prevent account enumeration
    res.json({
      message: 'If an account matches that email, a password reset code has been generated.',
    });
    return;
  }

  const resetCode = crypto.randomBytes(3).toString('hex').toUpperCase();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

  db.mutate((draft) => {
    const user = draft.users.find((u) => u.id === existing.id);
    if (user) {
      user.resetToken = resetCode;
      user.resetTokenExpiresAt = expiresAt;
      user.updatedAt = new Date().toISOString();
    }
  });

  res.json({
    message: 'Password reset code generated. Enter it below within 15 minutes.',
    // Academic project preview helper since no SMTP server is configured
    demoResetCode: resetCode,
  });
});

const resetSchema = z.object({
  email: z.string().trim().email().toLowerCase(),
  code: z.string().trim().min(4),
  newPassword: z.string().min(6, 'New password must be at least 6 characters').max(100),
});

authRouter.post('/reset-password', (req, res) => {
  const parsed = resetSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid reset request' });
    return;
  }

  const { email, code, newPassword } = parsed.data;
  const user = db.getState().users.find((u) => u.email === email);
  if (
    !user ||
    !user.resetToken ||
    user.resetToken !== code.toUpperCase() ||
    !user.resetTokenExpiresAt ||
    new Date(user.resetTokenExpiresAt).getTime() < Date.now()
  ) {
    res.status(400).json({ error: 'Invalid or expired reset code.' });
    return;
  }

  db.mutate((draft) => {
    const target = draft.users.find((u) => u.id === user.id);
    if (target) {
      target.passwordHash = hashPassword(newPassword);
      target.resetToken = null;
      target.resetTokenExpiresAt = null;
      target.updatedAt = new Date().toISOString();
    }
  });

  res.json({ message: 'Password updated successfully. You can now sign in.' });
});

authRouter.get('/me', requireAuth, (req: AuthRequest, res) => {
  const user = req.authUser!;
  const state = db.getState();
  let roleProfile: unknown = null;

  if (user.role === 'customer') {
    roleProfile = state.customers.find((c) => c.userId === user.id) ?? null;
  } else if (user.role === 'restaurant') {
    roleProfile = state.restaurants.find((r) => r.ownerUserId === user.id) ?? null;
  } else if (user.role === 'delivery_partner') {
    roleProfile = state.deliveryPartners.find((d) => d.userId === user.id) ?? null;
  }

  res.json({ user, roleProfile });
});

const profileUpdateSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  phone: z.string().trim().min(7).max(20).optional(),
  defaultCity: z.string().trim().max(60).optional(),
  dietaryPreference: z.enum(['all', 'veg', 'non_veg']).optional(),
});

authRouter.patch('/profile', requireAuth, (req: AuthRequest, res) => {
  const parsed = profileUpdateSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile data' });
    return;
  }

  const updated = db.mutate((draft) => {
    const user = draft.users.find((u) => u.id === req.authUser!.id);
    if (!user) return null;
    if (parsed.data.name) user.name = parsed.data.name;
    if (parsed.data.phone) user.phone = parsed.data.phone;
    user.updatedAt = new Date().toISOString();

    if (user.role === 'customer') {
      const cust = ensureCustomerProfile(draft, user.id);
      if (parsed.data.defaultCity) cust.defaultCity = parsed.data.defaultCity;
      if (parsed.data.dietaryPreference) cust.dietaryPreference = parsed.data.dietaryPreference;
    }

    return toPublicUser(user);
  });

  res.json({ user: updated });
});
