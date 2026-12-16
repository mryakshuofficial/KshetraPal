import { randomBytes } from "node:crypto";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { sha256Hex } from "@/lib/security/rate-limit";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type { StaffPassportItem } from "@/types/phase08-10";
import type { ServiceResult } from "@/types/result";

export async function listCommunityStaffPassports(
  communitySlug: string
): Promise<ServiceResult<{ passports: StaffPassportItem[]; canManageStaff: boolean }>> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, userId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  const canManageStaff = caps.canManageStaff || role === "staff";
  if (!canManageStaff) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Staff access restricted." } };
  }

  const admin = createSupabaseAdminClient();
  let query = admin
    .from("staff_passports")
    .select(
      "id, passport_code, user_id, full_name, designation, police_verification_status, external_share_consent, employment_summary"
    )
    .eq("home_community_id", communityId)
    .order("created_at", { ascending: false });

  if (!caps.canManageStaff) {
    query = query.eq("user_id", userId);
  }

  const { data } = await query;
  return {
    ok: true,
    data: {
      canManageStaff: caps.canManageStaff,
      passports: (data ?? []).map((p) => ({
        id: p.id,
        passportCode: p.passport_code,
        fullName: p.full_name,
        designation: p.designation,
        policeVerificationStatus:
          p.police_verification_status as StaffPassportItem["policeVerificationStatus"],
        externalShareConsent: Boolean(p.external_share_consent),
        employmentSummary: Array.isArray(p.employment_summary)
          ? (p.employment_summary as StaffPassportItem["employmentSummary"])
          : [],
      })),
    },
  };
}

export async function issueStaffPassport(params: {
  communitySlug: string;
  staffId?: string;
  fullName: string;
  designation: string;
  policeVerificationStatus: "not_submitted" | "pending" | "verified" | "expired";
  userId?: string;
}): Promise<ServiceResult<{ passportCode: string; qrToken: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, userId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  if (!caps.canManageStaff) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Admin/staff manager required." } };
  }

  const admin = createSupabaseAdminClient();
  const passportCode = `KP-STF-${randomBytes(3).toString("hex").toUpperCase()}`;
  const qrToken = `kp_sp_${randomBytes(16).toString("hex")}`;
  const qrHash = await sha256Hex(qrToken);

  const { error } = await admin.from("staff_passports").insert({
    passport_code: passportCode,
    home_community_id: communityId,
    staff_id: params.staffId || null,
    user_id: params.userId || null,
    full_name: params.fullName,
    designation: params.designation,
    qr_token_hash: qrHash,
    police_verification_status: params.policeVerificationStatus,
    external_share_consent: false,
  });

  if (error) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not issue passport." } };
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: userId,
    action: "staff.passport.issued",
    targetType: "staff_passport",
    metadata: { passportCode },
  });

  return { ok: true, data: { passportCode, qrToken } };
}

export async function togglePassportExternalConsent(params: {
  communitySlug: string;
  passportId: string;
  consent: boolean;
}): Promise<ServiceResult<{ ok: true }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, userId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  const admin = createSupabaseAdminClient();

  const { data: passport } = await admin
    .from("staff_passports")
    .select("id, home_community_id, user_id")
    .eq("id", params.passportId)
    .maybeSingle();

  if (!passport) return { ok: false, error: { code: "NOT_FOUND", message: "Passport not found." } };

  const isPassportOwner = passport.user_id === userId;
  const isHomeAdmin = passport.home_community_id === communityId && caps.canManageStaff;
  if (!isPassportOwner && !(isHomeAdmin && !passport.user_id)) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Only the passport holder can modify external verification sharing consent.",
      },
    };
  }

  await admin
    .from("staff_passports")
    .update({
      external_share_consent: params.consent,
      consent_granted_at: params.consent ? new Date().toISOString() : null,
    })
    .eq("id", passport.id);

  return { ok: true, data: { ok: true } };
}

/**
 * External society verification strictly requires `external_share_consent = true`
 * and logs an entry in `sensitive_access_logs`.
 */
export async function verifyExternalStaffPassport(params: {
  communitySlug: string;
  passportCode: string;
}): Promise<ServiceResult<StaffPassportItem>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, userId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  if (!caps.canManageStaff && !caps.canManageSecurity) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Staff or security manager required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: p } = await admin
    .from("staff_passports")
    .select(
      "id, passport_code, home_community_id, full_name, designation, police_verification_status, external_share_consent, employment_summary"
    )
    .eq("passport_code", params.passportCode.trim().toUpperCase())
    .maybeSingle();

  if (!p) return { ok: false, error: { code: "NOT_FOUND", message: "Staff passport not found." } };

  if (p.home_community_id !== communityId && !p.external_share_consent) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Staff member has not granted cross-community verification consent.",
      },
    };
  }

  await admin.from("sensitive_access_logs").insert({
    community_id: communityId,
    actor_user_id: userId,
    data_category: "staff_passport",
    purpose: `Verified passport ${p.passport_code}`,
  });

  return {
    ok: true,
    data: {
      id: p.id,
      passportCode: p.passport_code,
      fullName: p.full_name,
      designation: p.designation,
      policeVerificationStatus:
        p.police_verification_status as StaffPassportItem["policeVerificationStatus"],
      externalShareConsent: Boolean(p.external_share_consent),
      employmentSummary: Array.isArray(p.employment_summary)
        ? (p.employment_summary as StaffPassportItem["employmentSummary"])
        : [],
    },
  };
}

export async function submitPassportDispute(params: {
  communitySlug: string;
  passportId: string;
  requestType: "correction" | "dispute" | "reference_verification";
  details: string;
}): Promise<ServiceResult<{ ok: true }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("staff_passport_disputes").insert({
    passport_id: params.passportId,
    community_id: ctxRes.data.communityId,
    submitted_by_user_id: ctxRes.data.userId,
    request_type: params.requestType,
    details: params.details,
  });
  if (error) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not file request." } };
  }
  return { ok: true, data: { ok: true } };
}
