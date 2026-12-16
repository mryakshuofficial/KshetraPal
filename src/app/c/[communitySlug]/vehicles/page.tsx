import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { EvAdvancedPanel } from "@/features/community/vehicles/EvAdvancedPanel";
import { VehiclesParkingConsole } from "@/features/community/vehicles/VehiclesParkingConsole";
import { getEvStationsAndQueue } from "@/services/ev-charging-advanced.service";
import { getCommunityPropertyHierarchy } from "@/services/property.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";
import { getVehiclesAndParkingOverview } from "@/services/vehicles-parking.service";

interface CommunityVehiclesPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityVehiclesPage({ params }: CommunityVehiclesPageProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    redirect("/no-access");
  }

  const [overview, hierarchy, evAdvanced] = await Promise.all([
    getVehiclesAndParkingOverview(communitySlug),
    getCommunityPropertyHierarchy(communitySlug),
    getEvStationsAndQueue(communitySlug),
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
          Vehicles, Parking &amp; EV Charging
        </h2>
        <p className="text-sm text-muted">
          Manage household vehicles, assigned &amp; guest parking availability, transfers, reports,
          and EV charging queues.
        </p>
      </div>

      {!overview.ok ? (
        <Alert tone="error" title="Could Not Load Vehicles & Parking">
          {overview.error.message}
        </Alert>
      ) : (
        <VehiclesParkingConsole
          communitySlug={portal.data.context.communitySlug}
          canManageParking={overview.data.canManageParking}
          canManageOps={overview.data.canManageOps}
          vehicles={overview.data.vehicles}
          slots={overview.data.slots}
          transfers={overview.data.transfers}
          violations={overview.data.violations}
          entryLogs={overview.data.entryLogs}
          evBookings={overview.data.evBookings}
          propertyOptions={propertyOptions}
        />
      )}

      {overview.ok && evAdvanced.ok ? (
        <EvAdvancedPanel
          communitySlug={portal.data.context.communitySlug}
          canManage={overview.data.canManageParking || overview.data.canManageOps}
          stations={evAdvanced.data.stations}
          bookings={evAdvanced.data.bookings}
        />
      ) : null}
    </div>
  );
}
