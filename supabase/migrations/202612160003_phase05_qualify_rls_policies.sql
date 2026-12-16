-- KshetraPal OS — Phase 05C: Explicitly Qualify Subquery Column References in RLS Policies

DROP POLICY IF EXISTS "Finance admins or bill owners read payments" ON public.bill_payments;
CREATE POLICY "Finance admins or bill owners read payments"
  ON public.bill_payments FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_finance_admin(bill_payments.community_id)
    OR EXISTS (
      SELECT 1 FROM public.maintenance_bills b
      WHERE b.id = bill_payments.bill_id
        AND b.community_id = bill_payments.community_id
        AND public.is_property_resident_member(bill_payments.community_id, b.property_id)
    )
  );

DROP POLICY IF EXISTS "Finance admins or bill owners read adjustments" ON public.financial_adjustments;
CREATE POLICY "Finance admins or bill owners read adjustments"
  ON public.financial_adjustments FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_finance_admin(financial_adjustments.community_id)
    OR EXISTS (
      SELECT 1 FROM public.maintenance_bills b
      WHERE b.id = financial_adjustments.bill_id
        AND b.community_id = financial_adjustments.community_id
        AND public.is_property_resident_member(financial_adjustments.community_id, b.property_id)
    )
  );

DROP POLICY IF EXISTS "Read complaint updates respecting internal visibility" ON public.complaint_updates;
CREATE POLICY "Read complaint updates respecting internal visibility"
  ON public.complaint_updates FOR SELECT
  TO authenticated
  USING (
    public.is_super_admin()
    OR public.is_operations_admin(complaint_updates.community_id)
    OR (
      complaint_updates.visibility = 'resident_visible'
      AND EXISTS (
        SELECT 1 FROM public.complaints c
        WHERE c.id = complaint_updates.complaint_id
          AND c.community_id = complaint_updates.community_id
          AND c.reported_by_user_id = auth.uid()
      )
    )
  );

DROP POLICY IF EXISTS "Operations admins or complaint reporters post updates" ON public.complaint_updates;
CREATE POLICY "Operations admins or complaint reporters post updates"
  ON public.complaint_updates FOR INSERT
  TO authenticated
  WITH CHECK (
    public.is_super_admin()
    OR public.is_operations_admin(complaint_updates.community_id)
    OR (
      complaint_updates.visibility = 'resident_visible'
      AND EXISTS (
        SELECT 1 FROM public.complaints c
        WHERE c.id = complaint_updates.complaint_id
          AND c.community_id = complaint_updates.community_id
          AND c.reported_by_user_id = auth.uid()
      )
    )
  );
