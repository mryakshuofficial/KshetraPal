# KshetraPal OS — End-to-End Workflow Dependency Graph

```mermaid
flowchart TD
  PublicHome["/ Public Site & Header"] --> Register["/register (Account Sign Up)"]
  PublicHome --> Login["/login (Email/Password or Google OAuth)"]
  Register -->|Email SignUp| VerifyPending["/verify-email (Pending + Resend)"]
  VerifyPending -->|Click Email Link| Callback["GET /api/auth/callback (PKCE code / OTP token_hash)"]
  Login -->|Forgot Password| Forgot["/forgot-password"]
  Forgot -->|Recovery Email| Callback
  Callback -->|type=recovery| ResetPass["/reset-password"]
  Callback -->|Verified Email| SessionRoute["Server Destination Resolver"]
  Login -->|Verified Credentials| SessionRoute

  SessionRoute -->|is_super_admin| SuperAdmin["/super-admin/dashboard"]
  SessionRoute -->|1 Active Community| CommunityDash["/c/[slug]/dashboard"]
  SessionRoute -->|2+ Active Communities| Selector["/select-community"]
  SessionRoute -->|Pending Membership| PendingAccess["/pending-access"]
  SessionRoute -->|0 Memberships| AccountDash["/account (Personal Dashboard)"]
  SessionRoute -->|Unverified Email| VerifyPending

  AccountDash --> CreateComm["/create-community (Auth + Verified Required)"]
  CreateComm -->|POST /api/onboarding/community| PendingApp["Pending Application + Email Receipt"]
  PendingApp --> SuperAdminApps["/super-admin/applications"]
  SuperAdminApps -->|Approve (Idempotent)| Provisioned["Community + Branding + Owner Membership + Email"]
  Provisioned --> CommunityDash

  CommunityDash -->|Admin Creates Intake Link| RegLink["/register?code=..."]
  RegLink -->|Resident Submits Unit & Household| ReviewQueue["Community Admin Review Queue"]
  ReviewQueue -->|Approve| InviteSent["Hashed Invitation + Email"]
  InviteSent -->|/register?token=... or /api/auth/callback?invite=...| Activated["Active Resident Membership -> /c/[slug]/resident"]
```

## Critical Routing & Guard Dependencies

1. **`src/lib/supabase/middleware.ts`**: Refreshes cookies via `supabase.auth.getUser()`; enforces authentication on `/super-admin/*`, `/c/*`, `/select-community`, `/pending-access`, `/no-access`, `/account`, `/create-community`, `/reset-password`; redirects authenticated but email-unverified sessions on verified routes to `/verify-email`.
2. **`src/services/tenant.service.ts` (`getServerSessionSnapshot`)**: Authoritative server session reader; resolves `emailVerified`, profile status, active memberships, and computes `PostLoginDestination` (`super_admin` | `community` | `select_community` | `pending_access` | `account`).
3. **`src/services/auth-server.service.ts` (`completeAuthCallback`)**: Unified PKCE `code` + OTP `token_hash` verifier + expired-link error classifier + invitation link handler.
4. **`src/lib/email/mailer.ts`**: Local Mailpit SMTP / configured transactional SMTP abstraction so community approval, resident approval, and confirmation flows deliver verifiable local emails.
