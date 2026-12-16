import type { Metadata } from "next";
import { Alert } from "@/components/ui/Alert";
import { ApplicationsConsole } from "@/features/super-admin/applications/ApplicationsConsole";
import { SuperAdminShell } from "@/features/super-admin/SuperAdminShell";
import { getSuperAdminDashboardData } from "@/services/super-admin.service";

export const metadata: Metadata = {
  title: "Community Applications",
};

export default async function SuperAdminApplicationsPage() {
  const result = await getSuperAdminDashboardData();

  return (
    <SuperAdminShell
      title="Community Applications"
      breadcrumbs={[
        { label: "Super Admin", href: "/super-admin/dashboard" },
        { label: "Applications" },
      ]}
      pendingApplicationCount={result.ok ? result.data.stats.pendingApplications : 0}
    >
      {!result.ok ? (
        <Alert tone="error" title="Could Not Load Applications">
          {result.error.message}
        </Alert>
      ) : (
        <ApplicationsConsole applications={result.data.applications} />
      )}
    </SuperAdminShell>
  );
}
