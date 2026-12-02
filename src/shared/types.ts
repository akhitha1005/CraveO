export type UserRole = 'customer' | 'restaurant' | 'delivery_partner' | 'admin';

export type RestaurantApprovalStatus = 'pending' | 'approved' | 'rejected';

export type OrderStatus =
  | 'Pending'
  | 'Accepted'
  | 'Preparing'
  | 'Ready for Pickup'
  | 'Assigned'
  | 'Picked Up'
  | 'Out for Delivery'
  | 'Delivered'
  | 'Cancelled'
  | 'Rejected';

export type PaymentMethod = 'COD' | 'UPI' | 'Card';
export type PaymentStatus = 'Pending' | 'Paid' | 'Failed' | 'Refunded';

export interface User {
  id: string;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  role: UserRole;
  isActive: boolean;
  resetToken?: string | null;
  resetTokenExpiresAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export type PublicUser = Omit<User, 'passwordHash' | 'resetToken' | 'resetTokenExpiresAt'>;

export interface CustomerProfile {
  id: string;
  userId: string;
  defaultCity: string;
  dietaryPreference: 'all' | 'veg' | 'non_veg';
  createdAt: string;
}

export interface Restaurant {
  id: string;
  ownerUserId: string;
  name: string;
  cuisine: string;
  description: string;
  address: string;
  city: string;
  phone: string;
  imageUrl: string;
  rating: number;
  reviewCount: number;
  deliveryTimeMin: number;
  minOrderAmount: number;
  deliveryFee: number;
  isOpen: boolean;
  isPureVeg: boolean;
  approvalStatus: RestaurantApprovalStatus;
  createdAt: string;
  updatedAt: string;
}

export interface DeliveryPartnerProfile {
  id: string;
  userId: string;
  vehicleType: string;
  vehicleNumber: string;
  isOnline: boolean;
  currentZone: string;
  totalDeliveries: number;
  totalEarnings: number;
  rating: number;
  createdAt: string;
}

export interface FoodCategory {
  id: string;
  name: string;
  slug: string;
  description: string;
  isActive: boolean;
  createdAt: string;
}

export interface FoodItem {
  id: string;
  restaurantId: string;
  categoryId: string;
  name: string;
  description: string;
  price: number;
  imageUrl: string;
  isVeg: boolean;
  isAvailable: boolean;
  isBestseller: boolean;
  prepTimeMin: number;
  rating: number;
  createdAt: string;
  updatedAt: string;
}

export interface Cart {
  id: string;
  customerId: string;
  restaurantId: string | null;
  couponCode: string | null;
  updatedAt: string;
}

export interface CartItem {
  id: string;
  cartId: string;
  foodItemId: string;
  quantity: number;
}

export interface Address {
  id: string;
  customerId: string;
  label: string;
  recipientName: string;
  phone: string;
  street: string;
  landmark: string;
  city: string;
  pincode: string;
  isDefault: boolean;
  createdAt: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  restaurantId: string;
  deliveryPartnerId: string | null;
  addressSnapshot: {
    label: string;
    recipientName: string;
    phone: string;
    street: string;
    landmark: string;
    city: string;
    pincode: string;
  };
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  couponCode: string | null;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  estimatedDeliveryMin: number;
  specialInstructions: string;
  cancelReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  id: string;
  orderId: string;
  foodItemId: string;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
  imageUrl: string;
}

export interface PaymentRecord {
  id: string;
  orderId: string;
  customerId: string;
  method: PaymentMethod;
  amount: number;
  status: PaymentStatus;
  transactionRef: string;
  maskedMeta: string;
  createdAt: string;
}

export interface DeliveryDetail {
  id: string;
  orderId: string;
  deliveryPartnerId: string | null;
  pickupAddress: string;
  dropoffAddress: string;
  status: 'Unassigned' | 'Assigned' | 'Picked Up' | 'Out for Delivery' | 'Delivered';
  payoutAmount: number;
  assignedAt: string | null;
  pickedUpAt: string | null;
  deliveredAt: string | null;
  trackingNote: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  orderId: string;
  customerId: string;
  customerName: string;
  restaurantId: string;
  rating: number;
  comment: string;
  createdAt: string;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'order' | 'delivery' | 'payment' | 'promo' | 'system';
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface Wishlist {
  id: string;
  customerId: string;
  createdAt: string;
}

export interface WishlistItem {
  id: string;
  wishlistId: string;
  foodItemId: string;
  createdAt: string;
}

export interface Coupon {
  id: string;
  code: string;
  description: string;
  discountType: 'percent' | 'flat';
  discountValue: number;
  maxDiscount: number;
  minOrderAmount: number;
  isActive: boolean;
  expiresAt: string;
}

export interface SupportTicket {
  id: string;
  userId: string | null;
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'Open' | 'In Review' | 'Resolved';
  adminReply?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ChatSession {
  id: string;
  userId: string | null;
  guestKey: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedLinks?: { label: string; to: string }[];
  createdAt: string;
}

export interface SystemSettings {
  baseDeliveryFee: number;
  freeDeliveryThreshold: number;
  taxPercent: number;
  supportEmail: string;
  supportPhone: string;
  announcementBanner: string;
  mapsIntegrationReady: boolean;
}
