# KshetraPal OS — Final Workflow Map

> End-to-end continuity from entry point through validation, database mutation, success destination, and failure handling across all major user journeys.

## 1. Public & Authentication Onboarding

- **New Account**: `/register` -> Supabase Auth sign-up -> verification email (local Mailpit / SMTP) -> `/verify-email` -> `/login` -> `/account`
- **Forgot / Reset Password**: `/forgot-password` -> reset email -> `/reset-password` -> `/login`
- **Create Community**: Authenticated verified user -> `/create-community` -> pending application record -> `/super-admin/applications` review -> approve (creates community, default branding, owner membership, audit log) -> owner lands on `/c/[slug]/dashboard`
- **Resident Onboarding**: Admin generates link in `/c/[slug]/dashboard` -> resident submits details -> pending queue -> admin approves -> email invite -> account activation -> `/c/[slug]/resident`

## 2. Standard CRUD & State-Transition Pattern

All data-management modules follow one predictable flow:

- **List / View**: `PageHeader` (`title`, `1-line description`, `1 primary Add button`) -> `DataToolbar` (`search` + `filters`) -> `DataTable` / card grid -> `Pagination` -> `EmptyState`
- **Create / Edit**: Drawer or focused form -> Zod validation -> save -> concise success alert -> return to updated list
- **Delete / Archive**: Clear confirmation dialog explaining consequences -> role check -> soft archive/status change for financial/legal records -> audit log entry
- **Failure**: Retain user input, show field-level error near the control, provide retry option

## 3. Role-Specific Entry Journeys

| Role                                                   | Landing Route            | Primary Daily Actions                                                                                          |
| :----------------------------------------------------- | :----------------------- | :------------------------------------------------------------------------------------------------------------- |
| **Super Admin**                                        | `/super-admin/dashboard` | Review Applications, Manage Communities, Users, Modules, Audit Logs, Health                                    |
| **Community Owner / Secretary / Chairman / Committee** | `/c/[slug]/dashboard`    | Needs Attention queue, Add Building/Flat, Create Notice, Record Payment, Download Reports                      |
| **Treasurer**                                          | `/c/[slug]/dashboard`    | Pending Maintenance Bills, Record Payment, Finance Ledger, Download Reports                                    |
| **Resident / Tenant / Family Member**                  | `/c/[slug]/resident`     | My Bills, My Visitors, My Complaints, My Vehicles, Notices, Events, Marketplace, Emergency & SOS               |
| **Security Guard**                                     | `/c/[slug]/security`     | Gate Activity, Check In Visitor, QR Pass Verification, Offline Sync, Patrols, Shift Handover, Emergency Alerts |
| **Staff / Service Provider**                           | `/c/[slug]/staff`        | My Tasks & Attendance, Assigned Complaints, Notices, Staff Passport                                            |

## 4. Reports & Analytics Flow

- `/c/[slug]/reports` -> Choose report (`Maintenance & Bills`, `Complaints & Services`, `Visitors & Gate Log`, `Emergency & SOS Log`, `Buildings & Flats Registry`) -> Date Range (`From` / `To`) -> Status filter -> Preview real DB records -> **Download Report (CSV)**

## 5. System Error & Session Flows

- **404 Not Found**: `src/app/not-found.tsx` -> Go to Dashboard (`/account`) or Home Page (`/`)
- **403 Access Denied**: `src/app/no-access/page.tsx` -> Explain missing membership/permission -> Go to My Account / Create Community
- **500 Error Boundary**: `src/app/error.tsx` & `src/app/global-error.tsx` -> Friendly message + `Try Again` reset button
- **Session Expiry / Logout**: Supabase session clear -> redirect to `/login` -> protected routes require verified server session
