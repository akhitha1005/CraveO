import { KeyRound, Shield, Store, Truck, User } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CraveOLogo } from '../../components/CraveOLogo.tsx';
import { getDashboardPathForRole, useAuth } from '../../context/AuthContext.tsx';
import { useToast } from '../../context/ToastContext.tsx';
import { apiFetch } from '../../services/api.ts';

type AuthMode = 'login' | 'register' | 'forgot';

const DEMO_ACCOUNTS = [
  { label: 'Customer', email: 'aarav@craveo.in', icon: User },
  { label: 'Restaurant', email: 'chef@spicegarden.in', icon: Store },
  { label: 'Delivery', email: 'rahul.delivery@craveo.in', icon: Truck },
  { label: 'Admin', email: 'admin@craveo.in', icon: Shield },
] as const;

export function AuthPage({ initialMode = 'login' }: { initialMode?: AuthMode }) {
  const { login, register } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();

  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [loading, setLoading] = useState(false);

  // Login fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register fields
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [regRole, setRegRole] = useState<'customer' | 'restaurant' | 'delivery_partner'>('customer');
  const [restaurantName, setRestaurantName] = useState('');
  const [cuisine, setCuisine] = useState('');
  const [restaurantAddress, setRestaurantAddress] = useState('');
  const [city, setCity] = useState('Hyderabad');
  const [vehicleType, setVehicleType] = useState('Electric Scooter');
  const [vehicleNumber, setVehicleNumber] = useState('');

  // Forgot / Reset Password fields
  const [resetStep, setResetStep] = useState<'request' | 'verify'>('request');
  const [resetEmail, setResetEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [issuedDemoCode, setIssuedDemoCode] = useState<string | null>(null);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await login(email, password);
      showToast(`Welcome back, ${user.name}!`, 'success');
      navigate(getDashboardPathForRole(user.role));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Sign in failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleQuickDemoLogin = async (demoEmail: string) => {
    setLoading(true);
    try {
      const user = await login(demoEmail, 'CraveO@123');
      showToast(`Signed in as ${user.name} (${user.role.replace('_', ' ')})`, 'success');
      navigate(getDashboardPathForRole(user.role));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Demo login failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const user = await register({
        name,
        email,
        phone,
        password,
        role: regRole,
        restaurantName: regRole === 'restaurant' ? restaurantName : undefined,
        cuisine: regRole === 'restaurant' ? cuisine : undefined,
        restaurantAddress: regRole === 'restaurant' ? restaurantAddress : undefined,
        city,
        vehicleType: regRole === 'delivery_partner' ? vehicleType : undefined,
        vehicleNumber: regRole === 'delivery_partner' ? vehicleNumber : undefined,
      });
      showToast(
        regRole === 'restaurant'
          ? 'Restaurant registered! Awaiting Admin approval to go live.'
          : 'Welcome to CraveO! Your account is ready.',
        'success'
      );
      navigate(getDashboardPathForRole(user.role));
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Registration failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string; demoResetCode?: string }>(
        '/auth/forgot-password',
        {
          method: 'POST',
          body: JSON.stringify({ email: resetEmail }),
        }
      );
      showToast(res.message, 'info');
      setIssuedDemoCode(res.demoResetCode ?? null);
      setResetStep('verify');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Reset request failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await apiFetch<{ message: string }>('/auth/reset-password', {
        method: 'POST',
        body: JSON.stringify({ email: resetEmail, code: resetCode, newPassword }),
      });
      showToast(res.message, 'success');
      setMode('login');
      setEmail(resetEmail);
      setResetStep('request');
      setIssuedDemoCode(null);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Password reset failed', 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="bg-[#FFF9F3] min-h-[82vh] py-12 px-4 flex items-center justify-center">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-[#17243A]/10 p-6 sm:p-8 shadow-sm">
        <div className="flex justify-center mb-5">
          <CraveOLogo size="md" />
        </div>
        {/* Mode Switcher */}
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[#FFF9F3] border border-[#17243A]/10 mb-6">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'login' ? 'bg-white text-[#17243A] shadow-xs' : 'text-[#17243A]/65'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'register' ? 'bg-white text-[#17243A] shadow-xs' : 'text-[#17243A]/65'
            }`}
          >
            Create Account
          </button>
          <button
            type="button"
            onClick={() => setMode('forgot')}
            className={`flex-1 py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'forgot' ? 'bg-white text-[#17243A] shadow-xs' : 'text-[#17243A]/65'
            }`}
          >
            Reset Password
          </button>
        </div>

        {mode === 'login' && (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-[#17243A] font-display">Sign in to CraveO</h1>
              <p className="text-xs text-[#17243A]/65 mt-1">
                Access your ordering dashboard, kitchen portal, fleet app, or admin console.
              </p>
            </div>

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#17243A] mb-1">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15 focus:outline-none focus:border-[#F47738]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-[#17243A] mb-1">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15 focus:outline-none focus:border-[#F47738]"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 rounded-xl bg-[#F47738] text-white text-sm font-semibold hover:bg-[#DF6426] disabled:opacity-60 transition-colors"
              >
                {loading ? 'Signing in...' : 'Sign In'}
              </button>
            </form>

            {/* Quick Demo Role Accounts */}
            <div className="pt-5 border-t border-[#17243A]/10 space-y-2.5">
              <p className="text-xs font-semibold text-[#17243A]/70">
                Quick Sign In (Seeded Demo Accounts · Password: <span className="font-mono">CraveO@123</span>)
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {DEMO_ACCOUNTS.map((acc) => {
                  const Icon = acc.icon;
                  return (
                    <button
                      key={acc.email}
                      type="button"
                      disabled={loading}
                      onClick={() => handleQuickDemoLogin(acc.email)}
                      className="flex flex-col items-center gap-1 p-2.5 rounded-xl border border-[#17243A]/12 bg-[#FFF9F3] hover:border-[#F47738] text-xs font-semibold text-[#17243A] transition-colors"
                    >
                      <Icon className="w-4 h-4 text-[#F47738]" />
                      {acc.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {mode === 'register' && (
          <form onSubmit={handleRegister} className="space-y-4">
            <div>
              <h1 className="text-2xl font-bold text-[#17243A] font-display">Join CraveO</h1>
              <p className="text-xs text-[#17243A]/65 mt-1">
                Register as a customer, restaurant owner, or delivery partner.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: 'customer', label: 'Customer' },
                  { id: 'restaurant', label: 'Restaurant' },
                  { id: 'delivery_partner', label: 'Delivery' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setRegRole(r.id)}
                  className={`py-2 px-3 rounded-xl border text-xs font-semibold transition-colors ${
                    regRole === r.id
                      ? 'border-[#F47738] bg-[#FFE7D5]/60 text-[#17243A]'
                      : 'border-[#17243A]/12 text-[#17243A]/70'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Full Name"
                className="px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
              />
              <input
                type="tel"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="Phone (+91 ...)"
                className="px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
              />
            </div>

            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Email Address"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
            />

            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password (min 6 characters)"
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
            />

            {regRole === 'restaurant' && (
              <div className="space-y-3 pt-2 border-t border-[#17243A]/10">
                <input
                  type="text"
                  required
                  value={restaurantName}
                  onChange={(e) => setRestaurantName(e.target.value)}
                  placeholder="Restaurant Name"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={cuisine}
                    onChange={(e) => setCuisine(e.target.value)}
                    placeholder="Cuisine (e.g. South Indian)"
                    className="px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
                  />
                  <input
                    type="text"
                    required
                    value={city}
                    onChange={(e) => setCity(e.target.value)}
                    placeholder="City"
                    className="px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
                  />
                </div>
                <input
                  type="text"
                  required
                  value={restaurantAddress}
                  onChange={(e) => setRestaurantAddress(e.target.value)}
                  placeholder="Kitchen Street Address"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
                />
              </div>
            )}

            {regRole === 'delivery_partner' && (
              <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#17243A]/10">
                <input
                  type="text"
                  required
                  value={vehicleType}
                  onChange={(e) => setVehicleType(e.target.value)}
                  placeholder="Vehicle Type"
                  className="px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
                />
                <input
                  type="text"
                  required
                  value={vehicleNumber}
                  onChange={(e) => setVehicleNumber(e.target.value)}
                  placeholder="Vehicle Number"
                  className="px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 rounded-xl bg-[#F47738] text-white text-sm font-semibold hover:bg-[#DF6426] disabled:opacity-60 transition-colors"
            >
              {loading ? 'Creating Account...' : 'Create Account'}
            </button>
          </form>
        )}

        {mode === 'forgot' && (
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <KeyRound className="w-5 h-5 text-[#F47738]" />
              <h1 className="text-xl font-bold text-[#17243A] font-display">Reset Password</h1>
            </div>

            {resetStep === 'request' ? (
              <form onSubmit={handleForgotRequest} className="space-y-4">
                <p className="text-xs text-[#17243A]/70">
                  Enter your account email to generate a 15-minute password reset code.
                </p>
                <input
                  type="email"
                  required
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="Registered email"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[#F47738] text-white text-sm font-semibold hover:bg-[#DF6426]"
                >
                  {loading ? 'Generating Code...' : 'Request Reset Code'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleResetPassword} className="space-y-4">
                {issuedDemoCode && (
                  <div className="rounded-xl bg-[#FFE7D5]/60 border border-[#F47738]/30 p-3 text-xs text-[#17243A]">
                    Preview reset code: <strong className="font-mono">{issuedDemoCode}</strong>
                  </div>
                )}
                <input
                  type="text"
                  required
                  value={resetCode}
                  onChange={(e) => setResetCode(e.target.value)}
                  placeholder="Enter Reset Code"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15 font-mono"
                />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="New Password (min 6 characters)"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#17243A]/15"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-3 rounded-xl bg-[#F47738] text-white text-sm font-semibold hover:bg-[#DF6426]"
                >
                  {loading ? 'Updating...' : 'Update Password'}
                </button>
              </form>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
