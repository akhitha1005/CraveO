import { createContext, type ReactNode, useCallback, useContext, useState } from 'react';
import { apiFetch, setApiAuthToken } from '../services/api.ts';
import type { PublicUser, UserRole } from '../shared/types.ts';

interface AuthState {
  user: PublicUser | null;
  roleProfile: unknown;
  loading: boolean;
}

interface RegisterPayload {
  name: string;
  email: string;
  phone: string;
  password: string;
  role: 'customer' | 'restaurant' | 'delivery_partner';
  restaurantName?: string;
  cuisine?: string;
  restaurantAddress?: string;
  city?: string;
  vehicleType?: string;
  vehicleNumber?: string;
}

interface AuthContextValue extends AuthState {
  login: (email: string, password: string) => Promise<PublicUser>;
  register: (payload: RegisterPayload) => Promise<PublicUser>;
  logout: () => void;
  refreshUser: () => Promise<void>;
  deliveryCity: string;
  setDeliveryCity: (city: string) => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<PublicUser | null>(null);
  const [roleProfile, setRoleProfile] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);
  const [deliveryCity, setDeliveryCity] = useState('Hyderabad');

  const refreshUser = useCallback(async () => {
    try {
      const data = await apiFetch<{ user: PublicUser; roleProfile: unknown }>('/auth/me');
      setUser(data.user);
      setRoleProfile(data.roleProfile);
    } catch {
      setApiAuthToken(null);
      setUser(null);
      setRoleProfile(null);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: PublicUser }>('/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      setApiAuthToken(data.token);
      setUser(data.user);
      const me = await apiFetch<{ user: PublicUser; roleProfile: unknown }>('/auth/me');
      setRoleProfile(me.roleProfile);
      return data.user;
    } finally {
      setLoading(false);
    }
  }, []);

  const register = useCallback(async (payload: RegisterPayload) => {
    setLoading(true);
    try {
      const data = await apiFetch<{ token: string; user: PublicUser }>('/auth/register', {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      setApiAuthToken(data.token);
      setUser(data.user);
      const me = await apiFetch<{ user: PublicUser; roleProfile: unknown }>('/auth/me');
      setRoleProfile(me.roleProfile);
      return data.user;
    } finally {
      setLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    setApiAuthToken(null);
    setUser(null);
    setRoleProfile(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        roleProfile,
        loading,
        login,
        register,
        logout,
        refreshUser,
        deliveryCity,
        setDeliveryCity,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}

export function getDashboardPathForRole(role: UserRole): string {
  switch (role) {
    case 'customer':
      return '/dashboard/customer';
    case 'restaurant':
      return '/dashboard/restaurant';
    case 'delivery_partner':
      return '/dashboard/delivery';
    case 'admin':
      return '/dashboard/admin';
  }
}
