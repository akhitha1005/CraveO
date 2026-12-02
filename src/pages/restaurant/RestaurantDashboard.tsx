import {
  BarChart3,
  ClipboardList,
  Edit2,
  Plus,
  Settings,
  Star,
  Trash2,
  Upload,
  UtensilsCrossed,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ConfirmDialog } from '../../components/ConfirmDialog.tsx';
import { ImageWithFallback } from '../../components/ImageWithFallback.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { DashboardLayout, type SidebarNavItem } from '../../layouts/DashboardLayout.tsx';
import { apiFetch } from '../../services/api.ts';
import type { FoodCategory, FoodItem, Order, Restaurant, Review } from '../../shared/types.ts';

interface RestaurantOverviewResponse {
  restaurant: Restaurant;
  kpis: {
    totalOrders: number;
    todaysSales: number;
    totalRevenue: number;
    pendingOrders: number;
    completedOrders: number;
  };
  salesChart: { date: string; label: string; orders: number; revenue: number }[];
  orders: (Order & {
    customerName: string;
    items: { id: string; name: string; quantity: number; price: number }[];
  })[];
  menuItems: (FoodItem & { categoryName: string })[];
  categories: FoodCategory[];
  reviews: Review[];
}

export function RestaurantDashboard() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('overview');
  const [data, setData] = useState<RestaurantOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  // Menu form modal
  const [editingItem, setEditingItem] = useState<FoodItem | null>(null);
  const [showMenuModal, setShowMenuModal] = useState(false);
  const [itemName, setItemName] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [itemPrice, setItemPrice] = useState('220');
  const [itemCatId, setItemCatId] = useState('');
  const [itemVeg, setItemVeg] = useState(true);
  const [itemAvailable, setItemAvailable] = useState(true);
  const [itemBestseller, setItemBestseller] = useState(false);
  const [itemImage, setItemImage] = useState('/src/assets/images/dish_butter_chicken_1796194079748.jpg');
  const [deleteTarget, setDeleteTarget] = useState<FoodItem | null>(null);

  // New category
  const [newCatName, setNewCatName] = useState('');

  // Restaurant profile edit
  const [restName, setRestName] = useState('');
  const [restCuisine, setRestCuisine] = useState('');
  const [restAddress, setRestAddress] = useState('');
  const [restPrep, setRestPrep] = useState('25');
  const [restMinOrder, setRestMinOrder] = useState('149');
  const [restOpen, setRestOpen] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<RestaurantOverviewResponse>('/restaurant-portal/overview');
      setData(res);
      setRestName(res.restaurant.name);
      setRestCuisine(res.restaurant.cuisine);
      setRestAddress(res.restaurant.address);
      setRestPrep(String(res.restaurant.deliveryTimeMin));
      setRestMinOrder(String(res.restaurant.minOrderAmount));
      setRestOpen(res.restaurant.isOpen);
      if (res.categories.length > 0 && !itemCatId) {
        setItemCatId(res.categories[0].id);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load restaurant data', 'error');
    } finally {
      setLoading(false);
    }
  }, [itemCatId, showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Sales & Analytics', icon: BarChart3 },
    {
      id: 'orders',
      label: 'Orders Queue',
      icon: ClipboardList,
      badge: data?.kpis.pendingOrders,
    },
    { id: 'menu', label: 'Menu & Categories', icon: UtensilsCrossed },
    { id: 'reviews', label: 'Customer Reviews', icon: Star },
    { id: 'profile', label: 'Kitchen Settings', icon: Settings },
  ];

  const openAddItem = () => {
    setEditingItem(null);
    setItemName('');
    setItemDesc('');
    setItemPrice('220');
    setItemVeg(true);
    setItemAvailable(true);
    setItemBestseller(false);
    setItemImage('/src/assets/images/dish_butter_chicken_1796194079748.jpg');
    setShowMenuModal(true);
  };

  const openEditItem = (item: FoodItem) => {
    setEditingItem(item);
    setItemName(item.name);
    setItemDesc(item.description);
    setItemPrice(String(item.price));
    setItemCatId(item.categoryId);
    setItemVeg(item.isVeg);
    setItemAvailable(item.isAvailable);
    setItemBestseller(item.isBestseller);
    setItemImage(item.imageUrl);
    setShowMenuModal(true);
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 450 * 1024) {
      showToast('Image must be under 450KB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setItemImage(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSaveMenuItem = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = {
      name: itemName,
      description: itemDesc,
      categoryId: itemCatId,
      price: Number(itemPrice),
      imageUrl: itemImage,
      isVeg: itemVeg,
      isAvailable: itemAvailable,
      isBestseller: itemBestseller,
    };
    try {
      if (editingItem) {
        await apiFetch(`/restaurant-portal/menu/${editingItem.id}`, {
          method: 'PATCH',
          body: JSON.stringify(payload),
        });
        showToast('Dish updated', 'success');
      } else {
        await apiFetch('/restaurant-portal/menu', {
          method: 'POST',
          body: JSON.stringify(payload),
        });
        showToast('Dish added to menu', 'success');
      }
      setShowMenuModal(false);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save dish', 'error');
    }
  };

  const handleDeleteItem = async () => {
    if (!deleteTarget) return;
    try {
      await apiFetch(`/restaurant-portal/menu/${deleteTarget.id}`, { method: 'DELETE' });
      showToast('Dish removed', 'success');
      setDeleteTarget(null);
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not delete dish', 'error');
    }
  };

  const handleOrderStatus = async (
    orderId: string,
    status: 'Accepted' | 'Preparing' | 'Ready for Pickup' | 'Delivered' | 'Rejected'
  ) => {
    try {
      await apiFetch(`/restaurant-portal/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Order marked ${status}`, 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    try {
      await apiFetch('/restaurant-portal/categories', {
        method: 'POST',
        body: JSON.stringify({ name: newCatName.trim() }),
      });
      showToast('Category added', 'success');
      setNewCatName('');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not add category', 'error');
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiFetch('/restaurant-portal/profile', {
        method: 'PATCH',
        body: JSON.stringify({
          name: restName,
          cuisine: restCuisine,
          address: restAddress,
          deliveryTimeMin: Number(restPrep),
          minOrderAmount: Number(restMinOrder),
          isOpen: restOpen,
        }),
      });
      showToast('Restaurant settings saved', 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save settings', 'error');
    }
  };

  return (
    <DashboardLayout
      title={data?.restaurant.name ?? 'Restaurant Portal'}
      subtitle="Kitchen Partner"
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      headerAction={
        <button
          type="button"
          onClick={openAddItem}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F47738] text-white text-xs font-semibold hover:bg-[#DF6426] whitespace-nowrap"
        >
          <Plus className="w-4 h-4" />
          Add Menu Dish
        </button>
      }
    >
      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Remove "${deleteTarget?.name}"?`}
        description="This dish will be permanently removed from your restaurant menu."
        confirmLabel="Remove Dish"
        destructive
        onConfirm={handleDeleteItem}
        onCancel={() => setDeleteTarget(null)}
      />

      {showMenuModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#17243A]/50 p-4">
          <form
            onSubmit={handleSaveMenuItem}
            className="w-full max-w-lg rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-lg font-bold text-[#17243A]">
              {editingItem ? 'Edit Menu Dish' : 'Add New Menu Dish'}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">Dish Name</label>
                <input
                  type="text"
                  required
                  value={itemName}
                  onChange={(e) => setItemName(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Price (₹)</label>
                <input
                  type="number"
                  required
                  min={10}
                  value={itemPrice}
                  onChange={(e) => setItemPrice(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Category</label>
              <select
                value={itemCatId}
                onChange={(e) => setItemCatId(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#17243A]/15 bg-white"
              >
                {(data?.categories ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Description</label>
              <textarea
                rows={2}
                required
                value={itemDesc}
                onChange={(e) => setItemDesc(e.target.value)}
                className="w-full px-3 py-2 text-sm rounded-xl border border-[#17243A]/15"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">Dish Image (Upload or Path)</label>
              <div className="flex items-center gap-3">
                <input
                  type="text"
                  value={itemImage}
                  onChange={(e) => setItemImage(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs rounded-xl border border-[#17243A]/15"
                />
                <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#17243A]/15 text-xs font-semibold cursor-pointer hover:bg-[#FFF9F3]">
                  <Upload className="w-3.5 h-3.5 text-[#F47738]" />
                  Upload
                  <input type="file" accept="image/*" onChange={handleImageUpload} className="hidden" />
                </label>
              </div>
            </div>

            <div className="flex flex-wrap gap-4 text-xs font-medium">
              <label className="inline-flex items-center gap-2">
                <input type="checkbox" checked={itemVeg} onChange={(e) => setItemVeg(e.target.checked)} />
                Vegetarian
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={itemAvailable}
                  onChange={(e) => setItemAvailable(e.target.checked)}
                />
                Available Now
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={itemBestseller}
                  onChange={(e) => setItemBestseller(e.target.checked)}
                />
                Mark Bestseller
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowMenuModal(false)}
                className="px-4 py-2 rounded-xl border border-[#17243A]/15 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-[#F47738] text-white text-xs font-semibold"
              >
                Save Dish
              </button>
            </div>
          </form>
        </div>
      )}

      {loading || !data ? (
        <div className="h-52 rounded-2xl bg-white border border-[#17243A]/10 animate-pulse" />
      ) : (
        <>
          {data.restaurant.approvalStatus !== 'approved' && (
            <div className="rounded-2xl bg-[#FFE7D5] border border-[#F47738]/40 px-5 py-3 text-sm text-[#17243A]">
              Kitchen Approval Status: <strong className="uppercase">{data.restaurant.approvalStatus}</strong> — An administrator must approve your restaurant before it appears in public listings.
            </div>
          )}

          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5">
                  <p className="text-xs text-[#17243A]/60">Total Orders</p>
                  <p className="mt-1 text-2xl font-bold text-[#17243A] tabular-nums">
                    {data.kpis.totalOrders}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5">
                  <p className="text-xs text-[#17243A]/60">Today&apos;s Sales</p>
                  <p className="mt-1 text-2xl font-bold text-[#F47738] tabular-nums">
                    ₹{data.kpis.todaysSales}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5">
                  <p className="text-xs text-[#17243A]/60">Pending Queue</p>
                  <p className="mt-1 text-2xl font-bold text-[#17243A] tabular-nums">
                    {data.kpis.pendingOrders}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5">
                  <p className="text-xs text-[#17243A]/60">Completed Orders</p>
                  <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
                    {data.kpis.completedOrders}
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#17243A]/10 p-6">
                <h3 className="text-base font-bold text-[#17243A] mb-4">
                  7-Day Revenue Trend (₹)
                </h3>
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={data.salesChart}>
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
            </div>
          )}

          {activeTab === 'orders' && (
            <div className="space-y-4">
              {data.orders.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-10 text-center text-sm text-[#17243A]/65">
                  No orders received yet.
                </div>
              ) : (
                data.orders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl bg-white border border-[#17243A]/10 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 text-xs font-mono text-[#17243A]/60">
                        <span>{ord.orderNumber}</span>
                        <span>·</span>
                        <span className="font-sans font-semibold text-[#F47738]">{ord.status}</span>
                      </div>
                      <h4 className="text-base font-bold text-[#17243A]">
                        {ord.customerName} — <span className="tabular-nums">₹{ord.totalAmount}</span>
                      </h4>
                      <p className="text-xs text-[#17243A]/75">
                        {ord.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                      </p>
                      {ord.specialInstructions && (
                        <p className="text-xs text-[#17243A]/60 italic">
                          Note: {ord.specialInstructions}
                        </p>
                      )}
                    </div>

                    <div className="flex flex-wrap gap-2 shrink-0">
                      {ord.status === 'Pending' && (
                        <>
                          <button
                            type="button"
                            onClick={() => handleOrderStatus(ord.id, 'Accepted')}
                            className="px-3.5 py-2 rounded-xl bg-[#F47738] text-white text-xs font-semibold"
                          >
                            Accept Order
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOrderStatus(ord.id, 'Rejected')}
                            className="px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {ord.status === 'Accepted' && (
                        <button
                          type="button"
                          onClick={() => handleOrderStatus(ord.id, 'Preparing')}
                          className="px-3.5 py-2 rounded-xl bg-[#17243A] text-white text-xs font-semibold"
                        >
                          Start Preparing
                        </button>
                      )}
                      {ord.status === 'Preparing' && (
                        <button
                          type="button"
                          onClick={() => handleOrderStatus(ord.id, 'Ready for Pickup')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold"
                        >
                          Mark Ready for Pickup
                        </button>
                      )}
                      {ord.status === 'Ready for Pickup' && (
                        <button
                          type="button"
                          onClick={() => handleOrderStatus(ord.id, 'Delivered')}
                          className="px-3.5 py-2 rounded-xl border border-[#17243A]/15 text-xs font-semibold text-[#17243A]"
                        >
                          Mark Completed
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'menu' && (
            <div className="space-y-6">
              <form
                onSubmit={handleAddCategory}
                className="rounded-2xl bg-white border border-[#17243A]/10 p-4 flex flex-wrap items-center gap-3"
              >
                <input
                  type="text"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  placeholder="New Food Category (e.g., Chef Specials)"
                  className="flex-1 min-w-[200px] px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#17243A] text-white text-xs font-semibold"
                >
                  Add Category
                </button>
              </form>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {data.menuItems.map((item) => (
                  <div
                    key={item.id}
                    className="rounded-2xl bg-white border border-[#17243A]/10 p-4 flex items-center gap-4"
                  >
                    <ImageWithFallback
                      src={item.imageUrl}
                      alt={item.name}
                      className="w-20 h-20 rounded-xl object-cover shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] text-[#17243A]/60">
                        {item.categoryName} · {item.isVeg ? 'Veg' : 'Non-Veg'} ·{' '}
                        <span className={item.isAvailable ? 'text-emerald-700' : 'text-red-600'}>
                          {item.isAvailable ? 'In Stock' : 'Sold Out'}
                        </span>
                      </p>
                      <h4 className="text-sm font-bold text-[#17243A] truncate">{item.name}</h4>
                      <p className="text-sm font-bold text-[#F47738] tabular-nums mt-1">
                        ₹{item.price}
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditItem(item)}
                        className="p-2 rounded-xl border border-[#17243A]/12 text-[#17243A] hover:border-[#F47738]"
                        aria-label="Edit dish"
                      >
                        <Edit2 className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        className="p-2 rounded-xl border border-[#17243A]/12 text-red-600 hover:bg-red-50"
                        aria-label="Delete dish"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {activeTab === 'reviews' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {data.reviews.length === 0 ? (
                <div className="md:col-span-2 rounded-2xl bg-white border border-[#17243A]/10 p-8 text-center text-sm text-[#17243A]/65">
                  No customer reviews yet.
                </div>
              ) : (
                data.reviews.map((r) => (
                  <div
                    key={r.id}
                    className="rounded-2xl bg-white border border-[#17243A]/10 p-5 space-y-2"
                  >
                    <div className="flex justify-between text-xs">
                      <strong className="text-[#17243A]">{r.customerName}</strong>
                      <span className="font-semibold text-[#F47738] tabular-nums">
                        {r.rating}.0 ★
                      </span>
                    </div>
                    <p className="text-sm text-[#17243A]/75">{r.comment}</p>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'profile' && (
            <form
              onSubmit={handleSaveProfile}
              className="max-w-xl rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-4"
            >
              <h3 className="text-lg font-bold text-[#17243A]">Restaurant Profile</h3>
              <div>
                <label className="block text-xs font-semibold mb-1">Restaurant Name</label>
                <input
                  type="text"
                  required
                  value={restName}
                  onChange={(e) => setRestName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Cuisine</label>
                <input
                  type="text"
                  required
                  value={restCuisine}
                  onChange={(e) => setRestCuisine(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Street Address</label>
                <input
                  type="text"
                  required
                  value={restAddress}
                  onChange={(e) => setRestAddress(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold mb-1">Delivery ETA (mins)</label>
                  <input
                    type="number"
                    required
                    value={restPrep}
                    onChange={(e) => setRestPrep(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Min Order (₹)</label>
                  <input
                    type="number"
                    required
                    value={restMinOrder}
                    onChange={(e) => setRestMinOrder(e.target.value)}
                    className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#17243A]/15"
                  />
                </div>
              </div>
              <label className="flex items-center gap-2 text-sm font-medium">
                <input
                  type="checkbox"
                  checked={restOpen}
                  onChange={(e) => setRestOpen(e.target.checked)}
                />
                Kitchen Open &amp; Accepting Orders
              </label>
              <button
                type="submit"
                className="px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-xs font-semibold"
              >
                Save Kitchen Profile
              </button>
            </form>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
