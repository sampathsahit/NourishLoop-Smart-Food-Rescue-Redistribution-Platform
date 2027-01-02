import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AppNotification,
  AuditLogEntry,
  ComplaintRecord,
  DeliveryMission,
  DeliveryWorkflowStep,
  DistributionRecord,
  DocumentStatus,
  Donation,
  DonationStatus,
  FoodRequest,
  InventoryItem,
  PlatformSettings,
  PlatformState,
  PlatformUser,
  SupportTicket,
  UserRole,
  VerificationDocument,
  VerificationStatus,
} from '../types/platform';
import { loadPlatformState, resetPlatformState, savePlatformState } from '../services/storageService';
import { getStoredTokens, isLiveApiConfigured, nourishApi } from '../services/apiClient';
import { NourishWsClient } from '../services/wsClient';
import { checkSafetyChecklistWarnings, computeUrgency } from '../utils/helpers';

export interface ActionResult {
  ok: boolean;
  message: string;
  id?: string;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  unlocked: boolean;
  progressText: string;
}

interface RegisterPayload {
  role: Exclude<UserRole, 'admin'>;
  name: string;
  organizationName: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  pinCode: string;
  details: Record<string, unknown>;
  documents: Array<{ label: string; category: string; maskedRef: string; fileName: string }>;
}

interface PlatformContextValue {
  state: PlatformState;
  currentUser: PlatformUser | null;
  isLiveApi: boolean;
  apiLoading: boolean;
  apiError: string | null;
  wsConnected: boolean;
  toast: { id: number; type: 'success' | 'error' | 'info'; message: string } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
  dismissToast: () => void;
  // Auth
  login: (identifier: string, password: string, expectedRole?: UserRole, otpCode?: string) => ActionResult;
  loginAsDemoEmail: (email: string) => ActionResult;
  logout: () => void;
  registerUser: (payload: RegisterPayload) => ActionResult;
  markContactVerified: (userId: string) => void;
  resubmitDocuments: (userId: string, docs: Array<{ label: string; category: string; maskedRef: string; fileName: string }>) => ActionResult;
  updateProfile: (userId: string, patch: Partial<PlatformUser>) => ActionResult;
  // Donor
  createDonation: (input: Omit<Donation, 'id' | 'donorId' | 'donorName' | 'donorCity' | 'donorAddress' | 'donorVerified' | 'pickupOtp' | 'dropoffOtp' | 'createdAt' | 'updatedAt' | 'timeline' | 'safetyFlag'> & { asDraft?: boolean; donorAddress?: string }) => ActionResult;
  publishDraft: (donationId: string) => ActionResult;
  deleteDraft: (donationId: string) => ActionResult;
  cancelDonation: (donationId: string, reason: string) => ActionResult;
  // Receiver
  claimDonation: (donationId: string, needsDelivery: boolean, notes?: string) => ActionResult;
  cancelClaim: (claimId: string) => ActionResult;
  addInventoryItem: (item: Omit<InventoryItem, 'id' | 'receiverId' | 'distributedKg' | 'remainingKg'>) => ActionResult;
  recordDistribution: (input: Omit<DistributionRecord, 'id' | 'receiverId' | 'itemTitle' | 'category' | 'distributedAt'>) => ActionResult;
  createFoodRequest: (input: Omit<FoodRequest, 'id' | 'receiverId' | 'receiverName' | 'status' | 'createdAt'>) => ActionResult;
  updateFoodRequestStatus: (requestId: string, status: FoodRequest['status']) => void;
  // Delivery
  toggleDeliveryOnline: () => ActionResult;
  acceptMission: (missionId: string) => ActionResult;
  rejectMission: (missionId: string) => ActionResult;
  advanceDeliveryWorkflow: (missionId: string, nextStep: DeliveryWorkflowStep, options?: { otp?: string; photoNote?: string }) => ActionResult;
  reportMissionIssue: (missionId: string, type: 'delay' | 'issue', note: string) => ActionResult;
  // Admin & Trust Verification
  updateUserVerification: (userId: string, nextStatus: VerificationStatus, note: string, rejectionReason?: string) => ActionResult;
  updateDocumentStatus: (userId: string, docId: string, status: DocumentStatus, note?: string) => ActionResult;
  flagDonation: (donationId: string, flagged: boolean, reason?: string) => ActionResult;
  updateComplaintStatus: (complaintId: string, status: ComplaintRecord['status'], adminNotes?: string) => ActionResult;
  createComplaint: (input: Omit<ComplaintRecord, 'id' | 'reportedBy' | 'reportedByRole' | 'status' | 'createdAt'>) => ActionResult;
  updateSettings: (patch: Partial<PlatformSettings>) => ActionResult;
  resolveSupportTicket: (ticketId: string, status: SupportTicket['status']) => void;
  // Shared
  getUnreadNotifications: () => AppNotification[];
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  clearNotifications: () => void;
  sendMessage: (threadId: string, text: string) => ActionResult;
  createSupportTicket: (category: string, subject: string, description: string) => ActionResult;
  getAchievements: (user: PlatformUser) => AchievementBadge[];
  resetDemoData: () => void;
}

const PlatformContext = createContext<PlatformContextValue | null>(null);

const nowIso = () => new Date().toISOString();
const uid = (prefix: string) => `${prefix}-${Math.random().toString(36).slice(2, 7).toUpperCase()}`;
const genOtp = () => String(Math.floor(1000 + Math.random() * 9000));

export const PlatformProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [state, setState] = useState<PlatformState>(() => loadPlatformState());
  const [toast, setToast] = useState<{ id: number; type: 'success' | 'error' | 'info'; message: string } | null>(null);
  const [apiLoading, setApiLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [wsConnected, setWsConnected] = useState(false);

  useEffect(() => {
    savePlatformState(state);
  }, [state]);

  // Live API session restoration + real-time WebSocket subscription when VITE_API_BASE_URL is configured
  useEffect(() => {
    if (!isLiveApiConfigured) return;
    const { accessToken } = getStoredTokens();
    if (!accessToken) return;

    let cancelled = false;
    setApiLoading(true);
    setApiError(null);
    nourishApi
      .me()
      .then((me) => {
        if (cancelled) return;
        const role = String(me.role || 'donor') as UserRole;
        const email = String(me.email || '');
        setState((prev) => {
          const matched = prev.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
          if (matched) {
            return {
              ...prev,
              currentUserId: matched.id,
              users: prev.users.map((u) =>
                u.id === matched.id
                  ? {
                      ...u,
                      emailVerified: Boolean(me.email_verified ?? u.emailVerified),
                      phoneVerified: Boolean(me.phone_verified ?? u.phoneVerified),
                      lastActiveAt: nowIso(),
                    }
                  : u
              ),
            };
          }
          return prev;
        });
        if (role === 'receiver' || role === 'donor' || role === 'admin') {
          void nourishApi.listNotifications().catch(() => null);
        }
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        setApiError(err instanceof Error ? err.message : 'Unable to restore live API session.');
      })
      .finally(() => {
        if (!cancelled) setApiLoading(false);
      });

    const wsClient = new NourishWsClient(
      accessToken,
      (event) => {
        const title = String(event.title || event.type || 'Live update');
        const message = String(event.message || '');
        if (message) {
          setToast({ id: Date.now(), type: 'info', message: `${title}: ${message}` });
        }
      },
      (connected) => setWsConnected(connected)
    );
    wsClient.connect();

    return () => {
      cancelled = true;
      wsClient.disconnect();
    };
  }, []);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    const id = Date.now();
    setToast({ id, type, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 4200);
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const currentUser = useMemo(
    () => state.users.find((u) => u.id === state.currentUserId) ?? null,
    [state.currentUserId, state.users]
  );

  const pushAudit = (prev: PlatformState, action: string, target: string, details: string, severity: AuditLogEntry['severity'] = 'info'): AuditLogEntry[] => {
    const actor = prev.users.find((u) => u.id === prev.currentUserId);
    const entry: AuditLogEntry = {
      id: uid('AUD'),
      timestamp: nowIso(),
      actorName: actor ? actor.name : 'System',
      actorRole: actor ? actor.role : 'admin',
      action,
      target,
      details,
      severity,
    };
    return [entry, ...prev.auditLogs].slice(0, 120);
  };

  const pushNotif = (
    prev: PlatformState,
    roleTarget: UserRole | 'ALL',
    type: AppNotification['type'],
    title: string,
    message: string,
    link?: string,
    userId?: string
  ): AppNotification[] => {
    const n: AppNotification = {
      id: uid('NTF'),
      roleTarget,
      userId,
      type,
      title,
      message,
      timestamp: nowIso(),
      read: false,
      link,
    };
    return [n, ...prev.notifications].slice(0, 80);
  };

  const login: PlatformContextValue['login'] = useCallback(
    (identifier, password, expectedRole, otpCode) => {
      const clean = identifier.trim().toLowerCase();
      if (!clean || !password.trim()) {
        return { ok: false, message: 'Please enter both your email/phone and password.' };
      }
      const user = state.users.find(
        (u) => u.email.toLowerCase() === clean || u.phone.replace(/\s+/g, '') === clean.replace(/\s+/g, '')
      );
      if (!user) {
        return { ok: false, message: 'No demo account matched that email or phone number.' };
      }
      if (expectedRole === 'admin' && user.role !== 'admin') {
        return { ok: false, message: 'Restricted portal: this account does not have administrator privileges.' };
      }
      if (expectedRole && expectedRole !== 'admin' && user.role !== expectedRole) {
        return { ok: false, message: `This account belongs to the ${user.role} portal.` };
      }
      if (user.role === 'admin' && expectedRole === 'admin' && import.meta.env.PROD && (!otpCode || otpCode.trim().length < 6)) {
        return { ok: false, message: 'Valid 6-digit administrator 2FA code is required.' };
      }
      setState((prev) => ({
        ...prev,
        currentUserId: user.id,
        users: prev.users.map((u) => (u.id === user.id ? { ...u, lastActiveAt: nowIso() } : u)),
      }));
      showToast(`Signed in as ${user.organizationName} (Demo Mode)`, 'success');
      return { ok: true, message: `Welcome back, ${user.name}.`, id: user.id };
    },
    [showToast, state.users]
  );

  const loginAsDemoEmail: PlatformContextValue['loginAsDemoEmail'] = useCallback(
    (email) => {
      const user = state.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
      if (!user) return { ok: false, message: 'Demo account not found.' };
      setState((prev) => ({
        ...prev,
        currentUserId: user.id,
        users: prev.users.map((u) => (u.id === user.id ? { ...u, lastActiveAt: nowIso() } : u)),
      }));
      showToast(`Demo session started: ${user.organizationName}`, 'success');
      return { ok: true, message: 'Signed in.', id: user.id };
    },
    [showToast, state.users]
  );

  const logout = useCallback(() => {
    if (isLiveApiConfigured) {
      void nourishApi.logout().catch(() => undefined);
    }
    setWsConnected(false);
    setState((prev) => ({ ...prev, currentUserId: null }));
    showToast('You have been signed out.', 'info');
  }, [showToast]);

  const registerUser: PlatformContextValue['registerUser'] = useCallback(
    (payload) => {
      if (state.users.some((u) => u.email.toLowerCase() === payload.email.toLowerCase())) {
        return { ok: false, message: 'An account with this email already exists in demo state.' };
      }
      const id = uid(payload.role === 'donor' ? 'U-D' : payload.role === 'receiver' ? 'U-R' : 'U-C');
      const initials = (payload.organizationName || payload.name)
        .split(/\s+/)
        .slice(0, 2)
        .map((p) => p[0]?.toUpperCase() || 'N')
        .join('');

      // Check for duplicate masked document reference against existing users (smart security)
      const allExistingRefs = new Set(
        state.users.flatMap((u) => u.documents.map((d) => d.maskedRef.trim().toUpperCase()))
      );
      let hasDuplicate = false;
      const docs: VerificationDocument[] = payload.documents.map((d) => {
        const dup = allExistingRefs.has(d.maskedRef.trim().toUpperCase());
        if (dup) hasDuplicate = true;
        return {
          id: uid('DOC'),
          label: d.label,
          category: d.category,
          maskedRef: d.maskedRef,
          fileName: d.fileName,
          uploadedAt: nowIso(),
          status: 'PENDING',
          duplicateFlag: dup,
          notes: dup ? 'Matches an existing masked document reference — admin check advised.' : undefined,
        };
      });

      const base = {
        id,
        name: payload.name,
        organizationName: payload.organizationName || payload.name,
        email: payload.email,
        phone: payload.phone,
        address: payload.address,
        city: payload.city,
        state: payload.state,
        pinCode: payload.pinCode,
        avatarInitials: initials,
        verificationStatus: 'PENDING_VERIFICATION' as VerificationStatus,
        emailVerified: false,
        phoneVerified: false,
        createdAt: nowIso(),
        lastActiveAt: nowIso(),
        documents: docs,
        suspiciousActivityFlag: hasDuplicate ? 'Possible duplicate document reference detected on registration.' : undefined,
        verificationHistory: [
          {
            id: uid('VH'),
            timestamp: nowIso(),
            actor: payload.name,
            fromStatus: 'NOT_SUBMITTED' as VerificationStatus,
            toStatus: 'PENDING_VERIFICATION' as VerificationStatus,
            note: 'Initial registration submitted (demo frontend workflow).',
          },
        ],
      };

      let newUser: PlatformUser;
      if (payload.role === 'donor') {
        newUser = {
          ...base,
          role: 'donor',
          organizationType: (payload.details.organizationType as never) || 'Restaurant',
          businessCategory: String(payload.details.businessCategory || 'Food Service'),
          foodHandlingContact: String(payload.details.foodHandlingContact || payload.name),
          operatingHours: String(payload.details.operatingHours || '9:00 AM – 10:00 PM'),
          fssaiNumberMasked: payload.details.fssaiNumberMasked ? String(payload.details.fssaiNumberMasked) : undefined,
          avgMonthlyKg: Number(payload.details.avgMonthlyKg || 120),
        };
      } else if (payload.role === 'receiver') {
        newUser = {
          ...base,
          role: 'receiver',
          organizationType: (payload.details.organizationType as never) || 'NGO',
          registrationNumberMasked: String(payload.details.registrationNumberMasked || 'REG-****-NEW'),
          darpanIdMasked: payload.details.darpanIdMasked ? String(payload.details.darpanIdMasked) : undefined,
          beneficiariesServed: Number(payload.details.beneficiariesServed || 100),
          dailyFoodRequirementKg: Number(payload.details.dailyFoodRequirementKg || 40),
          maxCapacityKg: Number(payload.details.maxCapacityKg || 80),
          storageAvailable: Boolean(payload.details.storageAvailable ?? true),
          refrigerationAvailable: Boolean(payload.details.refrigerationAvailable ?? false),
          dietaryRequirements: Array.isArray(payload.details.dietaryRequirements)
            ? (payload.details.dietaryRequirements as string[])
            : ['Vegetarian'],
          operatingHours: String(payload.details.operatingHours || '8:00 AM – 9:00 PM'),
          branchesCount: Number(payload.details.branchesCount || 1),
        };
      } else {
        newUser = {
          ...base,
          role: 'delivery',
          onboardingType: (payload.details.onboardingType as never) || 'Individual gig worker',
          serviceArea: String(payload.details.serviceArea || payload.city),
          preferredHours: String(payload.details.preferredHours || 'Evening Shifts'),
          vehicleType: (payload.details.vehicleType as never) || 'Two-Wheeler',
          vehicleRegMasked: String(payload.details.vehicleRegMasked || 'VEH-****-001'),
          licenceMasked: payload.details.licenceMasked ? String(payload.details.licenceMasked) : undefined,
          vehicleCapacityKg: Number(payload.details.vehicleCapacityKg || 40),
          insulatedCarrier: Boolean(payload.details.insulatedCarrier ?? true),
          payoutAccountMasked: 'Masked demo payout •••• 0000',
          isOnline: false,
          rating: 5.0,
          onTimePct: 100,
          reliabilityPct: 100,
          completedDeliveries: 0,
        };
      }

      setState((prev) => ({
        ...prev,
        currentUserId: newUser.id,
        users: [newUser, ...prev.users],
        notifications: pushNotif(
          prev,
          'admin',
          'VERIFICATION',
          `New ${newUser.role} verification pending`,
          `${newUser.organizationName} submitted registration${hasDuplicate ? ' (duplicate flag triggered)' : ''}.`,
          '/admin/verifications'
        ),
        auditLogs: pushAudit(
          prev,
          'USER_REGISTERED',
          `${newUser.organizationName} (${newUser.id})`,
          `Demo registration created for role ${newUser.role}.`,
          hasDuplicate ? 'warning' : 'info'
        ),
      }));
      showToast('Registration submitted! Complete demo OTP verification next.', 'success');
      return { ok: true, message: 'Registration complete.', id: newUser.id };
    },
    [showToast, state.users]
  );

  const markContactVerified = useCallback((userId: string) => {
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === userId ? { ...u, emailVerified: true, phoneVerified: true } : u)),
    }));
    showToast('Demo email & mobile OTP verified.', 'success');
  }, [showToast]);

  const resubmitDocuments: PlatformContextValue['resubmitDocuments'] = useCallback(
    (userId, docs) => {
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => {
          if (u.id !== userId) return u;
          const added: VerificationDocument[] = docs.map((d) => ({
            id: uid('DOC'),
            label: d.label,
            category: d.category,
            maskedRef: d.maskedRef,
            fileName: d.fileName,
            uploadedAt: nowIso(),
            status: 'PENDING',
          }));
          return {
            ...u,
            verificationStatus: 'PENDING_VERIFICATION',
            rejectionReason: undefined,
            documents: [...u.documents, ...added],
            verificationHistory: [
              ...u.verificationHistory,
              {
                id: uid('VH'),
                timestamp: nowIso(),
                actor: u.name,
                fromStatus: u.verificationStatus,
                toStatus: 'PENDING_VERIFICATION',
                note: `Resubmitted ${docs.length} verification document(s).`,
              },
            ],
          };
        }),
        notifications: pushNotif(
          prev,
          'admin',
          'VERIFICATION',
          'Documents Resubmitted',
          `Applicant resubmitted documents for Trust & Safety review.`,
          '/admin/verifications'
        ),
      }));
      showToast('Documents resubmitted for review.', 'success');
      return { ok: true, message: 'Resubmitted.' };
    },
    [showToast]
  );

  const updateProfile: PlatformContextValue['updateProfile'] = useCallback(
    (userId, patch) => {
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) => (u.id === userId ? ({ ...u, ...patch } as PlatformUser) : u)),
      }));
      showToast('Profile saved.', 'success');
      return { ok: true, message: 'Saved.' };
    },
    [showToast]
  );

  // DONOR ACTIONS
  const createDonation: PlatformContextValue['createDonation'] = useCallback(
    (input) => {
      if (!currentUser || currentUser.role !== 'donor') {
        return { ok: false, message: 'Only food donor accounts can create donations.' };
      }
      if (currentUser.verificationStatus === 'SUSPENDED') {
        return { ok: false, message: 'Suspended accounts cannot create or publish donations.' };
      }
      const asDraft = Boolean(input.asDraft);
      if (!asDraft && currentUser.verificationStatus !== 'VERIFIED') {
        return {
          ok: false,
          message: 'Unverified donors can save drafts only. Complete Trust & Safety verification to publish active listings.',
        };
      }
      const safetyWarning = checkSafetyChecklistWarnings(
        input.safetyChecklist,
        input.storageCondition,
        input.temperatureNote
      );
      const id = uid('NL');
      const status: DonationStatus = asDraft ? 'DRAFT' : 'POSTED';
      const { asDraft: _, ...rest } = input;
      const donation: Donation = {
        ...rest,
        id,
        donorId: currentUser.id,
        donorName: currentUser.organizationName,
        donorCity: currentUser.city,
        donorAddress: input.donorAddress || currentUser.address,
        donorVerified: currentUser.verificationStatus === 'VERIFIED',
        status,
        safetyFlag: safetyWarning,
        pickupOtp: genOtp(),
        dropoffOtp: genOtp(),
        createdAt: nowIso(),
        updatedAt: nowIso(),
        timeline: [
          {
            id: uid('TL'),
            status,
            timestamp: nowIso(),
            actor: currentUser.organizationName,
            note: asDraft ? 'Saved as draft.' : safetyWarning ? `Published with review flag: ${safetyWarning}` : 'Published with complete food-handling checklist.',
          },
        ],
      };

      setState((prev) => ({
        ...prev,
        donations: [donation, ...prev.donations],
        notifications: asDraft
          ? prev.notifications
          : pushNotif(
              prev,
              'receiver',
              computeUrgency(donation) === 'CRITICAL' ? 'URGENT' : 'DONATION',
              `New donation: ${donation.title}`,
              `${donation.donorName} posted ${donation.quantityKg} kg (${donation.estimatedServings} est. meals).`,
              `/receiver/donations/${id}`
            ),
        auditLogs: pushAudit(prev, asDraft ? 'DONATION_DRAFT' : 'DONATION_POSTED', id, `${donation.title} (${donation.quantityKg} kg)`),
      }));
      showToast(asDraft ? 'Draft saved successfully.' : 'Donation published to verified NGOs!', 'success');
      return { ok: true, message: asDraft ? 'Draft saved.' : 'Donation published.', id };
    },
    [currentUser, showToast]
  );

  const publishDraft: PlatformContextValue['publishDraft'] = useCallback(
    (donationId) => {
      if (!currentUser || currentUser.role !== 'donor') return { ok: false, message: 'Unauthorized.' };
      if (currentUser.verificationStatus !== 'VERIFIED') {
        return { ok: false, message: 'Only verified donors can publish active donations.' };
      }
      setState((prev) => ({
        ...prev,
        donations: prev.donations.map((d) =>
          d.id === donationId && d.status === 'DRAFT'
            ? {
                ...d,
                status: 'POSTED',
                updatedAt: nowIso(),
                timeline: [...d.timeline, { id: uid('TL'), status: 'POSTED', timestamp: nowIso(), actor: currentUser.organizationName, note: 'Draft published.' }],
              }
            : d
        ),
        notifications: pushNotif(prev, 'receiver', 'DONATION', 'New Donation Available', `A draft donation ${donationId} is now live.`, `/receiver/donations/${donationId}`),
      }));
      showToast('Draft published live!', 'success');
      return { ok: true, message: 'Published.' };
    },
    [currentUser, showToast]
  );

  const deleteDraft: PlatformContextValue['deleteDraft'] = useCallback(
    (donationId) => {
      setState((prev) => ({
        ...prev,
        donations: prev.donations.filter((d) => !(d.id === donationId && d.status === 'DRAFT')),
      }));
      showToast('Draft deleted.', 'info');
      return { ok: true, message: 'Deleted.' };
    },
    [showToast]
  );

  const cancelDonation: PlatformContextValue['cancelDonation'] = useCallback(
    (donationId, reason) => {
      if (!currentUser) return { ok: false, message: 'Sign in required.' };
      setState((prev) => {
        const target = prev.donations.find((d) => d.id === donationId);
        if (!target) return prev;
        return {
          ...prev,
          donations: prev.donations.map((d) =>
            d.id === donationId
              ? {
                  ...d,
                  status: 'CANCELLED',
                  updatedAt: nowIso(),
                  timeline: [...d.timeline, { id: uid('TL'), status: 'CANCELLED', timestamp: nowIso(), actor: currentUser.organizationName, note: reason || 'Cancelled.' }],
                }
              : d
          ),
          claims: prev.claims.map((c) => (c.donationId === donationId ? { ...c, status: 'CANCELLED' } : c)),
          deliveries: prev.deliveries.map((m) => (m.donationId === donationId && m.status !== 'COMPLETED' ? { ...m, status: 'CANCELLED' } : m)),
          notifications: pushNotif(prev, 'ALL', 'SYSTEM', `Donation ${donationId} cancelled`, `${target.title} was cancelled: ${reason || 'No reason provided.'}`),
          auditLogs: pushAudit(prev, 'DONATION_CANCELLED', donationId, reason || 'Cancelled by user', 'warning'),
        };
      });
      showToast('Donation cancelled and stakeholders notified.', 'info');
      return { ok: true, message: 'Cancelled.' };
    },
    [currentUser, showToast]
  );

  // RECEIVER ACTIONS
  const claimDonation: PlatformContextValue['claimDonation'] = useCallback(
    (donationId, needsDelivery, notes) => {
      if (!currentUser || currentUser.role !== 'receiver') {
        return { ok: false, message: 'Only NGO / Receiver accounts can claim donations.' };
      }
      if (currentUser.verificationStatus !== 'VERIFIED') {
        return { ok: false, message: 'Unverified or suspended NGOs cannot claim donations. Please complete verification.' };
      }
      const donation = state.donations.find((d) => d.id === donationId);
      if (!donation) return { ok: false, message: 'Donation not found.' };
      if (donation.status !== 'POSTED') {
        return { ok: false, message: 'This donation is no longer available (already claimed, cancelled, or expired).' };
      }
      if (computeUrgency(donation) === 'EXPIRED') {
        return { ok: false, message: 'Expired listings cannot be claimed.' };
      }
      const claimId = uid('CLM');
      const missionId = needsDelivery ? uid('MIS') : undefined;

      setState((prev) => ({
        ...prev,
        donations: prev.donations.map((d) =>
          d.id === donationId
            ? {
                ...d,
                status: 'CLAIMED',
                claimedById: currentUser.id,
                claimedByName: currentUser.organizationName,
                assignedDeliveryId: missionId,
                updatedAt: nowIso(),
                timeline: [
                  ...d.timeline,
                  {
                    id: uid('TL'),
                    status: 'CLAIMED',
                    timestamp: nowIso(),
                    actor: currentUser.organizationName,
                    note: needsDelivery ? 'Claimed — delivery partner mission created.' : 'Claimed for self pickup.',
                  },
                ],
              }
            : d
        ),
        claims: [
          {
            id: claimId,
            donationId,
            donationTitle: donation.title,
            donorName: donation.donorName,
            receiverId: currentUser.id,
            receiverName: currentUser.organizationName,
            status: 'CONFIRMED',
            needsDeliveryPartner: needsDelivery,
            createdAt: nowIso(),
            notes,
          },
          ...prev.claims,
        ],
        deliveries: needsDelivery
          ? [
              {
                id: missionId!,
                donationId,
                donationTitle: donation.title,
                donorId: donation.donorId,
                donorName: donation.donorName,
                pickupAddress: donation.donorAddress,
                receiverId: currentUser.id,
                receiverName: currentUser.organizationName,
                dropoffAddress: currentUser.address,
                distanceKm: Math.max(1.2, donation.distanceKm + 1.4),
                etaMinutes: Math.max(10, Math.round((donation.distanceKm + 1.4) * 4)),
                quantityKg: donation.quantityKg,
                pickupDeadline: donation.pickupDeadline,
                estimatedEarnings: Math.round(120 + donation.distanceKm * 28 + donation.quantityKg * 1.5),
                urgency: computeUrgency(donation),
                status: 'AVAILABLE',
                workflowStep: 'MISSION_ACCEPTED',
                pickupOtpVerified: false,
                dropoffOtpVerified: false,
                createdAt: nowIso(),
                routeCoords: {
                  pickup: donation.mapCoords,
                  dropoff: { x: 74, y: 58 },
                },
              },
              ...prev.deliveries,
            ]
          : prev.deliveries,
        notifications: pushNotif(
          prev,
          'donor',
          'CLAIM',
          'Donation Claimed',
          `${currentUser.organizationName} claimed ${donation.title}. Pickup OTP: ${donation.pickupOtp}.`,
          `/donor/donations/${donationId}`,
          donation.donorId
        ),
        auditLogs: pushAudit(prev, 'DONATION_CLAIMED', donationId, `Claimed by ${currentUser.organizationName}`),
      }));
      showToast('Donation claimed successfully! Pickup OTP generated.', 'success');
      return { ok: true, message: 'Claimed.', id: claimId };
    },
    [currentUser, showToast, state.donations]
  );

  const cancelClaim: PlatformContextValue['cancelClaim'] = useCallback(
    (claimId) => {
      const claim = state.claims.find((c) => c.id === claimId);
      if (!claim || !currentUser) return { ok: false, message: 'Claim not found.' };
      setState((prev) => ({
        ...prev,
        claims: prev.claims.map((c) => (c.id === claimId ? { ...c, status: 'CANCELLED' } : c)),
        donations: prev.donations.map((d) =>
          d.id === claim.donationId && ['CLAIMED', 'DELIVERY_ASSIGNED'].includes(d.status)
            ? {
                ...d,
                status: 'POSTED',
                claimedById: undefined,
                claimedByName: undefined,
                assignedDeliveryId: undefined,
                deliveryPartnerId: undefined,
                deliveryPartnerName: undefined,
                updatedAt: nowIso(),
                timeline: [...d.timeline, { id: uid('TL'), status: 'POSTED', timestamp: nowIso(), actor: currentUser.organizationName, note: 'Claim cancelled — relisted as available.' }],
              }
            : d
        ),
        deliveries: prev.deliveries.map((m) => (m.donationId === claim.donationId && m.status !== 'COMPLETED' ? { ...m, status: 'CANCELLED' } : m)),
        notifications: pushNotif(prev, 'ALL', 'SYSTEM', 'Claim Cancelled', `${claim.donationTitle} has returned to available listings.`),
      }));
      showToast('Claim cancelled and donation relisted.', 'info');
      return { ok: true, message: 'Cancelled.' };
    },
    [currentUser, showToast, state.claims]
  );

  const addInventoryItem: PlatformContextValue['addInventoryItem'] = useCallback(
    (item) => {
      if (!currentUser || currentUser.role !== 'receiver') return { ok: false, message: 'Unauthorized.' };
      const rec: InventoryItem = {
        ...item,
        id: uid('INV'),
        receiverId: currentUser.id,
        remainingKg: item.quantityKg,
        distributedKg: 0,
      };
      setState((prev) => ({ ...prev, inventory: [rec, ...prev.inventory] }));
      showToast('Inventory item recorded.', 'success');
      return { ok: true, message: 'Recorded.', id: rec.id };
    },
    [currentUser, showToast]
  );

  const recordDistribution: PlatformContextValue['recordDistribution'] = useCallback(
    (input) => {
      if (!currentUser || currentUser.role !== 'receiver') return { ok: false, message: 'Unauthorized.' };
      const item = state.inventory.find((i) => i.id === input.inventoryItemId);
      if (!item) return { ok: false, message: 'Inventory item not found.' };
      if (input.quantityKg <= 0) return { ok: false, message: 'Quantity must be greater than 0.' };
      if (input.quantityKg > item.remainingKg) {
        return { ok: false, message: `Cannot distribute ${input.quantityKg} kg — only ${item.remainingKg} kg remaining in stock.` };
      }

      const dist: DistributionRecord = {
        id: uid('DIST'),
        receiverId: currentUser.id,
        inventoryItemId: item.id,
        itemTitle: item.title,
        category: item.category,
        quantityKg: input.quantityKg,
        beneficiariesCount: input.beneficiariesCount,
        location: input.location,
        distributedAt: nowIso(),
        notes: input.notes,
      };

      setState((prev) => ({
        ...prev,
        inventory: prev.inventory.map((i) =>
          i.id === item.id
            ? {
                ...i,
                remainingKg: Math.max(0, Math.round((i.remainingKg - input.quantityKg) * 10) / 10),
                distributedKg: Math.round((i.distributedKg + input.quantityKg) * 10) / 10,
              }
            : i
        ),
        distributions: [dist, ...prev.distributions],
        donations: item.donationId
          ? prev.donations.map((d) =>
              d.id === item.donationId && item.remainingKg - input.quantityKg <= 0
                ? {
                    ...d,
                    status: 'DISTRIBUTED',
                    updatedAt: nowIso(),
                    timeline: [...d.timeline, { id: uid('TL'), status: 'DISTRIBUTED', timestamp: nowIso(), actor: currentUser.organizationName, note: `Distributed to ${input.beneficiariesCount} beneficiaries.` }],
                  }
                : d
            )
          : prev.donations,
      }));
      showToast(`Recorded distribution to ${input.beneficiariesCount} beneficiaries.`, 'success');
      return { ok: true, message: 'Recorded.', id: dist.id };
    },
    [currentUser, showToast, state.inventory]
  );

  const createFoodRequest: PlatformContextValue['createFoodRequest'] = useCallback(
    (input) => {
      if (!currentUser || currentUser.role !== 'receiver') return { ok: false, message: 'Unauthorized.' };
      const req: FoodRequest = {
        ...input,
        id: uid('REQ'),
        receiverId: currentUser.id,
        receiverName: currentUser.organizationName,
        status: 'OPEN',
        createdAt: nowIso(),
      };
      setState((prev) => ({
        ...prev,
        foodRequests: [req, ...prev.foodRequests],
        notifications: pushNotif(prev, 'donor', 'URGENT', 'New NGO Food Request', `${currentUser.organizationName} requested ${req.quantityKg} kg (${req.title}).`),
      }));
      showToast('Food requirement published!', 'success');
      return { ok: true, message: 'Published.', id: req.id };
    },
    [currentUser, showToast]
  );

  const updateFoodRequestStatus = useCallback((requestId: string, status: FoodRequest['status']) => {
    setState((prev) => ({
      ...prev,
      foodRequests: prev.foodRequests.map((r) => (r.id === requestId ? { ...r, status } : r)),
    }));
    showToast('Request status updated.', 'info');
  }, [showToast]);

  // DELIVERY ACTIONS
  const toggleDeliveryOnline: PlatformContextValue['toggleDeliveryOnline'] = useCallback(() => {
    if (!currentUser || currentUser.role !== 'delivery') return { ok: false, message: 'Unauthorized.' };
    if (currentUser.verificationStatus !== 'VERIFIED') {
      return { ok: false, message: 'Complete Trust & Safety verification before going online to accept missions.' };
    }
    const next = !currentUser.isOnline;
    setState((prev) => ({
      ...prev,
      users: prev.users.map((u) => (u.id === currentUser.id && u.role === 'delivery' ? { ...u, isOnline: next } : u)),
    }));
    showToast(next ? 'You are now ONLINE for rescue missions.' : 'You are now OFFLINE.', 'info');
    return { ok: true, message: 'Updated.' };
  }, [currentUser, showToast]);

  const acceptMission: PlatformContextValue['acceptMission'] = useCallback(
    (missionId) => {
      if (!currentUser || currentUser.role !== 'delivery') return { ok: false, message: 'Delivery role required.' };
      if (currentUser.verificationStatus !== 'VERIFIED') {
        return { ok: false, message: 'Unverified or suspended couriers cannot accept missions.' };
      }
      const mission = state.deliveries.find((m) => m.id === missionId);
      if (!mission || mission.status !== 'AVAILABLE') {
        return { ok: false, message: 'This mission is no longer available.' };
      }
      const alreadyActiveForDonation = state.deliveries.some(
        (m) => m.donationId === mission.donationId && m.status === 'ACTIVE'
      );
      if (alreadyActiveForDonation) {
        return { ok: false, message: 'This donation already has an active delivery assigned.' };
      }
      setState((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((m) =>
          m.id === missionId
            ? {
                ...m,
                status: 'ACTIVE',
                workflowStep: 'MISSION_ACCEPTED',
                assignedPartnerId: currentUser.id,
                assignedPartnerName: currentUser.name,
              }
            : m
        ),
        donations: prev.donations.map((d) =>
          d.id === mission.donationId
            ? {
                ...d,
                status: 'DELIVERY_ASSIGNED',
                deliveryPartnerId: currentUser.id,
                deliveryPartnerName: currentUser.name,
                updatedAt: nowIso(),
                timeline: [...d.timeline, { id: uid('TL'), status: 'DELIVERY_ASSIGNED', timestamp: nowIso(), actor: currentUser.name, note: `Accepted mission ${missionId}.` }],
              }
            : d
        ),
        claims: prev.claims.map((c) => (c.donationId === mission.donationId && c.status !== 'CANCELLED' ? { ...c, status: 'ASSIGNED' } : c)),
        notifications: pushNotif(prev, 'donor', 'DELIVERY', 'Courier Assigned', `${currentUser.name} accepted ${missionId}.`, `/donor/pickups`, mission.donorId),
      }));
      showToast(`Mission ${missionId} accepted!`, 'success');
      return { ok: true, message: 'Accepted.', id: missionId };
    },
    [currentUser, showToast, state.deliveries]
  );

  const rejectMission: PlatformContextValue['rejectMission'] = useCallback(
    (missionId) => {
      setState((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((m) => (m.id === missionId && m.status === 'AVAILABLE' ? { ...m, status: 'REJECTED' } : m)),
      }));
      showToast('Mission declined.', 'info');
      return { ok: true, message: 'Rejected.' };
    },
    [showToast]
  );

  const advanceDeliveryWorkflow: PlatformContextValue['advanceDeliveryWorkflow'] = useCallback(
    (missionId, nextStep, options) => {
      if (!currentUser || currentUser.role !== 'delivery') return { ok: false, message: 'Unauthorized.' };
      const mission = state.deliveries.find((m) => m.id === missionId);
      if (!mission) return { ok: false, message: 'Mission not found.' };
      if (mission.status !== 'ACTIVE') return { ok: false, message: 'Mission must be accepted first.' };

      const donation = state.donations.find((d) => d.id === mission.donationId);
      if (nextStep === 'PICKUP_OTP_VERIFIED') {
        const cleanOtp = (options?.otp || '').trim();
        if (!cleanOtp || !donation?.pickupOtp || cleanOtp !== donation.pickupOtp) {
          return { ok: false, message: 'Invalid Pickup OTP. Confirm the code directly with the food donor.' };
        }
      }
      if (nextStep === 'DROPOFF_OTP_VERIFIED') {
        if (!mission.pickupOtpVerified) {
          return { ok: false, message: 'Pickup OTP must be verified before drop-off.' };
        }
        const cleanOtp = (options?.otp || '').trim();
        if (!cleanOtp || !donation?.dropoffOtp || cleanOtp !== donation.dropoffOtp) {
          return { ok: false, message: 'Invalid Drop-off OTP. Confirm the code directly with the receiving NGO.' };
        }
      }
      if (nextStep === 'COMPLETED' && !mission.dropoffOtpVerified) {
        return { ok: false, message: 'Verify simulated drop-off OTP before completing delivery.' };
      }

      const mappedDonationStatus: DonationStatus | null =
        nextStep === 'FOOD_COLLECTED'
          ? 'PICKED_UP'
          : nextStep === 'TRAVELLING_TO_NGO'
          ? 'IN_TRANSIT'
          : nextStep === 'COMPLETED'
          ? 'DELIVERED'
          : null;

      setState((prev) => {
        const nextDonations = prev.donations.map((d) => {
          if (d.id !== mission.donationId || !mappedDonationStatus) return d;
          return {
            ...d,
            status: mappedDonationStatus,
            updatedAt: nowIso(),
            timeline: [...d.timeline, { id: uid('TL'), status: mappedDonationStatus, timestamp: nowIso(), actor: currentUser.name, note: `Delivery step: ${nextStep.replace(/_/g, ' ')}.` }],
          };
        });

        const nextInventory =
          nextStep === 'COMPLETED' && donation
            ? [
                {
                  id: uid('INV'),
                  receiverId: mission.receiverId,
                  donationId: donation.id,
                  title: donation.title,
                  category: donation.category,
                  quantityKg: donation.quantityKg,
                  remainingKg: donation.quantityKg,
                  distributedKg: 0,
                  receivedDate: nowIso(),
                  useByDate: donation.bestBefore,
                  storageLocation: 'Incoming Receiving Bay',
                },
                ...prev.inventory,
              ]
            : prev.inventory;

        return {
          ...prev,
          deliveries: prev.deliveries.map((m) =>
            m.id === missionId
              ? {
                  ...m,
                  workflowStep: nextStep,
                  status: nextStep === 'COMPLETED' ? 'COMPLETED' : 'ACTIVE',
                  pickupOtpVerified: m.pickupOtpVerified || nextStep === 'PICKUP_OTP_VERIFIED',
                  dropoffOtpVerified: m.dropoffOtpVerified || nextStep === 'DROPOFF_OTP_VERIFIED',
                  pickupPhotoNote: nextStep === 'FOOD_COLLECTED' ? options?.photoNote || 'Demo pickup photo captured' : m.pickupPhotoNote,
                  dropoffPhotoNote: nextStep === 'COMPLETED' ? options?.photoNote || 'Demo drop-off photo captured' : m.dropoffPhotoNote,
                  completedAt: nextStep === 'COMPLETED' ? nowIso() : m.completedAt,
                }
              : m
          ),
          donations: nextDonations,
          inventory: nextInventory,
          claims:
            nextStep === 'COMPLETED'
              ? prev.claims.map((c) => (c.donationId === mission.donationId ? { ...c, status: 'COMPLETED' } : c))
              : prev.claims,
          users:
            nextStep === 'COMPLETED'
              ? prev.users.map((u) =>
                  u.id === currentUser.id && u.role === 'delivery'
                    ? { ...u, completedDeliveries: u.completedDeliveries + 1 }
                    : u
                )
              : prev.users,
          notifications:
            nextStep === 'COMPLETED'
              ? pushNotif(prev, 'receiver', 'DELIVERY', 'Delivery Completed', `${mission.donationTitle} arrived and was added to your inventory.`, '/receiver/inventory', mission.receiverId)
              : nextStep === 'FOOD_COLLECTED'
              ? pushNotif(prev, 'receiver', 'DELIVERY', 'Food Collected & In Transit', `${currentUser.name} picked up ${mission.donationTitle}.`, '/receiver/claims', mission.receiverId)
              : prev.notifications,
        };
      });

      showToast(nextStep === 'COMPLETED' ? 'Delivery completed! Added to NGO inventory.' : `Step updated: ${nextStep.replace(/_/g, ' ')}`, 'success');
      return { ok: true, message: 'Updated.' };
    },
    [currentUser, showToast, state.deliveries, state.donations]
  );

  const reportMissionIssue: PlatformContextValue['reportMissionIssue'] = useCallback(
    (missionId, type, note) => {
      setState((prev) => ({
        ...prev,
        deliveries: prev.deliveries.map((m) =>
          m.id === missionId ? (type === 'delay' ? { ...m, delayReported: note } : { ...m, issueReported: note }) : m
        ),
        notifications: pushNotif(prev, 'admin', 'COMPLAINT', `Courier reported ${type}`, `${missionId}: ${note}`, '/admin/deliveries'),
      }));
      showToast(`Reported ${type} to operations desk.`, 'info');
      return { ok: true, message: 'Reported.' };
    },
    [showToast]
  );

  // ADMIN & TRUST VERIFICATION ACTIONS
  const updateUserVerification: PlatformContextValue['updateUserVerification'] = useCallback(
    (userId, nextStatus, note, rejectionReason) => {
      if (!currentUser || currentUser.role !== 'admin') {
        return { ok: false, message: 'Administrator privileges required.' };
      }
      if ((nextStatus === 'REJECTED' || nextStatus === 'ADDITIONAL_DOCS_REQUIRED' || nextStatus === 'SUSPENDED') && !rejectionReason?.trim()) {
        return { ok: false, message: 'A reason is mandatory for rejection, document requests, or suspension.' };
      }
      setState((prev) => {
        const target = prev.users.find((u) => u.id === userId);
        if (!target) return prev;
        return {
          ...prev,
          users: prev.users.map((u) =>
            u.id === userId
              ? {
                  ...u,
                  verificationStatus: nextStatus,
                  rejectionReason: nextStatus === 'VERIFIED' ? undefined : rejectionReason,
                  adminNotes: note || u.adminNotes,
                  lastVerifiedAt: nextStatus === 'VERIFIED' ? nowIso() : u.lastVerifiedAt,
                  nextReverificationAt:
                    nextStatus === 'VERIFIED'
                      ? new Date(Date.now() + prev.settings.reverificationCycleDays * 86400 * 1000).toISOString()
                      : u.nextReverificationAt,
                  verificationHistory: [
                    ...u.verificationHistory,
                    {
                      id: uid('VH'),
                      timestamp: nowIso(),
                      actor: `${currentUser.name} (Admin)`,
                      fromStatus: u.verificationStatus,
                      toStatus: nextStatus,
                      note: note || rejectionReason || `Status updated to ${nextStatus}.`,
                    },
                  ],
                }
              : u
          ),
          donations:
            nextStatus === 'VERIFIED'
              ? prev.donations.map((d) => (d.donorId === userId ? { ...d, donorVerified: true } : d))
              : nextStatus === 'SUSPENDED'
              ? prev.donations.map((d) => (d.donorId === userId ? { ...d, donorVerified: false } : d))
              : prev.donations,
          notifications: pushNotif(
            prev,
            target.role,
            'VERIFICATION',
            `Verification status: ${nextStatus.replace(/_/g, ' ')}`,
            rejectionReason || note || `Your account verification status was updated by Trust & Safety.`,
            `/${target.role}/profile`,
            userId
          ),
          auditLogs: pushAudit(
            prev,
            `VERIFICATION_${nextStatus}`,
            `${target.organizationName} (${userId})`,
            rejectionReason || note || `Updated from ${target.verificationStatus} to ${nextStatus}`,
            nextStatus === 'SUSPENDED' || nextStatus === 'REJECTED' ? 'critical' : 'info'
          ),
        };
      });
      showToast(`Account updated to ${nextStatus.replace(/_/g, ' ')}.`, 'success');
      return { ok: true, message: 'Updated.' };
    },
    [currentUser, showToast]
  );

  const updateDocumentStatus: PlatformContextValue['updateDocumentStatus'] = useCallback(
    (userId, docId, status, note) => {
      if (!currentUser || currentUser.role !== 'admin') return { ok: false, message: 'Admin required.' };
      setState((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === userId
            ? {
                ...u,
                documents: u.documents.map((d) => (d.id === docId ? { ...d, status, notes: note ?? d.notes } : d)),
              }
            : u
        ),
        auditLogs: pushAudit(prev, 'DOCUMENT_REVIEWED', `${userId}/${docId}`, `Set document status to ${status}. ${note || ''}`),
      }));
      showToast(`Document marked ${status}.`, 'info');
      return { ok: true, message: 'Updated.' };
    },
    [currentUser, showToast]
  );

  const flagDonation: PlatformContextValue['flagDonation'] = useCallback(
    (donationId, flagged, reason) => {
      if (!currentUser || currentUser.role !== 'admin') return { ok: false, message: 'Admin required.' };
      setState((prev) => ({
        ...prev,
        donations: prev.donations.map((d) => (d.id === donationId ? { ...d, flaggedByAdmin: flagged, flagReason: reason } : d)),
        auditLogs: pushAudit(prev, flagged ? 'DONATION_FLAGGED' : 'DONATION_UNFLAGGED', donationId, reason || 'Updated flag', flagged ? 'warning' : 'info'),
      }));
      showToast(flagged ? 'Donation flagged for safety review.' : 'Flag cleared.', 'info');
      return { ok: true, message: 'Updated.' };
    },
    [currentUser, showToast]
  );

  const updateComplaintStatus: PlatformContextValue['updateComplaintStatus'] = useCallback(
    (complaintId, status, adminNotes) => {
      setState((prev) => ({
        ...prev,
        complaints: prev.complaints.map((c) => (c.id === complaintId ? { ...c, status, adminNotes: adminNotes ?? c.adminNotes } : c)),
        auditLogs: pushAudit(prev, `COMPLAINT_${status}`, complaintId, adminNotes || 'Updated complaint status'),
      }));
      showToast(`Complaint marked ${status}.`, 'success');
      return { ok: true, message: 'Updated.' };
    },
    [showToast]
  );

  const createComplaint: PlatformContextValue['createComplaint'] = useCallback(
    (input) => {
      if (!currentUser) return { ok: false, message: 'Sign in required.' };
      const id = uid('CMP');
      setState((prev) => ({
        ...prev,
        complaints: [
          {
            ...input,
            id,
            reportedBy: currentUser.organizationName,
            reportedByRole: currentUser.role,
            status: 'OPEN',
            createdAt: nowIso(),
          },
          ...prev.complaints,
        ],
        notifications: pushNotif(prev, 'admin', 'COMPLAINT', `New complaint: ${input.type}`, input.description, '/admin/complaints'),
      }));
      showToast('Report submitted to Trust & Safety.', 'success');
      return { ok: true, message: 'Submitted.', id };
    },
    [currentUser, showToast]
  );

  const updateSettings: PlatformContextValue['updateSettings'] = useCallback(
    (patch) => {
      if (!currentUser || currentUser.role !== 'admin') return { ok: false, message: 'Admin required.' };
      setState((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        auditLogs: pushAudit(prev, 'SETTINGS_UPDATED', 'Platform Settings', `Updated keys: ${Object.keys(patch).join(', ')}`),
      }));
      showToast('Platform settings saved.', 'success');
      return { ok: true, message: 'Saved.' };
    },
    [currentUser, showToast]
  );

  const resolveSupportTicket = useCallback((ticketId: string, status: SupportTicket['status']) => {
    setState((prev) => ({
      ...prev,
      supportTickets: prev.supportTickets.map((t) => (t.id === ticketId ? { ...t, status } : t)),
    }));
    showToast('Ticket updated.', 'info');
  }, [showToast]);

  // SHARED
  const getUnreadNotifications = useCallback(() => {
    if (!currentUser) return [];
    return state.notifications.filter(
      (n) =>
        !n.read &&
        (n.roleTarget === 'ALL' || n.roleTarget === currentUser.role) &&
        (!n.userId || n.userId === currentUser.id)
    );
  }, [currentUser, state.notifications]);

  const markNotificationRead = useCallback((id: string) => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)),
    }));
  }, []);

  const markAllNotificationsRead = useCallback(() => {
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.map((n) => ({ ...n, read: true })),
    }));
    showToast('All notifications marked read.', 'info');
  }, [showToast]);

  const clearNotifications = useCallback(() => {
    if (!currentUser) return;
    setState((prev) => ({
      ...prev,
      notifications: prev.notifications.filter((n) => n.roleTarget !== currentUser.role && n.userId !== currentUser.id),
    }));
    showToast('Notifications cleared.', 'info');
  }, [currentUser, showToast]);

  const sendMessage: PlatformContextValue['sendMessage'] = useCallback(
    (threadId, text) => {
      if (!currentUser || !text.trim()) return { ok: false, message: 'Message cannot be empty.' };
      setState((prev) => ({
        ...prev,
        messages: prev.messages.map((t) =>
          t.id === threadId
            ? {
                ...t,
                messages: [
                  ...t.messages,
                  {
                    id: uid('M'),
                    senderId: currentUser.id,
                    senderName: currentUser.organizationName,
                    senderRole: currentUser.role,
                    text: text.trim(),
                    timestamp: nowIso(),
                  },
                ],
              }
            : t
        ),
      }));
      return { ok: true, message: 'Sent.' };
    },
    [currentUser]
  );

  const createSupportTicket: PlatformContextValue['createSupportTicket'] = useCallback(
    (category, subject, description) => {
      if (!currentUser) return { ok: false, message: 'Sign in required.' };
      const id = uid('TKT');
      setState((prev) => ({
        ...prev,
        supportTickets: [
          {
            id,
            userId: currentUser.id,
            userName: currentUser.organizationName,
            userRole: currentUser.role,
            category,
            subject,
            description,
            status: 'OPEN',
            createdAt: nowIso(),
          },
          ...prev.supportTickets,
        ],
      }));
      showToast('Support ticket submitted.', 'success');
      return { ok: true, message: 'Submitted.', id };
    },
    [currentUser, showToast]
  );

  const getAchievements = useCallback(
    (user: PlatformUser): AchievementBadge[] => {
      const donorDonations = state.donations.filter((d) => d.donorId === user.id && d.status !== 'DRAFT');
      const donorKg = donorDonations.reduce((acc, d) => acc + d.quantityKg, 0);
      const recvDistributions = state.distributions.filter((d) => d.receiverId === user.id);
      const recvBeneficiaries = recvDistributions.reduce((acc, d) => acc + d.beneficiariesCount, 0);
      const totalRescues =
        user.role === 'donor'
          ? donorDonations.length
          : user.role === 'receiver'
          ? state.claims.filter((c) => c.receiverId === user.id).length
          : user.role === 'delivery'
          ? user.completedDeliveries
          : state.donations.length;
      const totalMeals =
        user.role === 'donor'
          ? Math.round(donorKg * state.settings.mealConversionFactor)
          : user.role === 'receiver'
          ? recvBeneficiaries
          : Math.round(totalRescues * 48);

      return [
        {
          id: 'first-rescue',
          title: 'First Rescue',
          description: 'Complete your very first food rescue action on NourishLoop.',
          unlocked: totalRescues >= 1,
          progressText: `${Math.min(1, totalRescues)} / 1`,
        },
        {
          id: '100-meals',
          title: '100 Meals Saved',
          description: 'Contribute to rescuing or distributing at least 100 meals.',
          unlocked: totalMeals >= 100,
          progressText: `${Math.min(100, totalMeals)} / 100`,
        },
        {
          id: 'verified-trust',
          title: 'Verified Partner',
          description: 'Earn NourishLoop Trust & Safety verification.',
          unlocked: user.verificationStatus === 'VERIFIED',
          progressText: user.verificationStatus === 'VERIFIED' ? 'Verified' : 'Pending',
        },
        {
          id: 'community-champ',
          title: 'Community Champion',
          description: 'Impact 250+ meals or maintain consistent monthly rescues.',
          unlocked: totalMeals >= 250 || totalRescues >= 10,
          progressText: `${totalMeals} meals · ${totalRescues} rescues`,
        },
      ];
    },
    [state.claims, state.distributions, state.donations, state.settings.mealConversionFactor]
  );

  const resetDemoData = useCallback(() => {
    const fresh = resetPlatformState();
    setState(fresh);
    showToast('Demo data reset to initial seed state.', 'info');
  }, [showToast]);

  return (
    <PlatformContext.Provider
      value={{
        state,
        currentUser,
        isLiveApi: isLiveApiConfigured,
        apiLoading,
        apiError,
        wsConnected,
        toast,
        showToast,
        dismissToast,
        login,
        loginAsDemoEmail,
        logout,
        registerUser,
        markContactVerified,
        resubmitDocuments,
        updateProfile,
        createDonation,
        publishDraft,
        deleteDraft,
        cancelDonation,
        claimDonation,
        cancelClaim,
        addInventoryItem,
        recordDistribution,
        createFoodRequest,
        updateFoodRequestStatus,
        toggleDeliveryOnline,
        acceptMission,
        rejectMission,
        advanceDeliveryWorkflow,
        reportMissionIssue,
        updateUserVerification,
        updateDocumentStatus,
        flagDonation,
        updateComplaintStatus,
        createComplaint,
        updateSettings,
        resolveSupportTicket,
        getUnreadNotifications,
        markNotificationRead,
        markAllNotificationsRead,
        clearNotifications,
        sendMessage,
        createSupportTicket,
        getAchievements,
        resetDemoData,
      }}
    >
      {children}
    </PlatformContext.Provider>
  );
};

export function usePlatform() {
  const ctx = useContext(PlatformContext);
  if (!ctx) throw new Error('usePlatform must be used within PlatformProvider');
  return ctx;
}
