---
name: project-architect
description: >-
  Guides architectural decisions, folder boundaries, and module design for KshetraPal OS.
  Use when designing new features, placing files in src/, defining service/component contracts,
  or updating architecture and file-map documentation.
---

# KshetraPal Project Architect

Use this skill before creating new modules, routes, or cross-cutting abstractions in KshetraPal OS.

## Architectural Principles

1. **Modular Multi-Tenant Core**: Organize domain functionality under `src/features/<feature>/` while keeping shared primitives in `src/components/`, `src/lib/`, `src/schemas/`, `src/services/`, and `src/types/`.
2. **Unidirectional Layering**:
   - `src/app/` (routes, layouts, route handlers) -> `src/features/` & `src/components/`
   - `src/components/` (pure presentation) -> `src/hooks/`, `src/types/`, `src/config/`
   - `src/features/` & `src/hooks/` -> `src/services/`, `src/schemas/`
   - `src/services/` -> `src/lib/` (Supabase, security, utils) & `src/schemas/`
   - Never import `src/app/` or `src/components/` from `src/services/` or `src/lib/`.
3. **Zero Business Logic in UI**: Presentation components render props and emit callbacks; data fetching, authorization, and state transitions belong in services, server actions, route handlers, or hooks.
4. **White-Label & Tenant Readiness**: Resolve branding, theme tokens, and tenant context at the server/layout boundary without hardcoding tenant assumptions.

## Workflow

1. Review [ARCHITECTURE.md](../../docs/ARCHITECTURE.md) and [FILE-MAP.md](../../docs/FILE-MAP.md) before adding directories.
2. Place new files in the exact layer matching their responsibility; keep files focused (~100-200 lines when practical).
3. Avoid speculative abstractions; extract shared helpers only when two or more callers share identical logic.
4. Update [FILE-MAP.md](../../docs/FILE-MAP.md) and [DEPENDENCY-GRAPH.md](../../docs/DEPENDENCY-GRAPH.md) whenever structural modules change.
