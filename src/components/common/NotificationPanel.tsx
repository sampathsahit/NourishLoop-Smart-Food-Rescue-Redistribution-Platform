import React from 'react';
import { Bell, CheckCheck, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { usePlatform } from '../../contexts/PlatformContext';
import { formatDateTime } from '../../utils/helpers';
import { EmptyState, PageHeader, secondaryBtnCls } from './UI';

export const NotificationsPage: React.FC = () => {
  const { state, currentUser, markNotificationRead, markAllNotificationsRead, clearNotifications } = usePlatform();
  const navigate = useNavigate();

  const items = currentUser
    ? state.notifications.filter(
        (n) =>
          (n.roleTarget === 'ALL' || n.roleTarget === currentUser.role) &&
          (!n.userId || n.userId === currentUser.id)
      )
    : [];

  return (
    <div>
      <PageHeader
        eyebrow="Live Updates"
        title="Notification Centre"
        description="Alerts for donations, claims, pickups, OTP handoffs, expiry reminders, and Trust & Safety verification updates."
        actions={
          <>
            <button type="button" onClick={markAllNotificationsRead} className={secondaryBtnCls}>
              <CheckCheck className="h-3.5 w-3.5" /> Mark All Read
            </button>
            <button type="button" onClick={clearNotifications} className={secondaryBtnCls}>
              <Trash2 className="h-3.5 w-3.5" /> Clear
            </button>
          </>
        }
      />

      {items.length === 0 ? (
        <EmptyState
          icon={<Bell className="h-6 w-6" />}
          title="You're all caught up"
          description="New rescue alerts, pickup updates, and verification reminders will appear here."
        />
      ) : (
        <div className="space-y-3">
          {items.map((n) => (
            <div
              key={n.id}
              onClick={() => {
                markNotificationRead(n.id);
                if (n.link) navigate(n.link);
              }}
              className={`luxury-card cursor-pointer rounded-2xl p-4 transition-all hover:border-[#E5C66A]/45 sm:p-5 ${
                n.read ? 'opacity-72' : 'border-[#E5C66A]/45 bg-[#02422A]/45'
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  {!n.read && <span className="h-2 w-2 rounded-full bg-[#E5C66A]" />}
                  <span className="rounded-full border border-[#E5C66A]/30 bg-[#011F12]/70 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-[0.14em] text-[#F5D98C]">
                    {n.type}
                  </span>
                  <h3 className="text-sm font-semibold text-[#FFF1C7]">{n.title}</h3>
                </div>
                <span className="text-[10px] text-[#FFF1C7]/55">{formatDateTime(n.timestamp)}</span>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#FFF1C7]/75">{n.message}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
