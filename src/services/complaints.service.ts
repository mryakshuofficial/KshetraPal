import { randomBytes } from "node:crypto";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  complaintFeedbackSchema,
  createComplaintSchema,
  updateComplaintWorkflowSchema,
} from "@/schemas/operations";
import {
  recordSecurityAuditLog,
  resolveAuthorizedCommunityPortal,
} from "@/services/tenant.service";
import type { ComplaintItem, ComplaintUpdateItem } from "@/types/operations";
import type { ServiceResult } from "@/types/result";
import type { z } from "zod";

const ALLOWED_TRANSITIONS: Record<string, ReadonlyArray<string>> = {
  submitted: ["under_review", "assigned", "closed"],
  under_review: ["assigned", "in_progress", "resolved", "closed"],
  assigned: ["in_progress", "resolved", "closed"],
  in_progress: ["resolved", "closed"],
  resolved: ["closed", "under_review"],
  closed: ["under_review"],
};

export function canTransitionComplaintStatus(params: {
  fromStatus: string;
  toStatus: string;
  allowReopen: boolean;
}): boolean {
  if (params.fromStatus === params.toStatus) {
    return true;
  }
  if (params.fromStatus === "closed" && params.toStatus === "under_review" && !params.allowReopen) {
    return false;
  }
  return (ALLOWED_TRANSITIONS[params.fromStatus] ?? []).includes(params.toStatus);
}

export async function getComplaintsOverview(communitySlug: string): Promise<
  ServiceResult<{
    canManage: boolean;
    isStaff: boolean;
    complaints: ComplaintItem[];
    updates: ComplaintUpdateItem[];
    staffOptions: Array<{ id: string; fullName: string; department: string }>;
  }>
> {
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const caps = getCommunityRoleCapabilities(portal.data.context.role);
  const isStaff = portal.data.context.role === "staff";
  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  let staffRecordId: string | null = null;
  if (isStaff) {
    const { data: membership } = await admin
      .from("community_memberships")
      .select("id")
      .eq("community_id", communityId)
      .eq("user_id", portal.data.context.userId)
      .maybeSingle();

    if (membership) {
      const { data: staffRow } = await admin
        .from("community_staff")
        .select("id")
        .eq("community_id", communityId)
        .eq("membership_id", membership.id)
        .maybeSingle();
      staffRecordId = staffRow?.id ?? null;
    }
  }

  let query = admin
    .from("complaints")
    .select("*")
    .eq("community_id", communityId)
    .order("created_at", { ascending: false })
    .limit(100);

  if (!caps.canManageComplaints) {
    if (isStaff) {
      if (!staffRecordId) {
        return {
          ok: true,
          data: { canManage: false, isStaff: true, complaints: [], updates: [], staffOptions: [] },
        };
      }
      query = query.eq("assigned_to_staff_id", staffRecordId);
    } else {
      query = query.eq("reported_by_user_id", portal.data.context.userId);
    }
  }

  const [{ data: rows }, { data: staffRows }] = await Promise.all([
    query,
    caps.canManageComplaints
      ? admin
          .from("community_staff")
          .select("id, full_name, department")
          .eq("community_id", communityId)
          .eq("employment_status", "active")
      : Promise.resolve({ data: [] }),
  ]);

  const complaints: ComplaintItem[] = (rows ?? []).map((r) => ({
    id: r.id,
    propertyId: r.property_id,
    complaintNumber: r.complaint_number,
    category: r.category,
    priority: r.priority,
    title: r.title,
    description: r.description,
    assignedToStaffId: r.assigned_to_staff_id,
    status: r.status,
    resolutionDetails: r.resolution_details,
    residentRating: r.resident_rating,
    residentFeedback: r.resident_feedback,
    allowReopen: r.allow_reopen,
    createdAt: r.created_at,
  }));

  const ids = complaints.map((c) => c.id);
  let updatesQuery =
    ids.length > 0
      ? admin
          .from("complaint_updates")
          .select("*")
          .eq("community_id", communityId)
          .in("complaint_id", ids)
          .order("created_at", { ascending: true })
      : null;

  if (updatesQuery && !caps.canManageComplaints && !isStaff) {
    updatesQuery = updatesQuery.eq("visibility", "resident_visible");
  }

  const { data: updateRows } = updatesQuery ? await updatesQuery : { data: [] };

  return {
    ok: true,
    data: {
      canManage: caps.canManageComplaints,
      isStaff,
      complaints,
      updates: (updateRows ?? []).map((u) => ({
        id: u.id,
        complaintId: u.complaint_id,
        visibility: u.visibility as "resident_visible" | "internal_only",
        fromStatus: u.from_status,
        toStatus: u.to_status,
        comment: u.comment,
        createdAt: u.created_at,
      })),
      staffOptions: (staffRows ?? []).map((s) => ({
        id: s.id,
        fullName: s.full_name,
        department: s.department,
      })),
    },
  };
}

export async function submitComplaint(params: {
  communitySlug: string;
  input: z.infer<typeof createComplaintSchema>;
}): Promise<ServiceResult<{ id: string; complaintNumber: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canSubmitComplaints) {
    return { ok: false, error: { code: "FORBIDDEN", message: "Role cannot submit complaints." } };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;
  const complaintNumber = `CMP-${randomBytes(3).toString("hex").toUpperCase()}`;

  if (params.input.propertyId) {
    const { data: prop } = await admin
      .from("properties")
      .select("id")
      .eq("id", params.input.propertyId)
      .eq("community_id", communityId)
      .maybeSingle();
    if (!prop) {
      return {
        ok: false,
        error: { code: "FORBIDDEN", message: "Selected property does not belong to community." },
      };
    }
  }

  const { data, error } = await admin
    .from("complaints")
    .insert({
      community_id: communityId,
      property_id: params.input.propertyId ?? null,
      complaint_number: complaintNumber,
      reported_by_user_id: portal.data.context.userId,
      category: params.input.category,
      priority: params.input.priority,
      title: params.input.title,
      description: params.input.description,
      status: "submitted",
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Unable to create complaint." } };
  }

  await admin.from("complaint_updates").insert({
    community_id: communityId,
    complaint_id: data.id,
    author_id: portal.data.context.userId,
    visibility: "resident_visible",
    to_status: "submitted",
    comment: "Complaint submitted.",
  });

  return { ok: true, data: { id: data.id, complaintNumber } };
}

export async function updateComplaintWorkflow(params: {
  communitySlug: string;
  input: z.infer<typeof updateComplaintWorkflowSchema>;
}): Promise<ServiceResult<{ status: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  const caps = getCommunityRoleCapabilities(portal.data.context.role);
  const isStaff = portal.data.context.role === "staff";

  if (!caps.canManageComplaints && !isStaff) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Unauthorized workflow transition." },
    };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const { data: existing } = await admin
    .from("complaints")
    .select("*")
    .eq("id", params.input.complaintId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Complaint not found." } };
  }

  if (isStaff) {
    const { data: membership } = await admin
      .from("community_memberships")
      .select("id")
      .eq("community_id", communityId)
      .eq("user_id", portal.data.context.userId)
      .maybeSingle();

    const { data: staffRow } = membership
      ? await admin
          .from("community_staff")
          .select("id")
          .eq("community_id", communityId)
          .eq("membership_id", membership.id)
          .maybeSingle()
      : { data: null };

    if (!staffRow || existing.assigned_to_staff_id !== staffRow.id) {
      return {
        ok: false,
        error: { code: "FORBIDDEN", message: "Staff can only update assigned complaints." },
      };
    }
  }

  if (
    !canTransitionComplaintStatus({
      fromStatus: existing.status,
      toStatus: params.input.toStatus,
      allowReopen: existing.allow_reopen,
    })
  ) {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: `Transition from ${existing.status} to ${params.input.toStatus} is not permitted.`,
      },
    };
  }

  const updateFields: Record<string, unknown> = {
    status: params.input.toStatus,
  };
  if (caps.canManageComplaints && params.input.assignedToStaffId !== undefined) {
    updateFields.assigned_to_staff_id = params.input.assignedToStaffId;
  }
  if (params.input.resolutionDetails) {
    updateFields.resolution_details = params.input.resolutionDetails;
  }
  if (params.input.toStatus === "resolved") {
    updateFields.resolved_at = new Date().toISOString();
  }
  if (params.input.toStatus === "closed") {
    updateFields.closed_at = new Date().toISOString();
  }

  await admin
    .from("complaints")
    .update(updateFields)
    .eq("id", existing.id)
    .eq("community_id", communityId);

  await admin.from("complaint_updates").insert({
    community_id: communityId,
    complaint_id: existing.id,
    author_id: portal.data.context.userId,
    visibility: params.input.visibility,
    from_status: existing.status,
    to_status: params.input.toStatus,
    comment: params.input.comment,
  });

  await recordSecurityAuditLog({
    communityId,
    actorId: portal.data.context.userId,
    action: "community.complaint.updated",
    targetType: "complaint",
    targetId: existing.id,
    metadata: { from: existing.status, to: params.input.toStatus },
  });

  return { ok: true, data: { status: params.input.toStatus } };
}

export async function submitComplaintFeedback(params: {
  communitySlug: string;
  input: z.infer<typeof complaintFeedbackSchema>;
}): Promise<ServiceResult<{ saved: true }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const admin = createSupabaseAdminClient();
  const { data: existing } = await admin
    .from("complaints")
    .select("id, reported_by_user_id")
    .eq("id", params.input.complaintId)
    .eq("community_id", portal.data.context.communityId)
    .maybeSingle();

  if (!existing || existing.reported_by_user_id !== portal.data.context.userId) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Only the reporter can rate resolution." },
    };
  }

  await admin
    .from("complaints")
    .update({
      resident_rating: params.input.rating,
      resident_feedback: params.input.feedback || null,
    })
    .eq("id", existing.id);

  return { ok: true, data: { saved: true } };
}
