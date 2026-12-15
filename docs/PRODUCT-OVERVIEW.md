# KshetraPal OS — Product Overview

**Tagline:** _The Operating System for Modern Communities_

## 1. Vision

KshetraPal OS is a modular, multi-tenant, white-label Community Management SaaS built for societies, apartments, townships, colonies, villages, residential buildings, and commercial communities. It unifies identity, tenant isolation, governance, member workflows, communication, and operational tooling in one extensible platform.

## 2. Core Product Pillars

- **Multi-Tenant White-Label Foundation**: Each community operates as an isolated tenant with custom branding tokens applied inside its portal (`/c/[communitySlug]` now, `community-slug.kshetrapal.com` later), while public platform routes retain KshetraPal branding.
- **Controlled Access & Onboarding**: Public community applications create pending review requests; resident onboarding uses admin-generated registration links, approval workflows, and email-matched invitations.
- **12-Role Permission Architecture**: Super Admin, Community Owner, Secretary, Chairman, Treasurer, Committee Member, Security Guard, Staff, Service Provider, Resident, Tenant, and Family Member.
- **Approved Future Community Modules**:
  - **Property Rental Management**: Owner-controlled rental availability, expected monthly rent, security deposit, availability date, furnishing status, property details, admin approval before publishing, public rental listings, rental enquiry submissions, and owner privacy protection.
  - **Lost & Found**: Lost and found item reporting with photos, location, date, claim requests, admin/moderator verification, and resolution history.
  - **Borrow From Neighbor**: Neighbor-to-neighbor borrowing for tools and household items (drills, ladders, wheelchairs, extra chairs, etc.) with borrow requests, owner approval, return deadlines, reminders/timers, return confirmation, and item condition records.

## 3. Technology Stack

| Layer                 | Choice                                                          |
| :-------------------- | :-------------------------------------------------------------- |
| Framework             | Next.js (App Router)                                            |
| Language              | TypeScript (`strict` mode)                                      |
| Database              | Supabase PostgreSQL + RLS                                       |
| Authentication        | Supabase Auth (Email/Password + Google OAuth) + `@supabase/ssr` |
| Styling               | Tailwind CSS + Semantic Design Tokens                           |
| Validation & Forms    | Zod + React Hook Form                                           |
| Icons                 | Lucide Icons (`lucide-react`)                                   |
| Package Manager       | `npm`                                                           |
| Future Hosting & Edge | Cloudflare (deferred) & custom domains (deferred)               |

## 4. Current Stage

**Phase 02 (Public Website + Authentication & Multi-Tenancy Foundation)**: Public marketing site, split login experience, Google OAuth & password flows, controlled onboarding & invitation activation, SQL identity/tenancy/branding migrations, and protected portal routing shells. Approved business modules (Rentals, Lost & Found, Borrow From Neighbor) are documented on the roadmap for future phases.
