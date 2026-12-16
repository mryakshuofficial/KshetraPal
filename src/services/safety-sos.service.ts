import type { z } from "zod";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { sosActionSchema } from "@/schemas/phase08-10";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type { SafetyHubData } from "@/types/phase08-10";
import type { ServiceResult } from "@/types/result";

interface MemberJoin {
  id: string;
  profiles: { full_name: string | null } | Array<{ full_name: string | null }> | null;
}

function getMemberName(map: Map<string, string>, id: string | null | undefined): string {
  if (!id) return "Member";
  return map.get(id) ?? "Community Member";
}

export async function getSafetyHubOverview(
  communitySlug: string
): Promise<ServiceResult<SafetyHubData>> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, membershipId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  const canManageSafety = caps.canManageSafety;
  const admin = createSupabaseAdminClient();

  const [sosRes, donorsRes, bloodReqRes, profRes, seniorRes, childRes, exitRes, membersRes] =
    await Promise.all([
      admin
        .from("emergency_sos_alerts")
        .select(
          "id, triggered_by_membership_id, emergency_type, custom_type_label, location_note, status, resolution_note, dispatch_channel_note, created_at"
        )
        .eq("community_id", communityId)
        .order("created_at", { ascending: false })
        .limit(40),
      admin
        .from("blood_donor_profiles")
        .select("id, membership_id, blood_group, is_available, consent_granted, contact_preference")
        .eq("community_id", communityId),
      admin
        .from("blood_donation_requests")
        .select(
          "id, requester_membership_id, donor_profile_id, blood_group_needed, urgency, status, note, created_at"
        )
        .eq("community_id", communityId)
        .order("created_at", { ascending: false })
        .limit(30),
      admin
        .from("community_professional_profiles")
        .select("membership_id, profession, is_verified, consent_visible")
        .eq("community_id", communityId)
        .eq("consent_visible", true)
        .eq("is_verified", true),
      admin
        .from("senior_safety_checkins")
        .select("id, membership_id, schedule_hour, checked_in_date, status, note")
        .eq("community_id", communityId)
        .order("checked_in_date", { ascending: false })
        .limit(30),
      admin
        .from("child_safety_profiles")
        .select(
          "id, parent_membership_id, child_name, age_years, authorized_guardians, exit_alert_enabled"
        )
        .eq("community_id", communityId),
      admin
        .from("child_exit_requests")
        .select("id, child_profile_id, guardian_name, gate_name, status, created_at")
        .eq("community_id", communityId)
        .order("created_at", { ascending: false })
        .limit(30),
      admin
        .from("community_memberships")
        .select("id, profiles(full_name)")
        .eq("community_id", communityId)
        .eq("status", "active"),
    ]);

  const nameMap = new Map<string, string>();
  for (const m of (membersRes.data ?? []) as unknown as MemberJoin[]) {
    const p = Array.isArray(m.profiles) ? m.profiles[0] : m.profiles;
    nameMap.set(m.id, p?.full_name?.trim() || "Community Member");
  }

  const sosAlerts = (sosRes.data ?? [])
    .filter((a) => canManageSafety || a.triggered_by_membership_id === membershipId)
    .map((a) => ({
      id: a.id,
      emergencyType: a.emergency_type as SafetyHubData["sosAlerts"][number]["emergencyType"],
      customTypeLabel: a.custom_type_label,
      locationNote: a.location_note,
      status: a.status as SafetyHubData["sosAlerts"][number]["status"],
      triggeredByName: getMemberName(nameMap, a.triggered_by_membership_id),
      resolutionNote: a.resolution_note,
      dispatchChannelNote: a.dispatch_channel_note,
      createdAt: a.created_at,
    }));

  const bloodDonors = (donorsRes.data ?? [])
    .filter(
      (d) =>
        d.membership_id === membershipId || canManageSafety || (d.consent_granted && d.is_available)
    )
    .map((d) => ({
      id: d.id,
      membershipId: d.membership_id,
      memberName: getMemberName(nameMap, d.membership_id),
      bloodGroup: d.blood_group,
      isAvailable: d.is_available,
      consentGranted: d.consent_granted,
      contactPreference: d.contact_preference,
      isOwnProfile: d.membership_id === membershipId,
    }));

  const myDonorIds = new Set(bloodDonors.filter((d) => d.isOwnProfile).map((d) => d.id));
  const bloodRequests = (bloodReqRes.data ?? [])
    .filter(
      (r) =>
        canManageSafety ||
        r.requester_membership_id === membershipId ||
        myDonorIds.has(r.donor_profile_id)
    )
    .map((r) => ({
      id: r.id,
      donorProfileId: r.donor_profile_id,
      bloodGroupNeeded: r.blood_group_needed,
      urgency: r.urgency,
      status: r.status,
      note: r.note,
      requesterName: getMemberName(nameMap, r.requester_membership_id),
      createdAt: r.created_at,
    }));

  const medicalKeywords = [
    "doctor",
    "nurse",
    "physician",
    "paramedic",
    "medical",
    "surgeon",
    "dentist",
  ];
  const medicalResponders = (profRes.data ?? [])
    .filter((p) => medicalKeywords.some((k) => p.profession.toLowerCase().includes(k)))
    .map((p) => ({
      membershipId: p.membership_id,
      name: getMemberName(nameMap, p.membership_id),
      profession: p.profession,
      emergencyAvailable: true,
    }));

  const seniorCheckins = (seniorRes.data ?? [])
    .filter((s) => canManageSafety || s.membership_id === membershipId)
    .map((s) => ({
      id: s.id,
      membershipId: s.membership_id,
      memberName: getMemberName(nameMap, s.membership_id),
      scheduleHour: s.schedule_hour,
      checkedInDate: s.checked_in_date,
      status: s.status as SafetyHubData["seniorCheckins"][number]["status"],
      note: s.note,
    }));

  const childProfiles = (childRes.data ?? [])
    .filter((c) => canManageSafety || c.parent_membership_id === membershipId)
    .map((c) => ({
      id: c.id,
      parentMembershipId: c.parent_membership_id,
      childName: c.child_name,
      ageYears: c.age_years,
      authorizedGuardians: Array.isArray(c.authorized_guardians)
        ? c.authorized_guardians.filter((g): g is string => typeof g === "string")
        : [],
      exitAlertEnabled: c.exit_alert_enabled,
    }));

  const childMap = new Map(childProfiles.map((c) => [c.id, c]));
  const childExitRequests = (exitRes.data ?? [])
    .filter((e) => {
      const child = childMap.get(e.child_profile_id);
      return child && (canManageSafety || child.parentMembershipId === membershipId);
    })
    .map((e) => ({
      id: e.id,
      childProfileId: e.child_profile_id,
      childName: childMap.get(e.child_profile_id)?.childName ?? "Child",
      guardianName: e.guardian_name,
      gateName: e.gate_name,
      status: e.status as SafetyHubData["childExitRequests"][number]["status"],
      createdAt: e.created_at,
    }));

  return {
    ok: true,
    data: {
      canManageSafety,
      actorMembershipId: membershipId,
      sosAlerts,
      bloodDonors,
      bloodRequests,
      medicalResponders,
      seniorCheckins,
      childProfiles,
      childExitRequests,
    },
  };
}

export async function performSafetyAction(params: {
  communitySlug: string;
  input: z.output<typeof sosActionSchema>;
}): Promise<ServiceResult<{ id?: string; ok: true }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, membershipId, userId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  const admin = createSupabaseAdminClient();
  const req = params.input;

  switch (req.action) {
    case "trigger_sos": {
      const { data: created, error } = await admin
        .from("emergency_sos_alerts")
        .insert({
          community_id: communityId,
          triggered_by_membership_id: membershipId,
          property_id: req.payload.propertyId || null,
          emergency_type: req.payload.emergencyType,
          custom_type_label: req.payload.customTypeLabel || null,
          location_note: req.payload.locationNote,
          status: "triggered",
        })
        .select("id")
        .single();
      if (error || !created) {
        return {
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Could not log SOS alert." },
        };
      }
      await recordSecurityAuditLog({
        communityId,
        actorId: userId,
        action: "safety.sos.triggered",
        targetType: "emergency_sos_alert",
        targetId: created.id,
        metadata: { emergencyType: req.payload.emergencyType },
      });
      return { ok: true, data: { id: created.id, ok: true } };
    }

    case "update_sos": {
      if (!caps.canManageSafety) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Security/admin role required." },
        };
      }
      const { error } = await admin
        .from("emergency_sos_alerts")
        .update({
          status: req.payload.status,
          responder_membership_id: membershipId,
          resolution_note: req.payload.resolutionNote ?? undefined,
          acknowledged_at:
            req.payload.status === "acknowledged" ? new Date().toISOString() : undefined,
          resolved_at:
            req.payload.status === "resolved" || req.payload.status === "false_alarm"
              ? new Date().toISOString()
              : undefined,
        })
        .eq("id", req.payload.alertId)
        .eq("community_id", communityId);
      if (error) {
        return {
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Could not update SOS status." },
        };
      }
      await recordSecurityAuditLog({
        communityId,
        actorId: userId,
        action: "safety.sos.updated",
        targetType: "emergency_sos_alert",
        targetId: req.payload.alertId,
        metadata: { status: req.payload.status },
      });
      return { ok: true, data: { ok: true } };
    }

    case "upsert_blood_donor": {
      const { error } = await admin.from("blood_donor_profiles").upsert(
        {
          community_id: communityId,
          membership_id: membershipId,
          blood_group: req.payload.bloodGroup,
          is_available: req.payload.consentGranted ? req.payload.isAvailable : false,
          consent_granted: req.payload.consentGranted,
          contact_preference: req.payload.contactPreference,
          consent_withdrawn_at: req.payload.consentGranted ? null : new Date().toISOString(),
        },
        { onConflict: "community_id,membership_id" }
      );
      if (error) {
        return {
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Could not save donor consent." },
        };
      }
      return { ok: true, data: { ok: true } };
    }

    case "request_blood": {
      const { data: donor } = await admin
        .from("blood_donor_profiles")
        .select("id, membership_id, blood_group, consent_granted, is_available")
        .eq("id", req.payload.donorProfileId)
        .eq("community_id", communityId)
        .maybeSingle();

      if (!donor || !donor.consent_granted || !donor.is_available) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Donor is not currently opted-in or available." },
        };
      }
      const { data: created, error } = await admin
        .from("blood_donation_requests")
        .insert({
          community_id: communityId,
          requester_membership_id: membershipId,
          donor_profile_id: donor.id,
          blood_group_needed: donor.blood_group,
          urgency: req.payload.urgency,
          note: req.payload.note || null,
        })
        .select("id")
        .single();
      if (error || !created) {
        return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not send request." } };
      }
      await admin.from("sensitive_access_logs").insert({
        community_id: communityId,
        actor_user_id: userId,
        subject_membership_id: donor.membership_id,
        data_category: "medical_blood",
        purpose: `Blood donation contact request (${req.payload.urgency})`,
      });
      return { ok: true, data: { id: created.id, ok: true } };
    }

    case "respond_blood_request": {
      const { data: existing } = await admin
        .from("blood_donation_requests")
        .select("id, requester_membership_id, donor_profile_id")
        .eq("id", req.payload.requestId)
        .eq("community_id", communityId)
        .maybeSingle();
      if (!existing)
        return { ok: false, error: { code: "NOT_FOUND", message: "Request not found." } };

      const { data: donor } = await admin
        .from("blood_donor_profiles")
        .select("membership_id")
        .eq("id", existing.donor_profile_id)
        .maybeSingle();

      const isDonor = donor?.membership_id === membershipId;
      const isRequester = existing.requester_membership_id === membershipId;
      if (!isDonor && !isRequester && !caps.canManageSafety) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Not authorized for this request." },
        };
      }
      await admin
        .from("blood_donation_requests")
        .update({ status: req.payload.status })
        .eq("id", existing.id);
      return { ok: true, data: { ok: true } };
    }

    case "log_senior_checkin": {
      if (req.payload.escalateCheckinId) {
        if (!caps.canManageSafety) {
          return {
            ok: false,
            error: { code: "FORBIDDEN", message: "Security/admin role required." },
          };
        }
        await admin
          .from("senior_safety_checkins")
          .update({ status: "escalated", escalated_to_security_at: new Date().toISOString() })
          .eq("id", req.payload.escalateCheckinId)
          .eq("community_id", communityId);
        return { ok: true, data: { ok: true } };
      }

      const today = new Date().toISOString().slice(0, 10);
      await admin.from("senior_safety_checkins").upsert(
        {
          community_id: communityId,
          membership_id: membershipId,
          schedule_hour: req.payload.scheduleHour,
          checked_in_date: today,
          status: "checked_in",
          note: req.payload.note || "I am okay today.",
        },
        { onConflict: "community_id,membership_id,checked_in_date" }
      );
      return { ok: true, data: { ok: true } };
    }

    case "create_child_profile": {
      const guardians = req.payload.authorizedGuardiansRaw
        .split(",")
        .map((g) => g.trim())
        .filter(Boolean);
      const { data: created, error } = await admin
        .from("child_safety_profiles")
        .insert({
          community_id: communityId,
          parent_membership_id: membershipId,
          child_name: req.payload.childName,
          age_years: req.payload.ageYears,
          authorized_guardians: guardians,
          exit_alert_enabled: req.payload.exitAlertEnabled,
        })
        .select("id")
        .single();
      if (error || !created) {
        return {
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Could not save child profile." },
        };
      }
      return { ok: true, data: { id: created.id, ok: true } };
    }

    case "trigger_child_exit": {
      if (!caps.canManageSafety) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Only gate security/admins log exits." },
        };
      }
      const { data: child } = await admin
        .from("child_safety_profiles")
        .select("id, parent_membership_id, authorized_guardians")
        .eq("id", req.payload.childProfileId)
        .eq("community_id", communityId)
        .maybeSingle();
      if (!child)
        return { ok: false, error: { code: "NOT_FOUND", message: "Child profile not found." } };

      const { data: created, error } = await admin
        .from("child_exit_requests")
        .insert({
          community_id: communityId,
          child_profile_id: child.id,
          guardian_name: req.payload.guardianName,
          gate_name: req.payload.gateName,
          status: "pending_parent",
          verified_by_membership_id: membershipId,
        })
        .select("id")
        .single();
      if (error || !created) {
        return {
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Could not trigger exit check." },
        };
      }
      await admin.from("sensitive_access_logs").insert({
        community_id: communityId,
        actor_user_id: userId,
        subject_membership_id: child.parent_membership_id,
        data_category: "child_safety",
        purpose: `Gate exit check logged at ${req.payload.gateName}`,
      });
      return { ok: true, data: { id: created.id, ok: true } };
    }

    case "decide_child_exit": {
      const { data: exitRow } = await admin
        .from("child_exit_requests")
        .select("id, child_profile_id")
        .eq("id", req.payload.exitRequestId)
        .eq("community_id", communityId)
        .maybeSingle();
      if (!exitRow)
        return { ok: false, error: { code: "NOT_FOUND", message: "Exit request not found." } };

      const { data: child } = await admin
        .from("child_safety_profiles")
        .select("parent_membership_id")
        .eq("id", exitRow.child_profile_id)
        .maybeSingle();

      if (child?.parent_membership_id !== membershipId && !caps.canManageSafety) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Only the authorizing parent or admin can decide." },
        };
      }
      await admin
        .from("child_exit_requests")
        .update({ status: req.payload.status, decided_at: new Date().toISOString() })
        .eq("id", exitRow.id);
      return { ok: true, data: { ok: true } };
    }
  }
}
