import { Router } from 'express';
import { z } from 'zod';
import { type AuthRequest, requireAuth, requireRole, toPublicUser } from '../auth.ts';
import { db } from '../db.ts';
import { createNotification, hydrateOrder } from '../helpers.ts';

export const roleRouter = Router();

function getLast7DaysChart(orders: { createdAt: string; totalAmount: number; status: string }[]) {
  const days: { date: string; label: string; orders: number; revenue: number }[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = d.toISOString().slice(0, 10);
    const label = d.toLocaleDateString('en-IN', { weekday: 'short' });
    days.push({ date: key, label, orders: 0, revenue: 0 });
  }
  for (const ord of orders) {
    const key = ord.createdAt.slice(0, 10);
    const bucket = days.find((d) => d.date === key);
    if (bucket) {
      bucket.orders += 1;
      if (ord.status !== 'Cancelled' && ord.status !== 'Rejected') {
        bucket.revenue += ord.totalAmount;
      }
    }
  }
  return days;
}

// ==========================================
// 1. RESTAURANT OWNER PORTAL
// ==========================================
roleRouter.get(
  '/restaurant-portal/overview',
  requireAuth,
  requireRole('restaurant'),
  (req: AuthRequest, res) => {
    const state = db.getState();
    const restaurant = state.restaurants.find((r) => r.ownerUserId === req.authUser!.id);
    if (!restaurant) {
      res.status(404).json({ error: 'Restaurant profile not found.' });
      return;
    }

    const myOrders = state.orders
      .filter((o) => o.restaurantId === restaurant.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    const todayKey = new Date().toISOString().slice(0, 10);
    const todayOrders = myOrders.filter(
      (o) =>
        o.createdAt.slice(0, 10) === todayKey &&
        o.status !== 'Cancelled' &&
        o.status !== 'Rejected'
    );
    const todaysSales = todayOrders.reduce((acc, o) => acc + o.totalAmount, 0);
    const pendingOrders = myOrders.filter((o) =>
      ['Pending', 'Accepted', 'Preparing'].includes(o.status)
    ).length;
    const completedOrders = myOrders.filter((o) => o.status === 'Delivered').length;
    const totalRevenue = myOrders
      .filter((o) => o.status !== 'Cancelled' && o.status !== 'Rejected')
      .reduce((acc, o) => acc + o.totalAmount, 0);

    const menuItems = state.foodItems
      .filter((f) => f.restaurantId === restaurant.id)
      .map((f) => ({
        ...f,
        categoryName: state.foodCategories.find((c) => c.id === f.categoryId)?.name ?? 'General',
      }));

    const reviews = state.reviews
      .filter((r) => r.restaurantId === restaurant.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

    res.json({
      restaurant,
      kpis: {
        totalOrders: myOrders.length,
        todaysSales,
        totalRevenue,
        pendingOrders,
        completedOrders,
      },
      salesChart: getLast7DaysChart(myOrders),
      orders: myOrders.map((o) => hydrateOrder(state, o)),
      menuItems,
      categories: state.foodCategories,
      reviews,
    });
  }
);

roleRouter.patch(
  '/restaurant-portal/profile',
  requireAuth,
  requireRole('restaurant'),
  (req: AuthRequest, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(100).optional(),
      cuisine: z.string().trim().min(2).max(80).optional(),
      description: z.string().trim().max(400).optional(),
      address: z.string().trim().min(4).max(160).optional(),
      city: z.string().trim().min(2).max(60).optional(),
      phone: z.string().trim().min(7).max(20).optional(),
      deliveryTimeMin: z.number().int().min(10).max(120).optional(),
      minOrderAmount: z.number().min(0).max(5000).optional(),
      deliveryFee: z.number().min(0).max(500).optional(),
      isOpen: z.boolean().optional(),
      isPureVeg: z.boolean().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile update' });
      return;
    }

    const updated = db.mutate((draft) => {
      const rest = draft.restaurants.find((r) => r.ownerUserId === req.authUser!.id);
      if (!rest) return null;
      Object.assign(rest, parsed.data, { updatedAt: new Date().toISOString() });
      return rest;
    });

    if (!updated) {
      res.status(404).json({ error: 'Restaurant not found.' });
      return;
    }
    res.json({ restaurant: updated });
  }
);

const foodItemSchema = z.object({
  name: z.string().trim().min(2).max(100),
  description: z.string().trim().min(4).max(400),
  categoryId: z.string().min(1),
  price: z.number().min(10).max(10000),
  imageUrl: z.string().trim().max(700000).optional(),
  isVeg: z.boolean().default(true),
  isAvailable: z.boolean().default(true),
  isBestseller: z.boolean().default(false),
  prepTimeMin: z.number().int().min(5).max(120).default(15),
});

roleRouter.post(
  '/restaurant-portal/menu',
  requireAuth,
  requireRole('restaurant'),
  (req: AuthRequest, res) => {
    const parsed = foodItemSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid menu item' });
      return;
    }

    const safeImg = parsed.data.imageUrl?.trim() || '/src/assets/images/dish_butter_chicken_1796194079748.jpg';
    if (
      !safeImg.startsWith('/src/') &&
      !safeImg.startsWith('https://') &&
      !safeImg.startsWith('data:image/')
    ) {
      res.status(400).json({ error: 'Invalid image format. Upload an image file or provide an HTTPS path.' });
      return;
    }

    const item = db.mutate((draft) => {
      const rest = draft.restaurants.find((r) => r.ownerUserId === req.authUser!.id);
      if (!rest) return null;
      const now = new Date().toISOString();
      const newItem = {
        id: db.nextId('food'),
        restaurantId: rest.id,
        categoryId: parsed.data.categoryId,
        name: parsed.data.name,
        description: parsed.data.description,
        price: parsed.data.price,
        imageUrl: safeImg,
        isVeg: parsed.data.isVeg,
        isAvailable: parsed.data.isAvailable,
        isBestseller: parsed.data.isBestseller,
        prepTimeMin: parsed.data.prepTimeMin,
        rating: 4.5,
        createdAt: now,
        updatedAt: now,
      };
      draft.foodItems.unshift(newItem);
      return newItem;
    });

    if (!item) {
      res.status(404).json({ error: 'Restaurant not found.' });
      return;
    }
    res.status(201).json({ item });
  }
);

roleRouter.patch(
  '/restaurant-portal/menu/:id',
  requireAuth,
  requireRole('restaurant'),
  (req: AuthRequest, res) => {
    const parsed = foodItemSchema.partial().safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid menu item update' });
      return;
    }

    const updated = db.mutate((draft) => {
      const rest = draft.restaurants.find((r) => r.ownerUserId === req.authUser!.id);
      if (!rest) return null;
      const item = draft.foodItems.find(
        (f) => f.id === req.params.id && f.restaurantId === rest.id
      );
      if (!item) return null;
      Object.assign(item, parsed.data, { updatedAt: new Date().toISOString() });
      return item;
    });

    if (!updated) {
      res.status(404).json({ error: 'Menu item not found for your restaurant.' });
      return;
    }
    res.json({ item: updated });
  }
);

roleRouter.delete(
  '/restaurant-portal/menu/:id',
  requireAuth,
  requireRole('restaurant'),
  (req: AuthRequest, res) => {
    const deleted = db.mutate((draft) => {
      const rest = draft.restaurants.find((r) => r.ownerUserId === req.authUser!.id);
      if (!rest) return false;
      const before = draft.foodItems.length;
      draft.foodItems = draft.foodItems.filter(
        (f) => !(f.id === req.params.id && f.restaurantId === rest.id)
      );
      return draft.foodItems.length < before;
    });
    if (!deleted) {
      res.status(404).json({ error: 'Menu item not found.' });
      return;
    }
    res.json({ success: true });
  }
);

roleRouter.post(
  '/restaurant-portal/categories',
  requireAuth,
  requireRole('restaurant', 'admin'),
  (req, res) => {
    const schema = z.object({
      name: z.string().trim().min(2).max(60),
      description: z.string().trim().max(160).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Valid category name required.' });
      return;
    }

    const category = db.mutate((draft) => {
      const slug = parsed.data.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const cat = {
        id: db.nextId('cat'),
        name: parsed.data.name,
        slug,
        description: parsed.data.description,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      draft.foodCategories.push(cat);
      return cat;
    });
    res.status(201).json({ category });
  }
);

roleRouter.patch(
  '/restaurant-portal/orders/:id/status',
  requireAuth,
  requireRole('restaurant'),
  (req: AuthRequest, res) => {
    const schema = z.object({
      status: z.enum(['Accepted', 'Preparing', 'Ready for Pickup', 'Delivered', 'Rejected']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid order status transition.' });
      return;
    }

    const result = db.mutate((draft) => {
      const rest = draft.restaurants.find((r) => r.ownerUserId === req.authUser!.id);
      if (!rest) return { error: 'Restaurant not found' };
      const order = draft.orders.find(
        (o) => o.id === req.params.id && o.restaurantId === rest.id
      );
      if (!order) return { error: 'Order not found' };

      const now = new Date().toISOString();
      order.status = parsed.data.status;
      order.updatedAt = now;

      if (parsed.data.status === 'Rejected' && order.paymentStatus === 'Paid') {
        order.paymentStatus = 'Refunded';
        const pay = draft.payments.find((p) => p.orderId === order.id);
        if (pay) pay.status = 'Refunded';
      }
      if (parsed.data.status === 'Delivered') {
        order.paymentStatus = 'Paid';
        const pay = draft.payments.find((p) => p.orderId === order.id);
        if (pay) pay.status = 'Paid';
      }

      const del = draft.deliveryDetails.find((d) => d.orderId === order.id);
      if (del) {
        del.trackingNote =
          parsed.data.status === 'Accepted'
            ? 'Kitchen confirmed your order.'
            : parsed.data.status === 'Preparing'
            ? 'Chef is freshly preparing your dishes.'
            : parsed.data.status === 'Ready for Pickup'
            ? 'Order packed and ready for delivery partner pickup.'
            : parsed.data.status === 'Delivered'
            ? 'Order completed.'
            : 'Order declined by restaurant.';
        del.updatedAt = now;
      }

      const cust = draft.customers.find((c) => c.id === order.customerId);
      if (cust) {
        createNotification(draft, {
          userId: cust.userId,
          title: `Order ${order.orderNumber}: ${parsed.data.status}`,
          message: `${rest.name} updated your order status to ${parsed.data.status}.`,
          type: 'order',
          link: '/dashboard/customer?tab=orders',
        });
      }

      if (parsed.data.status === 'Ready for Pickup') {
        const onlinePartners = draft.deliveryPartners.filter((dp) => dp.isOnline);
        for (const dp of onlinePartners) {
          createNotification(draft, {
            userId: dp.userId,
            title: `Delivery Available: ${order.orderNumber}`,
            message: `Pickup at ${rest.name} (${rest.address}). Payout ₹${del?.payoutAmount ?? 55}.`,
            type: 'delivery',
            link: '/dashboard/delivery',
          });
        }
      }

      return { order: hydrateOrder(draft, order) };
    });

    if ('error' in result) {
      res.status(404).json({ error: result.error });
      return;
    }
    res.json(result);
  }
);

// ==========================================
// 2. DELIVERY PARTNER PORTAL
// ==========================================
roleRouter.get(
  '/delivery/overview',
  requireAuth,
  requireRole('delivery_partner'),
  (req: AuthRequest, res) => {
    const state = db.getState();
    const partner = state.deliveryPartners.find((dp) => dp.userId === req.authUser!.id);
    if (!partner) {
      res.status(404).json({ error: 'Delivery partner profile not found.' });
      return;
    }

    const availableOrders = state.orders
      .filter((o) => o.status === 'Ready for Pickup' && !o.deliveryPartnerId)
      .map((o) => hydrateOrder(state, o));

    const activeOrders = state.orders
      .filter(
        (o) =>
          o.deliveryPartnerId === partner.id &&
          ['Assigned', 'Picked Up', 'Out for Delivery'].includes(o.status)
      )
      .map((o) => hydrateOrder(state, o));

    const historyOrders = state.orders
      .filter((o) => o.deliveryPartnerId === partner.id && o.status === 'Delivered')
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
      .map((o) => hydrateOrder(state, o));

    const earningsChart = getLast7DaysChart(
      historyOrders.map((h) => ({
        createdAt: h.updatedAt,
        totalAmount: h.delivery?.payoutAmount ?? 55,
        status: h.status,
      }))
    ).map((d) => ({ date: d.label, deliveries: d.orders, earnings: d.revenue }));

    res.json({
      partner,
      availableOrders,
      activeOrders,
      historyOrders,
      earningsChart,
      mapsIntegrationReady: state.settings.mapsIntegrationReady,
    });
  }
);

roleRouter.patch(
  '/delivery/availability',
  requireAuth,
  requireRole('delivery_partner'),
  (req: AuthRequest, res) => {
    const isOnline = Boolean(req.body?.isOnline);
    const partner = db.mutate((draft) => {
      const dp = draft.deliveryPartners.find((d) => d.userId === req.authUser!.id);
      if (!dp) return null;
      dp.isOnline = isOnline;
      return dp;
    });
    if (!partner) {
      res.status(404).json({ error: 'Delivery partner not found.' });
      return;
    }
    res.json({ partner });
  }
);

roleRouter.post(
  '/delivery/orders/:id/accept',
  requireAuth,
  requireRole('delivery_partner'),
  (req: AuthRequest, res) => {
    const result = db.mutate((draft) => {
      const dp = draft.deliveryPartners.find((d) => d.userId === req.authUser!.id);
      if (!dp) return { error: 'Delivery partner not found.' };
      if (!dp.isOnline) return { error: 'Switch your availability to Online to accept requests.' };

      const order = draft.orders.find((o) => o.id === req.params.id);
      if (!order || order.status !== 'Ready for Pickup' || order.deliveryPartnerId) {
        return { error: 'This delivery request is no longer available.' };
      }

      const now = new Date().toISOString();
      order.deliveryPartnerId = dp.id;
      order.status = 'Assigned';
      order.updatedAt = now;

      const del = draft.deliveryDetails.find((d) => d.orderId === order.id);
      if (del) {
        del.deliveryPartnerId = dp.id;
        del.status = 'Assigned';
        del.assignedAt = now;
        del.trackingNote = `${req.authUser!.name} accepted your delivery and is heading to the restaurant.`;
        del.updatedAt = now;
      }

      const cust = draft.customers.find((c) => c.id === order.customerId);
      if (cust) {
        createNotification(draft, {
          userId: cust.userId,
          title: `Partner Assigned for ${order.orderNumber}`,
          message: `${req.authUser!.name} is on the way to pick up your order.`,
          type: 'delivery',
          link: '/dashboard/customer?tab=orders',
        });
      }

      return { order: hydrateOrder(draft, order) };
    });

    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  }
);

roleRouter.patch(
  '/delivery/orders/:id/status',
  requireAuth,
  requireRole('delivery_partner'),
  (req: AuthRequest, res) => {
    const schema = z.object({
      status: z.enum(['Picked Up', 'Out for Delivery', 'Delivered']),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid delivery status.' });
      return;
    }

    const result = db.mutate((draft) => {
      const dp = draft.deliveryPartners.find((d) => d.userId === req.authUser!.id);
      if (!dp) return { error: 'Partner profile not found.' };

      const order = draft.orders.find(
        (o) => o.id === req.params.id && o.deliveryPartnerId === dp.id
      );
      if (!order) return { error: 'Assigned order not found.' };

      const now = new Date().toISOString();
      order.status = parsed.data.status;
      order.updatedAt = now;

      const del = draft.deliveryDetails.find((d) => d.orderId === order.id);
      if (del) {
        del.status = parsed.data.status;
        del.updatedAt = now;
        if (parsed.data.status === 'Picked Up') {
          del.pickedUpAt = now;
          del.trackingNote = 'Order picked up from restaurant.';
        } else if (parsed.data.status === 'Out for Delivery') {
          del.trackingNote = 'Partner is en route to your delivery address.';
        } else if (parsed.data.status === 'Delivered') {
          del.deliveredAt = now;
          del.trackingNote = 'Delivered to customer doorstep.';
          order.paymentStatus = 'Paid';
          const pay = draft.payments.find((p) => p.orderId === order.id);
          if (pay) pay.status = 'Paid';
          dp.totalDeliveries += 1;
          dp.totalEarnings += del.payoutAmount;
        }
      }

      const cust = draft.customers.find((c) => c.id === order.customerId);
      if (cust) {
        createNotification(draft, {
          userId: cust.userId,
          title: `Order ${order.orderNumber}: ${parsed.data.status}`,
          message: del?.trackingNote || `Order status updated to ${parsed.data.status}.`,
          type: 'delivery',
          link: '/dashboard/customer?tab=orders',
        });
      }

      return { order: hydrateOrder(draft, order) };
    });

    if ('error' in result) {
      res.status(400).json({ error: result.error });
      return;
    }
    res.json(result);
  }
);

// ==========================================
// 3. ADMIN PORTAL
// ==========================================
roleRouter.get('/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
  const state = db.getState();

  const validOrders = state.orders.filter(
    (o) => o.status !== 'Cancelled' && o.status !== 'Rejected'
  );
  const totalRevenue = validOrders.reduce((acc, o) => acc + o.totalAmount, 0);
  const pendingRestaurantApprovals = state.restaurants.filter(
    (r) => r.approvalStatus === 'pending'
  ).length;
  const cancelledOrders = state.orders.filter(
    (o) => o.status === 'Cancelled' || o.status === 'Rejected'
  ).length;

  const statusCounts = state.orders.reduce<Record<string, number>>((acc, o) => {
    acc[o.status] = (acc[o.status] || 0) + 1;
    return acc;
  }, {});
  const orderStatusChart = Object.entries(statusCounts).map(([name, value]) => ({ name, value }));

  const restaurantPerformance = state.restaurants
    .filter((r) => r.approvalStatus === 'approved')
    .map((r) => {
      const restOrders = validOrders.filter((o) => o.restaurantId === r.id);
      return {
        name: r.name.length > 16 ? `${r.name.slice(0, 14)}…` : r.name,
        orders: restOrders.length,
        revenue: restOrders.reduce((acc, o) => acc + o.totalAmount, 0),
        rating: r.rating,
      };
    });

  const users = state.users.map((u) => toPublicUser(u));
  const deliveryPartners = state.deliveryPartners.map((dp) => {
    const user = state.users.find((u) => u.id === dp.userId);
    return {
      ...dp,
      name: user?.name ?? 'Partner',
      email: user?.email ?? '',
      phone: user?.phone ?? '',
      isActive: user?.isActive ?? true,
    };
  });

  const foodItems = state.foodItems.map((f) => ({
    ...f,
    restaurantName: state.restaurants.find((r) => r.id === f.restaurantId)?.name ?? '',
    categoryName: state.foodCategories.find((c) => c.id === f.categoryId)?.name ?? '',
  }));

  res.json({
    kpis: {
      totalCustomers: state.users.filter((u) => u.role === 'customer').length,
      totalRestaurants: state.restaurants.length,
      totalDeliveryPartners: state.deliveryPartners.length,
      totalOrders: state.orders.length,
      totalRevenue,
      pendingRestaurantApprovals,
      cancelledOrders,
    },
    revenueChart: getLast7DaysChart(state.orders),
    orderStatusChart,
    restaurantPerformance,
    users,
    restaurants: state.restaurants,
    deliveryPartners,
    foodCategories: state.foodCategories,
    foodItems,
    orders: state.orders.map((o) => hydrateOrder(state, o)),
    payments: state.payments,
    reviews: state.reviews.map((r) => ({
      ...r,
      restaurantName: state.restaurants.find((rest) => rest.id === r.restaurantId)?.name ?? '',
    })),
    supportTickets: state.supportTickets,
    coupons: state.coupons,
    settings: state.settings,
  });
});

roleRouter.patch('/admin/users/:id', requireAuth, requireRole('admin'), (req: AuthRequest, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(80).optional(),
    phone: z.string().trim().min(7).max(20).optional(),
    isActive: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid user update' });
    return;
  }

  if (req.params.id === req.authUser!.id && parsed.data.isActive === false) {
    res.status(400).json({ error: 'You cannot deactivate your own admin account.' });
    return;
  }

  const updated = db.mutate((draft) => {
    const user = draft.users.find((u) => u.id === req.params.id);
    if (!user) return null;
    if (parsed.data.name !== undefined) user.name = parsed.data.name;
    if (parsed.data.phone !== undefined) user.phone = parsed.data.phone;
    if (parsed.data.isActive !== undefined) user.isActive = parsed.data.isActive;
    user.updatedAt = new Date().toISOString();
    return toPublicUser(user);
  });

  if (!updated) {
    res.status(404).json({ error: 'User not found.' });
    return;
  }
  res.json({ user: updated });
});

roleRouter.patch('/admin/restaurants/:id', requireAuth, requireRole('admin'), (req, res) => {
  const schema = z.object({
    approvalStatus: z.enum(['pending', 'approved', 'rejected']).optional(),
    isOpen: z.boolean().optional(),
    deliveryFee: z.number().min(0).max(500).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid restaurant update' });
    return;
  }

  const updated = db.mutate((draft) => {
    const rest = draft.restaurants.find((r) => r.id === req.params.id);
    if (!rest) return null;
    Object.assign(rest, parsed.data, { updatedAt: new Date().toISOString() });

    if (parsed.data.approvalStatus) {
      createNotification(draft, {
        userId: rest.ownerUserId,
        title: `Restaurant Status: ${parsed.data.approvalStatus.toUpperCase()}`,
        message:
          parsed.data.approvalStatus === 'approved'
            ? `${rest.name} is now live on CraveO!`
            : `Your restaurant registration status is now ${parsed.data.approvalStatus}.`,
        type: 'system',
        link: '/dashboard/restaurant',
      });
    }
    return rest;
  });

  if (!updated) {
    res.status(404).json({ error: 'Restaurant not found.' });
    return;
  }
  res.json({ restaurant: updated });
});

roleRouter.patch('/admin/food/:id/availability', requireAuth, requireRole('admin'), (req, res) => {
  const isAvailable = Boolean(req.body?.isAvailable);
  const item = db.mutate((draft) => {
    const food = draft.foodItems.find((f) => f.id === req.params.id);
    if (!food) return null;
    food.isAvailable = isAvailable;
    food.updatedAt = new Date().toISOString();
    return food;
  });
  if (!item) {
    res.status(404).json({ error: 'Food item not found.' });
    return;
  }
  res.json({ item });
});

roleRouter.post('/admin/orders/:id/cancel', requireAuth, requireRole('admin'), (req, res) => {
  const reason = typeof req.body?.reason === 'string' ? req.body.reason : 'Cancelled by Admin';
  const updated = db.mutate((draft) => {
    const order = draft.orders.find((o) => o.id === req.params.id);
    if (!order) return null;
    order.status = 'Cancelled';
    order.cancelReason = reason;
    order.updatedAt = new Date().toISOString();
    if (order.paymentStatus === 'Paid') {
      order.paymentStatus = 'Refunded';
      const pay = draft.payments.find((p) => p.orderId === order.id);
      if (pay) pay.status = 'Refunded';
    }
    return hydrateOrder(draft, order);
  });
  if (!updated) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  res.json({ order: updated });
});

roleRouter.patch('/admin/support/:id', requireAuth, requireRole('admin'), (req, res) => {
  const schema = z.object({
    status: z.enum(['Open', 'In Review', 'Resolved']),
    adminReply: z.string().trim().max(1000).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid ticket update' });
    return;
  }

  const updated = db.mutate((draft) => {
    const ticket = draft.supportTickets.find((t) => t.id === req.params.id);
    if (!ticket) return null;
    ticket.status = parsed.data.status;
    if (parsed.data.adminReply !== undefined) ticket.adminReply = parsed.data.adminReply;
    ticket.updatedAt = new Date().toISOString();
    if (ticket.userId) {
      createNotification(draft, {
        userId: ticket.userId,
        title: `Support Ticket Updated: ${ticket.subject}`,
        message: `Status: ${ticket.status}${ticket.adminReply ? ` — ${ticket.adminReply}` : ''}`,
        type: 'system',
        link: '/dashboard/customer?tab=support',
      });
    }
    return ticket;
  });

  if (!updated) {
    res.status(404).json({ error: 'Support ticket not found.' });
    return;
  }
  res.json({ ticket: updated });
});

roleRouter.post('/admin/coupons', requireAuth, requireRole('admin'), (req, res) => {
  const schema = z.object({
    code: z.string().trim().min(3).max(24).toUpperCase(),
    description: z.string().trim().min(4).max(160),
    discountType: z.enum(['percent', 'flat']),
    discountValue: z.number().min(1).max(1000),
    maxDiscount: z.number().min(1).max(2000),
    minOrderAmount: z.number().min(0).max(5000),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid coupon' });
    return;
  }

  const coupon = db.mutate((draft) => {
    const c = {
      id: db.nextId('coup'),
      ...parsed.data,
      isActive: true,
      expiresAt: '2027-12-31T23:59:59Z',
    };
    draft.coupons.unshift(c);
    return c;
  });
  res.status(201).json({ coupon });
});

roleRouter.patch('/admin/settings', requireAuth, requireRole('admin'), (req, res) => {
  const schema = z.object({
    baseDeliveryFee: z.number().min(0).max(200).optional(),
    freeDeliveryThreshold: z.number().min(0).max(5000).optional(),
    taxPercent: z.number().min(0).max(30).optional(),
    announcementBanner: z.string().trim().max(200).optional(),
    supportEmail: z.string().trim().email().optional(),
    supportPhone: z.string().trim().max(30).optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid system settings' });
    return;
  }

  const settings = db.mutate((draft) => {
    Object.assign(draft.settings, parsed.data);
    return draft.settings;
  });
  res.json({ settings });
});

roleRouter.post('/admin/announcements/broadcast', requireAuth, requireRole('admin'), (req, res) => {
  const schema = z.object({
    title: z.string().trim().min(3).max(100),
    message: z.string().trim().min(5).max(300),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Title and message are required.' });
    return;
  }

  const count = db.mutate((draft) => {
    const customers = draft.users.filter((u) => u.isActive && u.role !== 'admin');
    for (const u of customers) {
      createNotification(draft, {
        userId: u.id,
        title: parsed.data.title,
        message: parsed.data.message,
        type: 'promo',
      });
    }
    return customers.length;
  });

  res.json({ sentCount: count });
});
