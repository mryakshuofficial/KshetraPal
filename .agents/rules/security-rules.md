---
description: Mandatory multi-tenant security, Supabase RLS, auth, input validation, and secret protection rules for KshetraPal OS.
---

# KshetraPal OS — Security Rules

- **Multi-Tenant Isolation**:
  - Every database operation on tenant-owned data must respect verified tenant context (`tenant_id`).
  - Never trust client-provided `tenant_id`, `org_id`, or `role` values in payloads, query parameters, or custom headers.
  - Derive tenant context and membership roles strictly on the server from the authenticated session (`supabase.auth.getUser()`) + database membership verification.
- **Database & RLS**:
  - No direct database access that bypasses authorization.
  - Enable Row Level Security (RLS) on every `public` table at creation time with explicit `SELECT`, `INSERT`, `UPDATE`, `DELETE` policies.
  - Keep `SUPABASE_SERVICE_ROLE_KEY` strictly server-only; never expose it in client bundles or `NEXT_PUBLIC_*` variables.
- **Authentication & Privileges**:
  - No public signup for privileged roles (`super_admin`, `platform_admin`, `community_admin` elevation); privileged access requires verified provisioning or invitation workflows.
  - Validate all redirect targets against safe relative paths to prevent open redirects.
- **Input Validation & OWASP**:
  - Validate all untrusted inputs (forms, Route Handler bodies, query params, webhooks, file uploads) with Zod schemas before processing.
  - Prevent XSS (avoid `dangerouslySetInnerHTML`), CSRF, SSRF, and SQL injection.
  - Enforce rate limiting on authentication, invitation, upload, and sensitive mutation endpoints.
- **Audit Logging & Uploads**:
  - Log security-sensitive events (auth, role changes, tenant config updates, membership actions) with actor, tenant, action, target, and timestamp.
  - Validate file uploads by MIME magic bytes and size limits, store in private tenant-scoped paths, and serve via short-lived signed URLs.
- **Secrets Hygiene**:
  - No hardcoded secrets, API keys, passwords, or private keys anywhere in code, tests, docs, or `.env.example`.
  - Ensure `.env`, `.env.local`, `.env.*.local`, certificates, and key files remain ignored by Git.
