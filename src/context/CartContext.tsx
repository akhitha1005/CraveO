import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useState,
} from 'react';
import { ApiError, apiFetch } from '../services/api.ts';
import type { Coupon, Restaurant } from '../shared/types.ts';
import { useAuth } from './AuthContext.tsx';
import { useToast } from './ToastContext.tsx';

export interface CartSummaryItem {
  id: string;
  foodItemId: string;
  name: string;
  price: number;
  quantity: number;
  isVeg: boolean;
  isAvailable: boolean;
  imageUrl: string;
  lineTotal: number;
}

export interface CartSummary {
  restaurant: Restaurant | null;
  items: CartSummaryItem[];
  subtotal: number;
  discountAmount: number;
  deliveryFee: number;
  taxAmount: number;
  totalAmount: number;
  coupon: Coupon | null;
}

const EMPTY_CART: CartSummary = {
  restaurant: null,
  items: [],
  subtotal: 0,
  discountAmount: 0,
  deliveryFee: 0,
  taxAmount: 0,
  totalAmount: 0,
  coupon: null,
};

interface CartContextValue {
  cart: CartSummary;
  itemCount: number;
  drawerOpen: boolean;
  setDrawerOpen: (open: boolean) => void;
  refreshCart: () => Promise<void>;
  addToCart: (foodItemId: string, quantity?: number) => Promise<boolean>;
  updateQuantity: (cartItemId: string, quantity: number) => Promise<void>;
  removeItem: (cartItemId: string) => Promise<void>;
  clearCart: () => Promise<void>;
  applyCoupon: (code: string) => Promise<void>;
  pendingReplaceItem: { foodItemId: string; quantity: number } | null;
  confirmReplaceCart: () => Promise<void>;
  cancelReplaceCart: () => void;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const { showToast } = useToast();
  const [cart, setCart] = useState<CartSummary>(EMPTY_CART);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [pendingReplaceItem, setPendingReplaceItem] = useState<{
    foodItemId: string;
    quantity: number;
  } | null>(null);

  const refreshCart = useCallback(async () => {
    if (!user || user.role !== 'customer') {
      setCart(EMPTY_CART);
      return;
    }
    try {
      const data = await apiFetch<CartSummary>('/cart');
      setCart(data);
    } catch {
      setCart(EMPTY_CART);
    }
  }, [user]);

  useEffect(() => {
    refreshCart();
  }, [refreshCart]);

  const addToCart = useCallback(
    async (foodItemId: string, quantity = 1): Promise<boolean> => {
      if (!user) {
        showToast('Please sign in as a customer to add dishes to your cart.', 'info');
        return false;
      }
      if (user.role !== 'customer') {
        showToast('Switch to a customer account to place food orders.', 'info');
        return false;
      }
      try {
        const data = await apiFetch<CartSummary>('/cart/items', {
          method: 'POST',
          body: JSON.stringify({ foodItemId, quantity }),
        });
        setCart(data);
        showToast('Added to your CraveO bag', 'success');
        return true;
      } catch (err) {
        if (err instanceof ApiError && err.data?.requiresReplace) {
          setPendingReplaceItem({ foodItemId, quantity });
          return false;
        }
        showToast(err instanceof Error ? err.message : 'Unable to add item', 'error');
        return false;
      }
    },
    [user, showToast]
  );

  const confirmReplaceCart = useCallback(async () => {
    if (!pendingReplaceItem) return;
    try {
      const data = await apiFetch<CartSummary>('/cart/items', {
        method: 'POST',
        body: JSON.stringify({ ...pendingReplaceItem, replaceCart: true }),
      });
      setCart(data);
      setPendingReplaceItem(null);
      showToast('Cart updated with new restaurant item', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to replace cart', 'error');
    }
  }, [pendingReplaceItem, showToast]);

  const cancelReplaceCart = useCallback(() => {
    setPendingReplaceItem(null);
  }, []);

  const updateQuantity = useCallback(
    async (cartItemId: string, quantity: number) => {
      try {
        const data = await apiFetch<CartSummary>(`/cart/items/${cartItemId}`, {
          method: 'PATCH',
          body: JSON.stringify({ quantity }),
        });
        setCart(data);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not update quantity', 'error');
      }
    },
    [showToast]
  );

  const removeItem = useCallback(
    async (cartItemId: string) => {
      try {
        const data = await apiFetch<CartSummary>(`/cart/items/${cartItemId}`, {
          method: 'DELETE',
        });
        setCart(data);
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Could not remove item', 'error');
      }
    },
    [showToast]
  );

  const clearCart = useCallback(async () => {
    try {
      const data = await apiFetch<CartSummary>('/cart', { method: 'DELETE' });
      setCart(data);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not clear cart', 'error');
    }
  }, [showToast]);

  const applyCoupon = useCallback(
    async (code: string) => {
      try {
        const data = await apiFetch<CartSummary>('/cart/apply-coupon', {
          method: 'POST',
          body: JSON.stringify({ code }),
        });
        setCart(data);
        showToast(code ? `Coupon ${code.toUpperCase()} applied!` : 'Coupon removed', 'success');
      } catch (err) {
        showToast(err instanceof Error ? err.message : 'Invalid coupon', 'error');
      }
    },
    [showToast]
  );

  const itemCount = cart.items.reduce((acc, item) => acc + item.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        cart,
        itemCount,
        drawerOpen,
        setDrawerOpen,
        refreshCart,
        addToCart,
        updateQuantity,
        removeItem,
        clearCart,
        applyCoupon,
        pendingReplaceItem,
        confirmReplaceCart,
        cancelReplaceCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
