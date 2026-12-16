import { isSupabaseConfigured } from "@/config/env";
import { isCommunityAdminRole } from "@/lib/security/tenant-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  CreateBuildingInput,
  CreateFloorInput,
  CreateSectorInput,
  UpsertPropertyInput,
} from "@/schemas/properties";
import {
  recordSecurityAuditLog,
  resolveAuthorizedCommunityPortal,
} from "@/services/tenant.service";
import type {
  CommunityMemberOption,
  PropertyBuildingItem,
  PropertyEntityType,
  PropertyFloorItem,
  PropertyHierarchyOverview,
  PropertySectorItem,
  PropertyUnitItem,
} from "@/types/properties";
import type { ServiceResult } from "@/types/result";

async function requireCommunityAdminPortal(communitySlug: string) {
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    return portal;
  }

  if (!isCommunityAdminRole(portal.data.context.role)) {
    return {
      ok: false as const,
      error: {
        code: "FORBIDDEN" as const,
        message: "Community administrator permissions required to modify property structures.",
      },
    };
  }

  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false as const,
      error: {
        code: "INTERNAL_ERROR" as const,
        message: "Server database configuration is incomplete.",
      },
    };
  }

  return portal;
}

/**
 * Loads the complete flexible property hierarchy for a verified community member.
 * Strictly scoped to portal.data.context.communityId.
 */
export async function getCommunityPropertyHierarchy(
  communitySlug: string
): Promise<ServiceResult<PropertyHierarchyOverview>> {
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    return portal;
  }

  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Server database configuration is incomplete." },
    };
  }

  const communityId = portal.data.context.communityId;
  const admin = createSupabaseAdminClient();

  const [commRes, sectorsRes, buildingsRes, floorsRes, propsRes, membersRes] = await Promise.all([
    admin.from("communities").select("property_hierarchy_mode").eq("id", communityId).maybeSingle(),
    admin
      .from("property_sectors")
      .select("id, name, code, description, sort_order")
      .eq("community_id", communityId)
      .order("sort_order", { ascending: true })
      .order("name", { ascending: true }),
    admin
      .from("property_buildings")
      .select("id, sector_id, name, code, building_kind, total_floors, map_x, map_y")
      .eq("community_id", communityId)
      .order("name", { ascending: true }),
    admin
      .from("property_floors")
      .select("id, building_id, floor_number, label")
      .eq("community_id", communityId)
      .order("floor_number", { ascending: true }),
    admin
      .from("properties")
      .select(
        "id, sector_id, building_id, floor_id, property_number, property_type, custom_property_type, occupancy_status, ownership_status, owner_membership_id, tenant_membership_id, area_sqft, map_x, map_y, floor_plan_zone, notes"
      )
      .eq("community_id", communityId)
      .order("property_number", { ascending: true }),
    admin
      .from("community_memberships")
      .select("id, role_key, profiles(full_name, email)")
      .eq("community_id", communityId)
      .eq("status", "active"),
  ]);

  const sectors = (sectorsRes.data ?? []).map((row): PropertySectorItem => ({
    id: row.id,
    name: row.name,
    code: row.code,
    description: row.description,
    sortOrder: row.sort_order,
  }));

  const buildings = (buildingsRes.data ?? []).map((row): PropertyBuildingItem => ({
    id: row.id,
    sectorId: row.sector_id,
    name: row.name,
    code: row.code,
    buildingKind: row.building_kind,
    totalFloors: row.total_floors,
    mapX: row.map_x !== null ? Number(row.map_x) : null,
    mapY: row.map_y !== null ? Number(row.map_y) : null,
  }));

  const floors = (floorsRes.data ?? []).map((row): PropertyFloorItem => ({
    id: row.id,
    buildingId: row.building_id,
    floorNumber: row.floor_number,
    label: row.label,
  }));

  const properties = (propsRes.data ?? []).map((row): PropertyUnitItem => ({
    id: row.id,
    sectorId: row.sector_id,
    buildingId: row.building_id,
    floorId: row.floor_id,
    propertyNumber: row.property_number,
    propertyType: row.property_type as PropertyEntityType,
    customPropertyType: row.custom_property_type,
    occupancyStatus: row.occupancy_status,
    ownershipStatus: row.ownership_status,
    ownerMembershipId: row.owner_membership_id,
    tenantMembershipId: row.tenant_membership_id,
    areaSqft: row.area_sqft !== null ? Number(row.area_sqft) : null,
    mapX: row.map_x !== null ? Number(row.map_x) : null,
    mapY: row.map_y !== null ? Number(row.map_y) : null,
    floorPlanZone: row.floor_plan_zone,
    notes: row.notes,
  }));

  const members = (membersRes.data ?? []).map((row): CommunityMemberOption => {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
    const email = profile && typeof profile.email === "string" ? profile.email : "member";
    const fullName =
      profile && typeof profile.full_name === "string" && profile.full_name
        ? profile.full_name
        : email;
    return {
      membershipId: row.id,
      fullName,
      email,
      roleKey: row.role_key,
    };
  });

  return {
    ok: true,
    data: {
      hierarchyMode: commRes.data?.property_hierarchy_mode ?? "flexible",
      sectors,
      buildings,
      floors,
      properties,
      members,
    },
  };
}

export async function createPropertySector(params: {
  communitySlug: string;
  input: CreateSectorInput;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await requireCommunityAdminPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const { data, error } = await admin
    .from("property_sectors")
    .insert({
      community_id: communityId,
      name: params.input.name,
      code: params.input.code || null,
      description: params.input.description || null,
      sort_order: params.input.sortOrder,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "Could not create sector (check for duplicate sector name).",
      },
    };
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: portal.data.context.userId,
    action: "community.property_sector.created",
    targetType: "property_sector",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id } };
}

export async function createPropertyBuilding(params: {
  communitySlug: string;
  input: CreateBuildingInput;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await requireCommunityAdminPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  if (params.input.sectorId) {
    const { data: sector } = await admin
      .from("property_sectors")
      .select("id")
      .eq("id", params.input.sectorId)
      .eq("community_id", communityId)
      .maybeSingle();

    if (!sector) {
      return {
        ok: false,
        error: { code: "FORBIDDEN", message: "Selected sector does not belong to this community." },
      };
    }
  }

  const { data, error } = await admin
    .from("property_buildings")
    .insert({
      community_id: communityId,
      sector_id: params.input.sectorId ?? null,
      name: params.input.name,
      code: params.input.code || null,
      building_kind: params.input.buildingKind,
      total_floors: params.input.totalFloors ?? null,
      map_x: params.input.mapX ?? null,
      map_y: params.input.mapY ?? null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "Could not create building/block (name may already exist).",
      },
    };
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: portal.data.context.userId,
    action: "community.property_building.created",
    targetType: "property_building",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id } };
}

export async function createPropertyFloor(params: {
  communitySlug: string;
  input: CreateFloorInput;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await requireCommunityAdminPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const { data: building } = await admin
    .from("property_buildings")
    .select("id")
    .eq("id", params.input.buildingId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!building) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Selected building does not belong to this community.",
      },
    };
  }

  const { data, error } = await admin
    .from("property_floors")
    .insert({
      community_id: communityId,
      building_id: params.input.buildingId,
      floor_number: params.input.floorNumber,
      label: params.input.label,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "Could not create floor (floor number may already exist in this building).",
      },
    };
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: portal.data.context.userId,
    action: "community.property_floor.created",
    targetType: "property_floor",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id } };
}

export async function upsertPropertyUnit(params: {
  communitySlug: string;
  input: UpsertPropertyInput;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await requireCommunityAdminPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;
  const i = params.input;

  // Verify every optional hierarchy/member reference belongs strictly to this community.
  if (i.sectorId) {
    const { data } = await admin
      .from("property_sectors")
      .select("id")
      .eq("id", i.sectorId)
      .eq("community_id", communityId)
      .maybeSingle();
    if (!data) {
      return {
        ok: false,
        error: { code: "FORBIDDEN", message: "Cross-community sector reference rejected." },
      };
    }
  }

  if (i.buildingId) {
    const { data } = await admin
      .from("property_buildings")
      .select("id")
      .eq("id", i.buildingId)
      .eq("community_id", communityId)
      .maybeSingle();
    if (!data) {
      return {
        ok: false,
        error: { code: "FORBIDDEN", message: "Cross-community building reference rejected." },
      };
    }
  }

  if (i.floorId) {
    const { data } = await admin
      .from("property_floors")
      .select("id")
      .eq("id", i.floorId)
      .eq("community_id", communityId)
      .maybeSingle();
    if (!data) {
      return {
        ok: false,
        error: { code: "FORBIDDEN", message: "Cross-community floor reference rejected." },
      };
    }
  }

  for (const membershipId of [i.ownerMembershipId, i.tenantMembershipId]) {
    if (membershipId) {
      const { data } = await admin
        .from("community_memberships")
        .select("id")
        .eq("id", membershipId)
        .eq("community_id", communityId)
        .maybeSingle();
      if (!data) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Cross-community member reference rejected." },
        };
      }
    }
  }

  const rowValues = {
    community_id: communityId,
    sector_id: i.sectorId ?? null,
    building_id: i.buildingId ?? null,
    floor_id: i.floorId ?? null,
    property_number: i.propertyNumber,
    property_type: i.propertyType,
    custom_property_type: i.propertyType === "custom" ? i.customPropertyType : null,
    occupancy_status: i.occupancyStatus,
    ownership_status: i.ownershipStatus,
    owner_membership_id: i.ownerMembershipId ?? null,
    tenant_membership_id: i.tenantMembershipId ?? null,
    area_sqft: i.areaSqft ?? null,
    map_x: i.mapX ?? null,
    map_y: i.mapY ?? null,
    floor_plan_zone: i.floorPlanZone || null,
    notes: i.notes || null,
  };

  if (i.propertyId) {
    const { data, error } = await admin
      .from("properties")
      .update(rowValues)
      .eq("id", i.propertyId)
      .eq("community_id", communityId)
      .select("id")
      .maybeSingle();

    if (error || !data) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Property unit not found in this community." },
      };
    }

    await recordSecurityAuditLog({
      communityId,
      actorId: portal.data.context.userId,
      action: "community.property.updated",
      targetType: "property",
      targetId: data.id,
    });

    return { ok: true, data: { id: data.id } };
  }

  const { data, error } = await admin
    .from("properties")
    .insert({ ...rowValues, created_by: portal.data.context.userId })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not create property unit." },
    };
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: portal.data.context.userId,
    action: "community.property.created",
    targetType: "property",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id } };
}
