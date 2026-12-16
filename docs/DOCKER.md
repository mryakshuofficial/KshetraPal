# KshetraPal OS — Future Docker Deployment Notes

> **Status:** Preparation only. Local development continues to run directly via `npm run dev` alongside Supabase CLI + Docker Desktop.

## Purpose

[Dockerfile](file:///e:/KshetraPal/Dockerfile) and [.dockerignore](file:///e:/KshetraPal/.dockerignore) prepare a minimal, multi-stage production image using Next.js `output: "standalone"` in [next.config.ts](file:///e:/KshetraPal/next.config.ts).

## Design Highlights

- **Multi-stage build**: Separates `deps`, `builder`, and `runner` stages to keep devDependencies out of the runtime container.
- **Non-root execution**: Runs as `nextjs` (`uid=1001`, `gid=1001`).
- **Signal handling**: Uses `dumb-init` so `SIGTERM` / `SIGINT` shut down Node cleanly.
- **Zero embedded secrets**: `.dockerignore` excludes `.env*`, `supabase/`, `scripts/`, and `.agents/`. Inject runtime environment variables only via the deployment orchestrator.

## Future Build & Run Example

```bash
docker build -t kshetrapal-os:latest .
docker run --rm -p 3000:3000 --env-file .env.production kshetrapal-os:latest
```
