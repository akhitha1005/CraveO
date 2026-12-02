/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import type { ReactNode } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CartDrawer } from './components/CartDrawer.tsx';
import { ChatbotWidget } from './components/ChatbotWidget.tsx';
import { Footer } from './components/Footer.tsx';
import { Navbar } from './components/Navbar.tsx';
import { AuthProvider, getDashboardPathForRole, useAuth } from './context/AuthContext.tsx';
import { CartProvider } from './context/CartContext.tsx';
import { ToastProvider } from './context/ToastContext.tsx';
import { AdminDashboard } from './pages/admin/AdminDashboard.tsx';
import { CustomerDashboard } from './pages/customer/CustomerDashboard.tsx';
import { DeliveryDashboard } from './pages/delivery/DeliveryDashboard.tsx';
import { AboutPage } from './pages/public/AboutPage.tsx';
import { AuthPage } from './pages/public/AuthPage.tsx';
import { ContactPage } from './pages/public/ContactPage.tsx';
import { HomePage } from './pages/public/HomePage.tsx';
import { RestaurantDetailsPage } from './pages/public/RestaurantDetailsPage.tsx';
import { RestaurantsPage } from './pages/public/RestaurantsPage.tsx';
import { RestaurantDashboard } from './pages/restaurant/RestaurantDashboard.tsx';
import type { UserRole } from './shared/types.ts';

function ProtectedRoleRoute({
  allowedRole,
  children,
}: {
  allowedRole: UserRole;
  children: ReactNode;
}) {
  const { user } = useAuth();
  if (!user) {
    return <Navigate to="/login" replace />;
  }
  if (user.role !== allowedRole) {
    return <Navigate to={getDashboardPathForRole(user.role)} replace />;
  }
  return <>{children}</>;
}

function AppShell() {
  return (
    <div className="min-h-screen flex flex-col bg-[#FFF9F3] text-[#17243A]">
      <Navbar />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/about" element={<AboutPage />} />
          <Route path="/restaurants" element={<RestaurantsPage />} />
          <Route path="/restaurants/:id" element={<RestaurantDetailsPage />} />
          <Route path="/contact" element={<ContactPage />} />
          <Route path="/login" element={<AuthPage initialMode="login" />} />
          <Route path="/register" element={<AuthPage initialMode="register" />} />
          <Route path="/forgot-password" element={<AuthPage initialMode="forgot" />} />

          <Route
            path="/dashboard/customer"
            element={
              <ProtectedRoleRoute allowedRole="customer">
                <CustomerDashboard />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/dashboard/restaurant"
            element={
              <ProtectedRoleRoute allowedRole="restaurant">
                <RestaurantDashboard />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/dashboard/delivery"
            element={
              <ProtectedRoleRoute allowedRole="delivery_partner">
                <DeliveryDashboard />
              </ProtectedRoleRoute>
            }
          />
          <Route
            path="/dashboard/admin"
            element={
              <ProtectedRoleRoute allowedRole="admin">
                <AdminDashboard />
              </ProtectedRoleRoute>
            }
          />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <Footer />
      <CartDrawer />
      <ChatbotWidget />
    </div>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <CartProvider>
            <AppShell />
          </CartProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
