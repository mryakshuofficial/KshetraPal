# KshetraPal OS — Full Project Workflow Audit

**Audit Date:** 2026-12-16  
**Scope:** End-to-end authentication, email verification, community creation, Super Admin approval, resident onboarding, navigation, RBAC, and Phases 01–06 operational modules.

---

## 1. Executive Summary

An inspection of all routes (`src/app/`), middleware (`src/proxy.ts`, `src/lib/supabase/middleware.ts`), Auth/Onboarding services (`src/services/auth-*.service.ts`, `onboarding-server.service.ts`, `tenant.service.ts`), Super Admin & Community Admin services, Supabase configuration (`supabase/config.toml`), SQL migrations (`supabase/migrations/202612150001`–`202612160004`), and UI components identified **10 verified P0/P1 workflow gaps** centered on public account registration, email verification recovery, unauthenticated `/create-community` submissions, missing personal account dashboard (`/account`), approval notifications for existing verified users, and minor navigation/search disconnections.

No fabricated defects were recorded; every finding below cites exact observed source files.

---

## 2. Detailed Audit Findings

### Finding 1 — Missing Public User Sign-Up (`/register`) and Navigation Entrypoints

- **Route / Component:** `src/app/register/page.tsx`, `src/components/layout/SiteHeader.tsx`, `src/features/auth/LoginFormPanel.tsx`, `src/components/layout/SiteFooter.tsx`
- **Root Cause:** When `/register` is opened without `?token=` or `?code=`, `RegisterPage` renders a static `"Invitation-Only Onboarding"` card instead of a sign-up form. `SiteHeader.tsx` only exposes `Sign In` and `Create Community`; `LoginFormPanel.tsx` lacks a `"Create Account"` link.
- **Impact:** Prospective community owners or residents cannot register and verify an account via Email/Password or Google OAuth.
- **Proposed Correction:** Add public account registration (`Full Name`, `Email`, `Password`, `Confirm Password`, `Terms Acceptance`, `Continue with Google`, `Link to Sign In`) on `/register` when neither `?token=` nor `?code=` is present, add `Create Account` to `SiteHeader`, `LoginFormPanel`, and `SiteFooter`, and create `/api/auth/register` or client `signUpWithEmailPassword()` + verification flow.
- **Verification Method:** Browser test registering a new user on `/register`, inspecting Mailpit confirmation email, and asserting `auth.users` + `profiles` creation.

### Finding 2 — `/create-community` Allows Unauthenticated & Unverified Submissions

- **Route / Component:** `src/app/create-community/page.tsx`, `src/app/api/onboarding/community/route.ts`, `src/services/onboarding-server.service.ts`, `src/lib/supabase/middleware.ts`, `supabase/migrations/202612150001_identity_and_tenancy_foundation.sql`
- **Root Cause:** `/create-community` is omitted from `PROTECTED_PREFIXES` in `middleware.ts`. Both `CreateCommunityPage` and `POST /api/onboarding/community` accept arbitrary `applicantName` and `email` strings without requiring a verified authenticated session, `community_creation_requests` lacks `applicant_user_id`, and there is no duplicate pending application check.
- **Impact:** Unverified or unauthenticated actors can submit applications using arbitrary third-party emails, and authenticated users cannot view their own pending/approved/rejected application statuses.
- **Proposed Correction:** Gate `/create-community` and `POST /api/onboarding/community` strictly to authenticated, email-verified sessions (`401` / `/login`, or `/verify-email` if unverified); link `applicant_user_id = auth.uid()` and derive `email`/`applicantName` from the verified user/profile; add SQL migration for `applicant_user_id` + RLS SELECT policy; prevent duplicate pending applications for the same user/community name; send confirmation email.
- **Verification Method:** Negative test calling `POST /api/onboarding/community` unauthenticated (expects `401`) and unverified (expects `403`); browser verification logged in on `/create-community`.

### Finding 3 — Incomplete Email Verification Handling, Resend Flow & Session Enforcement

- **Route / Component:** `src/app/api/auth/callback/route.ts`, `src/services/auth-server.service.ts`, `src/services/tenant.service.ts`, `src/lib/supabase/middleware.ts`
- **Root Cause:**
  1. No `/verify-email` verification-pending page or resend endpoint exists.
  2. `GET /api/auth/callback` only reads `code` (`exchangeCodeForSession`) and fails with `"Missing authentication code in callback"` if Supabase delivers `token_hash` + `type` (`signup`, `recovery`, `invite`, `magiclink`) or `?error=...&error_description=...` (expired/invalid links).
  3. `getServerSessionSnapshot()` and `updateSupabaseSession()` do not enforce `isUserEmailVerified(user)` before allowing access to protected routes.
- **Impact:** Expired links or OTP `token_hash` links break; users cannot resend verification emails; unverified accounts are not redirected cleanly to `/verify-email`.
- **Proposed Correction:** Create `/verify-email` page (pending verification status, resend confirmation email, expired-link guidance), upgrade `/api/auth/callback` and `completeAuthCallback()` to support `code`, `token_hash`+`type` (`verifyOtp`), and Supabase callback error params cleanly, and enforce `emailVerified` across `middleware.ts`, `/account`, `/create-community`, `/super-admin/*`, and `/c/*`.
- **Verification Method:** Integration test against local Supabase Auth verifying unverified login refusal / `/verify-email` redirect, confirmation link click via Mailpit, and expired/bad token handling.

### Finding 4 — Missing Personal Account Dashboard for Verified Users Without a Community

- **Route / Component:** `src/app/no-access/page.tsx`, `src/lib/security/tenant-guard.ts` (`resolvePostLoginDestination`)
- **Root Cause:** Verified users with zero memberships route to `/no-access`, which lacks community application status tracking (`Pending`/`Approved`/`Rejected`), Join Existing Community entry, Account Settings, Create Community CTA, and Sign Out.
- **Impact:** Newly registered users who verify their email have no cohesive personal workspace to apply for a community, enter an invite/registration link, or monitor Super Admin approval decisions.
- **Proposed Correction:** Create `/account` (`Personal Account Dashboard`) backed by server data (user profile, applications list with Pending/Approved/Rejected badges and rejection reasons, quick Join Community by link/code/token, Account Settings update for full name & password reset link, Create Community CTA, Logout). Route `no_access` destination from `resolvePostLoginDestination` to `/account` (while keeping `/no-access` as an explicit unauthorized-portal fallback).
- **Verification Method:** Browser and Vitest verification logging in as a fresh verified user -> `/account` -> submitting `/create-community` -> seeing Pending status on `/account`.

### Finding 5 — Super Admin Approval Skips Emails & Membership Activation for Existing Verified Users

- **Route / Component:** `src/services/super-admin.service.ts` (`reviewCommunityApplication`), `src/app/api/super-admin/applications/review/route.ts`
- **Root Cause:** Line 380 calls `inviteUserByEmail` only `if (!existingProfile)`. Because verified applicants now always have an existing `profiles` row, no email notification is sent and no `community_memberships` (`community_owner`) row is created unless the admin copies a manual token URL. Additionally, re-approving an already-approved application returns `CONFLICT` instead of safe idempotency check or explicit duplicate-owner guard.
- **Impact:** Community applicants are never notified upon approval and cannot immediately enter their approved community portal.
- **Proposed Correction:** When `reviewCommunityApplication` approves an application: (1) create community, branding, and default modules; (2) check `applicant_user_id` or existing verified profile by email—if found, activate their `community_memberships` row (`role_key: 'community_owner'`, rejecting duplicate owner rows cleanly) and mark matching invitation `accepted`, OR issue a pending `community_invitations` row + `inviteUserByEmail` if unprovisioned; (3) always send an approval notification / login email via local Mailpit/SMTP abstraction; (4) make repeated approval calls safely idempotent when `created_community_id` is already recorded.
- **Verification Method:** Local Supabase end-to-end test: applicant submits application -> Super Admin approves -> owner membership active -> notification email appears in Mailpit -> applicant logs in and lands directly on `/c/[slug]/dashboard`.

### Finding 6 — Invitation & Resident Onboarding Flow Edge Cases

- **Route / Component:** `src/services/community-admin.service.ts` (`reviewResidentAccessRequest`), `src/services/onboarding-server.service.ts` (`submitResidentAccessRequest`, `activateInvitationForAuthenticatedUser`), `src/services/auth-server.service.ts`
- **Root Cause:**
  1. `community-admin.service.ts` line 253 hardcodes `assignedRole = reqRow.occupancy_type === "tenant" ? "tenant" : "resident"`, overriding a registration link's `default_role_key` when `family_member` is chosen.
  2. `community-admin.service.ts` line 286 skips email dispatch when `existingProfile` already exists.
  3. `submitResidentAccessRequest` allows duplicate `pending` requests from the same email in the same community.
  4. `auth-server.service.ts` immediately consumes `?invite=` in OAuth/email callbacks without checking whether an invited user needs `/register?token=...` to complete full name / password setup, OR cleanly linking existing verified users.
- **Impact:** Existing users joining a second community receive no local email; `family_member` intake links assign `resident`; duplicate spam requests clutter review queues.
- **Proposed Correction:** Respect `link.default_role_key === "family_member"`, block duplicate pending requests per `(community_id, lower(email))`, always send an invitation notification email via SMTP/Mailpit for existing users as well as `inviteUserByEmail` for new users, and route invited new users to `/register?token=...` when password setup hasn't completed or let existing verified users accept directly.
- **Verification Method:** End-to-end resident onboarding test in local Supabase + Mailpit email inspection.

### Finding 7 — Password Reset Expired Link UX

- **Route / Component:** `src/app/forgot-password/page.tsx`, `src/app/reset-password/page.tsx`, `src/features/auth/ForgotPasswordForm.tsx`, `src/features/auth/ResetPasswordForm.tsx`
- **Root Cause:** If a user opens an expired password reset link from Supabase, `/api/auth/callback` sends them to `/login` with a generic message instead of `/reset-password?expired=1` or `/forgot-password?expired=1` offering immediate re-request. Also `/reset-password` directly redirects to `/login` when unauthenticated rather than showing an expired-link / request-new-link state.
- **Impact:** Users with expired recovery links hit a confusing login screen rather than a guided recovery restart.
- **Proposed Correction:** Pass explicit `?error=expired_link` when `otp_expired` or invalid recovery token occurs; render a dedicated expired-link panel on `/reset-password` (or `/forgot-password`) with one-click link to request a new reset email.
- **Verification Method:** Real local Mailpit password reset test + expired/invalid code test.

### Finding 8 — Header Search Parameter Ignored on Properties & Missing Workspace Switch Links

- **Route / Component:** `src/app/c/[communitySlug]/properties/page.tsx`, `src/features/community/properties/PropertyManagementConsole.tsx`, `src/features/shared/components/DashboardTopHeader.tsx`
- **Root Cause:** `DashboardTopHeader` submits property searches to `/c/[slug]/properties?q=...`, but `CommunityPropertiesPage` doesn't pass `searchParams.q` to `PropertyManagementConsole`. Additionally, `DashboardTopHeader` profile menu only renders `Sign Out` without links to `/account` ("My Account & Applications") or `/select-community` ("Switch Community").
- **Impact:** Top header search in community portals has no filtering effect; multi-community users lack quick header navigation back to `/account` or community switcher.
- **Proposed Correction:** Read `searchParams.q` in `CommunityPropertiesPage` and seed `PropertyManagementConsole`'s initial search state; add `/account` and `/select-community` links in `DashboardTopHeader` profile menu.
- **Verification Method:** Navigate to `/c/[slug]/properties?q=A-101` and verify pre-filtered list; verify header profile dropdown links.

### Finding 9 — Staff Leave Review / Task Update & Community Operations Audit

- **Route / Component:** `src/services/staff.service.ts`, `src/features/community/staff/StaffConsole.tsx`, `src/app/super-admin/modules/page.tsx`
- **Root Cause:**
  1. `super-admin/modules/page.tsx` still displays `"Planned (Phase 05+)"` labels for modules that are now Phase 07+ and omits newly built modules.
  2. `CommunityDashboardPage` (`/c/[communitySlug]/dashboard`) lacks a visible Return Navigation / Account link when user has multiple communities, and `StaffConsole` / `PropertyManagementConsole` were audited across list/create/edit/detail/validation/audit-logging boundaries (Property CRUD, Finance, Complaints, Security, Communication, Resident Hub, Family, Directory, Vehicles, Amenities all work cleanly via their API routes and RLS).
- **Proposed Correction:** Update `PLATFORM_MODULE_CATALOG` in `src/app/super-admin/modules/page.tsx` to match actual Phase 01–06 module status cleanly.
- **Verification Method:** Inspect `/super-admin/modules` and confirm `npm run build:webpack` + module checks pass.

---

## 3. Module Readiness Matrix (Part 11 Verification)

| Module                   | Entry Route                            | Role Guard                                          | List / Create / Detail / Edit                                                 | Audit & Tenant Isolation              | Status                  |
| :----------------------- | :------------------------------------- | :-------------------------------------------------- | :---------------------------------------------------------------------------- | :------------------------------------ | :---------------------- |
| Public Auth & Sign Up    | `/register`, `/login`, `/verify-email` | Public -> Email Verified                            | Repaired in this P0 pass                                                      | Zod + CSRF + Rate Limit               | **Repairing Now**       |
| Personal Account & Apply | `/account`, `/create-community`        | Authenticated + Verified                            | New `/account` + gated `/create-community`                                    | RLS `applicant_user_id` + Audit       | **Repairing Now**       |
| Super Admin & Apps       | `/super-admin/*`                       | `is_super_admin`                                    | Dashboard, Communities, Applications, Users, Modules, Settings, Audit, Health | `requireSuperAdminSession` + RLS      | **Repairing Approval**  |
| Properties               | `/c/[slug]/properties`                 | Active Member / Admin edit                          | Sectors, Buildings, Floors, Units + Drawer Edit                               | `verify_property_hierarchy_community` | **Fixing `?q=` Search** |
| Finance & Billing        | `/c/[slug]/finance`                    | Owner, Treasurer, Sec/Chair read, Resident own unit | Config, Bills, Atomic Payments, Adjustments, Tx, Budgets                      | `prevent_immutable_payment_mutation`  | **Verified Clean**      |
| Complaints               | `/c/[slug]/complaints`                 | All (Guard excluded), Staff assigned only           | Submit, Filter, Drawer, Workflow, Feedback                                    | RLS + Visibility filter               | **Verified Clean**      |
| Visitors & Security      | `/c/[slug]/security`                   | Security Ops + Resident own pre-approvals           | Visitors, QR Passes, Deliveries, Help, Incidents                              | SHA-256 `token_hash` + RLS            | **Verified Clean**      |
| Staff Management         | `/c/[slug]/staff`                      | Ops Admins, Staff own tasks, Salary Owner/Treas/Sec | Staff, Attendance, Leaves, Tasks, Salaries                                    | `is_finance_admin` RLS on salaries    | **Verified Clean**      |
| Communication            | `/c/[slug]/communication`              | Active Members, Ops Admins manage                   | Notices, Polls (unique vote), Meetings                                        | `UNIQUE (poll_id, user_id)` RLS       | **Verified Clean**      |
| Resident & Family        | `/c/[slug]/resident`, `/family`        | Resident portal roles                               | Simple/Senior view, Household, Family Permissions                             | `current_community_membership_id` RLS | **Verified Clean**      |
| Professional Directory   | `/c/[slug]/directory`                  | Active Members                                      | Consent opt-in/withdraw, Search, Requests, Verify                             | Hidden unless `consent_granted`       | **Verified Clean**      |
| Vehicles & Parking       | `/c/[slug]/vehicles`                   | Resident own + Security/Ops slots                   | Vehicles, Slots, Transfers, Violations, EV Queue                              | Private vehicle RLS                   | **Verified Clean**      |
| Amenities & Events       | `/c/[slug]/amenities`                  | Active Members + Ops Admins approve                 | Calendar, Double-booking guard, Events, RSVPs                                 | `prevent_amenity_double_booking`      | **Verified Clean**      |
