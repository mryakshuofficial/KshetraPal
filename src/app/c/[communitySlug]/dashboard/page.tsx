import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Briefcase,
  Building2,
  CalendarDays,
  Car,
  HeartHandshake,
  IndianRupee,
  Megaphone,
  MessageSquare,
  Shield,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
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

  const quickModules = [
    {
      href: `/c/${context.communitySlug}/finance`,
      title: "Finance & Billing",
      description: "Monthly dues, verified receipts, expenses, and budgets.",
      icon: IndianRupee,
      visible: caps.canViewCommunityFinance || caps.canViewOwnBilling,
    },
    {
      href: `/c/${context.communitySlug}/complaints`,
      title: "Complaints & Services",
      description: "Issue tickets, staff assignments, and resolution notes.",
      icon: MessageSquare,
      visible: caps.canSubmitComplaints || caps.canManageComplaints || context.role === "staff",
    },
    {
      href: `/c/${context.communitySlug}/security`,
      title: "Visitors & Gate",
      description: "Guest pre-approvals, QR visitor passes, and deliveries.",
      icon: Shield,
      visible: caps.canManageSecurity || caps.canManageOwnVisitors,
    },
    {
      href: `/c/${context.communitySlug}/staff`,
      title: "Staff Management",
      description: "Directory, shift attendance, leaves, tasks, and restricted payroll.",
      icon: Users,
      visible: caps.canManageStaff || context.role === "staff",
    },
    {
      href: `/c/${context.communitySlug}/communication`,
      title: "Notices & Polls",
      description: "Notice board alerts, community polls, and meeting minutes.",
      icon: Megaphone,
      visible: true,
    },
    {
      href: `/c/${context.communitySlug}/resident`,
      title: "Resident & Family Hub",
      description: "Mobile-first summary, senior simple view, and activity feed.",
      icon: Sparkles,
      visible: caps.canAccessResidentPortal,
    },
    {
      href: `/c/${context.communitySlug}/family`,
      title: "Family & Privacy",
      description: "Household roles, permissions, emergency info, and alert toggles.",
      icon: HeartHandshake,
      visible: caps.canAccessResidentPortal,
    },
    {
      href: `/c/${context.communitySlug}/directory`,
      title: "Neighbor Network",
      description: "Consent-based directory of professions, skills, and services.",
      icon: Briefcase,
      visible: caps.canAccessResidentPortal,
    },
    {
      href: `/c/${context.communitySlug}/vehicles`,
      title: "Vehicles & Parking",
      description: "Vehicle registry, guest parking, transfers, and EV charging queue.",
      icon: Car,
      visible: caps.canAccessResidentPortal || caps.canManageParkingSlots,
    },
    {
      href: `/c/${context.communitySlug}/amenities`,
      title: "Amenities & Events",
      description: "Facility slot booking, event RSVPs, volunteering, and budgets.",
      icon: CalendarDays,
      visible: caps.canAccessResidentPortal || caps.canManageAmenitiesAndEvents,
    },
  ].filter((m) => m.visible);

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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {quickModules.map((mod) => {
          const Icon = mod.icon;
          return (
            <Link key={mod.href} href={mod.href} className="block">
              <Card className="h-full space-y-2 p-5 hover:border-brand/40">
                <div className="flex items-center gap-2.5 text-sm font-semibold text-foreground">
                  <span className="inline-flex h-8 w-8 items-center justify-center rounded-md bg-brand-soft text-brand">
                    <Icon className="h-4 w-4" aria-hidden="true" />
                  </span>
                  <span>{mod.title}</span>
                </div>
                <p className="text-xs leading-5 text-muted">{mod.description}</p>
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
