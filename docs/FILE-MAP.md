# KshetraPal OS — File Map

> Maintained alongside structural changes. Reflects Phase 02 state.

## Root & Tooling

- `.env.example`, `.gitignore`, `.dockerignore`, `Dockerfile`, `.prettierrc`, `.prettierignore`, `eslint.config.mjs`, `next.config.ts`, `package.json`, `postcss.config.mjs`, `tsconfig.json`, `vitest.config.mts`.
- `scripts/`: `seed-local-super-admin.ts`, `sync-local-env.ts`.

## Governance & Agent Customizations

- `.agents/rules/`: `project-standards.md`, `security-rules.md`, `coding-rules.md`.
- `.agents/skills/`: 9 KshetraPal skills (`project-architect`, `prompt-direction`, `secure-multitenant-saas`, `nextjs-supabase`, `database-engineering`, `premium-saas-ui`, `dependency-graph`, `code-quality-testing`, `deployment-safety`).

## Documentation (`docs/`)

- `PRODUCT-OVERVIEW.md`, `ARCHITECTURE.md`, `DATABASE-STRATEGY.md`, `AUTHENTICATION-FLOW.md`, `MULTI-TENANCY.md`, `SECURITY.md`, `UI-UX-DESIGN-SYSTEM.md`, `FILE-MAP.md`, `DEVELOPMENT-ROADMAP.md`, `DEPENDENCY-GRAPH.md`, `LOCAL-DEVELOPMENT.md`, `DOCKER.md`, `PROPERTY-HIERARCHY.md`.
- `docs/references/`: `AGENCYOS-DASHBOARD-RESEARCH.md`, `NGX-ADMIN-RESEARCH.md`, `DASHBOARD-DESIGN-DECISIONS.md`.

## Database (`supabase/`)

- `supabase/config.toml`: Local Supabase CLI stack config (API, Postgres, Studio, Inbucket email inbox, Auth, Storage).
- `supabase/migrations/202612150001_identity_and_tenancy_foundation.sql`: Core identity, 12-role RBAC, communities, branding, applications, access requests, invitations, memberships, audit logs, and RLS policies.
- `supabase/migrations/202612150002_seed_roles_and_permissions.sql`: Idempotent seed for the 12 roles and baseline permissions.
- `supabase/migrations/202612150003_phase03_onboarding_and_platform_settings.sql`: Phase 03 platform settings, application rejection/community link columns, and expanded resident property/household/consent fields.
- `supabase/migrations/202612150004_phase04_community_governance_and_property_hierarchy.sql`: Phase 04 community governance columns, `community_modules`, and flexible `property_sectors` / `property_buildings` / `property_floors` / `properties` schema with cross-tenant trigger.
- `supabase/seed.sql`: Safe idempotent local system configuration and permission reference seed.
- `supabase/seed/README.md`: Seed policy note.

## Application Source (`src/`)

- `src/proxy.ts`: Next.js 16 request proxy for Supabase session refresh and protected route redirects.
- `src/app/`:
  - Public routes: `page.tsx` (`/`), `about/page.tsx`, `features/page.tsx`, `solutions/page.tsx`, `contact/page.tsx`, `privacy/page.tsx`, `terms/page.tsx`.
  - Auth & onboarding routes: `login/page.tsx`, `register/page.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`, `create-community/page.tsx`.
  - Protected routes: `super-admin/{dashboard,communities,communities/[communityId],applications,users,modules,settings,audit-logs,health}/page.tsx`, `super-admin/loading.tsx`, `c/[communitySlug]/layout.tsx`, `c/[communitySlug]/dashboard/page.tsx`, `c/[communitySlug]/properties/page.tsx`, `c/[communitySlug]/loading.tsx`, `select-community/page.tsx`, `pending-access/page.tsx`, `no-access/page.tsx`.
  - Route Handlers: `api/auth/*`, `api/onboarding/*`, `api/super-admin/{applications/review,communities/lifecycle,communities/[communityId],modules,settings}/route.ts`, `api/c/[communitySlug]/{registration-links,access-requests/review,properties/*}/route.ts`, `api/contact/route.ts`.
- `src/features/`:
  - `shared/components/`: `DashboardShell.tsx`, `DashboardSidebar.tsx`, `DashboardTopHeader.tsx`, `StatCard.tsx`, `EmptyState.tsx`, `SlideOverDrawer.tsx`, `ConfirmReasonDialog.tsx`.
  - `marketing/`: `HeroSection.tsx`, `PlatformOverviewSections.tsx`, `SecurityAndCtaSections.tsx`, `ContactForm.tsx`.
  - `auth/`: `LoginShowcasePanel.tsx`, `LoginFormPanel.tsx`, `GoogleIcon.tsx`, `AuthCardShell.tsx`, `ForgotPasswordForm.tsx`, `ResetPasswordForm.tsx`.
  - `onboarding/`: `CreateCommunityForm.tsx`, `ResidentAccessForm.tsx`, `ActivateInvitationForm.tsx`.
  - `super-admin/`: `SuperAdminShell.tsx`, `analytics/{BarChartCard,ActiveRatioCard}.tsx`, `communities/{CommunityDirectoryTable,CommunityDetailEditor}.tsx`, `applications/ApplicationsConsole.tsx`, `settings/PlatformSettingsEditor.tsx`.
  - `community/`: `CommunityOnboardingConsole.tsx`, `properties/{PropertyManagementConsole,PropertyHierarchyTree,PropertyStructureForms}.tsx`.
- `src/components/`:
  - `ui/`: `Alert.tsx`, `Badge.tsx`, `Button.tsx`, `Card.tsx`, `Input.tsx`, `Select.tsx`, `Skeleton.tsx`, `Textarea.tsx`.
  - `layout/`: `AppShell.tsx`, `SiteHeader.tsx`, `SiteFooter.tsx`.
  - `shared/`: `BrandMark.tsx`, `LogoutButton.tsx`.
- `src/hooks/`: `useLoginForm.ts`, `useForgotPasswordForm.ts`, `useResetPasswordForm.ts`, `useCreateCommunityForm.ts`, `useResidentAccessForm.ts`, `useContactForm.ts`.
- `src/services/`: `auth-client.service.ts`, `auth-server.service.ts`, `onboarding-server.service.ts`, `tenant.service.ts`, `super-admin.service.ts`, `super-admin-directory.service.ts`, `community-admin.service.ts`, `property.service.ts`.
- `src/schemas/`: `common.ts`, `env.ts`, `auth.ts`, `super-admin.ts`, `properties.ts`.
- `src/types/`: `result.ts`, `tenant.ts`, `auth.ts`, `governance.ts`, `properties.ts`.
- `src/lib/`: `supabase/{client,server,middleware,admin}.ts`, `security/{redirect,tenant-guard,rate-limit,csrf}.ts`, `utils/{cn,http}.ts`.
- `src/config/`: `env.ts`, `site.ts`, `theme.ts`, `navigation.ts`.

## Tests (`tests/`)

- `tests/security.test.ts`, `tests/auth-and-tenancy.test.ts`, `tests/security-negative.test.ts`, `tests/phase04-governance-and-properties.test.ts`.
