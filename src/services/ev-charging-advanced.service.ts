import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { calculateEvSessionCharges, getEvPriorityWeight } from "@/lib/security/phase08-10-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type { EvStationItem } from "@/types/phase08-10";
import type { ServiceResult } from "@/types/result";

export async function getEvStationsAndQueue(communitySlug: string): Promise<
  ServiceResult<{
    stations: EvStationItem[];
    bookings: Array<{
      id: string;
      stationId: string | null;
      vehicleNumber: string;
      slotStart: string;
      slotEnd: string;
      status: string;
      priorityTier: string;
      kwhConsumed: number | null;
      idleMinutes: number;
      computedFee: number | null;
      disputeStatus: string;
    }>;
  }>
> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const admin = createSupabaseAdminClient();
  const [stationsRes, bookingsRes, vehiclesRes] = await Promise.all([
    admin
      .from("ev_charging_stations")
      .select(
        "id, station_code, location_zone, connector_type, power_kw, rate_per_kwh, idle_fee_per_hour, status"
      )
      .eq("community_id", ctxRes.data.communityId)
      .order("station_code", { ascending: true }),
    admin
      .from("ev_charging_bookings")
      .select(
        "id, station_id, vehicle_id, slot_start, slot_end, status, priority_tier, kwh_consumed, idle_minutes, computed_fee, dispute_status"
      )
      .eq("community_id", ctxRes.data.communityId)
      .order("slot_start", { ascending: true })
      .limit(40),
    admin
      .from("vehicles")
      .select("id, registration_number")
      .eq("community_id", ctxRes.data.communityId),
  ]);

  const vehMap = new Map((vehiclesRes.data ?? []).map((v) => [v.id, v.registration_number]));
  const sortedBookings = [...(bookingsRes.data ?? [])].sort(
    (a, b) =>
      getEvPriorityWeight(a.priority_tier ?? "standard") -
      getEvPriorityWeight(b.priority_tier ?? "standard")
  );

  return {
    ok: true,
    data: {
      stations: (stationsRes.data ?? []).map((s) => ({
        id: s.id,
        stationCode: s.station_code,
        locationZone: s.location_zone,
        connectorType: s.connector_type,
        powerKw: Number(s.power_kw),
        ratePerKwh: Number(s.rate_per_kwh),
        idleFeePerHour: Number(s.idle_fee_per_hour),
        status: s.status as EvStationItem["status"],
      })),
      bookings: sortedBookings.map((b) => ({
        id: b.id,
        stationId: b.station_id,
        vehicleNumber: vehMap.get(b.vehicle_id) ?? "EV",
        slotStart: b.slot_start,
        slotEnd: b.slot_end,
        status: b.status,
        priorityTier: b.priority_tier ?? "standard",
        kwhConsumed: b.kwh_consumed === null ? null : Number(b.kwh_consumed),
        idleMinutes: b.idle_minutes ?? 0,
        computedFee: b.computed_fee === null ? null : Number(b.computed_fee),
        disputeStatus: b.dispute_status ?? "none",
      })),
    },
  };
}

export async function createEvStation(params: {
  communitySlug: string;
  stationCode: string;
  locationZone: string;
  connectorType: string;
  powerKw: number;
  ratePerKwh: number;
  idleFeePerHour: number;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const caps = getCommunityRoleCapabilities(ctxRes.data.role);
  if (!caps.canManageParkingSlots && !caps.canManageAmenitiesAndEvents) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Parking/admin permission required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: created, error } = await admin
    .from("ev_charging_stations")
    .insert({
      community_id: ctxRes.data.communityId,
      station_code: params.stationCode,
      location_zone: params.locationZone,
      connector_type: params.connectorType,
      power_kw: params.powerKw,
      rate_per_kwh: params.ratePerKwh,
      idle_fee_per_hour: params.idleFeePerHour,
      status: "available",
    })
    .select("id")
    .single();

  if (error || !created) {
    return { ok: false, error: { code: "CONFLICT", message: "Could not register EV station." } };
  }
  return { ok: true, data: { id: created.id } };
}

export async function completeEvChargingSession(params: {
  communitySlug: string;
  bookingId: string;
  kwhConsumed: number;
  idleMinutes: number;
}): Promise<ServiceResult<{ computedFee: number }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const caps = getCommunityRoleCapabilities(ctxRes.data.role);
  if (!caps.canManageParkingSlots && !caps.canManageAmenitiesAndEvents) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Only operators complete EV sessions." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: booking } = await admin
    .from("ev_charging_bookings")
    .select("id, station_id")
    .eq("id", params.bookingId)
    .eq("community_id", ctxRes.data.communityId)
    .maybeSingle();

  if (!booking)
    return { ok: false, error: { code: "NOT_FOUND", message: "EV booking not found." } };

  let ratePerKwh = 12;
  let idleFeePerHour = 50;
  if (booking.station_id) {
    const { data: station } = await admin
      .from("ev_charging_stations")
      .select("rate_per_kwh, idle_fee_per_hour")
      .eq("id", booking.station_id)
      .maybeSingle();
    if (station) {
      ratePerKwh = Number(station.rate_per_kwh);
      idleFeePerHour = Number(station.idle_fee_per_hour);
    }
  }

  const fee = calculateEvSessionCharges({
    kwhConsumed: params.kwhConsumed,
    ratePerKwh,
    idleMinutes: params.idleMinutes,
    idleFeePerHour,
  });

  await admin
    .from("ev_charging_bookings")
    .update({
      status: "completed",
      session_ended_at: new Date().toISOString(),
      kwh_consumed: params.kwhConsumed,
      idle_minutes: params.idleMinutes,
      computed_fee: fee.totalComputedFee,
    })
    .eq("id", booking.id)
    .eq("community_id", ctxRes.data.communityId);

  await recordSecurityAuditLog({
    communityId: ctxRes.data.communityId,
    actorId: ctxRes.data.userId,
    action: "ev.session.completed",
    targetType: "ev_charging_booking",
    targetId: booking.id,
    metadata: { computedFee: fee.totalComputedFee },
  });

  return { ok: true, data: { computedFee: fee.totalComputedFee } };
}
