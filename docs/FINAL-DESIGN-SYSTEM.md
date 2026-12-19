# KshetraPal OS — Final Design System

> **Version**: 2.0 (UX Transformation)  
> **Brand**: KshetraPal OS — _The Operating System for Modern Communities_  
> **Quality Principles**: Near-neutral surfaces, restrained Forest Green + Terracotta accents, 4px spacing rhythm, 8px/12px radius system, hairline borders, minimal shadows, accessible 4.5:1+ contrast, 44x44px touch targets, Lucide icons only, plain-English action labels.

## 1. Color Tokens (`src/app/globals.css`)

| Semantic Token           | Light Mode            | Dark Mode             | Purpose                                              |
| :----------------------- | :-------------------- | :-------------------- | :--------------------------------------------------- |
| `--kp-bg`                | `#f7f5ef`             | `#141917`             | Page canvas (Warm Ivory / Deep Slate Green)          |
| `--kp-surface`           | `#ffffff`             | `#1b221f`             | Cards, panels, tables, header, sidebar               |
| `--kp-surface-subtle`    | `#efece3`             | `#232c28`             | Hover rows, table headers, subtle pills              |
| `--kp-fg`                | `#202522`             | `#f3f1eb`             | Primary readable text                                |
| `--kp-fg-muted`          | `#5c625c`             | `#aeb5af`             | Secondary captions, labels, helper copy              |
| `--kp-border`            | `#ddd8cc`             | `#2e3934`             | Hairline 1px borders                                 |
| `--kp-brand`             | `#173f35`             | `#2b6b5a`             | Primary KshetraPal Forest Green actions & active nav |
| `--kp-brand-soft`        | `#e6efec`             | `#1f3932`             | Subtle active chips, info alert surface              |
| `--kp-accent`            | `#bd5124`             | `#d96b3b`             | Terracotta accent for key CTAs & badges              |
| `--kp-accent-soft`       | `#faede7`             | `#3a241b`             | Soft accent chips                                    |
| `--kp-success` / `-soft` | `#166534` / `#eaf5ee` | `#4ade80` / `#162e22` | Positive statuses & success alerts (dark-safe)       |
| `--kp-warning` / `-soft` | `#92400e` / `#fef3c7` | `#fbbf24` / `#382811` | Pending/warning alerts & badges (dark-safe)          |
| `--kp-danger` / `-soft`  | `#b91c1c` / `#fef2f2` | `#f87171` / `#3b1d1d` | Destructive/error alerts & badges (dark-safe)        |

Community workspaces dynamically override `--kp-brand`, `--kp-accent`, and `--kp-bg` via `toCommunityBrandCssVariables` while preserving public platform KshetraPal branding on `/` and auth routes.

## 2. Typography

- **Display / Headings**: `Plus Jakarta Sans` (`--font-display`), weights `600`–`700`.
- **Body / UI Controls**: `Inter` (`--font-sans`), weights `400`–`500` (maximum two primary font weights per view).
- **Monospace (IDs, currency, slugs)**: `JetBrains Mono` (`--font-mono`).
- **Base scale**: `14px`–`16px` readable UI copy, `line-height: 1.5`; no sub-11px body text.

## 3. Spacing, Radius & Elevation

- **Spacing rhythm**: Strict `4px` base (`gap-1` 4px, `gap-2` 8px, `gap-3` 12px, `gap-4` 16px, `gap-6` 24px).
- **Radius**: `8px` (`rounded-lg`) for inputs, buttons, alerts; `12px` (`rounded-xl`) for cards, drawers, dialogs, tables.
- **Shadows**: Flat hairline `border border-border` by default; `shadow-lg` reserved strictly for floating dropdowns, drawers, and modals.

## 4. Core Component Primitives (`src/components/ui/`)

1. `Button` (`primary`, `accent`, `secondary`, `outline`, `ghost`, `danger`) — `min-h-11` mobile touch target, explicit action labels (`Add Resident`, `Create Notice`, `Record Payment`).
2. `Input`, `Select`, `Textarea` — auto-generated `useId()` pairing for `<label htmlFor>`, clear focus ring, inline field errors.
3. `Card` — calm neutral surface with `border border-border rounded-xl`.
4. `Badge` (`neutral`, `brand`, `accent`, `success`, `warning`, `danger`) — semantic dark-safe pills.
5. `Alert` (`info`, `success`, `warning`, `error`) — semantic dark-safe surfaces using `role="status"` / `role="alert"`.
6. `PageHeader` — standardized title, 1-line description, optional metadata, and single primary action button.
7. `DataToolbar` — unified search input, filter slots, and export/view controls.
8. `DataTable` — responsive horizontal-scroll wrapper with sticky-feeling crisp header, hover rows, and uniform empty state.
9. `Tabs` — accessible tab bar (`role="tablist"`, `aria-selected`) with clear Forest Green active indicator.
10. `Pagination` — consistent page count, Previous/Next controls (`min-h-11` on mobile).
11. `Skeleton` — subtle pulse placeholders matching content height to avoid layout shift.

## 5. Icons & Copy Standards

- **Icons**: `lucide-react` exclusively (`16px`–`18px`, `aria-hidden="true"` when decorative). Zero emoji icons in app chrome.
- **Action Labels**: Specific verb + noun (`Add Resident`, `Approve Visitor`, `Download Report`, `Save Changes`). Avoid vague labels (`Manage`, `Proceed`, `Action 1`).
- **Accessibility**: Visible `:focus-visible` ring, `prefers-reduced-motion` support, `aria-label` on icon-only buttons, keyboard `Escape` dismissal for drawers and popovers.
