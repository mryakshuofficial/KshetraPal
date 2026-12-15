# KshetraPal OS — Authentication Flow

## 1. Authentication Architecture

KshetraPal OS uses **Supabase Auth** integrated with **Next.js App Router** via `@supabase/ssr` cookie-based sessions.

## 2. Session Lifecycle

1. **Request Interception (`src/proxy.ts` -> `src/lib/supabase/middleware.ts`)**:
   - Reads incoming auth cookies from the Next.js request.
   - Refreshes expiring access tokens via `supabase.auth.getUser()` when Supabase credentials are configured.
   - Propagates refreshed `Set-Cookie` headers to both the downstream Server Component request and the HTTP response.
2. **Server Verification (`src/lib/supabase/server.ts`)**:
   - Server Components, Route Handlers, and Server Actions call `await supabase.auth.getUser()` (which validates the JWT with Supabase Auth), never trusting `getSession()` alone for authorization.
3. **Client Interactions (`src/lib/supabase/client.ts`)**:
   - Uses `createBrowserClient` strictly for interactive sign-in, sign-out, MFA prompts, or RLS-protected client subscriptions.

## 3. Privileged Role Protection

- **No Public Admin Signup**: Public registration flows may only create standard user identities or redeem an explicit verified invitation.
- **No Self-Assigned Privileges**: Roles (`platform_admin`, `tenant_admin`, `moderator`, `member`) are persisted in server-controlled membership tables and enforced via RLS + server guards.
- **Safe Redirects**: Post-login `next` / `redirectTo` parameters must be validated against an allowlisted relative path pattern (starting with `/` and never `//` or external URLs) to prevent open redirects.

## 4. Auth Error Handling & Rate Limiting

- Return generic authentication failure messages (avoid user enumeration).
- Apply strict rate limiting on login, OTP/magic-link requests, password resets, and invitation acceptances.
- Emit audit log events on sign-in, sign-out, MFA changes, and role updates.
