# KshetraPal OS — Dependency Graph

> Tracks module layering and circular-dependency verification across `src/`.

## 1. Layer Graph

```mermaid
flowchart TD
  App["src/app/* (Pages & API Routes)"] --> Features["src/features/*"]
  App --> Layout["src/components/layout/*"]
  App --> Shared["src/components/shared/*"]
  App --> ServicesServer["src/services/*-server.service.ts / tenant.service.ts"]
  Features --> UI["src/components/ui/*"]
  Features --> Hooks["src/hooks/*"]
  Features --> Schemas["src/schemas/*"]
  Hooks --> AuthClient["src/services/auth-client.service.ts"]
  Hooks --> Schemas
  Layout --> Shared
  Layout --> UI
  Layout --> Config["src/config/*"]
  ServicesServer --> Supabase["src/lib/supabase/*"]
  ServicesServer --> Security["src/lib/security/*"]
  ServicesServer --> Schemas
  ServicesServer --> Types["src/types/*"]
  AuthClient --> SupabaseClient["src/lib/supabase/client.ts"]
  AuthClient --> SecurityRedirect["src/lib/security/redirect.ts"]
  UI --> Utils["src/lib/utils/cn.ts"]
  Security --> Schemas
  Security --> Types
  Config --> Schemas
  Config --> Types
```

## 2. Boundary Rules

- `src/services/auth-client.service.ts` and `src/hooks/*` must never import `next/headers`, `src/lib/supabase/server.ts`, or `src/lib/supabase/admin.ts`.
- `src/lib/*`, `src/schemas/*`, `src/types/*`, and `src/config/*` must never import from `src/app/*`, `src/components/*`, `src/features/*`, or `src/services/*`.
- Circular dependencies between any two files are forbidden.

## 3. Verification Status

- Tooling: Verified via `npm run deps:check` (`dpdm --no-warning --no-tree --exit-code circular:1`).
- Coverage: Scans `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/login/page.tsx`, `src/app/register/page.tsx`, `src/app/verify-email/page.tsx`, `src/app/auth/confirm/page.tsx`, `src/app/account/page.tsx`, `src/app/create-community/page.tsx`, `src/app/super-admin/{dashboard,communities,applications}/page.tsx`, `src/app/c/[communitySlug]/{layout,dashboard,properties,finance,complaints,security,staff,communication,resident,family,directory,vehicles,amenities,marketplace,safety,documents,settings}/page.tsx`, and `src/proxy.ts`.
