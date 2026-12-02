import { Router } from 'express';
import { z } from 'zod';
import { type AuthRequest, requireAuth, requireRole } from '../auth.ts';
import { db } from '../db.ts';
import {
  calculateCartSummary,
  computeCouponDiscount,
  createNotification,
  ensureCart,
  ensureCustomerProfile,
  hydrateOrder,
} from '../helpers.ts';

export const publicCustomerRouter = Router();

// --- Public Discovery Endpoints ---
publicCustomerRouter.get('/public/home', (_req, res) => {
  const state = db.getState();
  const approvedRestaurants = state.restaurants
    .filter((r) => r.approvalStatus === 'approved')
    .sort((a, b) => b.rating - a.rating);

  const approvedIds = new Set(approvedRestaurants.map((r) => r.id));
  const trendingDishes = state.foodItems
    .filter((f) => approvedIds.has(f.restaurantId) && f.isAvailable)
    .sort((a, b) => (b.isBestseller ? 1 : 0) - (a.isBestseller ? 1 : 0) || b.rating - a.rating)
    .slice(0, 8)
    .map((f) => {
      const rest = approvedRestaurants.find((r) => r.id === f.restaurantId);
      const cat = state.foodCategories.find((c) => c.id === f.categoryId);
      return {
        ...f,
        restaurantName: rest?.name ?? '',
        categoryName: cat?.name ?? '',
      };
    });

  const activeCoupons = state.coupons.filter((c) => c.isActive);
  const categories = state.foodCategories.filter((c) => c.isActive);
  const testimonials = state.reviews
    .slice()
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 4)
    .map((rev) => {
      const rest = state.restaurants.find((r) => r.id === rev.restaurantId);
      return { ...rev, restaurantName: rest?.name ?? 'CraveO Partner' };
    });

  res.json({
    categories,
    popularRestaurants: approvedRestaurants.slice(0, 8),
    trendingDishes,
    coupons: activeCoupons,
    testimonials,
    announcement: state.settings.announcementBanner,
  });
});

publicCustomerRouter.get('/restaurants', (req, res) => {
  const state = db.getState();
  const search = String(req.query.search ?? '').trim().toLowerCase();
  const cuisine = String(req.query.cuisine ?? '').trim().toLowerCase();
  const categoryId = String(req.query.categoryId ?? '').trim();
  const minRating = Number(req.query.minRating ?? 0);
  const vegOnly = req.query.vegOnly === 'true';
  const maxPrice = req.query.maxPrice ? Number(req.query.maxPrice) : null;

  let list = state.restaurants.filter((r) => r.approvalStatus === 'approved');

  if (cuisine && cuisine !== 'all') {
    list = list.filter((r) => r.cuisine.toLowerCase().includes(cuisine));
  }
  if (minRating > 0) {
    list = list.filter((r) => r.rating >= minRating);
  }
  if (vegOnly) {
    list = list.filter((r) => {
      if (r.isPureVeg) return true;
      return state.foodItems.some((f) => f.restaurantId === r.id && f.isVeg && f.isAvailable);
    });
  }
  if (categoryId) {
    list = list.filter((r) =>
      state.foodItems.some((f) => f.restaurantId === r.id && f.categoryId === categoryId && f.isAvailable)
    );
  }
  if (maxPrice !== null && !Number.isNaN(maxPrice) && maxPrice > 0) {
    list = list.filter((r) =>
      state.foodItems.some((f) => f.restaurantId === r.id && f.price <= maxPrice && f.isAvailable)
    );
  }
  if (search) {
    list = list.filter((r) => {
      const matchesRest =
        r.name.toLowerCase().includes(search) ||
        r.cuisine.toLowerCase().includes(search) ||
        r.address.toLowerCase().includes(search);
      const matchesFood = state.foodItems.some(
        (f) =>
          f.restaurantId === r.id &&
          (f.name.toLowerCase().includes(search) || f.description.toLowerCase().includes(search))
      );
      return matchesRest || matchesFood;
    });
  }

  // Also return matching dishes if searching
  const matchingDishes = search
    ? state.foodItems
        .filter(
          (f) =>
            f.isAvailable &&
            list.some((r) => r.id === f.restaurantId) &&
            (f.name.toLowerCase().includes(search) || f.description.toLowerCase().includes(search)) &&
            (!vegOnly || f.isVeg) &&
            (maxPrice === null || f.price <= maxPrice)
        )
        .map((f) => ({
          ...f,
          restaurantName: state.restaurants.find((r) => r.id === f.restaurantId)?.name ?? '',
        }))
    : [];

  res.json({
    restaurants: list.sort((a, b) => b.rating - a.rating),
    matchingDishes,
    categories: state.foodCategories.filter((c) => c.isActive),
  });
});

publicCustomerRouter.get('/restaurants/:id', (req, res) => {
  const state = db.getState();
  const restaurant = state.restaurants.find(
    (r) => r.id === req.params.id && r.approvalStatus === 'approved'
  );
  if (!restaurant) {
    res.status(404).json({ error: 'Restaurant not found.' });
    return;
  }

  const menu = state.foodItems
    .filter((f) => f.restaurantId === restaurant.id)
    .map((f) => ({
      ...f,
      categoryName: state.foodCategories.find((c) => c.id === f.categoryId)?.name ?? 'Specials',
    }));

  const reviews = state.reviews
    .filter((rev) => rev.restaurantId === restaurant.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  res.json({ restaurant, menu, reviews });
});

publicCustomerRouter.post('/contact', (req, res) => {
  const schema = z.object({
    name: z.string().trim().min(2).max(80),
    email: z.string().trim().email(),
    subject: z.string().trim().min(3).max(120),
    message: z.string().trim().min(8).max(1500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid inquiry' });
    return;
  }

  const ticket = db.mutate((draft) => {
    const now = new Date().toISOString();
    const record = {
      id: db.nextId('tkt'),
      userId: null,
      name: parsed.data.name,
      email: parsed.data.email,
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: 'Open' as const,
      adminReply: null,
      createdAt: now,
      updatedAt: now,
    };
    draft.supportTickets.unshift(record);
    return record;
  });

  res.status(201).json({ ticket, message: 'Thank you! Your message has been received by CraveO support.' });
});

// --- Customer Cart Endpoints ---
publicCustomerRouter.get('/cart', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const state = db.getState();
  const cust = state.customers.find((c) => c.userId === req.authUser!.id);
  if (!cust) {
    res.json(calculateCartSummary(state, ''));
    return;
  }
  res.json(calculateCartSummary(state, cust.id));
});

publicCustomerRouter.post('/cart/items', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const schema = z.object({
    foodItemId: z.string().min(1),
    quantity: z.number().int().min(1).max(20).default(1),
    replaceCart: z.boolean().optional(),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid cart item payload' });
    return;
  }

  const state = db.getState();
  const food = state.foodItems.find((f) => f.id === parsed.data.foodItemId);
  if (!food || !food.isAvailable) {
    res.status(404).json({ error: 'This dish is currently unavailable.' });
    return;
  }
  const rest = state.restaurants.find(
    (r) => r.id === food.restaurantId && r.approvalStatus === 'approved'
  );
  if (!rest || !rest.isOpen) {
    res.status(400).json({ error: 'This restaurant is currently closed for ordering.' });
    return;
  }

  const result = db.mutate((draft) => {
    const cust = ensureCustomerProfile(draft, req.authUser!.id);
    const cart = ensureCart(draft, cust.id);
    const existingItems = draft.cartItems.filter((ci) => ci.cartId === cart.id);

    if (cart.restaurantId && cart.restaurantId !== food.restaurantId && existingItems.length > 0) {
      if (!parsed.data.replaceCart) {
        return { conflict: true as const, currentRestaurantId: cart.restaurantId };
      }
      draft.cartItems = draft.cartItems.filter((ci) => ci.cartId !== cart.id);
      cart.couponCode = null;
    }

    cart.restaurantId = food.restaurantId;
    cart.updatedAt = new Date().toISOString();

    const item = draft.cartItems.find(
      (ci) => ci.cartId === cart.id && ci.foodItemId === food.id
    );
    if (item) {
      item.quantity = Math.min(20, item.quantity + parsed.data.quantity);
    } else {
      draft.cartItems.push({
        id: db.nextId('ci'),
        cartId: cart.id,
        foodItemId: food.id,
        quantity: parsed.data.quantity,
      });
    }

    return { conflict: false as const, summary: calculateCartSummary(draft, cust.id) };
  });

  if (result.conflict) {
    res.status(409).json({
      error: 'Your cart contains items from another restaurant. Replace cart to add this item?',
      requiresReplace: true,
    });
    return;
  }

  res.json(result.summary);
});

publicCustomerRouter.patch('/cart/items/:id', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const quantity = Number(req.body?.quantity);
  if (!Number.isInteger(quantity) || quantity < 0 || quantity > 20) {
    res.status(400).json({ error: 'Quantity must be between 0 and 20.' });
    return;
  }

  const summary = db.mutate((draft) => {
    const cust = ensureCustomerProfile(draft, req.authUser!.id);
    const cart = ensureCart(draft, cust.id);
    const item = draft.cartItems.find((ci) => ci.id === req.params.id && ci.cartId === cart.id);
    if (!item) return null;

    if (quantity === 0) {
      draft.cartItems = draft.cartItems.filter((ci) => ci.id !== item.id);
    } else {
      item.quantity = quantity;
    }

    const remaining = draft.cartItems.filter((ci) => ci.cartId === cart.id);
    if (remaining.length === 0) {
      cart.restaurantId = null;
      cart.couponCode = null;
    }
    cart.updatedAt = new Date().toISOString();
    return calculateCartSummary(draft, cust.id);
  });

  if (!summary) {
    res.status(404).json({ error: 'Cart item not found.' });
    return;
  }
  res.json(summary);
});

publicCustomerRouter.delete('/cart/items/:id', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const summary = db.mutate((draft) => {
    const cust = ensureCustomerProfile(draft, req.authUser!.id);
    const cart = ensureCart(draft, cust.id);
    draft.cartItems = draft.cartItems.filter(
      (ci) => !(ci.id === req.params.id && ci.cartId === cart.id)
    );
    const remaining = draft.cartItems.filter((ci) => ci.cartId === cart.id);
    if (remaining.length === 0) {
      cart.restaurantId = null;
      cart.couponCode = null;
    }
    cart.updatedAt = new Date().toISOString();
    return calculateCartSummary(draft, cust.id);
  });
  res.json(summary);
});

publicCustomerRouter.delete('/cart', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const summary = db.mutate((draft) => {
    const cust = ensureCustomerProfile(draft, req.authUser!.id);
    const cart = ensureCart(draft, cust.id);
    draft.cartItems = draft.cartItems.filter((ci) => ci.cartId !== cart.id);
    cart.restaurantId = null;
    cart.couponCode = null;
    cart.updatedAt = new Date().toISOString();
    return calculateCartSummary(draft, cust.id);
  });
  res.json(summary);
});

publicCustomerRouter.post('/cart/apply-coupon', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : '';
  const state = db.getState();
  const cust = state.customers.find((c) => c.userId === req.authUser!.id);
  if (!cust) {
    res.status(400).json({ error: 'Cart is empty.' });
    return;
  }

  if (!code) {
    const summary = db.mutate((draft) => {
      const cart = ensureCart(draft, cust.id);
      cart.couponCode = null;
      return calculateCartSummary(draft, cust.id);
    });
    res.json(summary);
    return;
  }

  const currentSummary = calculateCartSummary(state, cust.id);
  const coupon = state.coupons.find((c) => c.code.toUpperCase() === code && c.isActive);
  if (!coupon) {
    res.status(404).json({ error: `Coupon "${code}" is invalid or expired.` });
    return;
  }
  if (currentSummary.subtotal < coupon.minOrderAmount) {
    res.status(400).json({
      error: `Minimum order of ₹${coupon.minOrderAmount} required to apply ${coupon.code}.`,
    });
    return;
  }
  const discount = computeCouponDiscount(coupon, currentSummary.subtotal);
  if (discount <= 0) {
    res.status(400).json({ error: 'Coupon is not applicable to this cart.' });
    return;
  }

  const summary = db.mutate((draft) => {
    const cart = ensureCart(draft, cust.id);
    cart.couponCode = coupon.code;
    cart.updatedAt = new Date().toISOString();
    return calculateCartSummary(draft, cust.id);
  });

  res.json(summary);
});

// --- Wishlist Endpoints ---
publicCustomerRouter.get('/wishlist', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const state = db.getState();
  const cust = state.customers.find((c) => c.userId === req.authUser!.id);
  if (!cust) {
    res.json({ items: [] });
    return;
  }
  const wishlist = state.wishlists.find((w) => w.customerId === cust.id);
  if (!wishlist) {
    res.json({ items: [] });
    return;
  }
  const items = state.wishlistItems
    .filter((wi) => wi.wishlistId === wishlist.id)
    .map((wi) => {
      const food = state.foodItems.find((f) => f.id === wi.foodItemId);
      const rest = food ? state.restaurants.find((r) => r.id === food.restaurantId) : null;
      return food
        ? {
            wishlistItemId: wi.id,
            ...food,
            restaurantName: rest?.name ?? '',
          }
        : null;
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);

  res.json({ items });
});

publicCustomerRouter.post('/wishlist/toggle', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const foodItemId = typeof req.body?.foodItemId === 'string' ? req.body.foodItemId : '';
  if (!foodItemId || !db.getState().foodItems.some((f) => f.id === foodItemId)) {
    res.status(404).json({ error: 'Food item not found.' });
    return;
  }

  const added = db.mutate((draft) => {
    const cust = ensureCustomerProfile(draft, req.authUser!.id);
    let wishlist = draft.wishlists.find((w) => w.customerId === cust.id);
    if (!wishlist) {
      wishlist = { id: db.nextId('wish'), customerId: cust.id, createdAt: new Date().toISOString() };
      draft.wishlists.push(wishlist);
    }
    const existing = draft.wishlistItems.find(
      (wi) => wi.wishlistId === wishlist!.id && wi.foodItemId === foodItemId
    );
    if (existing) {
      draft.wishlistItems = draft.wishlistItems.filter((wi) => wi.id !== existing.id);
      return false;
    }
    draft.wishlistItems.push({
      id: db.nextId('wi'),
      wishlistId: wishlist.id,
      foodItemId,
      createdAt: new Date().toISOString(),
    });
    return true;
  });

  res.json({ added, message: added ? 'Added to wishlist' : 'Removed from wishlist' });
});

// --- Addresses Endpoints ---
publicCustomerRouter.get('/addresses', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const state = db.getState();
  const cust = state.customers.find((c) => c.userId === req.authUser!.id);
  const addresses = cust ? state.addresses.filter((a) => a.customerId === cust.id) : [];
  res.json({ addresses });
});

publicCustomerRouter.post('/addresses', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const schema = z.object({
    label: z.string().trim().min(2).max(30),
    recipientName: z.string().trim().min(2).max(80),
    phone: z.string().trim().min(7).max(20),
    street: z.string().trim().min(5).max(160),
    landmark: z.string().trim().max(120).default(''),
    city: z.string().trim().min(2).max(60),
    pincode: z.string().trim().min(4).max(12),
    isDefault: z.boolean().default(false),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid address' });
    return;
  }

  const address = db.mutate((draft) => {
    const cust = ensureCustomerProfile(draft, req.authUser!.id);
    const existingCount = draft.addresses.filter((a) => a.customerId === cust.id).length;
    const makeDefault = parsed.data.isDefault || existingCount === 0;
    if (makeDefault) {
      draft.addresses.forEach((a) => {
        if (a.customerId === cust.id) a.isDefault = false;
      });
    }
    const addr = {
      id: db.nextId('addr'),
      customerId: cust.id,
      ...parsed.data,
      isDefault: makeDefault,
      createdAt: new Date().toISOString(),
    };
    draft.addresses.push(addr);
    return addr;
  });

  res.status(201).json({ address });
});

publicCustomerRouter.patch('/addresses/:id/default', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const ok = db.mutate((draft) => {
    const cust = ensureCustomerProfile(draft, req.authUser!.id);
    const target = draft.addresses.find((a) => a.id === req.params.id && a.customerId === cust.id);
    if (!target) return false;
    draft.addresses.forEach((a) => {
      if (a.customerId === cust.id) a.isDefault = a.id === target.id;
    });
    return true;
  });
  if (!ok) {
    res.status(404).json({ error: 'Address not found.' });
    return;
  }
  res.json({ success: true });
});

publicCustomerRouter.delete('/addresses/:id', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  db.mutate((draft) => {
    const cust = ensureCustomerProfile(draft, req.authUser!.id);
    draft.addresses = draft.addresses.filter(
      (a) => !(a.id === req.params.id && a.customerId === cust.id)
    );
  });
  res.json({ success: true });
});

// --- Orders, Simulated Checkout, Tracking, Cancel & Reviews ---
publicCustomerRouter.post('/orders', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const schema = z.object({
    addressId: z.string().min(1, 'Delivery address is required'),
    paymentMethod: z.enum(['COD', 'UPI', 'Card']),
    upiHandle: z.string().trim().max(80).optional(),
    cardLast4: z.string().trim().max(4).optional(),
    specialInstructions: z.string().trim().max(300).default(''),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid checkout details' });
    return;
  }

  const state = db.getState();
  const cust = state.customers.find((c) => c.userId === req.authUser!.id);
  if (!cust) {
    res.status(400).json({ error: 'Cart is empty.' });
    return;
  }

  const summary = calculateCartSummary(state, cust.id);
  if (!summary.restaurant || summary.items.length === 0) {
    res.status(400).json({ error: 'Your cart is empty.' });
    return;
  }
  if (summary.subtotal < summary.restaurant.minOrderAmount) {
    res.status(400).json({
      error: `Minimum order for ${summary.restaurant.name} is ₹${summary.restaurant.minOrderAmount}.`,
    });
    return;
  }

  const address = state.addresses.find(
    (a) => a.id === parsed.data.addressId && a.customerId === cust.id
  );
  if (!address) {
    res.status(404).json({ error: 'Selected delivery address not found.' });
    return;
  }

  const createdOrder = db.mutate((draft) => {
    const now = new Date().toISOString();
    const orderId = db.nextId('ord');
    const orderNum = `CRV-${Math.floor(1000 + Math.random() * 9000)}`;
    const rest = draft.restaurants.find((r) => r.id === summary.restaurant!.id)!;

    const isInstantPaid = parsed.data.paymentMethod === 'UPI' || parsed.data.paymentMethod === 'Card';
    const order = {
      id: orderId,
      orderNumber: orderNum,
      customerId: cust.id,
      restaurantId: rest.id,
      deliveryPartnerId: null,
      addressSnapshot: {
        label: address.label,
        recipientName: address.recipientName,
        phone: address.phone,
        street: address.street,
        landmark: address.landmark,
        city: address.city,
        pincode: address.pincode,
      },
      subtotal: summary.subtotal,
      discountAmount: summary.discountAmount,
      deliveryFee: summary.deliveryFee,
      taxAmount: summary.taxAmount,
      totalAmount: summary.totalAmount,
      couponCode: summary.coupon?.code ?? null,
      status: 'Pending' as const,
      paymentMethod: parsed.data.paymentMethod,
      paymentStatus: isInstantPaid ? ('Paid' as const) : ('Pending' as const),
      estimatedDeliveryMin: rest.deliveryTimeMin + 5,
      specialInstructions: parsed.data.specialInstructions,
      cancelReason: null,
      createdAt: now,
      updatedAt: now,
    };
    draft.orders.unshift(order);

    for (const item of summary.items) {
      draft.orderItems.push({
        id: db.nextId('oi'),
        orderId,
        foodItemId: item.foodItemId,
        name: item.name,
        price: item.price,
        quantity: item.quantity,
        isVeg: item.isVeg,
        imageUrl: item.imageUrl,
      });
    }

    const maskedMeta =
      parsed.data.paymentMethod === 'UPI'
        ? parsed.data.upiHandle || 'Simulated UPI Verified'
        : parsed.data.paymentMethod === 'Card'
        ? `Simulated Card •••• ${parsed.data.cardLast4 || '4242'}`
        : 'Pay Cash on Delivery';

    draft.payments.unshift({
      id: db.nextId('pay'),
      orderId,
      customerId: cust.id,
      method: parsed.data.paymentMethod,
      amount: summary.totalAmount,
      status: isInstantPaid ? 'Paid' : 'Pending',
      transactionRef: `${parsed.data.paymentMethod}-SIM-${Date.now().toString().slice(-6)}`,
      maskedMeta,
      createdAt: now,
    });

    draft.deliveryDetails.unshift({
      id: db.nextId('del'),
      orderId,
      deliveryPartnerId: null,
      pickupAddress: `${rest.name}, ${rest.address}, ${rest.city}`,
      dropoffAddress: `${address.street}, ${address.city} ${address.pincode}`,
      status: 'Unassigned',
      payoutAmount: Math.max(45, Math.round(summary.deliveryFee + 20)),
      assignedAt: null,
      pickedUpAt: null,
      deliveredAt: null,
      trackingNote: 'Order placed. Waiting for restaurant confirmation.',
      updatedAt: now,
    });

    // Clear cart
    if (summary.cart) {
      draft.cartItems = draft.cartItems.filter((ci) => ci.cartId !== summary.cart!.id);
      const cart = draft.carts.find((c) => c.id === summary.cart!.id);
      if (cart) {
        cart.restaurantId = null;
        cart.couponCode = null;
        cart.updatedAt = now;
      }
    }

    // Notifications for Customer and Restaurant Owner
    createNotification(draft, {
      userId: req.authUser!.id,
      title: `Order ${orderNum} Placed`,
      message: `Your order of ₹${summary.totalAmount} from ${rest.name} has been sent to the kitchen.`,
      type: 'order',
      link: '/dashboard/customer?tab=orders',
    });

    createNotification(draft, {
      userId: rest.ownerUserId,
      title: `New Order ${orderNum}`,
      message: `Incoming order worth ₹${summary.totalAmount} (${summary.items.length} items). Review now.`,
      type: 'order',
      link: '/dashboard/restaurant?tab=orders',
    });

    return hydrateOrder(draft, order);
  });

  res.status(201).json({ order: createdOrder });
});

publicCustomerRouter.get('/orders/my', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const state = db.getState();
  const cust = state.customers.find((c) => c.userId === req.authUser!.id);
  if (!cust) {
    res.json({ orders: [] });
    return;
  }
  const orders = state.orders
    .filter((o) => o.customerId === cust.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .map((o) => hydrateOrder(state, o));
  res.json({ orders });
});

publicCustomerRouter.get('/orders/:id', requireAuth, (req: AuthRequest, res) => {
  const state = db.getState();
  const order = state.orders.find((o) => o.id === req.params.id || o.orderNumber === req.params.id);
  if (!order) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const user = req.authUser!;
  if (user.role === 'customer') {
    const cust = state.customers.find((c) => c.userId === user.id);
    if (!cust || order.customerId !== cust.id) {
      res.status(403).json({ error: 'Access denied to this order.' });
      return;
    }
  } else if (user.role === 'restaurant') {
    const rest = state.restaurants.find((r) => r.ownerUserId === user.id);
    if (!rest || order.restaurantId !== rest.id) {
      res.status(403).json({ error: 'Access denied to this order.' });
      return;
    }
  } else if (user.role === 'delivery_partner') {
    const dp = state.deliveryPartners.find((d) => d.userId === user.id);
    if (!dp || (order.deliveryPartnerId && order.deliveryPartnerId !== dp.id)) {
      res.status(403).json({ error: 'Access denied to this order.' });
      return;
    }
  }

  res.json({ order: hydrateOrder(state, order) });
});

publicCustomerRouter.post('/orders/:id/cancel', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim() : 'Cancelled by customer';
  const state = db.getState();
  const cust = state.customers.find((c) => c.userId === req.authUser!.id);
  const order = state.orders.find((o) => o.id === req.params.id);

  if (!cust || !order || order.customerId !== cust.id) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  if (!['Pending', 'Accepted'].includes(order.status)) {
    res.status(400).json({
      error: `Order ${order.orderNumber} cannot be cancelled because it is already "${order.status}".`,
    });
    return;
  }

  const updated = db.mutate((draft) => {
    const target = draft.orders.find((o) => o.id === order.id)!;
    const now = new Date().toISOString();
    target.status = 'Cancelled';
    target.cancelReason = reason;
    target.updatedAt = now;
    if (target.paymentStatus === 'Paid') {
      target.paymentStatus = 'Refunded';
      const pay = draft.payments.find((p) => p.orderId === target.id);
      if (pay) pay.status = 'Refunded';
    }

    const del = draft.deliveryDetails.find((d) => d.orderId === target.id);
    if (del) {
      del.trackingNote = 'Order cancelled by customer.';
      del.updatedAt = now;
    }

    const rest = draft.restaurants.find((r) => r.id === target.restaurantId);
    if (rest) {
      createNotification(draft, {
        userId: rest.ownerUserId,
        title: `Order ${target.orderNumber} Cancelled`,
        message: `Customer cancelled order ${target.orderNumber}. Reason: ${reason}`,
        type: 'order',
        link: '/dashboard/restaurant?tab=orders',
      });
    }

    createNotification(draft, {
      userId: req.authUser!.id,
      title: `Order ${target.orderNumber} Cancelled`,
      message:
        target.paymentStatus === 'Refunded'
          ? 'Your order was cancelled and the simulated payment was marked Refunded.'
          : 'Your order has been cancelled.',
      type: 'payment',
      link: '/dashboard/customer?tab=orders',
    });

    return hydrateOrder(draft, target);
  });

  res.json({ order: updated });
});

publicCustomerRouter.post('/orders/:id/reorder', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const state = db.getState();
  const cust = state.customers.find((c) => c.userId === req.authUser!.id);
  const order = state.orders.find((o) => o.id === req.params.id);
  if (!cust || !order || order.customerId !== cust.id) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }

  const pastItems = state.orderItems.filter((oi) => oi.orderId === order.id);
  const availableItems = pastItems.filter((oi) =>
    state.foodItems.some((f) => f.id === oi.foodItemId && f.isAvailable)
  );
  if (availableItems.length === 0) {
    res.status(400).json({ error: 'Items from this order are currently unavailable.' });
    return;
  }

  const summary = db.mutate((draft) => {
    const cart = ensureCart(draft, cust.id);
    draft.cartItems = draft.cartItems.filter((ci) => ci.cartId !== cart.id);
    cart.restaurantId = order.restaurantId;
    cart.couponCode = null;
    cart.updatedAt = new Date().toISOString();

    for (const item of availableItems) {
      draft.cartItems.push({
        id: db.nextId('ci'),
        cartId: cart.id,
        foodItemId: item.foodItemId,
        quantity: item.quantity,
      });
    }
    return calculateCartSummary(draft, cust.id);
  });

  res.json(summary);
});

publicCustomerRouter.post('/reviews', requireAuth, requireRole('customer'), (req: AuthRequest, res) => {
  const schema = z.object({
    orderId: z.string().min(1),
    rating: z.number().int().min(1).max(5),
    comment: z.string().trim().min(3).max(500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid review' });
    return;
  }

  const state = db.getState();
  const cust = state.customers.find((c) => c.userId === req.authUser!.id);
  const order = state.orders.find((o) => o.id === parsed.data.orderId);
  if (!cust || !order || order.customerId !== cust.id) {
    res.status(404).json({ error: 'Order not found.' });
    return;
  }
  if (order.status !== 'Delivered') {
    res.status(400).json({ error: 'You can review an order only after it is delivered.' });
    return;
  }
  if (state.reviews.some((r) => r.orderId === order.id)) {
    res.status(409).json({ error: 'You have already reviewed this order.' });
    return;
  }

  const review = db.mutate((draft) => {
    const rev = {
      id: db.nextId('rev'),
      orderId: order.id,
      customerId: cust.id,
      customerName: req.authUser!.name,
      restaurantId: order.restaurantId,
      rating: parsed.data.rating,
      comment: parsed.data.comment,
      createdAt: new Date().toISOString(),
    };
    draft.reviews.unshift(rev);

    const restReviews = draft.reviews.filter((r) => r.restaurantId === order.restaurantId);
    const avg = restReviews.reduce((acc, r) => acc + r.rating, 0) / restReviews.length;
    const rest = draft.restaurants.find((r) => r.id === order.restaurantId);
    if (rest) {
      rest.rating = Number(avg.toFixed(1));
      rest.reviewCount = restReviews.length;
    }
    return rev;
  });

  res.status(201).json({ review });
});

// --- Notifications Endpoints (All authenticated roles) ---
publicCustomerRouter.get('/notifications', requireAuth, (req: AuthRequest, res) => {
  const notifications = db
    .getState()
    .notifications.filter((n) => n.userId === req.authUser!.id)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({
    notifications,
    unreadCount: notifications.filter((n) => !n.isRead).length,
  });
});

publicCustomerRouter.patch('/notifications/:id/read', requireAuth, (req: AuthRequest, res) => {
  db.mutate((draft) => {
    const notif = draft.notifications.find(
      (n) => n.id === req.params.id && n.userId === req.authUser!.id
    );
    if (notif) notif.isRead = true;
  });
  res.json({ success: true });
});

publicCustomerRouter.patch('/notifications/read-all', requireAuth, (req: AuthRequest, res) => {
  db.mutate((draft) => {
    draft.notifications.forEach((n) => {
      if (n.userId === req.authUser!.id) n.isRead = true;
    });
  });
  res.json({ success: true });
});

// --- Customer Support Tickets ---
publicCustomerRouter.get('/support/tickets/my', requireAuth, (req: AuthRequest, res) => {
  const tickets = db
    .getState()
    .supportTickets.filter((t) => t.userId === req.authUser!.id || t.email === req.authUser!.email)
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  res.json({ tickets });
});

publicCustomerRouter.post('/support/tickets', requireAuth, (req: AuthRequest, res) => {
  const schema = z.object({
    subject: z.string().trim().min(3).max(120),
    message: z.string().trim().min(6).max(1500),
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid ticket' });
    return;
  }

  const ticket = db.mutate((draft) => {
    const now = new Date().toISOString();
    const record = {
      id: db.nextId('tkt'),
      userId: req.authUser!.id,
      name: req.authUser!.name,
      email: req.authUser!.email,
      subject: parsed.data.subject,
      message: parsed.data.message,
      status: 'Open' as const,
      adminReply: null,
      createdAt: now,
      updatedAt: now,
    };
    draft.supportTickets.unshift(record);
    return record;
  });

  res.status(201).json({ ticket });
});
