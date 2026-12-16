import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { SUPER_ADMIN_NAV_ITEMS, type BreadcrumbItem } from "@/config/navigation";
import { DashboardShell } from "@/features/shared/components/DashboardShell";
import type { HeaderNotificationItem } from "@/features/shared/components/DashboardTopHeader";
import { requireSuperAdminSession } from "@/services/super-admin.service";

interface SuperAdminShellProps {
  title: string;
  breadcrumbs: ReadonlyArray<BreadcrumbItem>;
  pendingApplicationCount?: number;
  notifications?: ReadonlyArray<HeaderNotificationItem>;
  children: ReactNode;
}

const QUICK_ACTIONS = [
  { label: "Review Applications", href: "/super-admin/applications" },
  { label: "Create Community Form", href: "/create-community" },
  { label: "Browse Communities", href: "/super-admin/communities" },
  { label: "View Audit Logs", href: "/super-admin/audit-logs" },
] as const;

export async function SuperAdminShell({
  title,
  breadcrumbs,
  pendingApplicationCount,
  notifications,
  children,
}: SuperAdminShellProps) {
  const session = await requireSuperAdminSession();
  if (!session.ok) {
    if (session.error.code === "UNAUTHORIZED") {
      redirect("/login?next=/super-admin/dashboard");
    }
    redirect(session.error.code === "FORBIDDEN" ? "/no-access" : "/login");
  }

  const navItems = SUPER_ADMIN_NAV_ITEMS.map((item) =>
    item.key === "applications" && typeof pendingApplicationCount === "number"
      ? { ...item, badgeCount: pendingApplicationCount }
      : item
  );

  return (
    <DashboardShell
      title={title}
      breadcrumbs={breadcrumbs}
      navItems={navItems}
      portalLabel="Super Admin Console"
      userEmail={session.data.user.email}
      userRoleLabel="Platform Super Admin"
      searchPlaceholder="Search communities..."
      searchActionHref="/super-admin/communities"
      quickActions={QUICK_ACTIONS}
      notifications={notifications}
    >
      {children}
    </DashboardShell>
  );
}
