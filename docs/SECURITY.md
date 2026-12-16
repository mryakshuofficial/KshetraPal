# KshetraPal OS — Security Architecture & Controls

Security is enforced across database, server, and edge layers—never via frontend checks alone.

## 1. Multi-Tenant Isolation & Cross-Tenant Prevention

- Client-provided `community_id`, `tenant_id`, or `role` values are never trusted for authorization.
- `getServerSessionSnapshot()` and `resolveAuthorizedCommunityPortal()` derive identity via `supabase.auth.getUser()` and verify active `community_memberships` on the server.
- Every tenant-owned table enforces PostgreSQL Row Level Security (`ENABLE ROW LEVEL SECURITY`) with `is_super_admin()`, `is_active_community_member(community_id)`, and `is_community_admin(community_id)` helper functions (`SET search_path = public, pg_temp`).

## 2. Privilege Escalation & Onboarding Protections

- **No Public Admin Signup**: `/create-community` submits `pending` rows into `community_creation_requests`; `/register` requires a valid admin-generated registration code or invitation token.
- **Database Guard Trigger**: `trg_profiles_guard_privileges` blocks non-`service_role` modifications to `profiles.is_super_admin` and `profiles.status`.
- **SQL Role Constraints**: `community_memberships` and `community_invitations` enforce `CHECK (role_key <> 'super_admin')`; `community_registration_links` restricts default roles to `resident`, `tenant`, or `family_member`.
- **Cross-Tenant Property Integrity**: `trg_properties_verify_community` and `property.service.ts` verify that `sector_id`, `building_id`, `floor_id`, `owner_membership_id`, and `tenant_membership_id` all belong strictly to the active `community_id`.
- **Governance Safety**: Communities cannot be permanently deleted through ordinary dashboard actions; suspension requires confirmation, a reason, and writes an audit event.
- **Invitation Controls**: Tokens are stored as SHA-256 hashes (`token_hash`), checked for `status = 'pending'` and `expires_at > now()`, and activated only when the authenticated, email-verified user matches the invitation email.

## 3. Authentication, CSRF, Rate Limiting & OWASP Controls

- **PKCE OAuth & Recovery**: `/api/auth/callback` exchanges authorization codes server-side, verifies confirmed email status, sanitizes `next` redirects via `sanitizeRedirectPath()`, and never grants privileged roles from Google login alone.
- **CSRF Defense**: State-changing Route Handlers (`/api/auth/logout`, `/api/onboarding/*`, `/api/contact`) validate same-origin headers via `verifySameOrigin()`.
- **Rate Limiting**: Auth, onboarding, invitation activation, and contact Route Handlers apply `checkRateLimit()` (designed for Cloudflare KV / Durable Objects backing in production).
- **Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` are configured in `next.config.ts`.
- **Secrets & Logging Hygiene**: `SUPABASE_SERVICE_ROLE_KEY` is strictly server-only; `recordSecurityAuditLog()` never logs credentials or raw secrets.
