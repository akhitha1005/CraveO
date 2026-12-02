import {
  Heart,
  HelpCircle,
  LayoutDashboard,
  MapPin,
  Package,
  RefreshCw,
  ShoppingBag,
  Star,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { ImageWithFallback } from '../../components/ImageWithFallback.tsx';
import { OrderTimeline } from '../../components/OrderTimeline.tsx';
import { useAuth } from '../../context/AuthContext.tsx';
import { useCart } from '../../context/CartContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { DashboardLayout, type SidebarNavItem } from '../../layouts/DashboardLayout.tsx';
import { apiFetch } from '../../services/api.ts';
import type { Address, FoodItem, Order, SupportTicket } from '../../shared/types.ts';

interface HydratedCustomerOrder extends Order {
  restaurantName: string;
  deliveryPartnerName: string | null;
  deliveryPartnerPhone: string | null;
  items: { id: string; name: string; price: number; quantity: number; isVeg: boolean }[];
  delivery: { trackingNote: string } | null;
  review: { rating: number; comment: string } | null;
}

interface WishlistFoodItem extends FoodItem {
  wishlistItemId: string;
  restaurantName: string;
}

export function CustomerDashboard() {
  const { user, refreshUser } = useAuth();
  const { addToCart, refreshCart, setDrawerOpen } = useCart();
  const { showToast } = useToast();
  const [searchParams, setSearchParams] = useSearchParams();

  const initialTab = searchParams.get('tab') || 'overview';
  const [activeTab, setActiveTab] = useState(initialTab);

  const [orders, setOrders] = useState<HydratedCustomerOrder[]>([]);
  const [wishlist, setWishlist] = useState<WishlistFoodItem[]>([]);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [loading, setLoading] = useState(true);

  const [cancelOrderTarget, setCancelOrderTarget] = useState<HydratedCustomerOrder | null>(null);
  const [reviewOrderTarget, setReviewOrderTarget] = useState<HydratedCustomerOrder | null>(null);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');

  // Address form
  const [addrLabel, setAddrLabel] = useState('Home');
  const [addrStreet, setAddrStreet] = useState('');
  const [addrLandmark, setAddrLandmark] = useState('');
  const [addrCity, setAddrCity] = useState('Hyderabad');
  const [addrPincode, setAddrPincode] = useState('');

  // Profile form
  const [profileName, setProfileName] = useState(user?.name ?? '');
  const [profilePhone, setProfilePhone] = useState(user?.phone ?? '');

  // Support form
  const [ticketSubject, setTicketSubject] = useState('');
  const [ticketMessage, setTicketMessage] = useState('');

  const loadAll = useCallback(async () => {
    setLoading(true);
    try {
      const [ordRes, wishRes, addrRes, tktRes] = await Promise.all([
        apiFetch<{ orders: HydratedCustomerOrder[] }>('/orders/my'),
        apiFetch<{ items: WishlistFoodItem[] }>('/wishlist'),
        apiFetch<{ addresses: Address[] }>('/addresses'),
        apiFetch<{ tickets: SupportTicket[] }>('/support/tickets/my'),
      ]);
      setOrders(ordRes.orders);
      setWishlist(wishRes.items);
      setAddresses(addrRes.addresses);
      setTickets(tktRes.tickets);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load dashboard', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    const tabParam = searchParams.get('tab');
    if (tabParam) setActiveTab(tabParam);
  }, [searchParams]);

  const handleTabChange = (id: string) => {
    setActiveTab(id);
    setSearchParams({ tab: id });
  };

  const activeOrders = orders.filter(
    (o) => !['Delivered', 'Cancelled', 'Rejected'].includes(o.status)
  );

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'orders', label: 'My Orders', icon: Package, badge: activeOrders.length },
    { id: 'wishlist', label: 'Wishlist', icon: Heart, badge: wishlist.length },
    { id: 'addresses', label: 'Addresses & Profile', icon: MapPin },
    { id: 'support', label: 'Support Tickets', icon: HelpCircle },
  ];

  const handleCancelOrder = async () => {
    if (!cancelOrderTarget) return;
    try {
      await apiFetch(`/orders/${cancelOrderTarget.id}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by customer from dashboard' }),
      });
      showToast(`Order ${cancelOrderTarget.orderNumber} cancelled.`, 'success');
      setCancelOrderTarget(null);
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Cancellation failed', 'error');
    }
  };

  const handleReorder = async (orderId: string) => {
    try {
      await apiFetch(`/orders/${orderId}/reorder`, { method: 'POST' });
      await refreshCart();
      setDrawerOpen(true);
      showToast('Items added to your bag for quick checkout!', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not reorder', 'error');
    }
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewOrderTarget) return;
    try {
      await apiFetch('/reviews', {
        method: 'POST',
        body: JSON.stringify({
          orderId: reviewOrderTarget.id,
          rating: reviewRating,
          comment: reviewComment,
        }),
      });
      showToast('Thank you for rating your order!', 'success');
      setReviewOrderTarget(null);
      setReviewComment('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not submit review', 'error');
    }
  };

  const handleAddAddress = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: addrLabel,
          recipientName: user?.name ?? 'Customer',
          phone: user?.phone ?? '+91 90000 00000',
          street: addrStreet,
          landmark: addrLandmark,
          city: addrCity,
          pincode: addrPincode,
          isDefault: addresses.length === 0,
        }),
      });
      showToast('Address added', 'success');
      setAddrStreet('');
      setAddrLandmark('');
      setAddrPincode('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save address', 'error');
    }
  };

  const handleSetDefaultAddr = async (id: string) => {
    await apiFetch(`/addresses/${id}/default`, { method: 'PATCH' });
    await loadAll();
  };

  const handleDeleteAddr = async (id: string) => {
    await apiFetch(`/addresses/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/auth/profile', {
        method: 'PATCH',
        body: JSON.stringify({ name: profileName, phone: profilePhone }),
      });
      await refreshUser();
      showToast('Profile updated', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update profile', 'error');
    }
  };

  const handleSubmitTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/support/tickets', {
        method: 'POST',
        body: JSON.stringify({ subject: ticketSubject, message: ticketMessage }),
      });
      showToast('Support ticket submitted', 'success');
      setTicketSubject('');
      setTicketMessage('');
      await loadAll();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to submit ticket', 'error');
    }
  };

  return (
    <DashboardLayout
      title={user?.name ?? 'Customer'}
      subtitle="Customer Account"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={handleTabChange}
      headerAction={
        <Link
          to="/restaurants"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#F47738] text-white text-xs font-semibold hover:bg-[#DF6426] transition-colors whitespace-nowrap"
        >
          <ShoppingBag className="w-4 h-4" />
          Order Food
        </Link>
      }
    >
      <ConfirmDialog
        open={Boolean(cancelOrderTarget)}
        title={`Cancel order ${cancelOrderTarget?.orderNumber}?`}
        description="If you already paid via simulated UPI or Card, the payment will be marked Refunded immediately."
        confirmLabel="Yes, Cancel Order"
        destructive
        onConfirm={handleCancelOrder}
        onCancel={() => setCancelOrderTarget(null)}
      />

      {/* Review Modal */}
      {reviewOrderTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17243A]/50 p-4">
          <form
            onSubmit={handleSubmitReview}
            className="w-full max-w-md rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-[#17243A]">
              Rate {reviewOrderTarget.restaurantName}
            </h3>
            <div className="flex gap-2">
              {[1, 2, 3, 4, 5].map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setReviewRating(n)}
                  className={`p-2 rounded-xl border ${
                    n <= reviewRating
                      ? 'border-[#F47738] bg-[#FFE7D5]/60 text-[#F47738]'
                      : 'border-[#17243A]/15 text-[#17243A]/40'
                  }`}
                >
                  <Star className={`w-5 h-5 ${n <= reviewRating ? 'fill-[#F47738]' : ''}`} />
                </button>
              ))}
            </div>
            <textarea
              rows={3}
              required
              value={reviewComment}
              onChange={(e) => setReviewComment(e.target.value)}
              placeholder="Share how the food and packaging were..."
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewOrderTarget(null)}
                className="px-4 py-2 rounded-xl border border-[#17243A]/15 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-xl bg-[#F47738] text-white text-xs font-semibold"
              >
                Submit Review
              </button>
            </div>
          </form>
        </div>
      )}

      {loading ? (
        <div className="h-48 rounded-2xl bg-white border border-[#17243A]/10 animate-pulse" />
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5">
                  <p className="text-xs text-[#17243A]/60">Active Orders</p>
                  <p className="mt-1 text-2xl font-bold text-[#17243A] tabular-nums">
                    {activeOrders.length}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5">
                  <p className="text-xs text-[#17243A]/60">Total Orders Placed</p>
                  <p className="mt-1 text-2xl font-bold text-[#17243A] tabular-nums">
                    {orders.length}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5">
                  <p className="text-xs text-[#17243A]/60">Saved Wishlist Dishes</p>
                  <p className="mt-1 text-2xl font-bold text-[#17243A] tabular-nums">
                    {wishlist.length}
                  </p>
                </div>
              </div>

              {activeOrders.length > 0 && (
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#F47738]">Active Delivery</p>
                      <h3 className="text-lg font-bold text-[#17243A]">
                        {activeOrders[0].orderNumber} · {activeOrders[0].restaurantName}
                      </h3>
                    </div>
                    <span className="text-xs font-semibold text-[#17243A] tabular-nums">
                      Est. {activeOrders[0].estimatedDeliveryMin} mins · ₹
                      {activeOrders[0].totalAmount}
                    </span>
                  </div>
                  <OrderTimeline status={activeOrders[0].status} />
                  {activeOrders[0].delivery?.trackingNote && (
                    <p className="text-xs text-[#17243A]/70">
                      Update: {activeOrders[0].delivery.trackingNote}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              {orders.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-10 text-center space-y-3">
                  <p className="text-base font-semibold text-[#17243A]">No orders yet</p>
                  <Link
                    to="/restaurants"
                    className="inline-block px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-sm font-semibold"
                  >
                    Explore Restaurants
                  </Link>
                </div>
              ) : (
                orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono text-[#17243A]/60">
                          {ord.orderNumber} · {new Date(ord.createdAt).toLocaleString()}
                        </p>
                        <h3 className="text-lg font-bold text-[#17243A] mt-0.5">
                          {ord.restaurantName}
                        </h3>
                        <p className="text-xs text-[#17243A]/70 mt-1">
                          {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                        </p>
                      </div>
                      <div className="text-right tabular-nums">
                        <p className="text-lg font-bold text-[#17243A]">₹{ord.totalAmount}</p>
                        <p className="text-xs text-[#17243A]/65">
                          {ord.paymentMethod} · {ord.paymentStatus}
                        </p>
                      </div>
                    </div>

                    <OrderTimeline status={ord.status} />

                    {ord.deliveryPartnerName && (
                      <p className="text-xs text-[#17243A]/75">
                        Delivery Partner: <strong>{ord.deliveryPartnerName}</strong> (
                        {ord.deliveryPartnerPhone})
                      </p>
                    )}

                    <div className="pt-3 border-t border-[#17243A]/10 flex flex-wrap items-center justify-between gap-3">
                      <span className="text-xs text-[#17243A]/65">
                        {ord.delivery?.trackingNote || `Est. ${ord.estimatedDeliveryMin} mins`}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {['Pending', 'Accepted'].includes(ord.status) && (
                          <button
                            type="button"
                            onClick={() => setCancelOrderTarget(ord)}
                            className="px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50"
                          >
                            Cancel Order
                          </button>
                        )}
                        {ord.status === 'Delivered' && !ord.review && (
                          <button
                            type="button"
                            onClick={() => setReviewOrderTarget(ord)}
                            className="px-3.5 py-2 rounded-xl border border-[#17243A]/15 text-[#17243A] text-xs font-semibold hover:bg-[#FFF9F3] inline-flex items-center gap-1"
                          >
                            <Star className="w-3.5 h-3.5 text-[#F47738]" />
                            Rate Order
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleReorder(ord.id)}
                          className="px-3.5 py-2 rounded-xl bg-[#17243A] text-white text-xs font-semibold hover:bg-[#17243A]/90 inline-flex items-center gap-1.5"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          Reorder
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'wishlist' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {wishlist.length === 0 ? (
                <div className="sm:col-span-2 lg:col-span-3 rounded-2xl bg-white border border-[#17243A]/10 p-10 text-center text-sm text-[#17243A]/65">
                  Your wishlist is empty. Tap the heart icon on any dish to save it here.
                </div>
              ) : (
                wishlist.map((item) => (
                  <div
                    key={item.wishlistItemId}
                    className="rounded-2xl bg-white border border-[#17243A]/10 overflow-hidden flex flex-col"
                  >
                    <ImageWithFallback
                      src={item.imageUrl}
                      alt={item.name}
                      className="aspect-[4/3] w-full object-cover"
                    />
                    <div className="p-4 flex-1 flex flex-col justify-between">
                      <div>
                        <p className="text-xs text-[#17243A]/60">{item.restaurantName}</p>
                        <h3 className="text-base font-bold text-[#17243A] mt-0.5">{item.name}</h3>
                      </div>
                      <div className="mt-4 flex items-center justify-between gap-2">
                        <span className="text-base font-bold tabular-nums">₹{item.price}</span>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              await apiFetch('/wishlist/toggle', {
                                method: 'POST',
                                body: JSON.stringify({ foodItemId: item.id }),
                              });
                              await loadAll();
                            }}
                            className="p-2 rounded-xl border border-[#17243A]/12 text-[#17243A]/60 hover:text-red-600"
                            aria-label="Remove from wishlist"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => addToCart(item.id, 1)}
                            className="px-3.5 py-2 rounded-xl bg-[#F47738] text-white text-xs font-semibold"
                          >
                            Add to Bag
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'addresses' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-7 space-y-4">
                <h3 className="text-lg font-bold text-[#17243A]">Saved Delivery Addresses</h3>
                {addresses.map((addr) => (
                  <div
                    key={addr.id}
                    className="rounded-2xl bg-white border border-[#17243A]/10 p-5 flex items-start justify-between gap-4"
                  >
                    <div className="text-sm">
                      <p className="font-bold text-[#17243A]">
                        {addr.label}{' '}
                        {addr.isDefault && (
                          <span className="text-xs font-semibold text-[#F47738] ml-1">
                            (Default)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-[#17243A]/75 mt-1">
                        {addr.street}
                        {addr.landmark ? `, ${addr.landmark}` : ''}, {addr.city} {addr.pincode}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {!addr.isDefault && (
                        <button
                          type="button"
                          onClick={() => handleSetDefaultAddr(addr.id)}
                          className="text-xs font-semibold text-[#F47738] hover:underline"
                        >
                          Set Default
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDeleteAddr(addr.id)}
                        className="p-1.5 text-[#17243A]/50 hover:text-red-600"
                        aria-label="Delete address"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}

                <form
                  onSubmit={handleAddAddress}
                  className="rounded-2xl bg-white border border-[#17243A]/10 p-5 space-y-3"
                >
                  <h4 className="text-sm font-bold text-[#17243A]">Add New Address</h4>
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      required
                      value={addrLabel}
                      onChange={(e) => setAddrLabel(e.target.value)}
                      placeholder="Label (Home / Work)"
                      className="px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                    />
                    <input
                      type="text"
                      required
                      value={addrPincode}
                      onChange={(e) => setAddrPincode(e.target.value)}
                      placeholder="Pincode"
                      className="px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    value={addrStreet}
                    onChange={(e) => setAddrStreet(e.target.value)}
                    placeholder="Street / Flat / Building"
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                  />
                  <div className="grid grid-cols-2 gap-3">
                    <input
                      type="text"
                      value={addrLandmark}
                      onChange={(e) => setAddrLandmark(e.target.value)}
                      placeholder="Landmark (optional)"
                      className="px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                    />
                    <input
                      type="text"
                      required
                      value={addrCity}
                      onChange={(e) => setAddrCity(e.target.value)}
                      placeholder="City"
                      className="px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#17243A] text-white text-xs font-semibold"
                  >
                    Save Address
                  </button>
                </form>
              </div>

              <div className="lg:col-span-5">
                <form
                  onSubmit={handleUpdateProfile}
                  className="rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-4"
                >
                  <div className="flex items-center gap-2">
                    <UserIcon className="w-5 h-5 text-[#F47738]" />
                    <h3 className="text-lg font-bold text-[#17243A]">Profile Details</h3>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#17243A] mb-1">
                      Full Name
                    </label>
                    <input
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#17243A] mb-1">
                      Phone Number
                    </label>
                    <input
                      type="tel"
                      required
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#17243A] mb-1">
                      Email
                    </label>
                    <input
                      type="email"
                      disabled
                      value={user?.email ?? ''}
                      className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/10 bg-[#FFF9F3] text-[#17243A]/60"
                    />
                  </div>
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-xs font-semibold"
                  >
                    Update Profile
                  </button>
                </form>
              </div>
            </div>
          )}

          {activeTab === 'support' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <form
                onSubmit={handleSubmitTicket}
                className="lg:col-span-5 rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-4 h-fit"
              >
                <h3 className="text-lg font-bold text-[#17243A]">Open Support Ticket</h3>
                <input
                  type="text"
                  required
                  value={ticketSubject}
                  onChange={(e) => setTicketSubject(e.target.value)}
                  placeholder="Subject (e.g., Missing item or invoice)"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
                />
                <textarea
                  rows={4}
                  required
                  value={ticketMessage}
                  onChange={(e) => setTicketMessage(e.target.value)}
                  placeholder="Describe your issue..."
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
                />
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-xs font-semibold"
                >
                  Submit Ticket
                </button>
              </form>

              <div className="lg:col-span-7 space-y-3">
                <h3 className="text-lg font-bold text-[#17243A]">Your Support Tickets</h3>
                {tickets.length === 0 ? (
                  <div className="rounded-2xl bg-white border border-[#17243A]/10 p-8 text-center text-sm text-[#17243A]/65">
                    No support tickets yet.
                  </div>
                ) : (
                  tickets.map((t) => (
                    <div
                      key={t.id}
                      className="rounded-2xl bg-white border border-[#17243A]/10 p-5 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="text-sm font-bold text-[#17243A]">{t.subject}</h4>
                        <span className="text-xs font-semibold text-[#F47738]">{t.status}</span>
                      </div>
                      <p className="text-xs text-[#17243A]/75">{t.message}</p>
                      {t.adminReply && (
                        <div className="rounded-xl bg-[#FFF9F3] border border-[#17243A]/10 p-3 text-xs text-[#17243A]">
                          <strong>Support Reply:</strong> {t.adminReply}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
