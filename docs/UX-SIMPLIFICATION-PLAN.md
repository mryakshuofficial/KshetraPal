# KshetraPal OS — UX Simplification Plan (Phase 07)

## Objectives

1. Reduce visual clutter across the Super Admin and Community Portals while preserving all authorization checks and existing working routes.
2. Reorganize community navigation from a flat 12-item list into 5 clear collapsible groups.
3. Unify 7 community sharing & marketplace workflows inside one coherent, easy-to-use `/c/[communitySlug]/marketplace` hub.

## Action Plan

### 1. Grouped Collapsible Navigation (`src/config/navigation.ts`, `DashboardSidebar.tsx`)

Community navigation groups:

- **OVERVIEW**: `Dashboard`
- **COMMUNITY**: `Residents`, `Properties`, `Vehicles & Parking`, `Professional Directory`
- **OPERATIONS**: `Finance`, `Complaints`, `Security`, `Staff`
- **COMMUNITY LIFE**: `Notices`, `Amenities & Events`, `Marketplace`
- **PERSONAL**: `My Account`, `Family`, `Settings`

Rules:

- Groups collapse/expand cleanly while keeping the group containing the active route open automatically.
- Navigation visibility remains driven by `getCommunityRoleCapabilities(role)` (no security relaxation — server & RLS enforce authorization).
- Existing routes (`/c/[slug]/resident`, `/c/[slug]/communication`, `/c/[slug]/directory`, etc.) stay intact with zero broken links.

### 2. Streamlined Overview Pages

- **Community Dashboard (`/c/[communitySlug]/dashboard`)**: Replace the technical boundary status card and redundant 11-card module repeat grid with clean, role-relevant quick actions and onboarding admin controls (for admins), redirecting/guiding residents cleanly.
- **Super Admin Dashboard (`/super-admin/dashboard`)**: Condense the 6-column KPI strip into a crisp 4-column top summary + compact secondary stats, eliminating duplicate quick-action links already present in the top header.

### 3. Standardized Touch Targets, Contrast & Dialog UX

- Enforce `>= 44px` (`h-11` / `min-h-11`) touch targets on header controls, mobile menu trigger, drawer close button, and primary buttons.
- Darken `--kp-fg-muted` and solid `--kp-accent` in `src/app/globals.css` to guarantee WCAG AA `>= 4.5:1` contrast across Warm Ivory & White surfaces.
- Add Escape-key and backdrop-click closing to `SlideOverDrawer` and `ConfirmReasonDialog`.

### 4. Unified Marketplace Architecture (`/c/[communitySlug]/marketplace`)

Instead of creating 7 separate pages or 7 incompatible card styles:

- One shared header with **Marketplace Search**, **Category / Section tabs** (`All`, `Rentals`, `Buy & Sell`, `Local Services`, `Lost & Found`, `Borrow`, `Group Buying`, `Carpooling`), **Sort**, and a single primary **`+ Post Listing`** drawer action.
- Unified Listing Card & Detail Slide-Over Drawer adapting cleanly to section-specific details (e.g., rent/deposit/agreement for Rentals; verification/claim for Lost & Found; duration/pickup/return condition for Borrow; organizer deadline/participants for Group Buying; pickup/destination/seats for Carpooling; ratings/verification for Local Services).
- Progressive disclosure: creation forms, enquiry/claim/borrow/join/moderation forms live inside clean drawers rather than filling the viewport upfront.
