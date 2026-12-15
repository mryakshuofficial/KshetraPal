---
name: nextjs-supabase
description: >-
  Implements Next.js App Router integrations with Supabase Auth and Supabase SSR.
  Use when building server/browser Supabase clients, middleware session refresh,
  Server Components, Route Handlers, or Server Actions.
---

# Next.js App Router + Supabase SSR

Use this skill for all Next.js App Router and `@supabase/ssr` integration work in KshetraPal OS.

## Client Boundaries

1. **Browser Client (`src/lib/supabase/client.ts`)**:
   - Created with `createBrowserClient` using `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`.
   - Use only in Client Components for UI-triggered auth flows or realtime subscriptions permitted by RLS.
2. **Server Client (`src/lib/supabase/server.ts`)**:
   - Created with `createServerClient` using Next.js `cookies()` from `next/headers`.
   - Use in Server Components, Server Actions, and Route Handlers.
3. **Middleware / Proxy Session Refresh (`src/lib/supabase/middleware.ts`)**:
   - Refreshes auth tokens on matching routes and forwards updated cookies on both request and response.
   - Always call `await supabase.auth.getUser()` on the server to validate JWTs—never rely on `getSession()` for authorization.
4. **Admin Client (`src/lib/supabase/admin.ts`)**:
   - Uses `SUPABASE_SERVICE_ROLE_KEY`; strictly server-only (`import "server-only"` when installed/configured) and restricted to explicit system tasks (webhooks, background provisioning). Never import in client-reachable modules.

## App Router Rules

- Validate route/form inputs with Zod before calling Supabase.
- Return typed `{ data, error }` or discriminated result objects from services; never leak raw Postgres errors to clients.
- Keep `src/app/` files thin: delegate domain work to `src/services/` and `src/features/`.
