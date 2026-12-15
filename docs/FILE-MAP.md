# KshetraPal OS — File Map

> Maintained alongside structural changes. Reflects Phase 02 state.

## Root & Tooling

- `.env.example`, `.gitignore`, `.prettierrc`, `.prettierignore`, `eslint.config.mjs`, `next.config.ts`, `package.json`, `postcss.config.mjs`, `tsconfig.json`, `vitest.config.mts`.

## Governance & Agent Customizations

- `.agents/rules/`: `project-standards.md`, `security-rules.md`, `coding-rules.md`.
- `.agents/skills/`: 9 KshetraPal skills (`project-architect`, `prompt-direction`, `secure-multitenant-saas`, `nextjs-supabase`, `database-engineering`, `premium-saas-ui`, `dependency-graph`, `code-quality-testing`, `deployment-safety`).

## Documentation (`docs/`)

- `PRODUCT-OVERVIEW.md`, `ARCHITECTURE.md`, `DATABASE-STRATEGY.md`, `AUTHENTICATION-FLOW.md`, `MULTI-TENANCY.md`, `SECURITY.md`, `UI-UX-DESIGN-SYSTEM.md`, `FILE-MAP.md`, `DEVELOPMENT-ROADMAP.md`, `DEPENDENCY-GRAPH.md`.

## Database (`supabase/`)

- `supabase/migrations/202612150001_identity_and_tenancy_foundation.sql`: Core identity, 12-role RBAC, communities, branding, applications, access requests, invitations, memberships, audit logs, and RLS policies.
- `supabase/migrations/202612150002_seed_roles_and_permissions.sql`: Idempotent seed for the 12 roles and baseline permissions.
- `supabase/seed/README.md`: Seed policy placeholder.

## Application Source (`src/`)

- `src/proxy.ts`: Next.js 16 request proxy for Supabase session refresh and protected route redirects.
- `src/app/`:
  - Public routes: `page.tsx` (`/`), `about/page.tsx`, `features/page.tsx`, `solutions/page.tsx`, `contact/page.tsx`, `privacy/page.tsx`, `terms/page.tsx`.
  - Auth & onboarding routes: `login/page.tsx`, `register/page.tsx`, `forgot-password/page.tsx`, `reset-password/page.tsx`, `create-community/page.tsx`.
  - Protected routes: `super-admin/dashboard/page.tsx`, `c/[communitySlug]/layout.tsx`, `c/[communitySlug]/dashboard/page.tsx`, `c/[communitySlug]/loading.tsx`, `select-community/page.tsx`, `pending-access/page.tsx`, `no-access/page.tsx`.
  - Route Handlers: `api/auth/callback/route.ts`, `api/auth/logout/route.ts`, `api/auth/session-route/route.ts`, `api/onboarding/community/route.ts`, `api/onboarding/access-request/route.ts`, `api/onboarding/activate/route.ts`, `api/contact/route.ts`.
- `src/features/`:
  - `marketing/`: `HeroSection.tsx`, `PlatformOverviewSections.tsx`, `SecurityAndCtaSections.tsx`, `ContactForm.tsx`.
  - `auth/`: `LoginShowcasePanel.tsx`, `LoginFormPanel.tsx`, `GoogleIcon.tsx`, `AuthCardShell.tsx`, `ForgotPasswordForm.tsx`, `ResetPasswordForm.tsx`.
  - `onboarding/`: `CreateCommunityForm.tsx`, `ResidentAccessForm.tsx`, `ActivateInvitationForm.tsx`.
- `src/components/`:
  - `ui/`: `Alert.tsx`, `Badge.tsx`, `Button.tsx`, `Card.tsx`, `Input.tsx`, `Select.tsx`, `Skeleton.tsx`, `Textarea.tsx`.
  - `layout/`: `AppShell.tsx`, `SiteHeader.tsx`, `SiteFooter.tsx`.
  - `shared/`: `BrandMark.tsx`, `LogoutButton.tsx`.
- `src/hooks/`: `useLoginForm.ts`, `useForgotPasswordForm.ts`, `useResetPasswordForm.ts`, `useCreateCommunityForm.ts`, `useResidentAccessForm.ts`, `useContactForm.ts`.
- `src/services/`: `auth-client.service.ts`, `auth-server.service.ts`, `onboarding-server.service.ts`, `tenant.service.ts`.
- `src/schemas/`: `common.ts`, `env.ts`, `auth.ts`.
- `src/types/`: `result.ts`, `tenant.ts`, `auth.ts`.
- `src/lib/`: `supabase/{client,server,middleware,admin}.ts`, `security/{redirect,tenant-guard,rate-limit,csrf}.ts`, `utils/cn.ts`.
- `src/config/`: `env.ts`, `site.ts`, `theme.ts`.

## Tests (`tests/`)

- `tests/security.test.ts`, `tests/auth-and-tenancy.test.ts`.
