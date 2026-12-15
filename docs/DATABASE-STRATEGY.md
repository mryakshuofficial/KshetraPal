# KshetraPal OS — Database Strategy

> **Status:** Phase 02 identity, tenancy, and branding migrations authored in `supabase/migrations/`. Do not apply to production without verified Supabase credentials and explicit approval.

## 1. Core Principles

- **PostgreSQL as Enforcer**: Every tenant-scoped table enforces isolation in the database via Row Level Security (RLS), complementing application-layer checks.
- **Sequential Migrations Only**: All schema changes live in timestamped SQL files inside `supabase/migrations/`. Applied migrations are immutable.
- **Idempotent Seeds**: Static role/permission seeds and non-PII dev seeds stay idempotent (`ON CONFLICT DO NOTHING`).

## 2. Mandatory Table Conventions

Every community/tenant-scoped table in `public` includes:

- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE`
- `created_at timestamptz NOT NULL DEFAULT now()`
- `updated_at timestamptz NOT NULL DEFAULT now()`

Additional rules:

- Enable RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`) in the **same migration** that creates the table.
- Add composite indexes led by `community_id` (e.g., `(community_id, status)`).
- Use `timestamptz` for all timestamps and `numeric` for financial amounts (never floating point).
- Pin `SET search_path = public, pg_temp` on every stored function or trigger.

## 3. Phase 02 Core Schema (`202612150001` & `202612150002`)

1. **Identity & RBAC**: `profiles` (1:1 with `auth.users`, anti-escalation trigger on `is_super_admin`), `roles` (12 initial roles), `permissions`, `role_permissions`.
2. **Communities & Branding**: `communities` (`slug`, `community_type`, `status`), `community_branding` (per-community theme colors, logo, favicon, welcome copy).
3. **Controlled Onboarding**: `community_creation_requests`, `community_registration_links`, `community_access_requests`, `community_invitations` (`token_hash`, `expires_at`, email-matched), `community_memberships`.
4. **Security & Governance**: `audit_logs` (append-only security audit trail) + RLS helper functions (`is_super_admin`, `is_active_community_member`, `is_community_admin`).
