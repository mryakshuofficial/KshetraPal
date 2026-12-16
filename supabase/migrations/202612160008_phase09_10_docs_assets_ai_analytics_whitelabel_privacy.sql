-- KshetraPal OS — Phase 09 & 10: Documents, Assets, AI Importer,
-- Automation Workflows, White-Label Extensions, Sustainability & Privacy Rights.

-- ---------------------------------------------------------------------------
-- 1. Documents & Asset Lifecycle Management
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.community_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (
    category IN (
      'legal',
      'resident',
      'property',
      'rental_agreement',
      'financial_receipt',
      'meeting',
      'staff',
      'emergency'
    )
  ),
  title text NOT NULL,
  description text,
  visibility text NOT NULL DEFAULT 'committee_only' CHECK (
    visibility IN ('community_all', 'committee_only', 'owner_only', 'restricted_private')
  ),
  owner_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  storage_path text NOT NULL,
  mime_type text NOT NULL,
  file_size_bytes integer NOT NULL CHECK (file_size_bytes > 0 AND file_size_bytes <= 20971520),
  current_version integer NOT NULL DEFAULT 1 CHECK (current_version >= 1),
  expires_on date,
  created_by_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_documents ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_community_documents_lookup
  ON public.community_documents (community_id, category, visibility, created_at DESC);

CREATE TRIGGER trg_community_documents_updated_at
  BEFORE UPDATE ON public.community_documents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Documents scoped strictly by visibility and membership"
  ON public.community_documents FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR owner_membership_id = public.current_community_membership_id(community_id)
    OR (
      visibility = 'community_all'
      AND public.is_active_community_member(community_id)
    )
  );

CREATE POLICY "Authorized admins and members upload scoped documents"
  ON public.community_documents FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR owner_membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR (
      public.is_active_community_member(community_id)
      AND owner_membership_id = public.current_community_membership_id(community_id)
      AND visibility IN ('owner_only', 'restricted_private')
    )
  );

CREATE TABLE IF NOT EXISTS public.document_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  document_id uuid NOT NULL REFERENCES public.community_documents(id) ON DELETE CASCADE,
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  version_number integer NOT NULL CHECK (version_number >= 1),
  storage_path text NOT NULL,
  change_note text,
  uploaded_by_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (document_id, version_number)
);

ALTER TABLE public.document_versions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Document versions follow parent document access"
  ON public.document_versions FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR EXISTS (
      SELECT 1 FROM public.community_documents d
      WHERE d.id = document_versions.document_id
        AND (
          d.owner_membership_id = public.current_community_membership_id(community_id)
          OR (d.visibility = 'community_all' AND public.is_active_community_member(community_id))
        )
    )
  );

CREATE POLICY "Authorized document versions inserted by owner or admin"
  ON public.document_versions FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR uploaded_by_membership_id = public.current_community_membership_id(community_id)
  );

CREATE TABLE IF NOT EXISTS public.community_assets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  asset_tag text NOT NULL,
  name text NOT NULL,
  category text NOT NULL,
  location_text text NOT NULL,
  purchase_date date,
  purchase_cost numeric(12, 2) CHECK (purchase_cost IS NULL OR purchase_cost >= 0),
  vendor_name text,
  warranty_until date,
  amc_provider text,
  amc_until date,
  assigned_to_staff_id uuid REFERENCES public.community_staff(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'under_maintenance', 'retired', 'disposed')
  ),
  disposal_note text,
  disposed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, asset_tag)
);

ALTER TABLE public.community_assets ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_community_assets_updated_at
  BEFORE UPDATE ON public.community_assets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Assets managed by operations admins and read by community staff"
  ON public.community_assets FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['staff', 'security_guard'])
  );

CREATE POLICY "Assets modified by operations admins only"
  ON public.community_assets FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

CREATE TABLE IF NOT EXISTS public.asset_maintenance_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  asset_id uuid NOT NULL REFERENCES public.community_assets(id) ON DELETE CASCADE,
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  log_type text NOT NULL CHECK (log_type IN ('scheduled', 'repair', 'inspection')),
  summary text NOT NULL,
  cost numeric(10, 2) NOT NULL DEFAULT 0 CHECK (cost >= 0),
  performed_on date NOT NULL DEFAULT CURRENT_DATE,
  logged_by_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.asset_maintenance_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Asset maintenance logs readable by admins and staff"
  ON public.asset_maintenance_logs FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['staff'])
  );

CREATE POLICY "Asset maintenance logs created by admins"
  ON public.asset_maintenance_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

-- ---------------------------------------------------------------------------
-- 2. AI Import Batches & Automation Workflow Engine
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.import_batches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  uploaded_by_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  import_target text NOT NULL CHECK (import_target IN ('properties', 'assets', 'staff')),
  source_format text NOT NULL DEFAULT 'csv' CHECK (source_format IN ('csv', 'excel_csv', 'pdf_text')),
  status text NOT NULL DEFAULT 'previewed' CHECK (
    status IN ('previewed', 'committed', 'rolled_back', 'failed')
  ),
  column_mapping jsonb NOT NULL DEFAULT '{}'::jsonb,
  preview_rows jsonb NOT NULL DEFAULT '[]'::jsonb,
  error_rows jsonb NOT NULL DEFAULT '[]'::jsonb,
  committed_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.import_batches ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_import_batches_updated_at
  BEFORE UPDATE ON public.import_batches
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Import batches restricted to operations admins"
  ON public.import_batches FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

CREATE TABLE IF NOT EXISTS public.automation_workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  name text NOT NULL,
  trigger_event text NOT NULL CHECK (
    trigger_event IN (
      'bill_due_reminder',
      'complaint_sla_escalation',
      'staff_attendance_alert',
      'rental_agreement_expiry',
      'senior_missed_checkin',
      'visitor_pending_approval',
      'event_upcoming_reminder'
    )
  ),
  condition_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  action_type text NOT NULL CHECK (
    action_type IN ('create_notice_draft', 'record_reminder_digest', 'escalate_to_admin', 'flag_security_desk')
  ),
  action_config jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_enabled boolean NOT NULL DEFAULT true,
  retry_limit integer NOT NULL DEFAULT 2 CHECK (retry_limit BETWEEN 0 AND 5),
  created_by_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.automation_workflows ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_automation_workflows_updated_at
  BEFORE UPDATE ON public.automation_workflows
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Automation workflows managed by operations admins"
  ON public.automation_workflows FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

CREATE TABLE IF NOT EXISTS public.automation_executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  workflow_id uuid NOT NULL REFERENCES public.automation_workflows(id) ON DELETE CASCADE,
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'succeeded', 'retrying', 'failed')),
  attempt_count integer NOT NULL DEFAULT 1 CHECK (attempt_count >= 1),
  trigger_payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  result_summary jsonb NOT NULL DEFAULT '{}'::jsonb,
  error_message text,
  executed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.automation_executions ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Automation executions managed by operations admins"
  ON public.automation_executions FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id));

-- ---------------------------------------------------------------------------
-- 3. White-Label Extensions, SaaS Usage Limits, Sustainability & Privacy Rights
-- ---------------------------------------------------------------------------

ALTER TABLE public.community_branding
  ADD COLUMN IF NOT EXISTS accent_color text,
  ADD COLUMN IF NOT EXISTS custom_domain text,
  ADD COLUMN IF NOT EXISTS subdomain_slug text UNIQUE,
  ADD COLUMN IF NOT EXISTS css_overrides jsonb NOT NULL DEFAULT '{}'::jsonb;

ALTER TABLE public.community_modules
  ADD COLUMN IF NOT EXISTS usage_limit integer CHECK (usage_limit IS NULL OR usage_limit > 0),
  ADD COLUMN IF NOT EXISTS current_usage integer NOT NULL DEFAULT 0 CHECK (current_usage >= 0);

CREATE TABLE IF NOT EXISTS public.sustainability_metrics (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (
    category IN ('solar', 'rainwater', 'waste', 'water_conservation', 'recycling')
  ),
  metric_label text NOT NULL,
  metric_value numeric(12, 2) NOT NULL CHECK (metric_value >= 0),
  unit text NOT NULL,
  recorded_on date NOT NULL DEFAULT CURRENT_DATE,
  verified_by_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sustainability_metrics ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sustainability metrics readable by members"
  ON public.sustainability_metrics FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Sustainability metrics managed by admins"
  ON public.sustainability_metrics FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

CREATE TABLE IF NOT EXISTS public.community_initiatives (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  initiative_type text NOT NULL CHECK (
    initiative_type IN ('volunteering', 'senior_assistance', 'kids_activity', 'skill_exchange', 'eco_drive')
  ),
  title text NOT NULL,
  description text NOT NULL,
  scheduled_for timestamptz,
  points_reward integer NOT NULL DEFAULT 10 CHECK (points_reward BETWEEN 0 AND 500),
  participant_count integer NOT NULL DEFAULT 0 CHECK (participant_count >= 0),
  organizer_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_initiatives ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_community_initiatives_updated_at
  BEFORE UPDATE ON public.community_initiatives
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Initiatives readable by active members"
  ON public.community_initiatives FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Initiatives created by active members"
  ON public.community_initiatives FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_community_member(community_id)
      AND organizer_membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE POLICY "Initiatives updated by organizer or admin"
  ON public.community_initiatives FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR organizer_membership_id = public.current_community_membership_id(community_id)
  );

CREATE TABLE IF NOT EXISTS public.privacy_data_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_type text NOT NULL CHECK (request_type IN ('export', 'correction', 'deletion')),
  details text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'completed', 'rejected')),
  reviewed_by_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.privacy_data_requests ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_privacy_data_requests_updated_at
  BEFORE UPDATE ON public.privacy_data_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Privacy requests readable by requester or admin"
  ON public.privacy_data_requests FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR user_id = auth.uid()
  );

CREATE POLICY "Members submit own privacy requests"
  ON public.privacy_data_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_community_member(community_id)
      AND user_id = auth.uid()
      AND membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE POLICY "Admins resolve privacy requests"
  ON public.privacy_data_requests FOR UPDATE
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id));

CREATE TABLE IF NOT EXISTS public.sensitive_access_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  actor_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  subject_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  data_category text NOT NULL CHECK (
    data_category IN ('medical_blood', 'child_safety', 'staff_passport', 'privacy_export')
  ),
  purpose text NOT NULL,
  accessed_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.sensitive_access_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Sensitive access logs strictly restricted to admins and subject"
  ON public.sensitive_access_logs FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR subject_membership_id = public.current_community_membership_id(community_id)
  );

CREATE POLICY "Sensitive access logs inserted server-side or by authenticated actors"
  ON public.sensitive_access_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin() OR actor_user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 4. Permissions Extension
-- ---------------------------------------------------------------------------

INSERT INTO public.permissions (key, description)
VALUES
  ('community.safety.manage', 'Manage SOS alerts, senior check-in escalations, and child safety gate workflows'),
  ('community.documents.manage', 'Manage community document vault, expiry alerts, assets, and data imports'),
  ('community.automation.manage', 'Configure automation rules, retries, and community sustainability metrics'),
  ('community.branding.manage', 'Configure white-label branding, theme tokens, and tenant domain settings')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role_key, permission_key)
VALUES
  ('community_owner', 'community.safety.manage'),
  ('community_owner', 'community.documents.manage'),
  ('community_owner', 'community.automation.manage'),
  ('community_owner', 'community.branding.manage'),
  ('secretary', 'community.safety.manage'),
  ('secretary', 'community.documents.manage'),
  ('secretary', 'community.automation.manage'),
  ('chairman', 'community.safety.manage'),
  ('chairman', 'community.documents.manage'),
  ('committee_member', 'community.documents.manage'),
  ('security_guard', 'community.safety.manage')
ON CONFLICT (role_key, permission_key) DO NOTHING;
