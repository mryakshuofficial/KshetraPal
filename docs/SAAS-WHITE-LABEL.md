# KshetraPal OS — SaaS Governance & White-Label System

## 1. Platform vs. Community Branding Isolation

- Public marketing routes (`/`, `/features`, `/login`, `/register`) strictly preserve **KshetraPal OS** platform identity.
- Once inside `/c/[communitySlug]/*`, `toCommunityBrandCssVariables()` applies that community's validated colors (`primary_color`, `secondary_color`, `accent_color`, `background_color`), display name, and welcome message strictly within the portal container.

## 2. Subdomain & Custom Domain Readiness

- `extractTenantSlugFromHost()` in `src/lib/security/phase08-10-guards.ts` and `src/lib/supabase/middleware.ts` rewrites tenant subdomain requests (e.g. `oakridge.kshetrapal.example`) cleanly into path-based `/c/oakridge/*` server routing while preserving localhost/IP fallback cleanly without requiring a purchased domain in development.
- Community owners configure live hex previews, reset defaults, subdomain slugs, and optional custom domain metadata inside `/c/[communitySlug]/settings`.

## 3. SaaS Governance (`/super-admin/*`)

- Super Admins manage community approvals, account lifecycle (`active`, `suspended`), module catalog activation & usage limits (`community_modules.usage_limit`), platform settings, live health checks, audit logs, and integration provider status without introducing mandatory paid billing barriers.
