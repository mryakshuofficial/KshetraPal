import type { LucideIcon } from "lucide-react";
import type { CommunityRoleCapabilities } from "@/lib/security/community-permissions";

export interface DashboardNavItem {
  key: string;
  label: string;
  href: string;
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
    | "amenities";
  badgeCount?: number;
}

export interface BreadcrumbItem {
  label: string;
  href?: string;
}

export const SUPER_ADMIN_NAV_ITEMS: ReadonlyArray<DashboardNavItem> = [
  { key: "overview", label: "Overview", href: "/super-admin/dashboard", iconName: "overview" },
  {
    key: "communities",
    label: "Community Management",
    href: "/super-admin/communities",
    iconName: "communities",
  },
  {
    key: "applications",
    label: "Community Applications",
    href: "/super-admin/applications",
    iconName: "applications",
  },
  {
    key: "users",
    label: "Users & Memberships",
    href: "/super-admin/users",
    iconName: "users",
  },
  {
    key: "modules",
    label: "Platform Modules",
    href: "/super-admin/modules",
    iconName: "modules",
  },
  {
    key: "settings",
    label: "Platform Settings",
    href: "/super-admin/settings",
    iconName: "settings",
  },
  {
    key: "audit",
    label: "Audit Logs",
    href: "/super-admin/audit-logs",
    iconName: "audit",
  },
  {
    key: "health",
    label: "System Health",
    href: "/super-admin/health",
    iconName: "health",
  },
];

export type NavIconRegistry = Record<DashboardNavItem["iconName"], LucideIcon>;

export function buildCommunityNavItems(
  communitySlug: string,
  capabilities?: CommunityRoleCapabilities,
  role?: string
): DashboardNavItem[] {
  const items: DashboardNavItem[] = [
    {
      key: "overview",
      label: "Overview",
      href: `/c/${communitySlug}/dashboard`,
      iconName: "overview",
    },
    {
      key: "properties",
      label: "Properties",
      href: `/c/${communitySlug}/properties`,
      iconName: "properties",
    },
  ];

  if (!capabilities || capabilities.canViewCommunityFinance || capabilities.canViewOwnBilling) {
    items.push({
      key: "finance",
      label: "Finance & Billing",
      href: `/c/${communitySlug}/finance`,
      iconName: "finance",
    });
  }

  items.push({
    key: "complaints",
    label: "Complaints",
    href: `/c/${communitySlug}/complaints`,
    iconName: "complaints",
  });

  if (!capabilities || capabilities.canManageSecurity || capabilities.canManageOwnVisitors) {
    items.push({
      key: "security",
      label: "Visitors & Gate",
      href: `/c/${communitySlug}/security`,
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
      href: `/c/${communitySlug}/staff`,
      iconName: "staff",
    });
  }

  items.push({
    key: "communication",
    label: "Notices & Polls",
    href: `/c/${communitySlug}/communication`,
    iconName: "communication",
  });

  if (!capabilities || capabilities.canAccessResidentPortal) {
    items.push(
      {
        key: "resident",
        label: "Resident Hub",
        href: `/c/${communitySlug}/resident`,
        iconName: "resident",
      },
      {
        key: "family",
        label: "Family & Privacy",
        href: `/c/${communitySlug}/family`,
        iconName: "family",
      },
      {
        key: "directory",
        label: "Neighbor Network",
        href: `/c/${communitySlug}/directory`,
        iconName: "directory",
      },
      {
        key: "amenities",
        label: "Amenities & Events",
        href: `/c/${communitySlug}/amenities`,
        iconName: "amenities",
      }
    );
  } else if (capabilities.canManageAmenitiesAndEvents) {
    items.push({
      key: "amenities",
      label: "Amenities & Events",
      href: `/c/${communitySlug}/amenities`,
      iconName: "amenities",
    });
  }

  if (!capabilities || capabilities.canAccessResidentPortal || capabilities.canManageParkingSlots) {
    items.push({
      key: "vehicles",
      label: "Vehicles & Parking",
      href: `/c/${communitySlug}/vehicles`,
      iconName: "vehicles",
    });
  }

  return items;
}
