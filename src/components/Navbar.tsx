import { LogOut, Menu, ShoppingBag, User as UserIcon, X } from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { getDashboardPathForRole, useAuth } from '../context/AuthContext.tsx';
import { useCart } from '../context/CartContext.tsx';
import { CraveOLogo } from './CraveOLogo.tsx';
import { NotificationBell } from './NotificationBell.tsx';

export function Navbar() {
  const { user, logout } = useAuth();
  const { itemCount, setDrawerOpen } = useCart();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors pb-0.5 border-b-2 ${
      isActive
        ? 'text-[#F47738] border-[#F47738]'
        : 'text-[#17243A]/75 border-transparent hover:text-[#17243A]'
    }`;

  const handleLogout = () => {
    logout();
    setMobileOpen(false);
    navigate('/');
  };

  return (
    <header className="sticky top-0 z-40 bg-[#FFF9F3]/95 backdrop-blur-md border-b border-[#17243A]/10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
        {/* Zone 1: Single-line Brand Wordmark */}
        <Link to="/" className="whitespace-nowrap shrink-0">
          <CraveOLogo variant="light" size="md" />
        </Link>

        {/* Zone 2: 4-5 Concise Single-Line Navigation Links */}
        <nav className="hidden md:flex items-center gap-7">
          <NavLink to="/" end className={linkClass}>
            Home
          </NavLink>
          <NavLink to="/restaurants" className={linkClass}>
            Restaurants
          </NavLink>
          <NavLink to="/about" className={linkClass}>
            About
          </NavLink>
          <NavLink to="/contact" className={linkClass}>
            Contact
          </NavLink>
          {user && (
            <NavLink to={getDashboardPathForRole(user.role)} className={linkClass}>
              Dashboard
            </NavLink>
          )}
        </nav>

        {/* Zone 3: Primary Action Area */}
        <div className="hidden md:flex items-center gap-3 shrink-0">
          {user ? (
            <>
              {user.role === 'customer' && (
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border border-[#17243A]/12 bg-white text-sm font-medium text-[#17243A] hover:bg-[#FFE7D5]/60 transition-colors whitespace-nowrap shrink-0"
                >
                  <ShoppingBag className="w-4 h-4 text-[#F47738]" />
                  <span>Bag</span>
                  {itemCount > 0 && (
                    <span className="tabular-nums font-semibold text-[#F47738]">({itemCount})</span>
                  )}
                </button>
              )}
              <NotificationBell />
              <Link
                to={getDashboardPathForRole(user.role)}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#17243A] text-white text-sm font-medium hover:bg-[#17243A]/90 transition-colors whitespace-nowrap shrink-0"
              >
                <UserIcon className="w-4 h-4" />
                <span className="max-w-[110px] truncate">{user.name.split(' ')[0]}</span>
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="p-2 rounded-xl border border-[#17243A]/12 bg-white text-[#17243A]/75 hover:text-red-600 hover:border-red-200 transition-colors"
                title="Sign out"
                aria-label="Sign out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="px-5 py-2.5 rounded-xl bg-[#F47738] text-white text-sm font-semibold hover:bg-[#DF6426] transition-colors whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}
        </div>

        {/* Mobile menu button */}
        <div className="flex md:hidden items-center gap-2 shrink-0">
          {user?.role === 'customer' && (
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[#17243A]/12 bg-white text-xs font-semibold text-[#17243A]"
            >
              <ShoppingBag className="w-4 h-4 text-[#F47738]" />
              <span className="tabular-nums">{itemCount}</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="p-2 rounded-xl border border-[#17243A]/12 bg-white text-[#17243A]"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden border-t border-[#17243A]/10 bg-white px-4 py-4 space-y-2">
          <Link to="/" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-[#17243A]">
            Home
          </Link>
          <Link to="/restaurants" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-[#17243A]">
            Restaurants
          </Link>
          <Link to="/about" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-[#17243A]">
            About
          </Link>
          <Link to="/contact" onClick={() => setMobileOpen(false)} className="block py-2 text-sm font-medium text-[#17243A]">
            Contact
          </Link>
          {user ? (
            <>
              <Link
                to={getDashboardPathForRole(user.role)}
                onClick={() => setMobileOpen(false)}
                className="block py-2 text-sm font-semibold text-[#F47738]"
              >
                My Dashboard ({user.name})
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full text-left py-2 text-sm font-medium text-red-600"
              >
                Sign Out
              </button>
            </>
          ) : (
            <Link
              to="/login"
              onClick={() => setMobileOpen(false)}
              className="block w-full text-center py-2.5 rounded-xl bg-[#F47738] text-white text-sm font-semibold"
            >
              Sign In / Sign Up
            </Link>
          )}
        </div>
      )}
    </header>
  );
}
