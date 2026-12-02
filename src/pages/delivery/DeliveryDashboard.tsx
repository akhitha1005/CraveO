import {
  CheckCircle2,
  Clock,
  IndianRupee,
  LayoutDashboard,
  MapPin,
  Navigation,
  Phone,
  Power,
  Truck,
} from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useToast } from '../../context/ToastContext.tsx';
import { DashboardLayout, type SidebarNavItem } from '../../layouts/DashboardLayout.tsx';
import { apiFetch } from '../../services/api.ts';
import type { DeliveryDetail, DeliveryPartnerProfile, Order } from '../../shared/types.ts';

interface DeliveryOrderItem extends Order {
  restaurantName: string;
  restaurantAddress: string;
  restaurantPhone: string;
  customerName: string;
  customerPhone: string;
  delivery: DeliveryDetail | null;
}

interface DeliveryOverviewResponse {
  partner: DeliveryPartnerProfile;
  availableOrders: DeliveryOrderItem[];
  activeOrders: DeliveryOrderItem[];
  historyOrders: DeliveryOrderItem[];
  earningsChart: { date: string; deliveries: number; earnings: number }[];
  mapsIntegrationReady: boolean;
}

export function DeliveryDashboard() {
  const { showToast } = useToast();
  const [activeTab, setActiveTab] = useState('overview');
  const [data, setData] = useState<DeliveryOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiFetch<DeliveryOverviewResponse>('/delivery/overview');
      setData(res);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load delivery portal', 'error');
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const navItems: SidebarNavItem[] = [
    { id: 'overview', label: 'Overview & Earnings', icon: LayoutDashboard },
    {
      id: 'requests',
      label: 'Available Requests',
      icon: Navigation,
      badge: data?.availableOrders.length,
    },
    {
      id: 'active',
      label: 'Active Deliveries',
      icon: Truck,
      badge: data?.activeOrders.length,
    },
    { id: 'history', label: 'Delivery History', icon: Clock },
  ];

  const toggleOnline = async () => {
    if (!data) return;
    try {
      await apiFetch('/delivery/availability', {
        method: 'PATCH',
        body: JSON.stringify({ isOnline: !data.partner.isOnline }),
      });
      showToast(
        !data.partner.isOnline ? 'You are now Online for delivery requests' : 'You are now Offline',
        'info'
      );
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to update status', 'error');
    }
  };

  const acceptOrder = async (orderId: string) => {
    try {
      await apiFetch(`/delivery/orders/${orderId}/accept`, { method: 'POST' });
      showToast('Delivery accepted! Head to the restaurant pickup location.', 'success');
      setActiveTab('active');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not accept order', 'error');
    }
  };

  const updateDeliveryStatus = async (
    orderId: string,
    status: 'Picked Up' | 'Out for Delivery' | 'Delivered'
  ) => {
    try {
      await apiFetch(`/delivery/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      showToast(`Delivery marked ${status}`, 'success');
      await loadData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Status update failed', 'error');
    }
  };

  return (
    <DashboardLayout
      title="Delivery Partner"
      subtitle={data?.partner.currentZone ?? 'Fleet Workspace'}
      navItems={navItems}
      activeTab={activeTab}
      onTabChange={setActiveTab}
      headerAction={
        data && (
          <button
            type="button"
            onClick={toggleOnline}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap ${
              data.partner.isOnline
                ? 'bg-emerald-600 text-white hover:bg-emerald-700'
                : 'bg-[#17243A]/10 text-[#17243A] hover:bg-[#17243A]/20'
            }`}
          >
            <Power className="w-4 h-4" />
            {data.partner.isOnline ? 'Online · Accepting Orders' : 'Offline · Go Online'}
          </button>
        )
      }
    >
      {loading || !data ? (
        <div className="h-48 rounded-2xl bg-white border border-[#17243A]/10 animate-pulse" />
      ) : (
        <>
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5">
                  <p className="text-xs text-[#17243A]/60">Total Deliveries</p>
                  <p className="mt-1 text-2xl font-bold text-[#17243A] tabular-nums">
                    {data.partner.totalDeliveries}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5">
                  <p className="text-xs text-[#17243A]/60">Total Earnings</p>
                  <p className="mt-1 text-2xl font-bold text-[#F47738] tabular-nums">
                    ₹{data.partner.totalEarnings}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5">
                  <p className="text-xs text-[#17243A]/60">Active Dropoffs</p>
                  <p className="mt-1 text-2xl font-bold text-[#17243A] tabular-nums">
                    {data.activeOrders.length}
                  </p>
                </div>
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5">
                  <p className="text-xs text-[#17243A]/60">Partner Rating</p>
                  <p className="mt-1 text-2xl font-bold text-[#17243A] tabular-nums">
                    {data.partner.rating} ★
                  </p>
                </div>
              </div>

              <div className="rounded-2xl bg-white border border-[#17243A]/10 p-5 flex items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-[#17243A]">
                    Milestone-Based Tracking Active
                  </h3>
                  <p className="text-xs text-[#17243A]/70 mt-0.5">
                    {data.mapsIntegrationReady
                      ? 'Google Maps live routing enabled.'
                      : 'Status-based delivery milestones are active. Live GPS routing activates once Google Maps API credentials are configured.'}
                  </p>
                </div>
                <span className="text-xs font-mono text-[#17243A]/65 shrink-0">
                  {data.partner.vehicleType} · {data.partner.vehicleNumber}
                </span>
              </div>

              <div className="rounded-2xl bg-white border border-[#17243A]/10 p-6">
                <h3 className="text-base font-bold text-[#17243A] mb-4">
                  7-Day Delivery Payouts (₹)
                </h3>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data.earningsChart}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#17243A15" />
                      <XAxis dataKey="date" tick={{ fontSize: 12 }} />
                      <YAxis tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="earnings" fill="#F47738" radius={[8, 8, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'requests' && (
            <div className="space-y-4">
              {data.availableOrders.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-10 text-center text-sm text-[#17243A]/65">
                  No unassigned orders are Ready for Pickup right now. Check back soon or make sure a restaurant marks an order Ready for Pickup.
                </div>
              ) : (
                data.availableOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl bg-white border border-[#17243A]/10 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4"
                  >
                    <div className="space-y-1.5">
                      <p className="text-xs font-mono text-[#F47738] font-semibold">
                        {ord.orderNumber} · Payout ₹{ord.delivery?.payoutAmount ?? 55}
                      </p>
                      <h4 className="text-base font-bold text-[#17243A]">
                        Pickup: {ord.restaurantName}
                      </h4>
                      <p className="text-xs text-[#17243A]/70 flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#F47738]" />
                        From {ord.restaurantAddress} → To {ord.addressSnapshot.street},{' '}
                        {ord.addressSnapshot.city}
                      </p>
                    </div>
                    <button
                      type="button"
                      disabled={!data.partner.isOnline}
                      onClick={() => acceptOrder(ord.id)}
                      className="px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-xs font-semibold hover:bg-[#DF6426] disabled:opacity-50 whitespace-nowrap"
                    >
                      Accept Delivery
                    </button>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'active' && (
            <div className="space-y-4">
              {data.activeOrders.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-10 text-center text-sm text-[#17243A]/65">
                  No active deliveries assigned. Check Available Requests to accept an order.
                </div>
              ) : (
                data.activeOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl bg-white border border-[#17243A]/10 p-6 space-y-4"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-mono text-[#F47738] font-semibold">
                          {ord.orderNumber} · Status: {ord.status}
                        </p>
                        <h4 className="text-lg font-bold text-[#17243A] mt-0.5">
                          {ord.restaurantName} → {ord.customerName}
                        </h4>
                      </div>
                      <span className="inline-flex items-center gap-1 text-sm font-bold text-[#17243A] tabular-nums">
                        <IndianRupee className="w-4 h-4 text-[#F47738]" />
                        Payout ₹{ord.delivery?.payoutAmount ?? 55}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs bg-[#FFF9F3] rounded-xl p-4 border border-[#17243A]/10">
                      <div>
                        <p className="font-semibold text-[#17243A]/60">Pickup Location</p>
                        <p className="mt-1 font-medium text-[#17243A]">{ord.restaurantAddress}</p>
                        <p className="mt-1 text-[#17243A]/70 inline-flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {ord.restaurantPhone}
                        </p>
                      </div>
                      <div>
                        <p className="font-semibold text-[#17243A]/60">Customer Dropoff</p>
                        <p className="mt-1 font-medium text-[#17243A]">
                          {ord.addressSnapshot.street}, {ord.addressSnapshot.city}{' '}
                          {ord.addressSnapshot.pincode}
                        </p>
                        <p className="mt-1 text-[#17243A]/70 inline-flex items-center gap-1">
                          <Phone className="w-3 h-3" /> {ord.customerPhone}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap justify-end gap-2">
                      {ord.status === 'Assigned' && (
                        <button
                          type="button"
                          onClick={() => updateDeliveryStatus(ord.id, 'Picked Up')}
                          className="px-4 py-2 rounded-xl bg-[#17243A] text-white text-xs font-semibold"
                        >
                          Mark Picked Up
                        </button>
                      )}
                      {ord.status === 'Picked Up' && (
                        <button
                          type="button"
                          onClick={() => updateDeliveryStatus(ord.id, 'Out for Delivery')}
                          className="px-4 py-2 rounded-xl bg-[#F47738] text-white text-xs font-semibold"
                        >
                          Mark Out for Delivery
                        </button>
                      )}
                      {ord.status === 'Out for Delivery' && (
                        <button
                          type="button"
                          onClick={() => updateDeliveryStatus(ord.id, 'Delivered')}
                          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Complete Delivery
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {activeTab === 'history' && (
            <div className="space-y-3">
              {data.historyOrders.length === 0 ? (
                <div className="rounded-2xl bg-white border border-[#17243A]/10 p-10 text-center text-sm text-[#17243A]/65">
                  No completed deliveries yet.
                </div>
              ) : (
                data.historyOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-2xl bg-white border border-[#17243A]/10 p-4 flex items-center justify-between gap-4 text-sm"
                  >
                    <div>
                      <p className="text-xs font-mono text-[#17243A]/60">
                        {ord.orderNumber} · {new Date(ord.updatedAt).toLocaleDateString()}
                      </p>
                      <p className="font-semibold text-[#17243A]">
                        {ord.restaurantName} → {ord.addressSnapshot.city}
                      </p>
                    </div>
                    <span className="font-bold text-emerald-700 tabular-nums">
                      +₹{ord.delivery?.payoutAmount ?? 55}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </>
      )}
    </DashboardLayout>
  );
}
