---
description: Strict TypeScript, clean architecture, separation of concerns, and file-size guidelines for KshetraPal OS.
---

# KshetraPal OS — Coding Rules

- **TypeScript Strict Mode**:
  - Enforce `strict: true` and `noUncheckedIndexedAccess: true`.
  - Avoid `any` wherever possible; prefer `unknown` narrowed via Zod schemas or explicit type guards.
- **Separation of Concerns**:
  - Keep components, services, schemas, types, and hooks cleanly separated.
  - Never place business logic, direct database queries, or authorization decisions inside presentation components.
  - Keep `src/app/` route files thin; delegate logic to `src/services/` and `src/features/`.
- **Modularity & Reuse**:
  - Build small, readable, reusable components and focused single-purpose functions.
  - Avoid duplicate code; extract shared helpers when logic repeats across modules.
  - Avoid unnecessary abstractions or premature frameworks; keep code straightforward and maintainable.
- **File Size Guidelines**:
  - Presentation components: ideally 100–200 lines.
  - Services: ideally 100–200 lines.
  - Split large files naturally along responsibility boundaries; never split files artificially just to hit a line count.
- **Quality Gates**:
  - Format with Prettier and lint with ESLint before finalizing changes.
  - Verify `npm run typecheck`, `npm run lint`, and `npm run build` pass after edits.
