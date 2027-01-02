import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  ClipboardCheck,
  Download,
  Eye,
  FileSearch,
  Flag,
  HeartHandshake,
  LayoutDashboard,
  Lock,
  MapPin,
  ScrollText,
  Search,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Truck,
  Users,
} from 'lucide-react';
import { DashboardLayout, type SidebarItem } from '../../layouts/DashboardLayout';
import { usePlatform } from '../../contexts/PlatformContext';
import type { DocumentStatus, PlatformUser, UserRole, VerificationDocument, VerificationStatus } from '../../types/platform';
import {
  VERIFICATION_LABELS,
  calculateImpact,
  computeUrgency,
  downloadTextFile,
  formatDateTime,
} from '../../utils/helpers';
import {
  Modal,
  PageHeader,
  StatCard,
  StatusBadge,
  UrgencyBadge,
  VerificationBadge,
  dangerBtnCls,
  inputCls,
  labelCls,
  primaryBtnCls,
  secondaryBtnCls,
} from '../../components/common/UI';
import { AreaLineChart, BarDistributionChart } from '../../components/common/Charts';
import { RouteMapPreview } from '../../components/common/RouteMapPreview';
import { MessagingPanel, SupportPanel } from '../../components/common/SharedPanels';

export const AdminLayout: React.FC = () => {
  const { state } = usePlatform();
  const pendingVer = state.users.filter(
    (u) => u.role !== 'admin' && ['PENDING_VERIFICATION', 'UNDER_REVIEW', 'ADDITIONAL_DOCS_REQUIRED'].includes(u.verificationStatus)
  ).length;
  const openComplaints = state.complaints.filter((c) => c.status === 'OPEN' || c.status === 'INVESTIGATING').length;

  const items: SidebarItem[] = [
    { label: 'Overview', to: '/admin/dashboard', icon: <LayoutDashboard className="h-4 w-4" /> },
    { label: 'Verification Centre', to: '/admin/verifications', icon: <ShieldCheck className="h-4 w-4" />, badge: pendingVer },
    { label: 'Operations Map', to: '/admin/map', icon: <MapPin className="h-4 w-4" /> },
    { label: 'All Users', to: '/admin/users', icon: <Users className="h-4 w-4" /> },
    { label: 'Donors', to: '/admin/donors', icon: <Building2 className="h-4 w-4" /> },
    { label: 'NGOs & Trusts', to: '/admin/receivers', icon: <HeartHandshake className="h-4 w-4" /> },
    { label: 'Delivery Partners', to: '/admin/delivery-partners', icon: <Truck className="h-4 w-4" /> },
    { label: 'Donations', to: '/admin/donations', icon: <ClipboardCheck className="h-4 w-4" /> },
    { label: 'Deliveries', to: '/admin/deliveries', icon: <Truck className="h-4 w-4" /> },
    { label: 'Claims', to: '/admin/claims', icon: <ClipboardCheck className="h-4 w-4" /> },
    { label: 'Complaints', to: '/admin/complaints', icon: <AlertTriangle className="h-4 w-4" />, badge: openComplaints },
    { label: 'Analytics', to: '/admin/analytics', icon: <BarChart3 className="h-4 w-4" /> },
    { label: 'Reports', to: '/admin/reports', icon: <Download className="h-4 w-4" /> },
    { label: 'Audit Logs', to: '/admin/audit-logs', icon: <ScrollText className="h-4 w-4" /> },
    { label: 'Settings', to: '/admin/settings', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <DashboardLayout
      portalTitle="Admin & Trust Operations"
      items={items}
      notificationsPath="/admin/verifications"
      profilePath="/admin/settings"
    />
  );
};

export const AdminDashboardPage: React.FC = () => {
  const { state } = usePlatform();
  const donors = state.users.filter((u) => u.role === 'donor');
  const receivers = state.users.filter((u) => u.role === 'receiver');
  const couriers = state.users.filter((u) => u.role === 'delivery');
  const totalKg = state.donations.filter((d) => d.status !== 'DRAFT').reduce((s, d) => s + d.quantityKg, 0);
  const impact = calculateImpact(totalKg, state.settings);
  const pendingVer = state.users.filter((u) => u.role !== 'admin' && ['PENDING_VERIFICATION', 'UNDER_REVIEW', 'ADDITIONAL_DOCS_REQUIRED'].includes(u.verificationStatus));
  const urgentUnclaimed = state.donations.filter((d) => d.status === 'POSTED' && ['URGENT', 'CRITICAL'].includes(computeUrgency(d)));

  return (
    <div>
      <PageHeader
        eyebrow="Operations Command"
        title="Platform Overview"
        description="Real-time governance across donors, NGOs, delivery partners, food safety checks, and verification queues."
        actions={<Link to="/admin/verifications" className={primaryBtnCls}><ShieldCheck className="h-4 w-4" /> Open Verification Centre</Link>}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Registered Users" value={state.users.length} sublabel={`${donors.length} donors · ${receivers.length} NGOs · ${couriers.length} couriers`} icon={<Users className="h-5 w-5" />} />
        <StatCard label="Food Rescued" value={`${impact.kg} kg`} sublabel={`~${impact.meals} est. meals`} icon={<BarChart3 className="h-5 w-5" />} accent="emerald" />
        <StatCard label="Pending Verifications" value={pendingVer.length} sublabel="Action required in Trust Centre" icon={<ShieldAlert className="h-5 w-5" />} accent="warn" />
        <StatCard label="Urgent Unclaimed" value={urgentUnclaimed.length} sublabel="Closing soon" icon={<AlertTriangle className="h-5 w-5" />} accent="danger" />
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="luxury-card rounded-2xl p-6 lg:col-span-7">
          <h2 className="mb-4 font-display text-lg text-[#FFF1C7]">Monthly Rescue Volume (kg · Demo)</h2>
          <AreaLineChart data={[{ label: 'Sep', value: Math.round(totalKg * 0.5) }, { label: 'Oct', value: Math.round(totalKg * 0.68) }, { label: 'Nov', value: Math.round(totalKg * 0.85) }, { label: 'Dec', value: totalKg }]} unit=" kg" />
        </div>
        <div className="luxury-card rounded-2xl p-6 lg:col-span-5">
          <h2 className="mb-4 font-display text-lg text-[#FFF1C7]">User Distribution by Role</h2>
          <BarDistributionChart data={[
            { label: 'Food Donors', value: donors.length, color: '#E5C66A' },
            { label: 'NGOs & Trusts', value: receivers.length, color: '#47884C' },
            { label: 'Delivery Partners', value: couriers.length, color: '#F5D98C' },
          ]} />
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="luxury-card rounded-2xl p-6">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-display text-lg text-[#FFF1C7]">Verification Queue</h2>
            <Link to="/admin/verifications" className="text-xs text-[#E5C66A] hover:underline">Review All</Link>
          </div>
          <div className="space-y-2.5">
            {pendingVer.map((u) => (
              <div key={u.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#011F12]/70 p-3.5 text-xs">
                <div>
                  <p className="font-semibold text-[#FFF1C7]">{u.organizationName}</p>
                  <p className="text-[10px] uppercase text-[#FFF1C7]/55">{u.role} · {u.city}</p>
                </div>
                <VerificationBadge status={u.verificationStatus} />
              </div>
            ))}
          </div>
        </div>

        <div className="luxury-card rounded-2xl p-6">
          <h2 className="mb-4 font-display text-lg text-[#FFF1C7]">Security & Audit Highlights</h2>
          <div className="space-y-2.5">
            {state.auditLogs.slice(0, 5).map((log) => (
              <div key={log.id} className="rounded-xl border border-white/10 bg-[#011F12]/70 p-3 text-xs">
                <div className="flex justify-between gap-2">
                  <span className="font-mono text-[#E5C66A]">{log.action}</span>
                  <span className="text-[10px] text-[#FFF1C7]/50">{formatDateTime(log.timestamp)}</span>
                </div>
                <p className="mt-1 text-[#FFF1C7]/78">{log.target} — {log.details}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

// TRUST & SAFETY VERIFICATION CENTRE
export const AdminVerificationsPage: React.FC = () => {
  const { state, updateUserVerification, updateDocumentStatus, showToast } = usePlatform();
  const [roleFilter, setRoleFilter] = useState<'ALL' | UserRole>('ALL');
  const [statusFilter, setStatusFilter] = useState<'ALL' | VerificationStatus>('ALL');
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [previewDoc, setPreviewDoc] = useState<VerificationDocument | null>(null);
  const [adminNote, setAdminNote] = useState('');
  const [reason, setReason] = useState('');

  const applicants = state.users.filter((u) => u.role !== 'admin');
  const filtered = applicants
    .filter((u) => roleFilter === 'ALL' || u.role === roleFilter)
    .filter((u) => statusFilter === 'ALL' || u.verificationStatus === statusFilter);

  const selectedUser = applicants.find((u) => u.id === selectedUserId) || filtered[0] || null;
  const duplicateAlerts = applicants.filter((u) => u.suspiciousActivityFlag || u.documents.some((d) => d.duplicateFlag));
  const expiringDocs = applicants.flatMap((u) =>
    u.documents
      .filter((d) => d.expiresAt && new Date(d.expiresAt).getTime() - Date.now() < 35 * 86400000)
      .map((d) => ({ org: u.organizationName, doc: d }))
  );

  const applyAction = (status: VerificationStatus) => {
    if (!selectedUser) return;
    const res = updateUserVerification(selectedUser.id, status, adminNote, reason);
    if (!res.ok) return showToast(res.message, 'error');
    setAdminNote('');
    setReason('');
  };

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow="Trust & Safety Verification Centre"
        title="Partner Verification & Compliance"
        description="Verify Donors (FSSAI & Business Reg), NGOs (Darpan & Trust Cert), and Delivery Partners (ID, Licence, RC & Insurance)."
      />

      {/* Smart Security Alerts */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-amber-400/45 bg-amber-950/35 p-4 text-xs">
          <p className="flex items-center gap-2 font-semibold uppercase tracking-[0.14em] text-amber-200">
            <ShieldAlert className="h-4 w-4" /> Duplicate / Activity Alerts ({duplicateAlerts.length})
          </p>
          <ul className="mt-2 space-y-1 text-amber-100/85">
            {duplicateAlerts.map((u) => (
              <li key={u.id}>• <strong>{u.organizationName}:</strong> {u.suspiciousActivityFlag || 'Flagged document match'}</li>
            ))}
          </ul>
        </div>
        <div className="rounded-2xl border border-sky-400/40 bg-sky-950/30 p-4 text-xs">
          <p className="flex items-center gap-2 font-semibold uppercase tracking-[0.14em] text-sky-200">
            <AlertTriangle className="h-4 w-4" /> Document Expiry Reminders ({expiringDocs.length})
          </p>
          <ul className="mt-2 space-y-1 text-sky-100/85">
            {expiringDocs.map(({ org, doc }) => (
              <li key={doc.id}>• <strong>{org}</strong> — {doc.label} ({doc.expiresAt ? formatDateTime(doc.expiresAt) : 'Soon'})</li>
            ))}
          </ul>
        </div>
      </div>

      {/* Filters */}
      <div className="luxury-card flex flex-wrap gap-3 rounded-2xl p-4">
        <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value as never)} className={`${inputCls} w-44`}>
          <option value="ALL">All Roles</option>
          <option value="donor">Donors</option>
          <option value="receiver">NGOs / Trusts</option>
          <option value="delivery">Delivery Partners</option>
        </select>
        <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as never)} className={`${inputCls} w-56`}>
          <option value="ALL">All 8 Statuses</option>
          {(Object.keys(VERIFICATION_LABELS) as VerificationStatus[]).map((s) => (
            <option key={s} value={s}>{VERIFICATION_LABELS[s]}</option>
          ))}
        </select>
      </div>

      {/* Queue + Inspector */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-2.5 lg:col-span-5">
          {filtered.map((u) => (
            <button
              key={u.id}
              type="button"
              onClick={() => setSelectedUserId(u.id)}
              className={`w-full rounded-2xl border p-4 text-left transition-all ${
                selectedUser?.id === u.id
                  ? 'border-[#E5C66A]/65 bg-[#02422A]/70'
                  : 'border-white/10 bg-[#011F12]/70 hover:border-[#E5C66A]/35'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="font-semibold text-[#FFF1C7]">{u.organizationName}</p>
                <VerificationBadge status={u.verificationStatus} />
              </div>
              <p className="mt-1 text-[11px] text-[#FFF1C7]/62">
                {u.role.toUpperCase()} · {u.name} · {u.documents.length} doc(s)
                {u.suspiciousActivityFlag && <span className="ml-2 text-amber-300">⚠ Flagged</span>}
              </p>
            </button>
          ))}
        </div>

        <div className="lg:col-span-7">
          {selectedUser ? (
            <div className="luxury-card space-y-6 rounded-3xl p-6">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E5C66A]/15 pb-4">
                <div>
                  <p className="text-[10px] font-semibold uppercase tracking-[0.2em] text-[#E5C66A]">{selectedUser.role} Applicant · {selectedUser.id}</p>
                  <h3 className="mt-1 font-display text-2xl text-[#FFF1C7]">{selectedUser.organizationName}</h3>
                  <p className="text-xs text-[#FFF1C7]/70">{selectedUser.name} · {selectedUser.email} · {selectedUser.phone}</p>
                  <p className="mt-1 text-xs text-[#FFF1C7]/60">{selectedUser.address}, {selectedUser.city}, {selectedUser.state} {selectedUser.pinCode}</p>
                </div>
                <VerificationBadge status={selectedUser.verificationStatus} />
              </div>

              {/* Documents list with secure preview */}
              <div>
                <p className="mb-2.5 flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E5C66A]">
                  <Lock className="h-3.5 w-3.5" /> Restricted Documents (Masked Demo References)
                </p>
                <div className="space-y-2.5">
                  {selectedUser.documents.map((doc) => (
                    <div key={doc.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/10 bg-[#011F12]/70 p-3.5 text-xs">
                      <div>
                        <p className="font-semibold text-[#FFF1C7]">
                          {doc.label}{' '}
                          {doc.duplicateFlag && <span className="ml-1 rounded bg-amber-500/20 px-1.5 py-0.5 text-[9px] text-amber-200">DUPLICATE REF</span>}
                        </p>
                        <p className="text-[10px] text-[#FFF1C7]/55">{doc.maskedRef} · {doc.fileName} · {doc.status}</p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <button type="button" onClick={() => setPreviewDoc(doc)} className={secondaryBtnCls}><Eye className="h-3 w-3" /> Preview</button>
                        <select
                          value={doc.status}
                          onChange={(e) => updateDocumentStatus(selectedUser.id, doc.id, e.target.value as DocumentStatus)}
                          className="rounded-full border border-[#E5C66A]/35 bg-[#011F12] px-2.5 py-1 text-[10px] text-[#F5D98C]"
                        >
                          {['PENDING', 'VERIFIED', 'REJECTED', 'EXPIRED', 'REUPLOAD_REQUIRED'].map((s) => <option key={s}>{s}</option>)}
                        </select>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Action controls */}
              <div className="space-y-3 rounded-2xl border border-[#E5C66A]/22 bg-[#01180E]/80 p-4">
                <div>
                  <label className={labelCls}>Internal Admin Notes</label>
                  <input value={adminNote} onChange={(e) => setAdminNote(e.target.value)} placeholder="Internal review note..." className={inputCls} />
                </div>
                <div>
                  <label className={labelCls}>Rejection / Re-upload / Suspension Reason (Mandatory for adverse actions)</label>
                  <input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Clear actionable reason for applicant..." className={inputCls} />
                </div>
                <div className="flex flex-wrap gap-2 pt-1">
                  <button type="button" onClick={() => applyAction('VERIFIED')} className={primaryBtnCls}>Approve (Verify)</button>
                  <button type="button" onClick={() => applyAction('UNDER_REVIEW')} className={secondaryBtnCls}>Mark Under Review</button>
                  <button type="button" onClick={() => applyAction('ADDITIONAL_DOCS_REQUIRED')} className={secondaryBtnCls}>Request Docs</button>
                  <button type="button" onClick={() => applyAction('VERIFICATION_EXPIRED')} className={secondaryBtnCls}>Mark Expired</button>
                  <button type="button" onClick={() => applyAction('REJECTED')} className={dangerBtnCls}>Reject</button>
                  <button type="button" onClick={() => applyAction('SUSPENDED')} className={dangerBtnCls}>Suspend</button>
                </div>
              </div>

              {/* History timeline */}
              <div>
                <p className="mb-2 text-[10px] font-semibold uppercase tracking-[0.18em] text-[#E5C66A]">Verification History</p>
                <div className="space-y-2 border-l border-[#E5C66A]/25 pl-4 text-xs">
                  {selectedUser.verificationHistory.map((h) => (
                    <div key={h.id}>
                      <p className="text-[#F5D98C]">{h.fromStatus} → <strong>{h.toStatus}</strong> <span className="text-[10px] text-[#FFF1C7]/50">· {formatDateTime(h.timestamp)}</span></p>
                      <p className="text-[#FFF1C7]/72">{h.note} ({h.actor})</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      {/* Secure Document Preview Modal */}
      <Modal open={Boolean(previewDoc)} onClose={() => setPreviewDoc(null)} title={previewDoc?.label || 'Document Preview'} subtitle="Restricted Access · Encrypted Storage Placeholder">
        {previewDoc && (
          <div className="space-y-4">
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[#E5C66A]/45 bg-[#01180E] p-10 text-center">
              <FileSearch className="h-12 w-12 text-[#E5C66A]" />
              <p className="mt-3 font-display text-lg text-[#FFF1C7]">{previewDoc.fileName}</p>
              <p className="mt-1 font-mono text-xs text-[#F5D98C]">Masked Ref: {previewDoc.maskedRef}</p>
              <p className="mt-3 max-w-sm text-[11px] text-[#FFF1C7]/60">
                WATERMARKED DEMO PREVIEW — In production, short-lived signed URLs from encrypted private object storage would render here under RBAC authorization.
              </p>
            </div>
            <p className="text-xs text-[#FFF1C7]/72">Status: <strong>{previewDoc.status}</strong> {previewDoc.notes && `· ${previewDoc.notes}`}</p>
          </div>
        )}
      </Modal>
    </div>
  );
};

// Reusable Role Directory for users / donors / receivers / delivery-partners
export const AdminUserDirectoryPage: React.FC<{ roleFilter?: UserRole; title: string }> = ({ roleFilter, title }) => {
  const { state, updateUserVerification, showToast } = usePlatform();
  const [query, setQuery] = useState('');
  const [roleSel, setRoleSel] = useState<string>(roleFilter || 'ALL');
  const users = useMemo(() => {
    const q = query.trim().toLowerCase();
    return state.users
      .filter((u) => (roleFilter ? u.role === roleFilter : roleSel === 'ALL' || u.role === roleSel))
      .filter((u) => !q || u.organizationName.toLowerCase().includes(q) || u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q));
  }, [query, roleFilter, roleSel, state.users]);

  const toggleSuspend = (u: PlatformUser) => {
    const next: VerificationStatus = u.verificationStatus === 'SUSPENDED' ? 'VERIFIED' : 'SUSPENDED';
    const res = updateUserVerification(
      u.id,
      next,
      next === 'SUSPENDED' ? 'Suspended from user directory.' : 'Reactivated by admin.',
      next === 'SUSPENDED' ? 'Suspended pending compliance review.' : undefined
    );
    if (!res.ok) showToast(res.message, 'error');
  };

  return (
    <div>
      <PageHeader eyebrow="Directory" title={title} description="Search accounts, review verification badges, and suspend or reactivate operational access." />
      <div className="luxury-card mb-5 flex flex-wrap gap-3 rounded-2xl p-4">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#E5C66A]/70" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search name, org, or email..." className={`${inputCls} pl-9`} />
        </div>
        {!roleFilter && (
          <select value={roleSel} onChange={(e) => setRoleSel(e.target.value)} className={`${inputCls} w-44`}>
            <option value="ALL">All Roles</option>
            <option value="donor">Donors</option>
            <option value="receiver">NGOs</option>
            <option value="delivery">Delivery</option>
            <option value="admin">Admins</option>
          </select>
        )}
      </div>

      <div className="luxury-card overflow-x-auto rounded-2xl p-5">
        <table className="w-full min-w-[720px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5C66A]/15 text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]/80">
              <th className="py-3">Organization / Name</th><th className="py-3">Role</th><th className="py-3">City</th><th className="py-3">Status</th><th className="py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {users.map((u) => (
              <tr key={u.id}>
                <td className="py-3.5"><p className="font-semibold text-[#FFF1C7]">{u.organizationName}</p><p className="text-[10px] text-[#FFF1C7]/55">{u.name} · {u.email}</p></td>
                <td className="py-3.5 uppercase text-[#E5C66A]">{u.role}</td>
                <td className="py-3.5">{u.city}</td>
                <td className="py-3.5"><VerificationBadge status={u.verificationStatus} /></td>
                <td className="py-3.5 text-right">
                  {u.role !== 'admin' && (
                    <button type="button" onClick={() => toggleSuspend(u)} className={u.verificationStatus === 'SUSPENDED' ? secondaryBtnCls : dangerBtnCls}>
                      {u.verificationStatus === 'SUSPENDED' ? 'Reactivate' : 'Suspend'}
                    </button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminDonationsPage: React.FC = () => {
  const { state, flagDonation } = usePlatform();
  return (
    <div>
      <PageHeader eyebrow="Marketplace Oversight" title="All Donations" description="Monitor deadlines, expired items, safety checklist warnings, and flagged listings." />
      <div className="luxury-card overflow-x-auto rounded-2xl p-5">
        <table className="w-full min-w-[780px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5C66A]/15 text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]/80">
              <th className="py-3">ID & Title</th><th className="py-3">Donor</th><th className="py-3">Qty</th><th className="py-3">Urgency</th><th className="py-3">Status</th><th className="py-3 text-right">Safety Flag</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {state.donations.map((d) => (
              <tr key={d.id}>
                <td className="py-3.5"><p className="font-semibold text-[#FFF1C7]">{d.title}</p><p className="text-[10px] text-[#FFF1C7]/55">{d.id} · {d.category}</p>{d.safetyFlag && <p className="text-[10px] text-amber-300">⚠ {d.safetyFlag}</p>}</td>
                <td className="py-3.5">{d.donorName}</td>
                <td className="py-3.5">{d.quantityKg} kg</td>
                <td className="py-3.5"><UrgencyBadge level={computeUrgency(d)} /></td>
                <td className="py-3.5"><StatusBadge status={d.status} /></td>
                <td className="py-3.5 text-right">
                  <button
                    type="button"
                    onClick={() => flagDonation(d.id, !d.flaggedByAdmin, d.flaggedByAdmin ? '' : 'Flagged for manual food safety review')}
                    className={d.flaggedByAdmin ? secondaryBtnCls : dangerBtnCls}
                  >
                    <Flag className="h-3 w-3" /> {d.flaggedByAdmin ? 'Clear' : 'Flag'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminDeliveriesPage: React.FC = () => {
  const { state } = usePlatform();
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Fleet Operations" title="Delivery Monitoring" />
      <RouteMapPreview
        pins={state.deliveries.flatMap((m) => [
          { id: `${m.id}-p`, label: m.donorName, x: m.routeCoords.pickup.x, y: m.routeCoords.pickup.y, kind: 'donor' as const },
          { id: `${m.id}-d`, label: m.receiverName, x: m.routeCoords.dropoff.x, y: m.routeCoords.dropoff.y, kind: 'receiver' as const },
        ])}
        caption="Operations Map Overview · Demo Data"
      />
      <div className="luxury-card overflow-x-auto rounded-2xl p-5">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5C66A]/15 text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]/80">
              <th className="py-3">Mission</th><th className="py-3">Route</th><th className="py-3">Partner</th><th className="py-3">Step</th><th className="py-3">Status</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {state.deliveries.map((m) => (
              <tr key={m.id}>
                <td className="py-3 font-mono text-[#E5C66A]">{m.id}</td>
                <td className="py-3">{m.donorName} → {m.receiverName}</td>
                <td className="py-3">{m.assignedPartnerName || 'Unassigned'}</td>
                <td className="py-3">{m.workflowStep.replace(/_/g, ' ')}</td>
                <td className="py-3 text-[#F5D98C]">{m.status}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminClaimsPage: React.FC = () => {
  const { state } = usePlatform();
  return (
    <div>
      <PageHeader eyebrow="Reservations" title="Claims Oversight" />
      <div className="luxury-card overflow-x-auto rounded-2xl p-5">
        <table className="w-full min-w-[640px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5C66A]/15 text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]/80">
              <th className="py-3">Claim ID</th><th className="py-3">Donation</th><th className="py-3">NGO</th><th className="py-3">Status</th><th className="py-3">Date</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {state.claims.map((c) => (
              <tr key={c.id}>
                <td className="py-3 font-mono text-[#E5C66A]">{c.id}</td>
                <td className="py-3">{c.donationTitle}</td>
                <td className="py-3">{c.receiverName}</td>
                <td className="py-3 text-[#F5D98C]">{c.status}</td>
                <td className="py-3">{formatDateTime(c.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminComplaintsPage: React.FC = () => {
  const { state, updateComplaintStatus } = usePlatform();
  return (
    <div>
      <PageHeader eyebrow="Trust & Safety" title="Complaints & Incident Desk" />
      <div className="space-y-4">
        {state.complaints.map((c) => (
          <div key={c.id} className="luxury-card flex flex-col justify-between gap-4 rounded-2xl p-5 md:flex-row md:items-center">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-[#E5C66A]">{c.id} · {c.type} · {c.status}</p>
              <h3 className="mt-1 font-display text-lg text-[#FFF1C7]">{c.reportedBy} vs {c.targetName}</h3>
              <p className="mt-1 text-xs text-[#FFF1C7]/75">{c.description}</p>
              {c.adminNotes && <p className="mt-1 text-[11px] text-[#47884C]">Note: {c.adminNotes}</p>}
            </div>
            <div className="flex flex-wrap gap-2">
              <button type="button" onClick={() => updateComplaintStatus(c.id, 'INVESTIGATING', 'Review started')} className={secondaryBtnCls}>Investigate</button>
              <button type="button" onClick={() => updateComplaintStatus(c.id, 'RESOLVED', 'Resolved by admin')} className={primaryBtnCls}>Resolve</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminAnalyticsPage: React.FC = () => {
  const { state } = usePlatform();
  const byCat = Object.entries(
    state.donations.reduce<Record<string, number>>((acc, d) => {
      acc[d.category] = (acc[d.category] || 0) + d.quantityKg;
      return acc;
    }, {})
  ).map(([label, value]) => ({ label, value }));

  const totalKg = state.donations.reduce((s, d) => s + d.quantityKg, 0);
  const impact = calculateImpact(totalKg, state.settings);

  return (
    <div>
      <PageHeader eyebrow="Platform Intelligence" title="Executive Analytics" description="Aggregated live directly from demo platform records." />
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard label="Total kg Listed" value={`${impact.kg} kg`} icon={<BarChart3 className="h-5 w-5" />} />
        <StatCard label="Estimated Meals" value={impact.meals} icon={<HeartHandshake className="h-5 w-5" />} accent="emerald" />
        <StatCard label="CO2e Diverted (Est.)" value={`${impact.co2SavedKg} kg`} icon={<ShieldCheck className="h-5 w-5" />} />
      </div>
      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="luxury-card rounded-2xl p-6">
          <h3 className="mb-4 font-display text-lg text-[#FFF1C7]">Food Category Breakdown (kg)</h3>
          <BarDistributionChart data={byCat} unit=" kg" />
        </div>
        <div className="luxury-card rounded-2xl p-6">
          <h3 className="mb-4 font-display text-lg text-[#FFF1C7]">Donation Activity Trend (kg)</h3>
          <AreaLineChart data={[{ label: 'W1', value: Math.round(totalKg * 0.35) }, { label: 'W2', value: Math.round(totalKg * 0.58) }, { label: 'W3', value: Math.round(totalKg * 0.79) }, { label: 'W4', value: totalKg }]} unit=" kg" />
        </div>
      </div>
    </div>
  );
};

export const AdminReportsPage: React.FC = () => {
  const { state } = usePlatform();
  const dlDonations = () => downloadTextFile('nourishloop-donations-demo.csv', ['ID,Title,Donor,Category,Kg,Status', ...state.donations.map((d) => `${d.id},"${d.title}","${d.donorName}",${d.category},${d.quantityKg},${d.status}`)].join('\n'));
  const dlUsers = () => downloadTextFile('nourishloop-users-demo.csv', ['ID,Org,Role,City,Verification', ...state.users.map((u) => `${u.id},"${u.organizationName}",${u.role},${u.city},${u.verificationStatus}`)].join('\n'));
  const dlAudit = () => downloadTextFile('nourishloop-audit-logs-demo.csv', ['ID,Timestamp,Actor,Action,Target,Severity', ...state.auditLogs.map((a) => `${a.id},${a.timestamp},"${a.actorName}",${a.action},"${a.target}",${a.severity}`)].join('\n'));

  return (
    <div>
      <PageHeader eyebrow="Exports" title="Downloadable Demo Reports" />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {[
          { title: 'Donations Ledger (CSV)', desc: `${state.donations.length} sample donations with statuses.`, fn: dlDonations },
          { title: 'Users & Verification (CSV)', desc: `${state.users.length} accounts & verification states.`, fn: dlUsers },
          { title: 'Security Audit Log (CSV)', desc: `${state.auditLogs.length} recorded admin events.`, fn: dlAudit },
        ].map((r) => (
          <div key={r.title} className="luxury-card flex flex-col rounded-2xl p-6">
            <h3 className="font-display text-lg text-[#FFF1C7]">{r.title}</h3>
            <p className="mt-2 text-xs text-[#FFF1C7]/70">{r.desc}</p>
            <button type="button" onClick={r.fn} className={`${primaryBtnCls} mt-6 w-full`}><Download className="h-4 w-4" /> Download</button>
          </div>
        ))}
      </div>
    </div>
  );
};

export const AdminAuditLogsPage: React.FC = () => {
  const { state } = usePlatform();
  return (
    <div>
      <PageHeader eyebrow="Compliance Trail" title="Audit Logs" description="Chronological record of verifications, suspensions, flagged donations, complaints, and setting changes." />
      <div className="luxury-card overflow-x-auto rounded-2xl p-5">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead>
            <tr className="border-b border-[#E5C66A]/15 text-[10px] uppercase tracking-[0.16em] text-[#E5C66A]/80">
              <th className="py-3">Time</th><th className="py-3">Actor</th><th className="py-3">Action</th><th className="py-3">Target</th><th className="py-3">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-white/5">
            {state.auditLogs.map((a) => (
              <tr key={a.id}>
                <td className="py-3 text-[#FFF1C7]/60">{formatDateTime(a.timestamp)}</td>
                <td className="py-3">{a.actorName}</td>
                <td className={`py-3 font-mono font-semibold ${a.severity === 'critical' ? 'text-rose-300' : a.severity === 'warning' ? 'text-amber-300' : 'text-[#E5C66A]'}`}>{a.action}</td>
                <td className="py-3">{a.target}</td>
                <td className="py-3 text-[#FFF1C7]/75">{a.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const AdminSettingsPage: React.FC = () => {
  const { state, updateSettings } = usePlatform();
  const [mealFactor, setMealFactor] = useState(state.settings.mealConversionFactor);
  const [co2Factor, setCo2Factor] = useState(state.settings.co2FactorKgPerKgFood);
  const [cycleDays, setCycleDays] = useState(state.settings.reverificationCycleDays);

  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Configuration" title="Platform Settings, Messaging & Support" />
      <div className="luxury-card grid grid-cols-1 gap-4 rounded-2xl p-6 sm:grid-cols-3">
        <div>
          <label className={labelCls}>Meals per kg Factor</label>
          <input type="number" step="0.1" value={mealFactor} onChange={(e) => setMealFactor(Number(e.target.value))} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>CO2e Factor (kg / kg food)</label>
          <input type="number" step="0.1" value={co2Factor} onChange={(e) => setCo2Factor(Number(e.target.value))} className={inputCls} />
        </div>
        <div>
          <label className={labelCls}>Re-verification Cycle (days)</label>
          <input type="number" value={cycleDays} onChange={(e) => setCycleDays(Number(e.target.value))} className={inputCls} />
        </div>
        <div className="sm:col-span-3">
          <button type="button" onClick={() => updateSettings({ mealConversionFactor: mealFactor, co2FactorKgPerKgFood: co2Factor, reverificationCycleDays: cycleDays })} className={primaryBtnCls}>
            Save Configuration
          </button>
        </div>
      </div>
      <MessagingPanel />
      <SupportPanel />
    </div>
  );
};
