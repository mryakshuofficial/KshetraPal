import type { LucideIcon } from "lucide-react";
import type { CommunityRoleCapabilities } from "@/lib/security/community-permissions";

export interface DashboardNavItem {
  key: string;
  label: string;
  href: string;
  group?: string;
  iconName:
    | "overview"
    | "communities"
    | "applications"
    | "users"
    | "modules"
    | "settings"
    | "audit"
    | "health"
    | "properties"
    | "finance"
    | "complaints"
    | "security"
    | "staff"
    | "communication"
    | "resident"
    | "family"
    | "directory"
    | "vehicles"
    | "amenities"
    | "marketplace"
    | "safety"
    | "documents"
    | "account";
  badgeCount?: number;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export const SUPER_ADMIN_NAV_ITEMS: ReadonlyArray<DashboardNavItem> = [
  {
    key: "overview",
    label: "Overview",
    href: "/super-admin/dashboard",
    group: "OVERVIEW",
    iconName: "overview",
  },
  {
    key: "communities",
    label: "Communities",
    href: "/super-admin/communities",
    group: "GOVERNANCE",
    iconName: "communities",
  },
  {
    key: "applications",
    label: "Applications",
    href: "/super-admin/applications",
    group: "GOVERNANCE",
    iconName: "applications",
  },
  {
    key: "users",
    label: "Users & Memberships",
    href: "/super-admin/users",
    group: "GOVERNANCE",
    iconName: "users",
  },
  {
    key: "modules",
    label: "Platform Modules",
    href: "/super-admin/modules",
    group: "SYSTEM",
    iconName: "modules",
  },
  {
    key: "settings",
    label: "Platform Settings",
    href: "/super-admin/settings",
    group: "SYSTEM",
    iconName: "settings",
  },
  {
    key: "audit",
    label: "Audit Logs",
    href: "/super-admin/audit-logs",
    group: "SYSTEM",
    iconName: "audit",
  },
  {
    key: "health",
    label: "System Health",
    href: "/super-admin/health",
    group: "SYSTEM",
    iconName: "health",
  },
];

export type NavIconRegistry = Record<DashboardNavItem["iconName"], LucideIcon>;

export function buildCommunityNavItems(
  communitySlug: string,
  capabilities?: CommunityRoleCapabilities,
  role?: string
): DashboardNavItem[] {
  const base = `/c/${communitySlug}`;
  const isResidentOnly = role === "resident" || role === "tenant" || role === "family_member";

  const items: DashboardNavItem[] = [
    {
      key: "overview",
      label: "Dashboard",
      href: isResidentOnly ? `${base}/resident` : `${base}/dashboard`,
      group: "OVERVIEW",
      iconName: "overview",
    },
  ];

  // COMMUNITY
  if (!capabilities || capabilities.canAccessResidentPortal) {
    items.push({
      key: "resident",
      label: "Residents",
      href: `${base}/resident`,
      group: "COMMUNITY",
      iconName: "resident",
    });
  }

  items.push({
    key: "properties",
    label: "Properties",
    href: `${base}/properties`,
    group: "COMMUNITY",
    iconName: "properties",
  });

  if (!capabilities || capabilities.canAccessResidentPortal || capabilities.canManageParkingSlots) {
    items.push({
      key: "vehicles",
      label: "Vehicles & Parking",
      href: `${base}/vehicles`,
      group: "COMMUNITY",
      iconName: "vehicles",
    });
  }

  if (!capabilities || capabilities.canAccessResidentPortal) {
    items.push({
      key: "directory",
      label: "Professional Directory",
      href: `${base}/directory`,
      group: "COMMUNITY",
      iconName: "directory",
    });
  }

  // OPERATIONS
  if (!capabilities || capabilities.canViewCommunityFinance || capabilities.canViewOwnBilling) {
    items.push({
      key: "finance",
      label: "Finance",
      href: `${base}/finance`,
      group: "OPERATIONS",
      iconName: "finance",
    });
  }

  items.push({
    key: "complaints",
    label: "Complaints",
    href: `${base}/complaints`,
    group: "OPERATIONS",
    iconName: "complaints",
  });

  if (!capabilities || capabilities.canManageSecurity || capabilities.canManageOwnVisitors) {
    items.push({
      key: "security",
      label: "Security",
      href: `${base}/security`,
      group: "OPERATIONS",
      iconName: "security",
    });
  }

  if (
    !capabilities ||
    capabilities.canManageStaff ||
    capabilities.canManageSalaries ||
    role === "staff"
  ) {
    items.push({
      key: "staff",
      label: "Staff",
      href: `${base}/staff`,
      group: "OPERATIONS",
      iconName: "staff",
    });
  }

  items.push({
    key: "documents",
    label: "Documents & Assets",
    href: `${base}/documents`,
    group: "OPERATIONS",
    iconName: "documents",
  });

  // COMMUNITY LIFE
  items.push({
    key: "communication",
    label: "Notices",
    href: `${base}/communication`,
    group: "COMMUNITY LIFE",
    iconName: "communication",
  });

  if (
    !capabilities ||
    capabilities.canAccessResidentPortal ||
    capabilities.canManageAmenitiesAndEvents
  ) {
    items.push({
      key: "amenities",
      label: "Amenities & Events",
      href: `${base}/amenities`,
      group: "COMMUNITY LIFE",
      iconName: "amenities",
    });
  }

  items.push({
    key: "marketplace",
    label: "Marketplace",
    href: `${base}/marketplace`,
    group: "COMMUNITY LIFE",
    iconName: "marketplace",
  });

  items.push({
    key: "safety",
    label: "Safety & SOS",
    href: `${base}/safety`,
    group: "COMMUNITY LIFE",
    iconName: "safety",
  });

  // PERSONAL
  items.push({
    key: "account",
    label: "My Account",
    href: "/account",
    group: "PERSONAL",
    iconName: "account",
  });

  if (!capabilities || capabilities.canAccessResidentPortal) {
    items.push({
      key: "family",
      label: "Family",
      href: `${base}/family`,
      group: "PERSONAL",
      iconName: "family",
    });
  }

  items.push({
    key: "settings",
    label: "Settings",
    href: `${base}/settings`,
    group: "PERSONAL",
    iconName: "settings",
  });

  return items;
}
