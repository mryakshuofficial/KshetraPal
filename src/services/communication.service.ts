import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type {
  castPollVoteSchema,
  createMeetingSchema,
  createNoticeSchema,
  createPollSchema,
} from "@/schemas/operations";
import {
  recordSecurityAuditLog,
  resolveAuthorizedCommunityPortal,
} from "@/services/tenant.service";
import type { MeetingItem, NoticeItem, PollItem } from "@/types/operations";
import type { ServiceResult } from "@/types/result";
import type { z } from "zod";

export function isPollAcceptingVotes(params: {
  status: string;
  closesAtIso: string;
  eligibleRoles: string[];
  userRole: string;
  nowMs?: number;
}): { allowed: boolean; reason?: string } {
  if (params.status !== "open") {
    return { allowed: false, reason: "This poll is not currently open." };
  }
  const closesMs = Date.parse(params.closesAtIso);
  if (Number.isNaN(closesMs) || closesMs <= (params.nowMs ?? Date.now())) {
    return { allowed: false, reason: "This poll has closed." };
  }
  if (params.eligibleRoles.length > 0 && !params.eligibleRoles.includes(params.userRole)) {
    return { allowed: false, reason: "Your community role is not eligible to vote in this poll." };
  }
  return { allowed: true };
}

export async function getCommunicationOverview(communitySlug: string): Promise<
  ServiceResult<{
    canManage: boolean;
    notices: NoticeItem[];
    polls: PollItem[];
    meetings: MeetingItem[];
  }>
> {
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const caps = getCommunityRoleCapabilities(portal.data.context.role);
  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  let noticesQuery = admin
    .from("community_notices")
    .select("*")
    .eq("community_id", communityId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (!caps.canManageCommunication) {
    noticesQuery = noticesQuery.eq("status", "published");
  }

  const [noticesRes, pollsRes, votesRes, meetingsRes] = await Promise.all([
    noticesQuery,
    admin
      .from("community_polls")
      .select("*")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(30),
    admin.from("poll_votes").select("poll_id, user_id, option_id").eq("community_id", communityId),
    admin
      .from("community_meetings")
      .select("*")
      .eq("community_id", communityId)
      .order("scheduled_at", { ascending: false })
      .limit(30),
  ]);

  const votes = votesRes.data ?? [];
  const polls: PollItem[] = (pollsRes.data ?? []).map((poll) => {
    const rawOptions = Array.isArray(poll.options)
      ? (poll.options as Array<{ id: string; label: string }>)
      : [];
    const pollVotes = votes.filter((v) => v.poll_id === poll.id);
    const ownVote = pollVotes.find((v) => v.user_id === portal.data.context.userId);
    return {
      id: poll.id,
      title: poll.title,
      description: poll.description,
      options: rawOptions.map((opt) => ({
        id: opt.id,
        label: opt.label,
        votes: pollVotes.filter((v) => v.option_id === opt.id).length,
      })),
      closesAt: poll.closes_at,
      status: poll.status,
      userVotedOptionId: ownVote?.option_id ?? null,
      totalVotes: pollVotes.length,
    };
  });

  return {
    ok: true,
    data: {
      canManage: caps.canManageCommunication,
      notices: (noticesRes.data ?? []).map((n) => ({
        id: n.id,
        title: n.title,
        body: n.body,
        category: n.category,
        priority: n.priority,
        status: n.status,
        createdAt: n.created_at,
      })),
      polls,
      meetings: (meetingsRes.data ?? []).map((m) => ({
        id: m.id,
        title: m.title,
        meetingType: m.meeting_type,
        scheduledAt: m.scheduled_at,
        location: m.location,
        agenda: m.agenda,
        minutes: m.minutes,
        status: m.status,
      })),
    },
  };
}

export async function createCommunityNotice(params: {
  communitySlug: string;
  input: z.infer<typeof createNoticeSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageCommunication) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Only authorized committee roles can publish notices." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("community_notices")
    .insert({
      community_id: portal.data.context.communityId,
      title: params.input.title,
      body: params.input.body,
      category: params.input.category,
      priority: params.input.priority,
      status: params.input.status,
      target_scope: params.input.targetScope,
      expires_at: params.input.expiresAt || null,
      publish_at: params.input.status === "published" ? new Date().toISOString() : null,
      created_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not save notice." } };
  }

  await recordSecurityAuditLog({
    communityId: portal.data.context.communityId,
    actorId: portal.data.context.userId,
    action: "community.communication.notice_created",
    targetType: "community_notice",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id } };
}

export async function createCommunityPoll(params: {
  communitySlug: string;
  input: z.infer<typeof createPollSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageCommunication) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Only authorized committee roles can create polls." },
    };
  }

  const options = params.input.optionsText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .slice(0, 10)
    .map((label, idx) => ({ id: `opt_${idx + 1}`, label }));

  if (options.length < 2) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "Polls require at least 2 options." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("community_polls")
    .insert({
      community_id: portal.data.context.communityId,
      title: params.input.title,
      description: params.input.description || null,
      options,
      closes_at: params.input.closesAt,
      status: "open",
      created_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not create poll." } };
  }

  return { ok: true, data: { id: data.id } };
}

export async function submitPollVote(params: {
  communitySlug: string;
  input: z.infer<typeof castPollVoteSchema>;
}): Promise<ServiceResult<{ voted: true }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const { data: poll } = await admin
    .from("community_polls")
    .select("id, status, closes_at, eligible_roles, options")
    .eq("id", params.input.pollId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!poll) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Poll not found." } };
  }

  const eligible = isPollAcceptingVotes({
    status: poll.status,
    closesAtIso: poll.closes_at,
    eligibleRoles: Array.isArray(poll.eligible_roles) ? (poll.eligible_roles as string[]) : [],
    userRole: portal.data.context.role,
  });

  if (!eligible.allowed) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: eligible.reason ?? "Voting is not permitted." },
    };
  }

  const { error } = await admin.from("poll_votes").insert({
    community_id: communityId,
    poll_id: poll.id,
    user_id: portal.data.context.userId,
    option_id: params.input.optionId,
  });

  if (error) {
    return {
      ok: false,
      error: { code: "CONFLICT", message: "You have already voted in this poll." },
    };
  }

  return { ok: true, data: { voted: true } };
}

export async function createCommunityMeeting(params: {
  communitySlug: string;
  input: z.infer<typeof createMeetingSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageCommunication) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Only authorized committee roles can create meetings." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("community_meetings")
    .insert({
      community_id: portal.data.context.communityId,
      title: params.input.title,
      meeting_type: params.input.meetingType,
      scheduled_at: params.input.scheduledAt,
      location: params.input.location,
      agenda: params.input.agenda,
      minutes: params.input.minutes || null,
      status: "scheduled",
      created_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not create meeting." } };
  }

  return { ok: true, data: { id: data.id } };
}
