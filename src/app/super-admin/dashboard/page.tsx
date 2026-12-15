import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { BrandMark } from "@/components/shared/BrandMark";
import { LogoutButton } from "@/components/shared/LogoutButton";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { getServerSessionSnapshot } from "@/services/tenant.service";

export const metadata: Metadata = {
  title: "Super Admin Dashboard",
};

export default async function SuperAdminDashboardPage() {
  const session = await getServerSessionSnapshot();
  if (!session.ok) {
    redirect("/login?next=/super-admin/dashboard");
  }

  if (!session.data.user.isSuperAdmin) {
    redirect(session.data.destination.path);
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border bg-surface">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <div className="flex items-center gap-3">
            <BrandMark href="/" />
            <Badge tone="accent">Super Admin</Badge>
          </div>
          <LogoutButton />
        </div>
      </header>

      <main className="mx-auto max-w-7xl space-y-6 px-4 py-10 sm:px-6 lg:px-8">
        <div className="space-y-1">
          <h1 className="text-2xl font-bold tracking-tight">Platform Governance Console</h1>
          <p className="text-sm text-muted">
            Authenticated as <span className="font-mono">{session.data.user.email}</span>
          </p>
        </div>

        <Card className="space-y-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <ShieldCheck className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>Phase 02 Identity Foundation Active</span>
          </div>
          <p className="text-sm leading-6 text-muted">
            Community application review and tenant provisioning workflows will mount here in the
            next operational phase.
          </p>
        </Card>
      </main>
    </div>
  );
}
