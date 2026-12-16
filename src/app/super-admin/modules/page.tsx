import type { Metadata } from "next";
import Link from "next/link";
import { Grid2x2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SuperAdminShell } from "@/features/super-admin/SuperAdminShell";
import { getIntegrationStatusRegistry } from "@/lib/integrations/providers";
import { listCommunitiesDirectory } from "@/services/super-admin-directory.service";

export const metadata: Metadata = {
  title: "Platform Modules",
};

const PLATFORM_MODULE_CATALOG = [
  {
    key: "core_onboarding",
    name: "Controlled Resident Onboarding",
    phase: "Active",
    description: "Registration links, access request review, and email-matched invitations.",
  },
  {
    key: "property_management",
    name: "Flexible Property Hierarchy",
    phase: "Active",
    description:
      "Sectors, blocks/towers, floors, and standalone or multi-unit property registries.",
  },
  {
    key: "property_rentals",
    name: "Property Rental Management",
    phase: "Active",
    description:
      "Rental listings separated from occupancy status, viewing appointments, owner approvals, and lease agreements.",
  },
  {
    key: "lost_and_found",
    name: "Lost & Found",
    phase: "Active",
    description: "Photo-backed item reports, private ownership verification claims, and returns.",
  },
  {
    key: "borrow_from_neighbor",
    name: "Borrow From Neighbor",
    phase: "Active",
    description:
      "Tool sharing with availability checks, owner approval, pickup/return conditions, and disputes.",
  },
  {
    key: "community_marketplace",
    name: "Marketplace, Services, Group Buy & Carpooling",
    phase: "Active",
    description:
      "Unified buy & sell, local service directory with ratings, group orders, carpooling, and moderation.",
  },
  {
    key: "emergency_safety",
    name: "Emergency SOS, Blood Donors, Senior & Kids Safety",
    phase: "Active",
    description:
      "SOS alerts, opt-in blood donor matching, senior daily check-ins, and parent-verified child exits.",
  },
  {
    key: "smart_security_passport",
    name: "Offline Gate PWA, Staff Passport & EV Charging",
    phase: "Active",
    description:
      "Offline gate sync queue, patrols, shift handovers, consent-gated staff passports, and EV stations.",
  },
  {
    key: "docs_ai_whitelabel",
    name: "Documents, Assets, Free-First AI, Green Score & White-Label",
    phase: "Active",
    description:
      "Document vault, AMC inventory, CSV importer, workflow rules, sustainability score, and custom themes.",
  },
] as const;

export default async function SuperAdminModulesPage() {
  const communities = await listCommunitiesDirectory({ page: 1, pageSize: 10 });
  const integrations = getIntegrationStatusRegistry();

  return (
    <SuperAdminShell
      title="Platform Modules"
      breadcrumbs={[
        { label: "Super Admin", href: "/super-admin/dashboard" },
        { label: "Platform Modules" },
      ]}
    >
      <div className="space-y-6">
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PLATFORM_MODULE_CATALOG.map((mod) => (
            <Card key={mod.key} className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <Grid2x2 className="h-4 w-4 text-brand" aria-hidden="true" />
                <Badge tone={mod.phase === "Active" ? "success" : "neutral"}>{mod.phase}</Badge>
              </div>
              <h2 className="text-sm font-semibold text-foreground">{mod.name}</h2>
              <p className="font-mono text-[11px] text-muted">{mod.key}</p>
              <p className="text-xs leading-5 text-muted">{mod.description}</p>
            </Card>
          ))}
        </div>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">
              Manage Per-Community Module Activation
            </h2>
            <Link
              href="/super-admin/communities"
              className={buttonClasses({ variant: "secondary", size: "sm" })}
            >
              Open Community Directory
            </Link>
          </div>
          <p className="text-xs text-muted">
            Select any community to toggle module flags in its dedicated governance panel.
          </p>
          {communities.ok && communities.data.items.length > 0 ? (
            <div className="flex flex-wrap gap-2 pt-1">
              {communities.data.items.map((c) => (
                <Link
                  key={c.id}
                  href={`/super-admin/communities/${c.id}`}
                  className={buttonClasses({ variant: "outline", size: "sm" })}
                >
                  {c.name}
                </Link>
              ))}
            </div>
          ) : null}
        </Card>

        <Card className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            Integration &amp; Provider Configuration Registry
          </h2>
          <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3 text-xs">
            {integrations.map((intItem) => (
              <div key={intItem.key} className="rounded-lg border border-border p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-foreground">{intItem.label}</span>
                  <Badge tone={intItem.mode === "unconfigured" ? "neutral" : "success"}>
                    {intItem.mode}
                  </Badge>
                </div>
                <p className="mt-1.5 text-muted">{intItem.note}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>
    </SuperAdminShell>
  );
}
