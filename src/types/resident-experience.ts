export interface FamilyMemberItem {
  id: string;
  fullName: string;
  relationship: string;
  ageGroup: string;
  occupation: string | null;
  canApproveVisitors: boolean;
  canBookAmenities: boolean;
  canViewBills: boolean;
  canRaiseComplaints: boolean;
  status: string;
}

export interface ResidentHouseholdData {
  household: {
    id: string;
    propertyId: string | null;
    householdName: string;
    occupancyRole: "owner" | "tenant" | "family";
    preferredSimpleMode: boolean;
    bloodGroup: string | null;
    emergencyContactName: string;
    emergencyContactPhone: string;
    privacySettings: {
      showVehicleToSecurity: boolean;
      allowDirectoryListing: boolean;
      allowSkillSharing: boolean;
      shareEmergencyContact: boolean;
    };
    notificationPreferences: {
      notices: boolean;
      bills: boolean;
      visitors: boolean;
      events: boolean;
      amenities: boolean;
    };
  } | null;
  familyMembers: FamilyMemberItem[];
  myProperties: Array<{
    id: string;
    propertyNumber: string;
    propertyType: string;
    occupancyStatus: string;
  }>;
}

export interface ProfessionalProfileItem {
  id: string;
  membershipId: string;
  displayName: string;
  occupation: string;
  profession: string;
  businessName: string | null;
  skills: string[];
  servicesOffered: string | null;
  education: string | null;
  experienceYears: number | null;
  serviceAvailability: string;
  directoryVisibility: string;
  consentGranted: boolean;
  verifiedByAdmin: boolean;
  maskedContactEnabled: boolean;
  isOwnProfile: boolean;
}

export interface ProfessionalContactRequestItem {
  id: string;
  profileId: string;
  subject: string;
  message: string;
  preferredChannel: string;
  status: string;
  createdAt: string;
  isIncoming: boolean;
}

export interface VehicleItem {
  id: string;
  propertyId: string | null;
  vehicleType: "car" | "bike" | "bicycle" | "ev";
  registrationNumber: string;
  vehicleModel: string;
  color: string | null;
  assignedParkingSlotId: string | null;
  status: string;
}

export interface ParkingSlotItem {
  id: string;
  slotCode: string;
  zoneLabel: string | null;
  slotType: string;
  assignedPropertyId: string | null;
  isEvReady: boolean;
  evChargerStatus: string | null;
  status: string;
}

export interface ParkingTransferItem {
  id: string;
  slotId: string;
  fromPropertyId: string | null;
  toPropertyId: string | null;
  reason: string;
  status: string;
  createdAt: string;
}

export interface ParkingViolationItem {
  id: string;
  slotId: string | null;
  vehicleRegistration: string;
  violationType: string;
  description: string;
  status: string;
  createdAt: string;
}

export interface VehicleEntryLogItem {
  id: string;
  registrationNumber: string;
  direction: string;
  gateName: string;
  createdAt: string;
}

export interface EvChargingBookingItem {
  id: string;
  slotId: string;
  vehicleId: string | null;
  startsAt: string;
  endsAt: string;
  queuePosition: number;
  status: string;
  isOwn: boolean;
}

export interface AmenityItem {
  id: string;
  name: string;
  amenityType: string;
  location: string | null;
  capacity: number;
  slotDurationMinutes: number;
  requiresApproval: boolean;
  cancellationNoticeHours: number;
  bookingRules: string | null;
  status: string;
}

export interface AmenityBookingItem {
  id: string;
  amenityId: string;
  startsAt: string;
  endsAt: string;
  purpose: string;
  guestCount: number;
  status: string;
  cancellationReason: string | null;
  isOwn: boolean;
}

export interface CommunityEventItem {
  id: string;
  title: string;
  category: string;
  description: string;
  venue: string;
  buildingScope: string | null;
  startsAt: string;
  endsAt: string;
  maxCapacity: number;
  estimatedBudget: number;
  actualExpense: number;
  status: string;
  registeredCount: number;
  userRegistered: boolean;
  userVolunteerRole: string | null;
}

export interface ResidentHubData {
  preferredSimpleMode: boolean;
  myProperties: Array<{
    id: string;
    propertyNumber: string;
    propertyType: string;
    ownershipStatus: string;
  }>;
  familyCount: number;
  vehicleCount: number;
  openBillsCount: number;
  openBillsBalance: number;
  openComplaintsCount: number;
  activeVisitorsCount: number;
  upcomingBookingsCount: number;
  recentNotices: Array<{
    id: string;
    title: string;
    category: string;
    priority: string;
    createdAt: string;
  }>;
  upcomingEvents: CommunityEventItem[];
  activePolls: Array<{
    id: string;
    title: string;
    closesAt: string;
    totalVotes: number;
    userVotedOptionId: string | null;
  }>;
  activityFeed: Array<{
    id: string;
    kind: "notice" | "event" | "poll" | "booking";
    title: string;
    subtitle: string;
    timestamp: string;
  }>;
  notifications: Array<{ id: string; label: string; category: string; createdAt: string }>;
}
