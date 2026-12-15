---
name: secure-multitenant-saas
description: >-
  Enforces multi-tenant security, Supabase RLS, server-side authorization, OWASP controls,
  input validation, audit logging, rate limiting, and safe file handling in KshetraPal OS.
  Use whenever implementing auth, database access, APIs, uploads, or tenant-scoped features.
---

# KshetraPal Secure Multi-Tenant SaaS

Apply these mandatory security controls to every server boundary, query, mutation, and storage operation.

## Non-Negotiable Security Controls

1. **Multi-Tenant Isolation & Cross-Tenant Access Prevention**:
   - Never trust client-provided `tenant_id`, `organization_id`, or `role` values in request bodies, query params, or headers.
   - Derive the active tenant and user role strictly from verified server-side auth session + database membership lookup.
   - Scope every query, mutation, cache key, and storage path by verified `tenant_id`.
2. **Supabase RLS (Defense in Depth)**:
   - Enable Row Level Security (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY`) on every table in `public`.
   - Enforce `FORCE ROW LEVEL SECURITY` where appropriate and default-deny all policies.
   - Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser or `NEXT_PUBLIC_*` variables.
3. **Server-Side Authorization**:
   - Enforce RBAC/permission checks in every Route Handler, Server Action, and Service layer—never rely on UI hiding or client guards alone.
   - Block public signup for privileged roles (`super_admin`, `platform_admin`, `tenant_admin` elevation); require verified invitation/provisioning flows.
4. **Secure Authentication**:
   - Use `@supabase/ssr` with `supabase.auth.getUser()` (never trust unverified `getSession()` alone on the server).
   - Protect cookies (`HttpOnly`, `Secure` in production, `SameSite=Lax`) and invalidate stale sessions on privilege changes.
5. **Input Validation**:
   - Validate all untrusted inputs (body, params, searchParams, headers, webhook payloads, file metadata) with strict Zod schemas before use.
6. **Secret Management**:
   - Keep all secrets in server-only environment variables; fail fast if required runtime secrets are missing.
   - Never commit `.env`, `.env.local`, keys, or sample real tokens.
7. **OWASP Security Practices**:
   - Prevent XSS (no unsafe `dangerouslySetInnerHTML`), CSRF (Origin/Host checks + SameSite cookies), SSRF (allowlist external URLs), SQLi (parameterized Supabase/SQL only), and open redirects (validate relative redirect paths).
   - Enforce security headers (`CSP`, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options` / `frame-ancestors`).
8. **Audit Logging**:
   - Record security-relevant actions (auth events, role changes, tenant settings updates, member invites/removals, exports) in an append-only audit trail with `actor_id`, `tenant_id`, `action`, `target`, and timestamp.
9. **Safe File Uploads**:
   - Validate MIME type via magic bytes (not extension alone), enforce strict size limits, sanitize filenames, store in private tenant-prefixed buckets, and serve via short-lived signed URLs.
10. **Rate Limiting**:
    - Apply rate limits at edge/API boundaries for auth endpoints, invitations, password resets, file uploads, and mutation-heavy routes.

## Verification Reference

Read [rls-and-owasp.md](./references/rls-and-owasp.md) when designing RLS policies, storage buckets, or API security reviews.
