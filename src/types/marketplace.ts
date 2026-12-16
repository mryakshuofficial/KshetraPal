export const MARKETPLACE_SECTIONS = [
  "rentals",
  "buy_sell",
  "services",
  "lost_found",
  "borrow",
  "group_buying",
  "carpooling",
] as const;

export type MarketplaceSection = (typeof MARKETPLACE_SECTIONS)[number];

export type ListingStatus =
  | "pending_approval"
  | "active"
  | "paused"
  | "reserved"
  | "in_progress"
  | "claimed"
  | "completed"
  | "closed"
  | "cancelled"
  | "archived"
  | "removed";

export type InteractionType =
  | "rental_enquiry"
  | "rental_viewing"
  | "rental_application"
  | "buy_enquiry"
  | "service_booking"
  | "lost_found_claim"
  | "borrow_request"
  | "group_buy_join"
  | "carpool_join";

export type InteractionStatus =
  | "pending"
  | "approved"
  | "rejected"
  | "picked_up"
  | "returned"
  | "completed"
  | "cancelled"
  | "disputed";

export interface MarketplaceListingItem {
  id: string;
  section: MarketplaceSection;
  category: string;
  title: string;
  description: string;
  status: ListingStatus;
  ownerMembershipId: string;
  ownerDisplayName: string;
  ownerUnitLabel: string | null;
  propertyId: string | null;
  propertyNumber: string | null;
  propertyOccupancyStatus: string | null;
  priceAmount: number | null;
  depositAmount: number | null;
  currency: string;
  locationText: string | null;
  destinationText: string | null;
  contactConsent: boolean;
  contactPreference: "in_app_request" | "directory_profile" | "unit_intercom";
  photoPaths: string[];
  metadata: Record<string, unknown>;
  averageRating: number | null;
  reviewCount: number;
  activeParticipantsCount: number;
  isOwnListing: boolean;
  createdAt: string;
}

export interface MarketplaceInteractionItem {
  id: string;
  listingId: string;
  listingTitle: string;
  section: MarketplaceSection;
  requesterMembershipId: string;
  requesterName: string;
  interactionType: InteractionType;
  status: InteractionStatus;
  quantity: number;
  requestedStart: string | null;
  requestedEnd: string | null;
  message: string | null;
  verificationNote: string | null;
  conditionBefore: string | null;
  conditionAfter: string | null;
  createdAt: string;
}

export interface RentalAgreementItem {
  id: string;
  listingId: string | null;
  propertyId: string;
  propertyNumber: string;
  ownerMembershipId: string;
  tenantMembershipId: string | null;
  tenantName: string;
  monthlyRent: number;
  securityDeposit: number;
  currency: string;
  leaseStart: string;
  leaseEnd: string;
  reminderDaysBefore: number;
  daysUntilExpiry: number;
  isExpiringSoon: boolean;
  status: "draft" | "active" | "expiring_soon" | "ended" | "terminated";
  termsNotes: string | null;
  createdAt: string;
}

export interface MarketplaceReportItem {
  id: string;
  listingId: string;
  listingTitle: string;
  reason: string;
  details: string | null;
  status: "open" | "under_review" | "resolved" | "dismissed";
  moderatorNote: string | null;
  createdAt: string;
}

export interface MarketplaceHubData {
  canCreate: boolean;
  canModerate: boolean;
  actorMembershipId: string;
  listings: MarketplaceListingItem[];
  myInteractions: MarketplaceInteractionItem[];
  incomingInteractions: MarketplaceInteractionItem[];
  rentalAgreements: RentalAgreementItem[];
  reports: MarketplaceReportItem[];
  propertyOptions: Array<{
    id: string;
    label: string;
    occupancyStatus: string;
    ownershipStatus: string;
  }>;
  memberOptions: Array<{ id: string; label: string }>;
}
