import { getCommunityRoleCapabilities } from "@/lib/security/community-permissions";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import { fromMinorUnits, toMinorUnits } from "@/lib/utils/money";
import type {
  createLeaveRequestSchema,
  createStaffSalarySchema,
  createStaffSchema,
  createStaffTaskSchema,
  recordAttendanceSchema,
} from "@/schemas/operations";
import {
  recordSecurityAuditLog,
  resolveAuthorizedCommunityPortal,
} from "@/services/tenant.service";
import type { StaffProfileItem, StaffSalaryItem, StaffTaskItem } from "@/types/operations";
import type { ServiceResult } from "@/types/result";
import type { z } from "zod";

export async function getStaffOverview(communitySlug: string): Promise<
  ServiceResult<{
    canManageStaff: boolean;
    canManageSalaries: boolean;
    staff: StaffProfileItem[];
    tasks: StaffTaskItem[];
    salaries: StaffSalaryItem[];
    attendanceCount: number;
    pendingLeavesCount: number;
  }>
> {
  const portal = await resolveAuthorizedCommunityPortal(communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const caps = getCommunityRoleCapabilities(portal.data.context.role);
  const isStaff = portal.data.context.role === "staff";

  if (!caps.canManageStaff && !caps.canManageSalaries && !isStaff) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Staff management access is restricted." },
    };
  }

  const admin = createSupabaseAdminClient();
  const communityId = portal.data.context.communityId;

  const [staffRes, tasksRes, salariesRes, attendanceRes, leavesRes] = await Promise.all([
    admin
      .from("community_staff")
      .select(
        "id, full_name, email, phone, designation, department, employment_status, shift_schedule"
      )
      .eq("community_id", communityId)
      .order("full_name", { ascending: true }),
    admin
      .from("staff_tasks")
      .select("id, staff_id, title, status, created_at")
      .eq("community_id", communityId)
      .order("created_at", { ascending: false })
      .limit(40),
    caps.canManageSalaries
      ? admin
          .from("staff_salaries")
          .select("*")
          .eq("community_id", communityId)
          .order("pay_period", { ascending: false })
          .limit(50)
      : Promise.resolve({ data: [] }),
    admin
      .from("staff_attendance")
      .select("id", { count: "exact", head: true })
      .eq("community_id", communityId),
    admin
      .from("staff_leave_requests")
      .select("id", { count: "exact", head: true })
      .eq("community_id", communityId)
      .eq("status", "pending"),
  ]);

  return {
    ok: true,
    data: {
      canManageStaff: caps.canManageStaff,
      canManageSalaries: caps.canManageSalaries,
      staff: (staffRes.data ?? []).map((s) => ({
        id: s.id,
        fullName: s.full_name,
        email: s.email,
        phone: s.phone,
        designation: s.designation,
        department: s.department,
        employmentStatus: s.employment_status,
        shiftSchedule: s.shift_schedule,
      })),
      tasks: (tasksRes.data ?? []).map((t) => ({
        id: t.id,
        staffId: t.staff_id,
        title: t.title,
        status: t.status,
        createdAt: t.created_at,
      })),
      salaries: (salariesRes.data ?? []).map((sal) => ({
        id: sal.id,
        staffId: sal.staff_id,
        payPeriod: sal.pay_period,
        baseSalary: Number(sal.base_salary),
        allowances: Number(sal.allowances),
        deductions: Number(sal.deductions),
        netPay: Number(sal.net_pay),
        currency: sal.currency,
        paymentStatus: sal.payment_status,
      })),
      attendanceCount: attendanceRes.count ?? 0,
      pendingLeavesCount: leavesRes.count ?? 0,
    },
  };
}

export async function createStaffProfile(params: {
  communitySlug: string;
  input: z.infer<typeof createStaffSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageStaff) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Staff admin permissions required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("community_staff")
    .insert({
      community_id: portal.data.context.communityId,
      full_name: params.input.fullName,
      email: params.input.email || null,
      phone: params.input.phone,
      designation: params.input.designation,
      department: params.input.department,
      shift_schedule: params.input.shiftSchedule || null,
      created_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Could not register staff." } };
  }

  await recordSecurityAuditLog({
    communityId: portal.data.context.communityId,
    actorId: portal.data.context.userId,
    action: "community.staff.created",
    targetType: "community_staff",
    targetId: data.id,
  });

  return { ok: true, data: { id: data.id } };
}

export async function recordStaffAttendance(params: {
  communitySlug: string;
  input: z.infer<typeof recordAttendanceSchema>;
}): Promise<ServiceResult<{ saved: true }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageStaff) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Staff admin permissions required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { error } = await admin.from("staff_attendance").upsert(
    {
      community_id: portal.data.context.communityId,
      staff_id: params.input.staffId,
      attendance_date: params.input.attendanceDate,
      status: params.input.status,
      check_in_at: params.input.status === "present" ? new Date().toISOString() : null,
    },
    { onConflict: "staff_id,attendance_date" }
  );

  if (error) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Unable to mark attendance." } };
  }

  return { ok: true, data: { saved: true } };
}

export async function createStaffLeaveRequest(params: {
  communitySlug: string;
  input: z.infer<typeof createLeaveRequestSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }

  const caps = getCommunityRoleCapabilities(portal.data.context.role);
  if (!caps.canManageStaff && portal.data.context.role !== "staff") {
    return { ok: false, error: { code: "FORBIDDEN", message: "Unauthorized leave request." } };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("staff_leave_requests")
    .insert({
      community_id: portal.data.context.communityId,
      staff_id: params.input.staffId,
      leave_type: params.input.leaveType,
      start_date: params.input.startDate,
      end_date: params.input.endDate,
      reason: params.input.reason,
      status: "pending",
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Unable to create leave request." },
    };
  }

  return { ok: true, data: { id: data.id } };
}

export async function assignStaffTask(params: {
  communitySlug: string;
  input: z.infer<typeof createStaffTaskSchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageStaff) {
    return {
      ok: false,
      error: { code: "FORBIDDEN", message: "Staff admin permissions required." },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("staff_tasks")
    .insert({
      community_id: portal.data.context.communityId,
      staff_id: params.input.staffId,
      title: params.input.title,
      description: params.input.description || null,
      status: "assigned",
      assigned_by: portal.data.context.userId,
    })
    .select("id")
    .single();

  if (error || !data) {
    return {
      ok: false,
      error: { code: "INTERNAL_ERROR", message: "Unable to assign staff task." },
    };
  }

  return { ok: true, data: { id: data.id } };
}

export async function recordStaffSalary(params: {
  communitySlug: string;
  input: z.infer<typeof createStaffSalarySchema>;
}): Promise<ServiceResult<{ id: string }>> {
  const portal = await resolveAuthorizedCommunityPortal(params.communitySlug);
  if (!portal.ok) {
    return portal;
  }
  if (!getCommunityRoleCapabilities(portal.data.context.role).canManageSalaries) {
    return {
      ok: false,
      error: {
        code: "FORBIDDEN",
        message: "Salary records are restricted to finance/admin roles.",
      },
    };
  }

  const admin = createSupabaseAdminClient();
  const { data, error } = await admin
    .from("staff_salaries")
    .upsert(
      {
        community_id: portal.data.context.communityId,
        staff_id: params.input.staffId,
        pay_period: params.input.payPeriod,
        base_salary: fromMinorUnits(toMinorUnits(params.input.baseSalary)),
        allowances: fromMinorUnits(toMinorUnits(params.input.allowances)),
        deductions: fromMinorUnits(toMinorUnits(params.input.deductions)),
        payment_status: params.input.paymentStatus,
        payment_reference: params.input.paymentReference || null,
        paid_at: params.input.paymentStatus === "paid" ? new Date().toISOString() : null,
        recorded_by: portal.data.context.userId,
      },
      { onConflict: "staff_id,pay_period" }
    )
    .select("id")
    .single();

  if (error || !data) {
    return { ok: false, error: { code: "INTERNAL_ERROR", message: "Unable to record salary." } };
  }

  await recordSecurityAuditLog({
    communityId: portal.data.context.communityId,
    actorId: portal.data.context.userId,
    action: "community.staff.salary_recorded",
    targetType: "staff_salary",
    targetId: data.id,
    metadata: { payPeriod: params.input.payPeriod },
  });

  return { ok: true, data: { id: data.id } };
}
