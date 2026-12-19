import type { CSSProperties, ReactNode } from "react";
import { redirect } from "next/navigation";
import { buildCommunityNavItems, buildCommunityQuickActions } from "@/config/navigation";
import { toCommunityBrandCssVariables } from "@/config/theme";
import { DashboardShell } from "@/features/shared/components/DashboardShell";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import {
  getServerSessionSnapshot,
  resolveAuthorizedCommunityPortal,
} from "@/services/tenant.service";
import { ROLE_LABELS } from "@/types/tenant";

interface CommunityLayoutProps {
  children: ReactNode;
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityPortalLayout({ children, params }: CommunityLayoutProps) {
  const { communitySlug } = await params;
  const [portal, session] = await Promise.all([
    resolveAuthorizedCommunityPortal(communitySlug),
    getServerSessionSnapshot(),
  ]);

  if (!portal.ok) {
    if (portal.error.code === "UNAUTHORIZED") {
      redirect(`/login?next=${encodeURIComponent(`/c/${communitySlug}/dashboard`)}`);
    }
    redirect("/no-access");
  }

  const brandStyles = toCommunityBrandCssVariables(portal.data.branding) as CSSProperties;
  const capabilities = getCommunityRoleCapabilities(portal.data.context.role);
  const navItems = buildCommunityNavItems(
    portal.data.context.communitySlug,
    capabilities,
    portal.data.context.role
  );
  const quickActions = buildCommunityQuickActions(
    portal.data.context.communitySlug,
    portal.data.context.role
  );
  const role = portal.data.context.role;
  const searchHref =
    role === "security_guard"
      ? `/c/${portal.data.context.communitySlug}/security`
      : `/c/${portal.data.context.communitySlug}/marketplace`;
  const searchPlaceholder =
    role === "security_guard" ? "Search visitors or deliveries..." : "Search listings or people...";

  return (
    <div style={brandStyles}>
      <DashboardShell
        title={portal.data.communityName}
        breadcrumbs={[
          { label: "Home", href: `/c/${portal.data.context.communitySlug}/dashboard` },
          { label: portal.data.communityName },
        ]}
        navItems={navItems}
        portalLabel={portal.data.communityName}
        userEmail={session.ok ? session.data.user.email : "Member"}
        userRoleLabel={ROLE_LABELS[portal.data.context.role]}
        searchPlaceholder={searchPlaceholder}
        searchActionHref={searchHref}
        quickActions={quickActions}
      >
        {children}
      </DashboardShell>
    </div>
  );
}
