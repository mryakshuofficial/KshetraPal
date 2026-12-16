import type { Metadata } from "next";
import { Activity, Building2, Home, Users } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { StatCard } from "@/features/shared/components/StatCard";
import { CommunityDetailEditor } from "@/features/super-admin/communities/CommunityDetailEditor";
import { SuperAdminShell } from "@/features/super-admin/SuperAdminShell";
import { getCommunityDetailForSuperAdmin } from "@/services/super-admin-directory.service";

export const metadata: Metadata = {
  title: "Community Details",
};

interface CommunityDetailPageProps {
  params: Promise<{ communityId: string }>;
}

export default async function SuperAdminCommunityDetailPage({ params }: CommunityDetailPageProps) {
  const { communityId } = await params;
  const result = await getCommunityDetailForSuperAdmin(communityId);

  return (
    <SuperAdminShell
      title={result.ok ? result.data.name : "Community Details"}
      breadcrumbs={[
        { label: "Super Admin", href: "/super-admin/dashboard" },
        { label: "Communities", href: "/super-admin/communities" },
        { label: result.ok ? result.data.slug : "Detail" },
      ]}
    >
      {!result.ok ? (
        <Alert tone="error" title="Could Not Load Community">
          {result.error.message}
        </Alert>
      ) : (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Active Members" value={result.data.memberCount} icon={Users} />
            <StatCard label="Registered Properties" value={result.data.propertyCount} icon={Home} />
            <StatCard
              label="Portal Path"
              value={`/c/${result.data.slug}`}
              icon={Building2}
              tone="neutral"
            />
            <StatCard
              label="Owner"
              value={result.data.owner?.email ?? "Pending Invite"}
              icon={Activity}
              tone="accent"
            />
          </div>

          <CommunityDetailEditor community={result.data} />

          <Card className="space-y-3">
            <h2 className="text-sm font-semibold text-foreground">Community Audit History</h2>
            {result.data.activity.length === 0 ? (
              <p className="text-xs text-muted">
                No audit activity recorded for this community yet.
              </p>
            ) : (
              <ul className="divide-y divide-border text-xs">
                {result.data.activity.map((event) => (
                  <li key={event.id} className="flex items-center justify-between py-2">
                    <span className="font-mono font-medium text-foreground">{event.action}</span>
                    <span className="text-muted">{new Date(event.createdAt).toLocaleString()}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}
    </SuperAdminShell>
  );
}
