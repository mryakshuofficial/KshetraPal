# KshetraPal OS — Dependency Graph

> Tracks module layering and circular-dependency verification across `src/`.

## 1. Intended Layer Graph

```mermaid
flowchart TD
  App["src/app/*"] --> Features["src/features/*"]
  App --> Layout["src/components/layout/*"]
  App --> Shared["src/components/shared/*"]
  App --> UI["src/components/ui/*"]
  App --> Services["src/services/*"]
  Features --> UI
  Features --> Shared
  Features --> Hooks["src/hooks/*"]
  Features --> Services
  Features --> Schemas["src/schemas/*"]
  Layout --> UI
  Layout --> Shared
  Layout --> Config["src/config/*"]
  Shared --> UI
  Shared --> Config
  UI --> Utils["src/lib/utils/*"]
  Hooks --> Services
  Hooks --> Schemas
  Hooks --> Types["src/types/*"]
  Services --> Supabase["src/lib/supabase/*"]
  Services --> Security["src/lib/security/*"]
  Services --> Schemas
  Services --> Types
  Supabase --> Config
  Security --> Schemas
  Security --> Types
  Config --> Schemas
```

## 2. Boundary Rules

- `src/lib/*`, `src/schemas/*`, `src/types/*`, and `src/config/*` must never import from `src/app/*`, `src/components/*`, `src/features/*`, or `src/services/*`.
- `src/components/ui/*` must remain purely presentational and tenant-agnostic.
- Circular dependencies between any two files are forbidden.

## 3. Verification Status

- Tooling: Verified via `npm run deps:check` (`dpdm --no-warning --no-tree --exit-code circular:1 src/app/page.tsx src/app/layout.tsx src/proxy.ts`).
- Result: 14/14 modules analyzed, 0 circular dependencies detected.
