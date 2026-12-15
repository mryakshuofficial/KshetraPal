import type { CSSProperties, ReactNode } from "react";
import { redirect } from "next/navigation";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { Badge } from "@/components/ui/Badge";
import { toCommunityBrandCssVariables } from "@/config/theme";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";
import { ROLE_LABELS } from "@/types/tenant";

interface CommunityLayoutProps {
  children: ReactNode;
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityPortalLayout({ children, params }: CommunityLayoutProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);

  if (!portal.ok) {
    if (portal.error.code === "UNAUTHORIZED") {
      redirect(`/login?next=${encodeURIComponent(`/c/${communitySlug}/dashboard`)}`);
    }
    redirect("/no-access");
  }

  const brandStyles = toCommunityBrandCssVariables(portal.data.branding) as CSSProperties;

  return (
    <div style={brandStyles} className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-brand text-xs font-bold text-brand-foreground">
              {portal.data.communityName.slice(0, 2).toUpperCase()}
            </span>
            <span className="text-base font-semibold tracking-tight text-foreground">
              {portal.data.communityName}
            </span>
            <Badge tone="brand">{ROLE_LABELS[portal.data.context.role]}</Badge>
          </div>
          <LogoutButton />
        </div>
      </header>

      <main className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">{children}</main>
    </div>
  );
}
