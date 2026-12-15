---
name: deployment-safety
description: >-
  Enforces environment safety, secret hygiene, build verification, and Cloudflare/Supabase
  release readiness for KshetraPal OS. Use when updating config, env vars, CI, or preparing releases.
---

# KshetraPal Deployment Safety

Use this skill whenever touching environment configuration, Next.js build config, Cloudflare adapters, or release checklists.

## Pre-Release & Environment Controls

1. **Zero Secret Exposure**:
   - Never commit `.env`, `.env.local`, `.env.*.local`, certificates, or private keys.
   - Only non-sensitive public configuration (`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_APP_URL`) may use the `NEXT_PUBLIC_` prefix.
   - Keep `.env.example` synchronized with placeholders only—never real or plausible-looking secret tokens.
2. **Fail-Safe Env Validation**:
   - Validate required runtime variables via Zod in `src/config/env.ts` without crashing static builds that do not require runtime secrets.
3. **Build & Migration Gate**:
   - Verify `npm run typecheck`, `npm run lint`, and `npm run build` succeed cleanly.
   - Verify database migrations are reviewed for RLS coverage before applying to any shared environment.
4. **Cloudflare Compatibility**:
   - Keep server/edge boundaries explicit: avoid Node-only APIs in Edge/Middleware files unless targeting Node runtime, and verify route handlers remain compatible with future `@opennextjs/cloudflare` deployment.
