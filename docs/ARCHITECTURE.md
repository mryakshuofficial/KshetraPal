# KshetraPal OS — System Architecture

## 1. Architectural Style

KshetraPal OS follows a **modular monolith** built on **Next.js App Router** with strict unidirectional layering and **Supabase PostgreSQL + RLS** as the system of record.

```text
Browser / Client UI (React, Tailwind, RHF, Zod)
        │
        ▼  HTTPS / Cookies
Next.js App Router (Middleware/Proxy -> Server Components / Route Handlers / Server Actions)
        │
        ▼  @supabase/ssr + Verified User JWT
Service & Security Layer (src/services/, src/lib/security/)
        │
        ▼  Parameterized Queries + RLS Enforcement
Supabase PostgreSQL + Supabase Auth + Private Storage
```

## 2. Layer Responsibilities

- **`src/app/`**: Routing, layouts, metadata, and thin HTTP/action entrypoints. Delegates business operations to `src/services/` and `src/features/`.
- **`src/features/`**: Self-contained domain modules added incrementally in later phases.
- **`src/components/`**:
  - `ui/`: Reusable low-level UI primitives.
  - `layout/`: Page shells, headers, navigation frames.
  - `shared/`: Cross-feature presentation components.
- **`src/hooks/`**: Client-side state and form orchestration hooks.
- **`src/schemas/`**: Zod schemas as the single source of truth for runtime validation and inferred DTO types.
- **`src/types/`**: Shared TypeScript domain contracts and result envelopes.
- **`src/services/`**: Domain use-cases, authorization enforcement, and Supabase queries.
- **`src/lib/`**:
  - `supabase/`: Browser, Server, Middleware, and strictly server-only Admin clients.
  - `security/`: Tenant context guards, RBAC checks, input sanitizers, rate-limit/audit interfaces.
  - `utils/`: Pure, stateless helpers (e.g., `cn` class merging).
- **`src/config/`**: Environment validation (`env.ts`), site metadata, and design/theme token definitions.

## 3. Dependency Direction

Imports flow strictly downward:

```text
app -> features -> components -> hooks / schemas / types / config
app / features / hooks -> services -> lib -> schemas / types / config
```

Presentation components must never import database clients or contain authorization/business rules.

## 4. Cloudflare Readiness

- Keep request-time logic compatible with Web Standard APIs where possible.
- Isolate Node-specific code away from Edge middleware (`src/lib/supabase/middleware.ts`).
- Avoid filesystem writes at runtime; treat Supabase Storage as the sole blob store.
