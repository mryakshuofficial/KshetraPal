-- KshetraPal OS — Phase 02: Initial Roles & Baseline Permissions Seed Migration
-- Idempotent lookup data for system roles and authorization permissions.

INSERT INTO public.roles (key, name, scope, is_admin, is_system, description)
VALUES
  ('super_admin', 'Super Admin', 'platform', true, true, 'Platform-wide governance and community provisioning'),
  ('community_owner', 'Community Owner', 'community', true, true, 'Primary community owner and administrator'),
  ('secretary', 'Secretary', 'community', true, true, 'Managing committee secretary with administrative access'),
  ('chairman', 'Chairman', 'community', true, true, 'Managing committee chairman with governance access'),
  ('treasurer', 'Treasurer', 'community', true, true, 'Committee treasurer overseeing community finances'),
  ('committee_member', 'Committee Member', 'community', true, true, 'Elected committee representative'),
  ('security_guard', 'Security Guard', 'community', false, true, 'Gate and visitor security operations'),
  ('staff', 'Staff', 'community', false, true, 'Community operations and maintenance staff'),
  ('service_provider', 'Service Provider', 'community', false, true, 'Verified external vendor or service provider'),
  ('resident', 'Resident', 'community', false, true, 'Primary resident member of a property unit'),
  ('tenant', 'Tenant', 'community', false, true, 'Verified tenant occupant of a property unit'),
  ('family_member', 'Family Member', 'community', false, true, 'Household member linked to a primary resident')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.permissions (key, description)
VALUES
  ('platform.communities.review', 'Review pending community creation applications'),
  ('community.settings.manage', 'Update community profile and branding settings'),
  ('community.members.view', 'View community member directory'),
  ('community.members.invite', 'Review resident access requests and issue invitations'),
  ('community.audit.view', 'Inspect community security audit logs'),
  ('community.portal.access', 'Access community resident workspace')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role_key, permission_key)
VALUES
  ('super_admin', 'platform.communities.review'),
  ('super_admin', 'community.settings.manage'),
  ('super_admin', 'community.members.view'),
  ('super_admin', 'community.members.invite'),
  ('super_admin', 'community.audit.view'),
  ('community_owner', 'community.settings.manage'),
  ('community_owner', 'community.members.view'),
  ('community_owner', 'community.members.invite'),
  ('community_owner', 'community.audit.view'),
  ('community_owner', 'community.portal.access'),
  ('secretary', 'community.settings.manage'),
  ('secretary', 'community.members.view'),
  ('secretary', 'community.members.invite'),
  ('secretary', 'community.audit.view'),
  ('secretary', 'community.portal.access'),
  ('chairman', 'community.settings.manage'),
  ('chairman', 'community.members.view'),
  ('chairman', 'community.audit.view'),
  ('chairman', 'community.portal.access'),
  ('treasurer', 'community.members.view'),
  ('treasurer', 'community.audit.view'),
  ('treasurer', 'community.portal.access'),
  ('committee_member', 'community.members.view'),
  ('committee_member', 'community.portal.access'),
  ('security_guard', 'community.portal.access'),
  ('staff', 'community.portal.access'),
  ('service_provider', 'community.portal.access'),
  ('resident', 'community.portal.access'),
  ('tenant', 'community.portal.access'),
  ('family_member', 'community.portal.access')
ON CONFLICT (role_key, permission_key) DO NOTHING;
