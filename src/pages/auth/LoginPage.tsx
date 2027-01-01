import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, Lock, Shield, Sparkles } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { usePlatform } from '../../contexts/PlatformContext';
import { DEMO_ACCOUNTS } from '../../data/seedData';
import { isLiveApiConfigured, nourishApi } from '../../services/apiClient';
import { getDashboardPath } from '../../utils/helpers';
import { inputCls, labelCls, primaryBtnCls } from '../../components/common/UI';

export const LoginPage: React.FC = () => {
  const { login, loginAsDemoEmail, state } = usePlatform();
  const navigate = useNavigate();

  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    if (isLiveApiConfigured) {
      try {
        const res = await nourishApi.login(identifier, password);
        const role = String(res.user?.role || 'donor') as 'donor' | 'receiver' | 'delivery' | 'admin';
        navigate(getDashboardPath(role));
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Sign in failed.');
      } finally {
        setLoading(false);
      }
      return;
    }
    window.setTimeout(() => {
      const res = login(identifier, password);
      setLoading(false);
      if (!res.ok) {
        setError(res.message);
        return;
      }
      const user = state.users.find((u) => u.id === res.id);
      if (user) {
        navigate(getDashboardPath(user.role));
      }
    }, 350);
  };

  const quickLogin = (email: string) => {
    const res = loginAsDemoEmail(email);
    if (!res.ok) return setError(res.message);
    const user = state.users.find((u) => u.email === email);
    if (user) navigate(getDashboardPath(user.role));
  };

  return (
    <AuthShell
      eyebrow="Partner Access"
      title="Welcome Back"
      subtitle="Sign in with your email or mobile number to access your role-specific food rescue workspace."
    >
      <form onSubmit={handleSubmit} className="luxury-card space-y-4 rounded-3xl p-6 sm:p-7">
        {error && (
          <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div>
          <label className={labelCls} htmlFor="login-id">Email or Phone Number</label>
          <input
            id="login-id"
            required
            value={identifier}
            onChange={(e) => setIdentifier(e.target.value)}
            placeholder="donor@emerald.demo"
            className={inputCls}
          />
        </div>

        <div>
          <label className={labelCls} htmlFor="login-pw">Password</label>
          <div className="relative">
            <input
              id="login-pw"
              required
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter any demo password"
              className={`${inputCls} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPw((p) => !p)}
              aria-label={showPw ? 'Hide password' : 'Show password'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#E5C66A]/75 hover:text-[#FFF1C7]"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-xs">
          <label className="flex items-center gap-2 text-[#FFF1C7]/75">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="accent-[#E5C66A]"
            />
            Remember me
          </label>
          <Link to="/forgot-password" className="text-[#E5C66A] hover:underline">
            Forgot password?
          </Link>
        </div>

        <button type="submit" disabled={loading} className={`${primaryBtnCls} w-full py-3`}>
          <Lock className="h-3.5 w-3.5" />
          {loading ? 'Signing in...' : 'Sign In'}
        </button>

        <div className="flex items-center justify-between pt-2 text-xs text-[#FFF1C7]/68">
          <span>
            New to NourishLoop?{' '}
            <Link to="/select-role" className="font-semibold text-[#F5D98C] hover:underline">
              Create Account
            </Link>
          </span>
          <Link to="/admin/login" className="inline-flex items-center gap-1 text-[#E5C66A]/85 hover:text-[#F5D98C]">
            <Shield className="h-3.5 w-3.5" /> Admin
          </Link>
        </div>
      </form>

      {/* One-Click Demo Switcher (development only) */}
      {!import.meta.env.PROD && (
        <div className="mt-6 rounded-2xl border border-[#E5C66A]/20 bg-[#02422A]/28 p-5">
          <p className="mb-3 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E5C66A]">
            <Sparkles className="h-3.5 w-3.5" /> Quick Access Accounts
          </p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {DEMO_ACCOUNTS.filter((a) => a.role !== 'admin').map((acc) => (
              <button
                key={acc.email}
                type="button"
                onClick={() => quickLogin(acc.email)}
                className="rounded-xl border border-[#E5C66A]/22 bg-[#011F12]/70 px-3 py-2 text-left text-[11px] text-[#FFF1C7]/88 transition-colors hover:border-[#F5D98C] hover:bg-[#02422A]/75"
              >
                <span className="block font-semibold text-[#F5D98C]">{acc.label}</span>
                <span className="text-[10px] text-[#FFF1C7]/55">{acc.email}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </AuthShell>
  );
};
