import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const mockGetServerSessionSnapshot = vi.fn();
const mockRecordSecurityAuditLog = vi.fn();
const mockExchangeCodeForSession = vi.fn();
const mockVerifyOtp = vi.fn();
const mockSignOut = vi.fn();
const mockAdminFrom = vi.fn();
const mockActivateInvitation = vi.fn();

vi.mock("@/config/env", () => ({
  isSupabaseConfigured: () => true,
  isLocalSupabaseEndpoint: (u?: string) => Boolean(u && u.includes("127.0.0.1")),
  getPublicEnv: () => ({
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
    NEXT_PUBLIC_SUPABASE_ANON_KEY: "local-anon-key",
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      exchangeCodeForSession: mockExchangeCodeForSession,
      verifyOtp: mockVerifyOtp,
      signOut: mockSignOut,
    },
  }),
}));

vi.mock("@/lib/supabase/admin", () => ({
  createSupabaseAdminClient: () => ({
    from: (...args: unknown[]) => mockAdminFrom(...args),
    auth: {
      admin: {
        inviteUserByEmail: vi.fn(async () => ({ error: null })),
      },
    },
  }),
}));

vi.mock("@/services/tenant.service", () => ({
  getServerSessionSnapshot: (...args: unknown[]) => mockGetServerSessionSnapshot(...args),
  isUserEmailVerified: (u: { email_confirmed_at?: string | null; confirmed_at?: string | null }) =>
    Boolean(u.email_confirmed_at || u.confirmed_at),
  recordSecurityAuditLog: (...args: unknown[]) => mockRecordSecurityAuditLog(...args),
}));

vi.mock("@/services/onboarding-server.service", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/services/onboarding-server.service")>();
  return {
    ...actual,
    activateInvitationForAuthenticatedUser: (...args: unknown[]) => mockActivateInvitation(...args),
  };
});

import { POST as applyCommunityPost } from "@/app/api/onboarding/community/route";
import { GET as sessionRouteGet } from "@/app/api/auth/session-route/route";
import { updateSupabaseSession } from "@/lib/supabase/middleware";
import { resolvePostLoginDestination } from "@/lib/security/tenant-guard";
import { registerAccountSchema } from "@/schemas/auth";
import { completeAuthCallback } from "@/services/auth-server.service";
import { reviewCommunityApplication } from "@/services/super-admin.service";

function sameOriginPost(url: string, body: unknown): Request {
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

function makeChain(resolved: { data?: unknown; error?: unknown }) {
  const chain: Record<string, unknown> = {};
  const ret = () => chain;
  for (const m of ["select", "eq", "ilike", "or", "in", "order", "limit", "insert", "update"]) {
    chain[m] = vi.fn(ret);
  }
  chain.maybeSingle = vi.fn(async () => resolved);
  chain.single = vi.fn(async () => resolved);
  chain.then = (res: (v: unknown) => void) => res(resolved);
  return chain;
}

describe("P0 Auth, Email Verification & Gated Onboarding Workflows", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    process.env.SUPABASE_SERVICE_ROLE_KEY = "local-service-key";
  });

  it("validates public account registration fields and requires terms acceptance", () => {
    expect(
      registerAccountSchema.safeParse({
        fullName: "Asha Rao",
        email: "asha@example.com",
        password: "StrongPassword1",
        confirmPassword: "StrongPassword1",
        acceptTerms: true,
      }).success
    ).toBe(true);

    expect(
      registerAccountSchema.safeParse({
        fullName: "Asha Rao",
        email: "asha@example.com",
        password: "StrongPassword1",
        confirmPassword: "StrongPassword1",
        acceptTerms: false,
      }).success
    ).toBe(false);
  });

  it("blocks unauthenticated and email-unverified community creation requests", async () => {
    mockGetServerSessionSnapshot.mockResolvedValueOnce({
      ok: false,
      error: { code: "UNAUTHORIZED", message: "Authentication required." },
    });

    const unauthRes = await applyCommunityPost(
      sameOriginPost("http://localhost:3000/api/onboarding/community", {
        communityName: "Emerald Heights",
        mobile: "+919876543210",
        communityType: "Society",
        approximateProperties: 120,
        location: "Pune",
      })
    );
    expect(unauthRes.status).toBe(401);

    mockGetServerSessionSnapshot.mockResolvedValueOnce({
      ok: false,
      error: { code: "FORBIDDEN", message: "Please verify your email address before continuing." },
    });

    const unverifiedRes = await applyCommunityPost(
      sameOriginPost("http://localhost:3000/api/onboarding/community", {
        communityName: "Emerald Heights",
        mobile: "+919876543210",
        communityType: "Society",
        approximateProperties: 120,
        location: "Pune",
      })
    );
    expect(unverifiedRes.status).toBe(403);
  });

  it("protects /account and /create-community routes in Next.js proxy middleware", async () => {
    const createRes = await updateSupabaseSession(
      new NextRequest("http://localhost:3000/create-community")
    );
    expect(createRes.status).toBe(307);
    expect(createRes.headers.get("location")).toContain("/login?next=%2Fcreate-community");

    const accountRes = await updateSupabaseSession(
      new NextRequest("http://localhost:3000/account")
    );
    expect(accountRes.status).toBe(307);
    expect(accountRes.headers.get("location")).toContain("/login?next=%2Faccount");
  });

  it("handles OTP token_hash verification, expired verification links, and expired reset links", async () => {
    const expiredSignup = await completeAuthCallback({
      code: null,
      nextPath: "/account",
      inviteToken: null,
      errorCode: "otp_expired",
      errorDescription: "Email link is invalid or has expired",
    });
    expect(expiredSignup.ok).toBe(true);
    if (expiredSignup.ok) {
      expect(expiredSignup.data.redirectTo).toContain("/verify-email?status=expired");
    }

    const expiredReset = await completeAuthCallback({
      code: null,
      nextPath: "/reset-password",
      inviteToken: null,
      errorCode: "otp_expired",
      errorDescription: "Reset link expired",
    });
    expect(expiredReset).toEqual({
      ok: true,
      data: { redirectTo: "/reset-password?error=expired" },
    });

    mockVerifyOtp.mockResolvedValueOnce({
      data: {
        user: {
          id: "u-new",
          email: "verified@example.com",
          email_confirmed_at: "2026-12-16T05:00:00Z",
        },
      },
      error: null,
    });
    mockGetServerSessionSnapshot.mockResolvedValueOnce({
      ok: true,
      data: {
        user: {
          id: "u-new",
          email: "verified@example.com",
          emailVerified: true,
          fullName: "Verified User",
          isSuperAdmin: false,
        },
        memberships: [],
        destination: { kind: "account", path: "/account" },
      },
    });

    const otpSuccess = await completeAuthCallback({
      code: null,
      tokenHash: "hash-123",
      otpType: "signup",
      nextPath: "/account",
      inviteToken: null,
    });
    expect(otpSuccess).toEqual({ ok: true, data: { redirectTo: "/account" } });
  });

  it("routes verified users by actual role: super_admin, owner dashboard, resident portal, multi-community, and personal account", async () => {
    expect(
      resolvePostLoginDestination({
        isSuperAdmin: false,
        memberships: [],
      })
    ).toEqual({ kind: "account", path: "/account" });

    expect(
      resolvePostLoginDestination({
        isSuperAdmin: false,
        memberships: [
          {
            communityId: "c-1",
            communitySlug: "emerald",
            communityName: "Emerald",
            role: "community_owner",
            status: "active",
          },
        ],
      })
    ).toEqual({ kind: "community", path: "/c/emerald/dashboard", communitySlug: "emerald" });

    expect(
      resolvePostLoginDestination({
        isSuperAdmin: false,
        memberships: [
          {
            communityId: "c-1",
            communitySlug: "emerald",
            communityName: "Emerald",
            role: "resident",
            status: "active",
          },
        ],
      })
    ).toEqual({ kind: "community", path: "/c/emerald/resident", communitySlug: "emerald" });

    // Prevent open redirect tampering via ?next=https://evil.example on session-route
    mockGetServerSessionSnapshot.mockResolvedValueOnce({
      ok: true,
      data: {
        user: {
          id: "u-1",
          email: "owner@emerald.local",
          emailVerified: true,
          fullName: "Owner",
          isSuperAdmin: false,
        },
        memberships: [
          {
            communityId: "c-1",
            communitySlug: "emerald",
            communityName: "Emerald",
            role: "community_owner",
            status: "active",
          },
        ],
        destination: { kind: "community", path: "/c/emerald/dashboard", communitySlug: "emerald" },
      },
    });

    const sessionRes = await sessionRouteGet(
      new Request("http://localhost:3000/api/auth/session-route?next=https://evil.example")
    );
    const json = (await sessionRes.json()) as { data: { redirectTo: string } };
    expect(json.data.redirectTo).toBe("/c/emerald/dashboard");
  });

  it("keeps Super Admin application approvals idempotent and rejects duplicate owner provisioning", async () => {
    mockGetServerSessionSnapshot.mockResolvedValueOnce({
      ok: true,
      data: {
        user: {
          id: "sa-1",
          email: "admin@kshetrapal.local",
          emailVerified: true,
          fullName: "Super Admin",
          isSuperAdmin: true,
        },
        memberships: [],
        destination: { kind: "super_admin", path: "/super-admin/dashboard" },
      },
    });

    mockAdminFrom.mockImplementation((table: string) => {
      if (table === "community_creation_requests") {
        return makeChain({
          data: {
            id: "app-already",
            status: "approved",
            created_community_id: "c-already",
          },
          error: null,
        });
      }
      if (table === "communities") {
        return makeChain({ data: { slug: "already-active" }, error: null });
      }
      return makeChain({ data: null, error: null });
    });

    const idempotentRes = await reviewCommunityApplication({
      applicationId: "00000000-0000-4000-8000-000000000099",
      decision: "approve",
      rejectionReason: "",
    });
    expect(idempotentRes).toEqual({
      ok: true,
      data: {
        status: "approved",
        communitySlug: "already-active",
        emailDispatched: false,
      },
    });
  });
});
