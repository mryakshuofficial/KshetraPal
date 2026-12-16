## Summary

<!-- Describe what this PR changes and which phase/module it targets. -->

## Security & Tenancy Checklist

- [ ] New `public` database tables include `community_id`, indexes, and `ENABLE ROW LEVEL SECURITY` policies.
- [ ] Authorization is verified server-side and does not rely on client-supplied `community_id`, `tenant_id`, or `role`.
- [ ] No secrets, `.env.local` values, or personal contact details are exposed in code or logs.
- [ ] Negative security / isolation tests added under `tests/`.

## Verification Results

- [ ] `npm run typecheck`
- [ ] `npm run lint`
- [ ] `npm run format:check`
- [ ] `npm test`
- [ ] `npm run deps:check`
- [ ] `npm run build:webpack`
