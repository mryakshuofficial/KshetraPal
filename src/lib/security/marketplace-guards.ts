import type { InteractionStatus, ListingStatus, MarketplaceSection } from "@/types/marketplace";

const VALID_LISTING_TRANSITIONS: Record<ListingStatus, ReadonlyArray<ListingStatus>> = {
  pending_approval: ["active", "archived", "removed"],
  active: [
    "paused",
    "reserved",
    "in_progress",
    "claimed",
    "completed",
    "closed",
    "cancelled",
    "archived",
    "removed",
  ],
  paused: ["active", "closed", "cancelled", "archived", "removed"],
  reserved: ["active", "in_progress", "completed", "cancelled", "removed"],
  in_progress: ["completed", "closed", "cancelled", "removed"],
  claimed: ["completed", "closed", "active", "removed"],
  completed: ["archived", "closed", "active"],
  closed: ["archived", "active"],
  cancelled: ["archived"],
  archived: ["active"],
  removed: [],
};

const VALID_INTERACTION_TRANSITIONS: Record<InteractionStatus, ReadonlyArray<InteractionStatus>> = {
  pending: ["approved", "rejected", "cancelled"],
  approved: ["picked_up", "completed", "cancelled", "disputed"],
  rejected: [],
  picked_up: ["returned", "disputed"],
  returned: ["completed", "disputed"],
  completed: [],
  cancelled: [],
  disputed: ["completed", "cancelled"],
};

export function canTransitionListingStatus(
  fromStatus: ListingStatus,
  toStatus: ListingStatus
): boolean {
  if (fromStatus === toStatus) return true;
  return VALID_LISTING_TRANSITIONS[fromStatus].includes(toStatus);
}

export function canTransitionInteractionStatus(
  fromStatus: InteractionStatus,
  toStatus: InteractionStatus
): boolean {
  if (fromStatus === toStatus) return true;
  return VALID_INTERACTION_TRANSITIONS[fromStatus].includes(toStatus);
}

export function isSectionCompatibleInteraction(
  section: MarketplaceSection,
  interactionType: string
): boolean {
  switch (section) {
    case "rentals":
      return (
        interactionType === "rental_enquiry" ||
        interactionType === "rental_viewing" ||
        interactionType === "rental_application"
      );
    case "buy_sell":
      return interactionType === "buy_enquiry";
    case "services":
      return interactionType === "service_booking";
    case "lost_found":
      return interactionType === "lost_found_claim";
    case "borrow":
      return interactionType === "borrow_request";
    case "group_buying":
      return interactionType === "group_buy_join";
    case "carpooling":
      return interactionType === "carpool_join";
    default:
      return false;
  }
}

export function hasDateWindowOverlap(
  aStartIso: string,
  aEndIso: string,
  bStartIso: string,
  bEndIso: string
): boolean {
  const aStart = new Date(aStartIso).getTime();
  const aEnd = new Date(aEndIso).getTime();
  const bStart = new Date(bStartIso).getTime();
  const bEnd = new Date(bEndIso).getTime();
  if (Number.isNaN(aStart) || Number.isNaN(aEnd) || Number.isNaN(bStart) || Number.isNaN(bEnd)) {
    return false;
  }
  return aStart < bEnd && bStart < aEnd;
}

export function calculateDaysUntilExpiry(leaseEndIso: string, now = new Date()): number {
  const end = new Date(`${leaseEndIso}T00:00:00Z`).getTime();
  const todayUtc = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.ceil((end - todayUtc) / 86_400_000);
}
