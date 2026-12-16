import type { Metadata } from "next";
import Link from "next/link";
import { Grid2x2 } from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { SuperAdminShell } from "@/features/super-admin/SuperAdminShell";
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
] as const;

export default async function SuperAdminModulesPage() {
  const communities = await listCommunitiesDirectory({ page: 1, pageSize: 10 });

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
      </div>
    </SuperAdminShell>
  );
}
