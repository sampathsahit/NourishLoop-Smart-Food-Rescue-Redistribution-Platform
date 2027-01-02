import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { CheckCircle2, Clock, MailCheck, ShieldCheck } from 'lucide-react';
import { AuthShell } from './AuthShell';
import { usePlatform } from '../../contexts/PlatformContext';
import { isLiveApiConfigured, nourishApi } from '../../services/apiClient';
import { evaluatePasswordStrength, getDashboardPath } from '../../utils/helpers';
import { VerificationBadge, inputCls, labelCls, primaryBtnCls, secondaryBtnCls } from '../../components/common/UI';

export const ForgotPasswordPage: React.FC = () => {
  const [step, setStep] = useState<'request' | 'otp' | 'reset' | 'done'>('request');
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(45);
  const [newPw, setNewPw] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const strength = evaluatePasswordStrength(newPw);

  useEffect(() => {
    if (step !== 'otp' || countdown <= 0) return;
    const t = window.setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [countdown, step]);

  const handleRequestOtp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');
    if (isLiveApiConfigured) {
      setLoading(true);
      try {
        const res = await nourishApi.forgotPassword(email.trim());
        setInfo(res.message);
        setStep('otp');
        setCountdown(45);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Could not request reset code.');
      } finally {
        setLoading(false);
      }
      return;
    }
    setStep('otp');
    setCountdown(45);
  };

  const handleVerifyStep = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (otp.trim().length !== 6) {
      setError('Enter the 6-digit verification code.');
      return;
    }
    setStep('reset');
  };

  const handleReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (newPw.length < 8) {
      setError('Password must be at least 8 characters long.');
      return;
    }
    if (isLiveApiConfigured) {
      setLoading(true);
      try {
        await nourishApi.resetPassword(otp.trim(), newPw);
        setStep('done');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Invalid or expired reset code.');
      } finally {
        setLoading(false);
      }
      return;
    }
    setStep('done');
  };

  const handleResend = async () => {
    setError('');
    setCountdown(45);
    if (isLiveApiConfigured) {
      try {
        const res = await nourishApi.forgotPassword(email.trim());
        setInfo(res.message);
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Unable to resend code.');
      }
    }
  };

  return (
    <AuthShell
      eyebrow="Account Recovery"
      title="Reset Password"
      subtitle="Reset your password with OTP verification and a real-time strength meter."
    >
      <div className="luxury-card space-y-5 rounded-3xl p-6 sm:p-7">
        {error && (
          <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}
        {info && (
          <div className="rounded-xl border border-[#E5C66A]/30 bg-[#02422A]/45 px-4 py-2.5 text-xs text-[#F5D98C]">
            {info}
          </div>
        )}

        {step === 'request' && (
          <form onSubmit={handleRequestOtp} className="space-y-4">
            <div>
              <label className={labelCls}>Registered Email or Mobile</label>
              <input required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@organization.org" className={inputCls} />
            </div>
            <button type="submit" disabled={loading} className={`${primaryBtnCls} w-full py-3`}>
              {loading ? 'Sending...' : 'Send Reset Code'}
            </button>
          </form>
        )}

        {step === 'otp' && (
          <form onSubmit={handleVerifyStep} className="space-y-4">
            <p className="text-xs text-[#FFF1C7]/75">Enter the 6-digit verification code sent to <strong className="text-[#F5D98C]">{email}</strong>.</p>
            <input
              required
              maxLength={6}
              inputMode="numeric"
              autoComplete="one-time-code"
              value={otp}
              onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
              placeholder="••••••"
              className={`${inputCls} text-center font-mono text-lg tracking-[0.35em]`}
            />
            <div className="flex items-center justify-between text-xs">
              <span className="text-[#FFF1C7]/55">{countdown > 0 ? `Resend in ${countdown}s` : 'Ready to resend'}</span>
              <button type="button" disabled={countdown > 0} onClick={handleResend} className="text-[#E5C66A] disabled:opacity-40">Resend OTP</button>
            </div>
            <button type="submit" className={`${primaryBtnCls} w-full py-3`}>Continue</button>
          </form>
        )}

        {step === 'reset' && (
          <form onSubmit={handleReset} className="space-y-4">
            <div>
              <label className={labelCls}>New Password</label>
              <input required type="password" value={newPw} onChange={(e) => setNewPw(e.target.value)} className={inputCls} />
              <div className="mt-2 flex items-center gap-2">
                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full transition-all" style={{ width: `${strength.score}%`, backgroundColor: strength.color }} />
                </div>
                <span className="text-[10px]" style={{ color: strength.color }}>{strength.label}</span>
              </div>
            </div>
            <button type="submit" disabled={loading} className={`${primaryBtnCls} w-full py-3`}>
              {loading ? 'Updating...' : 'Update Password'}
            </button>
          </form>
        )}

        {step === 'done' && (
          <div className="py-4 text-center">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-300" />
            <h3 className="mt-3 font-display text-2xl text-[#FFF1C7]">Password Updated</h3>
            <p className="mt-2 text-xs text-[#FFF1C7]/70">Your password has been updated. Return to sign in.</p>
            <Link to="/login" className={`${primaryBtnCls} mt-6`}>Go to Login</Link>
          </div>
        )}
      </div>
    </AuthShell>
  );
};

export const VerifyAccountPage: React.FC = () => {
  const { currentUser, markContactVerified } = usePlatform();
  const navigate = useNavigate();
  const [otp, setOtp] = useState('');
  const [countdown, setCountdown] = useState(30);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (countdown <= 0) return;
    const t = window.setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => window.clearInterval(t);
  }, [countdown]);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const code = otp.trim();
    if (code.length < 4) {
      setError('Enter the verification OTP sent to your email or mobile.');
      return;
    }
    if (isLiveApiConfigured) {
      setLoading(true);
      try {
        await nourishApi.verifyEmail(code);
        if (currentUser) markContactVerified(currentUser.id);
        navigate('/pending-verification');
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Invalid or expired verification code.');
      } finally {
        setLoading(false);
      }
      return;
    }
    if (currentUser) markContactVerified(currentUser.id);
    navigate('/pending-verification');
  };

  return (
    <AuthShell
      eyebrow="OTP Verification"
      title="Verify Email & Mobile"
      subtitle="Confirm your contact details to complete onboarding before Trust & Safety document review."
    >
      <form onSubmit={handleVerify} className="luxury-card space-y-5 rounded-3xl p-6 sm:p-7">
        <div className="flex items-center gap-3 rounded-2xl border border-[#E5C66A]/25 bg-[#02422A]/45 p-4 text-xs">
          <MailCheck className="h-5 w-5 shrink-0 text-[#E5C66A]" />
          <span>Enter the 6-digit verification code sent to your registered email or mobile number.</span>
        </div>

        {error && (
          <div className="rounded-xl border border-rose-400/50 bg-rose-500/15 px-4 py-2.5 text-xs text-rose-200">
            {error}
          </div>
        )}

        <input
          required
          maxLength={6}
          inputMode="numeric"
          autoComplete="one-time-code"
          value={otp}
          onChange={(e) => setOtp(e.target.value.replace(/\D/g, ''))}
          placeholder="••••••"
          className={`${inputCls} text-center font-mono text-xl tracking-[0.35em]`}
        />
        <div className="flex items-center justify-between text-xs text-[#FFF1C7]/60">
          <span>{countdown > 0 ? `Resend available in ${countdown}s` : 'Can resend now'}</span>
          <button type="button" disabled={countdown > 0} onClick={() => setCountdown(30)} className="text-[#E5C66A] disabled:opacity-40">Resend</button>
        </div>
        <button type="submit" disabled={loading} className={`${primaryBtnCls} w-full py-3`}>
          {loading ? 'Verifying...' : 'Verify Account'}
        </button>
      </form>
    </AuthShell>
  );
};

export const PendingVerificationPage: React.FC = () => {
  const { currentUser } = usePlatform();
  return (
    <AuthShell
      eyebrow="Trust & Safety Review"
      title="Verification Pending"
      subtitle="Thank you for joining NourishLoop. Your organization credentials are queued for administrator review."
    >
      <div className="luxury-card space-y-5 rounded-3xl p-6 text-center sm:p-8">
        <Clock className="mx-auto h-12 w-12 text-[#E5C66A]" />
        <div className="flex justify-center">
          <VerificationBadge status={currentUser?.verificationStatus || 'PENDING_VERIFICATION'} />
        </div>
        <p className="text-xs leading-relaxed text-[#FFF1C7]/75">
          Once verified by an administrator in the Trust & Safety Verification Centre, you will unlock full publishing, claiming, or mission acceptance permissions.
        </p>
        <div className="flex flex-wrap justify-center gap-3 pt-2">
          {currentUser && (
            <Link to={getDashboardPath(currentUser.role)} className={primaryBtnCls}>
              Enter {currentUser.role} Dashboard
            </Link>
          )}
          <Link to="/admin/login" className={secondaryBtnCls}>
            <ShieldCheck className="h-4 w-4" /> Admin Sign In
          </Link>
        </div>
      </div>
    </AuthShell>
  );
};
