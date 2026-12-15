export const PUBLIC_NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "Features", href: "/features" },
  { label: "Solutions", href: "/solutions" },
  { label: "About", href: "/about" },
  { label: "Contact", href: "/contact" },
] as const;

export const COMMUNITY_TYPES = [
  "Society",
  "Apartment",
  "Township",
  "Colony",
  "Village",
  "Residential Building",
  "Commercial Community",
] as const;

export type CommunityType = (typeof COMMUNITY_TYPES)[number];

export const siteConfig = {
  name: "KshetraPal OS",
  shortName: "KshetraPal",
  badge: "OS",
  tagline: "The Operating System for Modern Communities",
  description:
    "A modular, multi-tenant, white-label community operations platform built for residential societies, townships, apartments, villages, and commercial properties.",
  supportEmail: "support@kshetrapal.com",
} as const;
