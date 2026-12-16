# KshetraPal OS — Staff Management

## 1. Capabilities

- **Staff Directory**: Tracks `full_name`, optional linked `user_id` (`auth.users`), contact details, `designation`, `department`, `employment_status`, `joining_date`, and `shift_schedule`.
- **Attendance & Leave Tracking**:
  - `staff_attendance`: Daily status (`present`, `absent`, `half_day`, `on_leave`) with unique `(community_id, staff_id, attendance_date)` constraint.
  - `staff_leave_requests`: Leave type, date range, reason, and `pending` / `approved` / `rejected` review status.
- **Work Tasks**: Assigns community operational tasks (`staff_tasks`) linked optionally to complaint tickets, with status progression (`assigned`, `in_progress`, `completed`).
- **Restricted Payroll (`staff_salaries`)**: Tracks `pay_period` (`YYYY-MM`), `base_salary`, `allowances`, `deductions`, `net_pay`, `currency`, `payment_status` (`scheduled` / `paid`), and payout reference.

## 2. Authorization Boundaries

- Platform `super_admin` privileges are completely separate from community `staff` records (`community_memberships.role_key` cannot grant `super_admin`).
- Staff directory and task assignment are available to `community_owner`, `secretary`, `chairman`, and `committee_member` (`canManageStaff`), while individual `staff` members see only their own profile/tasks.
- **Salary Privacy**: `staff_salaries` reads and writes are restricted strictly to `community_owner`, `treasurer`, and `secretary` (`canManageSalaries`) and enforced in both `staff.service.ts` and `is_finance_admin` PostgreSQL RLS policies. `committee_member`, `security_guard`, `staff`, and `resident` roles cannot access community payroll records.
