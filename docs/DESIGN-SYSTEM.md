# KshetraPal OS — Simplified Design System (Phase 07)

> Grounded in **Premium Minimalism & Swiss-inspired layout clarity** alongside KshetraPal OS's established brand identity (`#173F35` Forest Green, `#BD5124` / `#D96B3B` Terracotta, `#F7F5EF` Warm Ivory, `#FFFFFF` Surface, `#202522` Charcoal).

## 1. Semantic Color Tokens (`src/app/globals.css`)

| Token                 | Light Value | Dark Value | Role & Contrast Notes                                                      |
| :-------------------- | :---------- | :--------- | :------------------------------------------------------------------------- |
| `--kp-bg`             | `#F7F5EF`   | `#141917`  | Warm neutral canvas background                                             |
| `--kp-surface`        | `#FFFFFF`   | `#1B221F`  | Card, drawer, sidebar, and form input surface                              |
| `--kp-surface-subtle` | `#EFECE3`   | `#232C28`  | Subtle table headers, hover fills, secondary containers                    |
| `--kp-fg`             | `#202522`   | `#F3F1EB`  | Primary charcoal copy (>14:1 contrast on white)                            |
| `--kp-fg-muted`       | `#5C625C`   | `#AEB5AF`  | Secondary labels and metadata (~5.7:1 on Ivory, >=4.5:1 WCAG AA)           |
| `--kp-border`         | `#DDD8CC`   | `#2E3934`  | Crisp 1px Swiss grid & card hairlines                                      |
| `--kp-brand`          | `#173F35`   | `#2B6B5A`  | Primary Forest Green CTA and active nav highlights (>10:1 with white text) |
| `--kp-brand-soft`     | `#E6EFEC`   | `#1F3932`  | Tinted surface for brand badges and icon containers                        |
| `--kp-accent`         | `#BD5124`   | `#D96B3B`  | Muted Terracotta accent CTA (>=4.8:1 with white text in light mode)        |
| `--kp-accent-soft`    | `#FAEDE7`   | `#3A241B`  | Warm terracotta tint for warning/pending/spotlight badges                  |
| `--kp-success`        | `#166534`   | `#4ADE80`  | Verified/approved/completed state text                                     |
| `--kp-success-soft`   | `#EAF5EE`   | `#162E22`  | Semantic token-driven success badge surface                                |
| `--kp-warning`        | `#92400E`   | `#FBBF24`  | Pending review / awaiting return state                                     |
| `--kp-danger`         | `#B91C1C`   | `#F87171`  | Destructive action, expired state, validation alert                        |

Community white-label overrides (`src/config/theme.ts`) inject `--kp-brand`, `--kp-accent`, and `--kp-bg` safely inside `/c/[communitySlug]/*` only after hex validation.

## 2. Typography Scale

- **Display / Headings**: `Plus Jakarta Sans` (`--font-jakarta`), tight tracking, clean hierarchy (`h1` 24–32px bold, `h2` 18–20px semibold, `h3` 14–16px semibold).
- **Body / Controls**: `Inter` (`--font-inter`), `16px` (`text-base`) readable mobile body baseline, `14px` (`text-sm`) compact data rows, `tabular-nums` for prices, counts, and timestamps.
- **Monospace**: Identifiers, vehicle plates, room numbers, and currency codes (`font-mono`).

## 3. Spacing, Borders & Elevation

- **Baseline Grid**: `4px` increments (`gap-2`, `gap-3`, `gap-4`, `gap-6`, section rhythm `space-y-6`).
- **Radius**: `rounded-lg` (`8px`) for cards/inputs/buttons, `rounded-md` (`6px`) for badges/nav links. Avoid pill-rounded cards everywhere.
- **Borders over Shadows**: 1px `border-border` defines card and table structure; reserve elevation strictly for slide-over drawers and confirmation dialogs (`shadow-xl`).
- **Motion**: `150ms` color/border transitions only; strict `@media (prefers-reduced-motion: reduce)` override disables transitions/animations globally.

## 4. Standardized Interactive Components

- **Buttons (`src/components/ui/Button.tsx`)**:
  - `primary` (Forest Green), `accent` (Terracotta), `secondary` (bordered surface), `outline`, `ghost`.
  - Minimum `44px` height (`min-h-11`) on `md` and `lg` touch controls; inline `sm` uses `min-h-9` on desktop or explicit touch padding where appropriate, with visible `:focus-visible` ring.
- **Inputs, Selects & Textareas**: `min-h-11` (`44px`) controls, explicit `<label htmlFor>`, inline `aria-describedby` + `role="alert"` errors.
- **Drawers & Modals (`SlideOverDrawer`, `ConfirmReasonDialog`)**: Escape key closes cleanly, focusable close button >= `44px`, backdrop dismissal supported.
- **Status Badges (`Badge.tsx`)**: Always combine status color with explicit text labels (`neutral`, `brand`, `accent`, `success`), never color alone.
