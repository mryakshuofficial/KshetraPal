import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import {
  canTransitionInteractionStatus,
  hasDateWindowOverlap,
  isSectionCompatibleInteraction,
} from "@/lib/security/marketplace-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { MarketplaceActionRequest } from "@/schemas/marketplace";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type { InteractionStatus, MarketplaceSection } from "@/types/marketplace";
import type { ServiceResult } from "@/types/result";

export async function submitMarketplaceInteraction(params: {
  communitySlug: string;
  payload: Extract<MarketplaceActionRequest, { action: "submit_interaction" }>["payload"];
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveVerifiedMemberContext(params.communitySlug);
  if (!portal.ok) return portal;

  const { communityId, membershipId, userId, role } = portal.data;
  const caps = getCommunityRoleCapabilities(role);
  if (!caps.canCreateMarketplaceListing && role === "security_guard") {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Security roles cannot submit listing requests." },
    };
  }

  const admin = createSupabaseAdminClient();
  const input = params.payload;

  const { data: listing } = await admin
    .from("community_marketplace_listings")
    .select("id, section, status, owner_membership_id, metadata")
    .eq("id", input.listingId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!listing) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Listing not found." } };
  }

  if (listing.status !== "active") {
    return {
      ok: false,
      error: {
        code: "CONFLICT",
        message: "This listing is currently not accepting new requests.",
      },
    };
  }

  if (listing.owner_membership_id === membershipId) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "You cannot submit a request on your own listing.",
      },
    };
  }

  if (
    !isSectionCompatibleInteraction(listing.section as MarketplaceSection, input.interactionType)
  ) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Interaction type does not match listing section.",
      },
    };
  }

  const meta = (listing.metadata as Record<string, unknown> | null) ?? {};

  if (
    input.interactionType === "lost_found_claim" &&
    (!input.verificationNote || input.verificationNote.trim().length < 5)
  ) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Provide identifying proof or verification details to claim a Lost & Found item.",
      },
    };
  }

  if (input.interactionType === "borrow_request") {
    if (!input.requestedStart || !input.requestedEnd) {
      return {
        ok: false,
        error: { code: "VALIDATION_ERROR", message: "Select borrow start and return dates." },
      };
    }
    if (new Date(input.requestedEnd).getTime() <= new Date(input.requestedStart).getTime()) {
      return {
        ok: false,
        error: { code: "VALIDATION_ERROR", message: "Return date must be after pickup date." },
      };
    }
    const { data: existingBorrows } = await admin
      .from("marketplace_interactions")
      .select("requested_start, requested_end")
      .eq("listing_id", listing.id)
      .eq("community_id", communityId)
      .in("status", ["approved", "picked_up"]);

    const conflict = (existingBorrows ?? []).some(
      (b) =>
        b.requested_start &&
        b.requested_end &&
        hasDateWindowOverlap(
          input.requestedStart!,
          input.requestedEnd!,
          b.requested_start,
          b.requested_end
        )
    );
    if (conflict) {
      return {
        ok: false,
        error: {
          code: "CONFLICT",
          message: "This item is already reserved for part of the selected window.",
        },
      };
    }
  }

  if (input.interactionType === "group_buy_join") {
    if (typeof meta.deadlineAt === "string" && new Date(meta.deadlineAt).getTime() < Date.now()) {
      return {
        ok: false,
        error: { code: "CONFLICT", message: "The joining deadline for this group buy has passed." },
      };
    }
    const maxParticipants = Number(meta.maxParticipants ?? 20);
    const { data: currentJoins } = await admin
      .from("marketplace_interactions")
      .select("id, requester_membership_id")
      .eq("listing_id", listing.id)
      .eq("community_id", communityId)
      .in("status", ["pending", "approved"]);

    if ((currentJoins ?? []).some((j) => j.requester_membership_id === membershipId)) {
      return {
        ok: false,
        error: { code: "CONFLICT", message: "You have already joined this group order." },
      };
    }
    if ((currentJoins ?? []).length >= maxParticipants) {
      return {
        ok: false,
        error: { code: "CONFLICT", message: "This group buy has reached maximum participants." },
      };
    }
  }

  if (input.interactionType === "carpool_join") {
    const availableSeats = Number(meta.availableSeats ?? 0);
    if (availableSeats < input.quantity) {
      return {
        ok: false,
        error: {
          code: "CONFLICT",
          message: `Only ${Math.max(0, availableSeats)} seat(s) currently remain available.`,
        },
      };
    }
  }

  const { data: created, error } = await admin
    .from("marketplace_interactions")
    .insert({
      community_id: communityId,
      listing_id: listing.id,
      requester_membership_id: membershipId,
      interaction_type: input.interactionType,
      status: "pending",
      quantity: input.quantity,
      requested_start: input.requestedStart || null,
      requested_end: input.requestedEnd || null,
      message: input.message || null,
      verification_note: input.verificationNote || null,
    })
    .select("id")
    .single();

  if (error || !created) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not submit request right now." },
    };
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: userId,
    action: "marketplace.interaction.submitted",
    targetType: "marketplace_interaction",
    targetId: created.id,
    metadata: { listingId: listing.id, interactionType: input.interactionType },
  });

  return { ok: true, data: { id: created.id } };
}

export async function updateMarketplaceInteractionStatus(params: {
  communitySlug: string;
  payload: Extract<MarketplaceActionRequest, { action: "update_interaction" }>["payload"];
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveVerifiedMemberContext(params.communitySlug);
  if (!portal.ok) return portal;

  const { communityId, membershipId, userId, role } = portal.data;
  const caps = getCommunityRoleCapabilities(role);
  const admin = createSupabaseAdminClient();

  const { data: interaction } = await admin
    .from("marketplace_interactions")
    .select("id, listing_id, requester_membership_id, interaction_type, status, quantity")
    .eq("id", params.payload.interactionId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!interaction) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Request not found." } };
  }

  const { data: listing } = await admin
    .from("community_marketplace_listings")
    .select("id, owner_membership_id, metadata")
    .eq("id", interaction.listing_id)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!listing) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Parent listing not found." } };
  }

  const isRequester = interaction.requester_membership_id === membershipId;
  const isOwner = listing.owner_membership_id === membershipId;

  if (!isRequester && !isOwner && !caps.canModerateMarketplace) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "You do not have permission to update this request." },
    };
  }

  // Requesters can only cancel their own requests or flag a dispute after pickup.
  if (isRequester && !isOwner && !caps.canModerateMarketplace) {
    const allowedSelf =
      params.payload.status === "cancelled" || params.payload.status === "disputed";
    if (!allowedSelf) {
      return {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "Only the listing owner or moderators can approve, reject, or confirm returns.",
        },
      };
    }
  }

  if (
    !canTransitionInteractionStatus(interaction.status as InteractionStatus, params.payload.status)
  ) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: `Cannot move request from ${interaction.status} to ${params.payload.status}.`,
      },
    };
  }

  const listingMeta = { ...((listing.metadata as Record<string, unknown> | null) ?? {}) };
  if (interaction.interaction_type === "carpool_join") {
    const currentSeats = Number(listingMeta.availableSeats ?? 0);
    if (interaction.status === "pending" && params.payload.status === "approved") {
      if (currentSeats < interaction.quantity) {
        return {
          ok: false,
          error: { code: "CONFLICT", message: "Insufficient seats remaining on this ride." },
        };
      }
      listingMeta.availableSeats = currentSeats - interaction.quantity;
      await admin
        .from("community_marketplace_listings")
        .update({
          metadata: listingMeta,
          status: listingMeta.availableSeats === 0 ? "reserved" : "active",
        })
        .eq("id", listing.id)
        .eq("community_id", communityId);
    } else if (
      interaction.status === "approved" &&
      (params.payload.status === "cancelled" || params.payload.status === "rejected")
    ) {
      listingMeta.availableSeats = currentSeats + interaction.quantity;
      await admin
        .from("community_marketplace_listings")
        .update({ metadata: listingMeta, status: "active" })
        .eq("id", listing.id)
        .eq("community_id", communityId);
    }
  }

  if (
    interaction.interaction_type === "lost_found_claim" &&
    (params.payload.status === "approved" || params.payload.status === "completed")
  ) {
    await admin
      .from("community_marketplace_listings")
      .update({
        status: params.payload.status === "completed" ? "completed" : "claimed",
      })
      .eq("id", listing.id)
      .eq("community_id", communityId);
  }

  const { error } = await admin
    .from("marketplace_interactions")
    .update({
      status: params.payload.status,
      condition_before: params.payload.conditionBefore ?? undefined,
      condition_after: params.payload.conditionAfter ?? undefined,
      decided_by_membership_id: membershipId,
      decided_at: new Date().toISOString(),
    })
    .eq("id", interaction.id)
    .eq("community_id", communityId);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not update request status." },
    };
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: userId,
    action: "marketplace.interaction.updated",
    targetType: "marketplace_interaction",
    targetId: interaction.id,
    metadata: { status: params.payload.status },
  });

  return { ok: true, data: { id: interaction.id } };
}
