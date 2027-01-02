import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Bell,
  Clock,
  Download,
  History,
  LayoutDashboard,
  MapPin,
  PackagePlus,
  Plus,
  Settings,
  Trash2,
  Truck,
  User,
} from 'lucide-react';
import { DashboardLayout, type SidebarItem } from '../../layouts/DashboardLayout';
import { usePlatform } from '../../contexts/PlatformContext';
import type { DonorProfile, FoodCategory } from '../../types/platform';
import {
  calculateImpact,
  checkSafetyChecklistWarnings,
  computeUrgency,
  downloadTextFile,
  formatDate,
  formatDateTime,
  formatRemainingTime,
} from '../../utils/helpers';
import {
  EmptyState,
  Modal,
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
import { StatusTimeline } from '../../components/common/StatusTimeline';
import { AchievementsPanel, MessagingPanel, SupportPanel } from '../../components/common/SharedPanels';

export const DonorLayout: React.FC = () => {
  const { getUnreadNotifications } = usePlatform();
  const unread = getUnreadNotifications().length;
  const items: SidebarItem[] = [
    { label: 'Overview', to: '/donor/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Create Donation', to: '/donor/create-donation', icon: <PackagePlus className="h-4 w-4" /> },
    { label: 'My Donations', to: '/donor/donations', icon: <Plus className="h-4 w-4" /> },
    { label: 'Nearby NGOs', to: '/donor/nearby-ngos', icon: <MapPin className="h-4 w-4" /> },
    { label: 'Pickup Management', to: '/donor/pickups', icon: <Truck className="h-4 w-4" /> },
    { label: 'Donation History', to: '/donor/history', icon: <History className="h-4 w-4" /> },
    { label: 'Impact Analytics', to: '/donor/analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { label: 'Notifications', to: '/donor/notifications', icon: <Bell className="h-4 w-4" />, badge: unread },
    { label: 'Organization Profile', to: '/donor/profile', icon: <User className="h-4 w-4" /> },
    { label: 'Settings & Support', to: '/donor/settings', icon: <Settings className="h-4 w-4" /> },
  ];
  return (
    <DashboardLayout
      portalTitle="Food Donor Portal"
      items={items}
      notificationsPath="/donor/notifications"
      profilePath="/donor/profile"
    />
  );
};

export const DonorDashboardPage: React.FC = () => {
  const { state, currentUser } = usePlatform();
  const myDonations = useMemo(
    () => state.donations.filter((d) => d.donorId === currentUser?.id),
    [currentUser?.id, state.donations]
  );
  const nonDraft = myDonations.filter((d) => d.status !== 'DRAFT');
  const totalKg = nonDraft.reduce((s, d) => s + d.quantityKg, 0);
  const impact = calculateImpact(totalKg, state.settings);
  const activeCount = myDonations.filter((d) => ['POSTED', 'CLAIMED', 'DELIVERY_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT'].includes(d.status)).length;
  const pendingPickups = myDonations.filter((d) => ['CLAIMED', 'DELIVERY_ASSIGNED'].includes(d.status));
  const completedCount = myDonations.filter((d) => ['DELIVERED', 'DISTRIBUTED'].includes(d.status)).length;

  const monthlyData = [
    { label: 'Sep', value: Math.round(totalKg * 0.45) },
    { label: 'Oct', value: Math.round(totalKg * 0.62) },
    { label: 'Nov', value: Math.round(totalKg * 0.78) },
    { label: 'Dec', value: Math.max(12, totalKg) },
  ];

  return (
    <div>
      <PageHeader
        eyebrow="Donor Operations"
        title={`Welcome, ${currentUser?.organizationName}`}
        description="Track active surplus listings, coordinate verified pickups, and measure your community impact."
        actions={
          <Link to="/donor/create-donation" className={primaryBtnCls}>
            <PackagePlus className="h-4 w-4" /> Create New Donation
          </Link>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Total Donations" value={nonDraft.length} sublabel={`${activeCount} currently active`} icon={<Plus className="h-5 w-5" />} />
        <StatCard label="Food Rescued" value={`${impact.kg} kg`} sublabel={`~${impact.co2SavedKg} kg CO2e est.`} icon={<BarChart3 className="h-5 w-5" />} accent="emerald" />
        <StatCard label="Est. Meals Contributed" value={impact.meals} sublabel={`${state.settings.mealConversionFactor} meals/kg`} icon={<User className="h-5 w-5" />} />
        <StatCard label="Pending Pickups" value={pendingPickups.length} sublabel={`${completedCount} completed`} icon={<Truck className="h-5 w-5" />} accent="warn" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="luxury-card rounded-2xl p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg text-[#FFF1C7]">Monthly Contribution Trend (kg)</h2>
            <span className="text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]">Demo Data</span>
          </div>
          <AreaLineChart data={monthlyData} unit=" kg" />
        </div>

        <div className="luxury-card rounded-2xl p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg text-[#FFF1C7]">Upcoming Pickups</h2>
            <Link to="/donor/pickups" className="text-xs text-[#E5C66A] hover:underline">View all</Link>
          </div>
          <div className="space-y-3">
            {pendingPickups.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#FFF1C7]/60">No pickups awaiting dispatch.</p>
            ) : (
              pendingPickups.slice(0, 4).map((d) => (
                <Link key={d.id} to={`/donor/donations/${d.id}`} className="block rounded-xl border border-[#E5C66A]/18 bg-[#011F12]/65 p-3.5 hover:border-[#E5C66A]/50">
                  <div className="flex items-center justify-between gap-2">
                    <span className="truncate text-xs font-semibold text-[#FFF1C7]">{d.title}</span>
                    <StatusBadge status={d.status} />
                  </div>
                  <div className="mt-2 flex items-center justify-between text-[11px] text-[#FFF1C7]/65">
                    <span>{d.claimedByName || 'Awaiting NGO'}</span>
                    <span className="font-mono text-[#F5D98C]">OTP: {d.pickupOtp}</span>
                  </div>
                </Link>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="mt-6 luxury-card rounded-2xl p-6">
        <div className="mb-4 flex items-center justify-between">
          <h2 className="font-display text-lg text-[#FFF1C7]">Recent Donations</h2>
          <Link to="/donor/donations" className="text-xs text-[#E5C66A] hover:underline">Manage all</Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead>
              <tr className="border-b border-[#E5C66A]/15 text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]/80">
                <th className="py-3">ID & Title</th>
                <th className="py-3">Quantity</th>
                <th className="py-3">Deadline</th>
                <th className="py-3">Urgency</th>
                <th className="py-3">Status</th>
                <th className="py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {myDonations.slice(0, 5).map((d) => (
                <tr key={d.id} className="hover:bg-white/[0.02]">
                  <td className="py-3.5 pr-3">
                    <p className="font-semibold text-[#FFF1C7]">{d.title}</p>
                    <p className="text-[10px] text-[#FFF1C7]/55">{d.id} · {d.category}</p>
                  </td>
                  <td className="py-3.5">{d.quantityKg} kg ({d.estimatedServings} est.)</td>
                  <td className="py-3.5 text-[#FFF1C7]/75">{formatRemainingTime(d.pickupDeadline)}</td>
                  <td className="py-3.5"><UrgencyBadge level={computeUrgency(d)} /></td>
                  <td className="py-3.5"><StatusBadge status={d.status} /></td>
                  <td className="py-3.5 text-right">
                    <Link to={`/donor/donations/${d.id}`} className="text-[#F5D98C] hover:underline">Details</Link>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export const DonorCreateDonationPage: React.FC = () => {
  const { createDonation, currentUser, showToast } = usePlatform();
  const navigate = useNavigate();
  const [previewOpen, setPreviewOpen] = useState(false);

  const [form, setForm] = useState({
    title: '',
    category: 'Prepared Meals' as FoodCategory,
    description: '',
    imageUrl: 'https://images.unsplash.com/photo-1540420773420-3366772f4999?auto=format&fit=crop&w=900&q=80',
    quantity: 12,
    quantityUnit: 'kg' as 'kg' | 'trays' | 'loaves' | 'portions' | 'boxes',
    quantityKg: 12,
    estimatedServings: 34,
    preparedAt: new Date(Date.now() - 3600000).toISOString().slice(0, 16),
    bestBefore: new Date(Date.now() + 6 * 3600000).toISOString().slice(0, 16),
    pickupStart: new Date().toISOString().slice(0, 16),
    pickupDeadline: new Date(Date.now() + 4 * 3600000).toISOString().slice(0, 16),
    donorAddress: currentUser?.address || '',
    storageCondition: 'Hot (>60°C)' as 'Hot (>60°C)' | 'Chilled (0–5°C)' | 'Frozen (<-18°C)' | 'Ambient / Dry',
    temperatureNote: 'Held at 63°C in insulated cabinet',
    allergens: 'None listed',
    dietaryTags: 'Vegetarian, Vegan',
    packagingType: 'Sealed Food-Grade Pans',
    handlingInstructions: 'Keep level during transport; insulated bag recommended.',
    contactPerson: currentUser?.name || '',
  });

  const [checklist, setChecklist] = useState({
    freshlyPreparedOrUnexpired: true,
    properTemperatureMaintained: true,
    cleanSealedPackaging: true,
    allergensLabeled: true,
    noContaminationObserved: true,
  });

  const safetyWarning = checkSafetyChecklistWarnings(checklist, form.storageCondition, form.temperatureNote);

  const submit = (asDraft: boolean) => {
    if (!form.title.trim()) {
      showToast('Please enter a food title.', 'error');
      return;
    }
    const res = createDonation({
      title: form.title,
      category: form.category,
      description: form.description || 'Surplus food prepared cleanly and packed for rescue.',
      imageUrl: form.imageUrl,
      quantity: Number(form.quantity),
      quantityUnit: form.quantityUnit,
      quantityKg: Number(form.quantityKg),
      estimatedServings: Number(form.estimatedServings),
      preparedAt: new Date(form.preparedAt).toISOString(),
      bestBefore: new Date(form.bestBefore).toISOString(),
      pickupStart: new Date(form.pickupStart).toISOString(),
      pickupDeadline: new Date(form.pickupDeadline).toISOString(),
      donorAddress: form.donorAddress,
      storageCondition: form.storageCondition,
      temperatureNote: form.temperatureNote,
      allergens: form.allergens.split(',').map((s) => s.trim()).filter(Boolean),
      dietaryTags: form.dietaryTags.split(',').map((s) => s.trim()).filter(Boolean),
      packagingType: form.packagingType,
      handlingInstructions: form.handlingInstructions,
      contactPerson: form.contactPerson,
      distanceKm: 1.5,
      mapCoords: { x: 25 + Math.round(Math.random() * 45), y: 25 + Math.round(Math.random() * 45) },
      status: asDraft ? 'DRAFT' : 'POSTED',
      safetyChecklist: checklist,
      asDraft,
    });
    if (!res.ok) {
      showToast(res.message, 'error');
      return;
    }
    navigate('/donor/donations');
  };

  return (
    <div>
      <PageHeader
        eyebrow="New Surplus Listing"
        title="Create Food Donation"
        description="Provide complete storage, allergen, and pickup window details. Unchecked safety items are flagged for manual review."
        actions={
          <button type="button" onClick={() => setPreviewOpen(true)} className={secondaryBtnCls}>
            Preview Card
          </button>
        }
      />

      {currentUser?.verificationStatus !== 'VERIFIED' && (
        <div className="mb-6 flex items-start gap-3 rounded-2xl border border-amber-400/45 bg-amber-950/45 p-4 text-xs text-amber-100">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <span>
            Your account is not yet <strong>Verified</strong>. You may save donations as <strong>Drafts</strong>, but publishing active listings requires Admin approval.
          </span>
        </div>
      )}

      <div className="luxury-card space-y-6 rounded-3xl p-6 sm:p-8">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className={labelCls}>Food Title *</label>
            <input value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} placeholder="e.g. Fresh Vegetable Curry & Steamed Rice Trays" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Category</label>
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value as FoodCategory })} className={inputCls}>
              {['Prepared Meals', 'Fresh Vegetables', 'Fruits', 'Bakery Products', 'Dairy Products', 'Packaged Food', 'Event Surplus', 'Other'].map((c) => <option key={c}>{c}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Packaging Type</label>
            <input value={form.packagingType} onChange={(e) => setForm({ ...form, packagingType: e.target.value })} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Food Description</label>
            <textarea rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className={inputCls} placeholder="Describe contents, portion breakdown, and condition..." />
          </div>
          <div>
            <label className={labelCls}>Quantity (Units)</label>
            <div className="flex gap-2">
              <input type="number" min={1} value={form.quantity} onChange={(e) => setForm({ ...form, quantity: Number(e.target.value) })} className={inputCls} />
              <select value={form.quantityUnit} onChange={(e) => setForm({ ...form, quantityUnit: e.target.value as never })} className={`${inputCls} w-32`}>
                {['kg', 'trays', 'loaves', 'portions', 'boxes'].map((u) => <option key={u}>{u}</option>)}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={labelCls}>Total Weight (kg)</label>
              <input type="number" min={1} value={form.quantityKg} onChange={(e) => setForm({ ...form, quantityKg: Number(e.target.value), estimatedServings: Math.round(Number(e.target.value) * 2.8) })} className={inputCls} />
            </div>
            <div>
              <label className={labelCls}>Est. Servings</label>
              <input type="number" min={1} value={form.estimatedServings} onChange={(e) => setForm({ ...form, estimatedServings: Number(e.target.value) })} className={inputCls} />
            </div>
          </div>
          <div>
            <label className={labelCls}>Preparation Date/Time</label>
            <input type="datetime-local" value={form.preparedAt} onChange={(e) => setForm({ ...form, preparedAt: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Best Before / Use By</label>
            <input type="datetime-local" value={form.bestBefore} onChange={(e) => setForm({ ...form, bestBefore: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Pickup Start Window</label>
            <input type="datetime-local" value={form.pickupStart} onChange={(e) => setForm({ ...form, pickupStart: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Pickup Deadline *</label>
            <input type="datetime-local" value={form.pickupDeadline} onChange={(e) => setForm({ ...form, pickupDeadline: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Storage Conditions</label>
            <select value={form.storageCondition} onChange={(e) => setForm({ ...form, storageCondition: e.target.value as never })} className={inputCls}>
              {['Hot (>60°C)', 'Chilled (0–5°C)', 'Frozen (<-18°C)', 'Ambient / Dry'].map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <div>
            <label className={labelCls}>Temperature Log Note</label>
            <input value={form.temperatureNote} onChange={(e) => setForm({ ...form, temperatureNote: e.target.value })} placeholder="e.g. Maintained at 63°C" className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Allergens (comma-separated)</label>
            <input value={form.allergens} onChange={(e) => setForm({ ...form, allergens: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Dietary Classification</label>
            <input value={form.dietaryTags} onChange={(e) => setForm({ ...form, dietaryTags: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Pickup Address</label>
            <input value={form.donorAddress} onChange={(e) => setForm({ ...form, donorAddress: e.target.value })} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>On-Site Contact Person</label>
            <input value={form.contactPerson} onChange={(e) => setForm({ ...form, contactPerson: e.target.value })} className={inputCls} />
          </div>
          <div className="sm:col-span-2">
            <label className={labelCls}>Special Handling Instructions</label>
            <input value={form.handlingInstructions} onChange={(e) => setForm({ ...form, handlingInstructions: e.target.value })} className={inputCls} />
          </div>
        </div>

        {/* Mandatory Food Handling Checklist */}
        <div className="rounded-2xl border border-[#E5C66A]/25 bg-[#011F12]/75 p-5">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-[#E5C66A]">
            Food Handling & Hygiene Declaration
          </p>
          <p className="mb-4 text-[11px] text-[#FFF1C7]/65">
            Note: NourishLoop never automatically certifies food as safe based solely on entered values. Complete every field accurately; missing items are flagged for review.
          </p>
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {[
              ['freshlyPreparedOrUnexpired', 'Freshly prepared / within best-before window'],
              ['properTemperatureMaintained', 'Stored at proper safe holding temperature'],
              ['cleanSealedPackaging', 'Sealed inside clean food-grade containers'],
              ['allergensLabeled', 'Known allergens clearly disclosed'],
              ['noContaminationObserved', 'No visible spoilage or contamination'],
            ].map(([k, lbl]) => (
              <label key={k} className="flex items-start gap-2.5 text-xs text-[#FFF1C7]/85">
                <input
                  type="checkbox"
                  checked={checklist[k as keyof typeof checklist]}
                  onChange={(e) => setChecklist((prev) => ({ ...prev, [k]: e.target.checked }))}
                  className="mt-0.5 accent-[#E5C66A]"
                />
                <span>{lbl}</span>
              </label>
            ))}
          </div>
          {safetyWarning && (
            <div className="mt-4 rounded-xl border border-amber-400/50 bg-amber-500/15 px-3.5 py-2.5 text-[11px] text-amber-200">
              <strong>Review Flag:</strong> {safetyWarning}
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" onClick={() => submit(true)} className={secondaryBtnCls}>Save Draft</button>
          <button type="button" onClick={() => submit(false)} className={primaryBtnCls}>Publish Donation</button>
        </div>
      </div>

      <Modal open={previewOpen} onClose={() => setPreviewOpen(false)} title="Donation Preview" subtitle="How verified NGOs will see your listing">
        <div className="overflow-hidden rounded-2xl border border-[#E5C66A]/25 bg-[#01180E]">
          <img src={form.imageUrl} alt={form.title} className="h-44 w-full object-cover" />
          <div className="p-5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]">{form.category}</span>
              {currentUser?.verificationStatus === 'VERIFIED' && <VerifiedInline />}
            </div>
            <h4 className="mt-1 font-display text-lg text-[#FFF1C7]">{form.title || 'Untitled Donation'}</h4>
            <p className="mt-2 text-xs text-[#FFF1C7]/72">{form.quantityKg} kg · ~{form.estimatedServings} meals · {form.storageCondition}</p>
            <p className="mt-1 text-xs text-[#FFF1C7]/60">Allergens: {form.allergens} · Pickup: {form.donorAddress}</p>
          </div>
        </div>
      </Modal>
    </div>
  );
};

export const DonorDonationsPage: React.FC = () => {
  const { state, currentUser, publishDraft, deleteDraft } = usePlatform();
  const [filter, setFilter] = useState<string>('ALL');
  const mine = state.donations.filter((d) => d.donorId === currentUser?.id);
  const filtered = filter === 'ALL' ? mine : mine.filter((d) => d.status === filter);
  const tabs = ['ALL', 'DRAFT', 'POSTED', 'CLAIMED', 'DELIVERY_ASSIGNED', 'PICKED_UP', 'DELIVERED', 'DISTRIBUTED', 'CANCELLED', 'EXPIRED'];

  return (
    <div>
      <PageHeader
        eyebrow="Listing Control"
        title="My Donations"
        actions={<Link to="/donor/create-donation" className={primaryBtnCls}><Plus className="h-4 w-4" /> New Listing</Link>}
      />

      <div className="mb-5 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setFilter(t)}
            className={`rounded-full px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.14em] transition-colors ${
              filter === t ? 'bg-[#E5C66A] text-[#011F12]' : 'border border-[#E5C66A]/25 text-[#FFF1C7]/72 hover:border-[#F5D98C]'
            }`}
          >
            {t.replace(/_/g, ' ')}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <EmptyState icon={<PackagePlus className="h-6 w-6" />} title="No donations in this filter" description="Create a new surplus listing or switch filters above." />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((d) => (
            <div key={d.id} className="luxury-card flex flex-col overflow-hidden rounded-2xl">
              <img src={d.imageUrl} alt={d.title} className="h-36 w-full object-cover" />
              <div className="flex flex-1 flex-col p-5">
                <div className="flex items-center justify-between gap-2">
                  <StatusBadge status={d.status} />
                  <UrgencyBadge level={computeUrgency(d)} />
                </div>
                <h3 className="mt-3 font-display text-base text-[#FFF1C7]">{d.title}</h3>
                <p className="mt-1 text-xs text-[#FFF1C7]/68">{d.quantityKg} kg · ~{d.estimatedServings} meals · {d.id}</p>
                {d.safetyFlag && (
                  <p className="mt-2 rounded-lg border border-amber-400/40 bg-amber-500/12 px-2.5 py-1 text-[10px] text-amber-200">{d.safetyFlag}</p>
                )}
                <div className="mt-auto flex flex-wrap items-center gap-2 pt-5">
                  <Link to={`/donor/donations/${d.id}`} className={secondaryBtnCls}>View Details</Link>
                  {d.status === 'DRAFT' && (
                    <>
                      <button type="button" onClick={() => publishDraft(d.id)} className={primaryBtnCls}>Publish</button>
                      <button type="button" onClick={() => deleteDraft(d.id)} className={dangerBtnCls} aria-label="Delete draft">
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const DonorDonationDetailPage: React.FC = () => {
  const { id } = useParams();
  const { state, cancelDonation } = usePlatform();
  const [reason, setReason] = useState('');
  const donation = state.donations.find((d) => d.id === id);

  if (!donation) return <EmptyState icon={<Clock className="h-6 w-6" />} title="Donation not found" description="Return to My Donations to pick a listing." />;

  return (
    <div>
      <PageHeader
        eyebrow={`Donation ${donation.id}`}
        title={donation.title}
        description={`${donation.category} · ${donation.quantityKg} kg · Est. ${donation.estimatedServings} meals`}
        actions={
          <>
            <StatusBadge status={donation.status} />
            <UrgencyBadge level={computeUrgency(donation)} />
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="luxury-card rounded-2xl p-6 lg:col-span-8">
          <h3 className="mb-4 font-display text-lg text-[#FFF1C7]">Lifecycle Timeline</h3>
          <StatusTimeline status={donation.status} events={donation.timeline} />
        </div>

        <div className="space-y-4 lg:col-span-4">
          <div className="luxury-card rounded-2xl p-5 text-xs">
            <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E5C66A]">Pickup & OTP</p>
            <p className="mt-2 text-[#FFF1C7]/80">NGO: <strong>{donation.claimedByName || 'Not claimed yet'}</strong></p>
            <p className="mt-1 text-[#FFF1C7]/80">Courier: <strong>{donation.deliveryPartnerName || 'Awaiting courier'}</strong></p>
            <div className="mt-3 rounded-xl border border-[#E5C66A]/35 bg-[#02422A]/50 p-3 text-center">
              <p className="text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]">Pickup OTP</p>
              <p className="mt-1 font-mono text-2xl font-bold tracking-[0.28em] text-[#FFF1C7]">{donation.pickupOtp}</p>
            </div>
            <p className="mt-3 text-[#FFF1C7]/65">Deadline: {formatDateTime(donation.pickupDeadline)}</p>
            <p className="mt-1 text-[#FFF1C7]/65">Storage: {donation.storageCondition} {donation.temperatureNote && `(${donation.temperatureNote})`}</p>
          </div>

          {['POSTED', 'CLAIMED', 'DELIVERY_ASSIGNED'].includes(donation.status) && (
            <div className="luxury-card rounded-2xl p-5">
              <label className={labelCls}>Cancel Listing (propagates to NGO & Courier)</label>
              <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Cancellation reason..." className={inputCls} />
              <button type="button" onClick={() => cancelDonation(donation.id, reason)} className={`${dangerBtnCls} mt-3 w-full`}>
                Cancel Donation
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const DonorPickupsPage: React.FC = () => {
  const { state, currentUser } = usePlatform();
  const list = state.donations.filter((d) => d.donorId === currentUser?.id && ['CLAIMED', 'DELIVERY_ASSIGNED', 'PICKED_UP', 'IN_TRANSIT', 'DELIVERED'].includes(d.status));
  return (
    <div>
      <PageHeader eyebrow="Logistics Handoff" title="Pickup Management" description="Share the Pickup OTP only when the verified courier arrives at your kitchen." />
      {list.length === 0 ? (
        <EmptyState icon={<Truck className="h-6 w-6" />} title="No active pickups" description="Once an NGO claims your listing, pickup OTPs and delivery partner details will appear here." />
      ) : (
        <div className="space-y-4">
          {list.map((d) => (
            <div key={d.id} className="luxury-card flex flex-col justify-between gap-4 rounded-2xl p-5 md:flex-row md:items-center">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs text-[#E5C66A]">{d.id}</span>
                  <StatusBadge status={d.status} />
                </div>
                <h3 className="mt-1.5 font-display text-lg text-[#FFF1C7]">{d.title}</h3>
                <p className="mt-1 text-xs text-[#FFF1C7]/70">
                  NGO: {d.claimedByName || 'Pending'} · Partner: {d.deliveryPartnerName || 'Awaiting courier acceptance'} · Window ends {formatDateTime(d.pickupDeadline)}
                </p>
              </div>
              <div className="flex items-center gap-4">
                <div className="rounded-xl border border-[#E5C66A]/35 bg-[#02422A]/50 px-4 py-2 text-center">
                  <p className="text-[9px] uppercase tracking-[0.16em] text-[#E5C66A]">Pickup OTP</p>
                  <p className="font-mono text-lg font-bold tracking-[0.2em] text-[#FFF1C7]">{d.pickupOtp}</p>
                </div>
                <Link to={`/donor/donations/${d.id}`} className={secondaryBtnCls}>Track</Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

export const DonorHistoryPage: React.FC = () => {
  const { state, currentUser } = usePlatform();
  const list = state.donations.filter((d) => d.donorId === currentUser?.id && ['DELIVERED', 'DISTRIBUTED', 'CANCELLED', 'EXPIRED'].includes(d.status));
  const downloadCsv = () => {
    const rows = ['ID,Title,Category,Kg,Servings,Status,Created', ...list.map((d) => `${d.id},"${d.title}",${d.category},${d.quantityKg},${d.estimatedServings},${d.status},${formatDate(d.createdAt)}`)].join('\n');
    downloadTextFile('donor-history-demo.csv', rows);
  };
  return (
    <div>
      <PageHeader eyebrow="Records" title="Donation History" actions={<button type="button" onClick={downloadCsv} className={secondaryBtnCls}><Download className="h-3.5 w-3.5" /> Download CSV</button>} />
      <div className="luxury-card overflow-x-auto rounded-2xl p-5">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5C66A]/15 text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]/80">
              <th className="py-3">ID</th><th className="py-3">Title</th><th className="py-3">Qty</th><th className="py-3">Partner NGO</th><th className="py-3">Date</th><th className="py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {list.map((d) => (
              <tr key={d.id}>
                <td className="py-3 font-mono text-[#E5C66A]">{d.id}</td>
                <td className="py-3 text-[#FFF1C7]">{d.title}</td>
                <td className="py-3">{d.quantityKg} kg</td>
                <td className="py-3">{d.claimedByName || '—'}</td>
                <td className="py-3">{formatDate(d.createdAt)}</td>
                <td className="py-3"><StatusBadge status={d.status} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const DonorAnalyticsPage: React.FC = () => {
  const { state, currentUser } = usePlatform();
  const mine = state.donations.filter((d) => d.donorId === currentUser?.id && d.status !== 'DRAFT');
  const totalKg = mine.reduce((s, d) => s + d.quantityKg, 0);
  const impact = calculateImpact(totalKg, state.settings);

  const byCat = Object.entries(
    mine.reduce<Record<string, number>>((acc, d) => {
      acc[d.category] = (acc[d.category] || 0) + d.quantityKg;
      return acc;
    }, {})
  ).map(([label, value]) => ({ label, value }));

  const exportReceipt = () => {
    const content = `NourishLoop Impact Receipt\nDonor: ${currentUser?.organizationName}\nTotal Rescued: ${impact.kg} kg\nEstimated Meals: ${impact.meals}\nEstimated CO2e Diverted: ${impact.co2SavedKg} kg\n`;
    downloadTextFile('nourishloop-donor-receipt-demo.txt', content, 'text/plain;charset=utf-8;');
  };

  return (
    <div>
      <PageHeader
        eyebrow="Sustainability Telemetry"
        title="Impact Analytics"
        description="Impact calculated from your rescued donations."
        actions={<button type="button" onClick={exportReceipt} className={primaryBtnCls}><Download className="h-4 w-4" /> Download Demo Receipt</button>}
      />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total Rescued" value={`${impact.kg} kg`} icon={<BarChart3 className="h-5 w-5" />} />
        <StatCard label="Est. Meals Provided" value={impact.meals} icon={<User className="h-5 w-5" />} accent="emerald" />
        <StatCard label="CO2e Diverted (Est.)" value={`${impact.co2SavedKg} kg`} icon={<Clock className="h-5 w-5" />} />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="luxury-card rounded-2xl p-6">
          <h3 className="mb-4 font-display text-lg text-[#FFF1C7]">Donation Category Mix (kg)</h3>
          <BarDistributionChart data={byCat.length ? byCat : [{ label: 'No data yet', value: 0 }]} unit=" kg" />
        </div>
        <div className="luxury-card rounded-2xl p-6">
          <h3 className="mb-4 font-display text-lg text-[#FFF1C7]">Contribution Trajectory (kg)</h3>
          <AreaLineChart data={[{ label: 'W1', value: Math.round(totalKg * 0.2) }, { label: 'W2', value: Math.round(totalKg * 0.45) }, { label: 'W3', value: Math.round(totalKg * 0.72) }, { label: 'W4', value: Math.max(10, totalKg) }]} unit=" kg" />
        </div>
      </div>
    </div>
  );
};

export const DonorProfilePage: React.FC = () => {
  const { currentUser, updateProfile, resubmitDocuments } = usePlatform();
  const donor = currentUser as DonorProfile;
  const [phone, setPhone] = useState(donor?.phone || '');
  const [hours, setHours] = useState(donor?.operatingHours || '');
  const [docName, setDocName] = useState('updated-fssai-demo.pdf');

  if (!donor) return null;
  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Organization Identity"
        title={donor.organizationName}
        description={`${donor.organizationType} · ${donor.city}, ${donor.state}`}
        actions={<VerificationBadge status={donor.verificationStatus} />}
      />

      {donor.rejectionReason && (
        <div className="rounded-2xl border border-amber-400/55 bg-amber-950/45 p-4 text-xs text-amber-100">
          <strong>Action Needed:</strong> {donor.rejectionReason}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="luxury-card space-y-4 rounded-2xl p-6 lg:col-span-6">
          <h3 className="font-display text-lg text-[#FFF1C7]">Business Profile</h3>
          <div>
            <label className={labelCls}>Phone</label>
            <input value={phone} onChange={(e) => setPhone(e.target.value)} className={inputCls} />
          </div>
          <div>
            <label className={labelCls}>Operating Hours</label>
            <input value={hours} onChange={(e) => setHours(e.target.value)} className={inputCls} />
          </div>
          <p className="text-xs text-[#FFF1C7]/70">FSSAI Ref (masked): <span className="font-mono text-[#F5D98C]">{donor.fssaiNumberMasked || 'Not provided'}</span></p>
          <button type="button" onClick={() => updateProfile(donor.id, { phone, operatingHours: hours })} className={primaryBtnCls}>Save Changes</button>
        </div>

        <div className="luxury-card space-y-4 rounded-2xl p-6 lg:col-span-6">
          <h3 className="font-display text-lg text-[#FFF1C7]">Verification Documents</h3>
          <div className="space-y-2.5">
            {donor.documents.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#011F12]/65 p-3 text-xs">
                <div>
                  <p className="font-semibold text-[#FFF1C7]">{doc.label}</p>
                  <p className="text-[10px] text-[#FFF1C7]/55">{doc.maskedRef} · {doc.fileName}</p>
                </div>
                <span className="rounded-full border border-[#E5C66A]/35 px-2.5 py-0.5 text-[10px] text-[#F5D98C]">{doc.status}</span>
              </div>
            ))}
          </div>
          <div className="flex gap-2 pt-2">
            <input value={docName} onChange={(e) => setDocName(e.target.value)} className={inputCls} placeholder="updated-document.pdf" />
            <button type="button" onClick={() => resubmitDocuments(donor.id, [{ label: 'Updated Compliance Document', category: 'Food Safety', maskedRef: 'FSSAI-****-RENEW', fileName: docName }])} className={secondaryBtnCls}>
              Resubmit
            </button>
          </div>
        </div>
      </div>

      <div>
        <h3 className="mb-4 font-display text-lg text-[#FFF1C7]">Achievements</h3>
        <AchievementsPanel />
      </div>
    </div>
  );
};

export const DonorSettingsPage: React.FC = () => (
  <div className="space-y-6">
    <PageHeader eyebrow="Workspace" title="Settings, Messaging & Support" />
    <MessagingPanel />
    <SupportPanel />
  </div>
);
