# KshetraPal OS — Development Roadmap

## Phase 0: Engineering Foundation (Current)

- Establish `.agents/skills/` and `.agents/rules/`.
- Author core architecture, tenancy, database, auth, security, and design system docs.
- Scaffold Next.js App Router + strict TypeScript + Tailwind CSS + Supabase SSR + Zod + React Hook Form + Lucide Icons.
- Configure design tokens, `.env.example`, `.gitignore`, lint/format/build/cycle checks, and initial Git commit.

## Phase 1: Core Tenancy, Identity & Audit Baseline

- Design initial Supabase PostgreSQL migrations (`tenants`, `profiles`, `tenant_memberships`, `invitations`, `audit_logs`) with RLS policies.
- Implement verified auth flow (sign-in, callback, sign-out, invitation acceptance) via `@supabase/ssr`.
- Build server-side `TenantContext` resolver and RBAC guard middleware/helpers.
- Add automated RLS and cross-tenant isolation tests.

## Phase 2: White-Label Workspace Shell & Member Management

- Tenant switcher, white-label theme token loader, and role-aware navigation shell.
- Member directory, role assignment (admin-only), and invitation lifecycle UI.
- Audit log viewer and tenant configuration settings.

## Phase 3: Modular Community Capabilities

- Plug-in feature architecture (`tenant_features`) enabling communities to toggle modules:
  - Announcements & Feeds
  - Support / Service Requests
  - Facility / Amenity Bookings
  - Dues & Billing Ledger
  - Documents & Private Vault

## Phase 4: Hardening, Edge Deployment & Custom Domains

- Cloudflare deployment pipeline (`@opennextjs/cloudflare`), edge rate limiting, and custom domain routing.
- Security penetration checklist, load testing, and observability.
