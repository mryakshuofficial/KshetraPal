-- KshetraPal OS — Phase 05B: Visitors & Security + Staff + Communication + RBAC Permissions

-- ---------------------------------------------------------------------------
-- 1. Security Helper for Guard / Staff Scoped Access
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_security_operator(target_community_id uuid)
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
      AND m.role_key IN ('community_owner', 'secretary', 'chairman', 'committee_member', 'security_guard')
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. Visitors, Guest Passes, QR Scan Logs, Deliveries & Domestic Help
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.visitors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  host_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  visitor_type text NOT NULL CHECK (visitor_type IN ('pre_approved', 'walk_in')),
  visitor_name text NOT NULL,
  visitor_phone text,
  id_type text,
  id_last4 text,
  purpose text NOT NULL,
  vehicle_number text,
  approval_status text NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  status text NOT NULL DEFAULT 'expected' CHECK (status IN ('expected', 'checked_in', 'checked_out', 'cancelled')),
  expected_at timestamptz,
  checked_in_at timestamptz,
  checked_out_at timestamptz,
  logged_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.visitors ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_visitors_community_status
  ON public.visitors (community_id, status, created_at DESC);

CREATE TRIGGER trg_visitors_updated_at
  BEFORE UPDATE ON public.visitors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Security operators or host residents read visitors"
  ON public.visitors FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_security_operator(community_id)
    OR (property_id IS NOT NULL AND public.is_property_resident_member(community_id, property_id))
  );

CREATE POLICY "Security operators or residents manage visitors"
  ON public.visitors FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_security_operator(community_id)
    OR (property_id IS NOT NULL AND public.is_property_resident_member(community_id, property_id))
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_security_operator(community_id)
    OR (property_id IS NOT NULL AND public.is_property_resident_member(community_id, property_id))
  );

CREATE TABLE IF NOT EXISTS public.guest_passes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  host_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  guest_name text NOT NULL,
  guest_phone text,
  token_hash text NOT NULL UNIQUE,
  pass_mode text NOT NULL DEFAULT 'single_use' CHECK (pass_mode IN ('single_use', 'multi_use')),
  max_uses integer NOT NULL DEFAULT 1 CHECK (max_uses >= 1 AND max_uses <= 100),
  use_count integer NOT NULL DEFAULT 0 CHECK (use_count >= 0),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'used', 'expired', 'revoked')),
  valid_from timestamptz NOT NULL DEFAULT now(),
  expires_at timestamptz NOT NULL,
  revoked_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  revoked_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.guest_passes ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_guest_passes_community_status
  ON public.guest_passes (community_id, status, expires_at);

CREATE TRIGGER trg_guest_passes_updated_at
  BEFORE UPDATE ON public.guest_passes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Security operators or host property members manage guest passes"
  ON public.guest_passes FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_security_operator(community_id)
    OR public.is_property_resident_member(community_id, property_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_security_operator(community_id)
    OR public.is_property_resident_member(community_id, property_id)
  );

CREATE TABLE IF NOT EXISTS public.qr_scan_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  guest_pass_id uuid REFERENCES public.guest_passes(id) ON DELETE SET NULL,
  outcome text NOT NULL CHECK (outcome IN ('accepted', 'expired', 'revoked', 'exhausted', 'invalid')),
  scanned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  scanned_at timestamptz NOT NULL DEFAULT now(),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.qr_scan_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Security operators read and insert QR scan events"
  ON public.qr_scan_events FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_security_operator(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_security_operator(community_id));

CREATE TABLE IF NOT EXISTS public.deliveries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  delivery_type text NOT NULL CHECK (delivery_type IN ('food', 'courier', 'ecommerce', 'service')),
  vendor_name text NOT NULL,
  tracking_ref text,
  courier_person_name text,
  courier_phone text,
  status text NOT NULL DEFAULT 'at_gate' CHECK (status IN ('at_gate', 'notified', 'collected', 'returned')),
  checked_in_at timestamptz NOT NULL DEFAULT now(),
  checked_out_at timestamptz,
  logged_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.deliveries ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_deliveries_community_status
  ON public.deliveries (community_id, status, checked_in_at DESC);

CREATE TRIGGER trg_deliveries_updated_at
  BEFORE UPDATE ON public.deliveries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Security operators or target residents read deliveries"
  ON public.deliveries FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_security_operator(community_id)
    OR (property_id IS NOT NULL AND public.is_property_resident_member(community_id, property_id))
  );

CREATE POLICY "Security operators manage deliveries"
  ON public.deliveries FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_security_operator(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_security_operator(community_id));

CREATE TABLE IF NOT EXISTS public.domestic_help_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  full_name text NOT NULL,
  phone text,
  service_category text NOT NULL,
  verification_status text NOT NULL DEFAULT 'pending' CHECK (verification_status IN ('pending', 'verified', 'suspended')),
  id_document_ref text,
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.domestic_help_profiles ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_domestic_help_profiles_updated_at
  BEFORE UPDATE ON public.domestic_help_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Private domestic help details restricted to security operators and admins.
CREATE POLICY "Only security operators and admins access domestic help profiles"
  ON public.domestic_help_profiles FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_security_operator(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_security_operator(community_id));

CREATE TABLE IF NOT EXISTS public.domestic_help_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  domestic_help_id uuid NOT NULL REFERENCES public.domestic_help_profiles(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (domestic_help_id, property_id)
);

ALTER TABLE public.domestic_help_assignments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Security operators or assigned residents read help assignments"
  ON public.domestic_help_assignments FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_security_operator(community_id)
    OR public.is_property_resident_member(community_id, property_id)
  );

CREATE POLICY "Security operators manage help assignments"
  ON public.domestic_help_assignments FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_security_operator(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_security_operator(community_id));

CREATE TABLE IF NOT EXISTS public.domestic_help_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  domestic_help_id uuid NOT NULL REFERENCES public.domestic_help_profiles(id) ON DELETE CASCADE,
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  entry_at timestamptz NOT NULL DEFAULT now(),
  exit_at timestamptz,
  logged_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.domestic_help_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Security operators manage domestic help logs"
  ON public.domestic_help_logs FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_security_operator(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_security_operator(community_id));

CREATE TABLE IF NOT EXISTS public.security_incidents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  title text NOT NULL,
  severity text NOT NULL DEFAULT 'medium' CHECK (severity IN ('low', 'medium', 'high', 'critical')),
  description text NOT NULL,
  reported_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'investigating', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.security_incidents ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_security_incidents_updated_at
  BEFORE UPDATE ON public.security_incidents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Security operators manage security incidents"
  ON public.security_incidents FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_security_operator(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_security_operator(community_id));

-- ---------------------------------------------------------------------------
-- 3. Staff Management & Restricted Salary Records
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.community_staff (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  email text,
  phone text NOT NULL,
  designation text NOT NULL,
  department text NOT NULL,
  employment_status text NOT NULL DEFAULT 'active' CHECK (employment_status IN ('active', 'on_leave', 'inactive', 'terminated')),
  joining_date date NOT NULL DEFAULT CURRENT_DATE,
  shift_schedule text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_staff ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_community_staff_community_dept
  ON public.community_staff (community_id, department, employment_status);

CREATE TRIGGER trg_community_staff_updated_at
  BEFORE UPDATE ON public.community_staff
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Operations admins or self staff read staff profiles"
  ON public.community_staff FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR EXISTS (
      SELECT 1 FROM public.community_memberships m
      WHERE m.id = membership_id AND m.user_id = auth.uid() AND m.status = 'active'
    )
  );

CREATE POLICY "Only operations admins manage staff profiles"
  ON public.community_staff FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

-- Now attach FK on complaints.assigned_to_staff_id cleanly
ALTER TABLE public.complaints
  ADD CONSTRAINT fk_complaints_assigned_staff
  FOREIGN KEY (assigned_to_staff_id) REFERENCES public.community_staff(id) ON DELETE SET NULL;

CREATE POLICY "Assigned staff read assigned complaints"
  ON public.complaints FOR SELECT
  TO authenticated
  USING (
    complaints.assigned_to_staff_id IS NOT NULL
    AND EXISTS (
      SELECT 1 FROM public.community_staff s
      JOIN public.community_memberships m ON m.id = s.membership_id
      WHERE s.id = complaints.assigned_to_staff_id
        AND s.community_id = complaints.community_id
        AND m.user_id = auth.uid()
        AND m.status = 'active'
    )
  );

CREATE TABLE IF NOT EXISTS public.staff_attendance (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.community_staff(id) ON DELETE CASCADE,
  attendance_date date NOT NULL,
  status text NOT NULL CHECK (status IN ('present', 'absent', 'half_day', 'on_leave')),
  check_in_at timestamptz,
  check_out_at timestamptz,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_id, attendance_date)
);

ALTER TABLE public.staff_attendance ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Operations admins or own staff read attendance"
  ON public.staff_attendance FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR EXISTS (
      SELECT 1 FROM public.community_staff s
      JOIN public.community_memberships m ON m.id = s.membership_id
      WHERE s.id = staff_id AND m.user_id = auth.uid() AND m.status = 'active'
    )
  );

CREATE POLICY "Operations admins manage staff attendance"
  ON public.staff_attendance FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

CREATE TABLE IF NOT EXISTS public.staff_leave_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.community_staff(id) ON DELETE CASCADE,
  leave_type text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.staff_leave_requests ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_staff_leave_requests_updated_at
  BEFORE UPDATE ON public.staff_leave_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Operations admins or own staff manage leave requests"
  ON public.staff_leave_requests FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR EXISTS (
      SELECT 1 FROM public.community_staff s
      JOIN public.community_memberships m ON m.id = s.membership_id
      WHERE s.id = staff_id AND m.user_id = auth.uid() AND m.status = 'active'
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR EXISTS (
      SELECT 1 FROM public.community_staff s
      JOIN public.community_memberships m ON m.id = s.membership_id
      WHERE s.id = staff_id AND m.user_id = auth.uid() AND m.status = 'active'
    )
  );

CREATE TABLE IF NOT EXISTS public.staff_tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.community_staff(id) ON DELETE CASCADE,
  complaint_id uuid REFERENCES public.complaints(id) ON DELETE SET NULL,
  title text NOT NULL,
  description text,
  due_at timestamptz,
  status text NOT NULL DEFAULT 'assigned' CHECK (status IN ('assigned', 'in_progress', 'completed', 'cancelled')),
  completion_notes text,
  completed_at timestamptz,
  assigned_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.staff_tasks ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_staff_tasks_updated_at
  BEFORE UPDATE ON public.staff_tasks
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Operations admins or assigned staff manage tasks"
  ON public.staff_tasks FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR EXISTS (
      SELECT 1 FROM public.community_staff s
      JOIN public.community_memberships m ON m.id = s.membership_id
      WHERE s.id = staff_id AND m.user_id = auth.uid() AND m.status = 'active'
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR EXISTS (
      SELECT 1 FROM public.community_staff s
      JOIN public.community_memberships m ON m.id = s.membership_id
      WHERE s.id = staff_id AND m.user_id = auth.uid() AND m.status = 'active'
    )
  );

CREATE TABLE IF NOT EXISTS public.staff_salaries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  staff_id uuid NOT NULL REFERENCES public.community_staff(id) ON DELETE CASCADE,
  pay_period text NOT NULL CHECK (pay_period ~ '^\d{4}-\d{2}$'),
  base_salary numeric(12, 2) NOT NULL CHECK (base_salary >= 0),
  allowances numeric(12, 2) NOT NULL DEFAULT 0 CHECK (allowances >= 0),
  deductions numeric(12, 2) NOT NULL DEFAULT 0 CHECK (deductions >= 0),
  net_pay numeric(12, 2) GENERATED ALWAYS AS (GREATEST(0, base_salary + allowances - deductions)) STORED,
  currency text NOT NULL DEFAULT 'INR' CHECK (length(currency) = 3),
  payment_status text NOT NULL DEFAULT 'scheduled' CHECK (payment_status IN ('scheduled', 'paid')),
  payment_reference text,
  paid_at timestamptz,
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (staff_id, pay_period)
);

ALTER TABLE public.staff_salaries ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_staff_salaries_updated_at
  BEFORE UPDATE ON public.staff_salaries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Sensitive salary records strictly limited to finance/admin roles.
CREATE POLICY "Only finance admins manage staff salary records"
  ON public.staff_salaries FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_finance_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_finance_admin(community_id));

-- ---------------------------------------------------------------------------
-- 4. Communication: Notice Board, Polls & Meetings
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.community_notices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL,
  category text NOT NULL CHECK (
    category IN ('general', 'maintenance', 'water_shutdown', 'electricity_alert', 'event', 'meeting', 'emergency')
  ),
  priority text NOT NULL DEFAULT 'normal' CHECK (priority IN ('normal', 'high', 'emergency')),
  status text NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'scheduled', 'published', 'expired')),
  target_scope text NOT NULL DEFAULT 'all' CHECK (target_scope IN ('all', 'buildings', 'roles')),
  target_building_ids jsonb NOT NULL DEFAULT '[]'::jsonb,
  target_roles jsonb NOT NULL DEFAULT '[]'::jsonb,
  attachment_paths jsonb NOT NULL DEFAULT '[]'::jsonb,
  publish_at timestamptz,
  expires_at timestamptz,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_notices ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_community_notices_community_status
  ON public.community_notices (community_id, status, priority, created_at DESC);

CREATE TRIGGER trg_community_notices_updated_at
  BEFORE UPDATE ON public.community_notices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Members read published community notices"
  ON public.community_notices FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR (public.is_active_community_member(community_id) AND status = 'published')
  );

CREATE POLICY "Only operations admins manage notices"
  ON public.community_notices FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

CREATE TABLE IF NOT EXISTS public.notice_read_receipts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  notice_id uuid NOT NULL REFERENCES public.community_notices(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  read_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (notice_id, user_id)
);

ALTER TABLE public.notice_read_receipts ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users record own read receipts and admins read all"
  ON public.notice_read_receipts FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR user_id = auth.uid()
  )
  WITH CHECK (public.is_active_community_member(community_id) AND user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.community_polls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  title text NOT NULL,
  description text,
  options jsonb NOT NULL DEFAULT '[]'::jsonb,
  eligible_roles jsonb NOT NULL DEFAULT '[]'::jsonb,
  opens_at timestamptz NOT NULL DEFAULT now(),
  closes_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('draft', 'open', 'closed')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_polls ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_community_polls_updated_at
  BEFORE UPDATE ON public.community_polls
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Members read community polls"
  ON public.community_polls FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Only operations admins manage polls"
  ON public.community_polls FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

CREATE TABLE IF NOT EXISTS public.poll_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  poll_id uuid NOT NULL REFERENCES public.community_polls(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  option_id text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (poll_id, user_id)
);

ALTER TABLE public.poll_votes ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read poll vote counts or own vote"
  ON public.poll_votes FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Active members submit one vote per poll"
  ON public.poll_votes FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_community_member(community_id) AND user_id = auth.uid());

CREATE TABLE IF NOT EXISTS public.community_meetings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  title text NOT NULL,
  meeting_type text NOT NULL DEFAULT 'committee',
  scheduled_at timestamptz NOT NULL,
  location text NOT NULL,
  agenda text NOT NULL,
  attendees jsonb NOT NULL DEFAULT '[]'::jsonb,
  minutes text,
  decisions jsonb NOT NULL DEFAULT '[]'::jsonb,
  action_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_meetings ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_community_meetings_updated_at
  BEFORE UPDATE ON public.community_meetings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Members read community meetings"
  ON public.community_meetings FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Only operations admins manage meetings"
  ON public.community_meetings FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

-- ---------------------------------------------------------------------------
-- 5. Module Permissions Matrix Seed
-- ---------------------------------------------------------------------------

INSERT INTO public.permissions (key, description)
VALUES
  ('community.finance.view', 'View community finance summaries and billing'),
  ('community.finance.manage', 'Generate bills, record payments, adjustments, and expenses'),
  ('community.complaints.manage', 'Triage, assign, and resolve community complaints'),
  ('community.security.manage', 'Manage gate visitors, deliveries, QR passes, and incidents'),
  ('community.staff.manage', 'Manage community staff, shifts, attendance, and tasks'),
  ('community.staff.salary.manage', 'Manage restricted staff salary records'),
  ('community.communication.manage', 'Publish notices, polls, and meeting minutes')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role_key, permission_key)
VALUES
  ('community_owner', 'community.finance.view'),
  ('community_owner', 'community.finance.manage'),
  ('community_owner', 'community.complaints.manage'),
  ('community_owner', 'community.security.manage'),
  ('community_owner', 'community.staff.manage'),
  ('community_owner', 'community.staff.salary.manage'),
  ('community_owner', 'community.communication.manage'),
  ('secretary', 'community.finance.view'),
  ('secretary', 'community.complaints.manage'),
  ('secretary', 'community.security.manage'),
  ('secretary', 'community.staff.manage'),
  ('secretary', 'community.staff.salary.manage'),
  ('secretary', 'community.communication.manage'),
  ('chairman', 'community.finance.view'),
  ('chairman', 'community.complaints.manage'),
  ('chairman', 'community.communication.manage'),
  ('treasurer', 'community.finance.view'),
  ('treasurer', 'community.finance.manage'),
  ('treasurer', 'community.staff.salary.manage'),
  ('committee_member', 'community.complaints.manage'),
  ('committee_member', 'community.communication.manage'),
  ('security_guard', 'community.security.manage')
ON CONFLICT (role_key, permission_key) DO NOTHING;
