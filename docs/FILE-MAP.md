# KshetraPal OS — File Map

> Updated during foundation setup. Maintained alongside structural changes.

## Root Files

- `.env.example`: Environment variable placeholders (zero real credentials).
- `.gitignore`: Excludes dependencies, build artifacts, `.env*`, keys, and local caches.
- `.prettierrc` / `.prettierignore`: Formatting configuration.
- `eslint.config.mjs`: ESLint flat configuration for Next.js + TypeScript.
- `next.config.ts`: Next.js configuration with security headers and strict settings.
- `package.json`: Scripts and dependencies (`next`, `react`, `@supabase/*`, `zod`, `react-hook-form`, `lucide-react`).
- `tsconfig.json`: Strict TypeScript configuration with `@/*` path alias.

## Governance & Agent Customizations

- `.agents/rules/project-standards.md`: Architectural, stack, and workspace rules.
- `.agents/rules/security-rules.md`: Non-negotiable multi-tenant and OWASP security rules.
- `.agents/rules/coding-rules.md`: Strict TypeScript, separation of concerns, and file-size rules.
- `.agents/skills/*/SKILL.md`: Nine focused KshetraPal workspace skills.

## Documentation (`docs/`)

- `PRODUCT-OVERVIEW.md`, `ARCHITECTURE.md`, `DATABASE-STRATEGY.md`, `AUTHENTICATION-FLOW.md`, `MULTI-TENANCY.md`, `SECURITY.md`, `UI-UX-DESIGN-SYSTEM.md`, `FILE-MAP.md`, `DEVELOPMENT-ROADMAP.md`, `DEPENDENCY-GRAPH.md`.

## Application Source (`src/`)

- `src/app/`: App Router root layout, global tokens CSS, and foundation landing page.
- `src/proxy.ts`: Next.js 16 request proxy refreshing Supabase auth cookies when configured.
- `src/components/ui/`: Reusable UI primitives (`Button`, `Badge`, `Card`).
- `src/components/layout/`: Layout shells (`AppShell`, `SiteHeader`, `SiteFooter`).
- `src/components/shared/`: Brand identity (`BrandMark`) and cross-feature widgets.
- `src/config/`: Environment validation (`env.ts`), site config (`site.ts`), design tokens (`theme.ts`).
- `src/features/`: Reserved for domain modules (empty scaffold).
- `src/hooks/`: Reserved for client hooks (empty scaffold).
- `src/lib/supabase/`: Browser, server, proxy session, and server-only admin Supabase helpers.
- `src/lib/security/`: Redirect validation and tenant/role guard scaffolding.
- `src/lib/utils/`: Class name utility (`cn.ts`).
- `src/schemas/`: Common Zod validation primitives (`common.ts`, `env.ts`).
- `src/services/`: Reserved for domain services (empty scaffold).
- `src/types/`: Shared TypeScript types (`tenant.ts`, `result.ts`).

## Database, Tests & Static Assets

- `supabase/migrations/`: Reserved for sequential SQL migrations.
- `supabase/seed/`: Reserved for idempotent non-PII dev seeds.
- `vitest.config.mts`: Vitest unit-test configuration with `@/*` path alias resolution.
- `tests/`: Automated unit and integration tests (`tests/security.test.ts`).
- `public/`: Static public assets.
