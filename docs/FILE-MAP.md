# KshetraPal OS — File Map

> Maintained alongside structural changes. Reflects Phase 06 state.

## Root & Tooling

- `.env.example`, `.gitignore`, `.dockerignore`, `Dockerfile`, `.prettierrc`, `.prettierignore`, `eslint.config.mjs`, `next.config.ts`, `package.json`, `postcss.config.mjs`, `tsconfig.json`, `vitest.config.mts`, `README.md`, `CONTRIBUTING.md`, `SECURITY.md`.
- `.github/`: `ISSUE_TEMPLATE/{bug_report,feature_request}.md`, `PULL_REQUEST_TEMPLATE.md`.
- `scripts/`: `seed-local-super-admin.ts`, `sync-local-env.ts`.

## Governance & Agent Customizations

- `.agents/rules/`: `project-standards.md`, `security-rules.md`, `coding-rules.md`.
- `.agents/skills/`: 9 KshetraPal skills (`project-architect`, `prompt-direction`, `secure-multitenant-saas`, `nextjs-supabase`, `database-engineering`, `premium-saas-ui`, `dependency-graph`, `code-quality-testing`, `deployment-safety`).

## Documentation (`docs/`)

- `PRODUCT-OVERVIEW.md`, `ARCHITECTURE.md`, `DATABASE-STRATEGY.md`, `AUTHENTICATION-FLOW.md`, `MULTI-TENANCY.md`, `SECURITY.md`, `UI-UX-DESIGN-SYSTEM.md`, `FILE-MAP.md`, `DEVELOPMENT-ROADMAP.md`, `DEPENDENCY-GRAPH.md`, `LOCAL-DEVELOPMENT.md`, `DOCKER.md`, `PROPERTY-HIERARCHY.md`, `FINANCE-MANAGEMENT.md`, `COMPLAINT-MANAGEMENT.md`, `VISITOR-SECURITY.md`, `STAFF-MANAGEMENT.md`, `COMMUNICATION.md`, `RESIDENT-PORTAL.md`.
- `docs/audits/`: `WORKFLOW-AUDIT.md`, `WORKFLOW-DEPENDENCY-GRAPH.md`, `BROKEN-WORKFLOWS.md`.
- `docs/references/`: `AGENCYOS-DASHBOARD-RESEARCH.md`, `NGX-ADMIN-RESEARCH.md`, `DASHBOARD-DESIGN-DECISIONS.md`.

## Database (`supabase/`)

- `supabase/config.toml`: Local Supabase CLI stack config (API, Postgres, Studio, Inbucket email inbox, Auth, Storage).
- `supabase/migrations/202612150001_identity_and_tenancy_foundation.sql`: Core identity, 12-role RBAC, communities, branding, applications, access requests, invitations, memberships, audit logs, and RLS policies.
- `supabase/migrations/202612150002_seed_roles_and_permissions.sql`: Idempotent seed for the 12 roles and baseline permissions.
- `supabase/migrations/202612150003_phase03_onboarding_and_platform_settings.sql`: Phase 03 platform settings, application rejection/community link columns, and expanded resident property/household/consent fields.
- `supabase/migrations/202612150004_phase04_community_governance_and_property_hierarchy.sql`: Phase 04 community governance columns, `community_modules`, and flexible `property_sectors` / `property_buildings` / `property_floors` / `properties` schema with cross-tenant trigger.
- `supabase/migrations/202612160001_phase05_finance_and_complaints.sql`: Phase 05 billing configs, maintenance bills, immutable payments (`prevent_immutable_payment_mutation` + `record_bill_payment_atomic` RPC), financial adjustments/transactions/budgets, and complaints/updates tables + RLS helpers.
- `supabase/migrations/202612160002_phase05_security_staff_communication.sql`: Phase 05 visitors, cryptographic QR guest passes, deliveries, domestic help, security incidents, staff/attendance/leaves/tasks/salaries, notices/polls/meetings, and operational permissions.
- `supabase/migrations/202612160003_phase05_qualify_rls_policies.sql`: Explicitly qualified community ID subqueries across Phase 05 RLS policies.
- `supabase/migrations/202612160004_phase06_resident_network_vehicles_amenities_events.sql`: Phase 06 resident households, family permissions, consent-based professional network, vehicles/parking/EV charging, amenities with advisory-lock double-booking prevention, community events, and permissions.
- `supabase/migrations/202612160005_p0_auth_community_application_ownership.sql`: P0 applicant ownership column, RLS, duplicate-pending application prevention, and duplicate access-request guard.
- `supabase/seed.sql`: Safe idempotent local system configuration and permission reference seed.
- `supabase/seed/README.md`: Seed policy note.

## Application Source (`src/`)

- `src/proxy.ts`: Next.js 16 request proxy for Supabase session refresh and protected route redirects.
- `src/app/`:
  - Public routes: `page.tsx` (`/`), `about/page.tsx`, `features/page.tsx`, `solutions/page.tsx`, `contact/page.tsx`, `privacy/page.tsx`, `terms/page.tsx`.
  - Auth, account & onboarding routes: `login/page.tsx`, `register/page.tsx`, `verify-email/page.tsx`, `auth/confirm/page.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`, `account/page.tsx`, `create-community/page.tsx`.
  - Protected routes: `super-admin/{dashboard,communities,communities/[communityId],applications,users,modules,settings,audit-logs,health}/page.tsx`, `super-admin/loading.tsx`, `c/[communitySlug]/layout.tsx`, `c/[communitySlug]/{dashboard,properties,finance,complaints,security,staff,communication,resident,family,directory,vehicles,amenities,marketplace,safety,documents,settings}/page.tsx`, `c/[communitySlug]/loading.tsx`, `select-community/page.tsx`, `pending-access/page.tsx`, `no-access/page.tsx`.
  - Route Handlers: `api/auth/{callback,logout,register,resend-verification,session-route}/route.ts`, `api/account/profile/route.ts`, `api/onboarding/*`, `api/super-admin/{applications/review,communities/lifecycle,communities/[communityId],modules,settings}/route.ts`, `api/c/[communitySlug]/{registration-links,access-requests/review,properties/*,finance,complaints,security,security/advanced,staff,staff/passport,communication,household,directory,vehicles,vehicles/ev,amenities,marketplace,safety,documents,settings,ai}/route.ts`, `api/contact/route.ts`.
- `src/features/`:
  - `shared/components/`: `DashboardShell.tsx`, `DashboardSidebar.tsx`, `DashboardTopHeader.tsx`, `StatCard.tsx`, `EmptyState.tsx`, `SlideOverDrawer.tsx`, `ConfirmReasonDialog.tsx`.
  - `marketing/`: `HeroSection.tsx`, `PlatformOverviewSections.tsx`, `SecurityAndCtaSections.tsx`, `ContactForm.tsx`.
  - `auth/`: `LoginShowcasePanel.tsx`, `LoginFormPanel.tsx`, `CreateAccountForm.tsx`, `VerifyEmailPanel.tsx`, `AuthConfirmClient.tsx`, `GoogleIcon.tsx`, `AuthCardShell.tsx`, `ForgotPasswordForm.tsx`, `ResetPasswordForm.tsx`.
  - `account/`: `AccountDashboardConsole.tsx`.
  - `onboarding/`: `CreateCommunityForm.tsx`, `ResidentAccessForm.tsx`, `ActivateInvitationForm.tsx`.
  - `super-admin/`: `SuperAdminShell.tsx`, `analytics/{BarChartCard,ActiveRatioCard}.tsx`, `communities/{CommunityDirectoryTable,CommunityDetailEditor}.tsx`, `applications/ApplicationsConsole.tsx`, `settings/PlatformSettingsEditor.tsx`.
  - `community/`: `CommunityOnboardingConsole.tsx`, `shared/communityApi.ts`, `properties/{PropertyManagementConsole,PropertyHierarchyTree,PropertyStructureForms}.tsx`, `finance/FinanceConsole.tsx`, `complaints/ComplaintsConsole.tsx`, `security/{SecurityGateConsole,GateOfflineSyncPanel}.tsx`, `staff/{StaffConsole,StaffPassportPanel}.tsx`, `communication/CommunicationConsole.tsx`, `resident/{ResidentHubConsole,FamilyPrivacyConsole}.tsx`, `directory/ProfessionalDirectoryConsole.tsx`, `vehicles/{VehiclesParkingConsole,EvAdvancedPanel}.tsx`, `amenities/AmenitiesEventsConsole.tsx`, `marketplace/{marketplaceConfig,MarketplaceListingCard,CreateListingDrawer,ListingDetailDrawer,MarketplaceActivityPanels,MarketplaceConsole}.tsx`, `safety/SafetyConsole.tsx`, `documents/DocumentsAssetsConsole.tsx`, `settings/SettingsGovernanceConsole.tsx`.
- `src/components/`:
  - `ui/`: `Alert.tsx`, `Badge.tsx`, `Button.tsx`, `Card.tsx`, `Input.tsx`, `Select.tsx`, `Skeleton.tsx`, `Textarea.tsx`.
  - `layout/`: `AppShell.tsx`, `SiteHeader.tsx`, `SiteFooter.tsx`.
  - `shared/`: `BrandMark.tsx`, `LogoutButton.tsx`.
- `src/hooks/`: `useLoginForm.ts`, `useForgotPasswordForm.ts`, `useResetPasswordForm.ts`, `useCreateCommunityForm.ts`, `useResidentAccessForm.ts`, `useContactForm.ts`.
- `src/services/`: `auth-client.service.ts`, `auth-server.service.ts`, `account.service.ts`, `onboarding-server.service.ts`, `tenant.service.ts`, `super-admin.service.ts`, `super-admin-directory.service.ts`, `community-admin.service.ts`, `property.service.ts`, `finance.service.ts`, `complaints.service.ts`, `security-gate.service.ts`, `security-gate-advanced.service.ts`, `staff.service.ts`, `staff-passport.service.ts`, `communication.service.ts`, `resident-context.helper.ts`, `resident-household.service.ts`, `professional-directory.service.ts`, `vehicles-parking.service.ts`, `ev-charging-advanced.service.ts`, `amenities-events.service.ts`, `marketplace.service.ts`, `marketplace-interactions.service.ts`, `marketplace-rentals.service.ts`, `safety-sos.service.ts`, `documents-assets.service.ts`, `settings-ai-analytics.service.ts`.
- `src/schemas/`: `common.ts`, `env.ts`, `auth.ts`, `super-admin.ts`, `properties.ts`, `finance.ts`, `operations.ts`, `resident-experience.ts`, `marketplace.ts`, `phase08-10.ts`.
- `src/types/`: `result.ts`, `tenant.ts`, `auth.ts`, `governance.ts`, `properties.ts`, `operations.ts`, `resident-experience.ts`, `marketplace.ts`, `phase08-10.ts`.
- `src/lib/`: `email/transactional.ts`, `ai/local-adapter.ts`, `supabase/{client,server,middleware,admin}.ts`, `security/{redirect,tenant-guard,community-permissions,marketplace-guards,phase08-10-guards,upload-validation,rate-limit,csrf}.ts`, `integrations/providers.ts`, `utils/{cn,http,money}.ts`.
- `src/config/`: `env.ts`, `site.ts`, `theme.ts`, `navigation.ts`.

## Tests (`tests/`)

- `tests/security.test.ts`, `tests/auth-and-tenancy.test.ts`, `tests/security-negative.test.ts`, `tests/p0-auth-onboarding-e2e.test.ts`, `tests/phase04-governance-and-properties.test.ts`, `tests/phase05-operations-and-security.test.ts`, `tests/phase06-resident-network-and-security.test.ts`, `tests/phase07-marketplace-and-ux.test.ts`, `tests/phase08-10-enterprise-and-security.test.ts`.
