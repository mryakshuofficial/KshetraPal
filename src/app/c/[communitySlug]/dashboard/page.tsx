import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, ShieldCheck } from "lucide-react";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { CommunityOnboardingConsole } from "@/features/community/CommunityOnboardingConsole";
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
  const adminData = isAdmin ? await getCommunityOnboardingAdminData(communitySlug) : null;

  return (
    <div className="space-y-8">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {communityName} Portal
        </h1>
        <p className="text-sm text-muted">
          {branding.welcomeMessage ??
            `Verified ${ROLE_LABELS[context.role]} workspace for ${communityName}.`}
        </p>
      </div>

      <Card className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Tenant Boundary Verified</span>
          </div>
          <p className="text-sm leading-6 text-muted">
            Community slug <span className="font-mono">{context.communitySlug}</span> and membership
            role <span className="font-semibold">{ROLE_LABELS[context.role]}</span> were verified
            server-side.
          </p>
        </div>
        <Link
          href={`/c/${context.communitySlug}/properties`}
          className={buttonClasses({ variant: "primary", size: "md" })}
        >
          <Building2 className="h-4 w-4" aria-hidden="true" />
          <span>Manage Properties</span>
        </Link>
      </Card>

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
