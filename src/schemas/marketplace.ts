import { z } from "zod";
import { MARKETPLACE_SECTIONS } from "@/types/marketplace";

const safeAttachmentPathSchema = z
  .string()
  .trim()
  .min(3)
  .max(240)
  .refine(
    (val) =>
      !val.includes("..") &&
      !val.toLowerCase().startsWith("javascript:") &&
      (val.startsWith("/uploads/") ||
        val.startsWith("marketplace/") ||
        /^https?:\/\//i.test(val) === false),
    "Attachments must use validated local or tenant-scoped marketplace storage paths."
  );

export const createMarketplaceListingSchema = z.object({
  section: z.enum(MARKETPLACE_SECTIONS),
  category: z.string().trim().min(2, "Select a category.").max(60),
  title: z.string().trim().min(3, "Enter a clear title (min 3 chars).").max(140),
  description: z.string().trim().min(10, "Provide helpful details (min 10 chars).").max(2000),
  propertyId: z.string().uuid().optional().or(z.literal("")),
  priceAmount: z.coerce.number().min(0).max(10_000_000).optional(),
  depositAmount: z.coerce.number().min(0).max(50_000_000).optional(),
  locationText: z.string().trim().max(180).optional(),
  destinationText: z.string().trim().max(180).optional(),
  contactConsent: z.boolean().default(false),
  contactPreference: z
    .enum(["in_app_request", "directory_profile", "unit_intercom"])
    .default("in_app_request"),
  photoPaths: z.array(safeAttachmentPathSchema).max(6).default([]),
  metadata: z.record(z.string(), z.unknown()).default({}),
});

export const updateListingStatusSchema = z.object({
  listingId: z.string().uuid(),
  status: z.enum([
    "pending_approval",
    "active",
    "paused",
    "reserved",
    "in_progress",
    "claimed",
    "completed",
    "closed",
    "cancelled",
    "archived",
    "removed",
  ]),
  verifyProvider: z.boolean().optional(),
  organizerOrderStatus: z.string().trim().max(60).optional(),
});

export const createMarketplaceInteractionSchema = z.object({
  listingId: z.string().uuid(),
  interactionType: z.enum([
    "rental_enquiry",
    "rental_viewing",
    "rental_application",
    "buy_enquiry",
    "service_booking",
    "lost_found_claim",
    "borrow_request",
    "group_buy_join",
    "carpool_join",
  ]),
  quantity: z.coerce.number().int().min(1).max(25).default(1),
  requestedStart: z.string().trim().optional(),
  requestedEnd: z.string().trim().optional(),
  message: z.string().trim().max(1000).optional(),
  verificationNote: z.string().trim().max(1000).optional(),
});

export const updateInteractionStatusSchema = z.object({
  interactionId: z.string().uuid(),
  status: z.enum([
    "approved",
    "rejected",
    "picked_up",
    "returned",
    "completed",
    "cancelled",
    "disputed",
  ]),
  conditionBefore: z.string().trim().max(300).optional(),
  conditionAfter: z.string().trim().max(300).optional(),
});

export const createRentalAgreementSchema = z.object({
  listingId: z.string().uuid().optional().or(z.literal("")),
  propertyId: z.string().uuid("Select the rented property unit."),
  tenantMembershipId: z.string().uuid().optional().or(z.literal("")),
  tenantName: z.string().trim().min(2, "Enter tenant full name.").max(120),
  monthlyRent: z.coerce.number().min(0).max(10_000_000),
  securityDeposit: z.coerce.number().min(0).max(50_000_000).default(0),
  leaseStart: z.string().min(8, "Select lease start date."),
  leaseEnd: z.string().min(8, "Select lease end date."),
  reminderDaysBefore: z.coerce.number().int().min(1).max(180).default(30),
  termsNotes: z.string().trim().max(1000).optional(),
  syncPropertyTenancy: z.boolean().default(false),
});

export const createProviderReviewSchema = z.object({
  listingId: z.string().uuid(),
  rating: z.coerce.number().int().min(1).max(5),
  comment: z.string().trim().max(600).optional(),
});

export const createMarketplaceReportSchema = z.object({
  listingId: z.string().uuid(),
  reason: z.string().trim().min(4, "Provide a concise reason.").max(160),
  details: z.string().trim().max(1000).optional(),
});

export const resolveMarketplaceReportSchema = z.object({
  reportId: z.string().uuid(),
  status: z.enum(["under_review", "resolved", "dismissed"]),
  moderatorNote: z.string().trim().min(4).max(500),
  removeListing: z.boolean().default(false),
});

export const marketplaceActionRequestSchema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("create_listing"), payload: createMarketplaceListingSchema }),
  z.object({ action: z.literal("update_listing_status"), payload: updateListingStatusSchema }),
  z.object({
    action: z.literal("submit_interaction"),
    payload: createMarketplaceInteractionSchema,
  }),
  z.object({ action: z.literal("update_interaction"), payload: updateInteractionStatusSchema }),
  z.object({ action: z.literal("create_rental_agreement"), payload: createRentalAgreementSchema }),
  z.object({ action: z.literal("submit_review"), payload: createProviderReviewSchema }),
  z.object({ action: z.literal("submit_report"), payload: createMarketplaceReportSchema }),
  z.object({ action: z.literal("resolve_report"), payload: resolveMarketplaceReportSchema }),
]);

export type MarketplaceActionRequest = z.infer<typeof marketplaceActionRequestSchema>;
