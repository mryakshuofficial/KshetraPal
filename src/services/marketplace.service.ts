import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { canTransitionListingStatus } from "@/lib/security/marketplace-guards";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { MarketplaceActionRequest } from "@/schemas/marketplace";
import { resolveVerifiedMemberContext } from "@/services/resident-context.helper";
import { recordSecurityAuditLog } from "@/services/tenant.service";
import type {
  ListingStatus,
  MarketplaceHubData,
  MarketplaceInteractionItem,
  MarketplaceListingItem,
  MarketplaceReportItem,
  MarketplaceSection,
  RentalAgreementItem,
} from "@/types/marketplace";
import type { ServiceResult } from "@/types/result";
import { calculateDaysUntilExpiry } from "@/lib/security/marketplace-guards";

interface ListingRow {
  id: string;
  section: MarketplaceSection;
  category: string;
  title: string;
  description: string;
  status: ListingStatus;
  owner_membership_id: string;
  property_id: string | null;
  price_amount: number | null;
  deposit_amount: number | null;
  currency: string;
  location_text: string | null;
  destination_text: string | null;
  contact_consent: boolean;
  contact_preference: "in_app_request" | "directory_profile" | "unit_intercom";
  photo_paths: unknown;
  metadata: Record<string, unknown> | null;
  created_at: string;
}

interface MemberProfileJoin {
  id: string;
  role_key: string;
  profiles: { full_name: string | null } | Array<{ full_name: string | null }> | null;
}

function getProfileDisplayName(row: MemberProfileJoin | undefined): string {
  if (!row?.profiles) return "Community Member";
  const p = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles;
  return p?.full_name?.trim() || "Community Member";
}

function sanitizeMetadataForSection(
  section: MarketplaceSection,
  raw: Record<string, unknown>,
  canModerate: boolean
): Record<string, unknown> {
  const cleaned: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(raw)) {
    if (typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      cleaned[key] = value;
    }
  }
  if (section === "services") {
    cleaned.verifiedProvider = canModerate ? Boolean(raw.verifiedProvider) : false;
  }
  if (section === "carpooling") {
    const seats = Number(raw.totalSeats ?? 3);
    const clampedSeats = Number.isFinite(seats) ? Math.min(8, Math.max(1, Math.trunc(seats))) : 3;
    cleaned.totalSeats = clampedSeats;
    cleaned.availableSeats = clampedSeats;
  }
  if (section === "group_buying") {
    const minQty = Number(raw.minQuantity ?? 5);
    const maxPart = Number(raw.maxParticipants ?? 20);
    cleaned.minQuantity = Number.isFinite(minQty) ? Math.max(1, Math.trunc(minQty)) : 5;
    cleaned.maxParticipants = Number.isFinite(maxPart) ? Math.max(1, Math.trunc(maxPart)) : 20;
    cleaned.organizerOrderStatus = "collecting";
  }
  return cleaned;
}

export async function getMarketplaceHubData(
  communitySlug: string
): Promise<ServiceResult<MarketplaceHubData>> {
  const portal = await resolveVerifiedMemberContext(communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const { communityId, membershipId, role } = portal.data;
  const caps = getCommunityRoleCapabilities(role);
  const canModerate = caps.canModerateMarketplace;
  const canCreate = caps.canCreateMarketplaceListing;

  const admin = createSupabaseAdminClient();

  const [
    listingsRes,
    interactionsRes,
    agreementsRes,
    reviewsRes,
    reportsRes,
    propsRes,
    membersRes,
  ] = await Promise.all([
    admin
      .from("community_marketplace_listings")
      .select(
        "id, section, category, title, description, status, owner_membership_id, property_id, price_amount, deposit_amount, currency, location_text, destination_text, contact_consent, contact_preference, photo_paths, metadata, created_at"
      )
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(120),
    admin
      .from("marketplace_interactions")
      .select(
        "id, listing_id, requester_membership_id, interaction_type, status, quantity, requested_start, requested_end, message, verification_note, condition_before, condition_after, created_at"
      )
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(150),
    admin
      .from("rental_agreements")
      .select(
        "id, listing_id, property_id, owner_membership_id, tenant_membership_id, tenant_name, monthly_rent, security_deposit, currency, lease_start, lease_end, reminder_days_before, status, terms_notes, created_at"
      )
      .eq("community_id", communityId)
      .order("lease_end", { ascending: true })
      .limit(60),
    admin
      .from("marketplace_provider_reviews")
      .select("listing_id, rating")
      .eq("community_id", communityId),
    admin
      .from("marketplace_reports")
      .select(
        "id, listing_id, reporter_membership_id, reason, details, status, moderator_note, created_at"
      )
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(60),
    admin
      .from("properties")
      .select(
        "id, property_number, occupancy_status, ownership_status, owner_membership_id, tenant_membership_id"
      )
      .eq("community_id", communityId)
      .order("property_number", { ascending: true }),
    admin
      .from("community_memberships")
      .select("id, role_key, profiles(full_name)")
      .eq("community_id", communityId)
      .eq("status", "active"),
  ]);

  const members = (membersRes.data ?? []) as unknown as MemberProfileJoin[];
  const memberById = new Map(members.map((m) => [m.id, m]));

  const propRows = (propsRes.data ?? []) as Array<{
    id: string;
    property_number: string;
    occupancy_status: string;
    ownership_status: string;
    owner_membership_id: string | null;
    tenant_membership_id: string | null;
  }>;
  const propById = new Map(propRows.map((p) => [p.id, p]));

  const ownerUnitByMemberId = new Map<string, string>();
  for (const p of propRows) {
    if (p.owner_membership_id && !ownerUnitByMemberId.has(p.owner_membership_id)) {
      ownerUnitByMemberId.set(p.owner_membership_id, p.property_number);
    }
    if (p.tenant_membership_id && !ownerUnitByMemberId.has(p.tenant_membership_id)) {
      ownerUnitByMemberId.set(p.tenant_membership_id, p.property_number);
    }
  }

  const ratingsMap = new Map<string, { sum: number; count: number }>();
  for (const rev of reviewsRes.data ?? []) {
    const r = rev as { listing_id: string; rating: number };
    const prev = ratingsMap.get(r.listing_id) ?? { sum: 0, count: 0 };
    ratingsMap.set(r.listing_id, { sum: prev.sum + r.rating, count: prev.count + 1 });
  }

  const participantQtyMap = new Map<string, number>();
  for (const ix of interactionsRes.data ?? []) {
    const row = ix as { listing_id: string; status: string; quantity: number };
    if (row.status === "pending" || row.status === "approved" || row.status === "picked_up") {
      participantQtyMap.set(
        row.listing_id,
        (participantQtyMap.get(row.listing_id) ?? 0) + (row.quantity ?? 1)
      );
    }
  }

  const visibleStatuses: ReadonlySet<string> = new Set([
    "active",
    "reserved",
    "in_progress",
    "claimed",
    "completed",
    "closed",
  ]);

  const rawListings = (listingsRes.data ?? []) as ListingRow[];
  const listingById = new Map(rawListings.map((l) => [l.id, l]));

  const listings: MarketplaceListingItem[] = rawListings
    .filter(
      (row) =>
        canModerate || row.owner_membership_id === membershipId || visibleStatuses.has(row.status)
    )
    .map((row) => {
      const prop = row.property_id ? propById.get(row.property_id) : undefined;
      const ratingStats = ratingsMap.get(row.id);
      return {
        id: row.id,
        section: row.section,
        category: row.category,
        title: row.title,
        description: row.description,
        status: row.status,
        ownerMembershipId: row.owner_membership_id,
        ownerDisplayName: getProfileDisplayName(memberById.get(row.owner_membership_id)),
        ownerUnitLabel: row.contact_consent
          ? (ownerUnitByMemberId.get(row.owner_membership_id) ?? null)
          : null,
        propertyId: row.property_id,
        propertyNumber: prop?.property_number ?? null,
        propertyOccupancyStatus: prop?.occupancy_status ?? null,
        priceAmount: row.price_amount === null ? null : Number(row.price_amount),
        depositAmount: row.deposit_amount === null ? null : Number(row.deposit_amount),
        currency: row.currency || "INR",
        locationText: row.location_text,
        destinationText: row.destination_text,
        contactConsent: Boolean(row.contact_consent),
        contactPreference: row.contact_preference,
        photoPaths: Array.isArray(row.photo_paths)
          ? row.photo_paths.filter((v): v is string => typeof v === "string")
          : [],
        metadata: row.metadata ?? {},
        averageRating: ratingStats
          ? Number((ratingStats.sum / ratingStats.count).toFixed(1))
          : null,
        reviewCount: ratingStats?.count ?? 0,
        activeParticipantsCount: participantQtyMap.get(row.id) ?? 0,
        isOwnListing: row.owner_membership_id === membershipId,
        createdAt: row.created_at,
      };
    });

  // Note: wait — TypeScript method on row literal above would fail! Extract helper cleanly.
  const myInteractions: MarketplaceInteractionItem[] = [];
  const incomingInteractions: MarketplaceInteractionItem[] = [];

  for (const rawIx of interactionsRes.data ?? []) {
    const row = rawIx as {
      id: string;
      listing_id: string;
      requester_membership_id: string;
      interaction_type: MarketplaceInteractionItem["interactionType"];
      status: MarketplaceInteractionItem["status"];
      quantity: number;
      requested_start: string | null;
      requested_end: string | null;
      message: string | null;
      verification_note: string | null;
      condition_before: string | null;
      condition_after: string | null;
      created_at: string;
    };
    const listing = listingById.get(row.listing_id);
    if (!listing) continue;
    const isRequester = row.requester_membership_id === membershipId;
    const isListingOwner = listing.owner_membership_id === membershipId;

    if (!isRequester && !isListingOwner && !canModerate) {
      continue;
    }

    const dto: MarketplaceInteractionItem = {
      id: row.id,
      listingId: row.listing_id,
      listingTitle: listing.title,
      section: listing.section,
      requesterMembershipId: row.requester_membership_id,
      requesterName: getProfileDisplayName(memberById.get(row.requester_membership_id)),
      interactionType: row.interaction_type,
      status: row.status,
      quantity: row.quantity,
      requestedStart: row.requested_start,
      requestedEnd: row.requested_end,
      message: row.message,
      verificationNote: row.verification_note,
      conditionBefore: row.condition_before,
      conditionAfter: row.condition_after,
      createdAt: row.created_at,
    };

    if (isRequester) myInteractions.push(dto);
    if (isListingOwner || canModerate) incomingInteractions.push(dto);
  }

  const rentalAgreements: RentalAgreementItem[] = (agreementsRes.data ?? [])
    .filter((a) => {
      const row = a as { owner_membership_id: string; tenant_membership_id: string | null };
      return (
        canModerate ||
        row.owner_membership_id === membershipId ||
        row.tenant_membership_id === membershipId
      );
    })
    .map((a) => {
      const row = a as {
        id: string;
        listing_id: string | null;
        property_id: string;
        owner_membership_id: string;
        tenant_membership_id: string | null;
        tenant_name: string;
        monthly_rent: number;
        security_deposit: number;
        currency: string;
        lease_start: string;
        lease_end: string;
        reminder_days_before: number;
        status: RentalAgreementItem["status"];
        terms_notes: string | null;
        created_at: string;
      };
      const daysUntilExpiry = calculateDaysUntilExpiry(row.lease_end);
      return {
        id: row.id,
        listingId: row.listing_id,
        propertyId: row.property_id,
        propertyNumber: propById.get(row.property_id)?.property_number ?? "Unit",
        ownerMembershipId: row.owner_membership_id,
        tenantMembershipId: row.tenant_membership_id,
        tenantName: row.tenant_name,
        monthlyRent: Number(row.monthly_rent),
        securityDeposit: Number(row.security_deposit),
        currency: row.currency || "INR",
        leaseStart: row.lease_start,
        leaseEnd: row.lease_end,
        reminderDaysBefore: row.reminder_days_before,
        daysUntilExpiry,
        isExpiringSoon:
          row.status === "active" &&
          daysUntilExpiry >= 0 &&
          daysUntilExpiry <= row.reminder_days_before,
        status: row.status,
        termsNotes: row.terms_notes,
        createdAt: row.created_at,
      };
    });

  const reports: MarketplaceReportItem[] = (reportsRes.data ?? [])
    .filter((r) => {
      const row = r as { reporter_membership_id: string };
      return canModerate || row.reporter_membership_id === membershipId;
    })
    .map((r) => {
      const row = r as {
        id: string;
        listing_id: string;
        reason: string;
        details: string | null;
        status: MarketplaceReportItem["status"];
        moderator_note: string | null;
        created_at: string;
      };
      return {
        id: row.id,
        listingId: row.listing_id,
        listingTitle: listingById.get(row.listing_id)?.title ?? "Listing",
        reason: row.reason,
        details: row.details,
        status: row.status,
        moderatorNote: row.moderator_note,
        createdAt: row.created_at,
      };
    });

  return {
    ok: true,
    data: {
      canCreate,
      canModerate,
      actorMembershipId: membershipId,
      listings,
      myInteractions,
      incomingInteractions,
      rentalAgreements,
      reports,
      propertyOptions: propRows
        .filter(
          (p) =>
            canModerate ||
            p.owner_membership_id === membershipId ||
            p.tenant_membership_id === membershipId
        )
        .map((p) => ({
          id: p.id,
          label: `${p.property_number} (${p.occupancy_status})`,
          occupancyStatus: p.occupancy_status,
          ownershipStatus: p.ownership_status,
        })),
      memberOptions: canModerate
        ? members.map((m) => ({
            id: m.id,
            label: `${getProfileDisplayName(m)} (${m.role_key.replaceAll("_", " ")})`,
          }))
        : [],
    },
  };
}

export async function createMarketplaceListing(params: {
  communitySlug: string;
  payload: Extract<MarketplaceActionRequest, { action: "create_listing" }>["payload"];
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveVerifiedMemberContext(params.communitySlug);
  if (!portal.ok) return portal;

  const { communityId, membershipId, userId, role } = portal.data;
  const caps = getCommunityRoleCapabilities(role);
  if (!caps.canCreateMarketplaceListing) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Your role cannot publish marketplace listings." },
    };
  }

  const admin = createSupabaseAdminClient();
  const input = params.payload;

  if (input.propertyId) {
    const { data: prop } = await admin
      .from("properties")
      .select("id, owner_membership_id")
      .eq("id", input.propertyId)
      .eq("community_id", communityId)
      .maybeSingle();

    if (!prop) {
      return {
        ok: false,
        error: {
          code: "NOT_FOUND",
          message: "Selected property does not belong to this community.",
        },
      };
    }

    if (!caps.canModerateMarketplace && prop.owner_membership_id !== membershipId) {
      return {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "You can only list properties you own or manage.",
        },
      };
    }
  }

  // Rental listings created by non-moderators enter moderator approval queue; occupancy stays separate.
  const initialStatus: ListingStatus =
    input.section === "rentals" && !caps.canModerateMarketplace ? "pending_approval" : "active";

  const sanitizedMeta = sanitizeMetadataForSection(
    input.section,
    input.metadata,
    caps.canModerateMarketplace
  );

  const { data: created, error } = await admin
    .from("community_marketplace_listings")
    .insert({
      community_id: communityId,
      section: input.section,
      category: input.category,
      title: input.title,
      description: input.description,
      status: initialStatus,
      owner_membership_id: membershipId,
      property_id: input.propertyId || null,
      price_amount: input.priceAmount ?? null,
      deposit_amount: input.depositAmount ?? null,
      currency: "INR",
      location_text: input.locationText || null,
      destination_text: input.destinationText || null,
      contact_consent: input.contactConsent,
      contact_preference: input.contactPreference,
      photo_paths: input.photoPaths,
      metadata: sanitizedMeta,
    })
    .select("id")
    .single();

  if (error || !created) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not publish listing right now." },
    };
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: userId,
    action: "marketplace.listing.created",
    targetType: "community_marketplace_listing",
    targetId: created.id,
    metadata: { section: input.section, status: initialStatus },
  });

  return { ok: true, data: { id: created.id } };
}

export async function updateMarketplaceListingStatus(params: {
  communitySlug: string;
  payload: Extract<MarketplaceActionRequest, { action: "update_listing_status" }>["payload"];
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveVerifiedMemberContext(params.communitySlug);
  if (!portal.ok) return portal;

  const { communityId, membershipId, userId, role } = portal.data;
  const caps = getCommunityRoleCapabilities(role);
  const admin = createSupabaseAdminClient();

  const { data: existing } = await admin
    .from("community_marketplace_listings")
    .select("id, section, status, owner_membership_id, metadata")
    .eq("id", params.payload.listingId)
    .eq("community_id", communityId)
    .maybeSingle();

  if (!existing) {
    return { ok: false, error: { code: "NOT_FOUND", message: "Listing not found." } };
  }

  const isOwner = existing.owner_membership_id === membershipId;
  if (!isOwner && !caps.canModerateMarketplace) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Only the listing owner or moderators can update it." },
    };
  }

  if (
    (existing.status === "pending_approval" && params.payload.status === "active") ||
    params.payload.status === "removed" ||
    params.payload.verifyProvider !== undefined
  ) {
    if (!caps.canModerateMarketplace) {
      return {
        ok: false,
        error: {
          code: "FORBIDDEN",
          message: "Administrator/moderator permission is required for approval or verification.",
        },
      };
    }
  }

  if (!canTransitionListingStatus(existing.status as ListingStatus, params.payload.status)) {
    return {
      ok: false,
      error: {
        code: "VALIDATION_ERROR",
        message: `Cannot transition listing from ${existing.status} to ${params.payload.status}.`,
      },
    };
  }

  const nextMeta = { ...((existing.metadata as Record<string, unknown> | null) ?? {}) };
  if (typeof params.payload.verifyProvider === "boolean") {
    nextMeta.verifiedProvider = params.payload.verifyProvider;
  }
  if (params.payload.organizerOrderStatus && existing.section === "group_buying") {
    nextMeta.organizerOrderStatus = params.payload.organizerOrderStatus;
  }

  const { error } = await admin
    .from("community_marketplace_listings")
    .update({
      status: params.payload.status,
      metadata: nextMeta,
    })
    .eq("id", existing.id)
    .eq("community_id", communityId);

  if (error) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Could not update listing status." },
    };
  }

  await recordSecurityAuditLog({
    communityId,
    actorId: userId,
    action: "marketplace.listing.updated",
    targetType: "community_marketplace_listing",
    targetId: existing.id,
    metadata: { status: params.payload.status },
  });

  return { ok: true, data: { id: existing.id } };
}
