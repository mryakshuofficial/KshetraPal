import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { ComplaintsConsole } from "@/features/community/complaints/ComplaintsConsole";
import { getComplaintsOverview } from "@/services/complaints.service";
import { getCommunityPropertyHierarchy } from "@/services/property.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";

interface CommunityComplaintsPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityComplaintsPage({ params }: CommunityComplaintsPageProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    redirect("/no-access");
  }

  const [overview, hierarchy] = await Promise.all([
    getComplaintsOverview(communitySlug),
    getCommunityPropertyHierarchy(communitySlug),
  ]);

  const propertyOptions = hierarchy.ok
    ? hierarchy.data.properties.map((p) => ({
        id: p.id,
        label: p.propertyNumber,
      }))
    : [];

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Complaints &amp; Service Desk
        </h2>
        <p className="text-sm text-muted">
          Submit maintenance tickets, track service assignments, and log resident updates.
        </p>
      </div>

      {!overview.ok ? (
        <Alert
          tone={overview.error.code === "FORBIDDEN" ? "warning" : "error"}
          title={
            overview.error.code === "FORBIDDEN" ? "Access Restricted" : "Could Not Load Complaints"
          }
        >
          {overview.error.message}
        </Alert>
      ) : (
        <ComplaintsConsole
          communitySlug={portal.data.context.communitySlug}
          canManage={overview.data.canManage}
          isStaff={overview.data.isStaff}
          complaints={overview.data.complaints}
          updates={overview.data.updates}
          staffOptions={overview.data.staffOptions}
          propertyOptions={propertyOptions}
        />
      )}
    </div>
  );
}
