import { describe, expect, it } from "vitest";
import { sanitizeRedirectPath } from "@/lib/security/redirect";
import { assertTenantRole } from "@/lib/security/tenant-guard";
import { slugSchema } from "@/schemas/common";

describe("security foundation guards", () => {
  it("allows safe local paths and blocks open redirects", () => {
    expect(sanitizeRedirectPath("/dashboard")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/c/oakridge?tab=members")).toBe("/c/oakridge?tab=members");
    expect(sanitizeRedirectPath("https://evil.example")).toBe("/");
    expect(sanitizeRedirectPath("//evil.example")).toBe("/");
    expect(sanitizeRedirectPath("/\\evil")).toBe("/");
    expect(sanitizeRedirectPath(null, "/login")).toBe("/login");
  });

  it("enforces verified context and minimum role", () => {
    const unauthenticated = assertTenantRole(null, "member");
    expect(unauthenticated.ok).toBe(false);
    if (!unauthenticated.ok) {
      expect(unauthenticated.error.code).toBe("UNAUTHORIZED");
    }

    const memberResult = assertTenantRole(
      {
        tenantId: "00000000-0000-0000-0000-000000000001",
        tenantSlug: "oakridge",
        userId: "00000000-0000-0000-0000-000000000002",
        role: "member",
      },
      "tenant_admin"
    );
    expect(memberResult.ok).toBe(false);
    if (!memberResult.ok) {
      expect(memberResult.error.code).toBe("FORBIDDEN");
    }

    const adminResult = assertTenantRole(
      {
        tenantId: "00000000-0000-0000-0000-000000000001",
        tenantSlug: "oakridge",
        userId: "00000000-0000-0000-0000-000000000002",
        role: "tenant_admin",
      },
      "moderator"
    );
    expect(adminResult.ok).toBe(true);
  });

  it("validates community slugs strictly", () => {
    expect(slugSchema.safeParse("oakridge-commons").success).toBe(true);
    expect(slugSchema.safeParse("Oakridge_1").success).toBe(false);
    expect(slugSchema.safeParse("a").success).toBe(false);
  });
});
