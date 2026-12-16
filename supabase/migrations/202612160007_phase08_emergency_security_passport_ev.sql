-- KshetraPal OS — Phase 08: Emergency & SOS, Smart Security PWA Sync,
-- Universal Staff Passport, and Advanced EV Charging.

CREATE OR REPLACE FUNCTION public.has_community_role(
  target_community_id uuid,
  allowed_roles text[]
)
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
      AND m.role_key = ANY (allowed_roles)
  );
$$;

-- ---------------------------------------------------------------------------
-- 1. Emergency & SOS Alerts
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.emergency_sos_alerts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  triggered_by_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  emergency_type text NOT NULL CHECK (
    emergency_type IN ('medical', 'fire', 'security', 'lift_entrapment', 'other')
  ),
  custom_type_label text,
  location_note text NOT NULL,
  status text NOT NULL DEFAULT 'triggered' CHECK (
    status IN ('triggered', 'acknowledged', 'responding', 'resolved', 'false_alarm')
  ),
  responder_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  resolution_note text,
  dispatch_channel_note text NOT NULL DEFAULT 'Community security & emergency contact log (external ambulance/fire gateway unconfigured)',
  acknowledged_at timestamptz,
  resolved_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.emergency_sos_alerts ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_sos_alerts_community_status
  ON public.emergency_sos_alerts (community_id, status, created_at DESC);

CREATE TRIGGER trg_sos_alerts_updated_at
  BEFORE UPDATE ON public.emergency_sos_alerts
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "SOS alerts readable by triggerer, security guards, and operations admins"
  ON public.emergency_sos_alerts FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
    OR triggered_by_membership_id = public.current_community_membership_id(community_id)
  );

CREATE POLICY "Active community members can trigger SOS alert"
  ON public.emergency_sos_alerts FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_community_member(community_id)
      AND triggered_by_membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE POLICY "Security guards and admins update SOS response"
  ON public.emergency_sos_alerts FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
    OR triggered_by_membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
    OR triggered_by_membership_id = public.current_community_membership_id(community_id)
  );

-- ---------------------------------------------------------------------------
-- 2. Opt-in Blood Donor Directory & Requests
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.blood_donor_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  blood_group text NOT NULL CHECK (
    blood_group IN ('A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-')
  ),
  is_available boolean NOT NULL DEFAULT true,
  consent_granted boolean NOT NULL DEFAULT false,
  last_donated_date date,
  contact_preference text NOT NULL DEFAULT 'in_app_request' CHECK (
    contact_preference IN ('in_app_request', 'emergency_only_intercom')
  ),
  consent_withdrawn_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, membership_id)
);

ALTER TABLE public.blood_donor_profiles ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_blood_donor_profiles_updated_at
  BEFORE UPDATE ON public.blood_donor_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Blood donor records strictly opt-in or self/admin"
  ON public.blood_donor_profiles FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
    OR (
      public.is_active_community_member(community_id)
      AND consent_granted = true
      AND is_available = true
    )
  );

CREATE POLICY "Members manage own blood donor opt-in"
  ON public.blood_donor_profiles FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_community_member(community_id)
      AND membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE TABLE IF NOT EXISTS public.blood_donation_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  requester_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  donor_profile_id uuid NOT NULL REFERENCES public.blood_donor_profiles(id) ON DELETE CASCADE,
  blood_group_needed text NOT NULL,
  urgency text NOT NULL DEFAULT 'urgent' CHECK (urgency IN ('routine', 'urgent', 'critical')),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'accepted', 'declined', 'fulfilled', 'cancelled')
  ),
  note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.blood_donation_requests ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_blood_donation_requests_updated_at
  BEFORE UPDATE ON public.blood_donation_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Donation requests visible to requester, donor, or admin"
  ON public.blood_donation_requests FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR requester_membership_id = public.current_community_membership_id(community_id)
    OR EXISTS (
      SELECT 1 FROM public.blood_donor_profiles b
      WHERE b.id = blood_donation_requests.donor_profile_id
        AND b.membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE POLICY "Active members submit blood donation requests"
  ON public.blood_donation_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_community_member(community_id)
      AND requester_membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE POLICY "Participants update blood donation requests"
  ON public.blood_donation_requests FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR requester_membership_id = public.current_community_membership_id(community_id)
    OR EXISTS (
      SELECT 1 FROM public.blood_donor_profiles b
      WHERE b.id = blood_donation_requests.donor_profile_id
        AND b.membership_id = public.current_community_membership_id(community_id)
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Senior Citizen Safety Check-ins & Kids Authorized Exit Verification
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.senior_safety_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  schedule_hour integer NOT NULL DEFAULT 10 CHECK (schedule_hour BETWEEN 5 AND 22),
  checked_in_date date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'checked_in' CHECK (
    status IN ('checked_in', 'missed', 'escalated', 'resolved')
  ),
  note text,
  escalated_to_security_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, membership_id, checked_in_date)
);

ALTER TABLE public.senior_safety_checkins ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_senior_safety_checkins_updated_at
  BEFORE UPDATE ON public.senior_safety_checkins
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Senior checkins readable by self, security, and admins"
  ON public.senior_safety_checkins FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
    OR membership_id = public.current_community_membership_id(community_id)
  );

CREATE POLICY "Members log own senior checkins or security escalates"
  ON public.senior_safety_checkins FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
    OR membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
    OR (
      public.is_active_community_member(community_id)
      AND membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE TABLE IF NOT EXISTS public.child_safety_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  parent_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  child_name text NOT NULL,
  age_years integer NOT NULL CHECK (age_years BETWEEN 1 AND 17),
  authorized_guardians jsonb NOT NULL DEFAULT '[]'::jsonb,
  exit_alert_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.child_safety_profiles ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_child_safety_profiles_updated_at
  BEFORE UPDATE ON public.child_safety_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Child safety profiles strictly restricted to parent, guard, and admin"
  ON public.child_safety_profiles FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
    OR parent_membership_id = public.current_community_membership_id(community_id)
  );

CREATE POLICY "Parents manage own child safety profiles"
  ON public.child_safety_profiles FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR parent_membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_community_member(community_id)
      AND parent_membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE TABLE IF NOT EXISTS public.child_exit_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  child_profile_id uuid NOT NULL REFERENCES public.child_safety_profiles(id) ON DELETE CASCADE,
  guardian_name text NOT NULL,
  gate_name text NOT NULL DEFAULT 'Main Gate',
  status text NOT NULL DEFAULT 'pending_parent' CHECK (
    status IN ('pending_parent', 'approved', 'denied', 'completed')
  ),
  verified_by_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.child_exit_requests ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_child_exit_requests_updated_at
  BEFORE UPDATE ON public.child_exit_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Child exit alerts visible only to parent, guard, and admin"
  ON public.child_exit_requests FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
    OR EXISTS (
      SELECT 1 FROM public.child_safety_profiles c
      WHERE c.id = child_exit_requests.child_profile_id
        AND c.parent_membership_id = public.current_community_membership_id(community_id)
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Advanced Smart Security (Offline Queue, Patrols, Shift Handover)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.gate_offline_sync_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  guard_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  client_event_id text NOT NULL,
  event_type text NOT NULL CHECK (
    event_type IN ('visitor_checkin', 'visitor_checkout', 'qr_verify', 'vehicle_entry', 'patrol_ping')
  ),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  sync_status text NOT NULL DEFAULT 'synced' CHECK (
    sync_status IN ('synced', 'duplicate_ignored', 'conflict')
  ),
  conflict_reason text,
  client_recorded_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, client_event_id)
);

ALTER TABLE public.gate_offline_sync_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Gate offline sync events accessible by security and admins"
  ON public.gate_offline_sync_events FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
  );

CREATE TABLE IF NOT EXISTS public.security_patrol_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  guard_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  checkpoint_name text NOT NULL,
  patrol_status text NOT NULL DEFAULT 'clear' CHECK (patrol_status IN ('clear', 'issue_flagged')),
  notes text,
  evidence_paths jsonb NOT NULL DEFAULT '[]'::jsonb,
  patrolled_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.security_patrol_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Patrol logs accessible by security and admins"
  ON public.security_patrol_logs FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
  );

CREATE TABLE IF NOT EXISTS public.gate_shift_handovers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  gate_name text NOT NULL,
  outgoing_guard_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  incoming_guard_name text NOT NULL,
  keys_handed_over text,
  pending_incidents_summary text,
  status text NOT NULL DEFAULT 'handed_over' CHECK (status IN ('handed_over', 'acknowledged')),
  acknowledged_by_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  handed_over_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.gate_shift_handovers ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Shift handovers accessible by security and admins"
  ON public.gate_shift_handovers FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
  );

-- ---------------------------------------------------------------------------
-- 5. Universal Staff Passport & Consent
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.staff_passports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  passport_code text UNIQUE NOT NULL,
  home_community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  staff_id uuid REFERENCES public.community_staff(id) ON DELETE SET NULL,
  user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  designation text NOT NULL,
  qr_token_hash text UNIQUE NOT NULL,
  police_verification_status text NOT NULL DEFAULT 'not_submitted' CHECK (
    police_verification_status IN ('not_submitted', 'pending', 'verified', 'expired')
  ),
  verification_documents jsonb NOT NULL DEFAULT '[]'::jsonb,
  employment_summary jsonb NOT NULL DEFAULT '[]'::jsonb,
  external_share_consent boolean NOT NULL DEFAULT false,
  consent_granted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.staff_passports ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_staff_passports_updated_at
  BEFORE UPDATE ON public.staff_passports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Staff passport isolated unless owner or explicitly consented"
  ON public.staff_passports FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR user_id = auth.uid()
    OR public.is_operations_admin(home_community_id)
  );

CREATE POLICY "Staff passport managed by home admins or staff owner consent"
  ON public.staff_passports FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR user_id = auth.uid()
    OR public.is_operations_admin(home_community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR user_id = auth.uid()
    OR public.is_operations_admin(home_community_id)
  );

CREATE TABLE IF NOT EXISTS public.staff_passport_disputes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  passport_id uuid NOT NULL REFERENCES public.staff_passports(id) ON DELETE CASCADE,
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  submitted_by_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  request_type text NOT NULL CHECK (
    request_type IN ('correction', 'dispute', 'reference_verification')
  ),
  details text NOT NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'under_review', 'resolved', 'rejected')),
  resolution_note text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.staff_passport_disputes ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_staff_passport_disputes_updated_at
  BEFORE UPDATE ON public.staff_passport_disputes
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Staff passport disputes visible to submitter or community admin"
  ON public.staff_passport_disputes FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR submitted_by_user_id = auth.uid()
    OR public.is_operations_admin(community_id)
  );

-- ---------------------------------------------------------------------------
-- 6. EV Charging Advanced (Stations, Priority Queue, Sessions, Idle Fee, Disputes)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.ev_charging_stations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  station_code text NOT NULL,
  location_zone text NOT NULL,
  connector_type text NOT NULL DEFAULT 'Type-2 AC',
  power_kw numeric(6, 2) NOT NULL DEFAULT 7.40 CHECK (power_kw > 0),
  rate_per_kwh numeric(8, 2) NOT NULL DEFAULT 12.00 CHECK (rate_per_kwh >= 0),
  idle_fee_per_hour numeric(8, 2) NOT NULL DEFAULT 50.00 CHECK (idle_fee_per_hour >= 0),
  status text NOT NULL DEFAULT 'available' CHECK (
    status IN ('available', 'occupied', 'maintenance', 'offline')
  ),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, station_code)
);

ALTER TABLE public.ev_charging_stations ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_ev_charging_stations_updated_at
  BEFORE UPDATE ON public.ev_charging_stations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "EV stations readable by active members"
  ON public.ev_charging_stations FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "EV stations managed by security or operations admins"
  ON public.ev_charging_stations FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.has_community_role(community_id, ARRAY['security_guard'])
  );

ALTER TABLE public.ev_charging_bookings
  ADD COLUMN IF NOT EXISTS station_id uuid REFERENCES public.ev_charging_stations(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS priority_tier text NOT NULL DEFAULT 'standard' CHECK (
    priority_tier IN ('emergency', 'resident_ev', 'standard')
  ),
  ADD COLUMN IF NOT EXISTS queue_position integer,
  ADD COLUMN IF NOT EXISTS session_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS session_ended_at timestamptz,
  ADD COLUMN IF NOT EXISTS kwh_consumed numeric(8, 2),
  ADD COLUMN IF NOT EXISTS idle_minutes integer NOT NULL DEFAULT 0 CHECK (idle_minutes >= 0),
  ADD COLUMN IF NOT EXISTS computed_fee numeric(10, 2),
  ADD COLUMN IF NOT EXISTS dispute_status text NOT NULL DEFAULT 'none' CHECK (
    dispute_status IN ('none', 'open', 'resolved')
  ),
  ADD COLUMN IF NOT EXISTS dispute_note text;
