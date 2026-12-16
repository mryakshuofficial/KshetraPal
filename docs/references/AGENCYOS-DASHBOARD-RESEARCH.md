# AgencyOS Dashboard Reference Research

## Source Location & Availability

- **Requested extracted path**: `D:\06.1_HMS COLLECTION\31_hms task\agencyos\web\src\components` (not yet extracted on disk).
- **Available archive**: `D:\06.1_HMS COLLECTION\31_hms task.rar`.
- **Inspection scope**: Extracted and inspected **only** dashboard-related component files from `agencyos\web\src\components\` in an isolated temporary scratch directory without modifying the reference archive or inspecting unrelated modules.

## Relevant Files Inspected

- `agencyos/web/src/components/dashboard-cards.tsx`
- `agencyos/web/src/components/dashboards.tsx`
- `agencyos/web/src/components/sidebar.tsx`
- `agencyos/web/src/components/home.tsx`
- `agencyos/web/src/components/profile-menu.tsx`
- `agencyos/web/src/components/department-dashboard.tsx`
- `agencyos/web/src/components/universal-search.tsx`

## Useful Components & What Makes Them Effective

1. **`DashboardCardShell` & `CARD_DEFS` (`dashboard-cards.tsx`)**:
   - Uses a typed registry (`CARD_DEFS`) mapping widget types to `label`, `desc`, `icon`, and responsive grid `span` (`sm` -> `col-span-6 lg:col-span-3`, `md` -> `col-span-12 lg:col-span-6`, `lg` -> `col-span-12`).
   - Provides a uniform `Empty` helper so empty states are consistent and never break card heights.
2. **Collapsible / Resizable `Sidebar` (`sidebar.tsx`)**:
   - Supports pointer-drag width resizing bounded between `SIDEBAR_MIN_WIDTH` (`260px`) and `SIDEBAR_MAX_WIDTH` (`384px`) with `localStorage` persistence, plus an `onNavigate` callback to close mobile drawers automatically.
   - Displays compact live count badges on sub-items (`openHomeTasks.length`, `reminders.length`, `homeInboxCount`).
3. **`ProfileMenu` (`profile-menu.tsx`)**:
   - Clean avatar button with online status dot, dropdown header showing name/status, theme switcher, password/activity shortcuts, and explicit logout action.
4. **Scoped Wrapper (`department-dashboard.tsx`)**:
   - Thin wrapper delegating department/entity context into a shared `WorkspaceProjectView` instead of duplicating list/board views.

## Patterns That Should NOT Be Reused

- **Monolithic Files**: `dashboard-cards.tsx` (1,169 lines) and `dashboards.tsx` (1,417 lines) bundle widget definitions, filter encoding, chart rendering, and modals into giant files. KshetraPal must keep components small (~100–200 lines) and split data services from UI.
- **Hardcoded Multi-Color Chart Palettes**: `PIE_COLORS` uses 10 bright saturated hues (`#8b5cf6`, `#ec4899`, etc.) that clash with KshetraPal's Deep Forest Green / Terracotta / Warm Ivory aesthetic.
- **Client-Side Store (`useUI` + `react-query`) Driving Authorization Flags**: AgencyOS checks `hasFullAccess(member)` in client components; KshetraPal enforces all Super Admin and tenant checks strictly server-side before rendering or mutating.
- **View-State Routing (`setView`)**: AgencyOS swaps dashboard views via client Zustand state instead of Next.js App Router URLs. KshetraPal uses dedicated App Router routes (`/super-admin/dashboard`, `/communities`, `/applications`, etc.) for deep linking, Server Component auth, and breadcrumbs.

## Suggested KshetraPal Implementation

- Adopt the 12-column responsive span system (`sm`/`md`/`lg` widget sizing) and uniform `EmptyState` + `StatCard` primitives.
- Implement a responsive sidebar with mobile drawer + desktop collapse/width comfort and badge counts from real Supabase queries.
- Keep `ProfileMenu`, `GlobalSearch`, `Notifications`, and `QuickActions` in modular header components under `src/features/shared/components/`.
