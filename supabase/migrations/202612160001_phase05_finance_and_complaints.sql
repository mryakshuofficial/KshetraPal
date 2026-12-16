-- KshetraPal OS — Phase 05A: Finance & Billing + Complaints & Services

-- ---------------------------------------------------------------------------
-- 1. Role Helper Functions for Fine-Grained Community RLS
-- ---------------------------------------------------------------------------

CREATE OR REPLACE FUNCTION public.is_finance_admin(target_community_id uuid)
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
      AND m.role_key IN ('community_owner', 'treasurer', 'secretary', 'chairman')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_operations_admin(target_community_id uuid)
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
      AND m.role_key IN ('community_owner', 'secretary', 'chairman', 'committee_member')
  );
$$;

CREATE OR REPLACE FUNCTION public.is_property_resident_member(
  target_community_id uuid,
  target_property_id uuid
)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.properties p
    JOIN public.community_memberships m
      ON m.community_id = p.community_id
     AND m.user_id = auth.uid()
     AND m.status = 'active'
    WHERE p.id = target_property_id
      AND p.community_id = target_community_id
      AND (p.owner_membership_id = m.id OR p.tenant_membership_id = m.id)
  );
$$;

-- ---------------------------------------------------------------------------
-- 2. Finance & Billing (NUMERIC precision, explicit currency, auditable ledger)
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.billing_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL UNIQUE REFERENCES public.communities(id) ON DELETE CASCADE,
  currency text NOT NULL DEFAULT 'INR' CHECK (length(currency) = 3),
  default_rate_mode text NOT NULL DEFAULT 'fixed' CHECK (default_rate_mode IN ('fixed', 'per_sqft', 'per_property_type')),
  base_maintenance_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (base_maintenance_amount >= 0),
  rate_per_sqft numeric(10, 2) NOT NULL DEFAULT 0 CHECK (rate_per_sqft >= 0),
  property_type_rates jsonb NOT NULL DEFAULT '{}'::jsonb,
  water_charge numeric(12, 2) NOT NULL DEFAULT 0 CHECK (water_charge >= 0),
  electricity_charge numeric(12, 2) NOT NULL DEFAULT 0 CHECK (electricity_charge >= 0),
  parking_charge numeric(12, 2) NOT NULL DEFAULT 0 CHECK (parking_charge >= 0),
  other_charges jsonb NOT NULL DEFAULT '[]'::jsonb,
  due_day integer NOT NULL DEFAULT 10 CHECK (due_day BETWEEN 1 AND 28),
  late_fee_type text NOT NULL DEFAULT 'fixed' CHECK (late_fee_type IN ('fixed', 'percent')),
  late_fee_value numeric(12, 2) NOT NULL DEFAULT 0 CHECK (late_fee_value >= 0),
  grace_days integer NOT NULL DEFAULT 5 CHECK (grace_days BETWEEN 0 AND 30),
  updated_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.billing_configs ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_billing_configs_updated_at
  BEFORE UPDATE ON public.billing_configs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Finance admins read and manage billing configs"
  ON public.billing_configs FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_finance_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_finance_admin(community_id));

CREATE TABLE IF NOT EXISTS public.maintenance_bills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  property_id uuid NOT NULL REFERENCES public.properties(id) ON DELETE RESTRICT,
  bill_number text NOT NULL,
  billing_month text NOT NULL CHECK (billing_month ~ '^\d{4}-\d{2}$'),
  currency text NOT NULL DEFAULT 'INR' CHECK (length(currency) = 3),
  fixed_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (fixed_amount >= 0),
  variable_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (variable_amount >= 0),
  water_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (water_amount >= 0),
  electricity_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (electricity_amount >= 0),
  parking_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (parking_amount >= 0),
  other_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (other_amount >= 0),
  late_fee_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (late_fee_amount >= 0),
  adjustment_amount numeric(12, 2) NOT NULL DEFAULT 0,
  total_amount numeric(12, 2) NOT NULL CHECK (total_amount >= 0),
  paid_amount numeric(12, 2) NOT NULL DEFAULT 0 CHECK (paid_amount >= 0),
  balance_due numeric(12, 2) GENERATED ALWAYS AS (GREATEST(0, total_amount + adjustment_amount - paid_amount)) STORED,
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'unpaid' CHECK (status IN ('unpaid', 'partial', 'paid', 'overdue', 'void')),
  line_items jsonb NOT NULL DEFAULT '[]'::jsonb,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, bill_number),
  UNIQUE (community_id, property_id, billing_month)
);

ALTER TABLE public.maintenance_bills ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_maintenance_bills_community_month
  ON public.maintenance_bills (community_id, billing_month, status);
CREATE INDEX IF NOT EXISTS idx_maintenance_bills_property
  ON public.maintenance_bills (community_id, property_id);

CREATE TRIGGER trg_maintenance_bills_updated_at
  BEFORE UPDATE ON public.maintenance_bills
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Finance admins or owning residents read bills"
  ON public.maintenance_bills FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_finance_admin(community_id)
    OR public.is_property_resident_member(community_id, property_id)
  );

CREATE POLICY "Only finance admins manage bills"
  ON public.maintenance_bills FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_finance_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_finance_admin(community_id));

CREATE TABLE IF NOT EXISTS public.bill_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  bill_id uuid NOT NULL REFERENCES public.maintenance_bills(id) ON DELETE RESTRICT,
  receipt_number text NOT NULL,
  idempotency_key text NOT NULL,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (length(currency) = 3),
  payment_method text NOT NULL CHECK (payment_method IN ('cash', 'bank_transfer', 'upi_manual', 'cheque', 'gateway')),
  reference_number text,
  verification_status text NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('pending_verification', 'verified', 'rejected')),
  verified_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  verified_at timestamptz,
  paid_at timestamptz NOT NULL DEFAULT now(),
  recorded_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, receipt_number),
  UNIQUE (community_id, idempotency_key)
);

ALTER TABLE public.bill_payments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_bill_payments_community_bill
  ON public.bill_payments (community_id, bill_id, paid_at DESC);

CREATE TRIGGER trg_bill_payments_updated_at
  BEFORE UPDATE ON public.bill_payments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.prevent_immutable_payment_mutation()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Completed payment ledger entries cannot be deleted; record an adjustment instead';
  END IF;
  IF OLD.verification_status = 'verified' AND (NEW.amount IS DISTINCT FROM OLD.amount OR NEW.bill_id IS DISTINCT FROM OLD.bill_id) THEN
    RAISE EXCEPTION 'Verified payment amounts cannot be silently edited; record a traceable adjustment instead';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_bill_payments_immutable
  BEFORE UPDATE OR DELETE ON public.bill_payments
  FOR EACH ROW EXECUTE FUNCTION public.prevent_immutable_payment_mutation();

CREATE POLICY "Finance admins or bill owners read payments"
  ON public.bill_payments FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_finance_admin(community_id)
    OR EXISTS (
      SELECT 1 FROM public.maintenance_bills b
      WHERE b.id = bill_id
        AND b.community_id = community_id
        AND public.is_property_resident_member(community_id, b.property_id)
    )
  );

CREATE POLICY "Only finance admins insert payments"
  ON public.bill_payments FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin() OR public.is_finance_admin(community_id));

CREATE TABLE IF NOT EXISTS public.financial_adjustments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  bill_id uuid NOT NULL REFERENCES public.maintenance_bills(id) ON DELETE RESTRICT,
  adjustment_type text NOT NULL CHECK (adjustment_type IN ('credit_note', 'debit_note', 'late_fee_waiver', 'correction')),
  amount numeric(12, 2) NOT NULL,
  currency text NOT NULL DEFAULT 'INR' CHECK (length(currency) = 3),
  reason text NOT NULL,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.financial_adjustments ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_financial_adjustments_community
  ON public.financial_adjustments (community_id, bill_id, created_at DESC);

CREATE TRIGGER trg_financial_adjustments_updated_at
  BEFORE UPDATE ON public.financial_adjustments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Finance admins or bill owners read adjustments"
  ON public.financial_adjustments FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_finance_admin(community_id)
    OR EXISTS (
      SELECT 1 FROM public.maintenance_bills b
      WHERE b.id = bill_id
        AND b.community_id = community_id
        AND public.is_property_resident_member(community_id, b.property_id)
    )
  );

CREATE POLICY "Only finance admins create adjustments"
  ON public.financial_adjustments FOR INSERT
  TO authenticated
  WITH CHECK (public.is_super_admin() OR public.is_finance_admin(community_id));

CREATE TABLE IF NOT EXISTS public.financial_transactions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  entry_type text NOT NULL CHECK (entry_type IN ('income', 'expense', 'vendor_payment')),
  category text NOT NULL,
  title text NOT NULL,
  vendor_name text,
  amount numeric(12, 2) NOT NULL CHECK (amount > 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (length(currency) = 3),
  transaction_date date NOT NULL,
  approval_status text NOT NULL DEFAULT 'pending' CHECK (approval_status IN ('pending', 'approved', 'rejected')),
  approved_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  approved_at timestamptz,
  reference_number text,
  is_locked boolean NOT NULL DEFAULT false,
  notes text,
  created_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.financial_transactions ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_financial_transactions_community_date
  ON public.financial_transactions (community_id, transaction_date DESC, entry_type);

CREATE TRIGGER trg_financial_transactions_updated_at
  BEFORE UPDATE ON public.financial_transactions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Only finance admins access financial transactions"
  ON public.financial_transactions FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_finance_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_finance_admin(community_id));

CREATE TABLE IF NOT EXISTS public.community_budgets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  fiscal_year text NOT NULL,
  category text NOT NULL,
  allocated_amount numeric(12, 2) NOT NULL CHECK (allocated_amount >= 0),
  currency text NOT NULL DEFAULT 'INR' CHECK (length(currency) = 3),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, fiscal_year, category)
);

ALTER TABLE public.community_budgets ENABLE ROW LEVEL SECURITY;

CREATE TRIGGER trg_community_budgets_updated_at
  BEFORE UPDATE ON public.community_budgets
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Only finance admins manage budgets"
  ON public.community_budgets FOR ALL
  TO authenticated
  USING (public.is_super_admin() OR public.is_finance_admin(community_id))
  WITH CHECK (public.is_super_admin() OR public.is_finance_admin(community_id));

-- Atomic payment transaction function (prevents double-spend / duplicate idempotency).
CREATE OR REPLACE FUNCTION public.record_bill_payment_atomic(
  p_community_id uuid,
  p_bill_id uuid,
  p_receipt_number text,
  p_idempotency_key text,
  p_amount numeric,
  p_payment_method text,
  p_reference_number text,
  p_notes text,
  p_actor_id uuid
)
RETURNS TABLE (payment_id uuid, new_paid_amount numeric, new_status text)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
  v_bill public.maintenance_bills%ROWTYPE;
  v_existing_payment_id uuid;
  v_effective_total numeric(12, 2);
  v_next_paid numeric(12, 2);
  v_next_status text;
  v_payment_id uuid;
BEGIN
  IF p_amount <= 0 THEN
    RAISE EXCEPTION 'Payment amount must be positive';
  END IF;

  SELECT id INTO v_existing_payment_id
  FROM public.bill_payments
  WHERE community_id = p_community_id AND idempotency_key = p_idempotency_key;

  IF v_existing_payment_id IS NOT NULL THEN
    RAISE EXCEPTION 'Duplicate payment submission detected (idempotency_key)';
  END IF;

  SELECT * INTO v_bill
  FROM public.maintenance_bills
  WHERE id = p_bill_id AND community_id = p_community_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Maintenance bill not found in target community';
  END IF;

  IF v_bill.status = 'void' THEN
    RAISE EXCEPTION 'Cannot record payment against a voided bill';
  END IF;

  v_effective_total := GREATEST(0, v_bill.total_amount + v_bill.adjustment_amount);
  IF v_bill.paid_amount + p_amount > v_effective_total THEN
    RAISE EXCEPTION 'Payment exceeds remaining balance due';
  END IF;

  v_next_paid := v_bill.paid_amount + p_amount;
  IF v_next_paid >= v_effective_total THEN
    v_next_status := 'paid';
  ELSE
    v_next_status := 'partial';
  END IF;

  INSERT INTO public.bill_payments (
    community_id, bill_id, receipt_number, idempotency_key,
    amount, currency, payment_method, reference_number,
    verification_status, verified_by, verified_at, recorded_by, notes
  )
  VALUES (
    p_community_id, p_bill_id, p_receipt_number, p_idempotency_key,
    p_amount, v_bill.currency, p_payment_method, NULLIF(p_reference_number, ''),
    'verified', p_actor_id, now(), p_actor_id, NULLIF(p_notes, '')
  )
  RETURNING id INTO v_payment_id;

  UPDATE public.maintenance_bills
  SET paid_amount = v_next_paid,
      status = v_next_status
  WHERE id = p_bill_id;

  RETURN QUERY SELECT v_payment_id, v_next_paid, v_next_status;
END;
$$;

-- ---------------------------------------------------------------------------
-- 3. Complaints & Services
-- ---------------------------------------------------------------------------

CREATE TABLE IF NOT EXISTS public.complaints (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  property_id uuid REFERENCES public.properties(id) ON DELETE SET NULL,
  complaint_number text NOT NULL,
  reported_by_user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE RESTRICT,
  category text NOT NULL CHECK (
    category IN (
      'Water', 'Electricity', 'Lift', 'Plumbing', 'Parking',
      'Cleaning', 'Security', 'Noise', 'Common facilities', 'Other'
    )
  ),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low', 'medium', 'high', 'urgent')),
  title text NOT NULL,
  description text NOT NULL,
  attachment_paths jsonb NOT NULL DEFAULT '[]'::jsonb,
  assigned_to_staff_id uuid,
  status text NOT NULL DEFAULT 'submitted' CHECK (
    status IN ('submitted', 'under_review', 'assigned', 'in_progress', 'resolved', 'closed')
  ),
  resolution_details text,
  resident_rating integer CHECK (resident_rating IS NULL OR (resident_rating BETWEEN 1 AND 5)),
  resident_feedback text,
  allow_reopen boolean NOT NULL DEFAULT true,
  resolved_at timestamptz,
  closed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (community_id, complaint_number)
);

ALTER TABLE public.complaints ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_complaints_community_status
  ON public.complaints (community_id, status, priority, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_reporter
  ON public.complaints (community_id, reported_by_user_id);

CREATE TRIGGER trg_complaints_updated_at
  BEFORE UPDATE ON public.complaints
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.complaint_updates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE,
  complaint_id uuid NOT NULL REFERENCES public.complaints(id) ON DELETE CASCADE,
  author_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  visibility text NOT NULL DEFAULT 'resident_visible' CHECK (visibility IN ('resident_visible', 'internal_only')),
  from_status text,
  to_status text,
  comment text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.complaint_updates ENABLE ROW LEVEL SECURITY;

CREATE INDEX IF NOT EXISTS idx_complaint_updates_complaint
  ON public.complaint_updates (community_id, complaint_id, created_at ASC);

CREATE TRIGGER trg_complaint_updates_updated_at
  BEFORE UPDATE ON public.complaint_updates
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE POLICY "Authorized users read community complaints"
  ON public.complaints FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR reported_by_user_id = auth.uid()
  );

CREATE POLICY "Active community members create own complaints"
  ON public.complaints FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_active_community_member(community_id)
    AND reported_by_user_id = auth.uid()
  );

CREATE POLICY "Operations admins manage complaints"
  ON public.complaints FOR UPDATE
  TO authenticated
  USING (public.is_super_admin() OR public.is_operations_admin(community_id) OR reported_by_user_id = auth.uid())
  WITH CHECK (public.is_super_admin() OR public.is_operations_admin(community_id) OR reported_by_user_id = auth.uid());

CREATE POLICY "Read complaint updates respecting internal visibility"
  ON public.complaint_updates FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR (
      visibility = 'resident_visible'
      AND EXISTS (
        SELECT 1 FROM public.complaints c
        WHERE c.id = complaint_id AND c.reported_by_user_id = auth.uid()
      )
    )
  );

CREATE POLICY "Operations admins or complaint reporters post updates"
  ON public.complaint_updates FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(community_id)
    OR (
      visibility = 'resident_visible'
      AND EXISTS (
        SELECT 1 FROM public.complaints c
        WHERE c.id = complaint_id AND c.reported_by_user_id = auth.uid()
      )
    )
  );
