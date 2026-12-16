export interface SosAlertItem {
  id: string;
  emergencyType: "medical" | "fire" | "security" | "lift_entrapment" | "other";
  customTypeLabel: string | null;
  locationNote: string;
  status: "triggered" | "acknowledged" | "responding" | "resolved" | "false_alarm";
  triggeredByName: string;
  resolutionNote: string | null;
  dispatchChannelNote: string;
  createdAt: string;
}

export interface BloodDonorItem {
  id: string;
  membershipId: string;
  memberName: string;
  bloodGroup: string;
  isAvailable: boolean;
  consentGranted: boolean;
  contactPreference: string;
  isOwnProfile: boolean;
}

export interface BloodDonationRequestItem {
  id: string;
  donorProfileId: string;
  bloodGroupNeeded: string;
  urgency: string;
  status: string;
  note: string | null;
  requesterName: string;
  createdAt: string;
}

export interface MedicalResponderItem {
  membershipId: string;
  name: string;
  profession: string;
  emergencyAvailable: boolean;
}

export interface SeniorCheckinItem {
  id: string;
  membershipId: string;
  memberName: string;
  scheduleHour: number;
  checkedInDate: string;
  status: "checked_in" | "missed" | "escalated" | "resolved";
  note: string | null;
}

export interface ChildSafetyProfileItem {
  id: string;
  parentMembershipId: string;
  childName: string;
  ageYears: number;
  authorizedGuardians: string[];
  exitAlertEnabled: boolean;
}

export interface ChildExitRequestItem {
  id: string;
  childProfileId: string;
  childName: string;
  guardianName: string;
  gateName: string;
  status: "pending_parent" | "approved" | "denied" | "completed";
  createdAt: string;
}

export interface SafetyHubData {
  canManageSafety: boolean;
  actorMembershipId: string;
  sosAlerts: SosAlertItem[];
  bloodDonors: BloodDonorItem[];
  bloodRequests: BloodDonationRequestItem[];
  medicalResponders: MedicalResponderItem[];
  seniorCheckins: SeniorCheckinItem[];
  childProfiles: ChildSafetyProfileItem[];
  childExitRequests: ChildExitRequestItem[];
}

export interface GateSyncEventItem {
  id: string;
  clientEventId: string;
  eventType: string;
  syncStatus: string;
  conflictReason: string | null;
  clientRecordedAt: string;
}

export interface PatrolLogItem {
  id: string;
  checkpointName: string;
  patrolStatus: "clear" | "issue_flagged";
  notes: string | null;
  patrolledAt: string;
}

export interface ShiftHandoverItem {
  id: string;
  gateName: string;
  incomingGuardName: string;
  keysHandedOver: string | null;
  pendingIncidentsSummary: string | null;
  status: "handed_over" | "acknowledged";
  handedOverAt: string;
}

export interface StaffPassportItem {
  id: string;
  passportCode: string;
  fullName: string;
  designation: string;
  policeVerificationStatus: "not_submitted" | "pending" | "verified" | "expired";
  externalShareConsent: boolean;
  employmentSummary: Array<{ society: string; role: string; period: string }>;
}

export interface EvStationItem {
  id: string;
  stationCode: string;
  locationZone: string;
  connectorType: string;
  powerKw: number;
  ratePerKwh: number;
  idleFeePerHour: number;
  status: "available" | "occupied" | "maintenance" | "offline";
}

export interface CommunityDocumentItem {
  id: string;
  category: string;
  title: string;
  description: string | null;
  visibility: "community_all" | "committee_only" | "owner_only" | "restricted_private";
  storagePath: string;
  mimeType: string;
  fileSizeBytes: number;
  currentVersion: number;
  expiresOn: string | null;
  createdAt: string;
}

export interface CommunityAssetItem {
  id: string;
  assetTag: string;
  name: string;
  category: string;
  locationText: string;
  purchaseDate: string | null;
  purchaseCost: number | null;
  vendorName: string | null;
  warrantyUntil: string | null;
  amcProvider: string | null;
  amcUntil: string | null;
  status: "active" | "under_maintenance" | "retired" | "disposed";
}

export interface AutomationWorkflowItem {
  id: string;
  name: string;
  triggerEvent: string;
  actionType: string;
  isEnabled: boolean;
  retryLimit: number;
  createdAt: string;
}

export interface AutomationExecutionItem {
  id: string;
  workflowId: string;
  status: string;
  attemptCount: number;
  errorMessage: string | null;
  executedAt: string;
}

export interface SustainabilityMetricItem {
  id: string;
  category: "solar" | "rainwater" | "waste" | "water_conservation" | "recycling";
  metricLabel: string;
  metricValue: number;
  unit: string;
  recordedOn: string;
}

export interface CommunityInitiativeItem {
  id: string;
  initiativeType:
    "volunteering" | "senior_assistance" | "kids_activity" | "skill_exchange" | "eco_drive";
  title: string;
  description: string;
  scheduledFor: string | null;
  pointsReward: number;
  participantCount: number;
  status: string;
}

export interface PrivacyDataRequestItem {
  id: string;
  requestType: "export" | "correction" | "deletion";
  details: string;
  status: "pending" | "completed" | "rejected";
  createdAt: string;
}
