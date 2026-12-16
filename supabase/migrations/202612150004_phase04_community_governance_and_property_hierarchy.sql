-- KshetraPal OS — Phase 04: Community Governance, Modules & Flexible Property Hierarchy

-- ---------------------------------------------------------------------------
-- 1. Extend Communities with Governance Metadata
-- ---------------------------------------------------------------------------

ALTER TABLE public.communities
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS suspension_reason text,
  ADD COLUMN IF NOT EXISTS suspended_at timestamptz,
  ADD COLUMN IF NOT EXISTS suspended_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS property_hierarchy_mode text NOT NULL DEFAULT 'flexible'
    CHECK (property_hierarchy_mode IN ('multi_tower', 'sector_plot', 'direct_units', 'flexible'));

-- ---------------------------------------------------------------------------
-- 2. Community Enabled Modules
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.community_modules (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  module_key text NOT NULL CHECK (
    module_key IN (
      'core_onboarding',
      'property_management',
      'property_rentals',
      'lost_and_found',
      'borrow_from_neighbor'
    )
  ),
  enabled boolean NOT NULL DEFAULT false,
  config jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, module_key)
);

ALTER TABLE public.community_modules ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_community_modules_community
  ON public.community_modules (community_id, enabled);

CREATE TRIGGER trg_community_modules_updated_at
  BEFORE UPDATE ON public.community_modules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Active members or super admins read community modules"
  ON public.community_modules FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Super admins or community admins manage community modules"
  ON public.community_modules FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_community_admin(community_id));

-- ---------------------------------------------------------------------------
-- 3. Flexible Property Hierarchy: Sectors -> Buildings -> Floors -> Properties
--    Every hierarchy link on properties is optional to support apartments,
--    villas, bungalows, row houses, commercial units, and village properties.
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.property_sectors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  name text NOT NULL,
  code text,
  description text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, name)
);

ALTER TABLE public.property_sectors ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_property_sectors_community
  ON public.property_sectors (community_id, sort_order, name);

CREATE TRIGGER trg_property_sectors_updated_at
  BEFORE UPDATE ON public.property_sectors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Active community members read sectors"
  ON public.property_sectors FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Community admins manage sectors"
  ON public.property_sectors FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_community_admin(community_id));

CREATE TABLE IF NOT EXISTS public.property_buildings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  sector_id uuid REFERENCES public.property_sectors(id) ON DELETE SET NULL,
  name text NOT NULL,
  code text,
  building_kind text NOT NULL DEFAULT 'building' CHECK (
    building_kind IN ('building', 'block', 'tower', 'wing', 'cluster', 'street', 'zone')
  ),
  total_floors integer CHECK (total_floors IS NULL OR total_floors >= 0),
  map_x numeric(8, 2),
  map_y numeric(8, 2),
  layout_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, name)
);

ALTER TABLE public.property_buildings ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_property_buildings_community
  ON public.property_buildings (community_id, sector_id, name);

CREATE TRIGGER trg_property_buildings_updated_at
  BEFORE UPDATE ON public.property_buildings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Active community members read buildings"
  ON public.property_buildings FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Community admins manage buildings"
  ON public.property_buildings FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_community_admin(community_id));

CREATE TABLE IF NOT EXISTS public.property_floors (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  building_id uuid NOT NULL REFERENCES public.property_buildings(id) ON DELETE CASCADE,
  floor_number integer NOT NULL,
  label text NOT NULL,
  floor_plan_metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (building_id, floor_number)
);

ALTER TABLE public.property_floors ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_property_floors_community_building
  ON public.property_floors (community_id, building_id, floor_number);

CREATE TRIGGER trg_property_floors_updated_at
  BEFORE UPDATE ON public.property_floors
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Active community members read floors"
  ON public.property_floors FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Community admins manage floors"
  ON public.property_floors FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_community_admin(community_id));

CREATE TABLE IF NOT EXISTS public.properties (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  sector_id uuid REFERENCES public.property_sectors(id) ON DELETE SET NULL,
  building_id uuid REFERENCES public.property_buildings(id) ON DELETE SET NULL,
  floor_id uuid REFERENCES public.property_floors(id) ON DELETE SET NULL,
  property_number text NOT NULL,
  property_type text NOT NULL CHECK (
    property_type IN (
      'apartment',
      'independent_house',
      'row_house',
      'tenement',
      'bungalow',
      'villa',
      'penthouse',
      'commercial_unit',
      'village_property',
      'custom'
    )
  ),
  custom_property_type text,
  occupancy_status text NOT NULL DEFAULT 'vacant' CHECK (
    occupancy_status IN ('vacant', 'occupied', 'under_maintenance')
  ),
  ownership_status text NOT NULL DEFAULT 'owner_occupied' CHECK (
    ownership_status IN ('owner_occupied', 'rented', 'builder_inventory', 'community_owned')
  ),
  owner_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  tenant_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  area_sqft numeric(10, 2) CHECK (area_sqft IS NULL OR area_sqft > 0),
  map_x numeric(8, 2),
  map_y numeric(8, 2),
  floor_plan_zone text,
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_custom_property_type CHECK (
    property_type <> 'custom' OR (custom_property_type IS NOT NULL AND length(trim(custom_property_type)) > 0)
  )
);

ALTER TABLE public.properties ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_properties_community_status
  ON public.properties (community_id, occupancy_status, ownership_status);
CREATE INDEX IF NOT EXISTS idx_properties_community_hierarchy
  ON public.properties (community_id, sector_id, building_id, floor_id);
CREATE INDEX IF NOT EXISTS idx_properties_community_type
  ON public.properties (community_id, property_type);

CREATE TRIGGER trg_properties_updated_at
  BEFORE UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Enforce cross-tenant reference integrity at database level.
CREATE OR REPLACE FUNCTION public.verify_property_hierarchy_community()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.sector_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.property_sectors s
    WHERE s.id = NEW.sector_id AND s.community_id = NEW.community_id
  ) THEN
    RAISE EXCEPTION 'sector_id does not belong to target community';
  END IF;

  IF NEW.building_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.property_buildings b
    WHERE b.id = NEW.building_id AND b.community_id = NEW.community_id
  ) THEN
    RAISE EXCEPTION 'building_id does not belong to target community';
  END IF;

  IF NEW.floor_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.property_floors f
    WHERE f.id = NEW.floor_id AND f.community_id = NEW.community_id
  ) THEN
    RAISE EXCEPTION 'floor_id does not belong to target community';
  END IF;

  IF NEW.owner_membership_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.community_memberships m
    WHERE m.id = NEW.owner_membership_id AND m.community_id = NEW.community_id
  ) THEN
    RAISE EXCEPTION 'owner_membership_id does not belong to target community';
  END IF;

  IF NEW.tenant_membership_id IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM public.community_memberships m
    WHERE m.id = NEW.tenant_membership_id AND m.community_id = NEW.community_id
  ) THEN
    RAISE EXCEPTION 'tenant_membership_id does not belong to target community';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_properties_verify_community
  BEFORE INSERT OR UPDATE ON public.properties
  FOR EACH ROW EXECUTE FUNCTION public.verify_property_hierarchy_community();

CREATE POLICY "Active community members read properties"
  ON public.properties FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Community admins manage properties"
  ON public.properties FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_community_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_community_admin(community_id));

-- ---------------------------------------------------------------------------
-- 4. Property Permissions Seed
-- ---------------------------------------------------------------------------

INSERT INTO public.permissions (key, description)
VALUES
  ('community.properties.view', 'View community property units and hierarchy'),
  ('community.properties.manage', 'Create and edit sectors, buildings, floors, and property units')
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role_key, permission_key)
VALUES
  ('super_admin', 'community.properties.view'),
  ('super_admin', 'community.properties.manage'),
  ('community_owner', 'community.properties.view'),
  ('community_owner', 'community.properties.manage'),
  ('secretary', 'community.properties.view'),
  ('secretary', 'community.properties.manage'),
  ('chairman', 'community.properties.view'),
  ('treasurer', 'community.properties.view'),
  ('committee_member', 'community.properties.view'),
  ('resident', 'community.properties.view'),
  ('tenant', 'community.properties.view')
ON CONFLICT (role_key, permission_key) DO NOTHING;
