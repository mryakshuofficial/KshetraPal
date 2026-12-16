import type { CommunityRole } from "@/types/tenant";

export interface CommunityRoleCapabilities {
  canManageFinance: boolean;
  canViewCommunityFinance: boolean;
  canManageComplaints: boolean;
  canManageSecurity: boolean;
  canManageStaff: boolean;
  canManageSalaries: boolean;
  canManageCommunication: boolean;
  canViewOwnBilling: boolean;
  canSubmitComplaints: boolean;
  canManageOwnVisitors: boolean;
  canViewNoticesAndPolls: boolean;
  canAccessResidentPortal: boolean;
  canManageAmenitiesAndEvents: boolean;
  canVerifyDirectoryProfiles: boolean;
  canManageParkingSlots: boolean;
  canModerateMarketplace: boolean;
  canCreateMarketplaceListing: boolean;
  canManageSafety: boolean;
  canManageDocuments: boolean;
  canManageAutomation: boolean;
  canManageBranding: boolean;
}

const FINANCE_MANAGERS: ReadonlyArray<CommunityRole> = [
  "super_admin",
  "community_owner",
  "treasurer",
];

const FINANCE_VIEWERS: ReadonlyArray<CommunityRole> = [
  "super_admin",
  "community_owner",
  "treasurer",
  "secretary",
  "chairman",
];

const OPERATIONS_MANAGERS: ReadonlyArray<CommunityRole> = [
  "super_admin",
  "community_owner",
  "secretary",
  "chairman",
  "committee_member",
];

const SECURITY_OPERATORS: ReadonlyArray<CommunityRole> = [
  "super_admin",
  "community_owner",
  "secretary",
  "chairman",
  "committee_member",
  "security_guard",
];

const SALARY_MANAGERS: ReadonlyArray<CommunityRole> = [
  "super_admin",
  "community_owner",
  "treasurer",
  "secretary",
];

const RESIDENT_PORTAL_ROLES: ReadonlyArray<CommunityRole> = [
  "community_owner",
  "secretary",
  "chairman",
  "treasurer",
  "committee_member",
  "resident",
  "tenant",
  "family_member",
];

export function getCommunityRoleCapabilities(role: CommunityRole): CommunityRoleCapabilities {
  return {
    canManageFinance: FINANCE_MANAGERS.includes(role),
    canViewCommunityFinance: FINANCE_VIEWERS.includes(role),
    canManageComplaints: OPERATIONS_MANAGERS.includes(role),
    canManageSecurity: SECURITY_OPERATORS.includes(role),
    canManageStaff: OPERATIONS_MANAGERS.includes(role),
    canManageSalaries: SALARY_MANAGERS.includes(role),
    canManageCommunication: OPERATIONS_MANAGERS.includes(role),
    canViewOwnBilling: RESIDENT_PORTAL_ROLES.includes(role),
    canSubmitComplaints: role !== "security_guard" && role !== "service_provider",
    canManageOwnVisitors: RESIDENT_PORTAL_ROLES.includes(role),
    canViewNoticesAndPolls: true,
    canAccessResidentPortal: RESIDENT_PORTAL_ROLES.includes(role),
    canManageAmenitiesAndEvents: OPERATIONS_MANAGERS.includes(role),
    canVerifyDirectoryProfiles: OPERATIONS_MANAGERS.includes(role),
    canManageParkingSlots: SECURITY_OPERATORS.includes(role),
    canModerateMarketplace: OPERATIONS_MANAGERS.includes(role),
    canCreateMarketplaceListing: role !== "security_guard",
    canManageSafety: SECURITY_OPERATORS.includes(role),
    canManageDocuments: OPERATIONS_MANAGERS.includes(role),
    canManageAutomation: OPERATIONS_MANAGERS.includes(role),
    canManageBranding: role === "community_owner" || role === "secretary" || role === "super_admin",
  };
}
