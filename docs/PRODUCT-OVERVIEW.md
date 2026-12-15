# KshetraPal OS — Product Overview

**Tagline:** _The Operating System for Modern Communities._

## 1. Vision

KshetraPal OS is a modular, multi-tenant, white-label Community Management SaaS built for residential societies, gated communities, associations, coworking collectives, and member-driven organizations. It unifies identity, tenant isolation, governance, member workflows, communication, and operational tooling in a single extensible platform.

## 2. Core Product Pillars

- **Multi-Tenant White-Label Foundation**: Each community operates as an isolated tenant with custom branding tokens, domain/slug routing readiness, and configurable feature modules.
- **Modular Capability Architecture**: Features are organized as independent vertical modules (e.g., membership, directory, announcements, requests, billing/dues, amenities, governance) mounted onto a shared core.
- **Zero-Trust Tenant Isolation**: Strict server-side authorization and PostgreSQL Row Level Security (RLS) guarantee that no community can view or mutate another community's data.
- **Premium User Experience**: Clean, high-contrast, responsive UI designed for daily resident/member usability and crisp administrator workflows.

## 3. Technology Stack

| Layer                 | Choice                                            |
| :-------------------- | :------------------------------------------------ |
| Framework             | Next.js (App Router)                              |
| Language              | TypeScript (`strict` mode)                        |
| Database              | Supabase PostgreSQL                               |
| Authentication        | Supabase Auth + `@supabase/ssr`                   |
| Styling               | Tailwind CSS + Semantic Design Tokens             |
| Validation & Forms    | Zod + React Hook Form                             |
| Icons                 | Lucide Icons (`lucide-react`)                     |
| Package Manager       | `npm`                                             |
| Future Hosting & Edge | Cloudflare (deferred) & custom domains (deferred) |

## 4. Current Stage

This repository is currently at **Foundation (Phase 0)**: workspace governance, agent skills, engineering rules, architecture/security documentation, design tokens, environment safety, and the clean Next.js App Router scaffold—with zero business tables or fake production modules yet.
