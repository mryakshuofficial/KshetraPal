# KshetraPal OS — System Architecture

## 1. Architectural Style

KshetraPal OS follows a **modular monolith** built on **Next.js App Router** with strict unidirectional layering and **Supabase PostgreSQL + RLS** as the system of record.

```text
Browser / Client UI (React, Tailwind, RHF, Zod)
        │
        ▼  HTTPS / Cookies
Next.js Proxy (src/proxy.ts) + Server Components + Route Handlers (/api/*)
        │
        ▼  @supabase/ssr + Verified User JWT
Service & Security Layer (src/services/, src/lib/security/)
        │
        ▼  Parameterized Queries + RLS Enforcement
Supabase PostgreSQL + Supabase Auth + Private Storage
```

## 2. Layer Responsibilities

- **`src/app/`**: Public marketing routes (`/`, `/about`, `/features`, `/solutions`, `/contact`, `/privacy`, `/terms`), auth/onboarding routes (`/login`, `/register`, `/forgot-password`, `/reset-password`, `/create-community`), protected portals (`/super-admin/dashboard`, `/c/[communitySlug]/dashboard`, `/select-community`, `/pending-access`, `/no-access`), and Route Handlers (`/api/auth/*`, `/api/onboarding/*`, `/api/contact`).
- **`src/features/`**: Domain-grouped UI modules (`marketing/`, `auth/`, `onboarding/`).
- **`src/components/`**: `ui/` primitives, `layout/` shells, `shared/` widgets (`BrandMark`, `LogoutButton`).
- **`src/hooks/`**: Client form hooks (`useLoginForm`, `useForgotPasswordForm`, `useResetPasswordForm`, `useCreateCommunityForm`, `useResidentAccessForm`, `useContactForm`).
- **`src/schemas/`**: Zod validation schemas shared across forms and Route Handlers.
- **`src/types/`**: Shared TypeScript contracts (`auth.ts`, `tenant.ts`, `result.ts`).
- **`src/services/`**: Separated client auth (`auth-client.service.ts`), server auth callback (`auth-server.service.ts`), onboarding (`onboarding-server.service.ts`), and tenant resolution (`tenant.service.ts`).
- **`src/lib/`**: `supabase/` clients, `security/` guards (`tenant-guard.ts`, `redirect.ts`, `csrf.ts`, `rate-limit.ts`), and `utils/cn.ts`.
- **`src/config/`**: `env.ts`, `site.ts`, and `theme.ts`.

## 3. Dependency Direction

```text
app -> features -> components -> hooks / schemas / types / config
app / features / hooks -> services -> lib -> schemas / types / config
```

Browser-imported modules (`src/features/`, `src/hooks/`, `src/services/auth-client.service.ts`) never import `next/headers`, `src/lib/supabase/server.ts`, or `src/lib/supabase/admin.ts`.
