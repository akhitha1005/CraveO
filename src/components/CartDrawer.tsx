import {
  CheckCircle2,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  ShoppingBag,
  Smartphone,
  Tag,
  Trash2,
  Wallet,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import { useToast } from '../context/ToastContext.tsx';
import { apiFetch } from '../services/api.ts';
import type { Address, PaymentMethod } from '../shared/types.ts';
import { ConfirmDialog } from './ConfirmDialog.tsx';
import { ImageWithFallback } from './ImageWithFallback.tsx';

export function CartDrawer() {
  const { user } = useAuth();
  const {
    cart,
    drawerOpen,
    setDrawerOpen,
    updateQuantity,
    removeItem,
    applyCoupon,
    refreshCart,
    pendingReplaceItem,
    confirmReplaceCart,
    cancelReplaceCart,
  } = useCart();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [couponInput, setCouponInput] = useState('');
  const [checkoutMode, setCheckoutMode] = useState(false);
  const [addresses, setAddresses] = useState<Address[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [upiHandle, setUpiHandle] = useState('customer@okaxis');
  const [cardLast4, setCardLast4] = useState('4242');
  const [instructions, setInstructions] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Quick add address inside drawer if customer has none
  const [addingAddress, setAddingAddress] = useState(false);
  const [newStreet, setNewStreet] = useState('');
  const [newCity, setNewCity] = useState('Hyderabad');
  const [newPincode, setNewPincode] = useState('500034');

  useEffect(() => {
    if (drawerOpen && user?.role === 'customer') {
      apiFetch<{ addresses: Address[] }>('/addresses')
        .then((res) => {
          setAddresses(res.addresses);
          const def = res.addresses.find((a) => a.isDefault) ?? res.addresses[0];
          if (def) setSelectedAddressId(def.id);
        })
        .catch(() => {});
    }
  }, [drawerOpen, user]);

  const handleSaveQuickAddress = async () => {
    if (!newStreet.trim() || !newCity.trim()) {
      showToast('Enter street and city for delivery address.', 'error');
      return;
    }
    try {
      const res = await apiFetch<{ address: Address }>('/addresses', {
        method: 'POST',
        body: JSON.stringify({
          label: 'Home',
          recipientName: user?.name ?? 'Customer',
          phone: user?.phone ?? '+91 90000 00000',
          street: newStreet.trim(),
          landmark: '',
          city: newCity.trim(),
          pincode: newPincode.trim() || '500001',
          isDefault: true,
        }),
      });
      setAddresses((prev) => [...prev, res.address]);
      setSelectedAddressId(res.address.id);
      setAddingAddress(false);
      setNewStreet('');
      showToast('Delivery address saved', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save address', 'error');
    }
  };

  const handlePlaceOrder = async () => {
    if (!selectedAddressId) {
      showToast('Please select or add a delivery address.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      const data = await apiFetch<{ order: { orderNumber: string } }>('/orders', {
        method: 'POST',
        body: JSON.stringify({
          addressId: selectedAddressId,
          paymentMethod,
          upiHandle: paymentMethod === 'UPI' ? upiHandle : undefined,
          cardLast4: paymentMethod === 'Card' ? cardLast4 : undefined,
          specialInstructions: instructions,
        }),
      });
      await refreshCart();
      setCheckoutMode(false);
      setDrawerOpen(false);
      setInstructions('');
      showToast(`Order ${data.order.orderNumber} confirmed!`, 'success');
      navigate('/dashboard/customer?tab=orders');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Order placement failed', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <ConfirmDialog
        open={Boolean(pendingReplaceItem)}
        title="Start a fresh bag?"
        description="Your bag already contains items from another restaurant. Replace your current bag with this new item?"
        confirmLabel="Replace Bag"
        onConfirm={confirmReplaceCart}
        onCancel={cancelReplaceCart}
      />

      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-[#17243A]/45 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl border-l border-[#17243A]/10">
            <div className="px-6 py-4 border-b border-[#17243A]/10 flex items-center justify-between bg-[#FFF9F3]">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-5 h-5 text-[#F47738]" />
                <h2 className="text-lg font-bold text-[#17243A] font-display">
                  {checkoutMode ? 'Checkout' : 'Your CraveO Bag'}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => {
                  setDrawerOpen(false);
                  setCheckoutMode(false);
                }}
                className="p-1.5 rounded-lg text-[#17243A]/60 hover:text-[#17243A] hover:bg-white"
                aria-label="Close bag"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              {cart.items.length === 0 ? (
                <div className="py-16 text-center space-y-4">
                  <div className="w-14 h-14 mx-auto rounded-2xl bg-[#FFE7D5] text-[#F47738] flex items-center justify-center">
                    <ShoppingBag className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="text-base font-semibold text-[#17243A]">Your bag is empty</h3>
                    <p className="mt-1 text-sm text-[#17243A]/65">
                      Add delicious dishes from any open restaurant to get started.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setDrawerOpen(false);
                      navigate('/restaurants');
                    }}
                    className="px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-sm font-semibold hover:bg-[#DF6426] transition-colors"
                  >
                    Browse Restaurants
                  </button>
                </div>
              ) : !checkoutMode ? (
                <>
                  {cart.restaurant && (
                    <div className="pb-3 border-b border-[#17243A]/10">
                      <p className="text-xs text-[#17243A]/60">Ordering from</p>
                      <p className="text-base font-semibold text-[#17243A]">
                        {cart.restaurant.name}
                      </p>
                      <p className="text-xs text-[#17243A]/60 mt-0.5">
                        {cart.restaurant.deliveryTimeMin} mins · Min order ₹{cart.restaurant.minOrderAmount}
                      </p>
                    </div>
                  )}

                  <div className="divide-y divide-[#17243A]/10">
                    {cart.items.map((item) => (
                      <div key={item.id} className="py-3.5 flex items-center gap-3">
                        <ImageWithFallback
                          src={item.imageUrl}
                          alt={item.name}
                          className="w-14 h-14 rounded-xl object-cover shrink-0 border border-[#17243A]/10"
                        />
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-[#17243A] truncate">
                            {item.name}
                          </p>
                          <p className="text-xs text-[#17243A]/60 mt-0.5 tabular-nums">
                            {item.isVeg ? 'Veg' : 'Non-Veg'} · ₹{item.price}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <div className="inline-flex items-center border border-[#17243A]/15 rounded-lg bg-[#FFF9F3]">
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity - 1)}
                              className="p-1.5 text-[#17243A] hover:text-[#F47738]"
                              aria-label="Decrease quantity"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="px-2 text-xs font-semibold tabular-nums">
                              {item.quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => updateQuantity(item.id, item.quantity + 1)}
                              className="p-1.5 text-[#17243A] hover:text-[#F47738]"
                              aria-label="Increase quantity"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <button
                            type="button"
                            onClick={() => removeItem(item.id)}
                            className="p-1.5 text-[#17243A]/45 hover:text-red-600"
                            aria-label="Remove item"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Coupon Section */}
                  <div className="pt-2">
                    <label className="block text-xs font-semibold text-[#17243A] mb-1.5">
                      Apply Promo Coupon
                    </label>
                    <div className="flex gap-2">
                      <div className="relative flex-1">
                        <Tag className="w-4 h-4 text-[#17243A]/40 absolute left-3 top-2.5" />
                        <input
                          type="text"
                          value={couponInput}
                          onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                          placeholder="Try CRAVE20 or FREEDEL"
                          className="w-full pl-9 pr-3 py-2 text-sm rounded-xl border border-[#17243A]/15 focus:outline-none focus:border-[#F47738]"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={() => applyCoupon(couponInput)}
                        className="px-4 py-2 rounded-xl bg-[#17243A] text-white text-xs font-semibold hover:bg-[#17243A]/90 whitespace-nowrap"
                      >
                        Apply
                      </button>
                    </div>
                    {cart.coupon && (
                      <div className="mt-2 flex items-center justify-between text-xs text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                        <span>
                          Applied <strong>{cart.coupon.code}</strong> (-₹{cart.discountAmount})
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            setCouponInput('');
                            applyCoupon('');
                          }}
                          className="underline font-medium"
                        >
                          Remove
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Bill Breakdown */}
                  <div className="rounded-xl bg-[#FFF9F3] border border-[#17243A]/10 p-4 space-y-2 text-sm">
                    <div className="flex justify-between text-[#17243A]/75">
                      <span>Item Subtotal</span>
                      <span className="tabular-nums">₹{cart.subtotal}</span>
                    </div>
                    {cart.discountAmount > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <span>Coupon Discount</span>
                        <span className="tabular-nums">-₹{cart.discountAmount}</span>
                      </div>
                    )}
                    <div className="flex justify-between text-[#17243A]/75">
                      <span>Delivery Fee</span>
                      <span className="tabular-nums">
                        {cart.deliveryFee === 0 ? 'Free' : `₹${cart.deliveryFee}`}
                      </span>
                    </div>
                    <div className="flex justify-between text-[#17243A]/75">
                      <span>Taxes (5%)</span>
                      <span className="tabular-nums">₹{cart.taxAmount}</span>
                    </div>
                    <div className="pt-2 border-t border-[#17243A]/10 flex justify-between font-bold text-[#17243A] text-base">
                      <span>To Pay</span>
                      <span className="tabular-nums">₹{cart.totalAmount}</span>
                    </div>
                  </div>
                </>
              ) : (
                /* Checkout View */
                <div className="space-y-5">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <h3 className="text-sm font-semibold text-[#17243A] flex items-center gap-1.5">
                        <MapPin className="w-4 h-4 text-[#F47738]" />
                        Delivery Address
                      </h3>
                      <button
                        type="button"
                        onClick={() => setAddingAddress((v) => !v)}
                        className="text-xs font-semibold text-[#F47738] hover:underline"
                      >
                        {addingAddress ? 'Cancel' : '+ Add New'}
                      </button>
                    </div>

                    {addingAddress && (
                      <div className="mb-3 p-3.5 rounded-xl bg-[#FFF9F3] border border-[#17243A]/10 space-y-2.5">
                        <input
                          type="text"
                          value={newStreet}
                          onChange={(e) => setNewStreet(e.target.value)}
                          placeholder="Flat / Building / Street"
                          className="w-full px-3 py-2 text-sm rounded-lg border border-[#17243A]/15 bg-white"
                        />
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            type="text"
                            value={newCity}
                            onChange={(e) => setNewCity(e.target.value)}
                            placeholder="City"
                            className="px-3 py-2 text-sm rounded-lg border border-[#17243A]/15 bg-white"
                          />
                          <input
                            type="text"
                            value={newPincode}
                            onChange={(e) => setNewPincode(e.target.value)}
                            placeholder="Pincode"
                            className="px-3 py-2 text-sm rounded-lg border border-[#17243A]/15 bg-white"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleSaveQuickAddress}
                          className="w-full py-2 rounded-lg bg-[#17243A] text-white text-xs font-semibold"
                        >
                          Save Address
                        </button>
                      </div>
                    )}

                    <div className="space-y-2">
                      {addresses.map((addr) => (
                        <label
                          key={addr.id}
                          className={`block p-3 rounded-xl border cursor-pointer transition-colors ${
                            selectedAddressId === addr.id
                              ? 'border-[#F47738] bg-[#FFE7D5]/35'
                              : 'border-[#17243A]/12 hover:bg-[#FFF9F3]'
                          }`}
                        >
                          <div className="flex items-start gap-2.5">
                            <input
                              type="radio"
                              name="deliveryAddress"
                              checked={selectedAddressId === addr.id}
                              onChange={() => setSelectedAddressId(addr.id)}
                              className="mt-1 accent-[#F47738]"
                            />
                            <div className="text-xs">
                              <p className="font-semibold text-[#17243A]">
                                {addr.label} · {addr.recipientName}
                              </p>
                              <p className="text-[#17243A]/75 mt-0.5">
                                {addr.street}, {addr.city} {addr.pincode}
                              </p>
                            </div>
                          </div>
                        </label>
                      ))}
                      {addresses.length === 0 && !addingAddress && (
                        <p className="text-xs text-[#17243A]/65">
                          No saved address yet. Click "+ Add New" above to add one.
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Simulated Payment Selector */}
                  <div>
                    <h3 className="text-sm font-semibold text-[#17243A] mb-2">
                      Payment Method (Academic Simulation)
                    </h3>
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: 'UPI', label: 'UPI', icon: Smartphone },
                          { id: 'Card', label: 'Card', icon: CreditCard },
                          { id: 'COD', label: 'Cash (COD)', icon: Wallet },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = paymentMethod === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => setPaymentMethod(opt.id)}
                            className={`flex flex-col items-center gap-1 p-3 rounded-xl border text-xs font-semibold transition-colors ${
                              active
                                ? 'border-[#F47738] bg-[#FFE7D5]/50 text-[#17243A]'
                                : 'border-[#17243A]/12 text-[#17243A]/70 hover:bg-[#FFF9F3]'
                            }`}
                          >
                            <Icon className="w-4 h-4 text-[#F47738]" />
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>

                    {paymentMethod === 'UPI' && (
                      <div className="mt-2.5">
                        <input
                          type="text"
                          value={upiHandle}
                          onChange={(e) => setUpiHandle(e.target.value)}
                          placeholder="Simulated UPI ID (e.g. name@okaxis)"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#17243A]/15"
                        />
                      </div>
                    )}
                    {paymentMethod === 'Card' && (
                      <div className="mt-2.5 space-y-1.5">
                        <input
                          type="text"
                          maxLength={4}
                          value={cardLast4}
                          onChange={(e) => setCardLast4(e.target.value.replace(/\D/g, ''))}
                          placeholder="Demo Card Last 4 Digits (e.g. 4242)"
                          className="w-full px-3 py-2 text-xs rounded-xl border border-[#17243A]/15"
                        />
                        <p className="text-[11px] text-[#17243A]/60">
                          Simulated checkout only — do not enter real card numbers.
                        </p>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-[#17243A] mb-1">
                      Cooking or Delivery Instructions (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={instructions}
                      onChange={(e) => setInstructions(e.target.value)}
                      placeholder="e.g., Less spicy, ring doorbell once"
                      className="w-full px-3 py-2 text-xs rounded-xl border border-[#17243A]/15 resize-none"
                    />
                  </div>
                </div>
              )}
            </div>

            {cart.items.length > 0 && (
              <div className="p-6 border-t border-[#17243A]/10 bg-white space-y-2.5">
                {!checkoutMode ? (
                  <button
                    type="button"
                    onClick={() => setCheckoutMode(true)}
                    className="w-full py-3 rounded-xl bg-[#F47738] text-white text-sm font-semibold hover:bg-[#DF6426] transition-colors flex items-center justify-between px-5"
                  >
                    <span>Proceed to Checkout</span>
                    <span className="tabular-nums">₹{cart.totalAmount}</span>
                  </button>
                ) : (
                  <div className="flex gap-2.5">
                    <button
                      type="button"
                      onClick={() => setCheckoutMode(false)}
                      className="px-4 py-3 rounded-xl border border-[#17243A]/15 text-sm font-semibold text-[#17243A]"
                    >
                      Back
                    </button>
                    <button
                      type="button"
                      disabled={submitting}
                      onClick={handlePlaceOrder}
                      className="flex-1 py-3 rounded-xl bg-[#F47738] text-white text-sm font-semibold hover:bg-[#DF6426] disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2"
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      {submitting ? 'Confirming Order...' : `Pay ₹${cart.totalAmount} & Place Order`}
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
