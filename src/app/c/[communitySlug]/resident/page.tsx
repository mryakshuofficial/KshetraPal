import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { ResidentHubConsole } from "@/features/community/resident/ResidentHubConsole";
import { getResidentHubOverview } from "@/services/resident-household.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";

interface CommunityResidentPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityResidentPage({ params }: CommunityResidentPageProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    redirect("/no-access");
  }

  const overview = await getResidentHubOverview(communitySlug);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Resident &amp; Family Portal
        </h2>
        <p className="text-sm text-muted">
          Unified overview of your property, dues, complaints, visitors, bookings, notices, and
          community events.
        </p>
      </div>

      {!overview.ok ? (
        <Alert tone="error" title="Could Not Load Resident Portal">
          {overview.error.message}
        </Alert>
      ) : (
        <ResidentHubConsole
          communitySlug={portal.data.context.communitySlug}
          data={overview.data}
        />
      )}
    </div>
  );
}
