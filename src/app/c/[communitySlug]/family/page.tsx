import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { FamilyPrivacyConsole } from "@/features/community/resident/FamilyPrivacyConsole";
import { getHouseholdOverview } from "@/services/resident-household.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";

interface CommunityFamilyPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityFamilyPage({ params }: CommunityFamilyPageProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    redirect("/no-access");
  }

  const overview = await getHouseholdOverview(communitySlug);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Household, Family &amp; Privacy Settings
        </h2>
        <p className="text-sm text-muted">
          Manage household occupancy, family member permissions, senior-friendly mode, and privacy
          controls.
        </p>
      </div>

      {!overview.ok ? (
        <Alert tone="error" title="Could Not Load Household">
          {overview.error.message}
        </Alert>
      ) : (
        <FamilyPrivacyConsole
          communitySlug={portal.data.context.communitySlug}
          data={overview.data}
        />
      )}
    </div>
  );
}
