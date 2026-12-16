import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  createAmenityBookingSchema,
  createAmenitySchema,
  createCommunityEventSchema,
  decideAmenityBookingSchema,
  registerForEventSchema,
  updateEventExpenseSchema,
} from "@/schemas/resident-experience";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type {
  AmenityBookingItem,
  AmenityItem,
  CommunityEventItem,
} from "@/types/resident-experience";
import type { ServiceResult } from "@/types/result";
import type { z } from "zod";

export function hasOverlappingTimeRange(
  startAIso: string,
  endAIso: string,
  startBIso: string,
  endBIso: string
): boolean {
  const sA = Date.parse(startAIso);
  const eA = Date.parse(endAIso);
  const sB = Date.parse(startBIso);
  const eB = Date.parse(endBIso);
  if ([sA, eA, sB, eB].some((v) => Number.isNaN(v))) {
    return false;
  }
  return sA < eB && eA > sB;
}

export function canCancelWithinNotice(
  startsAtIso: string,
  cancellationNoticeHours: number,
  nowMs = Date.now()
): { allowed: boolean; reason?: string } {
  const startMs = Date.parse(startsAtIso);
  if (Number.isNaN(startMs)) {
    return { allowed: false, reason: "Invalid booking timestamp." };
  }
  const minCutoffMs = startMs - cancellationNoticeHours * 3_600_000;
  if (nowMs > minCutoffMs) {
    return {
      allowed: false,
      reason: `Cancellation requires at least ${cancellationNoticeHours} hour(s) advance notice.`,
    };
  }
  return { allowed: true };
}

export async function getAmenitiesAndEventsOverview(communitySlug: string): Promise<
  ServiceResult<{
    canManage: boolean;
    amenities: AmenityItem[];
    bookings: AmenityBookingItem[];
    events: CommunityEventItem[];
  }>
> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const canManage = getCommunityRoleCapabilities(ctx.role).canManageAmenitiesAndEvents;
  const admin = createSupabaseAdminClient();

  const [amenitiesRes, bookingsRes, eventsRes, regsRes] = await Promise.all([
    admin
      .from("community_amenities")
      .select("*")
      .eq("community_id", ctx.communityId)
      .order("name", { ascending: true }),
    admin
      .from("amenity_bookings")
      .select("*")
      .eq("community_id", ctx.communityId)
      .order("starts_at", { ascending: true })
      .limit(120),
    admin
      .from("community_events")
      .select("*")
      .eq("community_id", ctx.communityId)
      .order("starts_at", { ascending: false })
      .limit(80),
    admin
      .from("event_registrations")
      .select("event_id, membership_id, attendee_count, volunteer_role, status")
      .eq("community_id", ctx.communityId),
  ]);

  const regs = regsRes.data ?? [];

  return {
    ok: true,
    data: {
      canManage,
      amenities: (amenitiesRes.data ?? []).map((a) => ({
        id: a.id,
        name: a.name,
        amenityType: a.amenity_type,
        location: a.location,
        capacity: a.capacity,
        slotDurationMinutes: a.slot_duration_minutes,
        requiresApproval: a.requires_approval,
        cancellationNoticeHours: a.cancellation_notice_hours,
        bookingRules: a.booking_rules,
        status: a.status,
      })),
      bookings: (bookingsRes.data ?? []).map((b) => ({
        id: b.id,
        amenityId: b.amenity_id,
        startsAt: b.starts_at,
        endsAt: b.ends_at,
        purpose: canManage || b.membership_id === ctx.membershipId ? b.purpose : "Reserved Slot",
        guestCount: b.guest_count,
        status: b.status,
        cancellationReason: b.cancellation_reason,
        isOwn: b.membership_id === ctx.membershipId,
      })),
      events: (eventsRes.data ?? []).map((e) => {
        const eventRegs = regs.filter((r) => r.event_id === e.id && r.status === "registered");
        const ownReg = eventRegs.find((r) => r.membership_id === ctx.membershipId);
        return {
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
          registeredCount: eventRegs.reduce((sum, r) => sum + r.attendee_count, 0),
          userRegistered: Boolean(ownReg),
          userVolunteerRole: ownReg?.volunteer_role ?? null,
        };
      }),
    },
  };
}

export async function createAmenity(params: {
  communitySlug: string;
  input: z.infer<typeof createAmenitySchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  if (!getCommunityRoleCapabilities(ctx.role).canManageAmenitiesAndEvents) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Operations admin required." } };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("community_amenities")
    .insert({
      community_id: ctx.communityId,
      name: params.input.name,
      amenity_type: params.input.amenityType,
      location: params.input.location || null,
      capacity: params.input.capacity,
      slot_duration_minutes: params.input.slotDurationMinutes,
      requires_approval: params.input.requiresApproval,
      cancellation_notice_hours: params.input.cancellationNoticeHours,
      booking_rules: params.input.bookingRules || null,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "CONFLICT", message: "Could not create amenity (check duplicate name)." },
    };
  }

  return { ok: true, data: { id: data.id } };
}

export async function createAmenityBooking(params: {
  communitySlug: string;
  input: z.infer<typeof createAmenityBookingSchema>;
}): Promise<ServiceResult<{ id: string; status: string }>> {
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
  const { data: amenity } = await admin
    .from("community_amenities")
    .select("*")
    .eq("id", params.input.amenityId)
    .eq("community_id", ctx.communityId)
    .maybeSingle();

  if (!amenity || amenity.status !== "active") {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Selected amenity is unavailable." },
    };
  }

  if (params.input.guestCount > amenity.capacity) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: `Guest count exceeds capacity (${amenity.capacity}).`,
      },
    };
  }

  const { data: activeBookings } = await admin
    .from("amenity_bookings")
    .select("starts_at, ends_at")
    .eq("community_id", ctx.communityId)
    .eq("amenity_id", amenity.id)
    .in("status", ["pending", "approved"]);

  const conflict = (activeBookings ?? []).some((b) =>
    hasOverlappingTimeRange(params.input.startsAt, params.input.endsAt, b.starts_at, b.ends_at)
  );
  if (conflict) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "Selected time slot overlaps with an existing reservation.",
      },
    };
  }

  const initialStatus = amenity.requires_approval ? "pending" : "approved";
  const { data, error } = await admin
    .from("amenity_bookings")
    .insert({
      community_id: ctx.communityId,
      amenity_id: amenity.id,
      membership_id: ctx.membershipId,
      property_id: params.input.propertyId ?? null,
      starts_at: params.input.startsAt,
      ends_at: params.input.endsAt,
      purpose: params.input.purpose,
      guest_count: params.input.guestCount,
      status: initialStatus,
    })
    .select("id")
    .single();

  if (error || !data) {
    const isDouble = error?.message.includes("Double booking rejected");
    return {
      ok: false,
      error: {
        code: isDouble ? "CONFLICT" : "INTERNAL_ERROR",
        message: isDouble
          ? "Selected amenity time slot is already reserved."
          : "Could not submit booking.",
      },
    };
  }

  await recordSecurityAuditLog({
    communityId: ctx.communityId,
    actorId: ctx.userId,
    action: "community.amenities.booked",
    targetType: "amenity_booking",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id, status: initialStatus } };
}

export async function decideAmenityBooking(params: {
  communitySlug: string;
  input: z.infer<typeof decideAmenityBookingSchema>;
}): Promise<ServiceResult<{ status: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const isOpsAdmin = getCommunityRoleCapabilities(ctx.role).canManageAmenitiesAndEvents;
  const admin = createSupabaseAdminClient();

  const { data: booking } = await admin
    .from("amenity_bookings")
    .select("*, community_amenities(cancellation_notice_hours)")
    .eq("id", params.input.bookingId)
    .eq("community_id", ctx.communityId)
    .maybeSingle();

  if (!booking) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Booking not found." } };
  }

  if (params.input.decision !== "cancelled" && !isOpsAdmin) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Only committee admins can approve or reject bookings.",
      },
    };
  }

  if (params.input.decision === "cancelled") {
    if (!isOpsAdmin && booking.membership_id !== ctx.membershipId) {
      return {
        ok: false,
        error: { code: "FORBIDDEN", message: "Cannot cancel another neighbor's booking." },
      };
    }

    if (!isOpsAdmin) {
      const am = Array.isArray(booking.community_amenities)
        ? booking.community_amenities[0]
        : booking.community_amenities;
      const noticeHours = am?.cancellation_notice_hours ?? 24;
      const check = canCancelWithinNotice(booking.starts_at, noticeHours);
      if (!check.allowed) {
        return {
          ok: false,
          error: { code: "CONFLICT", message: check.reason ?? "Past cancellation cutoff." },
        };
      }
    }
  }

  const { error } = await admin
    .from("amenity_bookings")
    .update({
      status: params.input.decision,
      cancellation_reason: params.input.reason || null,
      approved_by: params.input.decision === "approved" ? ctx.userId : booking.approved_by,
    })
    .eq("id", booking.id)
    .eq("community_id", ctx.communityId);

  if (error) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Booking update failed." } };
  }

  return { ok: true, data: { status: params.input.decision } };
}

export async function createCommunityEvent(params: {
  communitySlug: string;
  input: z.infer<typeof createCommunityEventSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  if (!getCommunityRoleCapabilities(ctx.role).canManageAmenitiesAndEvents) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Operations admin required." } };
  }

  if (Date.parse(params.input.endsAt) <= Date.parse(params.input.startsAt)) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Event end time must be after start time." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("community_events")
    .insert({
      community_id: ctx.communityId,
      title: params.input.title,
      category: params.input.category,
      description: params.input.description,
      venue: params.input.venue,
      amenity_id: params.input.amenityId ?? null,
      building_scope: params.input.buildingScope || null,
      starts_at: params.input.startsAt,
      ends_at: params.input.endsAt,
      max_capacity: params.input.maxCapacity,
      estimated_budget: params.input.estimatedBudget,
      created_by: ctx.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not create event." } };
  }

  await recordSecurityAuditLog({
    communityId: ctx.communityId,
    actorId: ctx.userId,
    action: "community.events.created",
    targetType: "community_event",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id } };
}

export async function updateEventExpenses(params: {
  communitySlug: string;
  input: z.infer<typeof updateEventExpenseSchema>;
}): Promise<ServiceResult<{ updated: true }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  if (!getCommunityRoleCapabilities(ctx.role).canManageAmenitiesAndEvents) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Operations admin required." } };
  }

  const admin = createSupabaseAdminClient();
  const updatePayload: Record<string, unknown> = { actual_expense: params.input.actualExpense };
  if (params.input.status) {
    updatePayload.status = params.input.status;
  }

  const { error } = await admin
    .from("community_events")
    .update(updatePayload)
    .eq("id", params.input.eventId)
    .eq("community_id", ctx.communityId);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not update event expense." },
    };
  }

  return { ok: true, data: { updated: true } };
}

export async function registerForCommunityEvent(params: {
  communitySlug: string;
  input: z.infer<typeof registerForEventSchema>;
}): Promise<ServiceResult<{ status: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const admin = createSupabaseAdminClient();

  const [{ data: event }, { data: regs }] = await Promise.all([
    admin
      .from("community_events")
      .select("id, max_capacity, status")
      .eq("id", params.input.eventId)
      .eq("community_id", ctx.communityId)
      .maybeSingle(),
    admin
      .from("event_registrations")
      .select("attendee_count")
      .eq("event_id", params.input.eventId)
      .eq("community_id", ctx.communityId)
      .eq("status", "registered"),
  ]);

  if (!event || event.status === "cancelled" || event.status === "completed") {
    return { ok: false, error: { code: "CONFLICT", message: "Event registration is closed." } };
  }

  const currentAttendees = (regs ?? []).reduce((sum, r) => sum + r.attendee_count, 0);
  const regStatus =
    currentAttendees + params.input.attendeeCount > event.max_capacity
      ? "waitlisted"
      : "registered";

  const { error } = await admin.from("event_registrations").upsert(
    {
      community_id: ctx.communityId,
      event_id: event.id,
      membership_id: ctx.membershipId,
      attendee_count: params.input.attendeeCount,
      volunteer_role: params.input.volunteerRole || null,
      notes: params.input.notes || null,
      status: regStatus,
    },
    { onConflict: "event_id,membership_id" }
  );

  if (error) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Registration failed." } };
  }

  return { ok: true, data: { status: regStatus } };
}
