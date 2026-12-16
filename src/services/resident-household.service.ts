import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  createFamilyMemberSchema,
  updateFamilyPermissionsSchema,
  upsertHouseholdSchema,
} from "@/schemas/resident-experience";
import {
  getMemberPropertyIds,
  resolveVerifiedMemberContext,
} from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type { ResidentHouseholdData, ResidentHubData } from "@/types/resident-experience";
import type { ServiceResult } from "@/types/result";
import type { z } from "zod";

export async function getResidentHubOverview(
  communitySlug: string
): Promise<ServiceResult<ResidentHubData>> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const admin = createSupabaseAdminClient();
  const propertyIds = await getMemberPropertyIds(ctx.communityId, ctx.membershipId);

  const [
    householdRes,
    myPropsRes,
    familyRes,
    vehiclesRes,
    billsRes,
    complaintsRes,
    visitorsRes,
    bookingsRes,
    noticesRes,
    eventsRes,
    pollsRes,
    votesRes,
  ] = await Promise.all([
    admin
      .from("resident_households")
      .select("preferred_simple_mode")
      .eq("community_id", ctx.communityId)
      .eq("membership_id", ctx.membershipId)
      .maybeSingle(),
    propertyIds.length > 0
      ? admin
          .from("properties")
          .select("id, property_number, property_type, ownership_status")
          .eq("community_id", ctx.communityId)
          .in("id", propertyIds)
      : Promise.resolve({ data: [] }),
    admin
      .from("family_members")
      .select("id")
      .eq("community_id", ctx.communityId)
      .or(`owner_membership_id.eq.${ctx.membershipId},linked_membership_id.eq.${ctx.membershipId}`),
    admin
      .from("vehicles")
      .select("id")
      .eq("community_id", ctx.communityId)
      .eq("owner_membership_id", ctx.membershipId),
    propertyIds.length > 0
      ? admin
          .from("maintenance_bills")
          .select("id, balance_due, status")
          .eq("community_id", ctx.communityId)
          .in("property_id", propertyIds)
          .in("status", ["unpaid", "partial", "overdue"])
      : Promise.resolve({ data: [] }),
    admin
      .from("complaints")
      .select("id, status")
      .eq("community_id", ctx.communityId)
      .eq("submitted_by", ctx.userId)
      .not("status", "in", "(resolved,closed)"),
    propertyIds.length > 0
      ? admin
          .from("visitors")
          .select("id")
          .eq("community_id", ctx.communityId)
          .in("property_id", propertyIds)
          .in("status", ["expected", "checked_in"])
      : Promise.resolve({ data: [] }),
    admin
      .from("amenity_bookings")
      .select("id, purpose, starts_at, status")
      .eq("community_id", ctx.communityId)
      .eq("membership_id", ctx.membershipId)
      .in("status", ["pending", "approved"])
      .order("starts_at", { ascending: true })
      .limit(10),
    admin
      .from("community_notices")
      .select("id, title, category, priority, created_at")
      .eq("community_id", ctx.communityId)
      .eq("status", "published")
      .order("created_at", { ascending: false })
      .limit(8),
    admin
      .from("community_events")
      .select("*")
      .eq("community_id", ctx.communityId)
      .in("status", ["upcoming", "ongoing"])
      .order("starts_at", { ascending: true })
      .limit(8),
    admin
      .from("community_polls")
      .select("id, title, closes_at, status")
      .eq("community_id", ctx.communityId)
      .eq("status", "open")
      .order("closes_at", { ascending: true })
      .limit(5),
    admin
      .from("poll_votes")
      .select("poll_id, user_id, option_id")
      .eq("community_id", ctx.communityId),
  ]);

  const openBills = billsRes.data ?? [];
  const openBillsBalance = openBills.reduce((sum, b) => sum + Number(b.balance_due), 0);

  const votes = votesRes.data ?? [];
  const activePolls = (pollsRes.data ?? []).map((p) => {
    const pollVotes = votes.filter((v) => v.poll_id === p.id);
    const mine = pollVotes.find((v) => v.user_id === ctx.userId);
    return {
      id: p.id,
      title: p.title,
      closesAt: p.closes_at,
      totalVotes: pollVotes.length,
      userVotedOptionId: mine?.option_id ?? null,
    };
  });

  const recentNotices = (noticesRes.data ?? []).map((n) => ({
    id: n.id,
    title: n.title,
    category: n.category,
    priority: n.priority,
    createdAt: n.created_at,
  }));

  const upcomingEvents = (eventsRes.data ?? []).map((e) => ({
    id: e.id,
    title: e.title,
    category: e.category,
    description: e.description,
    venue: e.venue,
    buildingScope: e.building_scope,
    startsAt: e.starts_at,
    endsAt: e.ends_at,
    maxCapacity: e.max_capacity,
    estimatedBudget: Number(e.estimated_budget),
    actualExpense: Number(e.actual_expense),
    status: e.status,
    registeredCount: 0,
    userRegistered: false,
    userVolunteerRole: null,
  }));

  const bookings = bookingsRes.data ?? [];
  const activityFeed: ResidentHubData["activityFeed"] = [
    ...recentNotices.slice(0, 4).map((n) => ({
      id: `notice-${n.id}`,
      kind: "notice" as const,
      title: n.title,
      subtitle: `${n.category.replaceAll("_", " ")} notice • ${n.priority} priority`,
      timestamp: n.createdAt,
    })),
    ...upcomingEvents.slice(0, 4).map((e) => ({
      id: `event-${e.id}`,
      kind: "event" as const,
      title: e.title,
      subtitle: `${e.venue} • ${e.category.replaceAll("_", " ")}`,
      timestamp: e.startsAt,
    })),
    ...activePolls.slice(0, 3).map((p) => ({
      id: `poll-${p.id}`,
      kind: "poll" as const,
      title: p.title,
      subtitle: `${p.totalVotes} neighbor votes recorded`,
      timestamp: p.closesAt,
    })),
    ...bookings.slice(0, 3).map((b) => ({
      id: `booking-${b.id}`,
      kind: "booking" as const,
      title: b.purpose,
      subtitle: `Amenity booking • ${b.status}`,
      timestamp: b.starts_at,
    })),
  ].sort((a, b) => Date.parse(b.timestamp) - Date.parse(a.timestamp));

  const notifications = [
    ...recentNotices.slice(0, 4).map((n) => ({
      id: n.id,
      label: `${n.priority === "emergency" ? "[URGENT] " : ""}${n.title}`,
      category: n.category,
      createdAt: n.createdAt,
    })),
    ...(openBills.length > 0
      ? [
          {
            id: "pending-bills",
            label: `${openBills.length} open maintenance bill(s) awaiting payment.`,
            category: "billing",
            createdAt: new Date().toISOString(),
          },
        ]
      : []),
  ];

  return {
    ok: true,
    data: {
      preferredSimpleMode: Boolean(householdRes.data?.preferred_simple_mode),
      myProperties: (myPropsRes.data ?? []).map((p) => ({
        id: p.id,
        propertyNumber: p.property_number,
        propertyType: p.property_type,
        ownershipStatus: p.ownership_status,
      })),
      familyCount: (familyRes.data ?? []).length,
      vehicleCount: (vehiclesRes.data ?? []).length,
      openBillsCount: openBills.length,
      openBillsBalance,
      openComplaintsCount: (complaintsRes.data ?? []).length,
      activeVisitorsCount: (visitorsRes.data ?? []).length,
      upcomingBookingsCount: bookings.length,
      recentNotices,
      upcomingEvents,
      activePolls,
      activityFeed,
      notifications,
    },
  };
}

export async function getHouseholdOverview(
  communitySlug: string
): Promise<ServiceResult<ResidentHouseholdData>> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const admin = createSupabaseAdminClient();
  const propertyIds = await getMemberPropertyIds(ctx.communityId, ctx.membershipId);

  const [householdRes, familyRes, myPropsRes] = await Promise.all([
    admin
      .from("resident_households")
      .select("*")
      .eq("community_id", ctx.communityId)
      .eq("membership_id", ctx.membershipId)
      .maybeSingle(),
    admin
      .from("family_members")
      .select("*")
      .eq("community_id", ctx.communityId)
      .or(`owner_membership_id.eq.${ctx.membershipId},linked_membership_id.eq.${ctx.membershipId}`)
      .order("created_at", { ascending: true }),
    propertyIds.length > 0
      ? admin
          .from("properties")
          .select("id, property_number, property_type, occupancy_status")
          .eq("community_id", ctx.communityId)
          .in("id", propertyIds)
      : Promise.resolve({ data: [] }),
  ]);

  const row = householdRes.data;
  const emergency = (row?.emergency_contact as Record<string, string> | null) ?? {};
  const privacy = (row?.privacy_settings as Record<string, boolean> | null) ?? {};
  const notif = (row?.notification_preferences as Record<string, boolean> | null) ?? {};

  return {
    ok: true,
    data: {
      household: row
        ? {
            id: row.id,
            propertyId: row.property_id,
            householdName: row.household_name,
            occupancyRole: row.occupancy_role,
            preferredSimpleMode: row.preferred_simple_mode,
            bloodGroup: row.blood_group,
            emergencyContactName: emergency.name ?? "",
            emergencyContactPhone: emergency.phone ?? "",
            privacySettings: {
              showVehicleToSecurity: privacy.showVehicleToSecurity ?? true,
              allowDirectoryListing: privacy.allowDirectoryListing ?? false,
              allowSkillSharing: privacy.allowSkillSharing ?? false,
              shareEmergencyContact: privacy.shareEmergencyContact ?? false,
            },
            notificationPreferences: {
              notices: notif.notices ?? true,
              bills: notif.bills ?? true,
              visitors: notif.visitors ?? true,
              events: notif.events ?? true,
              amenities: notif.amenities ?? true,
            },
          }
        : null,
      familyMembers: (familyRes.data ?? []).map((f) => ({
        id: f.id,
        fullName: f.full_name,
        relationship: f.relationship,
        ageGroup: f.age_group,
        occupation: f.occupation,
        canApproveVisitors: f.can_approve_visitors,
        canBookAmenities: f.can_book_amenities,
        canViewBills: f.can_view_bills,
        canRaiseComplaints: f.can_raise_complaints,
        status: f.status,
      })),
      myProperties: (myPropsRes.data ?? []).map((p) => ({
        id: p.id,
        propertyNumber: p.property_number,
        propertyType: p.property_type,
        occupancyStatus: p.occupancy_status,
      })),
    },
  };
}

export async function upsertResidentHousehold(params: {
  communitySlug: string;
  input: z.infer<typeof upsertHouseholdSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const admin = createSupabaseAdminClient();

  if (params.input.propertyId) {
    const ownedPropIds = await getMemberPropertyIds(ctx.communityId, ctx.membershipId);
    if (!ownedPropIds.includes(params.input.propertyId)) {
      return {
        ok: false,
        error: { code: "FORBIDDEN", message: "Property is not assigned to your membership." },
      };
    }
  }

  const { data, error } = await admin
    .from("resident_households")
    .upsert(
      {
        community_id: ctx.communityId,
        membership_id: ctx.membershipId,
        property_id: params.input.propertyId ?? null,
        household_name: params.input.householdName,
        occupancy_role: params.input.occupancyRole,
        preferred_simple_mode: params.input.preferredSimpleMode,
        blood_group: params.input.bloodGroup || null,
        emergency_contact: {
          name: params.input.emergencyContactName,
          phone: params.input.emergencyContactPhone,
        },
        privacy_settings: {
          showVehicleToSecurity: params.input.showVehicleToSecurity,
          allowDirectoryListing: params.input.allowDirectoryListing,
          allowSkillSharing: params.input.allowSkillSharing,
          shareEmergencyContact: params.input.shareEmergencyContact,
        },
        notification_preferences: {
          notices: params.input.notifyNotices,
          bills: params.input.notifyBills,
          visitors: params.input.notifyVisitors,
          events: params.input.notifyEvents,
          amenities: params.input.notifyAmenities,
        },
      },
      { onConflict: "community_id,membership_id" }
    )
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not save household." } };
  }

  await recordSecurityAuditLog({
    communityId: ctx.communityId,
    actorId: ctx.userId,
    action: "community.resident.household_updated",
    targetType: "resident_household",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id } };
}

export async function addFamilyMember(params: {
  communitySlug: string;
  input: z.infer<typeof createFamilyMemberSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const admin = createSupabaseAdminClient();

  let { data: household } = await admin
    .from("resident_households")
    .select("id")
    .eq("community_id", ctx.communityId)
    .eq("membership_id", ctx.membershipId)
    .maybeSingle();

  if (!household) {
    const created = await admin
      .from("resident_households")
      .insert({
        community_id: ctx.communityId,
        membership_id: ctx.membershipId,
        household_name: "Primary Household",
        occupancy_role: ctx.role === "tenant" ? "tenant" : "owner",
      })
      .select("id")
      .single();
    household = created.data;
  }

  if (!household) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Create your household profile first." },
    };
  }

  const { data, error } = await admin
    .from("family_members")
    .insert({
      community_id: ctx.communityId,
      household_id: household.id,
      owner_membership_id: ctx.membershipId,
      full_name: params.input.fullName,
      relationship: params.input.relationship,
      age_group: params.input.ageGroup,
      occupation: params.input.occupation || null,
      can_approve_visitors: params.input.canApproveVisitors,
      can_book_amenities: params.input.canBookAmenities,
      can_view_bills: params.input.canViewBills,
      can_raise_complaints: params.input.canRaiseComplaints,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not register family member." },
    };
  }

  await recordSecurityAuditLog({
    communityId: ctx.communityId,
    actorId: ctx.userId,
    action: "community.resident.family_member_added",
    targetType: "family_member",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id } };
}

export async function updateFamilyMemberPermissions(params: {
  communitySlug: string;
  input: z.infer<typeof updateFamilyPermissionsSchema>;
}): Promise<ServiceResult<{ updated: true }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const admin = createSupabaseAdminClient();
  const isOpsAdmin = getCommunityRoleCapabilities(ctx.role).canManageComplaints;

  const { data: member } = await admin
    .from("family_members")
    .select("id, owner_membership_id")
    .eq("id", params.input.familyMemberId)
    .eq("community_id", ctx.communityId)
    .maybeSingle();

  if (!member) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Family member not found." } };
  }

  if (!isOpsAdmin && member.owner_membership_id !== ctx.membershipId) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Only the household owner can update family permissions.",
      },
    };
  }

  const { error } = await admin
    .from("family_members")
    .update({
      can_approve_visitors: params.input.canApproveVisitors,
      can_book_amenities: params.input.canBookAmenities,
      can_view_bills: params.input.canViewBills,
      can_raise_complaints: params.input.canRaiseComplaints,
      status: params.input.status,
    })
    .eq("id", member.id)
    .eq("community_id", ctx.communityId);

  if (error) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Permission update failed." } };
  }

  await recordSecurityAuditLog({
    communityId: ctx.communityId,
    actorId: ctx.userId,
    action: "community.resident.family_permissions_updated",
    targetType: "family_member",
    targetId: member.id,
  });

  return { ok: true, data: { updated: true } };
}
