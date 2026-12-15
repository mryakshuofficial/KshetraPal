# KshetraPal OS — UI/UX Design System

## 1. Brand Identity (Foundation)

- **Name**: KshetraPal OS
- **Tagline**: _The Operating System for Modern Communities._
- **Visual Direction**: Crisp, calm, high-trust enterprise SaaS aesthetic with generous whitespace, subtle hairline borders, high-contrast typography, and restrained indigo/slate accents that adapt cleanly for white-label tenant themes.
- **Logo**: Temporary text-based wordmark (`KshetraPal` + `OS` badge) in `src/components/shared/BrandMark.tsx`; final vector mark deferred.

## 2. Design Tokens (`src/app/globals.css` & `src/config/theme.ts`)

Semantic CSS custom properties allow future per-tenant white-label overrides without rewriting components:

| Token                 | Light Mode Default | Purpose                                                  |
| :-------------------- | :----------------- | :------------------------------------------------------- |
| `--kp-bg`             | `#f8fafc`          | Application canvas background                            |
| `--kp-surface`        | `#ffffff`          | Cards, panels, modals                                    |
| `--kp-surface-subtle` | `#f1f5f9`          | Secondary surfaces, table headers                        |
| `--kp-fg`             | `#0f172a`          | Primary high-contrast body text                          |
| `--kp-fg-muted`       | `#475569`          | Secondary labels and descriptions                        |
| `--kp-border`         | `#e2e8f0`          | Hairline borders and dividers                            |
| `--kp-brand`          | `#3730a3`          | Primary brand accent (WCAG AA compliant with white text) |
| `--kp-brand-hover`    | `#312e81`          | Interactive hover state                                  |
| `--kp-brand-fg`       | `#ffffff`          | Text on primary brand fills                              |
| `--kp-brand-soft`     | `#eef2ff`          | Subtle tinted badges and highlights                      |
| `--kp-success`        | `#047857`          | Positive status                                          |
| `--kp-warning`        | `#b45309`          | Caution status                                           |
| `--kp-danger`         | `#b91c1c`          | Error and destructive actions                            |

## 3. Typography & Spacing

- **Fonts**: `Geist` (sans) and `Geist Mono` (code/tokens) loaded via `next/font/google` with system fallbacks.
- **Scale**: Consistent modular scale (`text-xs` through `text-4xl`) with tight tracking (`tracking-tight`) on headings and `tabular-nums` for metrics.
- **Spacing**: 4px base grid (`p-4`, `p-6`, `gap-4`, `gap-6`, `max-w-7xl` container).
- **Radii**: `rounded-lg` (`0.5rem`) for controls, `rounded-xl` (`0.75rem`) for cards/panels.

## 4. Accessibility & Motion

- Target WCAG 2.1 AA contrast across all surface/text pairings.
- Visible `focus-visible` outlines using `--kp-ring`.
- Subtle transitions (`150ms`–`200ms` cubic-bezier) disabled when `prefers-reduced-motion: reduce` is set.
- Consistent `lucide-react` iconography (`16px` inline, `20px` navigation/headers).
