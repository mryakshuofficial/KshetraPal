import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  strongPasswordSchema,
} from "@/schemas/auth";

const mockExchangeCodeForSession = vi.fn();
const mockSignOut = vi.fn();
const mockGetServerSessionSnapshot = vi.fn();
const mockActivateInvitation = vi.fn();

vi.mock("@/config/env", () => ({
  isSupabaseConfigured: () => true,
  getPublicEnv: () => ({
    NEXT_PUBLIC_APP_URL: "http://localhost:3000",
    NEXT_PUBLIC_SUPABASE_URL: undefined,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: undefined,
  }),
}));

vi.mock("@/lib/supabase/server", () => ({
  createSupabaseServerClient: async () => ({
    auth: {
      exchangeCodeForSession: mockExchangeCodeForSession,
      signOut: mockSignOut,
    },
  }),
}));

vi.mock("@/services/tenant.service", () => ({
  getServerSessionSnapshot: (...args: unknown[]) => mockGetServerSessionSnapshot(...args),
  isUserEmailVerified: (user: { email_confirmed_at?: string | null }) =>
    Boolean(user.email_confirmed_at),
  recordSecurityAuditLog: vi.fn(),
}));

vi.mock("@/services/onboarding-server.service", () => ({
  activateInvitationForAuthenticatedUser: (...args: unknown[]) => mockActivateInvitation(...args),
}));

import { updateSupabaseSession } from "@/lib/supabase/middleware";
import { completeAuthCallback } from "@/services/auth-server.service";

describe("authentication schemas, OAuth callback, and protected route redirects", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("validates login credentials and strong password complexity", () => {
    expect(
      loginSchema.safeParse({ email: "resident@example.com", password: "SecretPassword1" }).success
    ).toBe(true);
    expect(loginSchema.safeParse({ email: "not-an-email", password: "" }).success).toBe(false);

    expect(strongPasswordSchema.safeParse("weak").success).toBe(false);
    expect(strongPasswordSchema.safeParse("lowercaseonly1").success).toBe(false);
    expect(strongPasswordSchema.safeParse("StrongPass123").success).toBe(true);
  });

  it("validates forgot password and password reset matching rules", () => {
    expect(forgotPasswordSchema.safeParse({ email: "member@society.org" }).success).toBe(true);
    expect(forgotPasswordSchema.safeParse({ email: "invalid" }).success).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        password: "StrongPassword1",
        confirmPassword: "DifferentPassword1",
      }).success
    ).toBe(false);

    expect(
      resetPasswordSchema.safeParse({
        password: "StrongPassword1",
        confirmPassword: "StrongPassword1",
      }).success
    ).toBe(true);
  });

  it("rejects OAuth callback without code or with unverified email", async () => {
    const missingCode = await completeAuthCallback({
      code: null,
      nextPath: null,
      inviteToken: null,
    });
    expect(missingCode.ok).toBe(false);

    mockExchangeCodeForSession.mockResolvedValueOnce({
      data: {
        user: {
          id: "user-1",
          email: "unverified@example.com",
          email_confirmed_at: null,
        },
      },
      error: null,
    });

    const unverified = await completeAuthCallback({
      code: "pkce-code",
      nextPath: null,
      inviteToken: null,
    });
    expect(unverified.ok).toBe(false);
    expect(mockSignOut).toHaveBeenCalledTimes(1);
  });

  it("routes verified OAuth callback via server membership resolution and reset-password flow", async () => {
    mockExchangeCodeForSession.mockResolvedValueOnce({
      data: {
        user: {
          id: "user-1",
          email: "resident@oakridge.org",
          email_confirmed_at: "2026-12-15T00:00:00Z",
        },
      },
      error: null,
    });

    const resetFlow = await completeAuthCallback({
      code: "pkce-code",
      nextPath: "/reset-password",
      inviteToken: null,
    });
    expect(resetFlow).toEqual({ ok: true, data: { redirectTo: "/reset-password" } });

    mockExchangeCodeForSession.mockResolvedValueOnce({
      data: {
        user: {
          id: "user-1",
          email: "resident@oakridge.org",
          email_confirmed_at: "2026-12-15T00:00:00Z",
        },
      },
      error: null,
    });
    mockGetServerSessionSnapshot.mockResolvedValueOnce({
      ok: true,
      data: {
        user: {
          id: "user-1",
          email: "resident@oakridge.org",
          emailVerified: true,
          fullName: "Resident",
          isSuperAdmin: false,
        },
        memberships: [
          {
            communityId: "c1",
            communitySlug: "oakridge",
            communityName: "Oakridge",
            role: "resident",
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

    const portalFlow = await completeAuthCallback({
      code: "pkce-code",
      nextPath: "https://evil.example",
      inviteToken: null,
    });
    expect(portalFlow).toEqual({ ok: true, data: { redirectTo: "/c/oakridge/dashboard" } });
  });

  it("redirects unauthenticated access on protected routes to /login", async () => {
    const req = new NextRequest("http://localhost:3000/c/oakridge/dashboard");
    const response = await updateSupabaseSession(req);
    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe(
      "http://localhost:3000/login?next=%2Fc%2Foakridge%2Fdashboard"
    );

    const publicReq = new NextRequest("http://localhost:3000/features");
    const publicResponse = await updateSupabaseSession(publicReq);
    expect(publicResponse.status).toBe(200);
  });
});
