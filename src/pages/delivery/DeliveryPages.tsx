import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  Bell,
  CalendarClock,
  CheckCircle2,
  FileCheck2,
  History,
  LayoutDashboard,
  Map as MapIcon,
  Navigation,
  PhoneCall,
  Power,
  Route,
  Settings,
  Star,
  Truck,
  User,
  Wallet,
} from 'lucide-react';
import { DashboardLayout, type SidebarItem } from '../../layouts/DashboardLayout';
import { usePlatform } from '../../contexts/PlatformContext';
import { isLiveApiConfigured, nourishApi } from '../../services/apiClient';
import type { DeliveryProfile } from '../../types/platform';
import {
  WORKFLOW_STEPS,
  formatCurrency,
  formatDateTime,
  formatRemainingTime,
} from '../../utils/helpers';
import {
  EmptyState,
  PageHeader,
  StatCard,
  UrgencyBadge,
  VerificationBadge,
  dangerBtnCls,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
} from '../../components/common/UI';
import { RouteMapPreview } from '../../components/common/RouteMapPreview';
import { BarDistributionChart } from '../../components/common/Charts';
import { AchievementsPanel, MessagingPanel, SupportPanel } from '../../components/common/SharedPanels';

export const DeliveryLayout: React.FC = () => {
  const { getUnreadNotifications, state } = usePlatform();
  const unread = getUnreadNotifications().length;
  const availableCount = state.deliveries.filter((m) => m.status === 'AVAILABLE').length;
  const items: SidebarItem[] = [
    { label: 'Dashboard', to: '/delivery/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Available Missions', to: '/delivery/missions', icon: <Truck className="h-4 w-4" />, badge: availableCount },
    { label: 'Active Delivery', to: '/delivery/active-delivery', icon: <Navigation className="h-4 w-4" /> },
    { label: 'Route Tracking', to: '/delivery/route', icon: <MapIcon className="h-4 w-4" /> },
    { label: 'Delivery History', to: '/delivery/history', icon: <History className="h-4 w-4" /> },
    { label: 'Earnings', to: '/delivery/earnings', icon: <Wallet className="h-4 w-4" /> },
    { label: 'Availability', to: '/delivery/availability', icon: <CalendarClock className="h-4 w-4" /> },
    { label: 'Documents', to: '/delivery/documents', icon: <FileCheck2 className="h-4 w-4" /> },
    { label: 'Notifications', to: '/delivery/notifications', icon: <Bell className="h-4 w-4" />, badge: unread },
    { label: 'Profile', to: '/delivery/profile', icon: <User className="h-4 w-4" /> },
    { label: 'Settings & Support', to: '/delivery/settings', icon: <Settings className="h-4 w-4" /> },
  ];
  return (
    <DashboardLayout
      portalTitle="Delivery Partner Portal"
      items={items}
      notificationsPath="/delivery/notifications"
      profilePath="/delivery/profile"
    />
  );
};

export const DeliveryDashboardPage: React.FC = () => {
  const { state, currentUser, toggleDeliveryOnline, showToast } = usePlatform();
  const courier = currentUser as DeliveryProfile;
  const available = state.deliveries.filter((m) => m.status === 'AVAILABLE');
  const active = state.deliveries.filter((m) => m.status === 'ACTIVE' && m.assignedPartnerId === courier?.id);
  const completed = state.deliveries.filter((m) => m.status === 'COMPLETED' && m.assignedPartnerId === courier?.id);
  const todayEarn = completed.reduce((s, m) => s + m.estimatedEarnings, 0);

  return (
    <div>
      <PageHeader
        eyebrow="Last-Mile Food Rescue"
        title={`Hello, ${courier?.name}`}
        description={`${courier?.vehicleType} · ${courier?.serviceArea}`}
        actions={
          <button
            type="button"
            onClick={() => {
              const res = toggleDeliveryOnline();
              if (!res.ok) showToast(res.message, 'error');
            }}
            className={
              courier?.isOnline
                ? 'inline-flex items-center gap-2 rounded-full border border-emerald-400/70 bg-emerald-500/20 px-5 py-2.5 text-xs font-bold uppercase tracking-[0.14em] text-emerald-200'
                : secondaryBtnCls
            }
          >
            <Power className="h-4 w-4" /> {courier?.isOnline ? 'Online · Accepting Jobs' : 'Offline · Go Online'}
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Available Jobs" value={available.length} sublabel="Ready to accept" icon={<Truck className="h-5 w-5" />} />
        <StatCard label="Active Deliveries" value={active.length} sublabel="In progress now" icon={<Navigation className="h-5 w-5" />} accent="warn" />
        <StatCard label="Today's Earnings (Est.)" value={formatCurrency(todayEarn)} sublabel="Completed rescues" icon={<Wallet className="h-5 w-5" />} accent="emerald" />
        <StatCard label="Partner Rating" value={`${courier?.rating?.toFixed(1) || '5.0'} ★`} sublabel={`${courier?.onTimePct || 100}% on-time`} icon={<Star className="h-5 w-5" />} />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="luxury-card rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg text-[#FFF1C7]">Active Mission</h2>
            <Link to="/delivery/active-delivery" className="text-xs text-[#E5C66A] hover:underline">Open Tracker</Link>
          </div>
          {active.length === 0 ? (
            <p className="text-xs text-[#FFF1C7]/60">No active mission right now. Check Available Missions.</p>
          ) : (
            active.map((m) => (
              <div key={m.id} className="rounded-xl border border-[#E5C66A]/25 bg-[#011F12]/75 p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs text-[#E5C66A]">{m.id}</span>
                  <UrgencyBadge level={m.urgency} />
                </div>
                <h3 className="mt-2 font-display text-base text-[#FFF1C7]">{m.donationTitle}</h3>
                <p className="mt-1 text-xs text-[#FFF1C7]/72">Pickup: {m.pickupAddress}</p>
                <p className="text-xs text-[#FFF1C7]/72">Drop-off: {m.dropoffAddress}</p>
                <div className="mt-4 flex items-center justify-between">
                  <span className="text-xs text-[#F5D98C]">{formatCurrency(m.estimatedEarnings)} est. · {m.distanceKm} km</span>
                  <Link to="/delivery/active-delivery" className={primaryBtnCls}>Continue Delivery</Link>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="luxury-card rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg text-[#FFF1C7]">Available Nearby</h2>
            <Link to="/delivery/missions" className="text-xs text-[#E5C66A] hover:underline">Browse All</Link>
          </div>
          <div className="space-y-3">
            {available.slice(0, 3).map((m) => (
              <Link key={m.id} to={`/delivery/missions/${m.id}`} className="block rounded-xl border border-white/10 bg-[#011F12]/65 p-4 hover:border-[#E5C66A]/45">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#FFF1C7]">{m.donorName} → {m.receiverName}</span>
                  <span className="font-mono text-xs text-[#F5D98C]">{formatCurrency(m.estimatedEarnings)}</span>
                </div>
                <p className="mt-1 text-[11px] text-[#FFF1C7]/62">{m.distanceKm} km · {m.quantityKg} kg · {formatRemainingTime(m.pickupDeadline)}</p>
              </Link>
            ))}
            {available.length === 0 && <p className="text-xs text-[#FFF1C7]/60">No unclaimed missions waiting.</p>}
          </div>
        </div>
      </div>
    </div>
  );
};

export const DeliveryMissionsPage: React.FC = () => {
  const { state, acceptMission, rejectMission, showToast } = usePlatform();
  const navigate = useNavigate();
  const missions = state.deliveries.filter((m) => m.status === 'AVAILABLE');

  const handleAccept = (id: string) => {
    const res = acceptMission(id);
    if (!res.ok) return showToast(res.message, 'error');
    navigate('/delivery/active-delivery');
  };

  return (
    <div>
      <PageHeader eyebrow="Job Board" title="Available Rescue Missions" description="Accept missions within your vehicle capacity and insulated carrier capability." />
      {missions.length === 0 ? (
        <EmptyState icon={<Truck className="h-6 w-6" />} title="All missions assigned" description="Check back shortly when verified NGOs claim new donations requiring transport." />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {missions.map((m) => (
            <div key={m.id} className="luxury-card flex flex-col rounded-2xl p-6">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-xs text-[#E5C66A]">{m.id} · {m.donationId}</span>
                <UrgencyBadge level={m.urgency} />
              </div>
              <h3 className="mt-2 font-display text-lg text-[#FFF1C7]">{m.donationTitle}</h3>
              <div className="mt-3 space-y-1.5 text-xs text-[#FFF1C7]/75">
                <p><strong className="text-[#E5C66A]">Pickup:</strong> {m.donorName} — {m.pickupAddress}</p>
                <p><strong className="text-[#47884C]">Drop-off:</strong> {m.receiverName} — {m.dropoffAddress}</p>
                <p>{m.distanceKm} km · ~{m.etaMinutes} min · {m.quantityKg} kg · {formatRemainingTime(m.pickupDeadline)}</p>
              </div>
              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4">
                <span className="font-display text-xl text-[#F5D98C]">{formatCurrency(m.estimatedEarnings)} <span className="text-[10px] font-sans text-[#FFF1C7]/55">est.</span></span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => rejectMission(m.id)} className={dangerBtnCls}>Reject</button>
                  <Link to={`/delivery/missions/${m.id}`} className={secondaryBtnCls}>Details</Link>
                  <button type="button" onClick={() => handleAccept(m.id)} className={primaryBtnCls}>Accept</button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const DeliveryMissionDetailPage: React.FC = () => {
  const { id } = useParams();
  const { state, acceptMission, showToast } = usePlatform();
  const navigate = useNavigate();
  const mission = state.deliveries.find((m) => m.id === id);
  if (!mission) return <EmptyState icon={<Truck className="h-6 w-6" />} title="Mission not found" description="Return to Available Missions." />;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow={`Mission ${mission.id}`} title={mission.donationTitle} actions={<UrgencyBadge level={mission.urgency} />} />
      <RouteMapPreview
        pins={[
          { id: 'p', label: mission.donorName, x: mission.routeCoords.pickup.x, y: mission.routeCoords.pickup.y, kind: 'donor' },
          { id: 'd', label: mission.receiverName, x: mission.routeCoords.dropoff.x, y: mission.routeCoords.dropoff.y, kind: 'receiver' },
        ]}
        routeFrom={mission.routeCoords.pickup}
        routeTo={mission.routeCoords.dropoff}
      />
      <div className="luxury-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-6">
        <div className="text-xs text-[#FFF1C7]/80">
          <p><strong>Pickup:</strong> {mission.pickupAddress}</p>
          <p className="mt-1"><strong>Drop-off:</strong> {mission.dropoffAddress}</p>
          <p className="mt-1">{mission.distanceKm} km · {mission.quantityKg} kg · Est. Earnings {formatCurrency(mission.estimatedEarnings)}</p>
        </div>
        {mission.status === 'AVAILABLE' && (
          <button
            type="button"
            onClick={() => {
              const res = acceptMission(mission.id);
              if (!res.ok) return showToast(res.message, 'error');
              navigate('/delivery/active-delivery');
            }}
            className={primaryBtnCls}
          >
            Accept Mission
          </button>
        )}
      </div>
    </div>
  );
};

export const DeliveryActivePage: React.FC = () => {
  const { state, currentUser, advanceDeliveryWorkflow, reportMissionIssue, showToast } = usePlatform();
  const mission = state.deliveries.find((m) => m.status === 'ACTIVE' && m.assignedPartnerId === currentUser?.id);

  const [otpInput, setOtpInput] = useState('');
  const [photoNote, setPhotoNote] = useState('');
  const [issueText, setIssueText] = useState('');
  const [gpsSharing, setGpsSharing] = useState(false);
  const [gpsStatus, setGpsStatus] = useState('');
  const [lastGps, setLastGps] = useState<{ lat: number; lon: number; acc: number } | null>(null);

  useEffect(() => {
    if (!gpsSharing || !mission) return;
    if (!navigator.geolocation) {
      setGpsStatus('Geolocation is not supported in this browser.');
      setGpsSharing(false);
      return;
    }
    setGpsStatus('Requesting GPS permission...');
    const watchId = navigator.geolocation.watchPosition(
      (pos) => {
        const { latitude, longitude, accuracy } = pos.coords;
        setLastGps({ lat: latitude, lon: longitude, acc: Math.round(accuracy) });
        setGpsStatus(`Sharing live GPS (±${Math.round(accuracy)} m)`);
        if (isLiveApiConfigured) {
          void nourishApi.sendDeliveryLocation(mission.id, latitude, longitude, `acc:${Math.round(accuracy)}m`).catch(() => {
            setGpsStatus('GPS captured locally; backend sync retrying...');
          });
        }
      },
      (err) => {
        setGpsStatus(err.code === 1 ? 'Location permission denied.' : 'GPS unavailable. Move to an open area and retry.');
        setGpsSharing(false);
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    return () => {
      navigator.geolocation.clearWatch(watchId);
    };
  }, [gpsSharing, mission]);

  if (!mission) {
    return (
      <EmptyState
        icon={<Navigation className="h-6 w-6" />}
        title="No active delivery"
        description="Accept a rescue mission to unlock the 9-step OTP handoff tracker."
        action={<Link to="/delivery/missions" className={primaryBtnCls}>Browse Missions</Link>}
      />
    );
  }

  const currentIdx = WORKFLOW_STEPS.findIndex((s) => s.key === mission.workflowStep);
  const nextStepObj = WORKFLOW_STEPS[currentIdx + 1];

  const handleAdvance = () => {
    if (!nextStepObj) return;
    const res = advanceDeliveryWorkflow(mission.id, nextStepObj.key, {
      otp: otpInput,
      photoNote: photoNote || undefined,
    });
    if (!res.ok) return showToast(res.message, 'error');
    setOtpInput('');
    setPhotoNote('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={`Active Delivery · ${mission.id}`}
        title={mission.donationTitle}
        description={`${mission.donorName} → ${mission.receiverName} · ${mission.distanceKm} km (~${mission.etaMinutes} min)`}
        actions={<UrgencyBadge level={mission.urgency} />}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-5 lg:col-span-7">
          <RouteMapPreview
            pins={[
              { id: 'p', label: mission.donorName, x: mission.routeCoords.pickup.x, y: mission.routeCoords.pickup.y, kind: 'donor' },
              { id: 'c', label: 'You (Demo)', x: (mission.routeCoords.pickup.x + mission.routeCoords.dropoff.x) / 2, y: (mission.routeCoords.pickup.y + mission.routeCoords.dropoff.y) / 2 - 4, kind: 'courier' },
              { id: 'd', label: mission.receiverName, x: mission.routeCoords.dropoff.x, y: mission.routeCoords.dropoff.y, kind: 'receiver' },
            ]}
            routeFrom={mission.routeCoords.pickup}
            routeTo={mission.routeCoords.dropoff}
          />

          {/* 9-Step Checklist */}
          <div className="luxury-card rounded-2xl p-6">
            <h3 className="mb-4 font-display text-lg text-[#FFF1C7]">9-Step Handoff Workflow</h3>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
              {WORKFLOW_STEPS.map((s, i) => {
                const done = i <= currentIdx;
                return (
                  <div
                    key={s.key}
                    className={`flex items-center gap-2 rounded-xl border p-2.5 text-[11px] ${
                      done ? 'border-[#E5C66A]/55 bg-[#02422A]/65 text-[#FFF1C7]' : 'border-white/10 text-[#FFF1C7]/45'
                    }`}
                  >
                    <CheckCircle2 className={`h-4 w-4 shrink-0 ${done ? 'text-[#E5C66A]' : 'opacity-30'}`} />
                    <span>{i + 1}. {s.label}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5">
          {nextStepObj && (
            <div className="luxury-card space-y-4 rounded-2xl border-[#E5C66A]/45 p-6">
              <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E5C66A]">Next Action</p>
              <h3 className="font-display text-xl text-[#FFF1C7]">{nextStepObj.label}</h3>

              {(nextStepObj.key === 'PICKUP_OTP_VERIFIED' || nextStepObj.key === 'DROPOFF_OTP_VERIFIED') && (
                <div>
                  <label className={labelCls}>
                    {nextStepObj.key === 'PICKUP_OTP_VERIFIED' ? 'Pickup' : 'Drop-off'} OTP
                  </label>
                  <input
                    value={otpInput}
                    onChange={(e) => setOtpInput(e.target.value)}
                    placeholder="Enter 4-digit OTP"
                    inputMode="numeric"
                    maxLength={6}
                    autoComplete="one-time-code"
                    className={`${inputCls} font-mono text-center text-lg tracking-[0.25em]`}
                  />
                  <p className="mt-1.5 text-[10px] text-[#FFF1C7]/60">
                    {nextStepObj.key === 'PICKUP_OTP_VERIFIED'
                      ? 'Ask the food donor for the Pickup OTP to confirm handover.'
                      : 'Ask the receiving NGO for the Drop-off OTP to confirm delivery.'}
                  </p>
                </div>
              )}

              {(nextStepObj.key === 'FOOD_COLLECTED' || nextStepObj.key === 'COMPLETED') && (
                <div>
                  <label className={labelCls}>Photo Proof Note</label>
                  <input
                    value={photoNote}
                    onChange={(e) => setPhotoNote(e.target.value)}
                    placeholder="e.g. Containers sealed & undamaged"
                    className={inputCls}
                  />
                </div>
              )}

              <button type="button" onClick={handleAdvance} className={`${primaryBtnCls} w-full py-3`}>
                Confirm: {nextStepObj.label}
              </button>
            </div>
          )}

          <div className="luxury-card space-y-3 rounded-2xl border-sky-400/35 p-5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-sky-300">Live Driver GPS Sharing</p>
              <button
                type="button"
                onClick={() => setGpsSharing((v) => !v)}
                className={gpsSharing ? 'rounded-full border border-rose-400/50 bg-rose-500/20 px-3.5 py-1.5 text-[11px] font-semibold text-rose-200' : 'rounded-full border border-sky-400/50 bg-sky-500/20 px-3.5 py-1.5 text-[11px] font-semibold text-sky-200'}
              >
                {gpsSharing ? 'Stop GPS Sharing' : 'Start Live GPS'}
              </button>
            </div>
            <p className="text-[11px] text-[#FFF1C7]/72">
              {gpsStatus || 'Share your real GPS location so the receiving NGO and donor can track arrival in real time.'}
            </p>
            {lastGps && (
              <p className="font-mono text-[10px] text-[#E5C66A]">
                {lastGps.lat.toFixed(5)}, {lastGps.lon.toFixed(5)} (±{lastGps.acc} m)
              </p>
            )}
            <p className="text-[10px] text-[#FFF1C7]/45">
              Browser tracking stays active while this screen is open; background tracking stops if the phone locks.
            </p>
          </div>

          <div className="luxury-card space-y-3 rounded-2xl p-5">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-amber-300">Report Delay / Issue</p>
            <input value={issueText} onChange={(e) => setIssueText(e.target.value)} placeholder="Describe traffic delay or packaging issue..." className={inputCls} />
            <div className="flex gap-2">
              <button type="button" onClick={() => { if (issueText.trim()) { reportMissionIssue(mission.id, 'delay', issueText); setIssueText(''); } }} className={secondaryBtnCls}>Report Delay</button>
              <button type="button" onClick={() => { if (issueText.trim()) { reportMissionIssue(mission.id, 'issue', issueText); setIssueText(''); } }} className={dangerBtnCls}>Report Issue</button>
            </div>
            <div className="mt-2 flex items-center gap-2 border-t border-white/10 pt-3 text-[11px] text-[#FFF1C7]/70">
              <PhoneCall className="h-3.5 w-3.5 text-[#E5C66A]" />
              <span>Emergency Desk (Demo): +91 80055 59999</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export const DeliveryRoutePage: React.FC = () => {
  const { state } = usePlatform();
  const stops = state.deliveries.filter((m) => m.status === 'ACTIVE' || m.status === 'AVAILABLE');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Route Optimization" title="Route Tracking & Stop Order" description="Optimized stop sequencing minimizing travel distance between pickups and drop-offs." />
      <RouteMapPreview
        heightClass="h-[380px]"
        pins={stops.flatMap((m) => [
          { id: `${m.id}-p`, label: `${m.id} Pickup`, x: m.routeCoords.pickup.x, y: m.routeCoords.pickup.y, kind: 'donor' as const },
          { id: `${m.id}-d`, label: `${m.id} Drop`, x: m.routeCoords.dropoff.x, y: m.routeCoords.dropoff.y, kind: 'receiver' as const },
        ])}
        routeFrom={stops[0]?.routeCoords.pickup}
        routeTo={stops[0]?.routeCoords.dropoff}
      />
      <div className="luxury-card rounded-2xl p-6">
        <h3 className="mb-3 flex items-center gap-2 font-display text-lg text-[#FFF1C7]">
          <Route className="h-5 w-5 text-[#E5C66A]" /> Suggested Multi-Stop Sequence
        </h3>
        <div className="space-y-2.5 text-xs">
          {stops.map((m, idx) => (
            <div key={m.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#011F12]/65 p-3.5">
              <span><strong className="text-[#F5D98C]">Stop {idx + 1}:</strong> {m.donorName} → {m.receiverName}</span>
              <span className="text-[#FFF1C7]/65">{m.distanceKm} km · ~{m.etaMinutes} min · {m.status}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const DeliveryHistoryPage: React.FC = () => {
  const { state, currentUser } = usePlatform();
  const list = state.deliveries.filter((m) => m.assignedPartnerId === currentUser?.id && m.status !== 'ACTIVE');
  return (
    <div>
      <PageHeader eyebrow="Completed Rescues" title="Delivery History" />
      <div className="luxury-card overflow-x-auto rounded-2xl p-5">
        <table className="w-full min-w-[600px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5C66A]/15 text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]/80">
              <th className="py-3">Mission</th><th className="py-3">Route</th><th className="py-3">Qty</th><th className="py-3">Earnings</th><th className="py-3">Completed</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {list.map((m) => (
              <tr key={m.id}>
                <td className="py-3 font-mono text-[#E5C66A]">{m.id}</td>
                <td className="py-3">{m.donorName} → {m.receiverName}</td>
                <td className="py-3">{m.quantityKg} kg</td>
                <td className="py-3 text-[#F5D98C]">{formatCurrency(m.estimatedEarnings)}</td>
                <td className="py-3">{m.completedAt ? formatDateTime(m.completedAt) : '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const DeliveryEarningsPage: React.FC = () => {
  const { state, currentUser } = usePlatform();
  const done = state.deliveries.filter((m) => m.assignedPartnerId === currentUser?.id && m.status === 'COMPLETED');
  const total = done.reduce((s, m) => s + m.estimatedEarnings, 0);
  return (
    <div>
      <PageHeader eyebrow="Payouts" title="Earnings Overview" description="Earnings summary based on completed rescue missions." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Today (Demo)" value={formatCurrency(total)} icon={<Wallet className="h-5 w-5" />} />
        <StatCard label="Weekly (Est.)" value={formatCurrency(total * 4 + 840)} icon={<Truck className="h-5 w-5" />} accent="emerald" />
        <StatCard label="Pending Payout" value={formatCurrency(total)} icon={<CalendarClock className="h-5 w-5" />} accent="warn" />
      </div>
      <div className="mt-6 luxury-card rounded-2xl p-6">
        <h3 className="mb-4 font-display text-lg text-[#FFF1C7]">Weekly Breakdown (₹ Demo)</h3>
        <BarDistributionChart data={[{ label: 'Mon', value: 420 }, { label: 'Wed', value: 560 }, { label: 'Fri', value: 680 }, { label: 'Today', value: Math.max(210, total) }]} unit=" ₹" />
      </div>
    </div>
  );
};

export const DeliveryAvailabilityPage: React.FC = () => {
  const { currentUser, updateProfile, toggleDeliveryOnline, showToast } = usePlatform();
  const courier = currentUser as DeliveryProfile;
  const [hours, setHours] = useState(courier?.preferredHours || '');
  const [area, setArea] = useState(courier?.serviceArea || '');
  return (
    <div>
      <PageHeader eyebrow="Shift Preferences" title="Availability & Service Area" />
      <div className="luxury-card max-w-2xl space-y-5 rounded-2xl p-6">
        <div className="flex items-center justify-between rounded-xl border border-[#E5C66A]/25 bg-[#011F12]/70 p-4">
          <div>
            <p className="text-sm font-semibold text-[#FFF1C7]">Current Status: {courier.isOnline ? 'ONLINE' : 'OFFLINE'}</p>
            <p className="text-xs text-[#FFF1C7]/65">Verified partners can toggle mission availability anytime.</p>
          </div>
          <button type="button" onClick={() => { const r = toggleDeliveryOnline(); if (!r.ok) showToast(r.message, 'error'); }} className={primaryBtnCls}>Toggle</button>
        </div>
        <div>
          <label className={labelCls}>Preferred Working Hours</label>
          <input value={hours} onChange={(e) => setHours(e.target.value)} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Service Area</label>
          <input value={area} onChange={(e) => setArea(e.target.value)} className={inputCls} />
        </div>
        <button type="button" onClick={() => updateProfile(courier.id, { preferredHours: hours, serviceArea: area })} className={primaryBtnCls}>Save Preferences</button>
      </div>
    </div>
  );
};

export const DeliveryDocumentsPage: React.FC = () => {
  const { currentUser, resubmitDocuments } = usePlatform();
  const courier = currentUser as DeliveryProfile;
  const [file, setFile] = useState('updated-insurance.pdf');
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Trust & Safety" title="Verification Documents" actions={<VerificationBadge status={courier.verificationStatus} />} />
      <div className="luxury-card space-y-3 rounded-2xl p-6">
        {courier.documents.map((doc) => (
          <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#011F12]/70 p-4 text-xs">
            <div>
              <p className="font-semibold text-[#FFF1C7]">{doc.label}</p>
              <p className="text-[10px] text-[#FFF1C7]/55">{doc.maskedRef} · {doc.fileName} {doc.expiresAt && `· Exp ${formatDateTime(doc.expiresAt)}`}</p>
              {doc.notes && <p className="mt-1 flex items-center gap-1 text-[10px] text-amber-200"><AlertTriangle className="h-3 w-3" /> {doc.notes}</p>}
            </div>
            <span className="rounded-full border border-[#E5C66A]/35 px-2.5 py-0.5 text-[10px] text-[#F5D98C]">{doc.status}</span>
          </div>
        ))}
        <div className="flex gap-2 pt-3">
          <input value={file} onChange={(e) => setFile(e.target.value)} className={inputCls} />
          <button type="button" onClick={() => resubmitDocuments(courier.id, [{ label: 'Renewed Vehicle Insurance', category: 'Insurance', maskedRef: courier.vehicleRegMasked, fileName: file }])} className={secondaryBtnCls}>Upload Renewal</button>
        </div>
      </div>
    </div>
  );
};

export const DeliveryProfilePage: React.FC = () => {
  const { currentUser } = usePlatform();
  const courier = currentUser as DeliveryProfile;
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Courier Record" title={courier.name} description={`${courier.onboardingType} · ${courier.vehicleType} (${courier.vehicleRegMasked})`} actions={<VerificationBadge status={courier.verificationStatus} />} />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Completed" value={courier.completedDeliveries} icon={<Truck className="h-5 w-5" />} />
        <StatCard label="On-Time %" value={`${courier.onTimePct}%`} icon={<CheckCircle2 className="h-5 w-5" />} accent="emerald" />
        <StatCard label="Reliability" value={`${courier.reliabilityPct}%`} icon={<Star className="h-5 w-5" />} />
      </div>
      <AchievementsPanel />
    </div>
  );
};

export const DeliverySettingsPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader eyebrow="Workspace" title="Settings, Messaging & Support" />
    <MessagingPanel />
    <SupportPanel />
  </div>
);
