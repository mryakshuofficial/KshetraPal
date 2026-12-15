# KshetraPal Security Implementation Reference

## RLS Policy Checklist

- Every tenant-owned table includes `tenant_id uuid NOT NULL REFERENCES tenants(id)`.
- Every table enables RLS immediately in the same migration that creates it.
- Separate `SELECT`, `INSERT`, `UPDATE`, and `DELETE` policies; avoid overly broad `FOR ALL` unless conditions are identical.
- `INSERT` and `UPDATE` policies must include `WITH CHECK` verifying both `tenant_id` membership and role permission.
- Helper functions used in RLS (e.g., `auth.uid()` membership checks) must be `STABLE`, `SECURITY INVOKER` by default, or tightly scoped `SECURITY DEFINER` with `SET search_path = public, pg_temp`.

## Cross-Tenant Access Test Cases

Before shipping any endpoint or server action:

1. Unauthenticated request returns `401`.
2. Authenticated user in Tenant A requesting Tenant B resource ID returns `403` or `404` (never leaks existence via timing/error detail where sensitive).
3. Standard member attempting admin mutation returns `403`.
4. Tampered `tenant_id` in request body is ignored or rejected by Zod/server context.

## Storage Bucket Rules

- Private buckets by default for community documents/uploads.
- Object key pattern: `<tenant_id>/<feature>/<uuid>-<sanitized-filename>`.
- Enforce size limit and allowlisted MIME types (`image/png`, `image/jpeg`, `image/webp`, `application/pdf`, etc.) before generating signed upload URLs.
