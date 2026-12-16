import { randomBytes } from "node:crypto";
import { getPublicEnv, isSupabaseConfigured } from "@/config/env";
import { dispatchPortalAccessEmail } from "@/lib/email/transactional";
import { sha256Hex } from "@/lib/security/rate-limit";
import { isCommunityAdminRole } from "@/lib/security/tenant-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { CreateRegistrationLinkInput, ReviewAccessRequestInput } from "@/schemas/auth";
import {
  recordSecurityAuditLog,
  resolveAuthorizedCommunityPortal,
} from "@/services/tenant.service";
import type { RegistrationLinkSummary, ResidentAccessRequestItem } from "@/types/governance";
import type { ServiceResult } from "@/types/result";

export async function getCommunityOnboardingAdminData(communitySlug: string): Promise<
  ServiceResult<{
    links: RegistrationLinkSummary[];
    requests: ResidentAccessRequestItem[];
  }>
> {
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    return portal;
  }

  if (!isCommunityAdminRole(portal.data.context.role)) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Community administrator permissions required." },
    };
  }

  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Server configuration is incomplete." },
    };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const [linksRes, requestsRes] = await Promise.all([
    admin
      .from("community_registration_links")
      .select("id, label, default_role_key, is_active, expires_at, created_at")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(20),
    admin
      .from("community_access_requests")
      .select(
        "id, full_name, email, mobile, building_block, floor_number, unit_label, property_type, occupancy_type, household_size, relationship, occupation, household_details, vehicles, emergency_contact, blood_group, blood_group_consent, professional_skills, privacy_consent, correction_request_note, status, rejection_reason, created_at"
      )
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const links = (linksRes.data ?? []).map((row): RegistrationLinkSummary => ({
    id: row.id,
    label: row.label,
    defaultRoleKey: row.default_role_key,
    isActive: row.is_active,
    expiresAt: row.expires_at,
    createdAt: row.created_at,
  }));

  const requests = (requestsRes.data ?? []).map((row): ResidentAccessRequestItem => ({
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    mobile: row.mobile,
    buildingBlock: row.building_block,
    floorNumber: row.floor_number,
    unitLabel: row.unit_label,
    propertyType: row.property_type,
    occupancyType: row.occupancy_type,
    householdSize: row.household_size,
    relationship: row.relationship,
    occupation: row.occupation,
    householdDetails: row.household_details,
    vehicles: Array.isArray(row.vehicles) ? (row.vehicles as string[]) : [],
    emergencyContact: (row.emergency_contact as { name?: string; phone?: string } | null) ?? null,
    bloodGroup: row.blood_group,
    bloodGroupConsent: Boolean(row.blood_group_consent),
    professionalSkills: row.professional_skills,
    privacyConsent: Boolean(row.privacy_consent),
    correctionRequestNote: row.correction_request_note,
    status: row.status,
    rejectionReason: row.rejection_reason,
    createdAt: row.created_at,
  }));

  return { ok: true, data: { links, requests } };
}

export async function createCommunityRegistrationLink(params: {
  communitySlug: string;
  input: CreateRegistrationLinkInput;
}): Promise<ServiceResult<{ registrationPath: string; linkId: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  if (!isCommunityAdminRole(portal.data.context.role)) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Only community admins can generate registration links.",
      },
    };
  }

  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Server configuration is incomplete." },
    };
  }

  const rawCode = `kp_${randomBytes(16).toString("hex")}`;
  const codeHash = await sha256Hex(rawCode);
  const expiresAt = new Date(
    Date.now() + params.input.expiresInDays * 24 * 60 * 60 * 1000
  ).toISOString();

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("community_registration_links")
    .insert({
      community_id: portal.data.context.communityId,
      code_hash: codeHash,
      label: params.input.label,
      default_role_key: params.input.defaultRoleKey,
      is_active: true,
      expires_at: expiresAt,
      created_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not create registration link." },
    };
  }

  await recordSecurityAuditLog({
    communityId: portal.data.context.communityId,
    actorId: portal.data.context.userId,
    action: "community.registration_link.created",
    targetType: "community_registration_link",
    targetId: data.id,
  });

  return {
    ok: true,
    data: {
      linkId: data.id,
      registrationPath: `/register?code=${rawCode}`,
    },
  };
}

export async function reviewResidentAccessRequest(params: {
  communitySlug: string;
  input: ReviewAccessRequestInput;
}): Promise<
  ServiceResult<{
    status: "approved" | "rejected";
    invitationPath?: string;
    emailDispatched?: boolean;
  }>
> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  if (!isCommunityAdminRole(portal.data.context.role)) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Only community admins can review access requests." },
    };
  }

  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Server configuration is incomplete." },
    };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const { data: reqRow } = await admin
    .from("community_access_requests")
    .select("*")
    .eq("id", params.input.requestId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!reqRow) {
    return {
      ok: false,
      error: {
        code: "NOT_FOUND",
        message: "Resident access request was not found in this community.",
      },
    };
  }

  if (reqRow.status !== "pending") {
    return {
      ok: false,
      error: { code: "CONFLICT", message: `Access request is already ${reqRow.status}.` },
    };
  }

  const nowIso = new Date().toISOString();

  if (params.input.decision === "reject") {
    const { error } = await admin
      .from("community_access_requests")
      .update({
        status: "rejected",
        rejection_reason: params.input.rejectionReason.trim(),
        reviewed_by: portal.data.context.userId,
        reviewed_at: nowIso,
      })
      .eq("id", reqRow.id)
      .eq("community_id", communityId);

    if (error) {
      return { ok: false, error: { code: "INTERNAL_ERROR", message: "Failed to reject request." } };
    }

    await recordSecurityAuditLog({
      communityId,
      actorId: portal.data.context.userId,
      action: "community.access_request.rejected",
      targetType: "community_access_request",
      targetId: reqRow.id,
    });

    return { ok: true, data: { status: "rejected" } };
  }

  let linkDefaultRole: string | null = null;
  if (reqRow.registration_link_id) {
    const { data: regLink } = await admin
      .from("community_registration_links")
      .select("default_role_key")
      .eq("id", reqRow.registration_link_id)
      .maybeSingle();
    linkDefaultRole = regLink?.default_role_key ?? null;
  }

  const assignedRole =
    linkDefaultRole === "family_member"
      ? "family_member"
      : reqRow.occupancy_type === "tenant"
        ? "tenant"
        : "resident";
  const rawToken = randomBytes(24).toString("hex");
  const tokenHash = await sha256Hex(rawToken);
  const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

  const { error: inviteError } = await admin.from("community_invitations").insert({
    community_id: communityId,
    access_request_id: reqRow.id,
    email: reqRow.email.toLowerCase(),
    role_key: assignedRole,
    token_hash: tokenHash,
    status: "pending",
    expires_at: expiresAt,
    invited_by: portal.data.context.userId,
  });

  if (inviteError) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not create resident invitation." },
    };
  }

  const { data: existingProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", reqRow.email.toLowerCase())
    .maybeSingle();

  let emailDispatched = false;
  const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
  const inviteRedirect = `${appUrl}/auth/confirm?invite=${encodeURIComponent(rawToken)}`;

  if (!existingProfile) {
    const { error: authInviteError } = await admin.auth.admin.inviteUserByEmail(
      reqRow.email.toLowerCase(),
      {
        redirectTo: inviteRedirect,
        data: {
          full_name: reqRow.full_name,
        },
      }
    );
    emailDispatched = !authInviteError;
  } else {
    const mailRes = await dispatchPortalAccessEmail({
      email: reqRow.email.toLowerCase(),
      redirectTo: inviteRedirect,
    });
    emailDispatched = mailRes.dispatched;
  }

  await admin
    .from("community_access_requests")
    .update({
      status: "approved",
      reviewed_by: portal.data.context.userId,
      reviewed_at: nowIso,
    })
    .eq("id", reqRow.id)
    .eq("community_id", communityId);

  await recordSecurityAuditLog({
    communityId,
    actorId: portal.data.context.userId,
    action: "community.access_request.approved",
    targetType: "community_access_request",
    targetId: reqRow.id,
    metadata: { assignedRole },
  });

  return {
    ok: true,
    data: {
      status: "approved",
      invitationPath: `/register?token=${rawToken}`,
      emailDispatched,
    },
  };
}
