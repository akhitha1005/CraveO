import { type Content, type FunctionDeclaration, GoogleGenAI, Type } from '@google/genai';
import { Router } from 'express';
import { type AuthRequest, optionalAuth } from '../auth.ts';
import { db } from '../db.ts';
import { createNotification } from '../helpers.ts';

export const chatRouter = Router();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('AI assistant key is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const searchRestaurantsAndFoodDecl: FunctionDeclaration = {
  name: 'search_restaurants_and_food',
  description:
    'Search approved CraveO restaurants and available menu items by keyword, cuisine, vegetarian preference, maximum price in INR, or minimum rating.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      query: {
        type: Type.STRING,
        description: 'Optional dish name, ingredient, or restaurant keyword (e.g. biryani, pizza, paneer, ramen)',
      },
      cuisine: {
        type: Type.STRING,
        description: 'Optional cuisine filter (e.g. North Indian, Italian, Biryani, Japanese)',
      },
      vegOnly: {
        type: Type.BOOLEAN,
        description: 'True if user specifically requests vegetarian food',
      },
      maxPrice: {
        type: Type.NUMBER,
        description: 'Maximum price in INR (e.g. 200 for items under ₹200)',
      },
      minRating: {
        type: Type.NUMBER,
        description: 'Minimum restaurant rating (e.g. 4.7)',
      },
      sortByRating: {
        type: Type.BOOLEAN,
        description: 'True to rank restaurants highest-rated first',
      },
    },
  },
};

const getActiveCouponsDecl: FunctionDeclaration = {
  name: 'get_active_coupons',
  description: 'Retrieve currently active promo coupons, discount amounts, and minimum order rules.',
  parameters: {
    type: Type.OBJECT,
    properties: {},
  },
};

const getPaymentAndDeliveryInfoDecl: FunctionDeclaration = {
  name: 'get_payment_and_delivery_info',
  description: 'Get supported payment methods, delivery fee policy, free delivery threshold, and support contacts.',
  parameters: {
    type: Type.OBJECT,
    properties: {},
  },
};

const getMyOrdersDecl: FunctionDeclaration = {
  name: 'get_my_orders',
  description:
    'Retrieve the authenticated customer’s recent and active orders, statuses, estimated delivery time, and payment status.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      limit: {
        type: Type.NUMBER,
        description: 'Maximum number of recent orders to return (default 5)',
      },
    },
  },
};

const getOrderHistoryRecommendationsDecl: FunctionDeclaration = {
  name: 'get_my_order_history_recommendations',
  description:
    'Analyze the authenticated customer’s past orders to recommend similar available dishes from CraveO.',
  parameters: {
    type: Type.OBJECT,
    properties: {},
  },
};

const cancelMyOrderDecl: FunctionDeclaration = {
  name: 'cancel_my_order',
  description:
    'Cancel an eligible customer order (only Pending or Accepted orders). Must only be called when the user explicitly confirms cancellation.',
  parameters: {
    type: Type.OBJECT,
    properties: {
      orderNumberOrId: {
        type: Type.STRING,
        description: 'The order number (e.g. CRV-1004) or order ID to cancel',
      },
      confirmCancellation: {
        type: Type.BOOLEAN,
        description: 'Must be true only after the customer explicitly confirmed cancelling the order.',
      },
      reason: {
        type: Type.STRING,
        description: 'Short cancellation reason',
      },
    },
    required: ['orderNumberOrId', 'confirmCancellation'],
  },
};

const TOOL_DECLARATIONS: FunctionDeclaration[] = [
  searchRestaurantsAndFoodDecl,
  getActiveCouponsDecl,
  getPaymentAndDeliveryInfoDecl,
  getMyOrdersDecl,
  getOrderHistoryRecommendationsDecl,
  cancelMyOrderDecl,
];

function executeTool(
  name: string,
  args: Record<string, unknown>,
  authUser: AuthRequest['authUser']
): Record<string, unknown> {
  const state = db.getState();

  if (name === 'search_restaurants_and_food') {
    const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
    const cuisine = typeof args.cuisine === 'string' ? args.cuisine.trim().toLowerCase() : '';
    const vegOnly = Boolean(args.vegOnly);
    const maxPrice = typeof args.maxPrice === 'number' ? args.maxPrice : null;
    const minRating = typeof args.minRating === 'number' ? args.minRating : 0;

    let restaurants = state.restaurants.filter(
      (r) => r.approvalStatus === 'approved' && r.rating >= minRating
    );
    if (cuisine) {
      restaurants = restaurants.filter((r) => r.cuisine.toLowerCase().includes(cuisine));
    }
    if (args.sortByRating) {
      restaurants = [...restaurants].sort((a, b) => b.rating - a.rating);
    }

    const approvedMap = new Map(restaurants.map((r) => [r.id, r]));

    let dishes = state.foodItems.filter((f) => {
      if (!f.isAvailable || !approvedMap.has(f.restaurantId)) return false;
      if (vegOnly && !f.isVeg) return false;
      if (maxPrice !== null && f.price > maxPrice) return false;
      if (query) {
        const restName = approvedMap.get(f.restaurantId)?.name.toLowerCase() ?? '';
        return (
          f.name.toLowerCase().includes(query) ||
          f.description.toLowerCase().includes(query) ||
          restName.includes(query)
        );
      }
      return true;
    });

    if (dishes.length === 0 && query) {
      // Fallback partial token match for minor typos/synonyms
      const tokens = query.split(/\s+/).filter((t) => t.length >= 3);
      dishes = state.foodItems.filter((f) => {
        if (!f.isAvailable || !approvedMap.has(f.restaurantId)) return false;
        if (vegOnly && !f.isVeg) return false;
        if (maxPrice !== null && f.price > maxPrice) return false;
        return tokens.some(
          (tok) =>
            f.name.toLowerCase().includes(tok) || f.description.toLowerCase().includes(tok)
        );
      });
    }

    return {
      restaurants: restaurants.slice(0, 6).map((r) => ({
        id: r.id,
        name: r.name,
        cuisine: r.cuisine,
        rating: r.rating,
        deliveryTimeMin: r.deliveryTimeMin,
        minOrderAmount: r.minOrderAmount,
        deliveryFee: r.deliveryFee,
        address: r.address,
        isOpen: r.isOpen,
        isPureVeg: r.isPureVeg,
        link: `/restaurants/${r.id}`,
      })),
      matchingDishes: dishes.slice(0, 12).map((f) => ({
        id: f.id,
        name: f.name,
        price: f.price,
        isVeg: f.isVeg,
        rating: f.rating,
        restaurantId: f.restaurantId,
        restaurantName: approvedMap.get(f.restaurantId)?.name ?? '',
        link: `/restaurants/${f.restaurantId}`,
      })),
    };
  }

  if (name === 'get_active_coupons') {
    const coupons = state.coupons
      .filter((c) => c.isActive)
      .map((c) => ({
        code: c.code,
        description: c.description,
        minOrderAmount: c.minOrderAmount,
        maxDiscount: c.maxDiscount,
      }));
    return { coupons };
  }

  if (name === 'get_payment_and_delivery_info') {
    return {
      supportedPaymentMethods: [
        'Cash on Delivery (COD)',
        'UPI (simulated academic checkout)',
        'Debit/Credit Card (simulated academic checkout; no real card details stored)',
      ],
      baseDeliveryFee: state.settings.baseDeliveryFee,
      freeDeliveryThreshold: state.settings.freeDeliveryThreshold,
      taxPercent: state.settings.taxPercent,
      supportEmail: state.settings.supportEmail,
      supportPhone: state.settings.supportPhone,
      cancellationPolicy:
        'Orders can be cancelled directly while in Pending or Accepted status. Once Preparing begins, contact support.',
    };
  }

  if (name === 'get_my_orders') {
    if (!authUser) {
      return {
        authenticated: false,
        message: 'User is not signed in. Ask the user to sign in as a customer to view personal orders.',
      };
    }
    if (authUser.role !== 'customer') {
      return {
        authenticated: true,
        message: `Signed in as ${authUser.role}. Order lookup is scoped to customer accounts.`,
      };
    }
    const cust = state.customers.find((c) => c.userId === authUser.id);
    if (!cust) return { orders: [] };
    const limit = typeof args.limit === 'number' ? Math.min(10, Math.max(1, args.limit)) : 5;
    const myOrders = state.orders
      .filter((o) => o.customerId === cust.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, limit)
      .map((o) => {
        const rest = state.restaurants.find((r) => r.id === o.restaurantId);
        const del = state.deliveryDetails.find((d) => d.orderId === o.id);
        const items = state.orderItems.filter((oi) => oi.orderId === o.id);
        return {
          orderNumber: o.orderNumber,
          restaurantName: rest?.name ?? '',
          status: o.status,
          paymentMethod: o.paymentMethod,
          paymentStatus: o.paymentStatus,
          totalAmount: o.totalAmount,
          estimatedDeliveryMin: o.estimatedDeliveryMin,
          trackingNote: del?.trackingNote ?? '',
          canCancel: ['Pending', 'Accepted'].includes(o.status),
          items: items.map((i) => `${i.quantity}x ${i.name}`),
          createdAt: o.createdAt,
        };
      });
    return { authenticated: true, orders: myOrders };
  }

  if (name === 'get_my_order_history_recommendations') {
    if (!authUser || authUser.role !== 'customer') {
      return {
        authenticated: Boolean(authUser),
        message: 'Sign in with a customer account for personalized recommendations based on past orders.',
      };
    }
    const cust = state.customers.find((c) => c.userId === authUser.id);
    if (!cust) return { recommendations: [] };
    const pastOrders = state.orders.filter((o) => o.customerId === cust.id);
    const pastRestIds = new Set(pastOrders.map((o) => o.restaurantId));
    const pastFoodIds = new Set(
      state.orderItems
        .filter((oi) => pastOrders.some((o) => o.id === oi.orderId))
        .map((oi) => oi.foodItemId)
    );
    const preferredCats = new Set(
      state.foodItems.filter((f) => pastFoodIds.has(f.id)).map((f) => f.categoryId)
    );

    const recs = state.foodItems
      .filter(
        (f) =>
          f.isAvailable &&
          !pastFoodIds.has(f.id) &&
          (preferredCats.has(f.categoryId) || pastRestIds.has(f.restaurantId))
      )
      .slice(0, 6)
      .map((f) => ({
        name: f.name,
        price: f.price,
        isVeg: f.isVeg,
        restaurantName: state.restaurants.find((r) => r.id === f.restaurantId)?.name ?? '',
        link: `/restaurants/${f.restaurantId}`,
      }));

    return { recommendations: recs };
  }

  if (name === 'cancel_my_order') {
    if (!authUser || authUser.role !== 'customer') {
      return { success: false, error: 'Customer sign-in required to cancel an order.' };
    }
    if (!args.confirmCancellation) {
      return {
        success: false,
        requiresConfirmation: true,
        error: 'Explicit user confirmation is required before cancelling an order.',
      };
    }
    const query = typeof args.orderNumberOrId === 'string' ? args.orderNumberOrId.trim().toUpperCase() : '';
    const cust = state.customers.find((c) => c.userId === authUser.id);
    const order = cust
      ? state.orders.find(
          (o) =>
            o.customerId === cust.id &&
            (o.orderNumber.toUpperCase() === query || o.id === args.orderNumberOrId)
        )
      : undefined;

    if (!order) {
      return { success: false, error: 'No matching order found for your account.' };
    }
    if (!['Pending', 'Accepted'].includes(order.status)) {
      return {
        success: false,
        error: `Order ${order.orderNumber} is already "${order.status}" and can no longer be cancelled online.`,
      };
    }

    const cancelled = db.mutate((draft) => {
      const target = draft.orders.find((o) => o.id === order.id)!;
      target.status = 'Cancelled';
      target.cancelReason =
        typeof args.reason === 'string' ? args.reason : 'Cancelled via CraveO Assistant';
      target.updatedAt = new Date().toISOString();
      if (target.paymentStatus === 'Paid') {
        target.paymentStatus = 'Refunded';
        const pay = draft.payments.find((p) => p.orderId === target.id);
        if (pay) pay.status = 'Refunded';
      }
      createNotification(draft, {
        userId: authUser.id,
        title: `Order ${target.orderNumber} Cancelled`,
        message: 'Confirmed via CraveO Assistant.',
        type: 'order',
      });
      return {
        orderNumber: target.orderNumber,
        status: target.status,
        paymentStatus: target.paymentStatus,
      };
    });

    return { success: true, cancelled };
  }

  return { error: `Unknown tool: ${name}` };
}

function getOrCreateSession(guestKey: string, userId: string | null) {
  return db.mutate((draft) => {
    let session = draft.chatSessions.find((s) =>
      userId ? s.userId === userId : s.guestKey === guestKey && !s.userId
    );
    if (!session) {
      const now = new Date().toISOString();
      session = {
        id: db.nextId('chat'),
        userId,
        guestKey,
        createdAt: now,
        updatedAt: now,
      };
      draft.chatSessions.push(session);
    }
    return session;
  });
}

chatRouter.get('/history', optionalAuth, (req: AuthRequest, res) => {
  const guestKey = String(req.headers['x-chat-guest-id'] ?? 'default-guest');
  const session = getOrCreateSession(guestKey, req.authUser?.id ?? null);
  const messages = db
    .getState()
    .chatMessages.filter((m) => m.sessionId === session.id)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());

  res.json({ sessionId: session.id, messages });
});

chatRouter.delete('/history', optionalAuth, (req: AuthRequest, res) => {
  const guestKey = String(req.headers['x-chat-guest-id'] ?? 'default-guest');
  const session = getOrCreateSession(guestKey, req.authUser?.id ?? null);
  db.mutate((draft) => {
    draft.chatMessages = draft.chatMessages.filter((m) => m.sessionId !== session.id);
  });
  res.json({ cleared: true });
});

chatRouter.post('/message', optionalAuth, async (req: AuthRequest, res) => {
  const text = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
  if (!text) {
    res.status(400).json({ error: 'Please enter a message.' });
    return;
  }

  const guestKey = String(req.headers['x-chat-guest-id'] ?? 'default-guest');
  const session = getOrCreateSession(guestKey, req.authUser?.id ?? null);

  const priorMessages = db
    .getState()
    .chatMessages.filter((m) => m.sessionId === session.id)
    .slice(-12);

  try {
    const ai = getGeminiClient();
    const systemInstruction = `You are CraveO Assistant, an intelligent, helpful culinary and order support concierge for CraveO ("Cravings Delivered to Your Doorstep").
Rules:
1. ALWAYS use the provided tools to look up real restaurants, dishes, prices in INR (₹), coupons, delivery policies, and user orders. NEVER invent restaurant names, prices, ratings, order statuses, or delivery times.
2. If a user asks about personal orders, delivery status, or cancellations and is not signed in, politely tell them to sign in first and do not guess order data.
3. Never call cancel_my_order with confirmCancellation=true unless the user explicitly confirmed they want to cancel a specific order in this conversation. If they ask "Can I cancel my order?", check get_my_orders first, tell them which order is eligible, and ask for confirmation before cancelling.
4. Keep responses concise, friendly, scannable (use short bullet lists with prices like ₹185), and accurate. Mention if information is unavailable.`;

    const contents: Content[] = [
      ...priorMessages.map((m) => ({
        role: m.role === 'assistant' ? ('model' as const) : ('user' as const),
        parts: [{ text: m.content }],
      })),
      { role: 'user', parts: [{ text }] },
    ];

    let response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents,
      config: {
        systemInstruction,
        tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
      },
    });

    const suggestedLinks: { label: string; to: string }[] = [];
    let rounds = 0;

    while (response.functionCalls && response.functionCalls.length > 0 && rounds < 4) {
      rounds += 1;
      const modelContent = response.candidates?.[0]?.content;
      if (!modelContent) break;
      contents.push(modelContent);

      const responseParts = response.functionCalls.map((fc) => {
        const result = executeTool(
          fc.name ?? '',
          (fc.args ?? {}) as Record<string, unknown>,
          req.authUser
        );

        // Extract helpful navigation links from tool outputs
        if (Array.isArray((result as { restaurants?: unknown[] }).restaurants)) {
          for (const r of (result as { restaurants: { name: string; link: string }[] }).restaurants.slice(0, 2)) {
            if (!suggestedLinks.some((l) => l.to === r.link)) {
              suggestedLinks.push({ label: `Explore ${r.name}`, to: r.link });
            }
          }
        }
        if (fc.name === 'get_my_orders' && req.authUser?.role === 'customer') {
          if (!suggestedLinks.some((l) => l.to === '/dashboard/customer?tab=orders')) {
            suggestedLinks.push({ label: 'Track Orders', to: '/dashboard/customer?tab=orders' });
          }
        }

        return {
          functionResponse: {
            id: fc.id,
            name: fc.name ?? 'tool',
            response: result,
          },
        };
      });

      contents.push({ role: 'user', parts: responseParts });

      response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents,
        config: {
          systemInstruction,
          tools: [{ functionDeclarations: TOOL_DECLARATIONS }],
        },
      });
    }

    const replyText =
      response.text?.trim() ||
      'I could not complete that request right now. Please try rephrasing or browse our Restaurants page.';

    const saved = db.mutate((draft) => {
      const now = new Date().toISOString();
      const userMsg = {
        id: db.nextId('cmsg'),
        sessionId: session.id,
        role: 'user' as const,
        content: text,
        createdAt: now,
      };
      const botMsg = {
        id: db.nextId('cmsg'),
        sessionId: session.id,
        role: 'assistant' as const,
        content: replyText,
        suggestedLinks: suggestedLinks.slice(0, 3),
        createdAt: new Date(Date.now() + 1).toISOString(),
      };
      draft.chatMessages.push(userMsg, botMsg);
      const targetSession = draft.chatSessions.find((s) => s.id === session.id);
      if (targetSession) targetSession.updatedAt = now;
      return { userMsg, botMsg };
    });

    res.json({ message: saved.botMsg });
  } catch (err: unknown) {
    console.error('CraveO AI chatbot error:', err);
    const msg = err instanceof Error ? err.message : 'AI service unavailable';
    res.status(502).json({
      error:
        msg.includes('not configured') || msg.includes('API_KEY')
          ? 'AI Assistant requires a valid GEMINI_API_KEY configured in Settings > Secrets.'
          : 'Unable to reach CraveO AI Assistant right now. Please try again in a moment.',
    });
  }
});
