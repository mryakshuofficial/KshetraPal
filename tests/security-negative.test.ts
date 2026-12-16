import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetServerSessionSnapshot = vi.fn();
const mockResolveAuthorizedCommunityPortal = vi.fn();

vi.mock("@/config/env", () => ({
  isSupabaseConfigured: () => true,
  getPublicEnv: () => ({
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-anon-placeholder",
  }),
}));

vi.mock("@/services/tenant.service", () => ({
  getServerSessionSnapshot: (...args: unknown[]) => mockGetServerSessionSnapshot(...args),
  resolveAuthorizedCommunityPortal: (...args: unknown[]) =>
    mockResolveAuthorizedCommunityPortal(...args),
  recordSecurityAuditLog: vi.fn(),
}));

import { GET as sessionRouteGet } from "@/app/api/auth/session-route/route";
import { POST as accessReviewPost } from "@/app/api/c/[communitySlug]/access-requests/review/route";
import { POST as regLinksPost } from "@/app/api/c/[communitySlug]/registration-links/route";
import { POST as activatePost } from "@/app/api/onboarding/activate/route";
import { POST as superAdminReviewPost } from "@/app/api/super-admin/applications/review/route";
import {
  assertTenantRole,
  evaluateInvitationAccess,
  resolvePostLoginDestination,
  verifyCommunityMembership,
} from "@/lib/security/tenant-guard";
import { reviewResidentAccessRequest } from "@/services/community-admin.service";
import { reviewCommunityApplication } from "@/services/super-admin.service";

function sameOriginRequest(url: string, body: unknown): Request {
  return new Request(url, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      origin: "http://localhost:3000",
      host: "localhost:3000",
    },
    body: JSON.stringify(body),
  });
}

describe("negative security & tenant isolation guarantees", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SUPABASE_SERVICE_ROLE_KEY = "local-service-role-placeholder";
  });

  it("1. resident cannot access another society", () => {
    const result = verifyCommunityMembership({
      userId: "resident-1",
      requestedSlug: "emerald-towers",
      memberships: [
        {
          communityId: "c-oak",
          communitySlug: "oakridge",
          communityName: "Oakridge",
          role: "resident",
          status: "active",
        },
      ],
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("FORBIDDEN");
    }
  });

  it("2. community admin cannot become super admin", async () => {
    const roleCheck = assertTenantRole(
      {
        communityId: "c-oak",
        communitySlug: "oakridge",
        userId: "owner-1",
        role: "community_owner",
      },
      "super_admin"
    );
    expect(roleCheck.ok).toBe(false);

    mockGetServerSessionSnapshot.mockResolvedValueOnce({
      ok: true,
      data: {
        user: {
          id: "owner-1",
          email: "owner@oakridge.local",
          emailVerified: true,
          fullName: "Owner",
          isSuperAdmin: false,
        },
        memberships: [
          {
            communityId: "c-oak",
            communitySlug: "oakridge",
            communityName: "Oakridge",
            role: "community_owner",
            status: "active",
          },
        ],
        destination: {
          kind: "community",
          path: "/c/oakridge/dashboard",
          communitySlug: "oakridge",
        },
      },
    });

    const escalationAttempt = await reviewCommunityApplication({
      applicationId: "00000000-0000-4000-8000-000000000001",
      decision: "approve",
      rejectionReason: "",
    });
    expect(escalationAttempt.ok).toBe(false);
    if (!escalationAttempt.ok) {
      expect(escalationAttempt.error.code).toBe("FORBIDDEN");
    }
  });

  it("3. pending member cannot access community dashboard", () => {
    const memberships = [
      {
        communityId: "c-oak",
        communitySlug: "oakridge",
        communityName: "Oakridge",
        role: "resident" as const,
        status: "pending" as const,
      },
    ];

    expect(
      verifyCommunityMembership({
        userId: "user-pending",
        requestedSlug: "oakridge",
        memberships,
      }).ok
    ).toBe(false);

    expect(resolvePostLoginDestination({ isSuperAdmin: false, memberships }).path).toBe(
      "/pending-access"
    );
  });

  it("4. revoked or suspended member cannot access community dashboard", () => {
    const memberships = [
      {
        communityId: "c-oak",
        communitySlug: "oakridge",
        communityName: "Oakridge",
        role: "resident" as const,
        status: "revoked" as const,
      },
      {
        communityId: "c-pine",
        communitySlug: "pinewood",
        communityName: "Pinewood",
        role: "tenant" as const,
        status: "suspended" as const,
      },
    ];

    expect(
      verifyCommunityMembership({
        userId: "user-revoked",
        requestedSlug: "oakridge",
        memberships,
      }).ok
    ).toBe(false);

    expect(resolvePostLoginDestination({ isSuperAdmin: false, memberships }).path).toBe(
      "/no-access"
    );
  });

  it("5. expired invitation cannot activate", () => {
    const result = evaluateInvitationAccess({
      authenticatedEmail: "resident@oakridge.local",
      emailVerified: true,
      invitationEmail: "resident@oakridge.local",
      status: "pending",
      expiresAtIso: new Date(Date.now() - 60_000).toISOString(),
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("CONFLICT");
    }
  });

  it("6. non-admin resident cannot approve access requests or change memberships", async () => {
    mockResolveAuthorizedCommunityPortal.mockResolvedValueOnce({
      ok: true,
      data: {
        context: {
          communityId: "c-oak",
          communitySlug: "oakridge",
          userId: "resident-1",
          role: "resident",
        },
        communityName: "Oakridge",
        branding: {
          communityName: "Oakridge",
          logoUrl: null,
          primaryColor: "#173F35",
          secondaryColor: "#D96B3B",
          backgroundColor: "#F7F5EF",
          themePreference: "light",
          welcomeMessage: null,
          faviconUrl: null,
        },
      },
    });

    const result = await reviewResidentAccessRequest({
      communitySlug: "oakridge",
      input: {
        requestId: "00000000-0000-4000-8000-000000000002",
        decision: "approve",
        rejectionReason: "",
      },
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("FORBIDDEN");
    }
  });

  it("7. public unauthenticated users cannot access protected APIs", async () => {
    mockGetServerSessionSnapshot.mockResolvedValue({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Authentication required." },
    });
    mockResolveAuthorizedCommunityPortal.mockResolvedValue({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Authentication required." },
    });

    const sessionRes = await sessionRouteGet(
      new Request("http://localhost:3000/api/auth/session-route")
    );
    expect(sessionRes.status).toBe(401);

    const saRes = await superAdminReviewPost(
      sameOriginRequest("http://localhost:3000/api/super-admin/applications/review", {
        applicationId: "00000000-0000-4000-8000-000000000001",
        decision: "approve",
      })
    );
    expect(saRes.status).toBe(401);

    const regLinkRes = await regLinksPost(
      sameOriginRequest("http://localhost:3000/api/c/oakridge/registration-links", {
        label: "Tower A",
      }),
      { params: Promise.resolve({ communitySlug: "oakridge" }) }
    );
    expect(regLinkRes.status).toBe(401);

    const accessReviewRes = await accessReviewPost(
      sameOriginRequest("http://localhost:3000/api/c/oakridge/access-requests/review", {
        requestId: "00000000-0000-4000-8000-000000000002",
        decision: "approve",
      }),
      { params: Promise.resolve({ communitySlug: "oakridge" }) }
    );
    expect(accessReviewRes.status).toBe(401);

    const activateRes = await activatePost(
      sameOriginRequest("http://localhost:3000/api/onboarding/activate", {
        token: "abcdefghijklmnop",
        fullName: "Public Attacker",
      })
    );
    expect(activateRes.status).toBe(401);
  });
});
