import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, IndianRupee, Megaphone, Store } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CommunityOnboardingConsole } from "@/features/community/CommunityOnboardingConsole";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { isCommunityAdminRole } from "@/lib/security/tenant-guard";
import { getCommunityOnboardingAdminData } from "@/services/community-admin.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";
import { ROLE_LABELS } from "@/types/tenant";

interface CommunityDashboardProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityDashboardPage({ params }: CommunityDashboardProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);

  if (!portal.ok) {
    redirect("/no-access");
  }

  const { communityName, context, branding } = portal.data;
  const isAdmin = isCommunityAdminRole(context.role);
  const caps = getCommunityRoleCapabilities(context.role);
  const adminData = isAdmin ? await getCommunityOnboardingAdminData(communitySlug) : null;
  const base = `/c/${context.communitySlug}`;

  const primaryActions = [
    {
      href: `${base}/marketplace`,
      label: "Open Marketplace",
      description: "Rentals, neighbor borrowing, lost & found, group buying, rides, and services.",
      icon: Store,
      visible: true,
    },
    {
      href: `${base}/properties`,
      label: "Properties",
      description: "Units, blocks, occupancy records, and rental status.",
      icon: Building2,
      visible: true,
    },
    {
      href:
        caps.canViewCommunityFinance || caps.canViewOwnBilling
          ? `${base}/finance`
          : `${base}/communication`,
      label:
        caps.canViewCommunityFinance || caps.canViewOwnBilling
          ? "Finance & Billing"
          : "Notices & Polls",
      description:
        caps.canViewCommunityFinance || caps.canViewOwnBilling
          ? "Maintenance bills, receipts, and community ledger."
          : "Published notices, alerts, and community polls.",
      icon: caps.canViewCommunityFinance || caps.canViewOwnBilling ? IndianRupee : Megaphone,
      visible: true,
    },
  ].filter((item) => item.visible);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 border-b border-border pb-5 sm:flex-row sm:items-end">
        <div className="space-y-1">
          <p className="font-mono text-xs font-medium tracking-wide text-muted uppercase">
            {ROLE_LABELS[context.role]}
          </p>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">{communityName}</h1>
          <p className="text-sm text-muted">
            {branding.welcomeMessage ??
              "Manage day-to-day operations, resident onboarding, and community life."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Link
            href={`${base}/marketplace`}
            className={buttonClasses({ variant: "primary", size: "md" })}
          >
            <Store className="h-4 w-4" aria-hidden="true" />
            <span>Community Marketplace</span>
          </Link>
          <Link
            href={`${base}/communication`}
            className={buttonClasses({ variant: "secondary", size: "md" })}
          >
            <Megaphone className="h-4 w-4" aria-hidden="true" />
            <span>Notices</span>
          </Link>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {primaryActions.map((item) => {
          const Icon = item.icon;
          return (
            <Link key={item.href} href={item.href} className="block">
              <Card className="flex h-full items-start gap-3.5 p-5 hover:border-brand/45">
                <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand">
                  <Icon className="h-4 w-4" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <h2 className="text-sm font-semibold text-foreground">{item.label}</h2>
                  <p className="text-xs leading-5 text-muted">{item.description}</p>
                </div>
              </Card>
            </Link>
          );
        })}
      </div>

      {isAdmin && adminData?.ok ? (
        <CommunityOnboardingConsole
          communitySlug={context.communitySlug}
          links={adminData.data.links}
          requests={adminData.data.requests}
        />
      ) : null}
    </div>
  );
}
