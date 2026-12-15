export type TenantRole = "platform_admin" | "tenant_admin" | "moderator" | "member";

/**
 * Server-verified tenant execution context.
 * Must only be constructed on the server from a verified user session and membership record.
 */
export interface TenantContext {
  tenantId: string;
  tenantSlug: string;
  userId: string;
  role: TenantRole;
}

export interface BrandThemeTokens {
  brandColor: string;
  brandHoverColor: string;
  brandForegroundColor: string;
  brandSoftColor: string;
}
