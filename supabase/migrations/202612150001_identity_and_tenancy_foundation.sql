-- KshetraPal OS — Phase 02: Identity, Multi-Tenancy, Access Control & Community Branding Foundation
-- NOTE: Review and apply only to a verified Supabase project after environment configuration.

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Utility Trigger Functions (pinned search_path)
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

-- ---------------------------------------------------------------------------
-- 2. Roles & Permissions
-- ---------------------------------------------------------------------------

CREATE TABLE public.roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  name text NOT NULL,
  scope text NOT NULL CHECK (scope IN ('platform', 'community')),
  is_admin boolean NOT NULL DEFAULT false,
  is_system boolean NOT NULL DEFAULT true,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_roles_updated_at
  BEFORE UPDATE ON public.roles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.permissions ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_permissions_updated_at
  BEFORE UPDATE ON public.permissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.role_permissions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  role_key text NOT NULL REFERENCES public.roles(key) ON DELETE CASCADE,
  permission_key text NOT NULL REFERENCES public.permissions(key) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (role_key, permission_key)
);

ALTER TABLE public.role_permissions ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_role_permissions_updated_at
  BEFORE UPDATE ON public.role_permissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 3. User Profiles (1:1 with auth.users)
-- ---------------------------------------------------------------------------

CREATE TABLE public.profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL UNIQUE,
  full_name text,
  mobile text,
  avatar_url text,
  is_super_admin boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_profiles_email ON public.profiles (lower(email));

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Prevent non-service-role clients from escalating is_super_admin or status.
CREATE OR REPLACE FUNCTION public.guard_profile_privilege_columns()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF current_setting('role', true) <> 'service_role' THEN
    IF NEW.is_super_admin IS DISTINCT FROM OLD.is_super_admin THEN
      RAISE EXCEPTION 'Cannot modify is_super_admin from client context';
    END IF;
    IF NEW.status IS DISTINCT FROM OLD.status THEN
      RAISE EXCEPTION 'Cannot modify account status from client context';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_profiles_guard_privileges
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.guard_profile_privilege_columns();

CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, avatar_url, is_super_admin)
  VALUES (
    NEW.id,
    lower(COALESCE(NEW.email, '')),
    COALESCE(NEW.raw_user_meta_data ->> 'full_name', NEW.raw_user_meta_data ->> 'name'),
    NEW.raw_user_meta_data ->> 'avatar_url',
    false
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- ---------------------------------------------------------------------------
-- 4. Communities (Tenants) & Community Branding
-- ---------------------------------------------------------------------------

CREATE TABLE public.communities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE CHECK (slug ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$'),
  name text NOT NULL,
  community_type text NOT NULL CHECK (
    community_type IN (
      'Society',
      'Apartment',
      'Township',
      'Colony',
      'Village',
      'Residential Building',
      'Commercial Community'
    )
  ),
  location text,
  approximate_units integer CHECK (approximate_units IS NULL OR approximate_units > 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'archived')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.communities ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_communities_status ON public.communities (status);

CREATE TRIGGER trg_communities_updated_at
  BEFORE UPDATE ON public.communities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.community_branding (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL UNIQUE REFERENCES public.communities(id) ON DELETE CASCADE,
  community_name text NOT NULL,
  logo_url text,
  primary_color text NOT NULL DEFAULT '#173F35' CHECK (primary_color ~ '^#[0-9A-Fa-f]{6}$'),
  secondary_color text NOT NULL DEFAULT '#D96B3B' CHECK (secondary_color ~ '^#[0-9A-Fa-f]{6}$'),
  background_color text NOT NULL DEFAULT '#F7F5EF' CHECK (background_color ~ '^#[0-9A-Fa-f]{6}$'),
  theme_preference text NOT NULL DEFAULT 'light' CHECK (theme_preference IN ('light', 'system', 'dark')),
  welcome_message text,
  favicon_url text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_branding ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_community_branding_community_id ON public.community_branding (community_id);

CREATE TRIGGER trg_community_branding_updated_at
  BEFORE UPDATE ON public.community_branding
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 5. Community Creation Requests (Public Application -> Pending Review)
-- ---------------------------------------------------------------------------

CREATE TABLE public.community_creation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_name text NOT NULL,
  applicant_name text NOT NULL,
  email text NOT NULL,
  mobile text NOT NULL,
  community_type text NOT NULL CHECK (
    community_type IN (
      'Society',
      'Apartment',
      'Township',
      'Colony',
      'Village',
      'Residential Building',
      'Commercial Community'
    )
  ),
  approximate_properties integer NOT NULL CHECK (approximate_properties > 0),
  location text NOT NULL,
  message text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_creation_requests ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_community_creation_requests_status
  ON public.community_creation_requests (status, created_at DESC);

CREATE TRIGGER trg_community_creation_requests_updated_at
  BEFORE UPDATE ON public.community_creation_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 6. Memberships, Registration Links, Access Requests & Invitations
-- ---------------------------------------------------------------------------

CREATE TABLE public.community_memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_key text NOT NULL REFERENCES public.roles(key),
  unit_label text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'active', 'suspended', 'revoked')),
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  activated_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_membership_no_super_admin CHECK (role_key <> 'super_admin'),
  UNIQUE (community_id, user_id)
);

ALTER TABLE public.community_memberships ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_community_memberships_community_status
  ON public.community_memberships (community_id, status);
CREATE INDEX idx_community_memberships_user_status
  ON public.community_memberships (user_id, status);

CREATE TRIGGER trg_community_memberships_updated_at
  BEFORE UPDATE ON public.community_memberships
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.community_registration_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  code_hash text NOT NULL UNIQUE,
  label text NOT NULL,
  default_role_key text NOT NULL DEFAULT 'resident' REFERENCES public.roles(key),
  is_active boolean NOT NULL DEFAULT true,
  expires_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_reg_link_non_privileged CHECK (
    default_role_key IN ('resident', 'tenant', 'family_member')
  )
);

ALTER TABLE public.community_registration_links ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_community_reg_links_community_active
  ON public.community_registration_links (community_id, is_active);

CREATE TRIGGER trg_community_registration_links_updated_at
  BEFORE UPDATE ON public.community_registration_links
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.community_access_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  registration_link_id uuid REFERENCES public.community_registration_links(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  email text NOT NULL,
  mobile text NOT NULL,
  unit_label text NOT NULL,
  household_details text,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_access_requests ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_community_access_requests_community_status
  ON public.community_access_requests (community_id, status, created_at DESC);

CREATE TRIGGER trg_community_access_requests_updated_at
  BEFORE UPDATE ON public.community_access_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.community_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  access_request_id uuid REFERENCES public.community_access_requests(id) ON DELETE SET NULL,
  email text NOT NULL,
  role_key text NOT NULL REFERENCES public.roles(key),
  token_hash text NOT NULL UNIQUE,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'expired', 'revoked')),
  expires_at timestamptz NOT NULL,
  invited_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  accepted_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  accepted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_invitation_no_super_admin CHECK (role_key <> 'super_admin')
);

ALTER TABLE public.community_invitations ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_community_invitations_community_status
  ON public.community_invitations (community_id, status, expires_at);
CREATE INDEX idx_community_invitations_email
  ON public.community_invitations (lower(email), status);

CREATE TRIGGER trg_community_invitations_updated_at
  BEFORE UPDATE ON public.community_invitations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- ---------------------------------------------------------------------------
-- 7. Security Audit Logs (Append-Only)
-- ---------------------------------------------------------------------------

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid REFERENCES public.communities(id) ON DELETE CASCADE,
  actor_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  action text NOT NULL,
  target_type text NOT NULL,
  target_id text,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX idx_audit_logs_community_created
  ON public.audit_logs (community_id, created_at DESC);

-- ---------------------------------------------------------------------------
-- 8. Security Helper Functions for RLS
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.profiles p
    WHERE p.id = auth.uid()
      AND p.is_super_admin = true
      AND p.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_active_community_member(target_community_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.community_memberships m
    WHERE m.community_id = target_community_id
      AND m.user_id = auth.uid()
      AND m.status = 'active'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_community_admin(target_community_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.community_memberships m
    JOIN public.roles r ON r.key = m.role_key
    WHERE m.community_id = target_community_id
      AND m.user_id = auth.uid()
      AND m.status = 'active'
      AND r.is_admin = true
      AND r.scope = 'community'
  );
$$;

-- ---------------------------------------------------------------------------
-- 9. Row Level Security Policies (Default Deny + Explicit Policies)
-- ---------------------------------------------------------------------------

-- Roles & Permissions (readable by authenticated users; managed via migrations/service role)
CREATE POLICY "Authenticated users can read roles"
  ON public.roles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can read permissions"
  ON public.permissions FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Authenticated users can read role permissions"
  ON public.role_permissions FOR SELECT
  TO authenticated
  USING (true);

-- Profiles
CREATE POLICY "Users can read own profile or super admin can read all"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (id = auth.uid() OR public.is_super_admin());

CREATE POLICY "Users can update own non-privileged profile fields"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid() AND is_super_admin = false);

-- Communities
CREATE POLICY "Active members or super admins can view communities"
  ON public.communities FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(id));

CREATE POLICY "Only super admins can insert communities"
  ON public.communities FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin());

CREATE POLICY "Super admins or community admins can update community"
  ON public.communities FOR UPDATE
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(id))
  WITH CHECK (public.is_super_admin() OR public.is_community_admin(id));

-- Community Branding
CREATE POLICY "Active members or super admins can read community branding"
  ON public.community_branding FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Community admins or super admins can manage community branding"
  ON public.community_branding FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_community_admin(community_id));

-- Community Creation Requests
CREATE POLICY "Anyone can submit a pending community creation request"
  ON public.community_creation_requests FOR INSERT
  TO anon, authenticated
  WITH CHECK (status = 'pending' AND reviewed_by IS NULL AND reviewed_at IS NULL);

CREATE POLICY "Only super admins can view community creation requests"
  ON public.community_creation_requests FOR SELECT
  TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Only super admins can update community creation requests"
  ON public.community_creation_requests FOR UPDATE
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- Community Memberships
CREATE POLICY "Users read own memberships and admins read community memberships"
  ON public.community_memberships FOR SELECT
  TO authenticated
  USING (
    user_id = auth.uid()
    OR public.is_super_admin()
    OR public.is_community_admin(community_id)
  );

CREATE POLICY "Community admins or super admins can manage memberships"
  ON public.community_memberships FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.is_super_admin() OR public.is_community_admin(community_id))
    AND role_key <> 'super_admin'
  );

CREATE POLICY "Community admins or super admins can update memberships"
  ON public.community_memberships FOR UPDATE
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(community_id))
  WITH CHECK (
    (public.is_super_admin() OR public.is_community_admin(community_id))
    AND role_key <> 'super_admin'
  );

-- Community Registration Links
CREATE POLICY "Community admins manage registration links"
  ON public.community_registration_links FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_community_admin(community_id));

-- Community Access Requests (insert validated server-side via service role/token check)
CREATE POLICY "Community admins view and review access requests"
  ON public.community_access_requests FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(community_id));

CREATE POLICY "Community admins update access requests"
  ON public.community_access_requests FOR UPDATE
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_community_admin(community_id));

-- Community Invitations
CREATE POLICY "Community admins manage invitations or invitee reads own matching email"
  ON public.community_invitations FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_community_admin(community_id)
    OR lower(email) = lower(COALESCE(auth.jwt() ->> 'email', ''))
  );

CREATE POLICY "Community admins create invitations"
  ON public.community_invitations FOR INSERT
  TO authenticated
  WITH CHECK (
    (public.is_super_admin() OR public.is_community_admin(community_id))
    AND role_key <> 'super_admin'
  );

CREATE POLICY "Community admins update invitations"
  ON public.community_invitations FOR UPDATE
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(community_id))
  WITH CHECK (
    (public.is_super_admin() OR public.is_community_admin(community_id))
    AND role_key <> 'super_admin'
  );

-- Audit Logs (read-only for authorized admins; inserts performed server-side)
CREATE POLICY "Super admins or community admins read relevant audit logs"
  ON public.audit_logs FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR (community_id IS NOT NULL AND public.is_community_admin(community_id))
  );
