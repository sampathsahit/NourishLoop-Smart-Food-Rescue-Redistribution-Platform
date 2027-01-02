import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Boxes,
  ClipboardList,
  Compass,
  HandHeart,
  LayoutDashboard,
  List,
  Map as MapIcon,
  Megaphone,
  Search,
  Settings,
  Sparkles,
  User,
} from 'lucide-react';
import { DashboardLayout, type SidebarItem } from '../../layouts/DashboardLayout';
import { usePlatform } from '../../contexts/PlatformContext';
import type { FoodCategory, ReceiverProfile } from '../../types/platform';
import {
  computeUrgency,
  formatDate,
  formatDateTime,
  formatRemainingTime,
  scoreDonationForReceiver,
} from '../../utils/helpers';
import {
  EmptyState,
  PageHeader,
  StatCard,
  StatusBadge,
  UrgencyBadge,
  VerificationBadge,
  VerifiedInline,
  dangerBtnCls,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
} from '../../components/common/UI';
import { AreaLineChart, BarDistributionChart } from '../../components/common/Charts';
import { RouteMapPreview } from '../../components/common/RouteMapPreview';
import { LiveDriverTracker } from '../../components/common/LiveDriverTracker';
import { StatusTimeline } from '../../components/common/StatusTimeline';
import { AchievementsPanel, MessagingPanel, SupportPanel } from '../../components/common/SharedPanels';

export const ReceiverLayout: React.FC = () => {
  const { getUnreadNotifications } = usePlatform();
  const unread = getUnreadNotifications().length;
  const items: SidebarItem[] = [
    { label: 'Overview', to: '/receiver/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Explore Donations', to: '/receiver/explore', icon: <Compass className="h-4 w-4" /> },
    { label: 'My Claims', to: '/receiver/claims', icon: <ClipboardList className="h-4 w-4" /> },
    { label: 'Food Inventory', to: '/receiver/inventory', icon: <Boxes className="h-4 w-4" /> },
    { label: 'Distribution', to: '/receiver/distribution', icon: <HandHeart className="h-4 w-4" /> },
    { label: 'Food Requests', to: '/receiver/food-requests', icon: <Megaphone className="h-4 w-4" /> },
    { label: 'Impact Analytics', to: '/receiver/analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { label: 'Notifications', to: '/receiver/notifications', icon: <Bell className="h-4 w-4" />, badge: unread },
    { label: 'Organization Profile', to: '/receiver/profile', icon: <User className="h-4 w-4" /> },
    { label: 'Trust / NGO Location', to: '/receiver/location', icon: <MapIcon className="h-4 w-4" /> },
    { label: 'Settings & Support', to: '/receiver/settings', icon: <Settings className="h-4 w-4" /> },
  ];
  return (
    <DashboardLayout
      portalTitle="NGO & Receiver Portal"
      items={items}
      notificationsPath="/receiver/notifications"
      profilePath="/receiver/profile"
    />
  );
};

export const ReceiverDashboardPage: React.FC = () => {
  const { state, currentUser } = usePlatform();
  const myClaims = state.claims.filter((c) => c.receiverId === currentUser?.id);
  const myInv = state.inventory.filter((i) => i.receiverId === currentUser?.id);
  const myDist = state.distributions.filter((d) => d.receiverId === currentUser?.id);
  const myReqs = state.foodRequests.filter((r) => r.receiverId === currentUser?.id && r.status === 'OPEN');

  const totalReceivedKg = myInv.reduce((s, i) => s + i.quantityKg, 0);
  const remainingKg = myInv.reduce((s, i) => s + i.remainingKg, 0);
  const beneficiaries = myDist.reduce((s, d) => s + d.beneficiariesCount, 0);
  const expiringSoon = myInv.filter((i) => i.remainingKg > 0 && new Date(i.useByDate).getTime() - Date.now() < 24 * 3600000);

  return (
    <div>
      <PageHeader
        eyebrow="NGO Operations"
        title={currentUser?.organizationName || 'Receiver Dashboard'}
        description="Discover matched surplus donations, coordinate pickups, and record fair community distributions."
        actions={<Link to="/receiver/explore" className={primaryBtnCls}><Compass className="h-4 w-4" /> Explore Donations</Link>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Food Received" value={`${totalReceivedKg} kg`} sublabel={`${remainingKg} kg in stock`} icon={<Boxes className="h-5 w-5" />} accent="emerald" />
        <StatCard label="Beneficiaries Served" value={beneficiaries} sublabel={`${myDist.length} distribution logs`} icon={<HandHeart className="h-5 w-5" />} />
        <StatCard label="Active Claims" value={myClaims.filter((c) => c.status !== 'CANCELLED' && c.status !== 'COMPLETED').length} sublabel={`${myClaims.length} total claims`} icon={<ClipboardList className="h-5 w-5" />} />
        <StatCard label="Expiring < 24h" value={expiringSoon.length} sublabel={`${myReqs.length} open requests`} icon={<AlertTriangle className="h-5 w-5" />} accent="warn" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="luxury-card rounded-2xl p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg text-[#FFF1C7]">Urgent Food Requests</h2>
            <Link to="/receiver/food-requests" className="text-xs text-[#E5C66A] hover:underline">Manage</Link>
          </div>
          <div className="space-y-3">
            {myReqs.length === 0 ? (
              <p className="text-xs text-[#FFF1C7]/60">No open requests.</p>
            ) : (
              myReqs.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#E5C66A]/18 bg-[#011F12]/65 p-4">
                  <div>
                    <p className="text-xs font-semibold text-[#FFF1C7]">{r.title}</p>
                    <p className="mt-1 text-[11px] text-[#FFF1C7]/62">{r.quantityKg} kg · {r.beneficiariesCount} beneficiaries · {r.deliveryPreference}</p>
                  </div>
                  <span className="rounded-full border border-amber-400/50 bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-semibold text-amber-200">{r.urgency}</span>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="luxury-card rounded-2xl p-6 lg:col-span-5">
          <h2 className="mb-4 font-display text-lg text-[#FFF1C7]">Expiring Stock Alerts</h2>
          {expiringSoon.length === 0 ? (
            <p className="text-xs text-[#FFF1C7]/60">No items expiring within 24 hours.</p>
          ) : (
            <div className="space-y-3">
              {expiringSoon.map((i) => (
                <div key={i.id} className="rounded-xl border border-amber-400/35 bg-amber-950/30 p-3.5 text-xs">
                  <p className="font-semibold text-[#FFF1C7]">{i.title}</p>
                  <p className="mt-1 text-[11px] text-amber-200">{i.remainingKg} kg remaining · Use by {formatDateTime(i.useByDate)}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const ReceiverExplorePage: React.FC = () => {
  const { state, currentUser } = usePlatform();
  const receiver = currentUser as ReceiverProfile;
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [maxDistance, setMaxDistance] = useState(10);
  const [onlyAvailable, setOnlyAvailable] = useState(true);
  const [viewMode, setViewMode] = useState<'list' | 'map'>('list');

  const ranked = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.donations
      .filter((d) => d.status !== 'DRAFT')
      .filter((d) => (!onlyAvailable ? true : d.status === 'POSTED'))
      .filter((d) => category === 'All' || d.category === category)
      .filter((d) => d.distanceKm <= maxDistance)
      .filter((d) => !q || d.title.toLowerCase().includes(q) || d.donorName.toLowerCase().includes(q) || d.dietaryTags.join(' ').toLowerCase().includes(q))
      .map((donation) => ({
        donation,
        match: scoreDonationForReceiver(donation, receiver, state.foodRequests),
      }))
      .sort((a, b) => b.match.score - a.match.score);
  }, [category, maxDistance, onlyAvailable, query, receiver, state.donations, state.foodRequests]);

  return (
    <div>
      <PageHeader
        eyebrow="Smart Donation Matching"
        title="Explore Available Donations"
        description="Ranked using mock matching factors: distance, open NGO requirements, dietary fit, capacity, and rescue urgency."
        actions={
          <div className="flex rounded-full border border-[#E5C66A]/30 bg-[#01180E] p-1">
            <button type="button" onClick={() => setViewMode('list')} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${viewMode === 'list' ? 'bg-[#E5C66A] text-[#011F12]' : 'text-[#FFF1C7]/75'}`}>
              <List className="h-3.5 w-3.5" /> List
            </button>
            <button type="button" onClick={() => setViewMode('map')} className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.12em] ${viewMode === 'map' ? 'bg-[#E5C66A] text-[#011F12]' : 'text-[#FFF1C7]/75'}`}>
              <MapIcon className="h-3.5 w-3.5" /> Map
            </button>
          </div>
        }
      />

      <div className="luxury-card mb-6 grid grid-cols-1 gap-3 rounded-2xl p-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#E5C66A]/70" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search food, donor, diet..." className={`${inputCls} pl-9`} />
        </div>
        <select value={category} onChange={(e) => setCategory(e.target.value)} className={inputCls}>
          {['All', 'Prepared Meals', 'Fresh Vegetables', 'Fruits', 'Bakery Products', 'Dairy Products', 'Packaged Food', 'Event Surplus'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <div className="flex items-center gap-2 text-xs text-[#FFF1C7]/75">
          <span>≤ {maxDistance} km</span>
          <input type="range" min={1} max={15} value={maxDistance} onChange={(e) => setMaxDistance(Number(e.target.value))} className="flex-1 accent-[#E5C66A]" />
        </div>
        <label className="flex items-center gap-2 text-xs text-[#FFF1C7]/82">
          <input type="checkbox" checked={onlyAvailable} onChange={(e) => setOnlyAvailable(e.target.checked)} className="accent-[#E5C66A]" />
          Available now only
        </label>
      </div>

      {viewMode === 'map' ? (
        <RouteMapPreview
          heightClass="h-[420px]"
          pins={[
            { id: 'me', label: receiver.organizationName, x: 74, y: 58, kind: 'receiver' },
            ...ranked.map(({ donation }) => ({
              id: donation.id,
              label: donation.donorName,
              meta: `${donation.quantityKg}kg`,
              x: donation.mapCoords.x,
              y: donation.mapCoords.y,
              kind: 'donor' as const,
            })),
          ]}
        />
      ) : ranked.length === 0 ? (
        <EmptyState icon={<Compass className="h-6 w-6" />} title="No matching donations" description="Try widening your distance or unchecking Available Now." />
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {ranked.map(({ donation, match }) => (
            <div key={donation.id} className="luxury-card flex flex-col overflow-hidden rounded-2xl">
              <div className="relative h-44">
                <img src={donation.imageUrl} alt={donation.title} className="h-full w-full object-cover" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#011F12] via-transparent to-transparent" />
                <span className="absolute left-3 top-3 inline-flex items-center gap-1 rounded-full border border-[#E5C66A]/60 bg-[#011F12]/88 px-2.5 py-1 text-[10px] font-bold text-[#F5D98C] backdrop-blur-md">
                  <Sparkles className="h-3 w-3" /> {match.score}% Match
                </span>
                <span className="absolute right-3 top-3"><UrgencyBadge level={computeUrgency(donation)} /></span>
              </div>
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[10px] font-semibold uppercase tracking-[0.15em] text-[#E5C66A]">{donation.donorName}</span>
                  {donation.donorVerified && <VerifiedInline />}
                </div>
                <h3 className="mt-1 font-display text-base text-[#FFF1C7]">{donation.title}</h3>
                <p className="mt-1.5 text-xs text-[#FFF1C7]/72">
                  {donation.quantityKg} kg · ~{donation.estimatedServings} meals · {donation.distanceKm} km · {formatRemainingTime(donation.pickupDeadline)}
                </p>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {match.reasons.slice(0, 2).map((r) => (
                    <span key={r} className="rounded-md border border-[#47884C]/35 bg-[#246232]/20 px-2 py-0.5 text-[10px] text-[#B8F5BC]">
                      {r}
                    </span>
                  ))}
                </div>
                <div className="mt-auto flex items-center justify-between gap-2 pt-5">
                  <StatusBadge status={donation.status} />
                  <Link to={`/receiver/donations/${donation.id}`} className={primaryBtnCls}>View & Claim</Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const ReceiverDonationDetailPage: React.FC = () => {
  const { id } = useParams();
  const { state, currentUser, claimDonation, showToast } = usePlatform();
  const navigate = useNavigate();
  const [needsDelivery, setNeedsDelivery] = useState(true);
  const [notes, setNotes] = useState('');

  const donation = state.donations.find((d) => d.id === id);
  if (!donation) return <EmptyState icon={<Compass className="h-6 w-6" />} title="Donation not found" description="Return to Explore Donations." />;
  const receiver = currentUser as ReceiverProfile;
  const match = scoreDonationForReceiver(donation, receiver, state.foodRequests);
  const urgency = computeUrgency(donation);

  const handleClaim = () => {
    const res = claimDonation(donation.id, needsDelivery, notes);
    if (!res.ok) return showToast(res.message, 'error');
    navigate('/receiver/claims');
  };

  return (
    <div>
      <PageHeader
        eyebrow={`Donation ${donation.id}`}
        title={donation.title}
        description={`${donation.donorName} · ${donation.donorAddress}`}
        actions={<><StatusBadge status={donation.status} /><UrgencyBadge level={urgency} /></>}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="luxury-card overflow-hidden rounded-2xl">
            <img src={donation.imageUrl} alt={donation.title} className="h-64 w-full object-cover" />
            <div className="p-6">
              <p className="text-sm leading-relaxed text-[#FFF1C7]/82">{donation.description}</p>
              <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-[#E5C66A]/18 bg-[#011F12]/65 p-4 text-xs sm:grid-cols-3">
                <div><p className="text-[#E5C66A]/75">Quantity</p><p className="font-semibold">{donation.quantityKg} kg (~{donation.estimatedServings} meals)</p></div>
                <div><p className="text-[#E5C66A]/75">Storage</p><p className="font-semibold">{donation.storageCondition}</p></div>
                <div><p className="text-[#E5C66A]/75">Pickup Deadline</p><p className="font-semibold">{formatDateTime(donation.pickupDeadline)}</p></div>
                <div><p className="text-[#E5C66A]/75">Dietary</p><p className="font-semibold">{donation.dietaryTags.join(', ')}</p></div>
                <div><p className="text-[#E5C66A]/75">Allergens</p><p className="font-semibold">{donation.allergens.join(', ')}</p></div>
                <div><p className="text-[#E5C66A]/75">Packaging</p><p className="font-semibold">{donation.packagingType}</p></div>
              </div>
              {donation.safetyFlag && (
                <div className="mt-4 rounded-xl border border-amber-400/50 bg-amber-500/15 p-3 text-xs text-amber-200">
                  <strong>Review Note:</strong> {donation.safetyFlag}
                </div>
              )}
            </div>
          </div>

          <div className="luxury-card rounded-2xl p-6">
            <h3 className="mb-4 font-display text-lg text-[#FFF1C7]">Lifecycle Status</h3>
            <StatusTimeline status={donation.status} events={donation.timeline} />
          </div>
        </div>

        <div className="space-y-5 lg:col-span-5">
          <div className="luxury-card rounded-2xl p-6">
            <div className="flex items-center justify-between">
              <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E5C66A]">Smart Match Analysis</p>
              <span className="font-display text-2xl text-[#F5D98C]">{match.score}%</span>
            </div>
            <ul className="mt-3 space-y-2 text-xs text-[#FFF1C7]/80">
              {match.reasons.map((r) => (
                <li key={r} className="flex items-center gap-2"><span className="h-1.5 w-1.5 rounded-full bg-[#47884C]" />{r}</li>
              ))}
            </ul>
          </div>

          <div className="luxury-card space-y-4 rounded-2xl p-6">
            <h3 className="font-display text-lg text-[#FFF1C7]">Claim This Donation</h3>
            <label className="flex items-center gap-2.5 text-xs text-[#FFF1C7]/85">
              <input type="checkbox" checked={needsDelivery} onChange={(e) => setNeedsDelivery(e.target.checked)} className="accent-[#E5C66A]" />
              Request a NourishLoop Delivery Partner
            </label>
            <textarea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add receiving desk notes..." className={inputCls} />
            <button
              type="button"
              onClick={handleClaim}
              disabled={donation.status !== 'POSTED' || urgency === 'EXPIRED' || currentUser?.verificationStatus !== 'VERIFIED'}
              className={`${primaryBtnCls} w-full py-3`}
            >
              {urgency === 'EXPIRED'
                ? 'Expired — Cannot Claim'
                : donation.status !== 'POSTED'
                ? `Unavailable (${donation.status})`
                : currentUser?.verificationStatus !== 'VERIFIED'
                ? 'Verification Required to Claim'
                : 'Confirm Claim'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export const ReceiverClaimsPage: React.FC = () => {
  const { state, currentUser, cancelClaim } = usePlatform();
  const mine = state.claims.filter((c) => c.receiverId === currentUser?.id);
  return (
    <div>
      <PageHeader eyebrow="Reservations" title="My Claims" description="Track confirmed claims, assigned deliveries, and drop-off OTPs." />
      {mine.length === 0 ? (
        <EmptyState icon={<ClipboardList className="h-6 w-6" />} title="No claims yet" description="Explore available donations to claim surplus for your community." action={<Link to="/receiver/explore" className={primaryBtnCls}>Explore</Link>} />
      ) : (
        <div className="space-y-4">
          {mine.map((c) => {
            const don = state.donations.find((d) => d.id === c.donationId);
            const activeMission = state.deliveries.find(
              (m) => m.donationId === c.donationId && m.status !== 'CANCELLED'
            );
            return (
              <div key={c.id} className="luxury-card space-y-4 rounded-2xl p-5">
                <div className="flex flex-col justify-between gap-4 md:flex-row md:items-center">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs text-[#E5C66A]">{c.id}</span>
                      <span className="rounded-full border border-[#E5C66A]/35 px-2.5 py-0.5 text-[10px] font-semibold uppercase text-[#F5D98C]">{c.status}</span>
                      {don && <StatusBadge status={don.status} />}
                    </div>
                    <h3 className="mt-1.5 font-display text-lg text-[#FFF1C7]">{c.donationTitle}</h3>
                    <p className="mt-1 text-xs text-[#FFF1C7]/68">Donor: {c.donorName} · {c.needsDeliveryPartner ? 'Delivery Requested' : 'Self Pickup'}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    {don && c.status !== 'CANCELLED' && (
                      <div className="rounded-xl border border-[#47884C]/55 bg-[#246232]/25 px-3.5 py-2 text-center">
                        <p className="text-[9px] uppercase tracking-[0.14em] text-[#B8F5BC]">Drop-off OTP</p>
                        <p className="font-mono text-base font-bold text-[#FFF1C7]">{don.dropoffOtp}</p>
                      </div>
                    )}
                    <Link to={`/receiver/donations/${c.donationId}`} className={secondaryBtnCls}>Details</Link>
                    {['REQUESTED', 'CONFIRMED', 'ASSIGNED'].includes(c.status) && (
                      <button type="button" onClick={() => cancelClaim(c.id)} className={dangerBtnCls}>Cancel</button>
                    )}
                  </div>
                </div>
                {c.needsDeliveryPartner && activeMission && c.status !== 'CANCELLED' && (
                  <LiveDriverTracker assignmentId={activeMission.id} title={`Live Driver Tracking · ${c.donationTitle}`} />
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export const ReceiverInventoryPage: React.FC = () => {
  const { state, currentUser, addInventoryItem } = usePlatform();
  const mine = state.inventory.filter((i) => i.receiverId === currentUser?.id);
  const [form, setForm] = useState({
    title: '',
    category: 'Packaged Food' as FoodCategory,
    quantityKg: 15,
    receivedDate: new Date().toISOString().slice(0, 10),
    useByDate: new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10),
    storageLocation: 'Dry Pantry Rack A',
  });

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    addInventoryItem({
      title: form.title,
      category: form.category,
      quantityKg: Number(form.quantityKg),
      receivedDate: new Date(form.receivedDate).toISOString(),
      useByDate: new Date(form.useByDate).toISOString(),
      storageLocation: form.storageLocation,
    });
    setForm({ ...form, title: '' });
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Stock Control" title="Food Inventory" description="Monitor received stock, storage location, and approaching expiry alerts." />
      <form onSubmit={handleAdd} className="luxury-card grid grid-cols-1 gap-3 rounded-2xl p-5 sm:grid-cols-2 lg:grid-cols-6">
        <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="Item name..." className={`${inputCls} lg:col-span-2`} />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as FoodCategory })} className={inputCls}>
          {['Prepared Meals', 'Fresh Vegetables', 'Fruits', 'Bakery Products', 'Dairy Products', 'Packaged Food'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input type="number" min={1} value={form.quantityKg} onChange={(e) => setForm({ ...form, quantityKg: Number(e.target.value) })} className={inputCls} placeholder="kg" />
        <input type="date" value={form.useByDate} onChange={(e) => setForm({ ...form, useByDate: e.target.value })} className={inputCls} />
        <button type="submit" className={primaryBtnCls}>Add Stock</button>
      </form>

      <div className="luxury-card overflow-x-auto rounded-2xl p-5">
        <table className="w-full min-w-[680px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5C66A]/15 text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]/80">
              <th className="py-3">Item</th><th className="py-3">Storage</th><th className="py-3">Remaining / Total</th><th className="py-3">Use By</th><th className="py-3">Alert</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {mine.map((i) => {
              const expSoon = new Date(i.useByDate).getTime() - Date.now() < 24 * 3600000;
              const low = i.remainingKg <= 5;
              return (
                <tr key={i.id}>
                  <td className="py-3.5"><p className="font-semibold text-[#FFF1C7]">{i.title}</p><p className="text-[10px] text-[#FFF1C7]/55">{i.category}</p></td>
                  <td className="py-3.5 text-[#FFF1C7]/75">{i.storageLocation}</td>
                  <td className="py-3.5 font-mono text-[#F5D98C]">{i.remainingKg} / {i.quantityKg} kg</td>
                  <td className="py-3.5">{formatDate(i.useByDate)}</td>
                  <td className="py-3.5">
                    {expSoon ? <span className="rounded-full border border-rose-400/60 bg-rose-500/18 px-2.5 py-0.5 text-[10px] text-rose-200">Expiring Soon</span> : low ? <span className="rounded-full border border-amber-400/55 bg-amber-500/15 px-2.5 py-0.5 text-[10px] text-amber-200">Low Stock</span> : <span className="text-emerald-300">OK</span>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ReceiverDistributionPage: React.FC = () => {
  const { state, currentUser, recordDistribution, showToast } = usePlatform();
  const inv = state.inventory.filter((i) => i.receiverId === currentUser?.id && i.remainingKg > 0);
  const dists = state.distributions.filter((d) => d.receiverId === currentUser?.id);
  const [inventoryItemId, setInventoryItemId] = useState(inv[0]?.id || '');
  const [quantityKg, setQuantityKg] = useState(5);
  const [beneficiariesCount, setBeneficiariesCount] = useState(20);
  const [location, setLocation] = useState('Main Community Hall');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = inventoryItemId || inv[0]?.id;
    if (!targetId) return showToast('No available inventory stock.', 'error');
    const res = recordDistribution({ inventoryItemId: targetId, quantityKg: Number(quantityKg), beneficiariesCount: Number(beneficiariesCount), location });
    if (!res.ok) showToast(res.message, 'error');
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Community Service" title="Distribution Management" description="Business rule enforced: cannot distribute more kilograms than currently remaining in inventory." />
      <form onSubmit={handleSubmit} className="luxury-card grid grid-cols-1 gap-4 rounded-2xl p-6 sm:grid-cols-2 lg:grid-cols-5">
        <div className="lg:col-span-2">
          <label className={labelCls}>Inventory Item</label>
          <select value={inventoryItemId || inv[0]?.id || ''} onChange={(e) => setInventoryItemId(e.target.value)} className={inputCls}>
            {inv.map((i) => <option key={i.id} value={i.id}>{i.title} ({i.remainingKg} kg left)</option>)}
          </select>
        </div>
        <div>
          <label className={labelCls}>Quantity (kg)</label>
          <input type="number" min={1} value={quantityKg} onChange={(e) => setQuantityKg(Number(e.target.value))} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Beneficiaries</label>
          <input type="number" min={1} value={beneficiariesCount} onChange={(e) => setBeneficiariesCount(Number(e.target.value))} className={inputCls} />
        </div>
        <div className="flex items-end">
          <button type="submit" className={`${primaryBtnCls} w-full`}>Log Distribution</button>
        </div>
        <div className="sm:col-span-2 lg:col-span-5">
          <label className={labelCls}>Distribution Location</label>
          <input value={location} onChange={(e) => setLocation(e.target.value)} className={inputCls} />
        </div>
      </form>

      <div className="luxury-card overflow-x-auto rounded-2xl p-5">
        <h3 className="mb-3 font-display text-lg text-[#FFF1C7]">Distribution History</h3>
        <table className="w-full min-w-[600px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5C66A]/15 text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]/80">
              <th className="py-3">Item</th><th className="py-3">Kg</th><th className="py-3">Beneficiaries</th><th className="py-3">Location</th><th className="py-3">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {dists.map((d) => (
              <tr key={d.id}>
                <td className="py-3 text-[#FFF1C7]">{d.itemTitle}</td>
                <td className="py-3 font-mono text-[#F5D98C]">{d.quantityKg} kg</td>
                <td className="py-3">{d.beneficiariesCount}</td>
                <td className="py-3">{d.location}</td>
                <td className="py-3">{formatDateTime(d.distributedAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const ReceiverFoodRequestsPage: React.FC = () => {
  const { state, currentUser, createFoodRequest, updateFoodRequestStatus } = usePlatform();
  const mine = state.foodRequests.filter((r) => r.receiverId === currentUser?.id);
  const [form, setForm] = useState({
    title: '',
    category: 'Prepared Meals' as FoodCategory,
    quantityKg: 30,
    beneficiariesCount: 80,
    requiredDate: new Date(Date.now() + 86400000).toISOString().slice(0, 10),
    urgency: 'Urgent' as 'Normal' | 'Urgent' | 'Critical',
    deliveryPreference: 'Need Delivery Partner' as 'Need Delivery Partner' | 'Self Pickup Available' | 'Either',
  });

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    createFoodRequest({ ...form, requiredDate: new Date(form.requiredDate).toISOString() });
    setForm({ ...form, title: '' });
  };

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Demand Publishing" title="Food Requests" description="Publish upcoming community meal requirements so nearby donors can respond directly." />
      <form onSubmit={handleCreate} className="luxury-card grid grid-cols-1 gap-3 rounded-2xl p-5 sm:grid-cols-2 lg:grid-cols-4">
        <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. 100 Dinner Meals Needed" className={`${inputCls} lg:col-span-2`} />
        <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as FoodCategory })} className={inputCls}>
          {['Prepared Meals', 'Fresh Vegetables', 'Fruits', 'Bakery Products', 'Dairy Products', 'Packaged Food'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <select value={form.urgency} onChange={(e) => setForm({ ...form, urgency: e.target.value as never })} className={inputCls}>
          {['Normal', 'Urgent', 'Critical'].map((u) => <option key={u}>{u}</option>)}
        </select>
        <input type="number" min={1} value={form.quantityKg} onChange={(e) => setForm({ ...form, quantityKg: Number(e.target.value) })} className={inputCls} placeholder="Kg" />
        <input type="number" min={1} value={form.beneficiariesCount} onChange={(e) => setForm({ ...form, beneficiariesCount: Number(e.target.value) })} className={inputCls} placeholder="Beneficiaries" />
        <select value={form.deliveryPreference} onChange={(e) => setForm({ ...form, deliveryPreference: e.target.value as never })} className={inputCls}>
          {['Need Delivery Partner', 'Self Pickup Available', 'Either'].map((p) => <option key={p}>{p}</option>)}
        </select>
        <button type="submit" className={primaryBtnCls}>Publish Request</button>
      </form>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {mine.map((r) => (
          <div key={r.id} className="luxury-card rounded-2xl p-5">
            <div className="flex items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#E5C66A]">{r.id}</span>
              <span className="rounded-full border border-[#E5C66A]/35 px-2.5 py-0.5 text-[10px] font-semibold text-[#F5D98C]">{r.status}</span>
            </div>
            <h3 className="mt-2 font-display text-lg text-[#FFF1C7]">{r.title}</h3>
            <p className="mt-1 text-xs text-[#FFF1C7]/70">{r.quantityKg} kg · {r.beneficiariesCount} beneficiaries · {r.urgency} · {r.deliveryPreference}</p>
            <div className="mt-4 flex gap-2">
              <button type="button" onClick={() => updateFoodRequestStatus(r.id, 'FULFILLED')} className={secondaryBtnCls}>Mark Fulfilled</button>
              <button type="button" onClick={() => updateFoodRequestStatus(r.id, 'CLOSED')} className={secondaryBtnCls}>Close</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const ReceiverAnalyticsPage: React.FC = () => {
  const { state, currentUser } = usePlatform();
  const inv = state.inventory.filter((i) => i.receiverId === currentUser?.id);
  const dists = state.distributions.filter((d) => d.receiverId === currentUser?.id);
  const recvKg = inv.reduce((s, i) => s + i.quantityKg, 0);
  const distKg = dists.reduce((s, d) => s + d.quantityKg, 0);
  const beneficiaries = dists.reduce((s, d) => s + d.beneficiariesCount, 0);

  return (
    <div>
      <PageHeader eyebrow="NGO Impact" title="Distribution Analytics" />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Received" value={`${recvKg} kg`} icon={<Boxes className="h-5 w-5" />} accent="emerald" />
        <StatCard label="Distributed" value={`${distKg} kg`} icon={<HandHeart className="h-5 w-5" />} />
        <StatCard label="Beneficiaries" value={beneficiaries} icon={<User className="h-5 w-5" />} />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="luxury-card rounded-2xl p-6">
          <h3 className="mb-4 font-display text-lg text-[#FFF1C7]">Received vs Distributed (kg)</h3>
          <BarDistributionChart data={[{ label: 'Total Received', value: recvKg }, { label: 'Distributed', value: distKg }, { label: 'Remaining Stock', value: Math.max(0, recvKg - distKg) }]} unit=" kg" />
        </div>
        <div className="luxury-card rounded-2xl p-6">
          <h3 className="mb-4 font-display text-lg text-[#FFF1C7]">Monthly Beneficiaries Served</h3>
          <AreaLineChart data={[{ label: 'Sep', value: Math.round(beneficiaries * 0.5) }, { label: 'Oct', value: Math.round(beneficiaries * 0.7) }, { label: 'Nov', value: Math.round(beneficiaries * 0.88) }, { label: 'Dec', value: Math.max(20, beneficiaries) }]} />
        </div>
      </div>
    </div>
  );
};

export const ReceiverProfilePage: React.FC = () => {
  const { currentUser, updateProfile, resubmitDocuments } = usePlatform();
  const ngo = currentUser as ReceiverProfile;
  const [beneficiaries, setBeneficiaries] = useState(ngo?.beneficiariesServed || 100);
  const [docName, setDocName] = useState('darpan-renewal-clear.pdf');
  if (!ngo) return null;

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="NGO Identity" title={ngo.organizationName} description={`${ngo.organizationType} · Darpan: ${ngo.darpanIdMasked || 'Pending'}`} actions={<VerificationBadge status={ngo.verificationStatus} />} />
      {ngo.rejectionReason && (
        <div className="rounded-2xl border border-amber-400/55 bg-amber-950/45 p-4 text-xs text-amber-100">
          <strong>Verification Feedback:</strong> {ngo.rejectionReason}
        </div>
      )}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="luxury-card space-y-4 rounded-2xl p-6">
          <h3 className="font-display text-lg text-[#FFF1C7]">Capacity Details</h3>
          <div>
            <label className={labelCls}>Beneficiaries Served</label>
            <input type="number" value={beneficiaries} onChange={(e) => setBeneficiaries(Number(e.target.value))} className={inputCls} />
          </div>
          <p className="text-xs text-[#FFF1C7]/72">Cold Storage: {ngo.refrigerationAvailable ? 'Available' : 'Not available'} · Max Capacity: {ngo.maxCapacityKg} kg</p>
          <button type="button" onClick={() => updateProfile(ngo.id, { beneficiariesServed: beneficiaries })} className={primaryBtnCls}>Update Profile</button>
        </div>
        <div className="luxury-card space-y-3 rounded-2xl p-6">
          <h3 className="font-display text-lg text-[#FFF1C7]">Documents & Resubmission</h3>
          {ngo.documents.map((doc) => (
            <div key={doc.id} className="flex items-center justify-between rounded-xl border border-white/10 p-3 text-xs">
              <div><p className="font-semibold text-[#FFF1C7]">{doc.label}</p><p className="text-[10px] text-[#FFF1C7]/55">{doc.maskedRef} · {doc.fileName}</p></div>
              <span className="rounded-full border border-[#E5C66A]/35 px-2 py-0.5 text-[10px] text-[#F5D98C]">{doc.status}</span>
            </div>
          ))}
          <div className="flex gap-2 pt-2">
            <input value={docName} onChange={(e) => setDocName(e.target.value)} className={inputCls} />
            <button type="button" onClick={() => resubmitDocuments(ngo.id, [{ label: 'Updated NGO Darpan ID', category: 'Government Registry', maskedRef: ngo.darpanIdMasked || 'DARPAN-RENEW', fileName: docName }])} className={secondaryBtnCls}>Resubmit</button>
          </div>
        </div>
      </div>
      <AchievementsPanel />
    </div>
  );
};

export const ReceiverSettingsPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader eyebrow="Workspace" title="Settings, Messaging & Support" />
    <MessagingPanel />
    <SupportPanel />
  </div>
);
