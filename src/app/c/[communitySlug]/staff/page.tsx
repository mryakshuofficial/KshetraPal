import { redirect } from "next/navigation";
import { Alert } from "@/components/ui/Alert";
import { StaffConsole } from "@/features/community/staff/StaffConsole";
import { StaffPassportPanel } from "@/features/community/staff/StaffPassportPanel";
import { listCommunityStaffPassports } from "@/services/staff-passport.service";
import { getStaffOverview } from "@/services/staff.service";
import { resolveAuthorizedCommunityPortal } from "@/services/tenant.service";

interface CommunityStaffPageProps {
  params: Promise<{ communitySlug: string }>;
}

export default async function CommunityStaffPage({ params }: CommunityStaffPageProps) {
  const { communitySlug } = await params;
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    redirect("/no-access");
  }

  const [overview, passportsRes] = await Promise.all([
    getStaffOverview(communitySlug),
    listCommunityStaffPassports(communitySlug),
  ]);

  return (
    <div className="space-y-6">
      <div className="space-y-1">
        <h2 className="text-xl font-bold tracking-tight text-foreground">
          Staff &amp; Shift Operations
        </h2>
        <p className="text-sm text-muted">
          Manage community staff profiles, attendance, leave requests, tasks, and restricted
          payroll.
        </p>
      </div>

      {!overview.ok ? (
        <Alert
          tone={overview.error.code === "FORBIDDEN" ? "warning" : "error"}
          title={
            overview.error.code === "FORBIDDEN"
              ? "Access Restricted"
              : "Could Not Load Staff Operations"
          }
        >
          {overview.error.message}
        </Alert>
      ) : (
        <StaffConsole
          communitySlug={portal.data.context.communitySlug}
          canManageStaff={overview.data.canManageStaff}
          canManageSalaries={overview.data.canManageSalaries}
          staff={overview.data.staff}
          tasks={overview.data.tasks}
          salaries={overview.data.salaries}
          attendanceCount={overview.data.attendanceCount}
          pendingLeavesCount={overview.data.pendingLeavesCount}
        />
      )}

      {overview.ok && passportsRes.ok ? (
        <StaffPassportPanel
          communitySlug={portal.data.context.communitySlug}
          canManageStaff={passportsRes.data.canManageStaff}
          passports={passportsRes.data.passports}
        />
      ) : null}
    </div>
  );
}
