---
name: premium-saas-ui
description: >-
  Guides UI/UX implementation, Tailwind CSS design tokens, accessible components,
  responsive layouts, and React Hook Form patterns for KshetraPal OS.
  Use when creating or styling pages, components, forms, or white-label theme tokens.
---

# KshetraPal Premium SaaS UI

Use this skill when building UI components, layouts, forms, and design tokens for KshetraPal OS.

## Design & Component Standards

1. **Token-First Styling**:
   - Use CSS variables and Tailwind v4 `@theme` design tokens defined in `src/app/globals.css` and `src/config/theme.ts`.
   - Never hardcode one-off hex colors in feature components; use semantic tokens (`bg-surface`, `text-foreground`, `text-muted`, `border-border`, `bg-brand`, etc.) so white-label tenant theming works cleanly.
2. **Accessible & Crisp Aesthetics**:
   - Maintain WCAG AA contrast (`>= 4.5:1` body text, `>= 3:1` UI controls).
   - Provide visible `:focus-visible` rings, semantic HTML landmarks (`main`, `nav`, `header`), and `aria-label` on icon-only buttons.
   - Use subtle, purposeful transitions (`150ms-200ms`) and respect `prefers-reduced-motion`.
3. **Component Architecture**:
   - Keep primitives in `src/components/ui/`, layout shells in `src/components/layout/`, and cross-feature widgets in `src/components/shared/`.
   - Keep presentation components stateless/pure where possible (target ~100-200 lines); extract data/form logic into `src/hooks/` and `src/schemas/`.
   - Use `lucide-react` icons with consistent stroke weight and sizing (`h-4 w-4` or `h-5 w-5`).
4. **Forms & Validation**:
   - Use `react-hook-form` with `@hookform/resolvers/zod` and shared schemas from `src/schemas/`.
   - Render clear inline field errors, disabled submitting states, and accessible status alerts.
