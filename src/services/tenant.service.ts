import { isSupabaseConfigured } from "@/config/env";
import { platformDefaultBranding } from "@/config/theme";
import {
  resolvePostLoginDestination,
  verifyCommunityMembership,
} from "@/lib/security/tenant-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type { SessionAccessSnapshot } from "@/types/auth";
import type { ServiceResult } from "@/types/result";
import type {
  CommunityBrandingConfig,
  CommunityMembershipSummary,
  CommunityRole,
  MembershipStatus,
  TenantContext,
  ThemePreference,
} from "@/types/tenant";

interface MembershipQueryRow {
  community_id: string;
  role_key: string;
  status: string;
  communities:
    | {
        slug: string;
        name: string;
        status: string;
      }
    | Array<{
        slug: string;
        name: string;
        status: string;
      }>
    | null;
}

export function isUserEmailVerified(user: {
  email_confirmed_at?: string | null;
  confirmed_at?: string | null;
  app_metadata?: Record<string, unknown>;
}): boolean {
  return Boolean(user.email_confirmed_at || user.confirmed_at);
}

/**
 * Resolves the authenticated user, profile flags, and community memberships strictly on the server.
 */
export async function getServerSessionSnapshot(): Promise<ServiceResult<SessionAccessSnapshot>> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Supabase authentication is not configured yet.",
      },
    };
  }

  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user || !user.email) {
    return {
      ok: false,
      error: {
        code: "UNAUTHORIZED",
        message: "Authentication required.",
      },
    };
  }

  const emailVerified = isUserEmailVerified(user);
  if (!emailVerified) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Please verify your email address before continuing.",
      },
    };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("full_name, is_super_admin, status")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.status === "suspended") {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Account access is currently suspended.",
      },
    };
  }

  const { data: membershipRows } = await supabase
    .from("community_memberships")
    .select("community_id, role_key, status, communities(slug, name, status)")
    .eq("user_id", user.id);

  const memberships: CommunityMembershipSummary[] = ((membershipRows ?? []) as MembershipQueryRow[])
    .map((row) => {
      const community = Array.isArray(row.communities) ? row.communities[0] : row.communities;
      if (!community || community.status !== "active") {
        return null;
      }
      return {
        communityId: row.community_id,
        communitySlug: community.slug,
        communityName: community.name,
        role: row.role_key as CommunityRole,
        status: row.status as MembershipStatus,
      };
    })
    .filter((item): item is CommunityMembershipSummary => item !== null);

  const isSuperAdmin = Boolean(profile?.is_super_admin);
  const destination = resolvePostLoginDestination({ isSuperAdmin, memberships });

  return {
    ok: true,
    data: {
      user: {
        id: user.id,
        email: user.email.toLowerCase(),
        emailVerified: isUserEmailVerified(user),
        fullName: profile?.full_name ?? null,
        isSuperAdmin,
      },
      memberships,
      destination,
    },
  };
}

export interface AuthorizedCommunityPortal {
  context: TenantContext;
  communityName: string;
  branding: CommunityBrandingConfig;
}

/**
 * Resolves and authorizes access to a community portal by slug.
 * Never relies on URL slug alone; verifies active membership in Supabase.
 */
export async function resolveAuthorizedCommunityPortal(
  requestedSlug: string
): Promise<ServiceResult<AuthorizedCommunityPortal>> {
  const snapshotResult = await getServerSessionSnapshot();
  if (!snapshotResult.ok) {
    return snapshotResult;
  }

  const verified = verifyCommunityMembership({
    userId: snapshotResult.data.user.id,
    requestedSlug,
    memberships: snapshotResult.data.memberships,
  });

  if (!verified.ok) {
    return verified;
  }

  const matchingSummary = snapshotResult.data.memberships.find(
    (item) => item.communityId === verified.data.communityId
  );

  const supabase = await createSupabaseServerClient();
  const { data: brandingRow } = await supabase
    .from("community_branding")
    .select(
      "community_name, logo_url, primary_color, secondary_color, accent_color, background_color, theme_preference, welcome_message, favicon_url"
    )
    .eq("community_id", verified.data.communityId)
    .maybeSingle();

  const communityName =
    brandingRow?.community_name ?? matchingSummary?.communityName ?? verified.data.communitySlug;

  const branding: CommunityBrandingConfig = {
    communityName,
    logoUrl: brandingRow?.logo_url ?? null,
    primaryColor: brandingRow?.primary_color ?? platformDefaultBranding.primaryColor,
    secondaryColor:
      brandingRow?.accent_color ??
      brandingRow?.secondary_color ??
      platformDefaultBranding.secondaryColor,
    backgroundColor: brandingRow?.background_color ?? platformDefaultBranding.backgroundColor,
    themePreference:
      (brandingRow?.theme_preference as ThemePreference | undefined) ??
      platformDefaultBranding.themePreference,
    welcomeMessage: brandingRow?.welcome_message ?? null,
    faviconUrl: brandingRow?.favicon_url ?? null,
  };

  return {
    ok: true,
    data: {
      context: verified.data,
      communityName,
      branding,
    },
  };
}

/**
 * Writes an append-only security audit record server-side without logging PII or secrets.
 */
export async function recordSecurityAuditLog(params: {
  communityId?: string | null;
  actorId?: string | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  metadata?: Record<string, string | number | boolean | null>;
}): Promise<void> {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return;
  }

  try {
    const admin = createSupabaseAdminClient();
    await admin.from("audit_logs").insert({
      community_id: params.communityId ?? null,
      actor_id: params.actorId ?? null,
      action: params.action,
      target_type: params.targetType,
      target_id: params.targetId ?? null,
      metadata: params.metadata ?? {},
    });
  } catch {
    // Audit helper never leaks raw DB errors or credentials to application responses.
  }
}
