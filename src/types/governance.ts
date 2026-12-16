export interface PlatformStats {
  totalCommunities: number;
  activeCommunities: number;
  pendingApplications: number;
  suspendedCommunities: number;
  totalUsers: number;
  totalProperties: number;
}

export interface AnalyticsBucket {
  label: string;
  value: number;
  tone?: "brand" | "accent";
}

export interface SuperAdminAnalytics {
  communityGrowth: AnalyticsBucket[];
  registrationTrends: AnalyticsBucket[];
  typeDistribution: AnalyticsBucket[];
  activityByDay: AnalyticsBucket[];
  statusCounts: {
    active: number;
    suspended: number;
    archived: number;
  };
}

export interface CommunityCreationRequestItem {
  id: string;
  communityName: string;
  applicantName: string;
  email: string;
  mobile: string;
  communityType: string;
  approximateProperties: number;
  location: string;
  message: string | null;
  status: "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  createdCommunityId: string | null;
  reviewedAt: string | null;
  createdAt: string;
}

export interface PlatformAuditLogItem {
  id: string;
  communityId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
}

export interface PlatformSettingItem {
  key: string;
  value: Record<string, unknown>;
  description: string | null;
}

export interface RecentCommunityItem {
  id: string;
  slug: string;
  name: string;
  communityType: string;
  location: string | null;
  status: "active" | "suspended" | "archived";
  createdAt: string;
}

export interface SuperAdminDashboardData {
  stats: PlatformStats;
  analytics: SuperAdminAnalytics;
  recentCommunities: RecentCommunityItem[];
  applications: CommunityCreationRequestItem[];
  recentActivity: PlatformAuditLogItem[];
  platformSettings: PlatformSettingItem[];
  adminProfile: {
    id: string;
    email: string;
    fullName: string | null;
  };
}

export interface CommunityDirectoryItem {
  id: string;
  slug: string;
  name: string;
  communityType: string;
  location: string | null;
  approximateUnits: number | null;
  status: "active" | "suspended" | "archived";
  memberCount: number;
  propertyCount: number;
  ownerEmail: string | null;
  createdAt: string;
}

export interface CommunityDetailData {
  id: string;
  slug: string;
  name: string;
  communityType: string;
  location: string | null;
  approximateUnits: number | null;
  description: string | null;
  propertyHierarchyMode: "flexible" | "multi_tower" | "sector_plot" | "direct_units";
  status: "active" | "suspended" | "archived";
  suspensionReason: string | null;
  suspendedAt: string | null;
  createdAt: string;
  owner: {
    email: string;
    fullName: string | null;
  } | null;
  memberCount: number;
  propertyCount: number;
  branding: {
    communityName: string;
    primaryColor: string;
    secondaryColor: string;
    backgroundColor: string;
    themePreference: string;
    welcomeMessage: string | null;
    logoUrl: string | null;
  } | null;
  modules: Array<{
    moduleKey: string;
    enabled: boolean;
  }>;
  activity: PlatformAuditLogItem[];
}

export interface PlatformUserDirectoryItem {
  id: string;
  email: string;
  fullName: string | null;
  isSuperAdmin: boolean;
  status: string;
  createdAt: string;
  memberships: Array<{
    communitySlug: string;
    communityName: string;
    roleKey: string;
    status: string;
  }>;
}

export interface RegistrationLinkSummary {
  id: string;
  label: string;
  defaultRoleKey: string;
  isActive: boolean;
  expiresAt: string | null;
  createdAt: string;
}

export interface ResidentAccessRequestItem {
  id: string;
  fullName: string;
  email: string;
  mobile: string;
  buildingBlock: string | null;
  floorNumber: string | null;
  unitLabel: string;
  propertyType: string | null;
  occupancyType: string | null;
  householdSize: number | null;
  relationship: string | null;
  occupation: string | null;
  householdDetails: string | null;
  vehicles: string[];
  emergencyContact: { name?: string; phone?: string } | null;
  bloodGroup: string | null;
  bloodGroupConsent: boolean;
  professionalSkills: string | null;
  privacyConsent: boolean;
  correctionRequestNote: string | null;
  status: "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  createdAt: string;
}
