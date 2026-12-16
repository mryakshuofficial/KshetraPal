import type { z } from "zod";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { gateSyncBatchSchema } from "@/schemas/phase08-10";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type { GateSyncEventItem, PatrolLogItem, ShiftHandoverItem } from "@/types/phase08-10";
import type { ServiceResult } from "@/types/result";

export async function getAdvancedSecurityOverview(communitySlug: string): Promise<
  ServiceResult<{
    isSecurityOperator: boolean;
    syncEvents: GateSyncEventItem[];
    patrols: PatrolLogItem[];
    handovers: ShiftHandoverItem[];
  }>
> {
  const ctxRes = await resolveVerifiedMemberContext(communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  if (!caps.canManageSecurity) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Security operator authorization required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const [syncRes, patrolRes, handoverRes] = await Promise.all([
    admin
      .from("gate_offline_sync_events")
      .select("id, client_event_id, event_type, sync_status, conflict_reason, client_recorded_at")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(30),
    admin
      .from("security_patrol_logs")
      .select("id, checkpoint_name, patrol_status, notes, patrolled_at")
      .eq("community_id", communityId)
      .order("patrolled_at", { ascending: false })
      .limit(30),
    admin
      .from("gate_shift_handovers")
      .select(
        "id, gate_name, incoming_guard_name, keys_handed_over, pending_incidents_summary, status, handed_over_at"
      )
      .eq("community_id", communityId)
      .order("handed_over_at", { ascending: false })
      .limit(20),
  ]);

  return {
    ok: true,
    data: {
      isSecurityOperator: true,
      syncEvents: (syncRes.data ?? []).map((e) => ({
        id: e.id,
        clientEventId: e.client_event_id,
        eventType: e.event_type,
        syncStatus: e.sync_status,
        conflictReason: e.conflict_reason,
        clientRecordedAt: e.client_recorded_at,
      })),
      patrols: (patrolRes.data ?? []).map((p) => ({
        id: p.id,
        checkpointName: p.checkpoint_name,
        patrolStatus: p.patrol_status as PatrolLogItem["patrolStatus"],
        notes: p.notes,
        patrolledAt: p.patrolled_at,
      })),
      handovers: (handoverRes.data ?? []).map((h) => ({
        id: h.id,
        gateName: h.gate_name,
        incomingGuardName: h.incoming_guard_name,
        keysHandedOver: h.keys_handed_over,
        pendingIncidentsSummary: h.pending_incidents_summary,
        status: h.status as ShiftHandoverItem["status"],
        handedOverAt: h.handed_over_at,
      })),
    },
  };
}

/**
 * Reconciles queued offline gate PWA events idempotently by (community_id, client_event_id).
 */
export async function syncOfflineGateEvents(params: {
  communitySlug: string;
  input: z.output<typeof gateSyncBatchSchema>;
}): Promise<ServiceResult<{ synced: number; duplicatesIgnored: number; conflicts: number }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, membershipId, userId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  if (!caps.canManageSecurity) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Security operator authorization required." },
    };
  }

  const admin = createSupabaseAdminClient();
  let synced = 0;
  let duplicatesIgnored = 0;
  let conflicts = 0;

  for (const evt of params.input.events) {
    const { data: existing } = await admin
      .from("gate_offline_sync_events")
      .select("id")
      .eq("community_id", communityId)
      .eq("client_event_id", evt.clientEventId)
      .maybeSingle();

    if (existing) {
      duplicatesIgnored += 1;
      continue;
    }

    const parsedDate = Date.parse(evt.clientRecordedAt);
    const isStaleConflict = Number.isNaN(parsedDate) || parsedDate > Date.now() + 5 * 60_000;

    const status = isStaleConflict ? "conflict" : "synced";
    const { error } = await admin.from("gate_offline_sync_events").insert({
      community_id: communityId,
      guard_membership_id: membershipId,
      client_event_id: evt.clientEventId,
      event_type: evt.eventType,
      payload: evt.payload,
      sync_status: status,
      conflict_reason: isStaleConflict
        ? "Client timestamp exceeds future clock skew threshold"
        : null,
      client_recorded_at: Number.isNaN(parsedDate)
        ? new Date().toISOString()
        : new Date(parsedDate).toISOString(),
    });

    if (!error) {
      if (isStaleConflict) conflicts += 1;
      else synced += 1;
    }
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: userId,
    action: "security.offline_gate.synced",
    targetType: "gate_offline_sync_event",
    metadata: { synced, duplicatesIgnored, conflicts },
  });

  return { ok: true, data: { synced, duplicatesIgnored, conflicts } };
}

export async function recordPatrolOrHandover(params: {
  communitySlug: string;
  mode: "patrol" | "handover" | "ack_handover";
  payload: Record<string, unknown>;
}): Promise<ServiceResult<{ ok: true }>> {
  const ctxRes = await resolveVerifiedMemberContext(params.communitySlug);
  if (!ctxRes.ok) return ctxRes;

  const { communityId, membershipId, role } = ctxRes.data;
  const caps = getCommunityRoleCapabilities(role);
  if (!caps.canManageSecurity) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Security role required." } };
  }

  const admin = createSupabaseAdminClient();

  if (params.mode === "patrol") {
    const checkpoint = String(params.payload.checkpointName ?? "").trim();
    const patrolStatus =
      params.payload.patrolStatus === "issue_flagged" ? "issue_flagged" : "clear";
    if (checkpoint.length < 2) {
      return {
        ok: false,
        error: { code: "VALIDATION_ERROR", message: "Checkpoint name required." },
      };
    }
    await admin.from("security_patrol_logs").insert({
      community_id: communityId,
      guard_membership_id: membershipId,
      checkpoint_name: checkpoint,
      patrol_status: patrolStatus,
      notes: params.payload.notes ? String(params.payload.notes) : null,
    });
    return { ok: true, data: { ok: true } };
  }

  if (params.mode === "handover") {
    const gateName = String(params.payload.gateName ?? "Main Gate").trim();
    const incoming = String(params.payload.incomingGuardName ?? "").trim();
    if (incoming.length < 2) {
      return {
        ok: false,
        error: { code: "VALIDATION_ERROR", message: "Incoming guard name required." },
      };
    }
    await admin.from("gate_shift_handovers").insert({
      community_id: communityId,
      gate_name: gateName,
      outgoing_guard_membership_id: membershipId,
      incoming_guard_name: incoming,
      keys_handed_over: params.payload.keysHandedOver
        ? String(params.payload.keysHandedOver)
        : null,
      pending_incidents_summary: params.payload.pendingIncidentsSummary
        ? String(params.payload.pendingIncidentsSummary)
        : null,
      status: "handed_over",
    });
    return { ok: true, data: { ok: true } };
  }

  const handoverId = String(params.payload.handoverId ?? "");
  await admin
    .from("gate_shift_handovers")
    .update({ status: "acknowledged", acknowledged_by_membership_id: membershipId })
    .eq("id", handoverId)
    .eq("community_id", communityId);
  return { ok: true, data: { ok: true } };
}
