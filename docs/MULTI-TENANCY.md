# KshetraPal OS — Multi-Tenancy Model

## 1. Tenancy Strategy

KshetraPal OS uses a **Shared Database, Shared Schema with Row Level Security (RLS)** model (`tenant_id` discriminator on every tenant-owned table). This provides strong PostgreSQL-enforced isolation while supporting white-label communities, rapid feature rollouts, and efficient resource utilization.

## 2. Tenant Resolution & Context Trust Boundary

1. **Resolution Signals (Routing Hint Only)**:
   - Future custom domains (`community.example.com`), subdomains (`acme.kshetrapal.app`), or workspace slugs (`/c/[slug]`) identify _which_ tenant the user intends to access.
2. **Authorization (Trust Boundary)**:
   - A routing hint is **never** proof of access.
   - Every authenticated request must verify on the server that `auth.uid()` holds an active `tenant_membership` record for the resolved `tenant_id` with the required role/permissions.
   - Client-supplied `tenant_id`, `org_id`, or `role` fields in JSON payloads, query strings, or headers are ignored or rejected.

## 3. White-Label & Modular Feature Isolation

- **Theming**: Each tenant can configure semantic brand tokens (primary accent, logo/wordmark, surface preferences) loaded server-side and injected as CSS custom properties without altering application code.
- **Feature Flags**: Community modules are enabled per tenant via server-verified entitlement records (`tenant_features`), gated at both Route/Service boundaries and UI navigation.
- **Storage Isolation**: Private Supabase Storage buckets namespace objects under `<tenant_id>/<module>/<uuid>-<filename>` with RLS policies matching tenant membership.

## 4. Cross-Tenant Access Prevention

- Every service method accepts a server-verified `TenantContext` (`{ tenantId, userId, role }`) produced by `src/lib/security/`.
- All queries include explicit `.eq('tenant_id', ctx.tenantId)` in addition to PostgreSQL RLS policies (defense in depth).
- Cross-tenant resource probes return `403` or `404` consistently without leaking tenant existence.
