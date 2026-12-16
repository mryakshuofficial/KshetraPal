import type { Metadata } from "next";
import Link from "next/link";
import { Activity, ArrowRight, Building2, Clock, Home, ShieldCheck, Users } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { StatCard } from "@/features/shared/components/StatCard";
import { ActiveRatioCard } from "@/features/super-admin/analytics/ActiveRatioCard";
import { BarChartCard } from "@/features/super-admin/analytics/BarChartCard";
import { SuperAdminShell } from "@/features/super-admin/SuperAdminShell";
import { getSuperAdminDashboardData } from "@/services/super-admin.service";

export const metadata: Metadata = {
  title: "Super Admin Overview",
};

export default async function SuperAdminDashboardPage() {
  const result = await getSuperAdminDashboardData();

  const pendingItems = result.ok
    ? result.data.applications
        .filter((a) => a.status === "pending")
        .slice(0, 4)
        .map((a) => ({
          id: a.id,
          title: `Pending: ${a.communityName}`,
          detail: `${a.communityType} · ${a.location}`,
          href: "/super-admin/applications",
        }))
    : [];

  return (
    <SuperAdminShell
      title="Platform Overview"
      breadcrumbs={[{ label: "Super Admin" }, { label: "Overview" }]}
      pendingApplicationCount={result.ok ? result.data.stats.pendingApplications : 0}
      notifications={pendingItems}
    >
      {!result.ok ? (
        <Alert tone="error" title="Could Not Load Dashboard">
          {result.error.message}
        </Alert>
      ) : (
        <div className="space-y-6">
          <section aria-label="Platform KPIs" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Total Communities"
              value={result.data.stats.totalCommunities}
              helper={`${result.data.stats.activeCommunities} active · ${result.data.stats.suspendedCommunities} suspended`}
              icon={Building2}
            />
            <StatCard
              label="Active Workspaces"
              value={result.data.stats.activeCommunities}
              helper="Provisioned tenant portals"
              icon={ShieldCheck}
            />
            <StatCard
              label="Pending Applications"
              value={result.data.stats.pendingApplications}
              helper="Awaiting Super Admin review"
              tone="accent"
              icon={Clock}
            />
            <StatCard
              label="Users & Properties"
              value={`${result.data.stats.totalUsers} / ${result.data.stats.totalProperties}`}
              helper="Registered accounts / property units"
              icon={Users}
            />
          </section>

          <div className="flex items-center gap-2 text-xs text-muted">
            <Home className="h-3.5 w-3.5 text-brand" aria-hidden="true" />
            <span>
              Use <span className="font-medium text-foreground">Quick Actions</span> in the top bar
              or open{" "}
              <Link
                href="/super-admin/applications"
                className="font-medium text-brand hover:underline"
              >
                Applications
              </Link>{" "}
              to process pending requests.
            </span>
          </div>

          <section aria-label="Platform Analytics" className="grid gap-4 lg:grid-cols-2">
            <BarChartCard
              title="Community Growth"
              subtitle="Activated communities by creation month"
              buckets={result.data.analytics.communityGrowth}
            />
            <BarChartCard
              title="Registration Trends"
              subtitle="Community applications submitted by month"
              buckets={result.data.analytics.registrationTrends}
            />
            <BarChartCard
              title="Community Types Distribution"
              subtitle="Breakdown across registered community categories"
              buckets={result.data.analytics.typeDistribution}
            />
            <div className="space-y-4">
              <ActiveRatioCard
                active={result.data.analytics.statusCounts.active}
                suspended={result.data.analytics.statusCounts.suspended}
                archived={result.data.analytics.statusCounts.archived}
              />
              <BarChartCard
                title="Recent Activity Volume"
                subtitle="Audit events recorded across recent days"
                buckets={result.data.analytics.activityByDay}
              />
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-12">
            <Card className="space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">
                  Recent Community Registrations
                </h2>
                <Link
                  href="/super-admin/communities"
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                >
                  <span>All communities</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>

              {result.data.recentCommunities.length === 0 ? (
                <EmptyState
                  icon={Building2}
                  title="No Communities Active Yet"
                  description="Approved community applications will appear here once provisioned."
                />
              ) : (
                <ul className="divide-y divide-border">
                  {result.data.recentCommunities.map((comm) => (
                    <li key={comm.id} className="flex items-center justify-between py-2.5 text-xs">
                      <div>
                        <Link
                          href={`/super-admin/communities/${comm.id}`}
                          className="font-semibold text-foreground hover:text-brand hover:underline"
                        >
                          {comm.name}
                        </Link>
                        <p className="text-muted">
                          {comm.communityType} · {comm.location ?? "Location unset"}
                        </p>
                      </div>
                      <Badge tone={comm.status === "active" ? "success" : "accent"}>
                        {comm.status}
                      </Badge>
                    </li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">
                  Recent Administrative Activity
                </h2>
                <Link
                  href="/super-admin/audit-logs"
                  className="inline-flex items-center gap-1 text-xs font-medium text-brand hover:underline"
                >
                  <span>Full audit log</span>
                  <ArrowRight className="h-3 w-3" aria-hidden="true" />
                </Link>
              </div>

              {result.data.recentActivity.length === 0 ? (
                <EmptyState
                  icon={Activity}
                  title="No Audit Activity Recorded"
                  description="Applications, approvals, suspensions, and configuration updates appear here."
                />
              ) : (
                <ul className="divide-y divide-border">
                  {result.data.recentActivity.slice(0, 8).map((event) => (
                    <li key={event.id} className="py-2.5 text-xs">
                      <p className="font-mono font-medium text-foreground">{event.action}</p>
                      <p className="mt-0.5 text-muted">
                        {event.targetType} · {new Date(event.createdAt).toLocaleString()}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          </section>
        </div>
      )}
    </SuperAdminShell>
  );
}
