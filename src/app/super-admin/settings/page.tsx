import type { Metadata } from "next";
import { Settings2 } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { PlatformSettingsEditor } from "@/features/super-admin/settings/PlatformSettingsEditor";
import { SuperAdminShell } from "@/features/super-admin/SuperAdminShell";
import { listPlatformSettings } from "@/services/super-admin-directory.service";

export const metadata: Metadata = {
  title: "Platform Settings",
};

export default async function SuperAdminSettingsPage() {
  const result = await listPlatformSettings();

  return (
    <SuperAdminShell
      title="Platform Settings"
      breadcrumbs={[
        { label: "Super Admin", href: "/super-admin/dashboard" },
        { label: "Platform Settings" },
      ]}
    >
      {!result.ok ? (
        <Alert tone="error" title="Could Not Load Settings">
          {result.error.message}
        </Alert>
      ) : result.data.length === 0 ? (
        <EmptyState
          icon={Settings2}
          title="No Platform Settings Found"
          description="Run local database seed (`supabase/seed.sql`) to initialize platform defaults."
        />
      ) : (
        <PlatformSettingsEditor settings={result.data} />
      )}
    </SuperAdminShell>
  );
}
