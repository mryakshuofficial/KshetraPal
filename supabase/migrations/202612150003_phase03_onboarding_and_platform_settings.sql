-- KshetraPal OS — Phase 03: Onboarding Extensions, Platform Settings & RLS Refinements

-- ---------------------------------------------------------------------------
-- 1. Platform Settings (System Configuration Reference)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.platform_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key text NOT NULL UNIQUE,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  description text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_platform_settings_updated_at
  BEFORE UPDATE ON public.platform_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Only super admins can read platform settings"
  ON public.platform_settings FOR SELECT
  TO authenticated
  USING (public.is_super_admin());

CREATE POLICY "Only super admins can manage platform settings"
  ON public.platform_settings FOR ALL
  TO authenticated
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());

-- ---------------------------------------------------------------------------
-- 2. Extend Community Creation Requests (Rejection Reason + Created Link)
-- ---------------------------------------------------------------------------

ALTER TABLE public.community_creation_requests
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS created_community_id uuid REFERENCES public.communities(id) ON DELETE SET NULL;

-- ---------------------------------------------------------------------------
-- 3. Extend Resident Access Requests (Property, Household, Optional & Consent)
-- ---------------------------------------------------------------------------

ALTER TABLE public.community_access_requests
  ADD COLUMN IF NOT EXISTS building_block text,
  ADD COLUMN IF NOT EXISTS floor_number text,
  ADD COLUMN IF NOT EXISTS property_type text,
  ADD COLUMN IF NOT EXISTS occupancy_type text CHECK (occupancy_type IS NULL OR occupancy_type IN ('owner', 'tenant')),
  ADD COLUMN IF NOT EXISTS household_size integer CHECK (household_size IS NULL OR (household_size >= 1 AND household_size <= 50)),
  ADD COLUMN IF NOT EXISTS relationship text,
  ADD COLUMN IF NOT EXISTS occupation text,
  ADD COLUMN IF NOT EXISTS household_members jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS vehicles jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS emergency_contact jsonb,
  ADD COLUMN IF NOT EXISTS blood_group text,
  ADD COLUMN IF NOT EXISTS blood_group_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS professional_skills text,
  ADD COLUMN IF NOT EXISTS privacy_consent boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS consent_recorded_at timestamptz,
  ADD COLUMN IF NOT EXISTS correction_request_note text,
  ADD COLUMN IF NOT EXISTS rejection_reason text;

-- ---------------------------------------------------------------------------
-- 4. Index & Profile Update Policy Refinement
-- ---------------------------------------------------------------------------

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at
  ON public.audit_logs (created_at DESC);

DROP POLICY IF EXISTS "Users can update own non-privileged profile fields" ON public.profiles;

-- Privilege columns (is_super_admin, status) remain strictly guarded by trg_profiles_guard_privileges.
CREATE POLICY "Users can update own non-privileged profile fields"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (id = auth.uid())
  WITH CHECK (id = auth.uid());
