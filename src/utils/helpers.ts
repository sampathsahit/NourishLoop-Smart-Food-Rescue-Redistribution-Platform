import type {
  DeliveryWorkflowStep,
  Donation,
  DonationStatus,
  FoodRequest,
  PlatformSettings,
  ReceiverProfile,
  UrgencyLevel,
  VerificationStatus,
} from '../types/platform';

export function getDashboardPath(role: 'donor' | 'receiver' | 'delivery' | 'admin'): string {
  switch (role) {
    case 'donor':
      return '/donor/dashboard';
    case 'receiver':
      return '/receiver/dashboard';
    case 'delivery':
      return '/delivery/dashboard';
    case 'admin':
      return '/admin/dashboard';
  }
}

export function getRoleLabel(role: 'donor' | 'receiver' | 'delivery' | 'admin'): string {
  switch (role) {
    case 'donor':
      return 'Food Donor';
    case 'receiver':
      return 'NGO / Receiver';
    case 'delivery':
      return 'Delivery Partner';
    case 'admin':
      return 'Administrator';
  }
}

export const VERIFICATION_LABELS: Record<VerificationStatus, string> = {
  NOT_SUBMITTED: 'Not Submitted',
  PENDING_VERIFICATION: 'Pending Verification',
  UNDER_REVIEW: 'Under Review',
  ADDITIONAL_DOCS_REQUIRED: 'Additional Docs Required',
  VERIFIED: 'Verified',
  REJECTED: 'Rejected',
  SUSPENDED: 'Suspended',
  VERIFICATION_EXPIRED: 'Verification Expired',
};

export const DONATION_STATUS_LABELS: Record<DonationStatus, string> = {
  DRAFT: 'Draft',
  POSTED: 'Posted',
  CLAIMED: 'Claimed',
  DELIVERY_ASSIGNED: 'Delivery Assigned',
  PICKED_UP: 'Picked Up',
  IN_TRANSIT: 'In Transit',
  DELIVERED: 'Delivered',
  DISTRIBUTED: 'Distributed',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired',
};

export const WORKFLOW_STEPS: Array<{ key: DeliveryWorkflowStep; label: string }> = [
  { key: 'MISSION_ACCEPTED', label: 'Mission Accepted' },
  { key: 'TRAVELLING_TO_DONOR', label: 'Travelling to Donor' },
  { key: 'ARRIVED_AT_PICKUP', label: 'Arrived at Pickup' },
  { key: 'PICKUP_OTP_VERIFIED', label: 'Pickup OTP Verified' },
  { key: 'FOOD_COLLECTED', label: 'Food Collected' },
  { key: 'TRAVELLING_TO_NGO', label: 'Travelling to NGO' },
  { key: 'ARRIVED_AT_DESTINATION', label: 'Arrived at Destination' },
  { key: 'DROPOFF_OTP_VERIFIED', label: 'Drop-off OTP Verified' },
  { key: 'COMPLETED', label: 'Delivery Completed' },
];

export function computeUrgency(donation: Pick<Donation, 'pickupDeadline' | 'status' | 'storageCondition'>): UrgencyLevel {
  if (donation.status === 'EXPIRED') return 'EXPIRED';
  if (['DELIVERED', 'DISTRIBUTED', 'CANCELLED'].includes(donation.status)) return 'NORMAL';

  const msRemaining = new Date(donation.pickupDeadline).getTime() - Date.now();
  if (Number.isNaN(msRemaining)) return 'NORMAL';
  if (msRemaining <= 0) return 'EXPIRED';

  const hrs = msRemaining / (1000 * 60 * 60);
  if (hrs <= 2 || (donation.storageCondition === 'Hot (>60°C)' && hrs <= 3)) return 'CRITICAL';
  if (hrs <= 6) return 'URGENT';
  return 'NORMAL';
}

export function formatRemainingTime(isoDate: string): string {
  const diff = new Date(isoDate).getTime() - Date.now();
  if (Number.isNaN(diff)) return 'Check deadline';
  if (diff <= 0) return 'Expired';
  const totalMins = Math.floor(diff / 60000);
  if (totalMins < 60) return `${totalMins}m left`;
  const hrs = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hrs >= 24) {
    const days = Math.floor(hrs / 24);
    return `${days}d ${hrs % 24}h left`;
  }
  return `${hrs}h ${mins}m left`;
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatCurrency(amount: number): string {
  return `₹${amount.toLocaleString('en-IN', { maximumFractionDigits: 0 })}`;
}

export interface DonationMatchScore {
  score: number;
  reasons: string[];
}

export function scoreDonationForReceiver(
  donation: Donation,
  receiver: ReceiverProfile,
  requests: FoodRequest[]
): DonationMatchScore {
  let score = 42;
  const reasons: string[] = [];

  // Distance scoring
  if (donation.distanceKm <= 2.5) {
    score += 18;
    reasons.push(`Close proximity (${donation.distanceKm.toFixed(1)} km)`);
  } else if (donation.distanceKm <= 5) {
    score += 11;
    reasons.push(`Short transit (${donation.distanceKm.toFixed(1)} km)`);
  }

  // Matches active NGO request
  const matchingReq = requests.find(
    (r) => r.receiverId === receiver.id && r.status === 'OPEN' && r.category === donation.category
  );
  if (matchingReq) {
    score += 20;
    reasons.push(`Matches open request: ${matchingReq.title}`);
  }

  // Dietary compatibility
  const dietMatch = donation.dietaryTags.some((tag) =>
    receiver.dietaryRequirements.some((req) => tag.toLowerCase().includes(req.toLowerCase()) || req.toLowerCase().includes('any'))
  );
  if (dietMatch) {
    score += 10;
    reasons.push('Dietary preferences aligned');
  }

  // Storage capacity & refrigeration
  if (donation.quantityKg <= receiver.maxCapacityKg) {
    score += 6;
    reasons.push(`Fits capacity (${donation.quantityKg} / ${receiver.maxCapacityKg} kg)`);
  }
  if (donation.storageCondition.includes('Chilled') || donation.storageCondition.includes('Frozen')) {
    if (receiver.refrigerationAvailable) {
      score += 4;
      reasons.push('Cold storage available');
    } else {
      score -= 18;
      reasons.push('Requires refrigeration not listed on profile');
    }
  }

  // Urgency bonus so food gets rescued first
  const urgency = computeUrgency(donation);
  if (urgency === 'CRITICAL') {
    score += 5;
    reasons.push('Priority rescue window closing soon');
  } else if (urgency === 'EXPIRED') {
    score = 0;
    reasons.length = 0;
    reasons.push('Pickup deadline has passed');
  }

  return {
    score: Math.max(0, Math.min(99, score)),
    reasons: reasons.slice(0, 4),
  };
}

export function calculateImpact(kg: number, settings: PlatformSettings) {
  const meals = Math.round(kg * settings.mealConversionFactor);
  const co2SavedKg = Math.round(kg * settings.co2FactorKgPerKgFood * 10) / 10;
  return { kg: Math.round(kg * 10) / 10, meals, co2SavedKg };
}

export function evaluatePasswordStrength(pw: string): { score: number; label: string; color: string } {
  let score = 0;
  if (pw.length >= 8) score += 1;
  if (/[A-Z]/.test(pw)) score += 1;
  if (/[0-9]/.test(pw)) score += 1;
  if (/[^A-Za-z0-9]/.test(pw)) score += 1;
  if (score <= 1) return { score: 25, label: 'Weak', color: '#E07070' };
  if (score === 2) return { score: 50, label: 'Fair', color: '#E5C66A' };
  if (score === 3) return { score: 75, label: 'Good', color: '#47884C' };
  return { score: 100, label: 'Strong', color: '#78D680' };
}

export function downloadTextFile(filename: string, content: string, mime = 'text/csv;charset=utf-8;') {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function checkSafetyChecklistWarnings(
  checklist: Donation['safetyChecklist'],
  storageCondition: Donation['storageCondition'],
  tempNote?: string
): string | undefined {
  const missing = Object.values(checklist).filter((v) => !v).length;
  if (missing > 0) {
    return `${missing} food-handling checklist item(s) unchecked — flagged for manual review before dispatch.`;
  }
  if ((storageCondition.includes('Hot') || storageCondition.includes('Chilled') || storageCondition.includes('Frozen')) && !tempNote?.trim()) {
    return 'Temperature-sensitive storage selected without temperature log note — partner should verify on pickup.';
  }
  return undefined;
}
