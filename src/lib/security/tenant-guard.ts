import type { PostLoginDestination } from "@/types/auth";
import type { ServiceResult } from "@/types/result";
import type { CommunityMembershipSummary, CommunityRole, TenantContext } from "@/types/tenant";
import { COMMUNITY_ADMIN_ROLES } from "@/types/tenant";

const ROLE_WEIGHT: Record<CommunityRole, number> = {
  family_member: 1,
  tenant: 2,
  resident: 3,
  service_provider: 4,
  staff: 5,
  security_guard: 6,
  committee_member: 7,
  treasurer: 8,
  chairman: 9,
  secretary: 10,
  community_owner: 11,
  super_admin: 12,
};

/**
 * Checks whether a verified TenantContext satisfies the minimum required role.
 */
export function hasRequiredRole(context: TenantContext, minimumRole: CommunityRole): boolean {
  return ROLE_WEIGHT[context.role] >= ROLE_WEIGHT[minimumRole];
}

export function isCommunityAdminRole(role: CommunityRole): boolean {
  return COMMUNITY_ADMIN_ROLES.includes(role);
}

/**
 * Guards server operations against missing tenant context or insufficient privileges.
 */
export function assertTenantRole(
  context: TenantContext | null,
  minimumRole: CommunityRole
): ServiceResult<TenantContext> {
  if (!context) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Verified tenant session is required.",
      },
    };
  }

  if (!hasRequiredRole(context, minimumRole)) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Insufficient permissions for this tenant operation.",
      },
    };
  }

  return { ok: true, data: context };
}

/**
 * Computes the authoritative post-login route strictly from server-resolved identity & memberships.
 */
export function resolvePostLoginDestination(params: {
  isSuperAdmin: boolean;
  memberships: ReadonlyArray<CommunityMembershipSummary>;
}): PostLoginDestination {
  if (params.isSuperAdmin) {
    return { kind: "super_admin", path: "/super-admin/dashboard" };
  }

  const active = params.memberships.filter((m) => m.status === "active");

  if (active.length === 1 && active[0]) {
    const primary = active[0];
    const isResidentPortalRole =
      primary.role === "resident" || primary.role === "tenant" || primary.role === "family_member";
    return {
      kind: "community",
      path: isResidentPortalRole
        ? `/c/${primary.communitySlug}/resident`
        : `/c/${primary.communitySlug}/dashboard`,
      communitySlug: primary.communitySlug,
    };
  }

  if (active.length > 1) {
    return { kind: "select_community", path: "/select-community" };
  }

  const hasPending = params.memberships.some((m) => m.status === "pending");
  if (hasPending) {
    return { kind: "pending_access", path: "/pending-access" };
  }

  const hasRevokedOrSuspended = params.memberships.some(
    (m) => m.status === "revoked" || m.status === "suspended"
  );
  if (hasRevokedOrSuspended) {
    return { kind: "no_access", path: "/no-access" };
  }

  return { kind: "account", path: "/account" };
}

/**
 * Verifies that an authenticated user holds an ACTIVE membership for the requested community slug.
 * Never trusts URL slug alone without server-verified membership data.
 */
export function verifyCommunityMembership(params: {
  userId: string;
  requestedSlug: string;
  memberships: ReadonlyArray<CommunityMembershipSummary>;
}): ServiceResult<TenantContext> {
  const normalizedSlug = params.requestedSlug.trim().toLowerCase();
  const match = params.memberships.find(
    (membership) =>
      membership.communitySlug.toLowerCase() === normalizedSlug && membership.status === "active"
  );

  if (!match) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "You do not have active access to this community.",
      },
    };
  }

  return {
    ok: true,
    data: {
      communityId: match.communityId,
      communitySlug: match.communitySlug,
      userId: params.userId,
      role: match.role,
    },
  };
}

/**
 * Validates an invitation before activation: must be pending, unexpired, and email-matched.
 */
export function evaluateInvitationAccess(params: {
  authenticatedEmail: string;
  emailVerified: boolean;
  invitationEmail: string;
  status: "pending" | "accepted" | "expired" | "revoked";
  expiresAtIso: string;
  nowMs?: number;
}): ServiceResult<{ normalizedEmail: string }> {
  if (!params.emailVerified) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "A verified email address is required before activating an invitation.",
      },
    };
  }

  if (params.status !== "pending") {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: `Invitation is no longer active (${params.status}).`,
      },
    };
  }

  const expiresMs = Date.parse(params.expiresAtIso);
  const currentMs = params.nowMs ?? Date.now();
  if (Number.isNaN(expiresMs) || expiresMs <= currentMs) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "This invitation has expired. Request a new invitation from your community admin.",
      },
    };
  }

  const authEmail = params.authenticatedEmail.trim().toLowerCase();
  const targetEmail = params.invitationEmail.trim().toLowerCase();

  if (!authEmail || authEmail !== targetEmail) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Signed-in email does not match the intended invitation recipient.",
      },
    };
  }

  return { ok: true, data: { normalizedEmail: authEmail } };
}

/**
 * Extracts a community slug from a future custom subdomain host (e.g. oakridge.kshetrapal.com).
 * Returns null for apex domains, www, or localhost development.
 */
export function extractSubdomainSlug(hostHeader: string | null, rootDomain: string): string | null {
  if (!hostHeader) {
    return null;
  }

  const hostname = hostHeader.split(":")[0]?.trim().toLowerCase();
  const normalizedRoot = rootDomain.trim().toLowerCase();
  if (!hostname || hostname === normalizedRoot || hostname === `www.${normalizedRoot}`) {
    return null;
  }

  const suffix = `.${normalizedRoot}`;
  if (!hostname.endsWith(suffix)) {
    return null;
  }

  const candidate = hostname.slice(0, -suffix.length);
  return /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(candidate) ? candidate : null;
}
