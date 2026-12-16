"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CalendarCheck, ClipboardList, HardHat, Search, Wallet } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { StatCard } from "@/features/shared/components/StatCard";
import { formatMoney } from "@/lib/utils/money";
import type { StaffProfileItem, StaffSalaryItem, StaffTaskItem } from "@/types/operations";

interface StaffConsoleProps {
  communitySlug: string;
  canManageStaff: boolean;
  canManageSalaries: boolean;
  staff: StaffProfileItem[];
  tasks: StaffTaskItem[];
  salaries: StaffSalaryItem[];
  attendanceCount: number;
  pendingLeavesCount: number;
}

type StaffTab = "directory" | "attendance" | "tasks" | "salaries";

export function StaffConsole({
  communitySlug,
  canManageStaff,
  canManageSalaries,
  staff,
  tasks,
  salaries,
  attendanceCount,
  pendingLeavesCount,
}: StaffConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/staff`;

  const [tab, setTab] = useState<StaffTab>(canManageStaff ? "directory" : "tasks");
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  // Register staff
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [designation, setDesignation] = useState("");
  const [department, setDepartment] = useState("Operations");
  const [shiftSchedule, setShiftSchedule] = useState("09:00 - 18:00");

  // Attendance & Leave
  const [attStaffId, setAttStaffId] = useState(staff[0]?.id ?? "");
  const [attDate, setAttDate] = useState(new Date().toISOString().slice(0, 10));
  const [attStatus, setAttStatus] = useState<"present" | "absent" | "half_day" | "on_leave">(
    "present"
  );
  const [leaveStaffId, setLeaveStaffId] = useState(staff[0]?.id ?? "");
  const [leaveType, setLeaveType] = useState("Casual Leave");
  const [leaveStart, setLeaveStart] = useState(new Date().toISOString().slice(0, 10));
  const [leaveEnd, setLeaveEnd] = useState(new Date().toISOString().slice(0, 10));
  const [leaveReason, setLeaveReason] = useState("");

  // Task assignment
  const [taskStaffId, setTaskStaffId] = useState(staff[0]?.id ?? "");
  const [taskTitle, setTaskTitle] = useState("");
  const [taskDesc, setTaskDesc] = useState("");

  // Salary form (finance/owner only)
  const [salStaffId, setSalStaffId] = useState(staff[0]?.id ?? "");
  const [salPeriod, setSalPeriod] = useState(new Date().toISOString().slice(0, 7));
  const [salBase, setSalBase] = useState("");
  const [salAllowances, setSalAllowances] = useState("0");
  const [salDeductions, setSalDeductions] = useState("0");
  const [salStatus, setSalStatus] = useState<"scheduled" | "paid">("scheduled");
  const [salRef, setSalRef] = useState("");

  const filteredStaff = useMemo(() => {
    const q = search.trim().toLowerCase();
    return staff.filter(
      (s) =>
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.designation.toLowerCase().includes(q) ||
        s.department.toLowerCase().includes(q)
    );
  }, [staff, search]);

  const staffNameMap = useMemo(
    () => new Map(staff.map((s) => [s.id, `${s.fullName} (${s.designation})`])),
    [staff]
  );

  async function runAction(
    action: string,
    payload: Record<string, unknown>,
    successMsg: string,
    onDone?: () => void
  ) {
    setBusy(true);
    setFeedback(null);
    const res = await postCommunityAction(endpoint, action, payload);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ tone: "error", message: res.message });
      return;
    }
    setFeedback({ tone: "success", message: successMsg });
    onDone?.();
    router.refresh();
  }

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Registered Staff" value={staff.length} icon={HardHat} />
        <StatCard label="Attendance Logs" value={attendanceCount} icon={CalendarCheck} />
        <StatCard
          label="Pending Leaves"
          value={pendingLeavesCount}
          icon={ClipboardList}
          tone="accent"
        />
        <StatCard label="Active Tasks" value={tasks.length} icon={ClipboardList} tone="neutral" />
      </div>

      {feedback ? (
        <Alert tone={feedback.tone} title={feedback.tone === "success" ? "Updated" : "Rejected"}>
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { id: "directory", label: "Staff Directory", show: true },
            { id: "attendance", label: "Attendance & Leaves", show: true },
            { id: "tasks", label: "Work Tasks", show: true },
            { id: "salaries", label: "Salary Records", show: canManageSalaries },
          ] as const
        )
          .filter((t) => t.show)
          .map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={tab === item.id ? "primary" : "secondary"}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </Button>
          ))}
      </div>

      {tab === "directory" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {canManageStaff ? (
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Register Staff Member</h3>
              <Input
                label="Full Name"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
              />
              <Input
                label="Email (Optional, links login)"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
              <Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
              <Input
                label="Designation"
                value={designation}
                onChange={(e) => setDesignation(e.target.value)}
                placeholder="Estate Electrician"
              />
              <Input
                label="Department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
              />
              <Input
                label="Shift Schedule"
                value={shiftSchedule}
                onChange={(e) => setShiftSchedule(e.target.value)}
              />
              <Button
                className="w-full"
                loading={busy}
                onClick={() =>
                  runAction(
                    "create_staff",
                    { fullName, email, phone, designation, department, shiftSchedule },
                    "Staff profile created.",
                    () => {
                      setFullName("");
                      setEmail("");
                      setPhone("");
                      setDesignation("");
                    }
                  )
                }
              >
                Add Staff Profile
              </Button>
            </Card>
          ) : null}

          <Card
            className={
              canManageStaff ? "space-y-4 p-5 lg:col-span-2" : "space-y-4 p-5 lg:col-span-3"
            }
          >
            <div className="relative">
              <Input
                placeholder="Search staff by name, designation, or department..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              <Search
                className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted"
                aria-hidden="true"
              />
            </div>

            {filteredStaff.length === 0 ? (
              <EmptyState
                icon={HardHat}
                title="No staff profiles found"
                description="Register electricians, plumbers, security supervisors, and housekeeping staff."
              />
            ) : (
              <div className="divide-y divide-border text-xs">
                {filteredStaff.map((s) => (
                  <div
                    key={s.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3"
                  >
                    <div>
                      <p className="font-semibold text-foreground">{s.fullName}</p>
                      <p className="text-muted">
                        {s.designation} • {s.department} • {s.phone}
                        {s.shiftSchedule ? ` • ${s.shiftSchedule}` : ""}
                      </p>
                    </div>
                    <Badge tone={s.employmentStatus === "active" ? "success" : "neutral"}>
                      {s.employmentStatus}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {tab === "attendance" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold text-foreground">Mark Shift Attendance</h3>
            <Select
              label="Staff Member"
              value={attStaffId}
              onChange={(e) => setAttStaffId(e.target.value)}
              options={staff.map((s) => ({ label: s.fullName, value: s.id }))}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Date"
                type="date"
                value={attDate}
                onChange={(e) => setAttDate(e.target.value)}
              />
              <Select
                label="Status"
                value={attStatus}
                onChange={(e) => setAttStatus(e.target.value as typeof attStatus)}
                options={[
                  { label: "Present", value: "present" },
                  { label: "Half Day", value: "half_day" },
                  { label: "On Leave", value: "on_leave" },
                  { label: "Absent", value: "absent" },
                ]}
              />
            </div>
            <Button
              loading={busy}
              onClick={() =>
                runAction(
                  "attendance",
                  { staffId: attStaffId, attendanceDate: attDate, status: attStatus },
                  "Attendance recorded."
                )
              }
            >
              Save Attendance
            </Button>
          </Card>

          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold text-foreground">Submit Leave Request</h3>
            <Select
              label="Staff Member"
              value={leaveStaffId}
              onChange={(e) => setLeaveStaffId(e.target.value)}
              options={staff.map((s) => ({ label: s.fullName, value: s.id }))}
            />
            <Input
              label="Leave Type"
              value={leaveType}
              onChange={(e) => setLeaveType(e.target.value)}
            />
            <div className="grid grid-cols-2 gap-3">
              <Input
                label="Start Date"
                type="date"
                value={leaveStart}
                onChange={(e) => setLeaveStart(e.target.value)}
              />
              <Input
                label="End Date"
                type="date"
                value={leaveEnd}
                onChange={(e) => setLeaveEnd(e.target.value)}
              />
            </div>
            <Textarea
              label="Reason"
              value={leaveReason}
              onChange={(e) => setLeaveReason(e.target.value)}
            />
            <Button
              variant="outline"
              loading={busy}
              onClick={() =>
                runAction(
                  "leave",
                  {
                    staffId: leaveStaffId,
                    leaveType,
                    startDate: leaveStart,
                    endDate: leaveEnd,
                    reason: leaveReason,
                  },
                  "Leave request submitted.",
                  () => setLeaveReason("")
                )
              }
            >
              Submit Leave Request
            </Button>
          </Card>
        </div>
      ) : null}

      {tab === "tasks" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {canManageStaff ? (
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Assign Operational Task</h3>
              <Select
                label="Assignee"
                value={taskStaffId}
                onChange={(e) => setTaskStaffId(e.target.value)}
                options={staff.map((s) => ({
                  label: `${s.fullName} (${s.department})`,
                  value: s.id,
                }))}
              />
              <Input
                label="Task Title"
                value={taskTitle}
                onChange={(e) => setTaskTitle(e.target.value)}
                placeholder="Inspect overhead tank valve"
              />
              <Textarea
                label="Instructions (Optional)"
                value={taskDesc}
                onChange={(e) => setTaskDesc(e.target.value)}
              />
              <Button
                className="w-full"
                loading={busy}
                onClick={() =>
                  runAction(
                    "assign_task",
                    { staffId: taskStaffId, title: taskTitle, description: taskDesc },
                    "Task assigned to staff member.",
                    () => {
                      setTaskTitle("");
                      setTaskDesc("");
                    }
                  )
                }
              >
                Assign Task
              </Button>
            </Card>
          ) : null}

          <Card
            className={
              canManageStaff ? "space-y-4 p-5 lg:col-span-2" : "space-y-4 p-5 lg:col-span-3"
            }
          >
            <h3 className="text-sm font-semibold text-foreground">Assigned Tasks</h3>
            {tasks.length === 0 ? (
              <EmptyState
                icon={ClipboardList}
                title="No tasks assigned"
                description="Operational maintenance assignments appear here."
              />
            ) : (
              <div className="divide-y divide-border text-xs">
                {tasks.map((t) => (
                  <div key={t.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-foreground">{t.title}</p>
                      <p className="text-muted">
                        Assigned to {staffNameMap.get(t.staffId) ?? "Staff"}
                      </p>
                    </div>
                    <Badge tone={t.status === "completed" ? "success" : "brand"}>
                      {t.status.replaceAll("_", " ")}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {tab === "salaries" && canManageSalaries ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold text-foreground">Record Staff Salary</h3>
            <Select
              label="Staff Member"
              value={salStaffId}
              onChange={(e) => setSalStaffId(e.target.value)}
              options={staff.map((s) => ({ label: s.fullName, value: s.id }))}
            />
            <Input
              label="Pay Period (YYYY-MM)"
              value={salPeriod}
              onChange={(e) => setSalPeriod(e.target.value)}
            />
            <div className="grid grid-cols-3 gap-2">
              <Input
                label="Base"
                type="number"
                value={salBase}
                onChange={(e) => setSalBase(e.target.value)}
              />
              <Input
                label="Allowances"
                type="number"
                value={salAllowances}
                onChange={(e) => setSalAllowances(e.target.value)}
              />
              <Input
                label="Deductions"
                type="number"
                value={salDeductions}
                onChange={(e) => setSalDeductions(e.target.value)}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <Select
                label="Status"
                value={salStatus}
                onChange={(e) => setSalStatus(e.target.value as typeof salStatus)}
                options={[
                  { label: "Scheduled", value: "scheduled" },
                  { label: "Paid", value: "paid" },
                ]}
              />
              <Input
                label="Payout Ref"
                value={salRef}
                onChange={(e) => setSalRef(e.target.value)}
              />
            </div>
            <Button
              className="w-full"
              loading={busy}
              onClick={() =>
                runAction(
                  "record_salary",
                  {
                    staffId: salStaffId,
                    payPeriod: salPeriod,
                    baseSalary: Number(salBase),
                    allowances: Number(salAllowances),
                    deductions: Number(salDeductions),
                    paymentStatus: salStatus,
                    paymentReference: salRef,
                  },
                  "Salary record stored in restricted payroll ledger.",
                  () => {
                    setSalBase("");
                    setSalRef("");
                  }
                )
              }
            >
              Record Salary
            </Button>
          </Card>

          <Card className="space-y-4 p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold text-foreground">Restricted Payroll Ledger</h3>
            {salaries.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="No salary records"
                description="Salary records are visible strictly to authorized Community Owner and Treasurer roles."
              />
            ) : (
              <div className="divide-y divide-border text-xs">
                {salaries.map((s) => (
                  <div key={s.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-foreground">
                        {staffNameMap.get(s.staffId) ?? "Staff"} • {s.payPeriod}
                      </p>
                      <p className="text-muted">
                        Base {formatMoney(s.baseSalary, s.currency)} +{" "}
                        {formatMoney(s.allowances, s.currency)} -{" "}
                        {formatMoney(s.deductions, s.currency)}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-foreground">
                        {formatMoney(s.netPay, s.currency)}
                      </p>
                      <Badge tone={s.paymentStatus === "paid" ? "success" : "neutral"}>
                        {s.paymentStatus}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}
    </div>
  );
}
