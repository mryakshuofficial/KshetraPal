import type { CommunityMembershipSummary } from "@/types/tenant";

export interface AuthenticatedSessionUser {
  id: string;
  email: string;
  emailVerified: boolean;
  fullName: string | null;
  isSuperAdmin: boolean;
}

export type PostLoginDestination =
  | { kind: "super_admin"; path: "/super-admin/dashboard" }
  | {
      kind: "community";
      path: `/c/${string}/dashboard` | `/c/${string}/resident`;
      communitySlug: string;
    }
  | { kind: "select_community"; path: "/select-community" }
  | { kind: "pending_access"; path: "/pending-access" }
  | { kind: "account"; path: "/account" }
  | { kind: "no_access"; path: "/no-access" };

export interface InvitationValidationData {
  invitationId: string;
  communityId: string;
  communityName: string;
  communitySlug: string;
  email: string;
  roleKey: string;
  expiresAt: string;
}

export interface SessionAccessSnapshot {
  user: AuthenticatedSessionUser;
  memberships: CommunityMembershipSummary[];
  destination: PostLoginDestination;
}
