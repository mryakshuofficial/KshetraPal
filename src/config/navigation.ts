import type { LucideIcon } from "lucide-react";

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
    | "properties";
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
  includeProperties = true
): DashboardNavItem[] {
  const items: DashboardNavItem[] = [
    {
      key: "overview",
      label: "Overview",
      href: `/c/${communitySlug}/dashboard`,
      iconName: "overview",
    },
  ];

  if (includeProperties) {
    items.push({
      key: "properties",
      label: "Properties",
      href: `/c/${communitySlug}/properties`,
      iconName: "properties",
    });
  }

  return items;
}
