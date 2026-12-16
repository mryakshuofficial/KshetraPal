# KshetraPal OS — Dashboard Design Decisions

Synthesizing learnings from **AgencyOS** and **ngx-admin** while adhering strictly to KshetraPal OS brand identity, multi-tenant security, and Next.js App Router architecture.

## 1. Visual System & Layout Decisions

- **Palette**: Deep Forest Green (`#173F35`), Terracotta (`#D96B3B`), Warm Ivory (`#F7F5EF`), White (`#FFFFFF`), Charcoal (`#202522`), Warm Grey (`#777C76`), plus subtle dark-mode token support triggered via Header theme preference without sacrificing contrast.
- **Shell Structure**:
  - **Persistent Desktop Sidebar (`256px` / collapsible to `72px` icon-rail)** + **Mobile Slide-Over Drawer** (adapted from `ngx-admin` `NbSidebar` and `AgencyOS` `Sidebar` responsiveness).
  - **Sticky Top Header**: Page title & breadcrumbs, global quick search (`/` or search input filtering communities/applications/properties), notifications popover (live pending items), quick actions dropdown, theme preference toggle, and profile menu with explicit server-validated sign-out.
- **Widget Grid & Density**:
  - Adopt `AgencyOS`'s responsive 12-column grid (`sm` 3-col / `md` 6-col / `lg` 12-col) while enforcing **zero card clutter** (group related KPIs cleanly, hairline `1px` borders, subtle hover states, no flip animations or decorative gradients).

## 2. Analytics & Data Visualization Decisions

- **Real Data Only**: Every KPI and chart renders directly from PostgreSQL aggregates (`communities`, `community_creation_requests`, `profiles`, `properties`, `audit_logs`). Empty datasets show crisp empty states instead of placeholder numbers.
- **Lightweight Token-Driven SVG Charts**: Implement custom accessible SVG charts (`BarDistributionChart`, `TrendBarChart`, `RatioDonutCard`) consuming `--kp-brand` (`#173F35`), `--kp-accent` (`#D96B3B`), and `--kp-fg-muted` (`#777C76`), avoiding heavy third-party chart bundles or color clashes.

## 3. Route & Security Decisions

- **URL-Driven Server Components**: Unlike AgencyOS's client `setView` switching, every Super Admin section (`/super-admin/dashboard`, `/communities`, `/applications`, `/users`, `/modules`, `/settings`, `/audit-logs`, `/health`) is a dedicated Next.js App Router route with server-side `isSuperAdmin` enforcement.
- **No Destructive Community Delete**: Following governance safety, communities can be activated, suspended (with confirmation + required reason), or reactivated—never permanently deleted from dashboard actions.
- **Flexible Property Hierarchy**: Properties support optional `Sector/Phase -> Building/Block -> Floor -> Unit` links so flats, villas, bungalows, row houses, commercial units, and village properties coexist cleanly without rigid schema lock-in.
