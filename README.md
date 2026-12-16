# KshetraPal OS

**The Operating System for Modern Communities.**

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5_Strict-3178C6?style=flat-square)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-PostgreSQL_%2B_RLS-173F35?style=flat-square)](https://supabase.com/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square)](https://tailwindcss.com/)
[![Vitest](https://img.shields.io/badge/Tested_with-Vitest-6E9F18?style=flat-square)](https://vitest.dev/)

---

## 1. Project Introduction

**KshetraPal OS** is a modular, multi-tenant, white-label community management SaaS designed for residential housing societies, apartment associations, townships, gated colonies, village bodies, standalone buildings, and commercial communities.

## 2. Why KshetraPal Exists

As urban housing developments, gated townships, apartments, and organized residential colonies grow rapidly, managing daily civic infrastructure cleanly has become essential. Many existing society management products are either expensive per-unit subscriptions, inflexible across different property layouts, or closed ecosystems with opaque pricing and vendor lock-in.

KshetraPal OS is being engineered as a free, self-hostable, modular platform to make transparent and well-structured community management accessible without sacrificing multi-tenant database isolation or role-based governance.

## 3. Project Vision

Our objective is to deliver:

- **Easy Setup & Self-Hosting**: Clean local-first development and container deployment (`Dockerfile`) backed by Supabase PostgreSQL + Auth.
- **Structured Community Governance**: 12-role RBAC across Platform Super Admin, Committee roles, Gate Security, Staff, Owners, Tenants, and Family Members.
- **Resident-First & Simplified Accessibility**: Mobile-first resident portal featuring a toggleable Simplified Senior Citizen / Family view.
- **Financial Transparency**: Integer minor-unit / PostgreSQL `NUMERIC` arithmetic, immutable payment receipts, idempotency protection, and traceable ledger adjustments.
- **Security & Emergency Readiness**: Tenant isolation via PostgreSQL Row Level Security (RLS), SHA-256 hashed QR visitor passes, restricted domestic-help data, and consent-controlled neighbor networking.
- **Modular Architecture & White-Label Branding**: Per-community CSS design tokens, isolated tenant boundaries, and phased module activation.

## 4. Main Features

- **Public Website & Split Auth Experience**: Marketing site, Email/Password auth, PKCE Google OAuth integration, forgot/reset password, and controlled onboarding (`/create-community`, `/register`).
- **Super Admin Console**: Community lifecycle approvals and suspension workflows, platform modules, settings, audit logs, health view, and SVG analytics.
- **Flexible Property Hierarchy**: `Community -> Sector -> Building -> Floor -> Property` supporting apartments, villas, bungalows, row houses, tenements, commercial units, village properties, and custom layouts.
- **Core Operations**: Maintenance billing & receipts, complaints desk, gate visitors & QR passes, staff shifts/tasks/payroll, and notices/polls/meetings.
- **Resident Experience & Network**: Household & family permissions, senior-friendly toggle, consent-based neighbor professional directory, multi-vehicle & EV parking queues, and conflict-checked amenities & events.

## 5. All 18 Product Modules

The table below distinguishes **Completed**, **Partial / Foundation**, and **Planned** status accurately:

| #   | Module                                       | Status                       | Notes                                                                                                                                                                       |
| :-- | :------------------------------------------- | :--------------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Multi-Tenant & White-Label Core              | **Completed**                | Subdomain host middleware (`slug.domain`), live community branding/theme editor, and strict tenant boundary                                                                 |
| 2   | Authentication & Controlled Onboarding       | **Completed**                | Public Sign Up (`/register`), `/verify-email`, Personal Dashboard (`/account`), verified `/create-community`, Google OAuth, admin link registration, invitation hash tokens |
| 3   | Super Admin Governance Console               | **Completed**                | Application review, community directory, suspension, module limits, integration registry, health & audit logs                                                               |
| 4   | Flexible Property Hierarchy                  | **Completed**                | Optional Sector/Building/Floor/Unit tree with cross-tenant SQL trigger and CSV/Excel dry-run/rollback importer                                                              |
| 5   | Maintenance Finance & Billing                | **Completed**                | Fixed/per-sqft/type rates, atomic receipts, adjustments; manual payment mode active                                                                                         |
| 6   | Complaints & Service Desk                    | **Completed**                | State-machine transitions, staff isolation, and free-first AI complaint triage & duplicate hints                                                                            |
| 7   | Visitors, Gate Security & Offline PWA        | **Completed (HW Deferred)**  | Pre-approved visitors, SHA-256 QR passes, offline local event sync queue (`sw-gate.js`), patrols, shift handovers; CCTV/ANPR hardware unconfigured                          |
| 8   | Staff & Universal Staff Passport             | **Completed**                | Directory, shifts, leaves, restricted payroll, consent-gated QR passport & cross-society verification                                                                       |
| 9   | Digital Notices, Polls & AI Assist           | **Completed**                | Priority notices, community surveys, meeting minutes, free-first notice drafter & FAQ knowledge search                                                                      |
| 10  | Resident Hub, Safety & SOS                   | **Completed (112 Deferred)** | Senior Simple Mode, SOS alerts, opt-in blood donors, medical network, senior daily check-ins & child gate exit safety                                                       |
| 11  | Family, Privacy & Data Rights                | **Completed**                | Family permissions, privacy consent, self-service JSON export, correction/deletion requests, sensitive access audit logs                                                    |
| 12  | Consent-Based Professional Network           | **Completed**                | Profession/skill search, consent opt-in/withdrawal, no exposed personal phone numbers                                                                                       |
| 13  | Vehicles, Parking & Advanced EV              | **Completed**                | Vehicle registry, guest/resident slots, violations, transfers, EV stations, priority queue, energy & idle fee calculation                                                   |
| 14  | Amenities, Events & Initiatives              | **Completed**                | Conflict-checked slots, event RSVPs, volunteering Drives, senior assistance, kids activities & participation points                                                         |
| 15  | External Gateways, SMS, Paid AI & Payments   | **Partial / Foundation**     | Local Ollama/deterministic AI & Mailpit active; external WhatsApp/SMS, live UPI/card gateway, ANPR/CCTV & 112 relays unconfigured                                           |
| 16  | Property Rental Management                   | **Completed**                | Rental listings separated from occupancy status, viewings, applications, and expiry-tracked agreements                                                                      |
| 17  | Lost & Found, Documents & Assets             | **Completed**                | Private claim verification, document vault with versions/expiry, equipment AMC/warranty tracking & rollback CSV importer                                                    |
| 18  | Marketplace, Analytics & Green Society Score | **Completed**                | Unified Marketplace (`/c/[slug]/marketplace`), real operational KPIs, automation workflow retries, and transparent Green Score                                              |

## 6. Technology Stack

- **Framework**: Next.js 16 (App Router) + React 19
- **Language**: TypeScript 5 (`strict: true`, `noUncheckedIndexedAccess: true`)
- **Backend & Database**: Supabase PostgreSQL + Supabase Auth (`@supabase/ssr`) + Row Level Security
- **Styling & UI**: Tailwind CSS 4, semantic CSS brand tokens, Lucide Icons (`lucide-react`)
- **Validation & Forms**: Zod + React Hook Form
- **Testing & Tooling**: Vitest, ESLint, Prettier, `dpdm` (circular dependency checks)

## 7. Architecture Overview

```mermaid
flowchart TD
  Browser["Browser / Mobile Resident UI (React + Tailwind + Zod)"] --> NextBoundary["Next.js App Router (proxy.ts + Server Components + /api/*)"]
  NextBoundary --> Services["Domain Services (src/services/) & Security Guards (src/lib/security/)"]
  Services --> Integrations["Provider Abstractions (src/lib/integrations/providers.ts)"]
  Services --> SupabaseDB["Supabase PostgreSQL + RLS + Supabase Auth"]
```

For full details, see [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/DATABASE-STRATEGY.md](./docs/DATABASE-STRATEGY.md), and [docs/DEPENDENCY-GRAPH.md](./docs/DEPENDENCY-GRAPH.md).

## 8. Screenshots

> No UI screenshot image assets are committed yet. Add verified screenshots under `docs/screenshots/` before linking them here:
>
> - `[Screenshot Placeholder: Public Platform & Split Login]` (`docs/screenshots/login-split.png`)
> - `[Screenshot Placeholder: Super Admin Governance Dashboard]` (`docs/screenshots/super-admin-dashboard.png`)
> - `[Screenshot Placeholder: Mobile-First Resident Hub & Senior Simple Mode]` (`docs/screenshots/resident-hub-mobile.png`)
> - `[Screenshot Placeholder: Finance, Complaints & Amenities Operations]` (`docs/screenshots/community-operations.png`)

## 9. Local Installation

```bash
git clone <repository-url>
cd KshetraPal
npm install
```

## 10. Prerequisites

- **Node.js**: v22+ recommended (`npm` package manager)
- **Docker Desktop**: Required to run the local Supabase PostgreSQL, Auth, Studio, and Mailpit stack
- **Supabase CLI**: Included as a pinned dev dependency (`supabase`)

## 11. Environment Configuration

Copy `.env.example` to `.env.local` (never commit `.env` or `.env.local`):

```bash
cp .env.example .env.local
```

Or synchronize keys automatically after starting local Supabase:

```bash
npm run env:local-sync
```

## 12. Local Supabase Setup

Start the local Supabase services (localhost only):

```bash
npm run supabase:start
npm run db:status
```

Default local endpoints:

- **API**: `http://127.0.0.1:54321`
- **Supabase Studio**: `http://127.0.0.1:54323`
- **Local Email Inbox (Mailpit)**: `http://127.0.0.1:54324`

Stop local services when done:

```bash
npm run supabase:stop
```

## 13. Database Migrations

Apply sequential migrations cleanly without resetting existing local data:

```bash
npx supabase migration up --local
npx supabase migration list --local
```

Inspect [docs/DATABASE-STRATEGY.md](./docs/DATABASE-STRATEGY.md) and [docs/LOCAL-DEVELOPMENT.md](./docs/LOCAL-DEVELOPMENT.md) before resetting a local database.

## 14. Local Super Admin Bootstrap

After configuring `LOCAL_SUPER_ADMIN_EMAIL` and `LOCAL_SUPER_ADMIN_PASSWORD` in `.env.local`, run the local-only bootstrap script:

```bash
npm run seed:local-admin
```

This script verifies the endpoint is `localhost` / `127.0.0.1`, creates/links the Auth user via Supabase Admin API without printing passwords, and assigns the `super_admin` platform role.

## 15. Development Commands

```bash
npm run dev           # Start Next.js local development server
npm run typecheck     # Run TypeScript strict type checking
npm run lint          # Run ESLint across the repository
npm run format:check  # Verify Prettier formatting
npm test              # Run Vitest unit & negative security tests
npm run deps:check    # Verify zero circular imports via dpdm
npm run build:webpack # Build production bundle via webpack
```

## 16. Docker Usage

A multi-stage standalone runtime [Dockerfile](./Dockerfile) and [.dockerignore](./.dockerignore) are prepared for future containerized application deployments (not intended for active local dev hot-reload). See [docs/DOCKER.md](./docs/DOCKER.md).

## 17. Security and Privacy

KshetraPal OS applies defense-in-depth controls across database, server, and HTTP layers—while acknowledging that no software platform is immune to every security risk:

- **PostgreSQL RLS & Triggers**: Tenant tables enable Row Level Security; triggers enforce immutable payment receipts, cross-tenant property checks, double-booking locks, and privilege-escalation blocks on `profiles.is_super_admin`.
- **Server-Side Verification**: Never trusts client-sent tenant IDs or roles; validates CSRF origin, rate limits, Zod schemas, and membership status on every protected endpoint.
- **Privacy Controls**: Consent-gated neighbor directory (`directory_visibility = 'hidden'` unless consented), masked calling abstraction (no public phone dumps), and SHA-256 hashed invitation & QR tokens.

To report a security issue, please follow [SECURITY.md](./SECURITY.md).

## 18. Project Roadmap

- **Phases 01–06 (Implemented locally)**: Foundation, Auth/Tenancy, Super Admin & Property Hierarchy, Core Community Operations (Finance, Complaints, Gate, Staff, Communication), Resident Hub, Family/Privacy, Professional Directory, Vehicles/Parking/EV Queue, Amenities/Events, and Open-Source Showcase Docs.
- **Upcoming Phases**: Property Rental Management, Lost & Found, Borrow From Neighbor, Offline Gate Sync, Cloudflare Edge Deployment (`@opennextjs/cloudflare`), Custom Subdomains, and Security Audit. See [docs/DEVELOPMENT-ROADMAP.md](./docs/DEVELOPMENT-ROADMAP.md).

## 19. Contributing Guidelines

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) and our coding/security conventions under `.agents/rules/` before opening a Pull Request.

## 20. License

> **Pending Maintainer Approval**: No `LICENSE` file currently exists in this repository (`package.json` is currently marked `"private": true`). An open-source license (recommended: **MIT** or **Apache-2.0**) will be formalized once approved by the project maintainer. Do not redistribute commercially until a formal `LICENSE` file is committed.

## 21. Acknowledgements

Built on the open-source ecosystem listed in [package.json](./package.json): Next.js, React, TypeScript, Tailwind CSS, Supabase (`@supabase/supabase-js`, `@supabase/ssr`), PostgreSQL, Zod, React Hook Form, Lucide Icons, Vitest, ESLint, Prettier, and `dpdm`. Architectural layout research also references MIT-licensed [akveo/ngx-admin](https://github.com/akveo/ngx-admin) patterns documented in [docs/references/NGX-ADMIN-RESEARCH.md](./docs/references/NGX-ADMIN-RESEARCH.md).
