import type {
  Cart,
  Coupon,
  CustomerProfile,
  Notification,
  Order,
} from '../shared/types.ts';
import type { CraveoDatabase } from './db.ts';
import { db } from './db.ts';

export function createNotification(
  draft: CraveoDatabase,
  params: {
    userId: string;
    title: string;
    message: string;
    type: Notification['type'];
    link?: string;
  }
): Notification {
  const notif: Notification = {
    id: db.nextId('notif'),
    userId: params.userId,
    title: params.title,
    message: params.message,
    type: params.type,
    link: params.link,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  draft.notifications.unshift(notif);
  return notif;
}

export function ensureCustomerProfile(draft: CraveoDatabase, userId: string): CustomerProfile {
  let cust = draft.customers.find((c) => c.userId === userId);
  if (!cust) {
    cust = {
      id: db.nextId('cust'),
      userId,
      defaultCity: 'Hyderabad',
      dietaryPreference: 'all',
      createdAt: new Date().toISOString(),
    };
    draft.customers.push(cust);
  }
  return cust;
}

export function ensureCart(draft: CraveoDatabase, customerId: string): Cart {
  let cart = draft.carts.find((c) => c.customerId === customerId);
  if (!cart) {
    cart = {
      id: db.nextId('cart'),
      customerId,
      restaurantId: null,
      couponCode: null,
      updatedAt: new Date().toISOString(),
    };
    draft.carts.push(cart);
  }
  return cart;
}

export function computeCouponDiscount(coupon: Coupon | undefined, subtotal: number): number {
  if (!coupon || !coupon.isActive) return 0;
  if (new Date(coupon.expiresAt).getTime() < Date.now()) return 0;
  if (subtotal < coupon.minOrderAmount) return 0;

  if (coupon.discountType === 'percent') {
    const raw = Math.round((subtotal * coupon.discountValue) / 100);
    return Math.min(raw, coupon.maxDiscount);
  }
  return Math.min(coupon.discountValue, subtotal);
}

export function calculateCartSummary(state: CraveoDatabase, customerId: string) {
  const cart = state.carts.find((c) => c.customerId === customerId);
  if (!cart) {
    return {
      cart: null,
      restaurant: null,
      items: [],
      subtotal: 0,
      discountAmount: 0,
      deliveryFee: 0,
      taxAmount: 0,
      totalAmount: 0,
      coupon: null,
    };
  }

  const rawItems = state.cartItems.filter((ci) => ci.cartId === cart.id);
  const items = rawItems
    .map((ci) => {
      const food = state.foodItems.find((f) => f.id === ci.foodItemId);
      if (!food) return null;
      return {
        id: ci.id,
        foodItemId: food.id,
        name: food.name,
        price: food.price,
        quantity: ci.quantity,
        isVeg: food.isVeg,
        isAvailable: food.isAvailable,
        imageUrl: food.imageUrl,
        lineTotal: food.price * ci.quantity,
      };
    })
    .filter((item): item is NonNullable<typeof item> => item !== null);

  const restaurant = cart.restaurantId
    ? state.restaurants.find((r) => r.id === cart.restaurantId) ?? null
    : null;

  const subtotal = items.reduce((acc, item) => acc + item.lineTotal, 0);
  const coupon = cart.couponCode
    ? state.coupons.find((c) => c.code.toUpperCase() === cart.couponCode?.toUpperCase())
    : undefined;

  const discountAmount = subtotal > 0 ? computeCouponDiscount(coupon, subtotal) : 0;
  const baseFee = restaurant ? restaurant.deliveryFee : state.settings.baseDeliveryFee;
  const deliveryFee =
    subtotal === 0
      ? 0
      : subtotal >= state.settings.freeDeliveryThreshold
      ? 0
      : baseFee;
  const taxable = Math.max(0, subtotal - discountAmount);
  const taxAmount = Math.round((taxable * state.settings.taxPercent) / 100);
  const totalAmount = Math.max(0, taxable + deliveryFee + taxAmount);

  return {
    cart,
    restaurant,
    items,
    subtotal,
    discountAmount,
    deliveryFee,
    taxAmount,
    totalAmount,
    coupon: discountAmount > 0 && coupon ? coupon : null,
  };
}

export function hydrateOrder(state: CraveoDatabase, order: Order) {
  const restaurant = state.restaurants.find((r) => r.id === order.restaurantId);
  const items = state.orderItems.filter((oi) => oi.orderId === order.id);
  const payment = state.payments.find((p) => p.orderId === order.id) ?? null;
  const delivery = state.deliveryDetails.find((d) => d.orderId === order.id) ?? null;
  const customer = state.customers.find((c) => c.id === order.customerId);
  const customerUser = customer ? state.users.find((u) => u.id === customer.userId) : undefined;
  const dp = order.deliveryPartnerId
    ? state.deliveryPartners.find((d) => d.id === order.deliveryPartnerId)
    : null;
  const dpUser = dp ? state.users.find((u) => u.id === dp.userId) : null;
  const review = state.reviews.find((r) => r.orderId === order.id) ?? null;

  return {
    ...order,
    restaurantName: restaurant?.name ?? 'Unknown Restaurant',
    restaurantImage: restaurant?.imageUrl ?? '',
    restaurantAddress: restaurant ? `${restaurant.address}, ${restaurant.city}` : '',
    restaurantPhone: restaurant?.phone ?? '',
    customerName: customerUser?.name ?? order.addressSnapshot.recipientName,
    customerPhone: customerUser?.phone ?? order.addressSnapshot.phone,
    deliveryPartnerName: dpUser?.name ?? null,
    deliveryPartnerPhone: dpUser?.phone ?? null,
    deliveryPartnerVehicle: dp ? `${dp.vehicleType} (${dp.vehicleNumber})` : null,
    items,
    payment,
    delivery,
    review,
  };
}
