import type { ListingStatus, MarketplaceSection } from "@/types/marketplace";

export interface SectionDefinition {
  key: MarketplaceSection;
  label: string;
  shortLabel: string;
  description: string;
  categories: ReadonlyArray<{ label: string; value: string }>;
}

export const MARKETPLACE_SECTION_CONFIGS: ReadonlyArray<SectionDefinition> = [
  {
    key: "rentals",
    label: "Property Rentals",
    shortLabel: "Rentals",
    description: "Verified apartment and house rentals, viewings, and lease agreements.",
    categories: [
      { label: "Apartment / Flat", value: "apartment" },
      { label: "Independent House / Villa", value: "house" },
      { label: "Commercial Unit", value: "commercial" },
      { label: "Shared Room / PG", value: "shared_room" },
    ],
  },
  {
    key: "buy_sell",
    label: "Buy & Sell",
    shortLabel: "Buy & Sell",
    description: "Pre-owned furniture, electronics, appliances, and neighborhood goods.",
    categories: [
      { label: "Furniture", value: "furniture" },
      { label: "Appliances & Electronics", value: "electronics" },
      { label: "Kids & Bicycles", value: "kids_cycle" },
      { label: "Books & Misc", value: "misc" },
    ],
  },
  {
    key: "services",
    label: "Local Services & Shops",
    shortLabel: "Local Services",
    description: "Verified plumbers, electricians, carpenters, AC repair, cleaning, and shops.",
    categories: [
      { label: "Plumber", value: "plumber" },
      { label: "Electrician", value: "electrician" },
      { label: "Carpenter", value: "carpenter" },
      { label: "AC & Appliance Repair", value: "ac_repair" },
      { label: "Cleaning & Housekeeping", value: "cleaning" },
      { label: "Local Shop / Vendor", value: "local_shop" },
    ],
  },
  {
    key: "lost_found",
    label: "Lost & Found",
    shortLabel: "Lost & Found",
    description: "Report lost or found items with private ownership verification claims.",
    categories: [
      { label: "Keys & Cards", value: "keys_cards" },
      { label: "Phones & Electronics", value: "electronics" },
      { label: "Documents & Wallets", value: "documents" },
      { label: "Parcels & Other", value: "other" },
    ],
  },
  {
    key: "borrow",
    label: "Borrow From Neighbor",
    shortLabel: "Borrow",
    description: "Short-term tool, ladder, wheelchair, or chair sharing with condition tracking.",
    categories: [
      { label: "Power Tools & Drills", value: "tools" },
      { label: "Ladders & Stepladders", value: "ladders" },
      { label: "Medical & Mobility (Wheelchair)", value: "medical_mobility" },
      { label: "Chairs, Tables & Event Gear", value: "event_gear" },
    ],
  },
  {
    key: "group_buying",
    label: "Group Buying",
    shortLabel: "Group Buying",
    description: "Coordinate bulk neighborhood purchases with clear deadlines and progress.",
    categories: [
      { label: "Groceries & Organic Produce", value: "groceries" },
      { label: "Home Supplies & Filter Packs", value: "home_supplies" },
      { label: "Solar / Maintenance Bulk Order", value: "maintenance_bulk" },
    ],
  },
  {
    key: "carpooling",
    label: "Carpooling",
    shortLabel: "Carpooling",
    description: "Coordinate shared daily commutes and airport rides with seat approvals.",
    categories: [
      { label: "Daily Office Commute", value: "office_commute" },
      { label: "School / College Run", value: "school_run" },
      { label: "Airport / Station Drop", value: "airport_station" },
    ],
  },
];

export function getSectionConfig(section: MarketplaceSection): SectionDefinition {
  return (
    MARKETPLACE_SECTION_CONFIGS.find((item) => item.key === section) ??
    MARKETPLACE_SECTION_CONFIGS[0]!
  );
}

export function getStatusBadgeTone(
  status: ListingStatus | string
): "neutral" | "brand" | "accent" | "success" {
  switch (status) {
    case "active":
    case "approved":
    case "completed":
    case "returned":
    case "resolved":
      return "success";
    case "pending_approval":
    case "pending":
    case "reserved":
    case "expiring_soon":
    case "disputed":
    case "open":
    case "under_review":
      return "accent";
    case "in_progress":
    case "picked_up":
    case "claimed":
      return "brand";
    default:
      return "neutral";
  }
}

export function formatReadableLabel(value: string): string {
  return value.replaceAll("_", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
