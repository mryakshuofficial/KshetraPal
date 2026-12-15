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

## Phase 03: Admin Provisioning & Community Operations Console

- Super Admin review console for `community_creation_requests` and tenant provisioning.
- Community Admin console for `community_registration_links`, `community_access_requests` approval/rejection, `community_invitations` dispatch, and `community_branding` editor.
- Notice board, member directory, and maintenance/dues core ledger.

## Phase 04: Approved Modular Community Extensions

### A. Property Rental Management

- Property available for rent toggle (`Yes`/`No`), monthly expected rent, security deposit, availability date, furnishing status, and property details.
- Mandatory community admin approval before publishing.
- Public rental listing view and rental enquiry submission workflow with strict owner contact privacy protection.

### B. Lost & Found

- Lost item and found item reporting with photos, location, and date metadata.
- Member claim requests, admin/moderator verification workflow, and full resolution history.

### C. Borrow From Neighbor

- Neighbor item lending catalog for tools and household items (drill machines, ladders, wheelchairs, extra chairs, etc.).
- Borrow request submission, owner approval, return deadline tracking, return timer/reminders, return confirmation, and pre/post item condition records.

## Phase 05: Edge Deployment, Subdomains & Hardening

- Cloudflare deployment (`@opennextjs/cloudflare`), custom subdomain routing (`community-slug.kshetrapal.com`), edge rate limiting (KV/Durable Objects), and security audit.
