---
name: database-engineering
description: >-
  Guides PostgreSQL schema design, Supabase migrations, indexing, RLS policies, and seed hygiene
  for KshetraPal OS. Use when designing tables, writing SQL migrations, or reviewing database performance.
---

# KshetraPal Database Engineering

Use this skill when designing Supabase PostgreSQL schemas, migrations, and seeds.

## Migration & Schema Standards

1. **Sequential Migrations**: Store all DDL in `supabase/migrations/` with descriptive timestamps; never edit already-applied migrations.
2. **Tenant Scoping**:
   - Every community/tenant-scoped table must have `tenant_id uuid NOT NULL REFERENCES public.tenants(id) ON DELETE CASCADE`.
   - Create composite indexes starting with `tenant_id` (e.g., `(tenant_id, created_at DESC)`, `(tenant_id, status)`).
3. **RLS in Same Migration**:
   - Enable RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`) in the exact migration that creates the table.
   - Never leave a table in `public` without explicit RLS policies.
4. **Standard Audit Columns**:
   - Include `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`, `created_at timestamptz NOT NULL DEFAULT now()`, `updated_at timestamptz NOT NULL DEFAULT now()`.
   - Track `created_by` / `updated_by` where mutations are user-attributed.
5. **Safe SQL Practices**:
   - Use `timestamptz` (never naive `timestamp`), `numeric` for money/dues (never `float`), and explicit `CHECK` constraints or enums for finite states.
   - Pin `SET search_path = public, pg_temp` on any database function.
6. **Seed Hygiene**:
   - Keep development seeds in `supabase/seed/` strictly idempotent and free of real PII or production credentials.
