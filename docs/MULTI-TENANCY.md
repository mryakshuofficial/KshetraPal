# KshetraPal OS — Multi-Tenancy Model

## 1. Tenancy Strategy

KshetraPal OS uses a **Shared Database, Shared Schema with Row Level Security (RLS)** model (`community_id` foreign key on every tenant-owned table).

## 2. Routing Architecture (Path-Based Now, Subdomain-Ready)

- **Current Phase**: Community portals mount under `/c/[communitySlug]/...`.
- **Future Subdomains**: `extractSubdomainSlug(hostHeader, rootDomain)` in `src/lib/security/tenant-guard.ts` prepares resolution for `community-slug.kshetrapal.com`.
- **URL Slug Is Only a Hint**: A URL slug or subdomain never grants access. `resolveAuthorizedCommunityPortal(communitySlug)` verifies `supabase.auth.getUser()` and checks `community_memberships` (`status = 'active'`) in PostgreSQL before rendering any community layout or page.

## 3. Initial 12-Role Matrix

- **Platform Role**: `super_admin` (never publicly self-assignable; blocked from `community_memberships` and `community_invitations` via SQL `CHECK` constraints).
- **Community Admin Roles**: `community_owner`, `secretary`, `chairman`, `treasurer`, `committee_member`.
- **Community Operations & Resident Roles**: `security_guard`, `staff`, `service_provider`, `resident`, `tenant`, `family_member`.

## 4. Isolated Community Branding

- `community_branding` stores per-community `community_name`, `logo_url`, `primary_color`, `secondary_color`, `background_color`, `theme_preference`, `welcome_message`, and `favicon_url`.
- `toCommunityBrandCssVariables()` injects branding CSS custom properties **only** inside `src/app/c/[communitySlug]/layout.tsx`.
- Public platform pages (`/`, `/about`, `/features`, `/solutions`, `/contact`, `/login`, `/register`, `/create-community`) strictly retain KshetraPal platform branding.
