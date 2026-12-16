import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  CommunityLifecycleActionInput,
  ToggleCommunityModuleInput,
  UpdateCommunityPlatformDetailsInput,
  UpdatePlatformSettingInput,
} from "@/schemas/super-admin";
import { requireSuperAdminSession } from "@/services/super-admin.service";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type {
  CommunityDetailData,
  CommunityDirectoryItem,
  PlatformAuditLogItem,
  PlatformSettingItem,
  PlatformUserDirectoryItem,
} from "@/types/governance";
import type { ServiceResult } from "@/types/result";

export interface CommunityDirectoryFilters {
  query?: string;
  communityType?: string;
  status?: string;
  createdFrom?: string;
  createdTo?: string;
  page?: number;
  pageSize?: number;
}

export async function listCommunitiesDirectory(filters: CommunityDirectoryFilters): Promise<
  ServiceResult<{
    items: CommunityDirectoryItem[];
    total: number;
    page: number;
    pageSize: number;
  }>
> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  const page = Math.max(1, filters.page ?? 1);
  const pageSize = Math.min(50, Math.max(1, filters.pageSize ?? 12));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("communities")
    .select("id, slug, name, community_type, location, approximate_units, status, created_at", {
      count: "exact",
    })
    .order("created_at", { ascending: false });

  if (filters.query?.trim()) {
    query = query.ilike("name", `%${filters.query.trim()}%`);
  }
  if (filters.communityType?.trim()) {
    query = query.eq("community_type", filters.communityType.trim());
  }
  if (filters.status?.trim()) {
    query = query.eq("status", filters.status.trim());
  }
  if (filters.createdFrom?.trim()) {
    query = query.gte("created_at", `${filters.createdFrom.trim()}T00:00:00Z`);
  }
  if (filters.createdTo?.trim()) {
    query = query.lte("created_at", `${filters.createdTo.trim()}T23:59:59Z`);
  }

  const { data: rows, count, error } = await query.range(from, to);
  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Unable to query community directory." },
    };
  }

  const communityIds = (rows ?? []).map((r) => r.id);
  const [membershipsRes, propertiesRes] =
    communityIds.length > 0
      ? await Promise.all([
          admin
            .from("community_memberships")
            .select("community_id, role_key, status, profiles(email)")
            .in("community_id", communityIds),
          admin.from("properties").select("community_id").in("community_id", communityIds),
        ])
      : [{ data: [] }, { data: [] }];

  const memberCountMap = new Map<string, number>();
  const ownerEmailMap = new Map<string, string>();
  for (const row of membershipsRes.data ?? []) {
    if (row.status === "active") {
      memberCountMap.set(row.community_id, (memberCountMap.get(row.community_id) ?? 0) + 1);
    }
    if (row.role_key === "community_owner" && !ownerEmailMap.has(row.community_id)) {
      const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
      if (profile && typeof profile.email === "string") {
        ownerEmailMap.set(row.community_id, profile.email);
      }
    }
  }

  const propCountMap = new Map<string, number>();
  for (const row of propertiesRes.data ?? []) {
    propCountMap.set(row.community_id, (propCountMap.get(row.community_id) ?? 0) + 1);
  }

  const items: CommunityDirectoryItem[] = (rows ?? []).map((row) => ({
    id: row.id,
    slug: row.slug,
    name: row.name,
    communityType: row.community_type,
    location: row.location,
    approximateUnits: row.approximate_units,
    status: row.status,
    memberCount: memberCountMap.get(row.id) ?? 0,
    propertyCount: propCountMap.get(row.id) ?? 0,
    ownerEmail: ownerEmailMap.get(row.id) ?? null,
    createdAt: row.created_at,
  }));

  return {
    ok: true,
    data: {
      items,
      total: count ?? items.length,
      page,
      pageSize,
    },
  };
}

export async function getCommunityDetailForSuperAdmin(
  communityId: string
): Promise<ServiceResult<CommunityDetailData>> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  const admin = createSupabaseAdminClient();
  const [commRes, brandRes, modRes, memberRes, propCountRes, auditRes] = await Promise.all([
    admin.from("communities").select("*").eq("id", communityId).maybeSingle(),
    admin.from("community_branding").select("*").eq("community_id", communityId).maybeSingle(),
    admin
      .from("community_modules")
      .select("module_key, enabled")
      .eq("community_id", communityId)
      .order("module_key", { ascending: true }),
    admin
      .from("community_memberships")
      .select("role_key, status, profiles(email, full_name)")
      .eq("community_id", communityId),
    admin
      .from("properties")
      .select("id", { count: "exact", head: true })
      .eq("community_id", communityId),
    admin
      .from("audit_logs")
      .select("id, community_id, action, target_type, target_id, metadata, created_at")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  if (!commRes.data) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Community was not found." },
    };
  }

  const memberships = memberRes.data ?? [];
  const ownerRow = memberships.find((m) => m.role_key === "community_owner");
  const ownerProfile = ownerRow
    ? Array.isArray(ownerRow.profiles)
      ? ownerRow.profiles[0]
      : ownerRow.profiles
    : null;

  return {
    ok: true,
    data: {
      id: commRes.data.id,
      slug: commRes.data.slug,
      name: commRes.data.name,
      communityType: commRes.data.community_type,
      location: commRes.data.location,
      approximateUnits: commRes.data.approximate_units,
      description: commRes.data.description,
      propertyHierarchyMode: commRes.data.property_hierarchy_mode,
      status: commRes.data.status,
      suspensionReason: commRes.data.suspension_reason,
      suspendedAt: commRes.data.suspended_at,
      createdAt: commRes.data.created_at,
      owner:
        ownerProfile && typeof ownerProfile.email === "string"
          ? {
              email: ownerProfile.email,
              fullName: typeof ownerProfile.full_name === "string" ? ownerProfile.full_name : null,
            }
          : null,
      memberCount: memberships.filter((m) => m.status === "active").length,
      propertyCount: propCountRes.count ?? 0,
      branding: brandRes.data
        ? {
            communityName: brandRes.data.community_name,
            primaryColor: brandRes.data.primary_color,
            secondaryColor: brandRes.data.secondary_color,
            backgroundColor: brandRes.data.background_color,
            themePreference: brandRes.data.theme_preference,
            welcomeMessage: brandRes.data.welcome_message,
            logoUrl: brandRes.data.logo_url,
          }
        : null,
      modules: (modRes.data ?? []).map((m) => ({
        moduleKey: m.module_key,
        enabled: m.enabled,
      })),
      activity: (auditRes.data ?? []).map((a): PlatformAuditLogItem => ({
        id: a.id,
        communityId: a.community_id,
        action: a.action,
        targetType: a.target_type,
        targetId: a.target_id,
        metadata: (a.metadata as Record<string, unknown>) ?? {},
        createdAt: a.created_at,
      })),
    },
  };
}

export async function updateCommunityPlatformDetails(
  input: UpdateCommunityPlatformDetailsInput
): Promise<ServiceResult<{ updated: true }>> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("communities")
    .update({
      name: input.name,
      community_type: input.communityType,
      location: input.location || null,
      approximate_units: input.approximateUnits ?? null,
      description: input.description || null,
      property_hierarchy_mode: input.propertyHierarchyMode,
    })
    .eq("id", input.communityId);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not update community details." },
    };
  }

  await recordSecurityAuditLog({
    communityId: input.communityId,
    actorId: session.data.user.id,
    action: "platform.community.updated",
    targetType: "community",
    targetId: input.communityId,
  });

  return { ok: true, data: { updated: true } };
}

export async function updateCommunityLifecycleStatus(
  input: CommunityLifecycleActionInput
): Promise<ServiceResult<{ status: "active" | "suspended" }>> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  const admin = createSupabaseAdminClient();
  const targetStatus = input.action === "suspend" ? "suspended" : "active";

  const updateFields =
    input.action === "suspend"
      ? {
          status: "suspended",
          suspension_reason: input.reason.trim(),
          suspended_at: new Date().toISOString(),
          suspended_by: session.data.user.id,
        }
      : {
          status: "active",
          suspension_reason: null,
          suspended_at: null,
          suspended_by: null,
        };

  const { error } = await admin
    .from("communities")
    .update(updateFields)
    .eq("id", input.communityId);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Unable to change community lifecycle status." },
    };
  }

  await recordSecurityAuditLog({
    communityId: input.communityId,
    actorId: session.data.user.id,
    action:
      input.action === "suspend"
        ? "platform.community.suspended"
        : input.action === "reactivate"
          ? "platform.community.reactivated"
          : "platform.community.activated",
    targetType: "community",
    targetId: input.communityId,
    metadata: input.action === "suspend" ? { reason: input.reason.trim() } : {},
  });

  return { ok: true, data: { status: targetStatus } };
}

export async function toggleCommunityModule(
  input: ToggleCommunityModuleInput
): Promise<ServiceResult<{ enabled: boolean }>> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("community_modules").upsert(
    {
      community_id: input.communityId,
      module_key: input.moduleKey,
      enabled: input.enabled,
      updated_by: session.data.user.id,
    },
    { onConflict: "community_id,module_key" }
  );

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Unable to update community module state." },
    };
  }

  await recordSecurityAuditLog({
    communityId: input.communityId,
    actorId: session.data.user.id,
    action: "platform.community_module.toggled",
    targetType: "community_module",
    targetId: input.moduleKey,
    metadata: { enabled: input.enabled },
  });

  return { ok: true, data: { enabled: input.enabled } };
}

export async function listPlatformUsersDirectory(): Promise<
  ServiceResult<PlatformUserDirectoryItem[]>
> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  const admin = createSupabaseAdminClient();
  const [profilesRes, membershipsRes] = await Promise.all([
    admin
      .from("profiles")
      .select("id, email, full_name, is_super_admin, status, created_at")
      .order("created_at", { ascending: false })
      .limit(100),
    admin
      .from("community_memberships")
      .select("user_id, role_key, status, communities(slug, name)"),
  ]);

  const byUser = new Map<string, PlatformUserDirectoryItem["memberships"]>();
  for (const row of membershipsRes.data ?? []) {
    const comm = Array.isArray(row.communities) ? row.communities[0] : row.communities;
    if (!comm) {
      continue;
    }
    const existing = byUser.get(row.user_id) ?? [];
    existing.push({
      communitySlug: comm.slug,
      communityName: comm.name,
      roleKey: row.role_key,
      status: row.status,
    });
    byUser.set(row.user_id, existing);
  }

  return {
    ok: true,
    data: (profilesRes.data ?? []).map((p) => ({
      id: p.id,
      email: p.email,
      fullName: p.full_name,
      isSuperAdmin: p.is_super_admin,
      status: p.status,
      createdAt: p.created_at,
      memberships: byUser.get(p.id) ?? [],
    })),
  };
}

export async function listPlatformAuditLogs(
  actionFilter?: string
): Promise<ServiceResult<PlatformAuditLogItem[]>> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("audit_logs")
    .select("id, community_id, action, target_type, target_id, metadata, created_at")
    .order("created_at", { ascending: false })
    .limit(100);

  if (actionFilter?.trim()) {
    query = query.ilike("action", `%${actionFilter.trim()}%`);
  }

  const { data } = await query;
  return {
    ok: true,
    data: (data ?? []).map((row) => ({
      id: row.id,
      communityId: row.community_id,
      action: row.action,
      targetType: row.target_type,
      targetId: row.target_id,
      metadata: (row.metadata as Record<string, unknown>) ?? {},
      createdAt: row.created_at,
    })),
  };
}

export async function listPlatformSettings(): Promise<ServiceResult<PlatformSettingItem[]>> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("platform_settings")
    .select("key, value, description")
    .order("key", { ascending: true });

  return {
    ok: true,
    data: (data ?? []).map((row) => ({
      key: row.key,
      value: (row.value as Record<string, unknown>) ?? {},
      description: row.description,
    })),
  };
}

export async function updatePlatformSetting(
  input: UpdatePlatformSettingInput
): Promise<ServiceResult<{ updated: true }>> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(input.valueJson);
  } catch {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Configuration value must be valid JSON." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("platform_settings")
    .update({ value: parsedJson })
    .eq("key", input.key);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Unable to save platform setting." },
    };
  }

  await recordSecurityAuditLog({
    actorId: session.data.user.id,
    action: "platform.setting.updated",
    targetType: "platform_setting",
    targetId: input.key,
  });

  return { ok: true, data: { updated: true } };
}

export async function checkPlatformSystemHealth(): Promise<
  ServiceResult<{
    supabaseConfigured: boolean;
    databaseReachable: boolean;
    serviceRoleConfigured: boolean;
    rolesCount: number;
    checkedAt: string;
  }>
> {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    return session;
  }

  const admin = createSupabaseAdminClient();
  const { count, error } = await admin.from("roles").select("id", { count: "exact", head: true });

  return {
    ok: true,
    data: {
      supabaseConfigured: isSupabaseConfigured(),
      databaseReachable: !error,
      serviceRoleConfigured: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      rolesCount: count ?? 0,
      checkedAt: new Date().toISOString(),
    },
  };
}
