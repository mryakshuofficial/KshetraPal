import { describe, expect, it } from "vitest";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import {
  assertTenantRole,
  evaluateInvitationAccess,
  extractSubdomainSlug,
  resolvePostLoginDestination,
  verifyCommunityMembership,
} from "@/lib/security/tenant-guard";
import { slugSchema } from "@/schemas/common";

describe("security and tenant isolation guards", () => {
  it("allows safe local paths and blocks open redirects", () => {
    expect(sanitizeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/c/oakridge?tab=members")).toBe("/c/oakridge?tab=members");
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/\\evil")).toBe("/");
    expect(sanitizeRedirectPath(null, "/login")).toBe("/login");
  });

  it("enforces verified context and minimum role across the 12-role hierarchy", () => {
    const unauthenticated = assertTenantRole(null, "resident");
    expect(unauthenticated.ok).toBe(false);
    if (!unauthenticated.ok) {
      expect(unauthenticated.error.code).toBe("UNAUTHORIZED");
    }

    const residentResult = assertTenantRole(
      {
        communityId: "00000000-0000-0000-0000-000000000001",
        communitySlug: "oakridge",
        userId: "00000000-0000-0000-0000-000000000002",
        role: "resident",
      },
      "secretary"
    );
    expect(residentResult.ok).toBe(false);
    if (!residentResult.ok) {
      expect(residentResult.error.code).toBe("FORBIDDEN");
    }

    const secretaryResult = assertTenantRole(
      {
        communityId: "00000000-0000-0000-0000-000000000001",
        communitySlug: "oakridge",
        userId: "00000000-0000-0000-0000-000000000002",
        role: "secretary",
      },
      "committee_member"
    );
    expect(secretaryResult.ok).toBe(true);
  });

  it("prevents cross-tenant access and rejects non-active memberships", () => {
    const memberships = [
      {
        communityId: "c1",
        communitySlug: "oakridge",
        communityName: "Oakridge Society",
        role: "resident" as const,
        status: "active" as const,
      },
      {
        communityId: "c2",
        communitySlug: "banyan-park",
        communityName: "Banyan Park",
        role: "resident" as const,
        status: "pending" as const,
      },
    ];

    const allowed = verifyCommunityMembership({
      userId: "u1",
      requestedSlug: "oakridge",
      memberships,
    });
    expect(allowed.ok).toBe(true);

    const pendingBlocked = verifyCommunityMembership({
      userId: "u1",
      requestedSlug: "banyan-park",
      memberships,
    });
    expect(pendingBlocked.ok).toBe(false);

    const crossTenantBlocked = verifyCommunityMembership({
      userId: "u1",
      requestedSlug: "other-society",
      memberships,
    });
    expect(crossTenantBlocked.ok).toBe(false);
  });

  it("routes super admin, owner dashboard, resident portal, multi active, pending, personal account, and no-access users", () => {
    expect(resolvePostLoginDestination({ isSuperAdmin: true, memberships: [] })).toEqual({
      kind: "super_admin",
      path: "/super-admin/dashboard",
    });

    expect(
      resolvePostLoginDestination({
        isSuperAdmin: false,
        memberships: [
          {
            communityId: "c1",
            communitySlug: "oakridge",
            communityName: "Oakridge",
            role: "community_owner",
            status: "active",
          },
        ],
      })
    ).toEqual({
      kind: "community",
      path: "/c/oakridge/dashboard",
      communitySlug: "oakridge",
    });

    expect(
      resolvePostLoginDestination({
        isSuperAdmin: false,
        memberships: [
          {
            communityId: "c1",
            communitySlug: "oakridge",
            communityName: "Oakridge",
            role: "resident",
            status: "active",
          },
        ],
      })
    ).toEqual({
      kind: "community",
      path: "/c/oakridge/resident",
      communitySlug: "oakridge",
    });

    expect(
      resolvePostLoginDestination({
        isSuperAdmin: false,
        memberships: [
          {
            communityId: "c1",
            communitySlug: "oakridge",
            communityName: "Oakridge",
            role: "resident",
            status: "active",
          },
          {
            communityId: "c2",
            communitySlug: "pinewood",
            communityName: "Pinewood",
            role: "community_owner",
            status: "active",
          },
        ],
      })
    ).toEqual({ kind: "select_community", path: "/select-community" });

    expect(
      resolvePostLoginDestination({
        isSuperAdmin: false,
        memberships: [
          {
            communityId: "c1",
            communitySlug: "oakridge",
            communityName: "Oakridge",
            role: "resident",
            status: "pending",
          },
        ],
      })
    ).toEqual({ kind: "pending_access", path: "/pending-access" });

    expect(resolvePostLoginDestination({ isSuperAdmin: false, memberships: [] })).toEqual({
      kind: "account",
      path: "/account",
    });

    expect(
      resolvePostLoginDestination({
        isSuperAdmin: false,
        memberships: [
          {
            communityId: "c1",
            communitySlug: "oakridge",
            communityName: "Oakridge",
            role: "resident",
            status: "suspended",
          },
        ],
      })
    ).toEqual({
      kind: "no_access",
      path: "/no-access",
    });
  });

  it("enforces invitation email match, email verification, and expiry", () => {
    const future = new Date(Date.now() + 60 * 60 * 1000).toISOString();
    const past = new Date(Date.now() - 60 * 1000).toISOString();

    const valid = evaluateInvitationAccess({
      authenticatedEmail: "Resident@Example.com",
      emailVerified: true,
      invitationEmail: "resident@example.com",
      status: "pending",
      expiresAtIso: future,
    });
    expect(valid.ok).toBe(true);

    const mismatch = evaluateInvitationAccess({
      authenticatedEmail: "other@example.com",
      emailVerified: true,
      invitationEmail: "resident@example.com",
      status: "pending",
      expiresAtIso: future,
    });
    expect(mismatch.ok).toBe(false);
    if (!mismatch.ok) {
      expect(mismatch.error.code).toBe("FORBIDDEN");
    }

    const expired = evaluateInvitationAccess({
      authenticatedEmail: "resident@example.com",
      emailVerified: true,
      invitationEmail: "resident@example.com",
      status: "pending",
      expiresAtIso: past,
    });
    expect(expired.ok).toBe(false);
    if (!expired.ok) {
      expect(expired.error.code).toBe("CONFLICT");
    }
  });

  it("extracts subdomain slugs safely for future multi-domain deployments", () => {
    expect(extractSubdomainSlug("oakridge.kshetrapal.com", "kshetrapal.com")).toBe("oakridge");
    expect(extractSubdomainSlug("www.kshetrapal.com", "kshetrapal.com")).toBeNull();
    expect(extractSubdomainSlug("kshetrapal.com", "kshetrapal.com")).toBeNull();
    expect(slugSchema.safeParse("oakridge-commons").success).toBe(true);
    expect(slugSchema.safeParse("Oakridge_1").success).toBe(false);
  });
});
