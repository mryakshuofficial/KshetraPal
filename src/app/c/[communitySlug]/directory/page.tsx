import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { ProfessionalDirectoryConsole } from "@/features/community/directory/ProfessionalDirectoryConsole";
import { getProfessionalDirectoryOverview } from "@/services/professional-directory.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";

interface CommunityDirectoryPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityDirectoryPage({ params }: CommunityDirectoryPageProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    redirect("/no-access");
  }

  const overview = await getProfessionalDirectoryOverview(communitySlug);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Community Professional &amp; Skill Network
        </h2>
        <p className="text-sm text-muted">
          Consent-based neighbor directory searchable by profession and skills without exposing
          private phone numbers.
        </p>
      </div>

      {!overview.ok ? (
        <Alert tone="error" title="Could Not Load Directory">
          {overview.error.message}
        </Alert>
      ) : (
        <ProfessionalDirectoryConsole
          communitySlug={portal.data.context.communitySlug}
          canVerifyProfiles={overview.data.canVerifyProfiles}
          ownProfile={overview.data.ownProfile}
          directory={overview.data.directory}
          contactRequests={overview.data.contactRequests}
        />
      )}
    </div>
  );
}
