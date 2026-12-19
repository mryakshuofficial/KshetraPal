import Link from "next/link";
import { redirect } from "next/navigation";
import {
  AlertTriangle,
  BarChart3,
  Building2,
  ChevronRight,
  IndianRupee,
  Megaphone,
  MessageSquareWarning,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PageHeader } from "@/components/ui/PageHeader";
import { CommunityOnboardingConsole } from "@/features/community/CommunityOnboardingConsole";
import { StatCard } from "@/features/shared/components/StatCard";
import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { isCommunityAdminRole } from "@/lib/security/tenant-guard";
import { createSupabaseServerClient } from "@/lib/supabase/server";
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
  const base = `/c/${context.communitySlug}`;
  const supabase = await createSupabaseServerClient();

  const [
    membersRes,
    propertiesRes,
    pendingBillsRes,
    openComplaintsRes,
    activeVisitorsRes,
    activeSosRes,
    noticesRes,
    adminData,
  ] = await Promise.all([
    supabase
      .from("community_memberships")
      .select("id", { count: "exact", head: true })
      .eq("community_id", context.communityId)
      .eq("status", "active"),
    supabase
      .from("properties")
      .select("id", { count: "exact", head: true })
      .eq("community_id", context.communityId),
    supabase
      .from("maintenance_bills")
      .select("id", { count: "exact", head: true })
      .eq("community_id", context.communityId)
      .in("status", ["unpaid", "partial", "overdue"]),
    supabase
      .from("complaints")
      .select("id", { count: "exact", head: true })
      .eq("community_id", context.communityId)
      .in("status", ["submitted", "under_review", "assigned", "in_progress"]),
    supabase
      .from("visitors")
      .select("id", { count: "exact", head: true })
      .eq("community_id", context.communityId)
      .in("status", ["expected", "checked_in"]),
    supabase
      .from("emergency_sos_alerts")
      .select("id", { count: "exact", head: true })
      .eq("community_id", context.communityId)
      .in("status", ["triggered", "acknowledged", "responding"]),
    supabase
      .from("community_notices")
      .select("id, title, category, created_at")
      .eq("community_id", context.communityId)
      .order("created_at", { ascending: false })
      .limit(3),
    isAdmin ? getCommunityOnboardingAdminData(communitySlug) : Promise.resolve(null),
  ]);

  const membersCount = membersRes.count ?? 0;
  const propertiesCount = propertiesRes.count ?? 0;
  const pendingBillsCount = pendingBillsRes.count ?? 0;
  const openComplaintsCount = openComplaintsRes.count ?? 0;
  const visitorsCount = activeVisitorsRes.count ?? 0;
  const activeSosCount = activeSosRes.count ?? 0;
  const pendingRequestsCount = adminData?.ok
    ? adminData.data.requests.filter((r: { status: string }) => r.status === "pending").length
    : 0;

  const attentionItems = [
    activeSosCount > 0
      ? {
          label: `${activeSosCount} Active Emergency Alert${activeSosCount > 1 ? "s" : ""}`,
          detail: "Respond immediately through the Safety & SOS hub.",
          href: `${base}/safety`,
          tone: "danger" as const,
        }
      : null,
    pendingRequestsCount > 0
      ? {
          label: `${pendingRequestsCount} Pending Resident Request${pendingRequestsCount > 1 ? "s" : ""}`,
          detail: "Review household details and approve or reject below.",
          href: `${base}/dashboard`,
          tone: "warning" as const,
        }
      : null,
    openComplaintsCount > 0
      ? {
          label: `${openComplaintsCount} Open Complaint${openComplaintsCount > 1 ? "s" : ""}`,
          detail: "Assign staff or update resolution progress.",
          href: `${base}/complaints`,
          tone: "warning" as const,
        }
      : null,
    pendingBillsCount > 0 && (caps.canViewCommunityFinance || caps.canViewOwnBilling)
      ? {
          label: `${pendingBillsCount} Pending Maintenance Bill${pendingBillsCount > 1 ? "s" : ""}`,
          detail: "Record payments or review outstanding balances.",
          href: `${base}/finance`,
          tone: "neutral" as const,
        }
      : null,
  ].filter((item): item is NonNullable<typeof item> => item !== null);

  return (
    <div className="space-y-6">
      <PageHeader
        title={communityName}
        description={
          branding.welcomeMessage ??
          "Overview of what is happening, what needs attention, and what to do next."
        }
        badge={<Badge tone="brand">{ROLE_LABELS[context.role]}</Badge>}
        action={
          <>
            <Link
              href={`${base}/communication`}
              className={buttonClasses({ variant: "primary", size: "md" })}
            >
              <Megaphone className="h-4 w-4" aria-hidden="true" />
              Create Notice
            </Link>
            <Link
              href={`${base}/reports`}
              className={buttonClasses({ variant: "secondary", size: "md" })}
            >
              <BarChart3 className="h-4 w-4" aria-hidden="true" />
              Download Reports
            </Link>
          </>
        }
      />

      {/* 1. What is happening? */}
      <section aria-label="Community Snapshot" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Active Members"
          value={membersCount}
          helper="Verified residents & committee"
          icon={Users}
        />
        <StatCard
          label="Buildings & Flats"
          value={propertiesCount}
          helper="Registered property units"
          icon={Building2}
        />
        <StatCard
          label="Open Complaints"
          value={openComplaintsCount}
          helper={openComplaintsCount > 0 ? "Awaiting resolution" : "All clear"}
          icon={MessageSquareWarning}
          tone={openComplaintsCount > 0 ? "accent" : "neutral"}
        />
        <StatCard
          label="Visitor Activity"
          value={visitorsCount}
          helper="Expected or checked in"
          icon={ShieldCheck}
        />
      </section>

      {/* 2. What needs attention? + 3. What should I do next? */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="space-y-4 lg:col-span-7">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-foreground">Needs Attention</h3>
            <Badge tone={attentionItems.length > 0 ? "warning" : "success"}>
              {attentionItems.length > 0 ? `${attentionItems.length} Open` : "All Caught Up"}
            </Badge>
          </div>

          {attentionItems.length === 0 ? (
            <p className="rounded-xl border border-border bg-surface-subtle/50 p-4 text-sm text-muted">
              No urgent alerts, pending approvals, or open complaints right now.
            </p>
          ) : (
            <ul className="space-y-2.5">
              {attentionItems.map((item) => (
                <li key={item.label}>
                  <Link
                    href={item.href}
                    className="flex items-center justify-between gap-3 rounded-xl border border-border bg-background p-3.5 transition-colors hover:border-brand/40 hover:bg-surface-subtle/40"
                  >
                    <div className="flex items-start gap-3">
                      <AlertTriangle
                        className="mt-0.5 h-4 w-4 shrink-0 text-accent"
                        aria-hidden="true"
                      />
                      <div>
                        <p className="text-sm font-semibold text-foreground">{item.label}</p>
                        <p className="text-xs text-muted">{item.detail}</p>
                      </div>
                    </div>
                    <ChevronRight className="h-4 w-4 shrink-0 text-muted" aria-hidden="true" />
                  </Link>
                </li>
              ))}
            </ul>
          )}

          <div className="border-t border-border pt-4">
            <p className="mb-2.5 text-xs font-semibold tracking-wide text-muted uppercase">
              Quick Actions
            </p>
            <div className="flex flex-wrap gap-2">
              <Link
                href={`${base}/properties`}
                className={buttonClasses({ variant: "secondary", size: "sm" })}
              >
                <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
                Add Building or Flat
              </Link>
              <Link
                href={`${base}/finance`}
                className={buttonClasses({ variant: "secondary", size: "sm" })}
              >
                <IndianRupee className="h-3.5 w-3.5" aria-hidden="true" />
                Record Payment
              </Link>
              <Link
                href={`${base}/security`}
                className={buttonClasses({ variant: "secondary", size: "sm" })}
              >
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Review Visitors
              </Link>
            </div>
          </div>
        </Card>

        <Card className="space-y-4 lg:col-span-5">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-semibold text-foreground">Recent Notices</h3>
            <Link
              href={`${base}/communication`}
              className="text-xs font-medium text-brand hover:underline"
            >
              View all
            </Link>
          </div>

          {(noticesRes.data ?? []).length === 0 ? (
            <div className="space-y-3 rounded-xl border border-border bg-surface-subtle/50 p-4 text-sm text-muted">
              <p>No notices published yet.</p>
              <Link
                href={`${base}/communication`}
                className={buttonClasses({ variant: "outline", size: "sm" })}
              >
                Create First Notice
              </Link>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {(noticesRes.data ?? []).map((notice) => (
                <li
                  key={notice.id}
                  className="rounded-xl border border-border bg-background px-3.5 py-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-medium text-foreground">{notice.title}</p>
                    <Badge tone="neutral">{String(notice.category ?? "general")}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-muted">
                    {String(notice.created_at ?? "").slice(0, 10)}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </Card>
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
