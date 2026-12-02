import {
  BarChart3,
  Check,
  CreditCard,
  Megaphone,
  MessageSquareWarning,
  Package,
  Settings,
  Store,
  Truck,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useToast } from '../../context/ToastContext.tsx';
import { DashboardLayout, type SidebarNavItem } from '../../layouts/DashboardLayout.tsx';
import { apiFetch } from '../../services/api.ts';
import type {
  Coupon,
  FoodCategory,
  FoodItem,
  Order,
  PaymentRecord,
  PublicUser,
  Restaurant,
  Review,
  SupportTicket,
  SystemSettings,
} from '../../shared/types.ts';

interface AdminOverviewResponse {
  kpis: {
    totalCustomers: number;
    totalRestaurants: number;
    totalDeliveryPartners: number;
    totalOrders: number;
    totalRevenue: number;
    pendingRestaurantApprovals: number;
    cancelledOrders: number;
  };
  revenueChart: { date: string; label: string; orders: number; revenue: number }[];
  orderStatusChart: { name: string; value: number }[];
  restaurantPerformance: { name: string; orders: number; revenue: number; rating: number }[];
  users: PublicUser[];
  restaurants: Restaurant[];
  deliveryPartners: {
    id: string;
    name: string;
    email: string;
    phone: string;
    vehicleType: string;
    vehicleNumber: string;
    isOnline: boolean;
    totalDeliveries: number;
    totalEarnings: number;
    isActive: boolean;
  }[];
  foodCategories: FoodCategory[];
  foodItems: (FoodItem & { restaurantName: string; categoryName: string })[];
  orders: (Order & { restaurantName: string; customerName: string })[];
  payments: PaymentRecord[];
  reviews: (Review & { restaurantName: string })[];
  supportTickets: SupportTicket[];
  coupons: Coupon[];
  settings: SystemSettings;
}

const CHART_COLORS = ['#F47738', '#17243A', '#16A34A', '#D97706', '#DC2626', '#64748B'];

export function AdminDashboard() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('analytics');
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Settings & Announcements
  const [banner, setBanner] = useState('');
  const [baseFee, setBaseFee] = useState('35');
  const [taxPct, setTaxPct] = useState('5');
  const [freeThreshold, setFreeThreshold] = useState('499');
  const [broadcastTitle, setBroadcastTitle] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState('');
  const [replyMap, setReplyMap] = useState<Record<string, string>>({});

  // New coupon
  const [couponCode, setCouponCode] = useState('');
  const [couponDesc, setCouponDesc] = useState('');
  const [couponVal, setCouponVal] = useState('15');
  const [couponMin, setCouponMin] = useState('250');

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<AdminOverviewResponse>('/admin/overview');
      setData(res);
      setBanner(res.settings.announcementBanner);
      setBaseFee(String(res.settings.baseDeliveryFee));
      setTaxPct(String(res.settings.taxPercent));
      setFreeThreshold(String(res.settings.freeDeliveryThreshold));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin console', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const navItems: SidebarNavItem[] = [
    { id: 'analytics', label: 'Reports & Analytics', icon: BarChart3 },
    {
      id: 'restaurants',
      label: 'Restaurants',
      icon: Store,
      badge: data?.kpis.pendingRestaurantApprovals,
    },
    { id: 'users', label: 'Users', icon: Users },
    { id: 'delivery', label: 'Delivery Fleet', icon: Truck },
    { id: 'food', label: 'Food Catalog', icon: Utensils },
    { id: 'orders', label: 'Orders', icon: Package },
    { id: 'payments', label: 'Payments', icon: CreditCard },
    { id: 'support', label: 'Reviews & Support', icon: MessageSquareWarning },
    { id: 'settings', label: 'Announcements & Settings', icon: Settings },
  ];

  const handleToggleUserActive = async (u: PublicUser) => {
    try {
      await apiFetch(`/admin/users/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ isActive: !u.isActive }),
      });
      showToast(`${u.name} ${!u.isActive ? 'activated' : 'deactivated'}`, 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed', 'error');
    }
  };

  const handleRestaurantApproval = async (
    restId: string,
    approvalStatus: 'approved' | 'rejected'
  ) => {
    try {
      await apiFetch(`/admin/restaurants/${restId}`, {
        method: 'PATCH',
        body: JSON.stringify({ approvalStatus }),
      });
      showToast(`Restaurant ${approvalStatus}`, 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approval update failed', 'error');
    }
  };

  const handleToggleFood = async (id: string, isAvailable: boolean) => {
    await apiFetch(`/admin/food/${id}/availability`, {
      method: 'PATCH',
      body: JSON.stringify({ isAvailable }),
    });
    await loadData();
  };

  const handleCancelOrder = async (orderId: string) => {
    try {
      await apiFetch(`/admin/orders/${orderId}/cancel`, {
        method: 'POST',
        body: JSON.stringify({ reason: 'Cancelled by Platform Administrator' }),
      });
      showToast('Order cancelled', 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not cancel order', 'error');
    }
  };

  const handleResolveTicket = async (id: string, status: 'In Review' | 'Resolved') => {
    try {
      await apiFetch(`/admin/support/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, adminReply: replyMap[id] || '' }),
      });
      showToast(`Ticket marked ${status}`, 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update ticket', 'error');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/settings', {
        method: 'PATCH',
        body: JSON.stringify({
          announcementBanner: banner,
          baseDeliveryFee: Number(baseFee),
          taxPercent: Number(taxPct),
          freeDeliveryThreshold: Number(freeThreshold),
        }),
      });
      showToast('Platform settings saved', 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    }
  };

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await apiFetch<{ sentCount: number }>('/admin/announcements/broadcast', {
        method: 'POST',
        body: JSON.stringify({ title: broadcastTitle, message: broadcastMsg }),
      });
      showToast(`Announcement sent to ${res.sentCount} users!`, 'success');
      setBroadcastTitle('');
      setBroadcastMsg('');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Broadcast failed', 'error');
    }
  };

  const handleCreateCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/admin/coupons', {
        method: 'POST',
        body: JSON.stringify({
          code: couponCode,
          description: couponDesc,
          discountType: 'percent',
          discountValue: Number(couponVal),
          maxDiscount: 150,
          minOrderAmount: Number(couponMin),
        }),
      });
      showToast('Coupon created', 'success');
      setCouponCode('');
      setCouponDesc('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Coupon creation failed', 'error');
    }
  };

  return (
    <DashboardLayout
      title="CraveO Admin"
      subtitle="Platform Governance"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
    >
      {loading || !data ? (
        <div className="h-56 rounded-2xl bg-white border border-[#17243A]/10 animate-pulse" />
      ) : (
        <>
          {activeTab === 'analytics' && (
            <div className="space-y-6">
              {/* 7 KPI Cards */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
                {[
                  { label: 'Customers', val: data.kpis.totalCustomers },
                  { label: 'Restaurants', val: data.kpis.totalRestaurants },
                  { label: 'Partners', val: data.kpis.totalDeliveryPartners },
                  { label: 'Total Orders', val: data.kpis.totalOrders },
                  { label: 'Revenue', val: `₹${data.kpis.totalRevenue}` },
                  { label: 'Pending Approvals', val: data.kpis.pendingRestaurantApprovals },
                  { label: 'Cancelled', val: data.kpis.cancelledOrders },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="rounded-2xl bg-white border border-[#17243A]/10 p-4"
                  >
                    <p className="text-[11px] text-[#17243A]/60 truncate">{k.label}</p>
                    <p className="mt-1 text-xl font-bold text-[#17243A] tabular-nums">{k.val}</p>
                  </div>
                ))}
              </div>

              {/* Charts Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 rounded-2xl bg-white border border-[#17243A]/10 p-6">
                  <h3 className="text-base font-bold text-[#17243A] mb-4">
                    Platform Revenue (Last 7 Days)
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={data.revenueChart}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#17243A15" />
                        <XAxis dataKey="label" tick={{ fontSize: 12 }} />
                        <YAxis tick={{ fontSize: 12 }} />
                        <Tooltip />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#F47738"
                          fill="#FFE7D5"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </div>

                <div className="lg:col-span-5 rounded-2xl bg-white border border-[#17243A]/10 p-6">
                  <h3 className="text-base font-bold text-[#17243A] mb-4">
                    Order Status Distribution
                  </h3>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={data.orderStatusChart}
                          dataKey="value"
                          nameKey="name"
                          cx="50%"
                          cy="50%"
                          outerRadius={80}
                          label
                        >
                          {data.orderStatusChart.map((entry, idx) => (
                            <Cell
                              key={entry.name}
                              fill={CHART_COLORS[idx % CHART_COLORS.length]}
                            />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#17243A]/10 p-6">
                <h3 className="text-base font-bold text-[#17243A] mb-4">
                  Restaurant Sales Performance (₹)
                </h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.restaurantPerformance}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#17243A15" />
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="revenue" fill="#17243A" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'restaurants' && (
            <div className="space-y-4">
              {data.restaurants.map((rest) => (
                <div
                  key={rest.id}
                  className="rounded-2xl bg-white border border-[#17243A]/10 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                >
                  <div>
                    <p className="text-xs font-mono uppercase text-[#F47738] font-semibold">
                      {rest.approvalStatus} · {rest.cuisine}
                    </p>
                    <h4 className="text-base font-bold text-[#17243A] mt-0.5">{rest.name}</h4>
                    <p className="text-xs text-[#17243A]/65">
                      {rest.address}, {rest.city} · {rest.phone}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2 shrink-0">
                    {rest.approvalStatus !== 'approved' && (
                      <button
                        type="button"
                        onClick={() => handleRestaurantApproval(rest.id, 'approved')}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                      >
                        <Check className="w-3.5 h-3.5" />
                        Approve
                      </button>
                    )}
                    {rest.approvalStatus !== 'rejected' && (
                      <button
                        type="button"
                        onClick={() => handleRestaurantApproval(rest.id, 'rejected')}
                        className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold"
                      >
                        <X className="w-3.5 h-3.5" />
                        Reject
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'users' && (
            <div className="rounded-2xl bg-white border border-[#17243A]/10 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FFF9F3] border-b border-[#17243A]/10 text-[#17243A]/70">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Name</th>
                    <th className="px-4 py-3 font-semibold">Email</th>
                    <th className="px-4 py-3 font-semibold">Role</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#17243A]/8">
                  {data.users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#FFF9F3]/60">
                      <td className="px-4 py-3 font-semibold text-[#17243A]">{u.name}</td>
                      <td className="px-4 py-3 text-[#17243A]/75">{u.email}</td>
                      <td className="px-4 py-3 font-mono">{u.role}</td>
                      <td className="px-4 py-3">
                        <span className={u.isActive ? 'text-emerald-700 font-semibold' : 'text-red-600 font-semibold'}>
                          {u.isActive ? 'Active' : 'Deactivated'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {u.role !== 'admin' && (
                          <button
                            type="button"
                            onClick={() => handleToggleUserActive(u)}
                            className="px-3 py-1.5 rounded-lg border border-[#17243A]/15 text-xs font-semibold hover:border-[#F47738]"
                          >
                            {u.isActive ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'delivery' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.deliveryPartners.map((dp) => (
                <div
                  key={dp.id}
                  className="rounded-2xl bg-white border border-[#17243A]/10 p-5 space-y-2"
                >
                  <div className="flex justify-between">
                    <h4 className="text-base font-bold text-[#17243A]">{dp.name}</h4>
                    <span
                      className={`text-xs font-semibold ${
                        dp.isOnline ? 'text-emerald-700' : 'text-[#17243A]/55'
                      }`}
                    >
                      {dp.isOnline ? 'Online' : 'Offline'}
                    </span>
                  </div>
                  <p className="text-xs text-[#17243A]/70">
                    {dp.vehicleType} ({dp.vehicleNumber}) · {dp.phone}
                  </p>
                  <p className="text-xs font-semibold text-[#17243A] tabular-nums pt-2 border-t border-[#17243A]/8">
                    {dp.totalDeliveries} deliveries · ₹{dp.totalEarnings} earned
                  </p>
                </div>
              ))}
            </div>
          )}

          {activeTab === 'food' && (
            <div className="rounded-2xl bg-white border border-[#17243A]/10 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FFF9F3] border-b border-[#17243A]/10 text-[#17243A]/70">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Dish</th>
                    <th className="px-4 py-3 font-semibold">Restaurant</th>
                    <th className="px-4 py-3 font-semibold">Category</th>
                    <th className="px-4 py-3 font-semibold">Price</th>
                    <th className="px-4 py-3 font-semibold text-right">Availability</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#17243A]/8">
                  {data.foodItems.map((f) => (
                    <tr key={f.id}>
                      <td className="px-4 py-3 font-semibold text-[#17243A]">{f.name}</td>
                      <td className="px-4 py-3 text-[#17243A]/75">{f.restaurantName}</td>
                      <td className="px-4 py-3 text-[#17243A]/75">{f.categoryName}</td>
                      <td className="px-4 py-3 tabular-nums font-semibold">₹{f.price}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleToggleFood(f.id, !f.isAvailable)}
                          className={`px-3 py-1 rounded-lg text-xs font-semibold ${
                            f.isAvailable
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : 'bg-red-50 text-red-700 border border-red-200'
                          }`}
                        >
                          {f.isAvailable ? 'Available' : 'Disabled'}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="rounded-2xl bg-white border border-[#17243A]/10 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FFF9F3] border-b border-[#17243A]/10 text-[#17243A]/70">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Order</th>
                    <th className="px-4 py-3 font-semibold">Customer</th>
                    <th className="px-4 py-3 font-semibold">Restaurant</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 font-semibold">Total</th>
                    <th className="px-4 py-3 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#17243A]/8">
                  {data.orders.map((ord) => (
                    <tr key={ord.id}>
                      <td className="px-4 py-3 font-mono font-semibold">{ord.orderNumber}</td>
                      <td className="px-4 py-3">{ord.customerName}</td>
                      <td className="px-4 py-3">{ord.restaurantName}</td>
                      <td className="px-4 py-3 font-semibold text-[#F47738]">{ord.status}</td>
                      <td className="px-4 py-3 tabular-nums font-semibold">₹{ord.totalAmount}</td>
                      <td className="px-4 py-3 text-right">
                        {!['Delivered', 'Cancelled', 'Rejected'].includes(ord.status) && (
                          <button
                            type="button"
                            onClick={() => handleCancelOrder(ord.id)}
                            className="px-3 py-1 rounded-lg border border-red-200 text-red-700 font-semibold"
                          >
                            Cancel
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'payments' && (
            <div className="rounded-2xl bg-white border border-[#17243A]/10 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#FFF9F3] border-b border-[#17243A]/10 text-[#17243A]/70">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Ref</th>
                    <th className="px-4 py-3 font-semibold">Method</th>
                    <th className="px-4 py-3 font-semibold">Meta</th>
                    <th className="px-4 py-3 font-semibold">Amount</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#17243A]/8">
                  {data.payments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-4 py-3 font-mono">{p.transactionRef}</td>
                      <td className="px-4 py-3 font-semibold">{p.method}</td>
                      <td className="px-4 py-3 text-[#17243A]/70">{p.maskedMeta}</td>
                      <td className="px-4 py-3 tabular-nums font-semibold">₹{p.amount}</td>
                      <td className="px-4 py-3 font-semibold">{p.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {activeTab === 'support' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h3 className="text-lg font-bold text-[#17243A]">Support Tickets &amp; Complaints</h3>
                {data.supportTickets.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-2xl bg-white border border-[#17243A]/10 p-5 space-y-3"
                  >
                    <div className="flex justify-between text-xs">
                      <strong>
                        {t.subject} ({t.name})
                      </strong>
                      <span className="font-semibold text-[#F47738]">{t.status}</span>
                    </div>
                    <p className="text-xs text-[#17243A]/75">{t.message}</p>
                    <input
                      type="text"
                      value={replyMap[t.id] ?? t.adminReply ?? ''}
                      onChange={(e) => setReplyMap((p) => ({ ...p, [t.id]: e.target.value }))}
                      placeholder="Write admin response..."
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#17243A]/15"
                    />
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => handleResolveTicket(t.id, 'In Review')}
                        className="px-3 py-1.5 rounded-lg border border-[#17243A]/15 text-xs font-semibold"
                      >
                        Mark In Review
                      </button>
                      <button
                        type="button"
                        onClick={() => handleResolveTicket(t.id, 'Resolved')}
                        className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold"
                      >
                        Resolve Ticket
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="space-y-4">
                <h3 className="text-lg font-bold text-[#17243A]">Customer Reviews</h3>
                {data.reviews.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl bg-white border border-[#17243A]/10 p-5 space-y-1.5"
                  >
                    <div className="flex justify-between text-xs">
                      <strong>
                        {r.customerName} · {r.restaurantName}
                      </strong>
                      <span className="font-semibold text-[#F47738]">{r.rating}.0 ★</span>
                    </div>
                    <p className="text-xs text-[#17243A]/75">{r.comment}</p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'settings' && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <form
                onSubmit={handleSaveSettings}
                className="rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-4"
              >
                <h3 className="text-lg font-bold text-[#17243A]">Platform Pricing &amp; Banner</h3>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Top Announcement Banner
                  </label>
                  <input
                    type="text"
                    value={banner}
                    onChange={(e) => setBanner(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold mb-1">Base Delivery (₹)</label>
                    <input
                      type="number"
                      value={baseFee}
                      onChange={(e) => setBaseFee(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Free Above (₹)</label>
                    <input
                      type="number"
                      value={freeThreshold}
                      onChange={(e) => setFreeThreshold(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold mb-1">Tax (%)</label>
                    <input
                      type="number"
                      value={taxPct}
                      onChange={(e) => setTaxPct(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                    />
                  </div>
                </div>
                <button
                  type="submit"
                  className="px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-xs font-semibold"
                >
                  Save System Settings
                </button>
              </form>

              <div className="space-y-6">
                <form
                  onSubmit={handleBroadcast}
                  className="rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <Megaphone className="w-4 h-4 text-[#F47738]" />
                    <h3 className="text-base font-bold text-[#17243A]">
                      Broadcast In-App Notification
                    </h3>
                  </div>
                  <input
                    type="text"
                    required
                    value={broadcastTitle}
                    onChange={(e) => setBroadcastTitle(e.target.value)}
                    placeholder="Announcement Title"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                  />
                  <textarea
                    rows={2}
                    required
                    value={broadcastMsg}
                    onChange={(e) => setBroadcastMsg(e.target.value)}
                    placeholder="Message to all active customers & partners..."
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#17243A] text-white text-xs font-semibold"
                  >
                    Send Broadcast
                  </button>
                </form>

                <form
                  onSubmit={handleCreateCoupon}
                  className="rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-3"
                >
                  <h3 className="text-base font-bold text-[#17243A]">Create Promo Coupon</h3>
                  <div className="grid grid-cols-3 gap-2">
                    <input
                      type="text"
                      required
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="CODE"
                      className="px-3 py-2 text-sm rounded-xl border border-[#17243A]/15 font-mono"
                    />
                    <input
                      type="number"
                      required
                      value={couponVal}
                      onChange={(e) => setCouponVal(e.target.value)}
                      placeholder="% Off"
                      className="px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                    />
                    <input
                      type="number"
                      required
                      value={couponMin}
                      onChange={(e) => setCouponMin(e.target.value)}
                      placeholder="Min ₹"
                      className="px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                    />
                  </div>
                  <input
                    type="text"
                    required
                    value={couponDesc}
                    onChange={(e) => setCouponDesc(e.target.value)}
                    placeholder="Offer description"
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                  />
                  <button
                    type="submit"
                    className="px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-xs font-semibold"
                  >
                    Add Coupon
                  </button>
                </form>
              </div>
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
