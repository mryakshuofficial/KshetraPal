---
name: dependency-graph
description: >-
  Maintains clean unidirectional module dependencies, detects circular imports,
  and updates docs/DEPENDENCY-GRAPH.md and docs/FILE-MAP.md for KshetraPal OS.
  Use after adding modules, refactoring imports, or running architecture checks.
---

# KshetraPal Dependency Graph

Use this skill to keep KshetraPal OS modular, acyclic, and aligned with layer boundaries.

## Allowed Dependency Direction

```text
app -> features -> components -> hooks / schemas / types / config
app / features / hooks -> services -> lib -> schemas / types / config
```

Forbidden edges:

- `lib` -> `services`, `features`, `components`, `app`
- `services` -> `features`, `components`, `app`
- `schemas` or `types` -> `services`, `components`, `app`
- Cross-feature deep imports bypassing a feature's public entry or shared `src/services/`

## Workflow

1. Run dependency/cycle inspection (`npm run deps:check` or `npx dpdm` / TypeScript trace) whenever adding new modules or barrel files.
2. Break cycles by moving shared contracts to `src/types/` or `src/schemas/`, or extracting neutral helpers to `src/lib/utils/`.
3. Avoid heavy barrel re-exports (`index.ts`) that obscure real dependencies or cause bundler/SSR leaks.
4. Keep [DEPENDENCY-GRAPH.md](../../docs/DEPENDENCY-GRAPH.md) and [FILE-MAP.md](../../docs/FILE-MAP.md) accurate after structural changes.
