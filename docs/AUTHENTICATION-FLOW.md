# KshetraPal OS — Authentication Flow

## 1. Authentication Architecture

KshetraPal OS uses **Supabase Auth** (Email/Password + Google OAuth) integrated with **Next.js App Router** via `@supabase/ssr` cookie-based sessions.

## 2. Session Lifecycle

1. **Request Interception (`src/proxy.ts` -> `src/lib/supabase/middleware.ts`)**:
   - Refreshes auth tokens via `supabase.auth.getUser()` when Supabase credentials are configured.
   - Redirects unauthenticated requests on protected prefixes (`/super-admin`, `/c/`, `/select-community`, `/pending-access`, `/no-access`, `/account`, `/create-community`, `/reset-password`) to `/login?next=...`.
   - Redirects authenticated but email-unverified sessions on protected routes (except `/reset-password`) to `/verify-email`.
2. **Public Sign-Up & Email Verification (`/register` -> `POST /api/auth/register` -> `/verify-email` -> `/api/auth/callback` & `/auth/confirm`)**:
   - Validates full name, strong password, password confirmation, and terms acceptance with `registerAccountSchema` (Zod) + same-origin CSRF + rate limiting.
   - Dispatches Supabase email confirmation and holds unverified sessions on `/verify-email` (supporting verification resend and expired-link recovery).
3. **Email / Password Sign-In (`/login`)**:
   - Validates credentials with `loginSchema` (Zod) + `signInWithEmailPassword()`, rejects unverified emails cleanly, then queries `/api/auth/session-route` so the server determines the authoritative redirect destination.
4. **Google OAuth Flow (`/login`, `/register`, `/register?token=...`)**:
   - Initiated via `supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: "/api/auth/callback" } })`.
   - `/api/auth/callback` exchanges PKCE `code` or verifies `token_hash` via `verifyOtp()`, verifies `email_confirmed_at` / verified email, optionally validates & activates an email-matched OAuth invitation (`?invite=...&source=oauth`), and computes post-login routing server-side.
   - Server-initiated invite/notification links also route via `/auth/confirm`, establishing SSR session cookies cleanly before continuing to `/register?token=...`, `/reset-password`, or `/api/auth/session-route`.
   - In local development (`supabase/config.toml` has `[auth.external.google].enabled = false`), the UI surfaces an explicit setup-required message and never fakes sign-in success.
5. **Password Reset (`/forgot-password` -> `/api/auth/callback?next=/reset-password` or `/auth/confirm?next=/reset-password` -> `/reset-password`)**:
   - Requests recovery email via `resetPasswordForEmail()`, exchanges callback code cleanly (or surfaces `/reset-password?error=expired` for expired tokens), and updates password via `supabase.auth.updateUser({ password })` using `resetPasswordSchema`.
6. **Secure Logout (`/api/auth/logout`)**:
   - Validates same-origin CSRF header and calls `supabase.auth.signOut()`, redirecting (`303`) to `/login`.

## 3. Post-Login Routing Matrix (Server-Authoritative)

- `is_super_admin === true` -> `/super-admin/dashboard`
- Exactly 1 `active` community membership:
  - `resident` / `tenant` / `family_member` -> `/c/[communitySlug]/resident`
  - All other active community roles (`community_owner`, committee, guard, staff, etc.) -> `/c/[communitySlug]/dashboard`
- Multiple `active` community memberships -> `/select-community`
- Only `pending` memberships -> `/pending-access`
- Any suspended/revoked membership (and zero active/pending memberships) -> `/no-access`
- Verified user with 0 memberships -> `/account`

## 4. Controlled Registration, Community Applications & Invitations

- Unrestricted public resident signup into communities is disabled (`/register?code=...` requires a community registration code and `/register?token=...` requires a valid email-matched invitation token; plain `/register` creates a general verified account only).
- Community applications (`/create-community` -> `POST /api/onboarding/community`) require an authenticated, email-verified user linked strictly via `applicant_user_id` and insert into `community_creation_requests` with `status = 'pending'`.
- Invitation activation verifies SHA-256 token hash, non-expired `expires_at`, `status = 'pending'`, and exact email match—reusing existing user auth identities across multiple communities and updating passwords via the active SSR session (`updateUser`).
