import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Card } from "@/components/ui/Card";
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

  return (
    <div className="space-y-6">
      <div className="space-y-1.5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          {communityName} Portal
        </h1>
        <p className="text-sm text-muted">
          {branding.welcomeMessage ??
            `Verified ${ROLE_LABELS[context.role]} workspace for ${communityName}.`}
        </p>
      </div>

      <Card className="space-y-3">
        <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
          <span>Tenant Boundary Verified</span>
        </div>
        <p className="text-sm leading-6 text-muted">
          Community slug <span className="font-mono">{context.communitySlug}</span> and membership
          role <span className="font-semibold">{ROLE_LABELS[context.role]}</span> were verified
          server-side. Community modules will appear here as they are enabled.
        </p>
      </Card>
    </div>
  );
}
