import { getPublicEnv, isSupabaseConfigured } from "@/config/env";
import { dispatchPortalAccessEmail } from "@/lib/email/transactional";
import { sha256Hex } from "@/lib/security/rate-limit";
import { evaluateInvitationAccess } from "@/lib/security/tenant-guard";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import type {
  ActivateInvitationInput,
  CreateCommunityInput,
  ResidentAccessRequestInput,
} from "@/schemas/auth";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type { InvitationValidationData } from "@/types/auth";
import type { ServiceResult } from "@/types/result";

/**
 * Submits a community creation application linked strictly to an authenticated, email-verified user.
 * Never trusts client-supplied email/userId and never grants admin roles automatically.
 */
export async function submitCommunityCreationApplication(
  input: CreateCommunityInput,
  verifiedApplicant: {
    userId: string;
    email: string;
    fullName: string | null;
  }
): Promise<ServiceResult<{ applicationId: string; emailDispatched: boolean }>> {
  if (!isSupabaseConfigured()) {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message:
          "Supabase is not configured yet. Configure environment variables before submitting live applications.",
      },
    };
  }

  try {
    const admin = process.env.SUPABASE_SERVICE_ROLE_KEY
      ? createSupabaseAdminClient()
      : await createSupabaseServerClient();

    const { data: existingPending } = await admin
      .from("community_creation_requests")
      .select("id")
      .eq("applicant_user_id", verifiedApplicant.userId)
      .ilike("community_name", input.communityName.trim())
      .eq("status", "pending")
      .maybeSingle();

    if (existingPending) {
      return {
        ok: false,
        error: {
          code: "CONFLICT",
          message: "You already have a pending application for this community name.",
        },
      };
    }

    const resolvedName =
      input.applicantName?.trim() || verifiedApplicant.fullName || verifiedApplicant.email;

    const { data, error } = await admin
      .from("community_creation_requests")
      .insert({
        applicant_user_id: verifiedApplicant.userId,
        community_name: input.communityName,
        applicant_name: resolvedName,
        email: verifiedApplicant.email.toLowerCase(),
        mobile: input.mobile,
        community_type: input.communityType,
        approximate_properties: input.approximateProperties,
        location: input.location,
        message: input.message || null,
        status: "pending",
      })
      .select("id")
      .single();

    if (error || !data) {
      return {
        ok: false,
        error: {
          code: error?.message.includes("duplicate") ? "CONFLICT" : "INTERNAL_ERROR",
          message: error?.message.includes("duplicate")
            ? "A pending application already exists for this community."
            : "Unable to submit community application right now.",
        },
      };
    }

    const appUrl = getPublicEnv().NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const dispatch = await dispatchPortalAccessEmail({
      email: verifiedApplicant.email,
      redirectTo: `${appUrl}/auth/confirm?next=/account`,
    });

    await recordSecurityAuditLog({
      actorId: verifiedApplicant.userId,
      action: "community.application.submitted",
      targetType: "community_creation_request",
      targetId: data.id,
      metadata: {
        communityType: input.communityType,
      },
    });

    return {
      ok: true,
      data: {
        applicationId: data.id,
        emailDispatched: dispatch.dispatched,
      },
    };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Unable to submit community application right now.",
      },
    };
  }
}

/**
 * Submits a controlled resident access request against an admin-issued registration link.
 * Request remains pending until community admin approval.
 */
export async function submitResidentAccessRequest(
  input: ResidentAccessRequestInput
): Promise<ServiceResult<{ requestId: string }>> {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Server onboarding configuration is incomplete.",
      },
    };
  }

  try {
    const admin = createSupabaseAdminClient();
    const codeHash = await sha256Hex(input.registrationCode);

    const { data: link } = await admin
      .from("community_registration_links")
      .select("id, community_id, is_active, expires_at")
      .eq("code_hash", codeHash)
      .maybeSingle();

    const expired = link?.expires_at ? Date.parse(link.expires_at) <= Date.now() : false;
    if (!link || !link.is_active || expired) {
      return {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "This community registration link is invalid or expired.",
        },
      };
    }

    const { data: existingPending } = await admin
      .from("community_access_requests")
      .select("id")
      .eq("community_id", link.community_id)
      .ilike("email", input.email.trim())
      .eq("status", "pending")
      .maybeSingle();

    if (existingPending) {
      return {
        ok: false,
        error: {
          code: "CONFLICT",
          message:
            "A pending access request for this email is already under review for this community.",
        },
      };
    }

    const vehiclesList = input.vehicles
      ? input.vehicles
          .split(",")
          .map((item) => item.trim())
          .filter(Boolean)
      : [];

    const emergencyContact =
      input.emergencyContactName || input.emergencyContactPhone
        ? {
            name: input.emergencyContactName || undefined,
            phone: input.emergencyContactPhone || undefined,
          }
        : null;

    const { data: created, error } = await admin
      .from("community_access_requests")
      .insert({
        community_id: link.community_id,
        registration_link_id: link.id,
        full_name: input.fullName,
        email: input.email,
        mobile: input.mobile,
        building_block: input.buildingBlock,
        floor_number: input.floorNumber,
        unit_label: input.unitLabel,
        property_type: input.propertyType,
        occupancy_type: input.occupancyType,
        household_size: input.householdSize,
        relationship: input.relationship,
        occupation: input.occupation,
        household_details: input.householdDetails || null,
        vehicles: vehiclesList,
        emergency_contact: emergencyContact,
        blood_group: input.bloodGroupConsent && input.bloodGroup ? input.bloodGroup : null,
        blood_group_consent: input.bloodGroupConsent,
        professional_skills: input.professionalSkills || null,
        privacy_consent: input.privacyConsent,
        consent_recorded_at: new Date().toISOString(),
        correction_request_note: input.correctionRequestNote || null,
        status: "pending",
      })
      .select("id")
      .single();

    if (error || !created) {
      return {
        ok: false,
        error: {
          code: "INTERNAL_ERROR",
          message: "Unable to submit access request.",
        },
      };
    }

    await recordSecurityAuditLog({
      communityId: link.community_id,
      action: "community.access_request.submitted",
      targetType: "community_access_request",
      targetId: created.id,
    });

    return { ok: true, data: { requestId: created.id } };
  } catch {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Unable to submit access request.",
      },
    };
  }
}

interface InvitationRow {
  id: string;
  community_id: string;
  email: string;
  role_key: string;
  status: "pending" | "accepted" | "expired" | "revoked";
  expires_at: string;
  communities: { name: string; slug: string } | Array<{ name: string; slug: string }> | null;
}

export async function lookupInvitationByToken(
  rawToken: string
): Promise<ServiceResult<InvitationValidationData>> {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false,
      error: {
        code: "INTERNAL_ERROR",
        message: "Invitation verification requires Supabase server configuration.",
      },
    };
  }

  try {
    const admin = createSupabaseAdminClient();
    const tokenHash = await sha256Hex(rawToken);
    const { data } = await admin
      .from("community_invitations")
      .select("id, community_id, email, role_key, status, expires_at, communities(name, slug)")
      .eq("token_hash", tokenHash)
      .maybeSingle();

    const row = data as InvitationRow | null;
    if (!row) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Invitation link was not found." },
      };
    }

    if (row.status !== "pending") {
      return {
        ok: false,
        error: { code: "CONFLICT", message: `This invitation is ${row.status}.` },
      };
    }

    if (Date.parse(row.expires_at) <= Date.now()) {
      return {
        ok: false,
        error: { code: "CONFLICT", message: "This invitation has expired." },
      };
    }

    const community = Array.isArray(row.communities) ? row.communities[0] : row.communities;
    if (!community) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Associated community is unavailable." },
      };
    }

    return {
      ok: true,
      data: {
        invitationId: row.id,
        communityId: row.community_id,
        communityName: community.name,
        communitySlug: community.slug,
        email: row.email,
        roleKey: row.role_key,
        expiresAt: row.expires_at,
      },
    };
  } catch {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Unable to validate invitation." },
    };
  }
}

/**
 * Activates a community invitation for an already-authenticated, email-verified user
 * without creating duplicate auth identities.
 */
export async function activateInvitationForAuthenticatedUser(params: {
  input: ActivateInvitationInput;
  userId: string;
  authenticatedEmail: string;
  emailVerified: boolean;
}): Promise<ServiceResult<{ communitySlug: string }>> {
  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Server configuration is incomplete." },
    };
  }

  try {
    const admin = createSupabaseAdminClient();
    const tokenHash = await sha256Hex(params.input.token);

    const { data } = await admin
      .from("community_invitations")
      .select(
        "id, community_id, email, role_key, status, expires_at, invited_by, communities(name, slug)"
      )
      .eq("token_hash", tokenHash)
      .maybeSingle();

    const row = data as (InvitationRow & { invited_by: string | null }) | null;
    if (!row) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Invitation could not be found." },
      };
    }

    const validation = evaluateInvitationAccess({
      authenticatedEmail: params.authenticatedEmail,
      emailVerified: params.emailVerified,
      invitationEmail: row.email,
      status: row.status,
      expiresAtIso: row.expires_at,
    });

    if (!validation.ok) {
      return validation;
    }

    const community = Array.isArray(row.communities) ? row.communities[0] : row.communities;
    if (!community) {
      return {
        ok: false,
        error: { code: "NOT_FOUND", message: "Community is no longer active." },
      };
    }

    if (params.input.password && params.input.password.trim().length >= 10) {
      const serverClient = await createSupabaseServerClient();
      const { error: pwError } = await serverClient.auth.updateUser({
        password: params.input.password,
      });
      if (pwError) {
        return {
          ok: false,
          error: {
            code: "VALIDATION_ERROR",
            message: pwError.message || "Could not save your password. Please try again.",
          },
        };
      }
    }

    await admin
      .from("profiles")
      .update({ full_name: params.input.fullName })
      .eq("id", params.userId);

    const { error: membershipError } = await admin.from("community_memberships").upsert(
      {
        community_id: row.community_id,
        user_id: params.userId,
        role_key: row.role_key,
        status: "active",
        invited_by: row.invited_by,
        activated_at: new Date().toISOString(),
      },
      { onConflict: "community_id,user_id" }
    );

    if (membershipError) {
      return {
        ok: false,
        error: { code: "INTERNAL_ERROR", message: "Could not activate membership." },
      };
    }

    await admin
      .from("community_invitations")
      .update({
        status: "accepted",
        accepted_by: params.userId,
        accepted_at: new Date().toISOString(),
      })
      .eq("id", row.id);

    await recordSecurityAuditLog({
      communityId: row.community_id,
      actorId: params.userId,
      action: "community.invitation.accepted",
      targetType: "community_invitation",
      targetId: row.id,
      metadata: { roleKey: row.role_key },
    });

    return { ok: true, data: { communitySlug: community.slug } };
  } catch {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Unable to activate invitation." },
    };
  }
}
