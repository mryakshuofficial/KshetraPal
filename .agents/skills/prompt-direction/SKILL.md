---
name: prompt-direction
description: >-
  Structures feature planning and execution prompts for KshetraPal OS.
  Use when breaking down a new product requirement, scoping a development phase,
  or translating user goals into safe, incremental engineering tasks.
---

# KshetraPal Prompt Direction

Use this skill when turning product ideas or multi-part requests into concrete engineering execution plans.

## Planning Protocol

1. **Confirm Scope & Phase**:
   - Check [DEVELOPMENT-ROADMAP.md](../../docs/DEVELOPMENT-ROADMAP.md) to ensure work aligns with the current milestone.
   - Reject scope creep: do not invent unrequested features, tables, or mock production endpoints.
2. **Define Contracts First**:
   - Identify Zod schemas (`src/schemas/`), TypeScript types (`src/types/`), and tenant/auth boundaries before writing UI or DB code.
3. **Verify Security & Tenant Impact**:
   - State how `tenant_id` is resolved server-side (session/membership lookup, never client payload).
   - Identify required RLS policies, audit events, and validation rules.
4. **Plan Small, Verifiable Increments**:
   - Order work as: Schema/Types -> Server/Service Logic -> UI Components -> Tests -> Docs/Verification.
   - Keep each step testable with `npm run typecheck`, `npm run lint`, and `npm run build`.

## Output Checklist

Before implementing any feature:

- List exact files to create or edit.
- Confirm zero hardcoded secrets or placeholder auth bypasses.
- Confirm alignment with `.agents/rules/`.
