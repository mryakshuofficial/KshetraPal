import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";
import type { ServiceResult } from "@/types/result";
import type { CommunityRole } from "@/types/tenant";

export interface MemberPortalContext {
  userId: string;
  communityId: string;
  communitySlug: string;
  role: CommunityRole;
  membershipId: string;
}

/**
 * Resolves the verified server session portal and active community_memberships.id.
 * Prevents duplicating membership queries across Phase 06 services.
 */
export async function resolveVerifiedMemberContext(
  communitySlug: string
): Promise<ServiceResult<MemberPortalContext>> {
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const admin = createSupabaseAdminClient();
  const { data: membership } = await admin
    .from("community_memberships")
    .select("id")
    .eq("community_id", portal.data.context.communityId)
    .eq("user_id", portal.data.context.userId)
    .eq("status", "active")
    .maybeSingle();

  if (!membership) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Active community membership required.",
      },
    };
  }

  return {
    ok: true,
    data: {
      userId: portal.data.context.userId,
      communityId: portal.data.context.communityId,
      communitySlug: portal.data.context.communitySlug,
      role: portal.data.context.role,
      membershipId: membership.id,
    },
  };
}

export async function getMemberPropertyIds(
  communityId: string,
  membershipId: string
): Promise<string[]> {
  const admin = createSupabaseAdminClient();
  const { data } = await admin
    .from("properties")
    .select("id")
    .eq("community_id", communityId)
    .or(`owner_membership_id.eq.${membershipId},tenant_membership_id.eq.${membershipId}`);

  return (data ?? []).map((row) => row.id);
}
