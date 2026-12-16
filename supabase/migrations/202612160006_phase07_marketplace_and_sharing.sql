-- KshetraPal OS — Phase 07: Unified Community Marketplace, Property Rentals,
-- Lost & Found, Borrow From Neighbor, Local Services, Group Buying & Carpooling.

-- ---------------------------------------------------------------------------
-- 1. Unified Community Marketplace Listings
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.community_marketplace_listings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  section text NOT NULL CHECK (
    section IN (
      'rentals',
      'buy_sell',
      'services',
      'lost_found',
      'borrow',
      'group_buying',
      'carpooling'
    )
  ),
  category text NOT NULL,
  title text NOT NULL,
  description text NOT NULL,
  status text NOT NULL DEFAULT 'active' CHECK (
    status IN (
      'pending_approval',
      'active',
      'paused',
      'reserved',
      'in_progress',
      'claimed',
      'completed',
      'closed',
      'cancelled',
      'archived',
      'removed'
    )
  ),
  owner_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  price_amount numeric(12, 2) CHECK (price_amount IS NULL OR price_amount >= 0),
  deposit_amount numeric(12, 2) CHECK (deposit_amount IS NULL OR deposit_amount >= 0),
  currency text NOT NULL DEFAULT 'INR',
  location_text text,
  destination_text text,
  contact_consent boolean NOT NULL DEFAULT false,
  contact_preference text NOT NULL DEFAULT 'in_app_request' CHECK (
    contact_preference IN ('in_app_request', 'directory_profile', 'unit_intercom')
  ),
  photo_paths jsonb NOT NULL DEFAULT '[]'::jsonb,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.community_marketplace_listings ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_marketplace_listings_lookup
  ON public.community_marketplace_listings (community_id, section, status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_marketplace_listings_owner
  ON public.community_marketplace_listings (community_id, owner_membership_id);

CREATE TRIGGER trg_marketplace_listings_updated_at
  BEFORE UPDATE ON public.community_marketplace_listings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Marketplace listings readable within authorized community scope"
  ON public.community_marketplace_listings FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR owner_membership_id = public.current_community_membership_id(community_id)
    OR (
      public.is_active_community_member(community_id)
      AND status IN ('active', 'reserved', 'in_progress', 'claimed', 'completed', 'closed')
    )
  );

CREATE POLICY "Active community members create own marketplace listings"
  ON public.community_marketplace_listings FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_community_member(community_id)
      AND owner_membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE POLICY "Owners and moderators manage marketplace listings"
  ON public.community_marketplace_listings FOR UPDATE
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

CREATE POLICY "Owners and moderators delete marketplace listings"
  ON public.community_marketplace_listings FOR DELETE
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR owner_membership_id = public.current_community_membership_id(community_id)
  );

-- ---------------------------------------------------------------------------
-- 2. Marketplace Interactions (Enquiries, Viewings, Claims, Borrow, Group Join, Carpool)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.marketplace_interactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.community_marketplace_listings(id) ON DELETE CASCADE,
  requester_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  interaction_type text NOT NULL CHECK (
    interaction_type IN (
      'rental_enquiry',
      'rental_viewing',
      'rental_application',
      'buy_enquiry',
      'service_booking',
      'lost_found_claim',
      'borrow_request',
      'group_buy_join',
      'carpool_join'
    )
  ),
  status text NOT NULL DEFAULT 'pending' CHECK (
    status IN (
      'pending',
      'approved',
      'rejected',
      'picked_up',
      'returned',
      'completed',
      'cancelled',
      'disputed'
    )
  ),
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0 AND quantity <= 100),
  requested_start timestamptz,
  requested_end timestamptz,
  message text,
  verification_note text,
  condition_before text,
  condition_after text,
  decided_by_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  decided_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.marketplace_interactions ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_marketplace_interactions_listing
  ON public.marketplace_interactions (community_id, listing_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_marketplace_interactions_requester
  ON public.marketplace_interactions (community_id, requester_membership_id, status);

CREATE TRIGGER trg_marketplace_interactions_updated_at
  BEFORE UPDATE ON public.marketplace_interactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Marketplace interactions readable by participant, listing owner, or moderator"
  ON public.marketplace_interactions FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR requester_membership_id = public.current_community_membership_id(community_id)
    OR EXISTS (
      SELECT 1
      FROM public.community_marketplace_listings l
      WHERE l.id = marketplace_interactions.listing_id
        AND l.community_id = marketplace_interactions.community_id
        AND l.owner_membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE POLICY "Active members submit marketplace interactions"
  ON public.marketplace_interactions FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_community_member(community_id)
      AND requester_membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE POLICY "Requester, listing owner, or moderator updates interaction"
  ON public.marketplace_interactions FOR UPDATE
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR requester_membership_id = public.current_community_membership_id(community_id)
    OR EXISTS (
      SELECT 1
      FROM public.community_marketplace_listings l
      WHERE l.id = marketplace_interactions.listing_id
        AND l.community_id = marketplace_interactions.community_id
        AND l.owner_membership_id = public.current_community_membership_id(community_id)
    )
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR requester_membership_id = public.current_community_membership_id(community_id)
    OR EXISTS (
      SELECT 1
      FROM public.community_marketplace_listings l
      WHERE l.id = marketplace_interactions.listing_id
        AND l.community_id = marketplace_interactions.community_id
        AND l.owner_membership_id = public.current_community_membership_id(community_id)
    )
  );

-- ---------------------------------------------------------------------------
-- 3. Property Rental Agreements (Separate from properties.occupancy_status)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.rental_agreements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  listing_id uuid REFERENCES public.community_marketplace_listings(id) ON DELETE SET NULL,
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE CASCADE,
  owner_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  tenant_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  tenant_name text NOT NULL,
  monthly_rent numeric(12, 2) NOT NULL CHECK (monthly_rent >= 0),
  security_deposit numeric(12, 2) NOT NULL DEFAULT 0 CHECK (security_deposit >= 0),
  currency text NOT NULL DEFAULT 'INR',
  lease_start date NOT NULL,
  lease_end date NOT NULL,
  reminder_days_before integer NOT NULL DEFAULT 30 CHECK (reminder_days_before BETWEEN 1 AND 180),
  status text NOT NULL DEFAULT 'active' CHECK (
    status IN ('draft', 'active', 'expiring_soon', 'ended', 'terminated')
  ),
  terms_notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT chk_rental_lease_dates CHECK (lease_end >= lease_start)
);

ALTER TABLE public.rental_agreements ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_rental_agreements_expiry
  ON public.rental_agreements (community_id, status, lease_end);

CREATE TRIGGER trg_rental_agreements_updated_at
  BEFORE UPDATE ON public.rental_agreements
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Rental agreements readable by owner, linked tenant, or admins"
  ON public.rental_agreements FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR owner_membership_id = public.current_community_membership_id(community_id)
    OR tenant_membership_id = public.current_community_membership_id(community_id)
  );

CREATE POLICY "Rental agreements managed by property owner or admins"
  ON public.rental_agreements FOR ALL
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
-- 4. Service Provider Reviews & Marketplace Moderation Reports
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.marketplace_provider_reviews (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.community_marketplace_listings(id) ON DELETE CASCADE,
  reviewer_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  rating integer NOT NULL CHECK (rating BETWEEN 1 AND 5),
  comment text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (listing_id, reviewer_membership_id)
);

ALTER TABLE public.marketplace_provider_reviews ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_provider_reviews_listing
  ON public.marketplace_provider_reviews (community_id, listing_id, created_at DESC);

CREATE TRIGGER trg_provider_reviews_updated_at
  BEFORE UPDATE ON public.marketplace_provider_reviews
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Provider reviews readable by active community members"
  ON public.marketplace_provider_reviews FOR SELECT
  TO authenticated
  USING (public.is_super_admin() OR public.is_active_community_member(community_id));

CREATE POLICY "Members write own provider reviews"
  ON public.marketplace_provider_reviews FOR ALL
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR reviewer_membership_id = public.current_community_membership_id(community_id)
  )
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR (
      public.is_active_community_member(community_id)
      AND reviewer_membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE TABLE IF NOT EXISTS public.marketplace_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  listing_id uuid NOT NULL REFERENCES public.community_marketplace_listings(id) ON DELETE CASCADE,
  reporter_membership_id uuid NOT NULL REFERENCES public.community_memberships(id) ON DELETE CASCADE,
  reason text NOT NULL,
  details text,
  status text NOT NULL DEFAULT 'open' CHECK (
    status IN ('open', 'under_review', 'resolved', 'dismissed')
  ),
  moderator_note text,
  reviewed_by_membership_id uuid REFERENCES public.community_memberships(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.marketplace_reports ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_marketplace_reports_status
  ON public.marketplace_reports (community_id, status, created_at DESC);

CREATE TRIGGER trg_marketplace_reports_updated_at
  BEFORE UPDATE ON public.marketplace_reports
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Reports readable by reporter or moderators"
  ON public.marketplace_reports FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR reporter_membership_id = public.current_community_membership_id(community_id)
  );

CREATE POLICY "Members submit marketplace safety reports"
  ON public.marketplace_reports FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR (
      public.is_active_community_member(community_id)
      AND reporter_membership_id = public.current_community_membership_id(community_id)
    )
  );

CREATE POLICY "Moderators resolve marketplace reports"
  ON public.marketplace_reports FOR UPDATE
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id));

-- ---------------------------------------------------------------------------
-- 5. Marketplace Moderation Permission Extension
-- ---------------------------------------------------------------------------

INSERT INTO public.permissions (key, description)
VALUES (
  'community.marketplace.moderate',
  'Moderate marketplace listings, verify service providers, approve rental posts, and handle safety reports'
)
ON CONFLICT (key) DO NOTHING;

INSERT INTO public.role_permissions (role_key, permission_key)
VALUES
  ('community_owner', 'community.marketplace.moderate'),
  ('secretary', 'community.marketplace.moderate'),
  ('chairman', 'community.marketplace.moderate'),
  ('committee_member', 'community.marketplace.moderate')
ON CONFLICT (role_key, permission_key) DO NOTHING;
