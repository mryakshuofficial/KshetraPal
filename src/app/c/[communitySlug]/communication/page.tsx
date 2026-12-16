import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { CommunicationConsole } from "@/features/community/communication/CommunicationConsole";
import { getCommunicationOverview } from "@/services/communication.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";

interface CommunityCommunicationPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityCommunicationPage({
  params,
}: CommunityCommunicationPageProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    redirect("/no-access");
  }

  const overview = await getCommunicationOverview(communitySlug);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Communication, Notices &amp; Polls
        </h2>
        <p className="text-sm text-muted">
          Digital notice board, utility announcements, community polls, and meeting minutes.
        </p>
      </div>

      {!overview.ok ? (
        <Alert
          tone={overview.error.code === "FORBIDDEN" ? "warning" : "error"}
          title={
            overview.error.code === "FORBIDDEN"
              ? "Access Restricted"
              : "Could Not Load Communication"
          }
        >
          {overview.error.message}
        </Alert>
      ) : (
        <CommunicationConsole
          communitySlug={portal.data.context.communitySlug}
          canManage={overview.data.canManage}
          notices={overview.data.notices}
          polls={overview.data.polls}
          meetings={overview.data.meetings}
        />
      )}
    </div>
  );
}
