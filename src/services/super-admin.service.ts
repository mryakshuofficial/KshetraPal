import { randomBytes } from "node:crypto";
import { getPublicEnv, isSupabaseConfigured } from "@/config/env";
import { platformDefaultBranding } from "@/config/theme";
import { dispatchPortalAccessEmail } from "@/lib/email/transactional";
import { sha256Hex } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { ReviewCommunityApplicationInput } from "@/schemas/auth";
import { getServerSessionSnapshot, recordSecurityAuditLog } from "@/services/tenant.service";
import type {
  AnalyticsBucket,
  CommunityCreationRequestItem,
  PlatformAuditLogItem,
  PlatformSettingItem,
  RecentCommunityItem,
  SuperAdminDashboardData,
} from "@/types/governance";
import type { ServiceResult } from "@/types/result";

export function toSlugCandidate(name: string): string {
  const cleaned = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);

  return cleaned.length >= 2 ? cleaned : "community";
}

function groupByMonth(dates: string[], tone: "brand" | "accent" = "brand"): AnalyticsBucket[] {
  const counts = new Map<string, number>();
  for (const iso of dates) {
    const label = iso.slice(0, 7);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-6)
    .map(([label, value]) => ({ label, value, tone }));
}

function groupByDay(dates: string[], tone: "brand" | "accent" = "brand"): AnalyticsBucket[] {
  const counts = new Map<string, number>();
  for (const iso of dates) {
    const label = iso.slice(0, 10);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-7)
    .map(([label, value]) => ({ label, value, tone }));
}

function groupByField(
  items: ReadonlyArray<string>,
  tone: "brand" | "accent" = "brand"
): AnalyticsBucket[] {
  const counts = new Map<string, number>();
  for (const key of items) {
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return Array.from(counts.entries())
    .sort(([, a], [, b]) => b - a)
    .map(([label, value]) => ({ label, value, tone }));
}

async function generateUniqueCommunitySlug(baseName: string): Promise<string> {
  const admin = createSupabaseAdminClient();
  const base = toSlugCandidate(baseName);

  for (let attempt = 0; attempt < 10; attempt++) {
    const candidate = attempt === 0 ? base : `${base}-${attempt + 1}`;
    const { data } = await admin
      .from("communities")
      .select("id")
      .eq("slug", candidate)
      .maybeSingle();

    if (!data) {
      return candidate;
    }
  }

  return `${base}-${randomBytes(3).toString("hex")}`;
}

export async function requireSuperAdminSession() {
  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    return session;
  }
  if (!session.data.user.isSuperAdmin) {
    return {
      ok: false as const,
      error: { code: "FORBIDDEN" as const, message: "Super Admin access required." },
    };
  }
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false as const,
      error: {
        code: "INTERNAL_ERROR" as const,
        message: "Server Supabase configuration is incomplete.",
      },
    };
  }
  return session;
}

export async function getSuperAdminDashboardData(): Promise<
  ServiceResult<SuperAdminDashboardData>
> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  const admin = createSupabaseAdminClient();

  const [communitiesRes, applicationsRes, auditRes, settingsRes, usersCountRes, propsCountRes] =
    await Promise.all([
      admin
        .from("communities")
        .select("id, slug, name, community_type, location, status, created_at")
        .order("created_at", { ascending: false }),
      admin
        .from("community_creation_requests")
        .select(
          "id, community_name, applicant_name, email, mobile, community_type, approximate_properties, location, message, status, rejection_reason, created_community_id, reviewed_at, created_at"
        )
        .order("created_at", { ascending: false })
        .limit(100),
      admin
        .from("audit_logs")
        .select("id, community_id, action, target_type, target_id, metadata, created_at")
        .order("created_at", { ascending: false })
        .limit(25),
      admin
        .from("platform_settings")
        .select("key, value, description")
        .order("key", { ascending: true }),
      admin.from("profiles").select("id", { count: "exact", head: true }),
      admin.from("properties").select("id", { count: "exact", head: true }),
    ]);

  const communities = communitiesRes.data ?? [];
  const applications = (applicationsRes.data ?? []).map((row): CommunityCreationRequestItem => ({
    id: row.id,
    communityName: row.community_name,
    applicantName: row.applicant_name,
    email: row.email,
    mobile: row.mobile,
    communityType: row.community_type,
    approximateProperties: row.approximate_properties,
    location: row.location,
    message: row.message,
    status: row.status,
    rejectionReason: row.rejection_reason,
    createdCommunityId: row.created_community_id,
    reviewedAt: row.reviewed_at,
    createdAt: row.created_at,
  }));

  const recentActivity = (auditRes.data ?? []).map((row): PlatformAuditLogItem => ({
    id: row.id,
    communityId: row.community_id,
    action: row.action,
    targetType: row.target_type,
    targetId: row.target_id,
    metadata: (row.metadata as Record<string, unknown>) ?? {},
    createdAt: row.created_at,
  }));

  const recentCommunities = communities.slice(0, 6).map((row): RecentCommunityItem => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    communityType: row.community_type,
    location: row.location,
    status: row.status,
    createdAt: row.created_at,
  }));

  const platformSettings = (settingsRes.data ?? []).map((row): PlatformSettingItem => ({
    key: row.key,
    value: (row.value as Record<string, unknown>) ?? {},
    description: row.description,
  }));

  const activeCount = communities.filter((c) => c.status === "active").length;
  const suspendedCount = communities.filter((c) => c.status === "suspended").length;
  const archivedCount = communities.filter((c) => c.status === "archived").length;

  return {
    ok: true,
    data: {
      stats: {
        totalCommunities: communities.length,
        activeCommunities: activeCount,
        pendingApplications: applications.filter((a) => a.status === "pending").length,
        suspendedCommunities: suspendedCount,
        totalUsers: usersCountRes.count ?? 0,
        totalProperties: propsCountRes.count ?? 0,
      },
      analytics: {
        communityGrowth: groupByMonth(
          communities.map((c) => c.created_at),
          "brand"
        ),
        registrationTrends: groupByMonth(
          applications.map((a) => a.createdAt),
          "accent"
        ),
        typeDistribution: groupByField(
          communities.map((c) => c.community_type),
          "brand"
        ),
        activityByDay: groupByDay(
          recentActivity.map((e) => e.createdAt),
          "accent"
        ),
        statusCounts: {
          active: activeCount,
          suspended: suspendedCount,
          archived: archivedCount,
        },
      },
      recentCommunities,
      applications,
      recentActivity,
      platformSettings,
      adminProfile: {
        id: session.data.user.id,
        email: session.data.user.email,
        fullName: session.data.user.fullName,
      },
    },
  };
}

/**
 * Allows only an authenticated Super Admin to approve or reject a community creation request.
 * Approval creates the community, initializes community branding & default modules,
 * and issues a Community Owner invite.
 */
export async function reviewCommunityApplication(input: ReviewCommunityApplicationInput): Promise<
  ServiceResult<{
    status: "approved" | "rejected";
    communitySlug?: string;
    invitationPath?: string;
    emailDispatched?: boolean;
  }>
> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  const admin = createSupabaseAdminClient();
  const { data: appRow } = await admin
    .from("community_creation_requests")
    .select("*")
    .eq("id", input.applicationId)
    .maybeSingle();

  if (!appRow) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Community application was not found." },
    };
  }

  if (appRow.status === "approved" && input.decision === "approve" && appRow.created_community_id) {
    const { data: existingCommunity } = await admin
      .from("communities")
      .select("slug")
      .eq("id", appRow.created_community_id)
      .maybeSingle();

    return {
      ok: true,
      data: {
        status: "approved",
        communitySlug: existingCommunity?.slug,
        emailDispatched: false,
      },
    };
  }

  if (appRow.status !== "pending") {
    return {
      ok: false,
      error: { code: "CONFLICT", message: `Application is already ${appRow.status}.` },
    };
  }

  const nowIso = new Date().toISOString();

  if (input.decision === "reject") {
    const { error } = await admin
      .from("community_creation_requests")
      .update({
        status: "rejected",
        rejection_reason: input.rejectionReason.trim(),
        reviewed_by: session.data.user.id,
        reviewed_at: nowIso,
      })
      .eq("id", appRow.id);

    if (error) {
      return {
        ok: false,
        error: { code: "INTERNAL_ERROR", message: "Failed to reject application." },
      };
    }

    await recordSecurityAuditLog({
      actorId: session.data.user.id,
      action: "platform.community_application.rejected",
      targetType: "community_creation_request",
      targetId: appRow.id,
    });

    return { ok: true, data: { status: "rejected" } };
  }

  const slug = await generateUniqueCommunitySlug(appRow.community_name);

  const { data: community, error: communityError } = await admin
    .from("communities")
    .insert({
      slug,
      name: appRow.community_name,
      community_type: appRow.community_type,
      location: appRow.location,
      approximate_units: appRow.approximate_properties,
      description: appRow.message ?? null,
      status: "active",
      created_by: session.data.user.id,
    })
    .select("id, slug, name")
    .single();

  if (communityError || !community) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Failed to create community." } };
  }

  await Promise.all([
    admin.from("community_branding").insert({
      community_id: community.id,
      community_name: community.name,
      primary_color: platformDefaultBranding.primaryColor,
      secondary_color: platformDefaultBranding.secondaryColor,
      background_color: platformDefaultBranding.backgroundColor,
      theme_preference: platformDefaultBranding.themePreference,
      welcome_message: `Welcome to ${community.name}.`,
    }),
    admin.from("community_modules").insert([
      {
        community_id: community.id,
        module_key: "core_onboarding",
        enabled: true,
        updated_by: session.data.user.id,
      },
      {
        community_id: community.id,
        module_key: "property_management",
        enabled: true,
        updated_by: session.data.user.id,
      },
    ]),
  ]);

  const rawToken = randomBytes(24).toString("hex");
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

  let existingProfile: { id: string } | null = null;
  if (appRow.applicant_user_id) {
    existingProfile = { id: appRow.applicant_user_id };
  } else {
    const { data: profileByEmail } = await admin
      .from("profiles")
      .select("id")
      .eq("email", appRow.email.toLowerCase())
      .maybeSingle();
    existingProfile = profileByEmail;
  }

  let emailDispatched = false;
  const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";

  if (existingProfile) {
    const { data: dupOwner } = await admin
      .from("community_memberships")
      .select("id")
      .eq("community_id", community.id)
      .eq("user_id", existingProfile.id)
      .maybeSingle();

    if (!dupOwner) {
      await admin.from("community_memberships").insert({
        community_id: community.id,
        user_id: existingProfile.id,
        role_key: "community_owner",
        status: "active",
        invited_by: session.data.user.id,
        activated_at: nowIso,
      });
    }

    await admin.from("community_invitations").insert({
      community_id: community.id,
      email: appRow.email.toLowerCase(),
      role_key: "community_owner",
      token_hash: tokenHash,
      status: "accepted",
      accepted_by: existingProfile.id,
      accepted_at: nowIso,
      expires_at: expiresAt,
      invited_by: session.data.user.id,
    });

    const mailRes = await dispatchPortalAccessEmail({
      email: appRow.email.toLowerCase(),
      redirectTo: `${appUrl}/auth/confirm?next=${encodeURIComponent(`/c/${community.slug}/dashboard`)}`,
    });
    emailDispatched = mailRes.dispatched;
  } else {
    await admin.from("community_invitations").insert({
      community_id: community.id,
      email: appRow.email.toLowerCase(),
      role_key: "community_owner",
      token_hash: tokenHash,
      status: "pending",
      expires_at: expiresAt,
      invited_by: session.data.user.id,
    });

    const inviteRedirect = `${appUrl}/auth/confirm?invite=${encodeURIComponent(rawToken)}`;
    const { error: inviteEmailError } = await admin.auth.admin.inviteUserByEmail(
      appRow.email.toLowerCase(),
      {
        redirectTo: inviteRedirect,
        data: { full_name: appRow.applicant_name },
      }
    );
    emailDispatched = !inviteEmailError;
  }

  await admin
    .from("community_creation_requests")
    .update({
      status: "approved",
      reviewed_by: session.data.user.id,
      reviewed_at: nowIso,
      created_community_id: community.id,
    })
    .eq("id", appRow.id);

  await recordSecurityAuditLog({
    communityId: community.id,
    actorId: session.data.user.id,
    action: "platform.community_application.approved",
    targetType: "community",
    targetId: community.id,
    metadata: { slug: community.slug },
  });

  return {
    ok: true,
    data: {
      status: "approved",
      communitySlug: community.slug,
      invitationPath: `/register?token=${rawToken}`,
      emailDispatched,
    },
  };
}
