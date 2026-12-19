import { describe, expect, it } from "vitest";
import { buildCommunityNavItems } from "@/config/navigation";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import {
  calculateDaysUntilExpiry,
  canTransitionInteractionStatus,
  canTransitionListingStatus,
  hasDateWindowOverlap,
  isSectionCompatibleInteraction,
} from "@/lib/security/marketplace-guards";
import {
  detectImageMimeFromMagicBytes,
  validateMarketplaceImageAttachment,
} from "@/lib/security/upload-validation";
import {
  createMarketplaceListingSchema,
  createRentalAgreementSchema,
  marketplaceActionRequestSchema,
} from "@/schemas/marketplace";

describe("Phase 07 — Simplified Navigation & Marketplace Security Controls", () => {
  it("groups community navigation cleanly into the 6 beginner-friendly UX sections", () => {
    const ownerCaps = getCommunityRoleCapabilities("community_owner");
    const items = buildCommunityNavItems("oakridge-heights", ownerCaps, "community_owner");
    const groups = new Set(items.map((item) => item.group));

    expect(groups).toEqual(
      new Set(["HOME", "PEOPLE", "PROPERTY", "DAILY OPERATIONS", "COMMUNITY", "MORE"])
    );
    expect(items.some((item) => item.key === "marketplace" && item.group === "COMMUNITY")).toBe(
      true
    );
    expect(items.some((item) => item.key === "reports" && item.group === "MORE")).toBe(true);
    expect(items.some((item) => item.key === "account" && item.group === "MORE")).toBe(true);
  });

  it("hides restricted admin/finance/staff/marketplace routes from security guards cleanly", () => {
    const guardCaps = getCommunityRoleCapabilities("security_guard");
    const guardItems = buildCommunityNavItems("oakridge-heights", guardCaps, "security_guard");

    expect(guardItems.some((item) => item.key === "finance")).toBe(false);
    expect(guardItems.some((item) => item.key === "staff")).toBe(false);
    expect(guardItems.some((item) => item.key === "security")).toBe(true);
    expect(guardItems.some((item) => item.key === "marketplace")).toBe(false);
    expect(guardItems.some((item) => item.key === "safety")).toBe(true);
  });

  it("enforces safe image attachment paths and rejects XSS or traversal payloads", () => {
    const valid = createMarketplaceListingSchema.safeParse({
      section: "lost_found",
      category: "keys_cards",
      title: "Silver Keychain Found",
      description: "Found near Clubhouse south reception desk this morning.",
      photoPaths: ["marketplace/keychain.jpg"],
      metadata: { lostOrFoundKind: "found" },
    });
    expect(valid.success).toBe(true);

    const malicious = createMarketplaceListingSchema.safeParse({
      section: "buy_sell",
      category: "furniture",
      title: "Wooden Desk",
      description: "Solid teak study desk in great condition.",
      photoPaths: ["javascript:alert(1)"],
    });
    expect(malicious.success).toBe(false);

    const traversal = createMarketplaceListingSchema.safeParse({
      section: "buy_sell",
      category: "furniture",
      title: "Wooden Desk",
      description: "Solid teak study desk in great condition.",
      photoPaths: ["../secrets/.env"],
    });
    expect(traversal.success).toBe(false);
  });

  it("validates image upload signatures via magic bytes and enforces size limit", () => {
    const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    expect(detectImageMimeFromMagicBytes(pngBytes)).toBe("image/png");

    const okResult = validateMarketplaceImageAttachment({
      filename: "Unit Photo!?.png",
      sizeBytes: 1024,
      headerBytes: pngBytes,
      communityId: "11111111-1111-1111-1111-111111111111",
    });
    expect(okResult.ok).toBe(true);

    const spoofedHtml = new TextEncoder().encode("<script>alert(1)</script>");
    const badResult = validateMarketplaceImageAttachment({
      filename: "evil.png",
      sizeBytes: 512,
      headerBytes: spoofedHtml,
      communityId: "11111111-1111-1111-1111-111111111111",
    });
    expect(badResult.ok).toBe(false);
  });

  it("enforces valid listing and interaction status transitions cleanly", () => {
    expect(canTransitionListingStatus("pending_approval", "active")).toBe(true);
    expect(canTransitionListingStatus("removed", "active")).toBe(false);

    expect(canTransitionInteractionStatus("pending", "approved")).toBe(true);
    expect(canTransitionInteractionStatus("approved", "picked_up")).toBe(true);
    expect(canTransitionInteractionStatus("picked_up", "returned")).toBe(true);
    expect(canTransitionInteractionStatus("rejected", "approved")).toBe(false);
  });

  it("validates section-interaction pairing, borrow date overlaps, and lease expiry reminders", () => {
    expect(isSectionCompatibleInteraction("rentals", "rental_viewing")).toBe(true);
    expect(isSectionCompatibleInteraction("lost_found", "carpool_join")).toBe(false);
    expect(isSectionCompatibleInteraction("borrow", "borrow_request")).toBe(true);
    expect(isSectionCompatibleInteraction("services", "borrow_request")).toBe(false);

    expect(
      hasDateWindowOverlap(
        "2026-12-20T09:00:00Z",
        "2026-12-22T18:00:00Z",
        "2026-12-21T10:00:00Z",
        "2026-12-23T10:00:00Z"
      )
    ).toBe(true);

    expect(
      hasDateWindowOverlap(
        "2026-12-20T09:00:00Z",
        "2026-12-22T18:00:00Z",
        "2026-12-22T18:00:00Z",
        "2026-12-24T10:00:00Z"
      )
    ).toBe(false);

    const daysLeft = calculateDaysUntilExpiry("2026-12-30", new Date("2026-12-16T12:00:00Z"));
    expect(daysLeft).toBe(14);
  });

  it("rejects negative money values and invalid marketplace actions at schema validation", () => {
    const badAgreement = createRentalAgreementSchema.safeParse({
      propertyId: "11111111-1111-1111-1111-111111111111",
      tenantName: "Test Tenant",
      monthlyRent: -100,
      leaseStart: "2026-12-01",
      leaseEnd: "2027-11-30",
    });
    expect(badAgreement.success).toBe(false);

    const badAction = marketplaceActionRequestSchema.safeParse({
      action: "unknown_action",
      payload: {},
    });
    expect(badAction.success).toBe(false);
  });
});
