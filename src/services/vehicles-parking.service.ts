import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  createEvChargingBookingSchema,
  createParkingSlotSchema,
  logVehicleEntrySchema,
  registerVehicleSchema,
  reportParkingViolationSchema,
  requestParkingTransferSchema,
  reviewParkingTransferSchema,
} from "@/schemas/resident-experience";
import {
  getMemberPropertyIds,
  resolveVerifiedMemberContext,
} from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type {
  EvChargingBookingItem,
  ParkingSlotItem,
  ParkingTransferItem,
  ParkingViolationItem,
  VehicleEntryLogItem,
  VehicleItem,
} from "@/types/resident-experience";
import type { ServiceResult } from "@/types/result";
import type { z } from "zod";

export async function getVehiclesAndParkingOverview(communitySlug: string): Promise<
  ServiceResult<{
    canManageParking: boolean;
    canManageOps: boolean;
    vehicles: VehicleItem[];
    slots: ParkingSlotItem[];
    transfers: ParkingTransferItem[];
    violations: ParkingViolationItem[];
    entryLogs: VehicleEntryLogItem[];
    evBookings: EvChargingBookingItem[];
  }>
> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const caps = getCommunityRoleCapabilities(ctx.role);
  const canManageParking = caps.canManageParkingSlots;
  const canManageOps = caps.canManageAmenitiesAndEvents;
  const admin = createSupabaseAdminClient();

  let vehiclesQuery = admin
    .from("vehicles")
    .select("*")
    .eq("community_id", ctx.communityId)
    .order("created_at", { ascending: false })
    .limit(150);

  if (!canManageParking && !canManageOps) {
    vehiclesQuery = vehiclesQuery.eq("owner_membership_id", ctx.membershipId);
  }

  const [vehiclesRes, slotsRes, transfersRes, violationsRes, logsRes, evRes] = await Promise.all([
    vehiclesQuery,
    admin
      .from("parking_slots")
      .select("*")
      .eq("community_id", ctx.communityId)
      .order("slot_code", { ascending: true })
      .limit(200),
    admin
      .from("parking_slot_transfers")
      .select("*")
      .eq("community_id", ctx.communityId)
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("parking_violations")
      .select("*")
      .eq("community_id", ctx.communityId)
      .order("created_at", { ascending: false })
      .limit(50),
    admin
      .from("vehicle_entry_logs")
      .select("*")
      .eq("community_id", ctx.communityId)
      .order("created_at", { ascending: false })
      .limit(60),
    admin
      .from("ev_charging_bookings")
      .select("*")
      .eq("community_id", ctx.communityId)
      .order("starts_at", { ascending: false })
      .limit(60),
  ]);

  const ownVehicles = (vehiclesRes.data ?? []).map((v) => ({
    id: v.id,
    propertyId: v.property_id,
    vehicleType: v.vehicle_type,
    registrationNumber: v.registration_number,
    vehicleModel: v.vehicle_model,
    color: v.color,
    assignedParkingSlotId: v.assigned_parking_slot_id,
    status: v.status,
  }));

  const ownVehicleIds = new Set(ownVehicles.map((v) => v.id));

  const visibleLogs = (logsRes.data ?? [])
    .filter(
      (l) => canManageParking || canManageOps || (l.vehicle_id && ownVehicleIds.has(l.vehicle_id))
    )
    .map((l) => ({
      id: l.id,
      registrationNumber: l.registration_number,
      direction: l.direction,
      gateName: l.gate_name,
      createdAt: l.created_at,
    }));

  const visibleTransfers = (transfersRes.data ?? [])
    .filter((t) => canManageOps || t.requested_by === ctx.userId)
    .map((t) => ({
      id: t.id,
      slotId: t.slot_id,
      fromPropertyId: t.from_property_id,
      toPropertyId: t.to_property_id,
      reason: t.reason,
      status: t.status,
      createdAt: t.created_at,
    }));

  const visibleViolations = (violationsRes.data ?? [])
    .filter((v) => canManageParking || canManageOps || v.reported_by === ctx.userId)
    .map((v) => ({
      id: v.id,
      slotId: v.slot_id,
      vehicleRegistration: v.vehicle_registration,
      violationType: v.violation_type,
      description: v.description,
      status: v.status,
      createdAt: v.created_at,
    }));

  return {
    ok: true,
    data: {
      canManageParking,
      canManageOps,
      vehicles: ownVehicles,
      slots: (slotsRes.data ?? []).map((s) => ({
        id: s.id,
        slotCode: s.slot_code,
        zoneLabel: s.zone_label,
        slotType: s.slot_type,
        assignedPropertyId: s.assigned_property_id,
        isEvReady: s.is_ev_ready,
        evChargerStatus: s.ev_charger_status,
        status: s.status,
      })),
      transfers: visibleTransfers,
      violations: visibleViolations,
      entryLogs: visibleLogs,
      evBookings: (evRes.data ?? []).map((b) => ({
        id: b.id,
        slotId: b.slot_id,
        vehicleId: b.vehicle_id,
        startsAt: b.starts_at,
        endsAt: b.ends_at,
        queuePosition: b.queue_position,
        status: b.status,
        isOwn: b.membership_id === ctx.membershipId,
      })),
    },
  };
}

export async function registerVehicle(params: {
  communitySlug: string;
  input: z.infer<typeof registerVehicleSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const admin = createSupabaseAdminClient();

  if (params.input.propertyId) {
    const ownedPropIds = await getMemberPropertyIds(ctx.communityId, ctx.membershipId);
    const isOps = getCommunityRoleCapabilities(ctx.role).canManageAmenitiesAndEvents;
    if (!isOps && !ownedPropIds.includes(params.input.propertyId)) {
      return {
        ok: false,
        error: { code: "FORBIDDEN", message: "You can only link vehicles to your own properties." },
      };
    }
  }

  if (params.input.assignedParkingSlotId) {
    const { data: slot } = await admin
      .from("parking_slots")
      .select("id")
      .eq("id", params.input.assignedParkingSlotId)
      .eq("community_id", ctx.communityId)
      .maybeSingle();
    if (!slot) {
      return { ok: false, error: { code: "FORBIDDEN", message: "Cross-community slot rejected." } };
    }
  }

  const { data, error } = await admin
    .from("vehicles")
    .insert({
      community_id: ctx.communityId,
      property_id: params.input.propertyId ?? null,
      owner_membership_id: ctx.membershipId,
      vehicle_type: params.input.vehicleType,
      registration_number: params.input.registrationNumber.toUpperCase(),
      vehicle_model: params.input.vehicleModel,
      color: params.input.color || null,
      assigned_parking_slot_id: params.input.assignedParkingSlotId ?? null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: {
        code: error?.message.includes("duplicate") ? "CONFLICT" : "INTERNAL_ERROR",
        message: error?.message.includes("duplicate")
          ? "Vehicle registration already exists in this community."
          : "Could not register vehicle.",
      },
    };
  }

  await recordSecurityAuditLog({
    communityId: ctx.communityId,
    actorId: ctx.userId,
    action: "community.vehicles.registered",
    targetType: "vehicle",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id } };
}

export async function createParkingSlot(params: {
  communitySlug: string;
  input: z.infer<typeof createParkingSlotSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  if (!getCommunityRoleCapabilities(ctx.role).canManageParkingSlots) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Parking management role required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("parking_slots")
    .insert({
      community_id: ctx.communityId,
      slot_code: params.input.slotCode.toUpperCase(),
      zone_label: params.input.zoneLabel || null,
      slot_type: params.input.slotType,
      assigned_property_id: params.input.assignedPropertyId ?? null,
      is_ev_ready: params.input.isEvReady || params.input.slotType === "ev_charging",
      ev_charger_status:
        params.input.isEvReady || params.input.slotType === "ev_charging" ? "available" : null,
      status: params.input.assignedPropertyId ? "occupied" : "available",
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "CONFLICT", message: "Could not create parking slot (check unique code)." },
    };
  }

  return { ok: true, data: { id: data.id } };
}

export async function requestParkingTransfer(params: {
  communitySlug: string;
  input: z.infer<typeof requestParkingTransferSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const admin = createSupabaseAdminClient();

  const [{ data: slot }, { data: targetProp }] = await Promise.all([
    admin
      .from("parking_slots")
      .select("id, assigned_property_id")
      .eq("id", params.input.slotId)
      .eq("community_id", ctx.communityId)
      .maybeSingle(),
    admin
      .from("properties")
      .select("id")
      .eq("id", params.input.toPropertyId)
      .eq("community_id", ctx.communityId)
      .maybeSingle(),
  ]);

  if (!slot || !targetProp) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Invalid cross-community slot or property target." },
    };
  }

  const { data, error } = await admin
    .from("parking_slot_transfers")
    .insert({
      community_id: ctx.communityId,
      slot_id: slot.id,
      from_property_id: slot.assigned_property_id,
      to_property_id: targetProp.id,
      reason: params.input.reason,
      requested_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not submit transfer." } };
  }

  return { ok: true, data: { id: data.id } };
}

export async function reviewParkingTransfer(params: {
  communitySlug: string;
  input: z.infer<typeof reviewParkingTransferSchema>;
}): Promise<ServiceResult<{ reviewed: true }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  if (!getCommunityRoleCapabilities(ctx.role).canManageAmenitiesAndEvents) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Admin approval required." } };
  }

  const admin = createSupabaseAdminClient();
  const { data: transfer } = await admin
    .from("parking_slot_transfers")
    .select("*")
    .eq("id", params.input.transferId)
    .eq("community_id", ctx.communityId)
    .maybeSingle();

  if (!transfer || transfer.status !== "pending") {
    return { ok: false, error: { code: "NOT_FOUND", message: "Pending transfer not found." } };
  }

  await admin
    .from("parking_slot_transfers")
    .update({ status: params.input.decision, reviewed_by: ctx.userId })
    .eq("id", transfer.id)
    .eq("community_id", ctx.communityId);

  if (params.input.decision === "approved" && transfer.to_property_id) {
    await admin
      .from("parking_slots")
      .update({ assigned_property_id: transfer.to_property_id, status: "occupied" })
      .eq("id", transfer.slot_id)
      .eq("community_id", ctx.communityId);
  }

  await recordSecurityAuditLog({
    communityId: ctx.communityId,
    actorId: ctx.userId,
    action: "community.parking.transfer_reviewed",
    targetType: "parking_slot_transfer",
    targetId: transfer.id,
    metadata: { decision: params.input.decision },
  });

  return { ok: true, data: { reviewed: true } };
}

export async function reportParkingViolation(params: {
  communitySlug: string;
  input: z.infer<typeof reportParkingViolationSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const admin = createSupabaseAdminClient();

  const { data, error } = await admin
    .from("parking_violations")
    .insert({
      community_id: ctx.communityId,
      slot_id: params.input.slotId ?? null,
      vehicle_registration: params.input.vehicleRegistration.toUpperCase(),
      violation_type: params.input.violationType,
      description: params.input.description,
      reported_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not report violation." } };
  }

  return { ok: true, data: { id: data.id } };
}

export async function logVehicleEntry(params: {
  communitySlug: string;
  input: z.infer<typeof logVehicleEntrySchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  if (!getCommunityRoleCapabilities(ctx.role).canManageParkingSlots) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Security operator role required." } };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("vehicle_entry_logs")
    .insert({
      community_id: ctx.communityId,
      vehicle_id: params.input.vehicleId ?? null,
      registration_number: params.input.registrationNumber.toUpperCase(),
      direction: params.input.direction,
      gate_name: params.input.gateName,
      logged_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not record entry log." } };
  }

  return { ok: true, data: { id: data.id } };
}

export async function bookEvChargingSlot(params: {
  communitySlug: string;
  input: z.infer<typeof createEvChargingBookingSchema>;
}): Promise<ServiceResult<{ id: string; queuePosition: number }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  if (Date.parse(params.input.endsAt) <= Date.parse(params.input.startsAt)) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "End time must be after start time." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: slot } = await admin
    .from("parking_slots")
    .select("id, is_ev_ready")
    .eq("id", params.input.slotId)
    .eq("community_id", ctx.communityId)
    .maybeSingle();

  if (!slot || !slot.is_ev_ready) {
    return { ok: false, error: { code: "NOT_FOUND", message: "EV charging station not found." } };
  }

  const { data: existingQueue } = await admin
    .from("ev_charging_bookings")
    .select("id")
    .eq("community_id", ctx.communityId)
    .eq("slot_id", slot.id)
    .in("status", ["queued", "confirmed", "charging"]);

  const queuePosition = (existingQueue?.length ?? 0) + 1;
  const status = queuePosition === 1 ? "confirmed" : "queued";

  const { data, error } = await admin
    .from("ev_charging_bookings")
    .insert({
      community_id: ctx.communityId,
      slot_id: slot.id,
      vehicle_id: params.input.vehicleId ?? null,
      membership_id: ctx.membershipId,
      starts_at: params.input.startsAt,
      ends_at: params.input.endsAt,
      queue_position: queuePosition,
      status,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not reserve EV charging slot." },
    };
  }

  return { ok: true, data: { id: data.id, queuePosition } };
}
