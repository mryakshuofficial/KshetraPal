export const COMMUNITY_ROLES = [
  "super_admin",
  "community_owner",
  "secretary",
  "chairman",
  "treasurer",
  "committee_member",
  "security_guard",
  "staff",
  "service_provider",
  "resident",
  "tenant",
  "family_member",
] as const;

export type CommunityRole = (typeof COMMUNITY_ROLES)[number];

/**
 * Compatibility alias retained for existing tenant guard contracts.
 */
export type TenantRole = CommunityRole;

export const COMMUNITY_ADMIN_ROLES: ReadonlyArray<CommunityRole> = [
  "community_owner",
  "secretary",
  "chairman",
  "treasurer",
  "committee_member",
];

export const ROLE_LABELS: Record<CommunityRole, string> = {
  super_admin: "Super Admin",
  community_owner: "Community Owner",
  secretary: "Secretary",
  chairman: "Chairman",
  treasurer: "Treasurer",
  committee_member: "Committee Member",
  security_guard: "Security Guard",
  staff: "Staff",
  service_provider: "Service Provider",
  resident: "Resident",
  tenant: "Tenant",
  family_member: "Family Member",
};

export type MembershipStatus = "pending" | "active" | "suspended" | "revoked";

export interface CommunityMembershipSummary {
  communityId: string;
  communitySlug: string;
  communityName: string;
  role: CommunityRole;
  status: MembershipStatus;
}

/**
 * Server-verified tenant execution context.
 * Must only be constructed on the server from a verified user session and membership record.
 */
export interface TenantContext {
  communityId: string;
  communitySlug: string;
  userId: string;
  role: CommunityRole;
}

export type ThemePreference = "light" | "system" | "dark";

export interface CommunityBrandingConfig {
  communityName: string;
  logoUrl: string | null;
  primaryColor: string;
  secondaryColor: string;
  backgroundColor: string;
  themePreference: ThemePreference;
  welcomeMessage: string | null;
  faviconUrl: string | null;
}
