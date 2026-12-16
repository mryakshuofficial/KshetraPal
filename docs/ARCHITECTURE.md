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

- **`src/app/`**: Public marketing routes, auth/account routes (`/login`, `/register`, `/verify-email`, `/auth/confirm`, `/forgot-password`, `/reset-password`, `/account`, `/create-community`), Super Admin console (`/super-admin/*`), community portals (`/c/[communitySlug]/dashboard`, `/properties`, `/finance`, `/complaints`, `/security`, `/staff`, `/communication`, `/resident`, `/family`, `/directory`, `/vehicles`, `/amenities`, `/marketplace`), and Route Handlers (`/api/*`).
- **`src/features/`**: Domain-grouped UI modules (`marketing/`, `auth/`, `account/`, `onboarding/`, `super-admin/`, `community/{properties,finance,complaints,security,staff,communication,resident,directory,vehicles,amenities,marketplace,shared}/`, and shared dashboard chrome `shared/components/`).
- **`src/components/`**: `ui/` primitives, `layout/` shells, `shared/` widgets (`BrandMark`, `LogoutButton`).
- **`src/hooks/`**: Client form hooks (`useLoginForm`, `useForgotPasswordForm`, `useResetPasswordForm`, `useCreateCommunityForm`, `useResidentAccessForm`, `useContactForm`).
- **`src/schemas/`**: Zod validation schemas shared across forms and Route Handlers (`common.ts`, `env.ts`, `auth.ts`, `super-admin.ts`, `properties.ts`, `finance.ts`, `operations.ts`, `resident-experience.ts`, `marketplace.ts`).
- **`src/types/`**: Shared TypeScript contracts (`auth.ts`, `tenant.ts`, `result.ts`, `governance.ts`, `properties.ts`, `operations.ts`, `resident-experience.ts`, `marketplace.ts`).
- **`src/services/`**: Separated client auth (`auth-client.service.ts`), server auth/onboarding/tenant resolution, Super Admin governance, property hierarchy, Phase 05 operations, Phase 06 resident/network/vehicle/amenity services, and Phase 07 Marketplace services (`marketplace.service.ts`, `marketplace-interactions.service.ts`, `marketplace-rentals.service.ts`).
- **`src/lib/`**: `supabase/` clients, `security/` guards (`tenant-guard.ts`, `community-permissions.ts`, `marketplace-guards.ts`, `upload-validation.ts`, `redirect.ts`, `csrf.ts`, `rate-limit.ts`), `integrations/providers.ts` (payment/notification/QR/masked-calling abstractions), and `utils/` (`cn.ts`, `http.ts`, `money.ts`).
- **`src/config/`**: `env.ts`, `site.ts`, and `theme.ts`.

## 3. Dependency Direction

```text
app -> features -> components -> hooks / schemas / types / config
app / features / hooks -> services -> lib -> schemas / types / config
```

Browser-imported modules (`src/features/`, `src/hooks/`, `src/services/auth-client.service.ts`) never import `next/headers`, `src/lib/supabase/server.ts`, or `src/lib/supabase/admin.ts`.
