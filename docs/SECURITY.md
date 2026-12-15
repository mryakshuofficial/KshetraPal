# KshetraPal OS — Security Architecture & Controls

Security is built into the KshetraPal OS foundation as a non-negotiable baseline across authentication, multi-tenant isolation, database access, API boundaries, and operations.

## 1. Multi-Tenant Isolation & Cross-Tenant Prevention

- **Zero Trust in Client Inputs**: Client-provided `tenant_id`, `organization_id`, or `role` values are never trusted for authorization.
- **Server-Verified Tenant Context**: Every tenant operation resolves `TenantContext` (`userId`, `tenantId`, `role`) on the server via `supabase.auth.getUser()` and database membership checks.
- **Defense in Depth**: Both application services (`.eq('tenant_id', ctx.tenantId)`) and PostgreSQL RLS policies enforce tenant boundaries.

## 2. Supabase Row Level Security (RLS)

- Every table in `public` enables RLS at creation time.
- Default-deny posture with granular `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies.
- `INSERT` / `UPDATE` policies require explicit `WITH CHECK` predicates verifying active tenant membership and role.
- `SUPABASE_SERVICE_ROLE_KEY` is restricted exclusively to server-only system workflows and is never exposed via `NEXT_PUBLIC_*` or client bundles.

## 3. Server-Side Authorization & Authentication

- Always verify identity via `supabase.auth.getUser()` on the server.
- Enforce role/permission guards in every Route Handler, Server Action, and Service method.
- **No Public Admin Signup**: Privileged roles cannot be self-registered; they require controlled invitation or server-side provisioning.
- Validate post-auth redirects to safe relative paths only (prevent open redirects).

## 4. Input Validation & OWASP Controls

- **Zod Validation**: All untrusted inputs (forms, JSON payloads, query params, route params, headers, webhooks) are parsed with strict Zod schemas before use.
- **XSS Prevention**: Rely on React's default escaping; forbid raw HTML injection (`dangerouslySetInnerHTML`) unless strictly sanitized with an audited policy.
- **CSRF & Origin Protection**: Use `SameSite=Lax` + `HttpOnly` + `Secure` cookies and verify `Origin`/`Host` headers on state-changing requests.
- **SQL Injection**: Use parameterized queries exclusively; never interpolate user input into raw SQL.
- **SSRF Protection**: Any future outbound webhook or URL fetcher must allowlist schemes (`https:`) and block private/loopback/metadata IP ranges.
- **Security Headers**: Configure `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin`, `X-Frame-Options: DENY` (or `frame-ancestors 'none'`), and `Permissions-Policy` in `next.config.ts`.

## 5. Secret Management

- Store all secrets in environment variables excluded from Git (`.env`, `.env.local`, `.env.*.local`).
- Provide placeholders only in `.env.example`.
- Never commit private keys, certificates, or real/test API tokens.

## 6. Audit Logging

- Maintain an append-only `audit_logs` design in future schema phases capturing `actor_id`, `tenant_id`, `action`, `resource_type`, `resource_id`, `metadata`, `ip_hash`, and `created_at` for:
  - Authentication and session events
  - Role grants/revocations and membership changes
  - Tenant branding/domain/security setting updates
  - Privileged data exports or deletions

## 7. Safe File Uploads

- Validate MIME types using magic-byte inspection (not filename extension alone) and enforce strict byte-size caps.
- Sanitize filenames and generate UUID object keys under `<tenant_id>/<feature>/<uuid>-<safe_name>`.
- Store community files in private buckets and issue short-lived signed URLs after server authorization.

## 8. Rate Limiting

- Protect authentication, invitation, password reset, upload, and mutation endpoints with rate limiting at Cloudflare/edge and application boundaries.
