import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Eye, EyeOff, KeyRound, ShieldCheck } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { usePlatform } from '../../contexts/PlatformContext';
import { isLiveApiConfigured, nourishApi } from '../../services/apiClient';
import { inputCls, labelCls, primaryBtnCls } from '../../components/common/UI';

export const AdminLoginPage: React.FC = () => {
  const { login } = usePlatform();
  const navigate = useNavigate();

  const [email, setEmail] = useState(import.meta.env.PROD ? '' : 'admin@nourishloop.demo');
  const [password, setPassword] = useState(import.meta.env.PROD ? '' : 'demo-admin');
  const [otp, setOtp] = useState(import.meta.env.PROD ? '' : '123456');
  const [showPw, setShowPw] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (isLiveApiConfigured) {
      try {
        const res = await nourishApi.login(email, password, otp);
        if (String(res.user?.role || '') !== 'admin') {
          setError('Restricted portal: this account does not have administrator privileges.');
          return;
        }
        navigate('/admin/dashboard');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Administrator sign in failed.');
      }
      return;
    }
    const res = login(email, password, 'admin', otp);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    navigate('/admin/dashboard');
  };

  return (
    <AuthShell
      eyebrow="Restricted Access Portal"
      title="Administrator Sign In"
      subtitle="Authorized Trust & Safety administrators only. Public administrator registration is disabled."
    >
      <form onSubmit={handleSubmit} className="luxury-card space-y-4 rounded-3xl border-[#E5C66A]/35 p-6 sm:p-7">
        {!import.meta.env.PROD && (
          <div className="flex items-start gap-3 rounded-2xl border border-[#E5C66A]/25 bg-[#02422A]/45 p-3.5 text-[11px] text-[#F5D98C]">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <strong>Demo Admin Credentials:</strong> <code>admin@nourishloop.demo</code> · any password · 2FA Code <code>123456</code>.
            </span>
          </div>
        )}

        {error && (
          <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <div>
          <label className={labelCls}>Administrator Email</label>
          <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className={inputCls} />
        </div>

        <div>
          <label className={labelCls}>Password</label>
          <div className="relative">
            <input
              required
              type={showPw ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={`${inputCls} pr-10`}
            />
            <button
              type="button"
              onClick={() => setShowPw((p) => !p)}
              aria-label="Toggle password"
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[#E5C66A]/75"
            >
              {showPw ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
        </div>

        <div>
          <label className={labelCls}>Two-Factor Authentication Code</label>
          <div className="relative">
            <KeyRound className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#E5C66A]/75" />
            <input
              required
              maxLength={6}
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="••••••"
              className={`${inputCls} pl-10 font-mono tracking-[0.25em]`}
            />
          </div>
        </div>

        <button type="submit" className={`${primaryBtnCls} w-full py-3`}>
          Verify & Enter Admin Centre
        </button>

        <div className="flex items-center justify-between pt-2 text-xs text-[#FFF1C7]/65">
          <Link to="/forgot-password" className="text-[#E5C66A] hover:underline">Forgot password?</Link>
          <Link to="/login" className="hover:text-[#FFF1C7]">Partner Login</Link>
        </div>
      </form>

      <div className="mt-5 rounded-2xl border border-white/10 bg-[#01180E]/80 p-4 text-[11px] text-[#FFF1C7]/62">
        <p className="font-semibold uppercase tracking-[0.14em] text-[#E5C66A]/85">Security Activity Notice</p>
        <p className="mt-1">All approvals, rejections, document views, and suspensions in the Admin Portal are recorded in the Audit Logs module.</p>
      </div>
    </AuthShell>
  );
};
