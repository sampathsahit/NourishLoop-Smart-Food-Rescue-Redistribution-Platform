import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { CheckCircle2, X } from 'lucide-react';
import { MagneticButton } from './MagneticButton';

interface AuthModalProps {
  open: boolean;
  mode: 'login' | 'signup';
  initialRole?: string;
  onClose: () => void;
  onSwitchMode: (mode: 'login' | 'signup') => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  mode,
  initialRole = 'donors',
  onClose,
  onSwitchMode,
}) => {
  const [role, setRole] = useState(initialRole);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (open) {
      setRole(initialRole);
      setSubmitted(false);
    }
  }, [initialRole, open]);

  const handleClose = () => {
    setSubmitted(false);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={handleClose}
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#01110A]/82 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 18 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            transition={{ duration: 0.28 }}
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="auth-modal-title"
            className="relative w-full max-w-md overflow-hidden rounded-3xl border border-[#E5C66A]/35 bg-[#011F12] p-7 shadow-[0_40px_90px_-20px_rgba(0,0,0,0.92)] sm:p-8"
          >
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close modal"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-[#FFF1C7]/20 text-[#FFF1C7]/80 hover:border-[#E5C66A]"
            >
              <X className="h-4 w-4" />
            </button>

            {submitted ? (
              <div className="py-8 text-center">
                <CheckCircle2 className="mx-auto h-12 w-12 text-[#E5C66A]" />
                <h3 className="mt-4 font-display text-2xl text-[#FFF1C7]">Demo Request Noted</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#FFF1C7]/72">
                  This homepage is a frontend showcase. Connect your authentication and onboarding
                  backend to activate live partner accounts.
                </p>
                <div className="mt-6">
                  <MagneticButton variant="gold" size="sm" magnetic={false} onClick={handleClose}>
                    Back to Homepage
                  </MagneticButton>
                </div>
              </div>
            ) : (
              <>
                <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E5C66A]">
                  NourishLoop Partner Portal
                </p>
                <h3 id="auth-modal-title" className="mt-2 font-display text-2xl text-[#FFF1C7]">
                  {mode === 'login' ? 'Welcome Back' : 'Join the Loop'}
                </h3>
                <p className="mt-1.5 text-xs text-[#FFF1C7]/68">
                  {mode === 'login'
                    ? 'Sign in to manage surplus listings, pickups, and impact reports.'
                    : 'Choose your role to get started with NourishLoop.'}
                </p>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setSubmitted(true);
                  }}
                  className="mt-6 space-y-4"
                >
                  {mode === 'signup' && (
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { id: 'donors', label: 'Donor' },
                        { id: 'ngos', label: 'NGO' },
                        { id: 'delivery', label: 'Courier' },
                      ].map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          onClick={() => setRole(opt.id)}
                          className={`rounded-xl border py-2 text-[11px] font-medium uppercase tracking-[0.12em] transition-colors ${
                            role === opt.id
                              ? 'border-[#F5D98C] bg-[#E5C66A]/20 text-[#F5D98C]'
                              : 'border-[#E5C66A]/20 text-[#FFF1C7]/65 hover:border-[#E5C66A]/45'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  )}

                  {mode === 'signup' && (
                    <input
                      type="text"
                      required
                      placeholder="Organization or full name"
                      className="w-full rounded-xl border border-[#E5C66A]/25 bg-[#02422A]/45 px-4 py-3 text-sm text-[#FFF1C7] placeholder:text-[#FFF1C7]/45 focus:border-[#F5D98C] focus:outline-none"
                    />
                  )}

                  <input
                    type="email"
                    required
                    placeholder="Email address"
                    className="w-full rounded-xl border border-[#E5C66A]/25 bg-[#02422A]/45 px-4 py-3 text-sm text-[#FFF1C7] placeholder:text-[#FFF1C7]/45 focus:border-[#F5D98C] focus:outline-none"
                  />

                  <input
                    type="password"
                    required
                    placeholder="Password"
                    className="w-full rounded-xl border border-[#E5C66A]/25 bg-[#02422A]/45 px-4 py-3 text-sm text-[#FFF1C7] placeholder:text-[#FFF1C7]/45 focus:border-[#F5D98C] focus:outline-none"
                  />

                  <MagneticButton variant="gold" size="md" type="submit" magnetic={false} className="w-full">
                    {mode === 'login' ? 'Sign In (Demo)' : 'Create Account (Demo)'}
                  </MagneticButton>
                </form>

                <p className="mt-5 text-center text-xs text-[#FFF1C7]/62">
                  {mode === 'login' ? "Don't have an account? " : 'Already registered? '}
                  <button
                    type="button"
                    onClick={() => onSwitchMode(mode === 'login' ? 'signup' : 'login')}
                    className="font-medium text-[#E5C66A] underline underline-offset-4"
                  >
                    {mode === 'login' ? 'Join Us' : 'Login'}
                  </button>
                </p>
              </>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
