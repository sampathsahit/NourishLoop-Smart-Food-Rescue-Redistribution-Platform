import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertTriangle, CheckCircle2, Clock, ShieldAlert, ShieldCheck, ShieldOff, X } from 'lucide-react';
import type { DonationStatus, UrgencyLevel, VerificationStatus } from '../../types/platform';
import { DONATION_STATUS_LABELS, VERIFICATION_LABELS } from '../../utils/helpers';

export const PageHeader: React.FC<{
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: React.ReactNode;
}> = ({ eyebrow, title, description, actions }) => (
  <div className="mb-6 flex flex-col justify-between gap-4 md:flex-row md:items-end">
    <div>
      {eyebrow && (
        <p className="text-[10px] font-semibold uppercase tracking-[0.22em] text-[#E5C66A]">
          {eyebrow}
        </p>
      )}
      <h1 className="mt-1 font-display text-2xl font-medium tracking-[0.02em] text-[#FFF1C7] sm:text-3xl">
        {title}
      </h1>
      {description && <p className="mt-1.5 max-w-2xl text-xs leading-relaxed text-[#FFF1C7]/70 sm:text-sm">{description}</p>}
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
  </div>
);

export const StatCard: React.FC<{
  label: string;
  value: string | number;
  sublabel?: string;
  icon: React.ReactNode;
  accent?: 'gold' | 'emerald' | 'warn' | 'danger';
}> = ({ label, value, sublabel, icon, accent = 'gold' }) => {
  const accentRing =
    accent === 'gold'
      ? 'border-[#E5C66A]/35 text-[#F5D98C] bg-[#E5C66A]/10'
      : accent === 'emerald'
      ? 'border-[#47884C]/50 text-[#86D98B] bg-[#246232]/30'
      : accent === 'warn'
      ? 'border-amber-400/45 text-amber-300 bg-amber-500/12'
      : 'border-rose-400/45 text-rose-300 bg-rose-500/12';

  return (
    <div className="luxury-card rounded-2xl p-5 transition-all duration-300 hover:-translate-y-0.5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#FFF1C7]/60">{label}</p>
          <p className="mt-2 font-display text-2xl font-semibold text-[#FFF1C7] sm:text-3xl">{value}</p>
          {sublabel && <p className="mt-1 text-[11px] text-[#E5C66A]/80">{sublabel}</p>}
        </div>
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border ${accentRing}`}>
          {icon}
        </span>
      </div>
    </div>
  );
};

export const StatusBadge: React.FC<{ status: DonationStatus }> = ({ status }) => {
  const map: Record<DonationStatus, string> = {
    DRAFT: 'border-white/20 bg-white/5 text-[#FFF1C7]/70',
    POSTED: 'border-[#47884C]/70 bg-[#246232]/60 text-[#B8F5BC]',
    CLAIMED: 'border-[#E5C66A]/65 bg-[#E5C66A]/15 text-[#F5D98C]',
    DELIVERY_ASSIGNED: 'border-sky-400/50 bg-sky-500/15 text-sky-200',
    PICKED_UP: 'border-indigo-400/50 bg-indigo-500/15 text-indigo-200',
    IN_TRANSIT: 'border-cyan-400/50 bg-cyan-500/15 text-cyan-200',
    DELIVERED: 'border-emerald-400/70 bg-emerald-500/20 text-emerald-200',
    DISTRIBUTED: 'border-[#F5D98C]/75 bg-[#E5C66A]/25 text-[#FFF1C7]',
    CANCELLED: 'border-rose-400/45 bg-rose-500/15 text-rose-200',
    EXPIRED: 'border-amber-400/45 bg-amber-500/15 text-amber-200',
  };
  return (
    <span className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${map[status]}`}>
      {DONATION_STATUS_LABELS[status]}
    </span>
  );
};

export const VerificationBadge: React.FC<{ status: VerificationStatus }> = ({ status }) => {
  const map: Record<VerificationStatus, { cls: string; icon: React.ReactNode }> = {
    VERIFIED: { cls: 'border-emerald-400/60 bg-emerald-500/18 text-emerald-200', icon: <ShieldCheck className="h-3 w-3" /> },
    PENDING_VERIFICATION: { cls: 'border-[#E5C66A]/60 bg-[#E5C66A]/15 text-[#F5D98C]', icon: <Clock className="h-3 w-3" /> },
    UNDER_REVIEW: { cls: 'border-sky-400/60 bg-sky-500/15 text-sky-200', icon: <Clock className="h-3 w-3" /> },
    ADDITIONAL_DOCS_REQUIRED: { cls: 'border-amber-400/65 bg-amber-500/18 text-amber-200', icon: <AlertTriangle className="h-3 w-3" /> },
    REJECTED: { cls: 'border-rose-400/65 bg-rose-500/18 text-rose-200', icon: <ShieldAlert className="h-3 w-3" /> },
    SUSPENDED: { cls: 'border-red-500/75 bg-red-500/20 text-red-200', icon: <ShieldOff className="h-3 w-3" /> },
    VERIFICATION_EXPIRED: { cls: 'border-orange-400/60 bg-orange-500/18 text-orange-200', icon: <AlertTriangle className="h-3 w-3" /> },
    NOT_SUBMITTED: { cls: 'border-white/25 bg-white/5 text-[#FFF1C7]/65', icon: <Clock className="h-3 w-3" /> },
  };
  const info = map[status];
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-[0.11em] ${info.cls}`}>
      {info.icon}
      {VERIFICATION_LABELS[status]}
    </span>
  );
};

export const UrgencyBadge: React.FC<{ level: UrgencyLevel }> = ({ level }) => {
  const styles: Record<UrgencyLevel, string> = {
    NORMAL: 'border-[#47884C]/55 bg-[#246232]/25 text-[#B8F5BC]',
    URGENT: 'border-amber-400/70 bg-amber-500/20 text-amber-200',
    CRITICAL: 'border-rose-400/80 bg-rose-500/25 text-rose-200 animate-pulse',
    EXPIRED: 'border-white/25 bg-white/10 text-[#FFF1C7]/60',
  };
  return (
    <span className={`inline-flex items-center rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase tracking-[0.14em] ${styles[level]}`}>
      {level}
    </span>
  );
};

export const VerifiedInline: React.FC = () => (
  <span title="Trust & Safety Verified" className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-emerald-300">
    <CheckCircle2 className="h-3.5 w-3.5" />
    Verified
  </span>
);

export const EmptyState: React.FC<{
  icon: React.ReactNode;
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ icon, title, description, action }) => (
  <div className="luxury-card flex flex-col items-center justify-center rounded-2xl px-6 py-14 text-center">
    <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full border border-[#E5C66A]/35 bg-[#02422A]/55 text-[#E5C66A]">
      {icon}
    </div>
    <h3 className="font-display text-lg text-[#FFF1C7]">{title}</h3>
    <p className="mt-2 max-w-md text-xs leading-relaxed text-[#FFF1C7]/68">{description}</p>
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const Modal: React.FC<{
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  maxWidth?: string;
  children: React.ReactNode;
}> = ({ open, onClose, title, subtitle, maxWidth = 'max-w-xl', children }) => (
  <AnimatePresence>
    {open && (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onClick={onClose}
        className="fixed inset-0 z-[90] flex items-center justify-center bg-[#01110A]/82 p-4 backdrop-blur-md"
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 10 }}
          transition={{ duration: 0.22 }}
          onClick={(e) => e.stopPropagation()}
          role="dialog"
          aria-modal="true"
          className={`relative max-h-[90vh] w-full ${maxWidth} overflow-y-auto rounded-3xl border border-[#E5C66A]/32 bg-[#011F12] p-6 shadow-[0_40px_90px_-20px_rgba(0,0,0,0.9)] sm:p-7`}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-full border border-[#FFF1C7]/20 text-[#FFF1C7]/80 hover:border-[#E5C66A]"
          >
            <X className="h-4 w-4" />
          </button>
          <div className="pr-10">
            <h3 className="font-display text-xl font-medium text-[#FFF1C7] sm:text-2xl">{title}</h3>
            {subtitle && <p className="mt-1 text-xs text-[#FFF1C7]/68">{subtitle}</p>}
          </div>
          <div className="mt-5">{children}</div>
        </motion.div>
      </motion.div>
    )}
  </AnimatePresence>
);

export const inputCls =
  'w-full rounded-xl border border-[#E5C66A]/25 bg-[#02422A]/40 px-3.5 py-2.5 text-xs text-[#FFF1C7] placeholder:text-[#FFF1C7]/40 focus:border-[#F5D98C] focus:outline-none sm:text-sm';
export const labelCls = 'mb-1.5 block text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E5C66A]/90';
export const primaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-full bg-gradient-to-r from-[#E5C66A] via-[#F5D98C] to-[#D4AF4F] px-5 py-2.5 text-xs font-semibold uppercase tracking-[0.12em] text-[#011F12] shadow-[0_10px_24px_-8px_rgba(229,198,106,0.45)] transition-all hover:brightness-105 disabled:opacity-45 disabled:cursor-not-allowed';
export const secondaryBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-full border border-[#E5C66A]/35 bg-[#02422A]/55 px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] text-[#FFF1C7] transition-all hover:border-[#F5D98C] hover:bg-[#246232]/70 disabled:opacity-45';
export const dangerBtnCls =
  'inline-flex items-center justify-center gap-2 rounded-full border border-rose-400/55 bg-rose-500/15 px-4 py-2 text-xs font-medium uppercase tracking-[0.12em] text-rose-200 transition-all hover:bg-rose-500/25 disabled:opacity-45';
