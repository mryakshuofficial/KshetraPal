# KshetraPal OS — UI/UX Design System

## 1. Brand Identity

- **Name**: KshetraPal OS
- **Tagline**: _The Operating System for Modern Communities_
- **Design Aesthetic**: Architectural, warm, high-trust community SaaS. Restrains corner radii (`rounded-md` / `rounded-lg`), eliminates generic blue-purple gradients, avoids excessive glassmorphism, and prioritizes clear typography and contrast.

## 2. Platform Palette Tokens (`src/app/globals.css`)

| Role           | Token                 | Value     | Purpose                                                             |
| :------------- | :-------------------- | :-------- | :------------------------------------------------------------------ |
| Primary        | `--kp-brand`          | `#173F35` | Deep Forest Green — primary brand anchors, active nav, portal trust |
| Secondary      | `--kp-accent`         | `#D96B3B` | Terracotta — primary auth/onboarding CTAs, subtle focal indicators  |
| Background     | `--kp-bg`             | `#F7F5EF` | Warm Ivory — primary application canvas                             |
| Surface        | `--kp-surface`        | `#FFFFFF` | White — clean cards, forms, and headers                             |
| Surface Subtle | `--kp-surface-subtle` | `#EFECE3` | Warm sand — secondary chips and skeleton placeholders               |
| Text           | `--kp-fg`             | `#202522` | Charcoal — high-contrast body and headings                          |
| Muted          | `--kp-fg-muted`       | `#777C76` | Warm Grey — secondary copy and labels                               |
| Border         | `--kp-border`         | `#E1DDD2` | Warm hairline dividers                                              |

## 3. Typography

- **Display / Headings**: `Plus Jakarta Sans` (`--font-jakarta`)
- **Body / UI**: `Inter` (`--font-inter`)
- **Monospace / Identifiers**: `JetBrains Mono` (`--font-mono-code`)

## 4. Layout & Accessibility Patterns

- **Split Login Composition**: Desktop uses a 50/50 split (`LoginShowcasePanel` on Deep Forest Green + `LoginFormPanel` on clean White); mobile collapses cleanly to a single column with form priority.
- **States**: `Skeleton` placeholders (`src/app/c/[communitySlug]/loading.tsx`), semantic `Alert` banners (`info`, `success`, `warning`, `error`), visible `:focus-visible` rings, and `prefers-reduced-motion` support.
- **Community White-Labeling**: `toCommunityBrandCssVariables()` overrides `--kp-brand`, `--kp-accent`, and `--kp-bg` exclusively inside `/c/[communitySlug]/layout.tsx`.
