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
    | "reports"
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
  const isGuard = role === "security_guard";
  const isStaff = role === "staff" || role === "service_provider";
  const isAdmin =
    !role ||
    role === "super_admin" ||
    role === "community_owner" ||
    role === "secretary" ||
    role === "chairman" ||
    role === "treasurer" ||
    role === "committee_member";

  const homeHref = isResidentOnly
    ? `${base}/resident`
    : isGuard
      ? `${base}/security`
      : isStaff
        ? `${base}/staff`
        : `${base}/dashboard`;

  const items: DashboardNavItem[] = [
    {
      key: "overview",
      label: "Dashboard",
      href: homeHref,
      group: "HOME",
      iconName: "overview",
    },
  ];

  // PEOPLE
  if (isAdmin) {
    items.push({
      key: "residents",
      label: "Residents & Directory",
      href: `${base}/directory`,
      group: "PEOPLE",
      iconName: "users",
    });
  } else if (isResidentOnly) {
    items.push({
      key: "family",
      label: "My Family",
      href: `${base}/family`,
      group: "PEOPLE",
      iconName: "family",
    });
    items.push({
      key: "directory",
      label: "Neighbors & Services",
      href: `${base}/directory`,
      group: "PEOPLE",
      iconName: "directory",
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
      label: isStaff ? "My Tasks & Attendance" : "Staff",
      href: `${base}/staff`,
      group: "PEOPLE",
      iconName: "staff",
    });
  }

  // PROPERTY
  if (isAdmin) {
    items.push({
      key: "properties",
      label: "Buildings & Flats",
      href: `${base}/properties`,
      group: "PROPERTY",
      iconName: "properties",
    });
  }

  if (!capabilities || capabilities.canAccessResidentPortal || capabilities.canManageParkingSlots) {
    items.push({
      key: "vehicles",
      label: isResidentOnly ? "My Vehicles & Parking" : "Vehicles & Parking",
      href: `${base}/vehicles`,
      group: "PROPERTY",
      iconName: "vehicles",
    });
  }

  // DAILY OPERATIONS
  if (!capabilities || capabilities.canViewCommunityFinance || capabilities.canViewOwnBilling) {
    items.push({
      key: "finance",
      label: isResidentOnly ? "My Bills" : "Maintenance & Bills",
      href: `${base}/finance`,
      group: "DAILY OPERATIONS",
      iconName: "finance",
    });
  }

  if (!capabilities || capabilities.canManageComplaints || capabilities.canSubmitComplaints) {
    items.push({
      key: "complaints",
      label: isResidentOnly ? "My Complaints" : "Complaints",
      href: `${base}/complaints`,
      group: "DAILY OPERATIONS",
      iconName: "complaints",
    });
  }

  if (!capabilities || capabilities.canManageSecurity || capabilities.canManageOwnVisitors) {
    items.push({
      key: "security",
      label: isGuard ? "Gate Activity" : isResidentOnly ? "My Visitors" : "Visitors & Security",
      href: `${base}/security`,
      group: "DAILY OPERATIONS",
      iconName: "security",
    });
  }

  // COMMUNITY
  items.push({
    key: "communication",
    label: "Notices & Polls",
    href: `${base}/communication`,
    group: "COMMUNITY",
    iconName: "communication",
  });

  if (
    !capabilities ||
    capabilities.canAccessResidentPortal ||
    capabilities.canManageAmenitiesAndEvents
  ) {
    items.push({
      key: "amenities",
      label: "Events & Amenities",
      href: `${base}/amenities`,
      group: "COMMUNITY",
      iconName: "amenities",
    });
  }

  if (!isGuard) {
    items.push({
      key: "marketplace",
      label: "Marketplace",
      href: `${base}/marketplace`,
      group: "COMMUNITY",
      iconName: "marketplace",
    });
  }

  items.push({
    key: "safety",
    label: "Emergency & SOS",
    href: `${base}/safety`,
    group: "COMMUNITY",
    iconName: "safety",
  });

  // MORE
  if (!isStaff) {
    items.push({
      key: "documents",
      label: "Documents",
      href: `${base}/documents`,
      group: "MORE",
      iconName: "documents",
    });
  }

  if (isAdmin) {
    items.push({
      key: "reports",
      label: "Reports",
      href: `${base}/reports`,
      group: "MORE",
      iconName: "reports",
    });
  }

  items.push({
    key: "settings",
    label: "Settings",
    href: `${base}/settings`,
    group: "MORE",
    iconName: "settings",
  });

  items.push({
    key: "account",
    label: "My Account",
    href: "/account",
    group: "MORE",
    iconName: "account",
  });

  return items;
}

export function buildCommunityQuickActions(
  communitySlug: string,
  role?: string
): Array<{ label: string; href: string }> {
  const base = `/c/${communitySlug}`;
  if (role === "security_guard") {
    return [
      { label: "Check In Visitor", href: `${base}/security` },
      { label: "Emergency & SOS", href: `${base}/safety` },
      { label: "Notices", href: `${base}/communication` },
    ];
  }
  if (role === "staff" || role === "service_provider") {
    return [
      { label: "My Tasks", href: `${base}/staff` },
      { label: "Assigned Complaints", href: `${base}/complaints` },
      { label: "Notices", href: `${base}/communication` },
    ];
  }
  if (role === "resident" || role === "tenant" || role === "family_member") {
    return [
      { label: "Invite Visitor", href: `${base}/security` },
      { label: "Raise Complaint", href: `${base}/complaints` },
      { label: "View My Bills", href: `${base}/finance` },
      { label: "Emergency & SOS", href: `${base}/safety` },
    ];
  }
  return [
    { label: "Add Building or Flat", href: `${base}/properties` },
    { label: "Create Notice", href: `${base}/communication` },
    { label: "Record Payment", href: `${base}/finance` },
    { label: "Download Reports", href: `${base}/reports` },
  ];
}
