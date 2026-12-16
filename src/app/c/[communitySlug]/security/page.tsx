import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { GateOfflineSyncPanel } from "@/features/community/security/GateOfflineSyncPanel";
import { SecurityGateConsole } from "@/features/community/security/SecurityGateConsole";
import { getCommunityPropertyHierarchy } from "@/services/property.service";
import { getAdvancedSecurityOverview } from "@/services/security-gate-advanced.service";
import { getSecurityGateOverview } from "@/services/security-gate.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";

interface CommunitySecurityPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunitySecurityPage({ params }: CommunitySecurityPageProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    redirect("/no-access");
  }

  const [overview, hierarchy, advSecurity] = await Promise.all([
    getSecurityGateOverview(communitySlug),
    getCommunityPropertyHierarchy(communitySlug),
    getAdvancedSecurityOverview(communitySlug),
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
          Visitors &amp; Gate Security
        </h2>
        <p className="text-sm text-muted">
          Pre-approve guests, issue QR visitor passes, manage deliveries, and monitor gate entries.
        </p>
      </div>

      {!overview.ok ? (
        <Alert
          tone={overview.error.code === "FORBIDDEN" ? "warning" : "error"}
          title={
            overview.error.code === "FORBIDDEN"
              ? "Access Restricted"
              : "Could Not Load Gate Security"
          }
        >
          {overview.error.message}
        </Alert>
      ) : (
        <SecurityGateConsole
          communitySlug={portal.data.context.communitySlug}
          isSecurityOperator={overview.data.isSecurityOperator}
          visitors={overview.data.visitors}
          guestPasses={overview.data.guestPasses}
          deliveries={overview.data.deliveries}
          domesticHelp={overview.data.domesticHelp}
          incidents={overview.data.incidents}
          propertyOptions={propertyOptions}
        />
      )}

      {overview.ok && overview.data.isSecurityOperator && advSecurity.ok ? (
        <GateOfflineSyncPanel
          communitySlug={portal.data.context.communitySlug}
          initialSyncEvents={advSecurity.data.syncEvents}
          initialPatrols={advSecurity.data.patrols}
          initialHandovers={advSecurity.data.handovers}
        />
      ) : null}
    </div>
  );
}
