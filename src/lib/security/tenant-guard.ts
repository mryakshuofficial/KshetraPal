import type { ServiceResult } from "@/types/result";
import type { TenantContext, TenantRole } from "@/types/tenant";

const ROLE_WEIGHT: Record<TenantRole, number> = {
  member: 1,
  moderator: 2,
  tenant_admin: 3,
  platform_admin: 4,
};

/**
 * Checks whether a verified TenantContext satisfies the minimum required role.
 */
export function hasRequiredRole(context: TenantContext, minimumRole: TenantRole): boolean {
  return ROLE_WEIGHT[context.role] >= ROLE_WEIGHT[minimumRole];
}

/**
 * Guards server operations against missing tenant context or insufficient privileges.
 */
export function assertTenantRole(
  context: TenantContext | null,
  minimumRole: TenantRole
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
