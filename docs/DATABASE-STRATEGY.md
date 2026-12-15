# KshetraPal OS — Database Strategy

> **Status:** Foundation stage. No database tables or migrations are created yet. This document defines the binding engineering standards for all future PostgreSQL migrations under `supabase/migrations/`.

## 1. Core Principles

- **PostgreSQL as Enforcer**: Every tenant-scoped table enforces isolation in the database via Row Level Security (RLS), complementing application-layer checks.
- **Sequential Migrations Only**: All schema changes live in timestamped SQL files inside `supabase/migrations/`. Applied migrations are immutable.
- **Idempotent Seeds**: Local/dev seed scripts live in `supabase/seed/` and contain synthetic, non-PII sample data only.

## 2. Mandatory Table Conventions

Every tenant-scoped table in `public` must include:

- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE`
- `created_at timestamptz NOT NULL DEFAULT now()`
- `updated_at timestamptz NOT NULL DEFAULT now()`

Additional rules:

- Enable RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`) in the **same migration** that creates the table.
- Add composite indexes led by `tenant_id` (e.g., `(tenant_id, created_at DESC)`).
- Use `timestamptz` for all timestamps and `numeric` for financial amounts (never floating point).
- Pin `SET search_path = public, pg_temp` on every stored function or trigger.

## 3. Planned Core Entity Groups (Future Phases)

1. **Platform & Tenancy**: `tenants`, `tenant_domains`, `tenant_settings`, `tenant_features`
2. **Identity & Membership**: `profiles`, `tenant_memberships`, `role_assignments`, `invitations`
3. **Security & Governance**: `audit_logs`, `consent_records`
4. **Community Modules (Modular)**: Added only in dedicated feature phases after core tenancy and auth are verified.

## 4. Backup, Migration & Zero-Downtime Policy

- Prefer additive migrations (`ADD COLUMN` nullable or with safe defaults) over destructive in-place column rewrites.
- Validate RLS policies with positive (same-tenant) and negative (cross-tenant, unauthenticated, unprivileged) test assertions before promotion.
