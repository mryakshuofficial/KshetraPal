---
name: code-quality-testing
description: >-
  Enforces TypeScript strict mode, ESLint, Prettier, file-size discipline, and testing standards
  for KshetraPal OS. Use before finalizing any code change or when writing tests in tests/.
---

# KshetraPal Code Quality & Testing

Use this skill to verify code quality, strict typing, formatting, and automated tests.

## Quality Standards

1. **TypeScript Strictness**:
   - `strict: true`, `noUncheckedIndexedAccess: true`, `noImplicitOverride: true`.
   - Avoid `any`; use `unknown` with Zod parsing or narrow type guards.
2. **Structure & Size**:
   - Target ~100-200 lines for components and services; split by clear responsibility, never artificially.
   - Keep components, services, schemas, types, and hooks in their dedicated layers.
   - Eliminate duplicated logic via focused shared helpers without over-abstracting single-use code.
3. **Testing Strategy (`tests/`)**:
   - Unit-test Zod schemas (`src/schemas/`), security guards (`src/lib/security/`), and pure utilities (`src/lib/utils/`).
   - Integration-test services with mocked or isolated test contexts, explicitly covering cross-tenant denial and invalid input rejection.

## Verification Sequence

Run and verify all pass before completing work:

1. `npm run typecheck`
2. `npm run lint`
3. `npm run format:check`
4. `npm run build`
5. `npm run deps:check` (when structural imports changed)
