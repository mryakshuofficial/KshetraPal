import { isSupabaseConfigured } from "@/config/env";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { getServerSessionSnapshot, recordSecurityAuditLog } from "@/services/tenant.service";
import type { ServiceResult } from "@/types/result";
import type { CommunityMembershipSummary } from "@/types/tenant";

export interface PersonalApplicationItem {
  id: string;
  communityName: string;
  communityType: string;
  location: string;
  approximateProperties: number;
  status: "pending" | "approved" | "rejected";
  rejectionReason: string | null;
  createdCommunitySlug: string | null;
  createdAt: string;
}

export interface PersonalAccountOverviewData {
  user: {
    id: string;
    email: string;
    fullName: string | null;
    isSuperAdmin: boolean;
  };
  memberships: CommunityMembershipSummary[];
  applications: PersonalApplicationItem[];
}

export async function getPersonalAccountOverview(): Promise<
  ServiceResult<PersonalAccountOverviewData>
> {
  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    return session;
  }

  if (!isSupabaseConfigured() || !process.env.SUPABASE_SERVICE_ROLE_KEY) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Server configuration is incomplete." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: apps } = await admin
    .from("community_creation_requests")
    .select(
      "id, community_name, community_type, location, approximate_properties, status, rejection_reason, created_community_id, created_at, communities(slug)"
    )
    .or(`applicant_user_id.eq.${session.data.user.id},email.eq.${session.data.user.email}`)
    .order("created_at", { ascending: false })
    .limit(25);

  const applications: PersonalApplicationItem[] = (apps ?? []).map((row) => {
    const community = Array.isArray(row.communities) ? row.communities[0] : row.communities;
    return {
      id: row.id,
      communityName: row.community_name,
      communityType: row.community_type,
      location: row.location,
      approximateProperties: row.approximate_properties,
      status: row.status,
      rejectionReason: row.rejection_reason,
      createdCommunitySlug: community?.slug ?? null,
      createdAt: row.created_at,
    };
  });

  return {
    ok: true,
    data: {
      user: {
        id: session.data.user.id,
        email: session.data.user.email,
        fullName: session.data.user.fullName,
        isSuperAdmin: session.data.user.isSuperAdmin,
      },
      memberships: session.data.memberships,
      applications,
    },
  };
}

export async function updatePersonalAccountProfile(params: {
  fullName: string;
}): Promise<ServiceResult<{ updated: true }>> {
  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    return session;
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin
    .from("profiles")
    .update({ full_name: params.fullName })
    .eq("id", session.data.user.id);

  if (error) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not update profile." } };
  }

  await recordSecurityAuditLog({
    actorId: session.data.user.id,
    action: "account.profile.updated",
    targetType: "profile",
    targetId: session.data.user.id,
  });

  return { ok: true, data: { updated: true } };
}
