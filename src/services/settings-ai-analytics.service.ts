import type { z } from "zod";
import { platformDefaultBranding } from "@/config/theme";
import { generateNoticeDraft } from "@/lib/ai/local-adapter";
import { getIntegrationStatusRegistry } from "@/lib/integrations/providers";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { computeGreenSocietyScore } from "@/lib/security/phase08-10-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { settingsBrandingActionSchema } from "@/schemas/phase08-10";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type {
  AutomationExecutionItem,
  AutomationWorkflowItem,
  CommunityInitiativeItem,
  PrivacyDataRequestItem,
  SustainabilityMetricItem,
} from "@/types/phase08-10";
import type { ServiceResult } from "@/types/result";

export async function getSettingsAnalyticsAndSustainability(communitySlug: string): Promise<
  ServiceResult<{
    canManageBranding: boolean;
    canManageAutomation: boolean;
    branding: {
      communityName: string;
      primaryColor: string;
      secondaryColor: string;
      accentColor: string;
      backgroundColor: string;
      logoUrl: string;
      faviconUrl: string;
      welcomeMessage: string;
      subdomainSlug: string;
      customDomain: string;
    };
    analytics: {
      totalProperties: number;
      occupiedProperties: number;
      openComplaints: number;
      resolvedComplaints: number;
      activeVisitorsToday: number;
      openSosCount: number;
    };
    greenScore: ReturnType<typeof computeGreenSocietyScore>;
    sustainabilityMetrics: SustainabilityMetricItem[];
    initiatives: CommunityInitiativeItem[];
    workflows: AutomationWorkflowItem[];
    executions: AutomationExecutionItem[];
    privacyRequests: PrivacyDataRequestItem[];
    integrations: ReturnType<typeof getIntegrationStatusRegistry>;
  }>
> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, membershipId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  const admin = createSupabaseAdminClient();

  const [
    commRes,
    brandRes,
    propsRes,
    compRes,
    visRes,
    sosRes,
    sustRes,
    initRes,
    wfRes,
    execRes,
    privRes,
  ] = await Promise.all([
    admin.from("communities").select("name").eq("id", communityId).single(),
    admin
      .from("community_branding")
      .select(
        "primary_color, secondary_color, accent_color, background_color, logo_url, favicon_url, welcome_message, subdomain_slug, custom_domain"
      )
      .eq("community_id", communityId)
      .maybeSingle(),
    admin.from("properties").select("id, occupancy_status").eq("community_id", communityId),
    admin.from("complaints").select("id, status").eq("community_id", communityId),
    admin.from("visitors").select("id, status").eq("community_id", communityId),
    admin.from("emergency_sos_alerts").select("id, status").eq("community_id", communityId),
    admin
      .from("sustainability_metrics")
      .select("id, category, metric_label, metric_value, unit, recorded_on")
      .eq("community_id", communityId)
      .order("recorded_on", { ascending: false })
      .limit(40),
    admin
      .from("community_initiatives")
      .select(
        "id, initiative_type, title, description, scheduled_for, points_reward, participant_count, status"
      )
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(30),
    caps.canManageAutomation
      ? admin
          .from("automation_workflows")
          .select("id, name, trigger_event, action_type, is_enabled, retry_limit, created_at")
          .eq("community_id", communityId)
          .order("created_at", { ascending: false })
      : Promise.resolve({ data: [] }),
    caps.canManageAutomation
      ? admin
          .from("automation_executions")
          .select("id, workflow_id, status, attempt_count, error_message, executed_at")
          .eq("community_id", communityId)
          .order("executed_at", { ascending: false })
          .limit(20)
      : Promise.resolve({ data: [] }),
    admin
      .from("privacy_data_requests")
      .select("id, membership_id, request_type, details, status, created_at")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(30),
  ]);

  const props = propsRes.data ?? [];
  const comps = compRes.data ?? [];
  const sustainabilityMetrics: SustainabilityMetricItem[] = (sustRes.data ?? []).map((m) => ({
    id: m.id,
    category: m.category as SustainabilityMetricItem["category"],
    metricLabel: m.metric_label,
    metricValue: Number(m.metric_value),
    unit: m.unit,
    recordedOn: m.recorded_on,
  }));

  const greenScore = computeGreenSocietyScore(
    sustainabilityMetrics.map((m) => ({ category: m.category, metricValue: m.metricValue }))
  );

  return {
    ok: true,
    data: {
      canManageBranding: caps.canManageBranding,
      canManageAutomation: caps.canManageAutomation,
      branding: {
        communityName: commRes.data?.name ?? "Community",
        primaryColor: brandRes.data?.primary_color ?? platformDefaultBranding.primaryColor,
        secondaryColor: brandRes.data?.secondary_color ?? platformDefaultBranding.secondaryColor,
        accentColor:
          brandRes.data?.accent_color ??
          brandRes.data?.secondary_color ??
          platformDefaultBranding.secondaryColor,
        backgroundColor: brandRes.data?.background_color ?? platformDefaultBranding.backgroundColor,
        logoUrl: brandRes.data?.logo_url ?? "",
        faviconUrl: brandRes.data?.favicon_url ?? "",
        welcomeMessage: brandRes.data?.welcome_message ?? "",
        subdomainSlug: brandRes.data?.subdomain_slug ?? "",
        customDomain: brandRes.data?.custom_domain ?? "",
      },
      analytics: {
        totalProperties: props.length,
        occupiedProperties: props.filter((p) => p.occupancy_status === "occupied").length,
        openComplaints: comps.filter((c) => c.status !== "resolved" && c.status !== "closed")
          .length,
        resolvedComplaints: comps.filter((c) => c.status === "resolved" || c.status === "closed")
          .length,
        activeVisitorsToday: (visRes.data ?? []).filter((v) => v.status === "checked_in").length,
        openSosCount: (sosRes.data ?? []).filter(
          (s) =>
            s.status === "triggered" || s.status === "acknowledged" || s.status === "responding"
        ).length,
      },
      greenScore,
      sustainabilityMetrics,
      initiatives: (initRes.data ?? []).map((i) => ({
        id: i.id,
        initiativeType: i.initiative_type as CommunityInitiativeItem["initiativeType"],
        title: i.title,
        description: i.description,
        scheduledFor: i.scheduled_for,
        pointsReward: i.points_reward,
        participantCount: i.participant_count,
        status: i.status,
      })),
      workflows: (wfRes.data ?? []).map((w) => ({
        id: w.id,
        name: w.name,
        triggerEvent: w.trigger_event,
        actionType: w.action_type,
        isEnabled: w.is_enabled,
        retryLimit: w.retry_limit,
        createdAt: w.created_at,
      })),
      executions: (execRes.data ?? []).map((e) => ({
        id: e.id,
        workflowId: e.workflow_id,
        status: e.status,
        attemptCount: e.attempt_count,
        errorMessage: e.error_message,
        executedAt: e.executed_at,
      })),
      privacyRequests: (privRes.data ?? [])
        .filter((r) => caps.canManageAutomation || r.membership_id === membershipId)
        .map((r) => ({
          id: r.id,
          requestType: r.request_type as PrivacyDataRequestItem["requestType"],
          details: r.details,
          status: r.status as PrivacyDataRequestItem["status"],
          createdAt: r.created_at,
        })),
      integrations: getIntegrationStatusRegistry(),
    },
  };
}

export async function performSettingsOrGovernanceAction(params: {
  communitySlug: string;
  input: z.output<typeof settingsBrandingActionSchema>;
}): Promise<ServiceResult<Record<string, unknown>>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, membershipId, userId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  const admin = createSupabaseAdminClient();
  const req = params.input;

  switch (req.action) {
    case "update_branding": {
      if (!caps.canManageBranding) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Owner or secretary permission required." },
        };
      }
      const b = req.payload.resetDefaults
        ? {
            primary_color: platformDefaultBranding.primaryColor,
            secondary_color: platformDefaultBranding.secondaryColor,
            accent_color: platformDefaultBranding.secondaryColor,
            background_color: platformDefaultBranding.backgroundColor,
            logo_url: null,
            favicon_url: null,
            welcome_message: null,
            subdomain_slug: null,
            custom_domain: null,
          }
        : {
            primary_color: req.payload.primaryColor,
            secondary_color: req.payload.secondaryColor,
            accent_color: req.payload.accentColor || req.payload.secondaryColor,
            background_color: req.payload.backgroundColor,
            logo_url: req.payload.logoUrl || null,
            favicon_url: req.payload.faviconUrl || null,
            welcome_message: req.payload.welcomeMessage || null,
            subdomain_slug: req.payload.subdomainSlug || null,
            custom_domain: req.payload.customDomain || null,
          };

      if (!req.payload.resetDefaults) {
        await admin
          .from("communities")
          .update({ name: req.payload.communityName })
          .eq("id", communityId);
      }
      const { error } = await admin
        .from("community_branding")
        .upsert({ community_id: communityId, ...b }, { onConflict: "community_id" });
      if (error) {
        return {
          ok: false,
          error: { code: "CONFLICT", message: "Subdomain slug may already be claimed or invalid." },
        };
      }
      await recordSecurityAuditLog({
        communityId,
        actorId: userId,
        action: "community.branding.updated",
        targetType: "community_branding",
        targetId: communityId,
      });
      return { ok: true, data: { ok: true } };
    }

    case "create_workflow": {
      if (!caps.canManageAutomation) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Automation admin permission required." },
        };
      }
      const { data: created, error } = await admin
        .from("automation_workflows")
        .insert({
          community_id: communityId,
          name: req.payload.name,
          trigger_event: req.payload.triggerEvent,
          action_type: req.payload.actionType,
          retry_limit: req.payload.retryLimit,
          created_by_membership_id: membershipId,
        })
        .select("id")
        .single();
      if (error || !created) {
        return {
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Could not save workflow." },
        };
      }
      return { ok: true, data: { id: created.id } };
    }

    case "run_workflow": {
      if (!caps.canManageAutomation) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Automation admin permission required." },
        };
      }
      const { data: wf } = await admin
        .from("automation_workflows")
        .select("id, name, trigger_event, action_type, retry_limit")
        .eq("id", req.payload.workflowId)
        .eq("community_id", communityId)
        .maybeSingle();
      if (!wf) return { ok: false, error: { code: "NOT_FOUND", message: "Workflow not found." } };

      const draft = generateNoticeDraft({
        topic: wf.name,
        category: wf.trigger_event.replaceAll("_", " "),
      });
      const attemptCount = req.payload.simulateFailure ? wf.retry_limit + 1 : 1;
      const finalStatus = req.payload.simulateFailure ? "failed" : "succeeded";

      const { data: exec } = await admin
        .from("automation_executions")
        .insert({
          workflow_id: wf.id,
          community_id: communityId,
          status: finalStatus,
          attempt_count: attemptCount,
          result_summary: { actionType: wf.action_type, previewTitle: draft.title },
          error_message: req.payload.simulateFailure
            ? `Exhausted ${wf.retry_limit} retry attempt(s)`
            : null,
        })
        .select("id")
        .single();

      return { ok: true, data: { executionId: exec?.id, status: finalStatus } };
    }

    case "record_sustainability": {
      if (!caps.canManageAutomation) {
        return { ok: false, error: { code: "FORBIDDEN", message: "Admin permission required." } };
      }
      await admin.from("sustainability_metrics").insert({
        community_id: communityId,
        category: req.payload.category,
        metric_label: req.payload.metricLabel,
        metric_value: req.payload.metricValue,
        unit: req.payload.unit,
        verified_by_membership_id: membershipId,
      });
      return { ok: true, data: { ok: true } };
    }

    case "create_initiative": {
      await admin.from("community_initiatives").insert({
        community_id: communityId,
        initiative_type: req.payload.initiativeType,
        title: req.payload.title,
        description: req.payload.description,
        points_reward: req.payload.pointsReward,
        organizer_membership_id: membershipId,
      });
      return { ok: true, data: { ok: true } };
    }

    case "submit_privacy_request": {
      const { data: created, error } = await admin
        .from("privacy_data_requests")
        .insert({
          community_id: communityId,
          membership_id: membershipId,
          user_id: userId,
          request_type: req.payload.requestType,
          details: req.payload.details,
          status: "pending",
        })
        .select("id")
        .single();
      if (error || !created) {
        return {
          ok: false,
          error: { code: "INTERNAL_ERROR", message: "Could not submit privacy request." },
        };
      }
      await admin.from("sensitive_access_logs").insert({
        community_id: communityId,
        actor_user_id: userId,
        subject_membership_id: membershipId,
        data_category: "privacy_export",
        purpose: `Resident submitted privacy ${req.payload.requestType} request`,
      });
      return { ok: true, data: { id: created.id } };
    }

    case "resolve_privacy_request": {
      if (!caps.canManageAutomation) {
        return {
          ok: false,
          error: { code: "FORBIDDEN", message: "Admin role required to resolve privacy requests." },
        };
      }
      await admin
        .from("privacy_data_requests")
        .update({
          status: req.payload.status,
          reviewed_by_membership_id: membershipId,
          reviewed_at: new Date().toISOString(),
        })
        .eq("id", req.payload.requestId)
        .eq("community_id", communityId);
      return { ok: true, data: { ok: true } };
    }
  }
}

/**
 * Generates an authorized, strictly self-scoped GDPR/DPDP personal data export for the authenticated member.
 */
export async function exportMemberPersonalData(
  communitySlug: string
): Promise<ServiceResult<Record<string, unknown>>> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, membershipId, userId } = ctxRes.data;
  const admin = createSupabaseAdminClient();

  const [profileRes, householdRes, vehiclesRes, donorRes, childRes] = await Promise.all([
    admin.from("profiles").select("full_name, email, phone").eq("id", userId).single(),
    admin
      .from("resident_households")
      .select("household_name, occupancy_role, privacy_settings, notification_preferences")
      .eq("community_id", communityId)
      .eq("membership_id", membershipId)
      .maybeSingle(),
    admin
      .from("vehicles")
      .select("vehicle_type, registration_number, model_name")
      .eq("community_id", communityId)
      .eq("owner_membership_id", membershipId),
    admin
      .from("blood_donor_profiles")
      .select("blood_group, consent_granted, is_available")
      .eq("community_id", communityId)
      .eq("membership_id", membershipId)
      .maybeSingle(),
    admin
      .from("child_safety_profiles")
      .select("child_name, age_years, exit_alert_enabled")
      .eq("community_id", communityId)
      .eq("parent_membership_id", membershipId),
  ]);

  await admin.from("sensitive_access_logs").insert({
    community_id: communityId,
    actor_user_id: userId,
    subject_membership_id: membershipId,
    data_category: "privacy_export",
    purpose: "Member downloaded personal data export",
  });

  return {
    ok: true,
    data: {
      exportedAt: new Date().toISOString(),
      communitySlug,
      profile: profileRes.data ?? null,
      household: householdRes.data ?? null,
      vehicles: vehiclesRes.data ?? [],
      bloodDonorOptIn: donorRes.data ?? null,
      childProfiles: childRes.data ?? [],
    },
  };
}
