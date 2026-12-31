import React, { useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  LogOut,
  Menu,
  RotateCcw,
  ShieldAlert,
  ShieldOff,
  X,
} from 'lucide-react';
import { NourishLogo } from '../components/NourishLogo';
import { usePlatform } from '../contexts/PlatformContext';
import { getRoleLabel } from '../utils/helpers';
import { VerificationBadge } from '../components/common/UI';

export interface SidebarItem {
  label: string;
  to: string;
  icon: React.ReactNode;
  badge?: number;
}

interface DashboardLayoutProps {
  portalTitle: string;
  items: SidebarItem[];
  notificationsPath: string;
  profilePath: string;
}

export const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  portalTitle,
  items,
  notificationsPath,
  profilePath,
}) => {
  const { currentUser, state, logout, getUnreadNotifications, resetDemoData } = usePlatform();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = useNavigate();

  const unreadCount = getUnreadNotifications().length;

  const handleLogout = () => {
    logout();
    navigate('/');
  };

  const renderNav = (onNavigate?: () => void) => (
    <nav className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className={({ isActive }) =>
            `flex items-center justify-between rounded-xl px-3.5 py-2.5 text-xs font-medium tracking-[0.04em] transition-all ${
              isActive
                ? 'border border-[#E5C66A]/40 bg-gradient-to-r from-[#02422A] to-[#246232]/65 text-[#F5D98C] shadow-[0_8px_20px_-10px_rgba(229,198,106,0.3)]'
                : 'border border-transparent text-[#FFF1C7]/74 hover:bg-[#02422A]/45 hover:text-[#FFF1C7]'
            }`
          }
        >
          <span className="flex items-center gap-3">
            <span className="opacity-90">{item.icon}</span>
            <span>{item.label}</span>
          </span>
          {item.badge !== undefined && item.badge > 0 && (
            <span className="rounded-full bg-[#E5C66A] px-2 py-0.5 font-mono text-[10px] font-bold text-[#011F12]">
              {item.badge}
            </span>
          )}
        </NavLink>
      ))}
    </nav>
  );

  const isSuspended = currentUser?.verificationStatus === 'SUSPENDED';
  const needsVerification =
    currentUser &&
    currentUser.role !== 'admin' &&
    currentUser.verificationStatus !== 'VERIFIED' &&
    !isSuspended;

  return (
    <div className="flex min-h-screen bg-[#011F12] text-[#FFF1C7]">
      {/* Desktop Sidebar */}
      <aside className="sticky top-0 hidden h-screen w-[264px] shrink-0 flex-col border-r border-[#E5C66A]/18 bg-[#01180E] lg:flex">
        <div className="border-b border-[#E5C66A]/15 px-5 py-4">
          <Link to="/" className="inline-block">
            <NourishLogo />
          </Link>
          <p className="mt-3 text-[9px] font-semibold uppercase tracking-[0.22em] text-[#47884C]">
            {portalTitle}
          </p>
        </div>

        {renderNav()}

        <div className="border-t border-[#E5C66A]/15 p-3">
          <button
            type="button"
            onClick={resetDemoData}
            className="mb-1.5 flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-[11px] font-medium text-[#FFF1C7]/60 transition-colors hover:bg-white/5 hover:text-[#F5D98C]"
          >
            <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs font-medium text-rose-200/85 transition-colors hover:bg-rose-500/15 hover:text-rose-100"
          >
            <LogOut className="h-4 w-4" /> Logout
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" onClick={() => setSidebarOpen(false)} />
          <aside className="relative z-10 flex h-full w-[276px] flex-col border-r border-[#E5C66A]/22 bg-[#01180E]">
            <div className="flex items-center justify-between border-b border-[#E5C66A]/15 px-4 py-4">
              <NourishLogo compact />
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E5C66A]">
                {portalTitle}
              </span>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                aria-label="Close sidebar"
                className="rounded-full border border-[#E5C66A]/30 p-1.5 text-[#FFF1C7]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderNav(() => setSidebarOpen(false))}
            <div className="border-t border-[#E5C66A]/15 p-3">
              <button
                type="button"
                onClick={resetDemoData}
                className="mb-1.5 flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2 text-[11px] text-[#FFF1C7]/65"
              >
                <RotateCcw className="h-3.5 w-3.5" /> Reset Demo Data
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-xs text-rose-200"
              >
                <LogOut className="h-4 w-4" /> Logout
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Main Topbar */}

        {/* Topbar */}
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-[#E5C66A]/15 bg-[#011F12]/92 px-4 py-3 backdrop-blur-xl sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open menu"
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E5C66A]/30 bg-[#02422A]/60 text-[#FFF1C7] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <div className="hidden sm:block">
              <p className="text-[10px] uppercase tracking-[0.18em] text-[#E5C66A]/80">
                {currentUser ? getRoleLabel(currentUser.role) : portalTitle}
              </p>
              <p className="text-sm font-semibold text-[#FFF1C7]">
                {currentUser?.organizationName}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3">
            {currentUser && <VerificationBadge status={currentUser.verificationStatus} />}

            <Link
              to={notificationsPath}
              aria-label="Notifications"
              className="relative flex h-9 w-9 items-center justify-center rounded-full border border-[#E5C66A]/30 bg-[#02422A]/55 text-[#FFF1C7] transition-colors hover:border-[#F5D98C]"
            >
              <Bell className="h-4 w-4" />
              {unreadCount > 0 && (
                <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#E5C66A] px-1 font-mono text-[9px] font-bold text-[#011F12]">
                  {unreadCount}
                </span>
              )}
            </Link>

            <Link
              to={profilePath}
              className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5C66A]/55 bg-gradient-to-br from-[#02422A] to-[#246232] font-display text-xs font-semibold text-[#FFF1C7]"
              title={currentUser?.name}
            >
              {currentUser?.avatarInitials || 'NL'}
            </Link>
          </div>
        </header>

        {/* Suspension / Verification Banners */}
        {isSuspended && (
          <div className="border-b border-red-500/45 bg-red-950/70 px-4 py-3 text-xs text-red-100 sm:px-8">
            <div className="flex items-center gap-2.5">
              <ShieldOff className="h-4 w-4 shrink-0 text-red-300" />
              <span>
                <strong>Account Suspended:</strong> Operational actions are disabled.{' '}
                {currentUser?.rejectionReason && `Reason: ${currentUser.rejectionReason}`}
              </span>
            </div>
          </div>
        )}

        {needsVerification && (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-400/35 bg-amber-950/45 px-4 py-2.5 text-xs text-amber-100 sm:px-8">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-300" />
              <span>
                Your account is currently <strong>{currentUser.verificationStatus.replace(/_/g, ' ')}</strong>. Active publishing, claiming, or mission acceptance requires Trust & Safety verification.
              </span>
            </div>
            <Link to={profilePath} className="font-semibold text-[#F5D98C] underline underline-offset-4">
              View Verification
            </Link>
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 p-4 sm:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
};
