-- KshetraPal OS — Reproducible Local Development Seed
-- Contains ONLY non-sensitive system configuration and lookup reference data.
-- Never store user passwords or fake production communities here.
-- For the login-capable local Super Admin account, run: npm run seed:local-admin

INSERT INTO public.platform_settings (key, value, description)
VALUES
  (
    'onboarding.policy',
    '{"requireAdminApproval": true, "invitationExpiryHours": 72, "allowPublicAdminSignup": false}'::jsonb,
    'Controlled community creation and resident invitation onboarding defaults'
  ),
  (
    'security.session',
    '{"verifyEmailRequired": true, "csrfProtection": true, "localEmailTesting": "inbucket"}'::jsonb,
    'Platform authentication and security posture defaults'
  ),
  (
    'tenancy.routing',
    '{"mode": "path", "pathPrefix": "/c/", "futureWildcardDomain": "kshetrapal.com"}'::jsonb,
    'Multi-tenant portal routing configuration'
  )
ON CONFLICT (key) DO UPDATE SET
  value = EXCLUDED.value,
  description = EXCLUDED.description;

INSERT INTO public.permissions (key, description)
VALUES
  ('platform.settings.manage', 'Manage platform configuration settings'),
  ('community.requests.review', 'Review and approve/reject resident access requests')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role_key, permission_key)
VALUES
  ('super_admin', 'platform.settings.manage'),
  ('super_admin', 'community.requests.review'),
  ('community_owner', 'community.requests.review'),
  ('secretary', 'community.requests.review')
ON CONFLICT (role_key, permission_key) DO NOTHING;
