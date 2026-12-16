import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  createProfessionalContactRequestSchema,
  upsertProfessionalProfileSchema,
} from "@/schemas/resident-experience";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type {
  ProfessionalContactRequestItem,
  ProfessionalProfileItem,
} from "@/types/resident-experience";
import type { ServiceResult } from "@/types/result";
import type { z } from "zod";

/**
 * Pure privacy filter ensuring non-consented or hidden profiles never leak in neighbor search.
 * Never returns phone numbers or email addresses.
 */
export function filterVisibleDirectoryProfiles(
  profiles: ReadonlyArray<ProfessionalProfileItem>,
  viewerMembershipId: string,
  canAdminModerate: boolean
): ProfessionalProfileItem[] {
  return profiles.filter((p) => {
    if (p.membershipId === viewerMembershipId || canAdminModerate) {
      return true;
    }
    return p.consentGranted && p.directoryVisibility !== "hidden";
  });
}

export async function getProfessionalDirectoryOverview(communitySlug: string): Promise<
  ServiceResult<{
    canVerifyProfiles: boolean;
    ownProfile: ProfessionalProfileItem | null;
    directory: ProfessionalProfileItem[];
    contactRequests: ProfessionalContactRequestItem[];
  }>
> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const canVerify = getCommunityRoleCapabilities(ctx.role).canVerifyDirectoryProfiles;
  const admin = createSupabaseAdminClient();

  const [profilesRes, requestsRes] = await Promise.all([
    admin
      .from("community_professional_profiles")
      .select(
        "id, membership_id, display_name, occupation, profession, business_name, skills, services_offered, education, experience_years, service_availability, directory_visibility, consent_granted, verified_by_admin, masked_contact_enabled"
      )
      .eq("community_id", ctx.communityId)
      .order("verified_by_admin", { ascending: false })
      .order("display_name", { ascending: true })
      .limit(200),
    admin
      .from("professional_contact_requests")
      .select("*")
      .eq("community_id", ctx.communityId)
      .order("created_at", { ascending: false })
      .limit(50),
  ]);

  const mapped: ProfessionalProfileItem[] = (profilesRes.data ?? []).map((row) => ({
    id: row.id,
    membershipId: row.membership_id,
    displayName: row.display_name,
    occupation: row.occupation,
    profession: row.profession,
    businessName: row.business_name,
    skills: Array.isArray(row.skills) ? row.skills : [],
    servicesOffered: row.services_offered,
    education: row.education,
    experienceYears: row.experience_years,
    serviceAvailability: row.service_availability,
    directoryVisibility: row.directory_visibility,
    consentGranted: row.consent_granted,
    verifiedByAdmin: row.verified_by_admin,
    maskedContactEnabled: row.masked_contact_enabled,
    isOwnProfile: row.membership_id === ctx.membershipId,
  }));

  const ownProfile = mapped.find((p) => p.isOwnProfile) ?? null;
  const visibleDirectory = filterVisibleDirectoryProfiles(mapped, ctx.membershipId, canVerify);

  const ownProfileId = ownProfile?.id;
  const scopedRequests = (requestsRes.data ?? [])
    .filter(
      (r) =>
        r.requester_membership_id === ctx.membershipId ||
        (ownProfileId && r.profile_id === ownProfileId)
    )
    .map((r) => ({
      id: r.id,
      profileId: r.profile_id,
      subject: r.subject,
      message: r.message,
      preferredChannel: r.preferred_channel,
      status: r.status,
      createdAt: r.created_at,
      isIncoming: ownProfileId === r.profile_id,
    }));

  return {
    ok: true,
    data: {
      canVerifyProfiles: canVerify,
      ownProfile,
      directory: visibleDirectory,
      contactRequests: scopedRequests,
    },
  };
}

export async function upsertProfessionalProfile(params: {
  communitySlug: string;
  input: z.infer<typeof upsertProfessionalProfileSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const admin = createSupabaseAdminClient();
  const skills = params.input.skillsText
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 20);

  const effectiveVisibility = params.input.consentGranted
    ? params.input.directoryVisibility
    : "hidden";

  const { data, error } = await admin
    .from("community_professional_profiles")
    .upsert(
      {
        community_id: ctx.communityId,
        membership_id: ctx.membershipId,
        display_name: params.input.displayName,
        occupation: params.input.occupation,
        profession: params.input.profession,
        business_name: params.input.businessName || null,
        skills,
        services_offered: params.input.servicesOffered || null,
        education: params.input.education || null,
        experience_years: params.input.experienceYears ?? null,
        service_availability: params.input.serviceAvailability,
        directory_visibility: effectiveVisibility,
        consent_granted: params.input.consentGranted,
        consent_updated_at: new Date().toISOString(),
        masked_contact_enabled: params.input.maskedContactEnabled,
      },
      { onConflict: "community_id,membership_id" }
    )
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not save professional directory profile." },
    };
  }

  await recordSecurityAuditLog({
    communityId: ctx.communityId,
    actorId: ctx.userId,
    action: params.input.consentGranted
      ? "community.directory.profile_consented"
      : "community.directory.consent_withdrawn",
    targetType: "community_professional_profile",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id } };
}

export async function verifyProfessionalProfile(params: {
  communitySlug: string;
  profileId: string;
  verified: boolean;
}): Promise<ServiceResult<{ updated: true }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  if (!getCommunityRoleCapabilities(ctx.role).canVerifyDirectoryProfiles) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Admin verification permissions required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("community_professional_profiles")
    .update({
      verified_by_admin: params.verified,
      verified_at: params.verified ? new Date().toISOString() : null,
      verified_by: params.verified ? ctx.userId : null,
    })
    .eq("id", params.profileId)
    .eq("community_id", ctx.communityId);

  if (error) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Verification update failed." } };
  }

  await recordSecurityAuditLog({
    communityId: ctx.communityId,
    actorId: ctx.userId,
    action: "community.directory.profile_verified",
    targetType: "community_professional_profile",
    targetId: params.profileId,
    metadata: { verified: params.verified },
  });

  return { ok: true, data: { updated: true } };
}

export async function sendProfessionalContactRequest(params: {
  communitySlug: string;
  input: z.infer<typeof createProfessionalContactRequestSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) {
    return ctxRes;
  }

  const ctx = ctxRes.data;
  const admin = createSupabaseAdminClient();

  const { data: targetProfile } = await admin
    .from("community_professional_profiles")
    .select("id, consent_granted, directory_visibility")
    .eq("id", params.input.profileId)
    .eq("community_id", ctx.communityId)
    .maybeSingle();

  if (
    !targetProfile ||
    !targetProfile.consent_granted ||
    targetProfile.directory_visibility === "hidden"
  ) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Target neighbor has not consented to directory contact requests.",
      },
    };
  }

  const { data, error } = await admin
    .from("professional_contact_requests")
    .insert({
      community_id: ctx.communityId,
      profile_id: targetProfile.id,
      requester_membership_id: ctx.membershipId,
      subject: params.input.subject,
      message: params.input.message,
      preferred_channel: params.input.preferredChannel,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not send contact request." },
    };
  }

  return { ok: true, data: { id: data.id } };
}
