---
description: KshetraPal OS project standards, architecture boundaries, documentation discipline, and file organization.
---

# KshetraPal OS — Project Standards

- **Brand & Product**: KshetraPal OS ("The Operating System for Modern Communities") is a modular, multi-tenant, white-label Community Management SaaS.
- **Approved Stack**: Next.js App Router, TypeScript (strict mode), Supabase PostgreSQL, Supabase Auth, Supabase SSR (`@supabase/ssr`), Tailwind CSS, Zod, React Hook Form, Lucide Icons, npm package manager, future Cloudflare deployment.
- **Directory Boundaries**:
  - `src/app/`: App Router pages, layouts, metadata, and Route Handlers only (keep thin).
  - `src/components/ui/`: Reusable, tenant-agnostic UI primitives.
  - `src/components/layout/`: Application shells, navigation frames, headers.
  - `src/components/shared/`: Cross-feature reusable UI widgets.
  - `src/features/`: Domain-specific feature modules.
  - `src/services/`: Business logic and server-side data orchestration.
  - `src/schemas/`: Zod validation schemas shared across boundaries.
  - `src/types/`: Shared TypeScript interfaces, types, and DTOs.
  - `src/hooks/`: Custom React hooks (client state/UI orchestration).
  - `src/lib/supabase/`: Supabase browser, server, middleware, and admin clients.
  - `src/lib/security/`: Auth guards, tenant context resolution, validation helpers, rate limiting, audit helpers.
  - `src/lib/utils/`: Pure, stateless utility functions.
  - `src/config/`: App configuration, environment parsing, and design/theme tokens.
  - `supabase/migrations/` & `supabase/seed/`: Sequential SQL migrations and idempotent dev seeds.
  - `tests/`: Automated unit and integration tests.
  - `docs/`: Living architecture, security, tenancy, and roadmap documentation.
- **Documentation Discipline**: Update `docs/FILE-MAP.md` and `docs/DEPENDENCY-GRAPH.md` when adding or moving structural modules. Keep `docs/SECURITY.md` and `.env.example` accurate.
- **Execution Guardrails**: Do not invent unrequested production features, bypass security checks, or fabricate passing build/test outputs.
