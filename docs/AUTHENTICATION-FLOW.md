# KshetraPal OS — Authentication Flow

## 1. Authentication Architecture

KshetraPal OS uses **Supabase Auth** (Email/Password + Google OAuth) integrated with **Next.js App Router** via `@supabase/ssr` cookie-based sessions.

## 2. Session Lifecycle

1. **Request Interception (`src/proxy.ts` -> `src/lib/supabase/middleware.ts`)**:
   - Refreshes auth tokens via `supabase.auth.getUser()` when Supabase credentials are configured.
   - Redirects unauthenticated requests on protected prefixes (`/super-admin`, `/c/`, `/select-community`, `/pending-access`, `/no-access`, `/reset-password`) to `/login?next=...`.
2. **Email / Password Sign-In (`/login`)**:
   - Validates credentials with `loginSchema` (Zod) + `signInWithEmailPassword()`, then queries `/api/auth/session-route` so the server determines the authoritative redirect destination.
3. **Google OAuth Flow (`/login` & `/register?token=...`)**:
   - Initiated via `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: "/api/auth/callback" } })`.
   - `/api/auth/callback` exchanges the PKCE `code` via `exchangeCodeForSession()`, verifies `email_confirmed_at` / verified email, optionally validates & activates an email-matched invitation (`?invite=...`), and computes post-login routing server-side.
   - If Supabase or Google OAuth provider configuration is absent, the UI surfaces a clear setup-required message and never fakes sign-in success.
4. **Password Reset (`/forgot-password` -> `/api/auth/callback?next=/reset-password` -> `/reset-password`)**:
   - Requests recovery email via `resetPasswordForEmail()`, exchanges callback code securely, and updates password via `supabase.auth.updateUser({ password })` using `resetPasswordSchema`.
5. **Secure Logout (`/api/auth/logout`)**:
   - Validates same-origin CSRF header and calls `supabase.auth.signOut()`, redirecting (`303`) to `/login`.

## 3. Post-Login Routing Matrix (Server-Authoritative)

- `is_super_admin === true` -> `/super-admin/dashboard`
- Exactly 1 `active` community membership -> `/c/[communitySlug]/dashboard`
- Multiple `active` community memberships -> `/select-community`
- Only `pending` memberships -> `/pending-access`
- No active/pending memberships -> `/no-access`

## 4. Controlled Registration & Invitations

- Unrestricted public resident signup is disabled (`/register` enforces registration link codes or invitation tokens).
- Public community applications (`/create-community`) insert strictly into `community_creation_requests` with `status = 'pending'`.
- Invitation activation verifies token hash, non-expired `expires_at`, `status = 'pending'`, and exact email match—reusing existing user auth identities across multiple communities.
