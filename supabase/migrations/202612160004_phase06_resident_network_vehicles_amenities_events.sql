-- KshetraPal OS — Phase 06: Resident Household/Family, Professional Network,
-- Vehicles/Parking/EV Charging, Amenities & Community Events

-- ---------------------------------------------------------------------------
-- 1. SQL Helper: Active Membership Lookup for Current User in Community
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.current_community_membership_id(target_community_id uuid)
RETURNS uuid
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT m.id
  FROM public.community_memberships m
  WHERE m.community_id = target_community_id
    AND m.user_id = auth.uid()
    AND m.status = 'active'
  LIMIT 1;
$$;

-- ---------------------------------------------------------------------------
-- 2. Resident Households & Family Members (with Senior / Simplified Mode)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.resident_households (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  household_name text NOT NULL,
  occupancy_role text NOT NULL DEFAULT 'owner' CHECK (occupancy_role IN ('owner', 'tenant', 'family')),
  preferred_simple_mode boolean NOT NULL DEFAULT false,
  blood_group text,
  emergency_contact jsonb NOT NULL DEFAULT '{}'::jsonb,
  privacy_settings jsonb NOT NULL DEFAULT '{"showVehicleToSecurity":true,"allowDirectoryListing":false,"allowSkillSharing":false,"shareEmergencyContact":false}'::jsonb,
  notification_preferences jsonb NOT NULL DEFAULT '{"notices":true,"bills":true,"visitors":true,"events":true,"amenities":true}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, membership_id)
);

ALTER TABLE public.resident_households ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_resident_households_community
  ON public.resident_households (community_id, property_id);

CREATE TRIGGER trg_resident_households_updated_at
  BEFORE UPDATE ON public.resident_households
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Households readable by owner or operations admins"
  ON public.resident_households FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
  );

CREATE POLICY "Households managed by owner or operations admins"
  ON public.resident_households FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
  );

CREATE TABLE IF NOT EXISTS public.family_members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  household_id uuid NOT NULL REFERENCES public.resident_households(id) ON DELETE CASCADE,
  owner_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  linked_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  full_name text NOT NULL,
  relationship text NOT NULL,
  age_group text NOT NULL DEFAULT 'adult' CHECK (age_group IN ('adult', 'senior', 'youth', 'child')),
  occupation text,
  can_approve_visitors boolean NOT NULL DEFAULT false,
  can_book_amenities boolean NOT NULL DEFAULT false,
  can_view_bills boolean NOT NULL DEFAULT false,
  can_raise_complaints boolean NOT NULL DEFAULT true,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.family_members ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_family_members_community_household
  ON public.family_members (community_id, household_id);

CREATE TRIGGER trg_family_members_updated_at
  BEFORE UPDATE ON public.family_members
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Family members readable by household members or operations admins"
  ON public.family_members FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR owner_membership_id = public.current_community_membership_id(community_id)
    OR linked_membership_id = public.current_community_membership_id(community_id)
  );

CREATE POLICY "Family members managed by household owner or operations admins"
  ON public.family_members FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR owner_membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR owner_membership_id = public.current_community_membership_id(community_id)
  );

-- ---------------------------------------------------------------------------
-- 3. Consent-Based Community Professional Network & Skill Directory
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.community_professional_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  occupation text NOT NULL,
  profession text NOT NULL,
  business_name text,
  skills text[] NOT NULL DEFAULT ARRAY[]::text[],
  services_offered text,
  education text,
  experience_years integer CHECK (experience_years IS NULL OR (experience_years >= 0 AND experience_years <= 80)),
  service_availability text NOT NULL DEFAULT 'on_request' CHECK (
    service_availability IN ('available', 'weekends_only', 'on_request', 'unavailable')
  ),
  directory_visibility text NOT NULL DEFAULT 'hidden' CHECK (
    directory_visibility IN ('hidden', 'residents_only', 'verified_neighbors')
  ),
  consent_granted boolean NOT NULL DEFAULT false,
  consent_updated_at timestamptz,
  verified_by_admin boolean NOT NULL DEFAULT false,
  verified_at timestamptz,
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  masked_contact_enabled boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, membership_id)
);

ALTER TABLE public.community_professional_profiles ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_prof_profiles_community_consent
  ON public.community_professional_profiles (community_id, consent_granted, directory_visibility);

CREATE TRIGGER trg_community_professional_profiles_updated_at
  BEFORE UPDATE ON public.community_professional_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Directory readable only with consent or by owner/ops admins"
  ON public.community_professional_profiles FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
    OR (
      public.is_active_community_member(community_id)
      AND consent_granted = true
      AND directory_visibility <> 'hidden'
    )
  );

CREATE POLICY "Members manage own directory profile and consent"
  ON public.community_professional_profiles FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
  );

CREATE TABLE IF NOT EXISTS public.professional_contact_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  profile_id uuid NOT NULL REFERENCES public.community_professional_profiles(id) ON DELETE CASCADE,
  requester_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  subject text NOT NULL,
  message text NOT NULL,
  preferred_channel text NOT NULL DEFAULT 'in_app_message' CHECK (
    preferred_channel IN ('in_app_message', 'masked_callback_later')
  ),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.professional_contact_requests ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_prof_contact_requests_community
  ON public.professional_contact_requests (community_id, profile_id, status);

CREATE TRIGGER trg_professional_contact_requests_updated_at
  BEFORE UPDATE ON public.professional_contact_requests
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Contact requests visible only to requester or target professional"
  ON public.professional_contact_requests FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR requester_membership_id = public.current_community_membership_id(community_id)
    OR EXISTS (
      SELECT 1 FROM public.community_professional_profiles p
      WHERE p.id = professional_contact_requests.profile_id
        AND p.community_id = professional_contact_requests.community_id
        AND p.membership_id = public.current_community_membership_id(professional_contact_requests.community_id)
    )
  );

CREATE POLICY "Active members send contact requests within own community"
  ON public.professional_contact_requests FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_active_community_member(community_id)
    AND requester_membership_id = public.current_community_membership_id(community_id)
  );

CREATE POLICY "Participants update own contact requests"
  ON public.professional_contact_requests FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR requester_membership_id = public.current_community_membership_id(community_id)
    OR EXISTS (
      SELECT 1 FROM public.community_professional_profiles p
      WHERE p.id = professional_contact_requests.profile_id
        AND p.community_id = professional_contact_requests.community_id
        AND p.membership_id = public.current_community_membership_id(professional_contact_requests.community_id)
    )
  );

-- ---------------------------------------------------------------------------
-- 4. Vehicles, Parking Slots, Transfers, Violations, Entry Logs & EV Charging
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.parking_slots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  slot_code text NOT NULL,
  zone_label text,
  slot_type text NOT NULL CHECK (slot_type IN ('assigned', 'guest', 'ev_charging', 'two_wheeler', 'accessible')),
  assigned_property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  assigned_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  is_ev_ready boolean NOT NULL DEFAULT false,
  ev_charger_status text CHECK (ev_charger_status IS NULL OR ev_charger_status IN ('available', 'occupied', 'maintenance')),
  status text NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'occupied', 'reserved', 'maintenance')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, slot_code)
);

ALTER TABLE public.parking_slots ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_parking_slots_community_type
  ON public.parking_slots (community_id, slot_type, status);

CREATE TRIGGER trg_parking_slots_updated_at
  BEFORE UPDATE ON public.parking_slots
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Members and security read community parking availability"
  ON public.parking_slots FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Operations or security manage parking slots"
  ON public.parking_slots FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id) OR public.is_security_operator(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id) OR public.is_security_operator(community_id));

CREATE TABLE IF NOT EXISTS public.vehicles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  owner_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  vehicle_type text NOT NULL CHECK (vehicle_type IN ('car', 'bike', 'bicycle', 'ev')),
  registration_number text NOT NULL,
  vehicle_model text NOT NULL,
  color text,
  assigned_parking_slot_id uuid REFERENCES public.parking_slots(id) ON DELETE SET NULL,
  sticker_code text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, registration_number)
);

ALTER TABLE public.vehicles ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_vehicles_community_owner
  ON public.vehicles (community_id, owner_membership_id, status);

CREATE TRIGGER trg_vehicles_updated_at
  BEFORE UPDATE ON public.vehicles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Vehicles readable only by owner, ops admins, or security operators"
  ON public.vehicles FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.is_security_operator(community_id)
    OR owner_membership_id = public.current_community_membership_id(community_id)
  );

CREATE POLICY "Vehicles managed by owner or operations admins"
  ON public.vehicles FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR owner_membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR owner_membership_id = public.current_community_membership_id(community_id)
  );

CREATE TABLE IF NOT EXISTS public.parking_slot_transfers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  slot_id uuid NOT NULL REFERENCES public.parking_slots(id) ON DELETE CASCADE,
  from_property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  to_property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  requested_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  reviewed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.parking_slot_transfers ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_parking_slot_transfers_updated_at
  BEFORE UPDATE ON public.parking_slot_transfers
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Transfers visible to requester or ops admins"
  ON public.parking_slot_transfers FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR requested_by = auth.uid()
  );

CREATE POLICY "Members request transfers and ops admins review"
  ON public.parking_slot_transfers FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id) OR requested_by = auth.uid())
  WITH CHECK (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE TABLE IF NOT EXISTS public.parking_violations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  slot_id uuid REFERENCES public.parking_slots(id) ON DELETE SET NULL,
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  vehicle_registration text NOT NULL,
  violation_type text NOT NULL CHECK (
    violation_type IN ('wrong_parking', 'unauthorized_guest_slot', 'ev_overstay', 'blocking_driveway', 'other')
  ),
  description text NOT NULL,
  reported_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'warned', 'resolved')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.parking_violations ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_parking_violations_updated_at
  BEFORE UPDATE ON public.parking_violations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Violations visible to reporter, security, or ops admins"
  ON public.parking_violations FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.is_security_operator(community_id)
    OR reported_by = auth.uid()
  );

CREATE POLICY "Active members report violations; security/ops manage"
  ON public.parking_violations FOR INSERT
  TO authenticated
  WITH CHECK (public.is_active_community_member(community_id) AND reported_by = auth.uid());

CREATE POLICY "Security or ops admins update violations"
  ON public.parking_violations FOR UPDATE
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id) OR public.is_security_operator(community_id));

CREATE TABLE IF NOT EXISTS public.vehicle_entry_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  vehicle_id uuid REFERENCES public.vehicles(id) ON DELETE SET NULL,
  registration_number text NOT NULL,
  direction text NOT NULL CHECK (direction IN ('entry', 'exit')),
  gate_name text NOT NULL DEFAULT 'Main Gate',
  logged_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.vehicle_entry_logs ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_vehicle_entry_logs_community
  ON public.vehicle_entry_logs (community_id, created_at DESC);

CREATE POLICY "Entry logs visible to vehicle owner, security, or ops admins"
  ON public.vehicle_entry_logs FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR public.is_security_operator(community_id)
    OR EXISTS (
      SELECT 1 FROM public.vehicles v
      WHERE v.id = vehicle_entry_logs.vehicle_id
        AND v.community_id = vehicle_entry_logs.community_id
        AND v.owner_membership_id = public.current_community_membership_id(vehicle_entry_logs.community_id)
    )
  );

CREATE POLICY "Security operators insert vehicle entry logs"
  ON public.vehicle_entry_logs FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin() OR public.is_security_operator(community_id));

CREATE TABLE IF NOT EXISTS public.ev_charging_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  slot_id uuid NOT NULL REFERENCES public.parking_slots(id) ON DELETE CASCADE,
  vehicle_id uuid REFERENCES public.vehicles(id) ON DELETE SET NULL,
  membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  queue_position integer NOT NULL DEFAULT 1 CHECK (queue_position >= 1),
  status text NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'confirmed', 'charging', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_ev_booking_window CHECK (ends_at > starts_at)
);

ALTER TABLE public.ev_charging_bookings ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_ev_charging_bookings_updated_at
  BEFORE UPDATE ON public.ev_charging_bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Members read community EV slot occupancy and own bookings"
  ON public.ev_charging_bookings FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Members book EV charging for own membership"
  ON public.ev_charging_bookings FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
  );

-- ---------------------------------------------------------------------------
-- 5. Amenities & Bookings (with Atomic Double-Booking Guard Trigger)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.community_amenities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  name text NOT NULL,
  amenity_type text NOT NULL CHECK (
    amenity_type IN ('clubhouse', 'party_hall', 'garden', 'gym', 'swimming_pool', 'sports_facility', 'custom')
  ),
  location text,
  capacity integer NOT NULL DEFAULT 20 CHECK (capacity >= 1 AND capacity <= 5000),
  slot_duration_minutes integer NOT NULL DEFAULT 60 CHECK (slot_duration_minutes >= 15 AND slot_duration_minutes <= 720),
  requires_approval boolean NOT NULL DEFAULT true,
  cancellation_notice_hours integer NOT NULL DEFAULT 24 CHECK (cancellation_notice_hours >= 0 AND cancellation_notice_hours <= 336),
  booking_rules text,
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'maintenance', 'inactive')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, name)
);

ALTER TABLE public.community_amenities ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_community_amenities_updated_at
  BEFORE UPDATE ON public.community_amenities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Active members read community amenities"
  ON public.community_amenities FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Operations admins manage amenities"
  ON public.community_amenities FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

CREATE TABLE IF NOT EXISTS public.amenity_bookings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  amenity_id uuid NOT NULL REFERENCES public.community_amenities(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  purpose text NOT NULL,
  guest_count integer NOT NULL DEFAULT 1 CHECK (guest_count >= 1 AND guest_count <= 2000),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'cancelled', 'completed')),
  cancellation_reason text,
  approved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_amenity_booking_window CHECK (ends_at > starts_at)
);

ALTER TABLE public.amenity_bookings ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_amenity_bookings_window
  ON public.amenity_bookings (community_id, amenity_id, starts_at, ends_at);

CREATE TRIGGER trg_amenity_bookings_updated_at
  BEFORE UPDATE ON public.amenity_bookings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.prevent_amenity_double_booking()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.status IN ('pending', 'approved') THEN
    PERFORM pg_advisory_xact_lock(hashtext(NEW.amenity_id::text));

    IF EXISTS (
      SELECT 1
      FROM public.amenity_bookings b
      WHERE b.amenity_id = NEW.amenity_id
        AND b.community_id = NEW.community_id
        AND b.id <> COALESCE(NEW.id, '00000000-0000-0000-0000-000000000000'::uuid)
        AND b.status IN ('pending', 'approved')
        AND b.starts_at < NEW.ends_at
        AND b.ends_at > NEW.starts_at
    ) THEN
      RAISE EXCEPTION 'Double booking rejected: selected amenity time slot is already reserved.';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_amenity_bookings_no_overlap
  BEFORE INSERT OR UPDATE ON public.amenity_bookings
  FOR EACH ROW EXECUTE FUNCTION public.prevent_amenity_double_booking();

CREATE POLICY "Members read bookings for calendar visibility"
  ON public.amenity_bookings FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Members book amenities and manage own bookings; ops admins approve"
  ON public.amenity_bookings FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
  );

-- ---------------------------------------------------------------------------
-- 6. Community Events, Registrations, Volunteering & Event Expense Tracking
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.community_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  title text NOT NULL,
  category text NOT NULL CHECK (
    category IN ('cultural', 'festive', 'sports', 'volunteering', 'skill_sharing', 'meeting', 'general')
  ),
  description text NOT NULL,
  venue text NOT NULL,
  amenity_id uuid REFERENCES public.community_amenities(id) ON DELETE SET NULL,
  building_scope text,
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  max_capacity integer NOT NULL DEFAULT 100 CHECK (max_capacity >= 1 AND max_capacity <= 10000),
  estimated_budget numeric(12, 2) NOT NULL DEFAULT 0 CHECK (estimated_budget >= 0),
  actual_expense numeric(12, 2) NOT NULL DEFAULT 0 CHECK (actual_expense >= 0),
  status text NOT NULL DEFAULT 'upcoming' CHECK (status IN ('upcoming', 'ongoing', 'completed', 'cancelled')),
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_event_window CHECK (ends_at > starts_at)
);

ALTER TABLE public.community_events ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_community_events_community_start
  ON public.community_events (community_id, starts_at DESC);

CREATE TRIGGER trg_community_events_updated_at
  BEFORE UPDATE ON public.community_events
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Members read community events"
  ON public.community_events FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Operations admins manage community events"
  ON public.community_events FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

CREATE TABLE IF NOT EXISTS public.event_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  event_id uuid NOT NULL REFERENCES public.community_events(id) ON DELETE CASCADE,
  membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  attendee_count integer NOT NULL DEFAULT 1 CHECK (attendee_count >= 1 AND attendee_count <= 20),
  volunteer_role text,
  notes text,
  status text NOT NULL DEFAULT 'registered' CHECK (status IN ('registered', 'waitlisted', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, membership_id)
);

ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_event_registrations_updated_at
  BEFORE UPDATE ON public.event_registrations
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Members read event registrations"
  ON public.event_registrations FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Members register themselves for events"
  ON public.event_registrations FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR membership_id = public.current_community_membership_id(community_id)
  );

-- ---------------------------------------------------------------------------
-- 7. Permissions Extension for Resident Experience, Directory, Vehicles & Amenities
-- ---------------------------------------------------------------------------

INSERT INTO public.permissions (key, description)
VALUES
  ('community.directory.verify', 'Verify resident professional directory profiles'),
  ('community.amenities.manage', 'Configure amenities, events, and approve bookings'),
  ('community.parking.manage', 'Manage community parking slots, transfers, and violations')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role_key, permission_key)
VALUES
  ('community_owner', 'community.directory.verify'),
  ('community_owner', 'community.amenities.manage'),
  ('community_owner', 'community.parking.manage'),
  ('secretary', 'community.directory.verify'),
  ('secretary', 'community.amenities.manage'),
  ('secretary', 'community.parking.manage'),
  ('chairman', 'community.amenities.manage'),
  ('committee_member', 'community.amenities.manage'),
  ('security_guard', 'community.parking.manage')
ON CONFLICT (role_key, permission_key) DO NOTHING;
