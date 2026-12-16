import { randomBytes } from "node:crypto";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { sha256Hex } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  createDeliverySchema,
  createDomesticHelpSchema,
  createGuestPassSchema,
  createIncidentSchema,
  createVisitorSchema,
} from "@/schemas/operations";
import {
  recordSecurityAuditLog,
  resolveAuthorizedCommunityPortal,
} from "@/services/tenant.service";
import type {
  DeliveryItem,
  DomesticHelpItem,
  GuestPassItem,
  SecurityIncidentItem,
  VisitorItem,
} from "@/types/operations";
import type { ServiceResult } from "@/types/result";
import type { z } from "zod";

export function evaluateGuestPassState(params: {
  status: string;
  passMode: string;
  useCount: number;
  maxUses: number;
  expiresAtIso: string;
  nowMs?: number;
}): {
  valid: boolean;
  outcome: "accepted" | "expired" | "revoked" | "exhausted";
  reason?: string;
} {
  if (params.status === "revoked") {
    return { valid: false, outcome: "revoked", reason: "Guest pass has been revoked." };
  }
  const expiresMs = Date.parse(params.expiresAtIso);
  const currentMs = params.nowMs ?? Date.now();
  if (Number.isNaN(expiresMs) || expiresMs <= currentMs || params.status === "expired") {
    return { valid: false, outcome: "expired", reason: "Guest pass has expired." };
  }
  if (params.status === "used" || params.useCount >= params.maxUses) {
    return { valid: false, outcome: "exhausted", reason: "Guest pass usage limit reached." };
  }
  return { valid: true, outcome: "accepted" };
}

export async function getSecurityGateOverview(communitySlug: string): Promise<
  ServiceResult<{
    isSecurityOperator: boolean;
    visitors: VisitorItem[];
    guestPasses: GuestPassItem[];
    deliveries: DeliveryItem[];
    domesticHelp: DomesticHelpItem[];
    incidents: SecurityIncidentItem[];
  }>
> {
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const caps = getCommunityRoleCapabilities(portal.data.context.role);
  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  let residentPropIds: string[] | null = null;
  if (!caps.canManageSecurity) {
    const { data: membership } = await admin
      .from("community_memberships")
      .select("id")
      .eq("community_id", communityId)
      .eq("user_id", portal.data.context.userId)
      .maybeSingle();

    if (membership) {
      const { data: props } = await admin
        .from("properties")
        .select("id")
        .eq("community_id", communityId)
        .or(`owner_membership_id.eq.${membership.id},tenant_membership_id.eq.${membership.id}`);
      residentPropIds = (props ?? []).map((p) => p.id);
    } else {
      residentPropIds = [];
    }
  }

  const [visitorsRes, passesRes, deliveriesRes, helpRes, incidentsRes] = await Promise.all([
    residentPropIds === null
      ? admin
          .from("visitors")
          .select("*")
          .eq("community_id", communityId)
          .order("created_at", { ascending: false })
          .limit(60)
      : residentPropIds.length > 0
        ? admin
            .from("visitors")
            .select("*")
            .eq("community_id", communityId)
            .in("property_id", residentPropIds)
            .order("created_at", { ascending: false })
            .limit(40)
        : Promise.resolve({ data: [] }),
    residentPropIds === null
      ? admin
          .from("guest_passes")
          .select("*")
          .eq("community_id", communityId)
          .order("created_at", { ascending: false })
          .limit(50)
      : residentPropIds.length > 0
        ? admin
            .from("guest_passes")
            .select("*")
            .eq("community_id", communityId)
            .in("property_id", residentPropIds)
            .order("created_at", { ascending: false })
            .limit(40)
        : Promise.resolve({ data: [] }),
    residentPropIds === null
      ? admin
          .from("deliveries")
          .select("*")
          .eq("community_id", communityId)
          .order("checked_in_at", { ascending: false })
          .limit(50)
      : residentPropIds.length > 0
        ? admin
            .from("deliveries")
            .select("*")
            .eq("community_id", communityId)
            .in("property_id", residentPropIds)
            .order("checked_in_at", { ascending: false })
            .limit(40)
        : Promise.resolve({ data: [] }),
    // Private domestic help details restricted to security operators/admins.
    caps.canManageSecurity
      ? admin
          .from("domestic_help_profiles")
          .select("id, full_name, phone, service_category, verification_status")
          .eq("community_id", communityId)
          .order("full_name", { ascending: true })
      : Promise.resolve({ data: [] }),
    caps.canManageSecurity
      ? admin
          .from("security_incidents")
          .select("*")
          .eq("community_id", communityId)
          .order("created_at", { ascending: false })
          .limit(30)
      : Promise.resolve({ data: [] }),
  ]);

  return {
    ok: true,
    data: {
      isSecurityOperator: caps.canManageSecurity,
      visitors: (visitorsRes.data ?? []).map((v) => ({
        id: v.id,
        propertyId: v.property_id,
        visitorType: v.visitor_type,
        visitorName: v.visitor_name,
        visitorPhone: v.visitor_phone,
        purpose: v.purpose,
        vehicleNumber: v.vehicle_number,
        approvalStatus: v.approval_status,
        status: v.status,
        createdAt: v.created_at,
      })),
      guestPasses: (passesRes.data ?? []).map((p) => ({
        id: p.id,
        propertyId: p.property_id,
        guestName: p.guest_name,
        passMode: p.pass_mode,
        maxUses: p.max_uses,
        useCount: p.use_count,
        status: p.status,
        expiresAt: p.expires_at,
      })),
      deliveries: (deliveriesRes.data ?? []).map((d) => ({
        id: d.id,
        propertyId: d.property_id,
        deliveryType: d.delivery_type,
        vendorName: d.vendor_name,
        trackingRef: d.tracking_ref,
        status: d.status,
        checkedInAt: d.checked_in_at,
      })),
      domesticHelp: (helpRes.data ?? []).map((h) => ({
        id: h.id,
        fullName: h.full_name,
        phone: h.phone,
        serviceCategory: h.service_category,
        verificationStatus: h.verification_status,
      })),
      incidents: (incidentsRes.data ?? []).map((i) => ({
        id: i.id,
        title: i.title,
        severity: i.severity,
        description: i.description,
        status: i.status,
        createdAt: i.created_at,
      })),
    },
  };
}

export async function createVisitorEntry(params: {
  communitySlug: string;
  input: z.infer<typeof createVisitorSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const caps = getCommunityRoleCapabilities(portal.data.context.role);
  if (!caps.canManageSecurity && !caps.canManageOwnVisitors) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Unauthorized visitor action." } };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const { data: prop } = await admin
    .from("properties")
    .select("id")
    .eq("id", params.input.propertyId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!prop) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Cross-community property rejected." },
    };
  }

  const { data, error } = await admin
    .from("visitors")
    .insert({
      community_id: communityId,
      property_id: prop.id,
      visitor_type: params.input.visitorType,
      visitor_name: params.input.visitorName,
      visitor_phone: params.input.visitorPhone || null,
      purpose: params.input.purpose,
      vehicle_number: params.input.vehicleNumber || null,
      approval_status: params.input.visitorType === "pre_approved" ? "approved" : "pending",
      status: "expected",
      logged_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not register visitor." } };
  }

  return { ok: true, data: { id: data.id } };
}

export async function updateVisitorGateState(params: {
  communitySlug: string;
  visitorId: string;
  action: "approve" | "reject" | "check_in" | "check_out";
}): Promise<ServiceResult<{ status: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const caps = getCommunityRoleCapabilities(portal.data.context.role);
  if ((params.action === "check_in" || params.action === "check_out") && !caps.canManageSecurity) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Only security operators can check visitors in or out.",
      },
    };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const updateMap: Record<typeof params.action, Record<string, unknown>> = {
    approve: { approval_status: "approved" },
    reject: { approval_status: "rejected", status: "cancelled" },
    check_in: { status: "checked_in", checked_in_at: new Date().toISOString() },
    check_out: { status: "checked_out", checked_out_at: new Date().toISOString() },
  };

  const { data, error } = await admin
    .from("visitors")
    .update(updateMap[params.action])
    .eq("id", params.visitorId)
    .eq("community_id", communityId)
    .select("status")
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Visitor record not found." } };
  }

  return { ok: true, data: { status: data.status } };
}

export async function issueGuestPass(params: {
  communitySlug: string;
  input: z.infer<typeof createGuestPassSchema>;
}): Promise<ServiceResult<{ id: string; rawToken: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const caps = getCommunityRoleCapabilities(portal.data.context.role);
  if (!caps.canManageSecurity && !caps.canManageOwnVisitors) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Unauthorized guest pass issuance." },
    };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const { data: prop } = await admin
    .from("properties")
    .select("id")
    .eq("id", params.input.propertyId)
    .eq("community_id", communityId)
    .maybeSingle();
  if (!prop) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Cross-community property rejected." },
    };
  }

  // Unpredictable 192-bit cryptographic token; only SHA-256 hash stored at rest.
  const rawToken = `kp_gp_${randomBytes(24).toString("hex")}`;
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(
    Date.now() + params.input.expiresInHours * 60 * 60 * 1000
  ).toISOString();

  const { data, error } = await admin
    .from("guest_passes")
    .insert({
      community_id: communityId,
      property_id: prop.id,
      guest_name: params.input.guestName,
      guest_phone: params.input.guestPhone || null,
      token_hash: tokenHash,
      pass_mode: params.input.passMode,
      max_uses: params.input.passMode === "single_use" ? 1 : params.input.maxUses,
      expires_at: expiresAt,
      created_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not create guest pass." },
    };
  }

  return { ok: true, data: { id: data.id, rawToken } };
}

export async function verifyAndConsumeGuestPass(params: {
  communitySlug: string;
  rawToken: string;
}): Promise<ServiceResult<{ guestName: string; propertyId: string; remainingUses: number }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageSecurity) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Only security operators can scan gate QR passes." },
    };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;
  const tokenHash = await sha256Hex(params.rawToken);

  const { data: pass } = await admin
    .from("guest_passes")
    .select("*")
    .eq("community_id", communityId)
    .eq("token_hash", tokenHash)
    .maybeSingle();

  if (!pass) {
    await admin.from("qr_scan_events").insert({
      community_id: communityId,
      outcome: "invalid",
      scanned_by: portal.data.context.userId,
    });
    return { ok: false, error: { code: "NOT_FOUND", message: "Invalid QR guest pass." } };
  }

  const evaluation = evaluateGuestPassState({
    status: pass.status,
    passMode: pass.pass_mode,
    useCount: pass.use_count,
    maxUses: pass.max_uses,
    expiresAtIso: pass.expires_at,
  });

  if (!evaluation.valid) {
    await admin.from("qr_scan_events").insert({
      community_id: communityId,
      guest_pass_id: pass.id,
      outcome: evaluation.outcome,
      scanned_by: portal.data.context.userId,
    });
    return {
      ok: false,
      error: { code: "CONFLICT", message: evaluation.reason ?? "Guest pass invalid." },
    };
  }

  const nextUseCount = pass.use_count + 1;
  const nextStatus = nextUseCount >= pass.max_uses ? "used" : "active";

  await admin
    .from("guest_passes")
    .update({ use_count: nextUseCount, status: nextStatus })
    .eq("id", pass.id)
    .eq("community_id", communityId);

  await admin.from("qr_scan_events").insert({
    community_id: communityId,
    guest_pass_id: pass.id,
    outcome: "accepted",
    scanned_by: portal.data.context.userId,
  });

  return {
    ok: true,
    data: {
      guestName: pass.guest_name,
      propertyId: pass.property_id,
      remainingUses: Math.max(0, pass.max_uses - nextUseCount),
    },
  };
}

export async function revokeGuestPass(params: {
  communitySlug: string;
  passId: string;
}): Promise<ServiceResult<{ revoked: true }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("guest_passes")
    .update({
      status: "revoked",
      revoked_by: portal.data.context.userId,
      revoked_at: new Date().toISOString(),
    })
    .eq("id", params.passId)
    .eq("community_id", portal.data.context.communityId)
    .select("id")
    .maybeSingle();

  if (error || !data) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Guest pass not found." } };
  }

  await recordSecurityAuditLog({
    communityId: portal.data.context.communityId,
    actorId: portal.data.context.userId,
    action: "community.security.guest_pass_revoked",
    targetType: "guest_pass",
    targetId: data.id,
  });

  return { ok: true, data: { revoked: true } };
}

export async function logDeliveryEntry(params: {
  communitySlug: string;
  input: z.infer<typeof createDeliverySchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageSecurity) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Security operator role required." } };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("deliveries")
    .insert({
      community_id: portal.data.context.communityId,
      property_id: params.input.propertyId,
      delivery_type: params.input.deliveryType,
      vendor_name: params.input.vendorName,
      tracking_ref: params.input.trackingRef || null,
      courier_person_name: params.input.courierPersonName || null,
      status: "at_gate",
      logged_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Unable to log delivery." } };
  }

  return { ok: true, data: { id: data.id } };
}

export async function registerDomesticHelp(params: {
  communitySlug: string;
  input: z.infer<typeof createDomesticHelpSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageSecurity) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Security operator role required." } };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;
  const { data, error } = await admin
    .from("domestic_help_profiles")
    .insert({
      community_id: communityId,
      full_name: params.input.fullName,
      phone: params.input.phone || null,
      service_category: params.input.serviceCategory,
      verification_status: "verified",
      created_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Unable to register help." } };
  }

  if (params.input.propertyId) {
    await admin.from("domestic_help_assignments").insert({
      community_id: communityId,
      domestic_help_id: data.id,
      property_id: params.input.propertyId,
    });
  }

  return { ok: true, data: { id: data.id } };
}

export async function createSecurityIncident(params: {
  communitySlug: string;
  input: z.infer<typeof createIncidentSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageSecurity) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Security operator role required." } };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("security_incidents")
    .insert({
      community_id: portal.data.context.communityId,
      title: params.input.title,
      severity: params.input.severity,
      description: params.input.description,
      reported_by: portal.data.context.userId,
      status: "open",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Unable to log incident." } };
  }

  return { ok: true, data: { id: data.id } };
}
