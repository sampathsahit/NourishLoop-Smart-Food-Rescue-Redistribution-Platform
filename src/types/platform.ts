export type UserRole = 'donor' | 'receiver' | 'delivery' | 'admin';

export type VerificationStatus =
  | 'NOT_SUBMITTED'
  | 'PENDING_VERIFICATION'
  | 'UNDER_REVIEW'
  | 'ADDITIONAL_DOCS_REQUIRED'
  | 'VERIFIED'
  | 'REJECTED'
  | 'SUSPENDED'
  | 'VERIFICATION_EXPIRED';

export type DonationStatus =
  | 'DRAFT'
  | 'POSTED'
  | 'CLAIMED'
  | 'DELIVERY_ASSIGNED'
  | 'PICKED_UP'
  | 'IN_TRANSIT'
  | 'DELIVERED'
  | 'DISTRIBUTED'
  | 'CANCELLED'
  | 'EXPIRED';

export type FoodCategory =
  | 'Prepared Meals'
  | 'Fresh Vegetables'
  | 'Fruits'
  | 'Bakery Products'
  | 'Dairy Products'
  | 'Packaged Food'
  | 'Event Surplus'
  | 'Other';

export type UrgencyLevel = 'NORMAL' | 'URGENT' | 'CRITICAL' | 'EXPIRED';

export type DeliveryWorkflowStep =
  | 'MISSION_ACCEPTED'
  | 'TRAVELLING_TO_DONOR'
  | 'ARRIVED_AT_PICKUP'
  | 'PICKUP_OTP_VERIFIED'
  | 'FOOD_COLLECTED'
  | 'TRAVELLING_TO_NGO'
  | 'ARRIVED_AT_DESTINATION'
  | 'DROPOFF_OTP_VERIFIED'
  | 'COMPLETED';

export type DocumentStatus = 'PENDING' | 'VERIFIED' | 'REJECTED' | 'EXPIRED' | 'REUPLOAD_REQUIRED';

export interface VerificationDocument {
  id: string;
  label: string;
  category: string;
  maskedRef: string;
  fileName: string;
  uploadedAt: string;
  expiresAt?: string;
  status: DocumentStatus;
  notes?: string;
  duplicateFlag?: boolean;
}

export interface VerificationHistoryEntry {
  id: string;
  timestamp: string;
  actor: string;
  fromStatus: VerificationStatus;
  toStatus: VerificationStatus;
  note: string;
}

export interface BaseUser {
  id: string;
  role: UserRole;
  name: string;
  organizationName: string;
  email: string;
  phone: string;
  city: string;
  state: string;
  address: string;
  pinCode: string;
  latitude?: number;
  longitude?: number;
  avatarInitials: string;
  verificationStatus: VerificationStatus;
  rejectionReason?: string;
  adminNotes?: string;
  emailVerified: boolean;
  phoneVerified: boolean;
  createdAt: string;
  lastActiveAt: string;
  lastVerifiedAt?: string;
  nextReverificationAt?: string;
  documents: VerificationDocument[];
  verificationHistory: VerificationHistoryEntry[];
  suspiciousActivityFlag?: string;
}

export interface DonorProfile extends BaseUser {
  role: 'donor';
  organizationType:
    | 'Restaurant'
    | 'Hotel'
    | 'Bakery'
    | 'Supermarket'
    | 'Grocery store'
    | 'Catering business'
    | 'Event organizer'
    | 'Other';
  businessCategory: string;
  foodHandlingContact: string;
  operatingHours: string;
  fssaiNumberMasked?: string;
  avgMonthlyKg: number;
}

export interface ReceiverProfile extends BaseUser {
  role: 'receiver';
  organizationType: 'NGO' | 'Charitable Trust' | 'Shelter' | 'Community Kitchen';
  registrationNumberMasked: string;
  darpanIdMasked?: string;
  beneficiariesServed: number;
  dailyFoodRequirementKg: number;
  maxCapacityKg: number;
  storageAvailable: boolean;
  refrigerationAvailable: boolean;
  dietaryRequirements: string[];
  operatingHours: string;
  branchesCount: number;
}

export interface DeliveryProfile extends BaseUser {
  role: 'delivery';
  onboardingType: 'Individual gig worker' | 'Fleet or transport company';
  serviceArea: string;
  preferredHours: string;
  vehicleType: 'Electric Scooter' | 'Two-Wheeler' | 'Mini Van' | 'Refrigerated Van' | 'Cargo Cycle';
  vehicleRegMasked: string;
  licenceMasked?: string;
  vehicleCapacityKg: number;
  insulatedCarrier: boolean;
  payoutAccountMasked: string;
  isOnline: boolean;
  rating: number;
  onTimePct: number;
  reliabilityPct: number;
  completedDeliveries: number;
}

export interface AdminProfile extends BaseUser {
  role: 'admin';
  adminTitle: string;
  twoFactorEnabled: boolean;
}

export type PlatformUser = DonorProfile | ReceiverProfile | DeliveryProfile | AdminProfile;

export interface FoodSafetyChecklist {
  freshlyPreparedOrUnexpired: boolean;
  properTemperatureMaintained: boolean;
  cleanSealedPackaging: boolean;
  allergensLabeled: boolean;
  noContaminationObserved: boolean;
}

export interface DonationTimelineEvent {
  id: string;
  status: DonationStatus;
  timestamp: string;
  actor: string;
  note: string;
}

export interface Donation {
  id: string;
  title: string;
  donorId: string;
  donorName: string;
  donorCity: string;
  donorAddress: string;
  donorVerified: boolean;
  category: FoodCategory;
  description: string;
  imageUrl: string;
  quantity: number;
  quantityUnit: 'kg' | 'trays' | 'loaves' | 'portions' | 'boxes';
  quantityKg: number;
  estimatedServings: number;
  preparedAt?: string;
  bestBefore: string;
  pickupStart: string;
  pickupDeadline: string;
  storageCondition: 'Hot (>60°C)' | 'Chilled (0–5°C)' | 'Frozen (<-18°C)' | 'Ambient / Dry';
  temperatureNote?: string;
  allergens: string[];
  dietaryTags: string[];
  packagingType: string;
  handlingInstructions: string;
  contactPerson: string;
  distanceKm: number;
  mapCoords: { x: number; y: number };
  status: DonationStatus;
  safetyChecklist: FoodSafetyChecklist;
  safetyFlag?: string;
  claimedById?: string;
  claimedByName?: string;
  assignedDeliveryId?: string;
  deliveryPartnerId?: string;
  deliveryPartnerName?: string;
  pickupOtp: string;
  dropoffOtp: string;
  flaggedByAdmin?: boolean;
  flagReason?: string;
  createdAt: string;
  updatedAt: string;
  timeline: DonationTimelineEvent[];
}

export interface Claim {
  id: string;
  donationId: string;
  donationTitle: string;
  donorName: string;
  receiverId: string;
  receiverName: string;
  status: 'REQUESTED' | 'CONFIRMED' | 'ASSIGNED' | 'COMPLETED' | 'CANCELLED';
  needsDeliveryPartner: boolean;
  createdAt: string;
  notes?: string;
}

export interface DeliveryMission {
  id: string;
  donationId: string;
  donationTitle: string;
  donorId: string;
  donorName: string;
  pickupAddress: string;
  receiverId: string;
  receiverName: string;
  dropoffAddress: string;
  distanceKm: number;
  etaMinutes: number;
  quantityKg: number;
  pickupDeadline: string;
  estimatedEarnings: number;
  urgency: UrgencyLevel;
  status: 'AVAILABLE' | 'ACTIVE' | 'COMPLETED' | 'CANCELLED' | 'REJECTED';
  workflowStep: DeliveryWorkflowStep;
  assignedPartnerId?: string;
  assignedPartnerName?: string;
  pickupOtpVerified: boolean;
  dropoffOtpVerified: boolean;
  pickupPhotoNote?: string;
  dropoffPhotoNote?: string;
  delayReported?: string;
  issueReported?: string;
  createdAt: string;
  completedAt?: string;
  routeCoords: {
    pickup: { x: number; y: number };
    dropoff: { x: number; y: number };
  };
}

export interface InventoryItem {
  id: string;
  receiverId: string;
  donationId?: string;
  title: string;
  category: FoodCategory;
  quantityKg: number;
  remainingKg: number;
  distributedKg: number;
  receivedDate: string;
  useByDate: string;
  storageLocation: string;
}

export interface DistributionRecord {
  id: string;
  receiverId: string;
  inventoryItemId: string;
  itemTitle: string;
  category: FoodCategory;
  quantityKg: number;
  beneficiariesCount: number;
  location: string;
  distributedAt: string;
  notes?: string;
}

export interface FoodRequest {
  id: string;
  receiverId: string;
  receiverName: string;
  title: string;
  category: FoodCategory;
  quantityKg: number;
  beneficiariesCount: number;
  requiredDate: string;
  urgency: 'Normal' | 'Urgent' | 'Critical';
  deliveryPreference: 'Need Delivery Partner' | 'Self Pickup Available' | 'Either';
  status: 'OPEN' | 'PARTIAL' | 'FULFILLED' | 'CLOSED';
  createdAt: string;
}

export interface AppNotification {
  id: string;
  roleTarget: UserRole | 'ALL';
  userId?: string;
  type:
    | 'DONATION'
    | 'CLAIM'
    | 'DELIVERY'
    | 'VERIFICATION'
    | 'EXPIRY'
    | 'URGENT'
    | 'SYSTEM'
    | 'COMPLAINT';
  title: string;
  message: string;
  timestamp: string;
  read: boolean;
  link?: string;
}

export interface ComplaintRecord {
  id: string;
  type:
    | 'Conflicting claim'
    | 'Missed pickup'
    | 'Damaged food'
    | 'Late delivery'
    | 'NGO complaint'
    | 'Donor complaint'
    | 'Delivery partner complaint';
  reportedBy: string;
  reportedByRole: UserRole;
  targetName: string;
  donationId?: string;
  description: string;
  status: 'OPEN' | 'INVESTIGATING' | 'RESOLVED' | 'DISMISSED';
  adminNotes?: string;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  actorName: string;
  actorRole: UserRole;
  action: string;
  target: string;
  details: string;
  severity: 'info' | 'warning' | 'critical';
}

export interface MessageThread {
  id: string;
  subject: string;
  participants: Array<{ id: string; name: string; role: UserRole }>;
  donationId?: string;
  messages: Array<{
    id: string;
    senderId: string;
    senderName: string;
    senderRole: UserRole;
    text: string;
    timestamp: string;
  }>;
}

export interface SupportTicket {
  id: string;
  userId: string;
  userName: string;
  userRole: UserRole;
  category: string;
  subject: string;
  description: string;
  status: 'OPEN' | 'IN_PROGRESS' | 'RESOLVED';
  createdAt: string;
}

export interface PlatformSettings {
  mealConversionFactor: number; // meals per kg
  co2FactorKgPerKgFood: number; // illustrative CO2e saved per kg
  autoExpiryBufferMins: number;
  reverificationCycleDays: number;
  demoBannerEnabled: boolean;
  allowSelfClaimFallback: boolean;
}

export interface PlatformState {
  currentUserId: string | null;
  users: PlatformUser[];
  donations: Donation[];
  claims: Claim[];
  deliveries: DeliveryMission[];
  inventory: InventoryItem[];
  distributions: DistributionRecord[];
  foodRequests: FoodRequest[];
  notifications: AppNotification[];
  complaints: ComplaintRecord[];
  auditLogs: AuditLogEntry[];
  messages: MessageThread[];
  supportTickets: SupportTicket[];
  settings: PlatformSettings;
}
