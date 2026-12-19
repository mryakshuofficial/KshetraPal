# KshetraPal OS — Deployment & Self-Hosting Guide

> **Status**: Configuration-ready. No production deployment has been executed automatically.

## 1. Required Production Environment Variables

Never commit `.env`, `.env.local`, or production secrets to Git. Configure these in your hosting provider's secret manager:

| Variable                                                        | Visibility                 | Notes                                                                           |
| :-------------------------------------------------------------- | :------------------------- | :------------------------------------------------------------------------------ |
| `NEXT_PUBLIC_APP_URL`                                           | Public                     | Canonical HTTPS origin (e.g. `https://app.example.com`)                         |
| `NEXT_PUBLIC_SUPABASE_URL`                                      | Public                     | Hosted or self-hosted Supabase URL                                              |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY`                                 | Public                     | Supabase `anon` / publishable key                                               |
| `SUPABASE_SERVICE_ROLE_KEY`                                     | **Server-only**            | Never prefix with `NEXT_PUBLIC_`                                                |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | **Server-only**            | Transactional email (Supabase Auth & invites)                                   |
| `OLLAMA_BASE_URL`                                               | **Server-only (Optional)** | Self-hosted Ollama endpoint; falls back to deterministic local rules when unset |

## 2. Hosting Options & Honest Free-Tier Limits

### A. Vercel (Next.js App Router)

- **Fit**: Native Next.js App Router + Server Components + Edge/Node routes.
- **Free Tier Reality**: Vercel Hobby is strictly for personal/non-commercial projects; commercial SaaS deployments require Vercel Pro.
- **Subdomains**: Configure wildcard domain (`*.yourdomain.com`) in Vercel Project Domains and DNS `CNAME`; `src/lib/supabase/middleware.ts` already extracts tenant slugs from `Host`.

### B. Cloudflare (Workers / Pages + DNS + WAF)

- **Fit**: Cloudflare DNS/SSL proxy, WAF rules, and rate limiting sit cleanly in front of Next.js or Docker origins.
- **Next.js Hosting**: Deploying Next.js App Router directly on Cloudflare Workers requires `@opennextjs/cloudflare` (not bundled yet; verify Node API compatibility before switching from Node runtime).
- **Free Tier Reality**: Cloudflare Free DNS/Proxy/SSL works well for commercial sites; Workers Free has strict CPU/request limits (`10ms` CPU per invocation).

### C. Supabase (Database, Auth, Storage)

- **Migrations**: Apply migrations cleanly in order using `npx supabase db push` (never `db reset` on production!).
- **Auth**: Configure Site URL, Redirect URLs (`/auth/confirm`, `/api/auth/callback`), custom SMTP, and Google OAuth Client ID/Secret in Supabase Dashboard.
- **Storage**: Create private bucket(s) and rely on server-issued signed URLs only.
- **Free Tier Reality**: Supabase Free pauses inactive projects after 7 days and is capped (`500MB` DB, `1GB` storage, limited MAUs, no daily automated backups/PITR). Use Supabase Pro or self-hosted Postgres for active communities.

### D. Docker Self-Hosting

1. Build image: `docker build -t kshetrapal-os:latest .`
2. Run container (non-root `nextjs:1001`, standalone `server.js`, `/api/health` check):
   ```bash
   docker run -d -p 3000:3000 --env-file .env.production kshetrapal-os:latest
   ```
3. Verify health: `curl http://localhost:3000/api/health`

## 3. Backup, Restore & Rollback

- **Database Backups**: Schedule daily `pg_dump` snapshots (or Supabase Pro PITR / daily backups) before every migration.
- **Migration Rollback**: Prefer additive forward-fix SQL migrations rather than destructive rollbacks on live tenant data.
- **App Rollback**: Pin container image tags / Vercel deployment IDs so traffic can revert instantly to the previous build.
