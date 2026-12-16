# Contributing to KshetraPal OS

Thank you for helping improve **KshetraPal OS**!

## Development Workflow

1. Inspect [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md), [docs/SECURITY.md](./docs/SECURITY.md), and `.agents/rules/` before making structural changes.
2. Create a topic branch from your local baseline (`feat/...`, `fix/...`, `docs/...`).
3. Keep files modular, adhere to strict TypeScript (`strict: true`, `noUncheckedIndexedAccess: true`), avoid `any`, and keep business logic out of presentation components.
4. Add SQL changes only as new timestamped migrations under `supabase/migrations/` with RLS enabled in the same migration.
5. Add unit and negative authorization/tenant-isolation tests under `tests/` for any service, schema, or security boundary change.

## Required Checks Before Opening a Pull Request

```bash
npm run format:check
npm run typecheck
npm run lint
npm test
npm run deps:check
npm run build:webpack
```

Never commit `.env`, `.env.local`, credentials, private keys, or real user PII.
