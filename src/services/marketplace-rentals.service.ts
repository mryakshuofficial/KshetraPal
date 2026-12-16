import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { calculateDaysUntilExpiry } from "@/lib/security/marketplace-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { MarketplaceActionRequest } from "@/schemas/marketplace";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type { ServiceResult } from "@/types/result";

export async function createRentalAgreement(params: {
  communitySlug: string;
  payload: Extract<MarketplaceActionRequest, { action: "create_rental_agreement" }>["payload"];
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveVerifiedMemberContext(params.communitySlug);
  if (!portal.ok) return portal;

  const { communityId, membershipId, userId, role } = portal.data;
  const caps = getCommunityRoleCapabilities(role);
  const admin = createSupabaseAdminClient();
  const input = params.payload;

  if (input.leaseEnd < input.leaseStart) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: "Lease end date must be on or after start date.",
      },
    };
  }

  const { data: prop } = await admin
    .from("properties")
    .select("id, owner_membership_id")
    .eq("id", input.propertyId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!prop) {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Property unit not found in this community." },
    };
  }

  if (!caps.canModerateMarketplace && prop.owner_membership_id !== membershipId) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Only the property owner or community admin can create rental agreements.",
      },
    };
  }

  const daysRemaining = calculateDaysUntilExpiry(input.leaseEnd);
  const initialStatus =
    daysRemaining < 0
      ? "ended"
      : daysRemaining <= input.reminderDaysBefore
        ? "expiring_soon"
        : "active";

  const { data: created, error } = await admin
    .from("rental_agreements")
    .insert({
      community_id: communityId,
      listing_id: input.listingId || null,
      property_id: prop.id,
      owner_membership_id: prop.owner_membership_id ?? membershipId,
      tenant_membership_id: input.tenantMembershipId || null,
      tenant_name: input.tenantName,
      monthly_rent: input.monthlyRent,
      security_deposit: input.securityDeposit,
      currency: "INR",
      lease_start: input.leaseStart,
      lease_end: input.leaseEnd,
      reminder_days_before: input.reminderDaysBefore,
      status: initialStatus,
      terms_notes: input.termsNotes || null,
    })
    .select("id")
    .single();

  if (error || !created) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not save rental agreement." },
    };
  }

  // Optional explicit occupancy update only when requested by owner/admin.
  if (input.syncPropertyTenancy) {
    await admin
      .from("properties")
      .update({
        occupancy_status: "occupied",
        ownership_status: "rented",
        tenant_membership_id: input.tenantMembershipId || null,
      })
      .eq("id", prop.id)
      .eq("community_id", communityId);
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: userId,
    action: "marketplace.rental_agreement.created",
    targetType: "rental_agreement",
    targetId: created.id,
    metadata: { propertyId: prop.id },
  });

  return { ok: true, data: { id: created.id } };
}

export async function submitProviderReview(params: {
  communitySlug: string;
  payload: Extract<MarketplaceActionRequest, { action: "submit_review" }>["payload"];
}): Promise<ServiceResult<{ ok: true }>> {
  const portal = await resolveVerifiedMemberContext(params.communitySlug);
  if (!portal.ok) return portal;

  const { communityId, membershipId, userId } = portal.data;
  const admin = createSupabaseAdminClient();

  const { data: listing } = await admin
    .from("community_marketplace_listings")
    .select("id, section, owner_membership_id")
    .eq("id", params.payload.listingId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!listing || listing.section !== "services") {
    return {
      ok: false,
      error: { code: "NOT_FOUND", message: "Service listing not found." },
    };
  }

  if (listing.owner_membership_id === membershipId) {
    return {
      ok: false,
      error: { code: "VALIDATION_ERROR", message: "You cannot rate your own service listing." },
    };
  }

  const { error } = await admin.from("marketplace_provider_reviews").upsert(
    {
      community_id: communityId,
      listing_id: listing.id,
      reviewer_membership_id: membershipId,
      rating: params.payload.rating,
      comment: params.payload.comment || null,
    },
    { onConflict: "listing_id,reviewer_membership_id" }
  );

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not submit service review." },
    };
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: userId,
    action: "marketplace.service.reviewed",
    targetType: "community_marketplace_listing",
    targetId: listing.id,
    metadata: { rating: params.payload.rating },
  });

  return { ok: true, data: { ok: true } };
}

export async function submitMarketplaceReport(params: {
  communitySlug: string;
  payload: Extract<MarketplaceActionRequest, { action: "submit_report" }>["payload"];
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveVerifiedMemberContext(params.communitySlug);
  if (!portal.ok) return portal;

  const { communityId, membershipId, userId } = portal.data;
  const admin = createSupabaseAdminClient();

  const { data: listing } = await admin
    .from("community_marketplace_listings")
    .select("id")
    .eq("id", params.payload.listingId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!listing) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Listing not found." } };
  }

  const { data: created, error } = await admin
    .from("marketplace_reports")
    .insert({
      community_id: communityId,
      listing_id: listing.id,
      reporter_membership_id: membershipId,
      reason: params.payload.reason,
      details: params.payload.details || null,
      status: "open",
    })
    .select("id")
    .single();

  if (error || !created) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not submit report right now." },
    };
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: userId,
    action: "marketplace.report.submitted",
    targetType: "marketplace_report",
    targetId: created.id,
    metadata: { listingId: listing.id },
  });

  return { ok: true, data: { id: created.id } };
}

export async function resolveMarketplaceReport(params: {
  communitySlug: string;
  payload: Extract<MarketplaceActionRequest, { action: "resolve_report" }>["payload"];
}): Promise<ServiceResult<{ ok: true }>> {
  const portal = await resolveVerifiedMemberContext(params.communitySlug);
  if (!portal.ok) return portal;

  const { communityId, membershipId, userId, role } = portal.data;
  const caps = getCommunityRoleCapabilities(role);
  if (!caps.canModerateMarketplace) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Moderator privileges are required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data: report } = await admin
    .from("marketplace_reports")
    .select("id, listing_id")
    .eq("id", params.payload.reportId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!report) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Report not found." } };
  }

  const { error } = await admin
    .from("marketplace_reports")
    .update({
      status: params.payload.status,
      moderator_note: params.payload.moderatorNote,
      reviewed_by_membership_id: membershipId,
      reviewed_at: new Date().toISOString(),
    })
    .eq("id", report.id)
    .eq("community_id", communityId);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not update moderation report." },
    };
  }

  if (params.payload.removeListing) {
    await admin
      .from("community_marketplace_listings")
      .update({ status: "removed" })
      .eq("id", report.listing_id)
      .eq("community_id", communityId);
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: userId,
    action: "marketplace.report.resolved",
    targetType: "marketplace_report",
    targetId: report.id,
    metadata: { status: params.payload.status, removedListing: params.payload.removeListing },
  });

  return { ok: true, data: { ok: true } };
}
