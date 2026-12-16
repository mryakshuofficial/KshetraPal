import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { PropertyManagementConsole } from "@/features/community/properties/PropertyManagementConsole";
import { isCommunityAdminRole } from "@/lib/security/tenant-guard";
import { getCommunityPropertyHierarchy } from "@/services/property.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";

interface CommunityPropertiesPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityPropertiesPage({ params }: CommunityPropertiesPageProps) {
  const { communitySlug } = await params;
  const [portal, hierarchy] = await Promise.all([
    resolveAuthorizedCommunityPortal(communitySlug),
    getCommunityPropertyHierarchy(communitySlug),
  ]);

  if (!portal.ok) {
    redirect("/no-access");
  }

  const canManage = isCommunityAdminRole(portal.data.context.role);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Property &amp; Structure Registry
        </h2>
        <p className="text-sm text-muted">
          Manage flexible sectors, buildings/blocks, floors, and individual property units.
        </p>
      </div>

      {!hierarchy.ok ? (
        <Alert tone="error" title="Could Not Load Properties">
          {hierarchy.error.message}
        </Alert>
      ) : (
        <PropertyManagementConsole
          communitySlug={portal.data.context.communitySlug}
          canManage={canManage}
          data={hierarchy.data}
        />
      )}
    </div>
  );
}
