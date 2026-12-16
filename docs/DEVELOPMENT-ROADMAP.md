# KshetraPal OS — Development Roadmap

## Phase 0: Engineering Foundation (Completed)

- Established `.agents/skills/` and `.agents/rules/`.
- Authored core architecture, tenancy, database, auth, security, and design system docs.
- Scaffolded Next.js App Router + strict TypeScript + Tailwind CSS + Supabase SSR + Zod + React Hook Form + Lucide Icons.

## Phase 02: Public Website & Authentication Foundation (Current)

- Implemented KshetraPal OS design palette (Deep Forest Green, Terracotta, Warm Ivory, Charcoal) and typography (`Plus Jakarta Sans` + `Inter`).
- Built public marketing routes (`/`, `/about`, `/features`, `/solutions`, `/contact`, `/privacy`, `/terms`).
- Built split desktop / responsive mobile `/login` experience with Email/Password and Google OAuth (`signInWithOAuth`), `/forgot-password`, `/reset-password`, `/create-community`, and `/register`.
- Authored identity, tenancy, role matrix, invitation, access request, branding, and audit log SQL migrations under `supabase/migrations/`.
- Implemented server-verified routing shells (`/super-admin/dashboard`, `/c/[communitySlug]/dashboard`, `/select-community`, `/pending-access`, `/no-access`).

## Phase 03: Local-First Core SaaS Engine (Completed)

- Local Supabase CLI config (`supabase/config.toml`), `supabase/seed.sql`, `.env.local` sync script, and local-only Super Admin bootstrap (`scripts/seed-local-super-admin.ts`).
- Resident access request submission & admin review/invitation dispatch, plus future deployment `Dockerfile` and `.dockerignore`.

## Phase 04: Premium Super Admin Console & Property Foundation (Completed)

- Researched AgencyOS & `ngx-admin` dashboard architectures (`docs/references/`).
- Built modular Super Admin dashboard shell with sidebar navigation, top header search/notifications/quick-actions/theme/profile, real database KPIs, SVG analytics charts, community directory & lifecycle suspension, application detail drawer, users, modules, settings, audit logs, and live health checks.
- Built flexible `Community -> Sector -> Building -> Floor -> Property` hierarchy (`202612150004`) supporting standalone, custom, and multi-tower layouts with List/Hierarchy views and future interactive map/floor-plan coordinate hooks.

## Phase 05: Complete Community Operations Management System (Completed)

- **Finance & Billing**: Configurable maintenance billing (`fixed`, `per_sqft`, `per_property_type`), bill generation, atomic manual payment receipts with idempotency, traceable ledger adjustments, income/expense approvals, budgets, and CSV exports (`docs/FINANCE-MANAGEMENT.md`).
- **Complaints & Services**: Categorized resident tickets, strict transition state machine, staff assignment isolation, internal vs. resident-visible notes, and resolution feedback (`docs/COMPLAINT-MANAGEMENT.md`).
- **Visitors & Security**: Pre-approved & walk-in visitors, cryptographic SHA-256 QR guest passes (`kp_gp_*`), delivery tracking, restricted domestic help registry, and security incident logging (`docs/VISITOR-SECURITY.md`).
- **Staff Management**: Staff directory, shift attendance, leave requests, task assignment, and strictly finance-gated payroll ledger (`docs/STAFF-MANAGEMENT.md`).
- **Communication & Notices**: Digital notice board, utility/emergency announcements, single-vote community polls, meeting minutes, and unconfigured provider abstractions for email/WhatsApp/SMS/voice/UPI/gateways (`docs/COMMUNICATION.md`).

## Phase 06: Resident Experience, Network, Vehicles, Amenities & Open-Source Docs (Completed)

- **Mobile-First Resident Hub & Senior Mode**: Unified resident dashboard, property summary, activity feed, notifications, and toggleable Simplified Senior Citizen / Family mode (`docs/RESIDENT-PORTAL.md`).
- **Household & Family Permissions**: Household profile, emergency contacts, privacy settings, and per-member permission toggles (`canApproveVisitors`, `canBookAmenities`, `canViewBills`, `canRaiseComplaints`).
- **Consent-Based Professional Network**: Profession/skill searchable neighbor directory with admin verification, consent opt-in/withdrawal, zero public phone exposure, private contact requests, and `MaskedCallingProvider` interface.
- **Vehicles, Parking & EV Charging**: Multi-vehicle registration (`car`, `bike`, `bicycle`, `ev`), guest/assigned parking slots, slot transfer workflow, wrong-parking violation reports, entry logs, and EV charging queue foundation.
- **Amenities, Events & Open-Source Presentation**: Conflict-locked amenity bookings, cancellation rules, event RSVPs/volunteering/budgets, root `README.md`, `CONTRIBUTING.md`, `SECURITY.md`, and `.github/` templates.
- **P0 Auth & Onboarding Audit/Repair (`docs/audits/`)**: Added public `/register` sign-up, `/verify-email` pending & resend flow, PKCE+OTP+expired-link callback handling, `/account` personal dashboard, verified `/create-community` gating, idempotent Super Admin owner provisioning + Mailpit email dispatch, and live local E2E verification.

## Phase 07: Community Marketplace, Sharing & UX Simplification (Completed)

- **Global UI/UX Audit & Simplification**: Added `.agents/skills/ui-ux-pro-max/`, produced `docs/UX-AUDIT.md`, `docs/DESIGN-SYSTEM.md`, and `docs/UX-SIMPLIFICATION-PLAN.md`, tightened contrast/touch-target (`>= 44px`) CSS tokens, reorganized Community navigation into 5 collapsible groups, and removed duplicate dashboard link grids.
- **Unified Marketplace (`/c/[communitySlug]/marketplace`)**:
  - **Property Rental Management**: Monthly rent (`NUMERIC(12,2)`), deposit, furnishing, admin approval queue for resident-submitted listings, viewings/applications, rental agreements with expiry countdowns, strictly separated from `properties.occupancy_status`.
  - **Lost & Found**: Photo-validated reports, private verification claims (`verification_note` visible only to finder/moderators), and handover completion.
  - **Borrow From Neighbor**: Tool/gear sharing, date-overlap prevention, owner approval, pickup/return condition tracking, and dispute flagging.
  - **Buy & Sell & Local Services**: Pre-owned items, Plumber/Electrician/Carpenter/AC/Cleaning/Local Shop listings, moderator provider verification, booking requests, and 1–5 star ratings.
  - **Group Buying & Carpooling**: Group quantity minimums, deadlines, organizer coordination status (no fake online payments), shared rides with seat reservation limits, and safety reporting/moderation.

## Phase 08–10: Emergency Safety, Smart Security, Staff Passport, EV, Docs/Assets, AI, Analytics & White-Label (Completed)

- **Emergency & Family Safety (`/c/[slug]/safety`)**: One-tap SOS alerts, opt-in blood donor matching, medical network integration, senior daily `"I'm Okay"` check-ins, and parent-verified child gate exits.
- **Advanced Smart Security & Staff Passport (`/c/[slug]/security`, `/staff`, `/vehicles`)**: Offline-first gate PWA (`public/sw-gate.js`) with idempotent `client_event_id` batch sync, patrols, shift handovers, consent-gated Universal Staff Passports, and EV stations with priority ordering & idle fee computation.
- **Documents, Assets & CSV Importer (`/c/[slug]/documents`)**: Versioned private document vault, AMC/warranty asset tracking, and dry-run/commit/rollback importer.
- **AI, Analytics, Green Score, White-Label & Privacy (`/c/[slug]/settings`)**: Free-first Ollama + local deterministic complaint triage/FAQ/notice drafter, automation workflow retries, Green Society Score + initiatives, community branding/subdomain routing, and self-service JSON data export.
- **Remaining Hardware / External Hardening**: Paid payment gateways, SMS/WhatsApp relays, external RTSP/ANPR bridges, external 112 emergency gateways, and Cloudflare production edge deploy (`@opennextjs/cloudflare`) await environment provisioning.
