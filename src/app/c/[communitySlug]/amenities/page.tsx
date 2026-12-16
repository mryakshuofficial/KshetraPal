import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { AmenitiesEventsConsole } from "@/features/community/amenities/AmenitiesEventsConsole";
import { getAmenitiesAndEventsOverview } from "@/services/amenities-events.service";
import { getCommunityPropertyHierarchy } from "@/services/property.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";

interface CommunityAmenitiesPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityAmenitiesPage({ params }: CommunityAmenitiesPageProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    redirect("/no-access");
  }

  const [overview, hierarchy] = await Promise.all([
    getAmenitiesAndEventsOverview(communitySlug),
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
          Amenities &amp; Community Events
        </h2>
        <p className="text-sm text-muted">
          Reserve shared facilities with conflict protection, RSVP for events, volunteer, and track
          event budgets.
        </p>
      </div>

      {!overview.ok ? (
        <Alert tone="error" title="Could Not Load Amenities & Events">
          {overview.error.message}
        </Alert>
      ) : (
        <AmenitiesEventsConsole
          communitySlug={portal.data.context.communitySlug}
          canManage={overview.data.canManage}
          amenities={overview.data.amenities}
          bookings={overview.data.bookings}
          events={overview.data.events}
          propertyOptions={propertyOptions}
        />
      )}
    </div>
  );
}
