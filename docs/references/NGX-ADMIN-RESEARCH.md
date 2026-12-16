# ngx-admin Reference Research

- **Official Repository**: `https://github.com/akveo/ngx-admin`
- **License**: MIT License
- **Inspection Scope**: Architectural and UI/UX study of dashboard layouts, Nebular theme architecture, sidebar navigation, analytics charts, smart tables, and widget composition—adapted conceptually to Next.js App Router, React, TypeScript, and Tailwind CSS (zero Angular dependencies or direct Angular code copied).

## Key Architectural Patterns Observed

1. **Clear Module Separation (`@core/`, `@theme/`, `pages/`)**:
   - `@core/` isolates data contracts, auth providers, and core services.
   - `@theme/` isolates global shell components (layout frame, header, sidebar, footer) and theme token maps (`themes.scss`).
   - `pages/` composes domain views (`dashboard/`, `e-commerce/`, `tables/`) from small widget sub-folders.
2. **Centralized Navigation Menu Config (`pages-menu.ts`)**:
   - Sidebar navigation is driven by a typed declarative menu structure (title, icon, route link, optional group/badge), cleanly separating nav metadata from layout rendering.
3. **Composable Widget Folders (`src/app/pages/e-commerce/`)**:
   - Widgets such as `profit-card`, `earning-card`, `traffic-reveal-card`, and `orders-profit-chart` keep each metric card or chart self-contained rather than putting all charts into one giant dashboard component.
4. **Theme-Aware Charts & Token Cascade**:
   - Charts consume active theme CSS/SCSS tokens rather than hardcoded hex strings, ensuring consistent surfaces, borders, axis labels, and tooltips across light/dark or branded modes.
5. **Structured Smart Tables (`pages/tables/`)**:
   - Combines search, column filters, pagination, status badges, and row actions in a predictable container with crisp header/row alignment.

## Patterns to Avoid in KshetraPal OS

- **Card-Flip Reveal Animations (`nb-reveal-card`)**: Flipping cards hides metrics and adds unnecessary motion; KshetraPal favors calm, directly scannable data cards and slide-over detail drawers.
- **Neon / Cosmic Gradients**: `ngx-admin`'s Cosmic theme relies on heavy purple/neon gradients, which conflicts with KshetraPal's warm, architectural Forest Green + Terracotta + Warm Ivory design system.
- **Client-Heavy Bundle Dependencies**: Heavy wrapper libraries (`ng2-smart-table`, Bootstrap + Nebular) are unnecessary in Next.js + Tailwind; lightweight native React tables and accessible inline SVG charts provide faster rendering and strict TypeScript typing.

## Adaptation to KshetraPal OS

- Mirror `@theme/` -> `src/features/shared/components/` (AppShell, Sidebar, TopHeader) and `@core/` -> `src/services/` + `src/lib/security/`.
- Drive sidebar navigation from typed route definitions (`src/config/navigation.ts`).
- Build small, single-responsibility chart and KPI widgets (`src/features/super-admin/analytics/`) backed by real server queries and KshetraPal CSS tokens.
