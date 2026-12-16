-- KshetraPal OS — P0 Auth & Onboarding Repair:
-- Link community_creation_requests to verified applicant_user_id,
-- allow applicants to track own applications, and prevent duplicate pending requests.

ALTER TABLE public.community_creation_requests
  ADD COLUMN IF NOT EXISTS applicant_user_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_community_creation_requests_applicant
  ON public.community_creation_requests (applicant_user_id, status, created_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_community_app_per_user
  ON public.community_creation_requests (applicant_user_id, lower(community_name))
  WHERE status = 'pending' AND applicant_user_id IS NOT NULL;

CREATE POLICY "Authenticated applicants read own community applications"
  ON public.community_creation_requests FOR SELECT
  TO authenticated
  USING (applicant_user_id = auth.uid());

CREATE UNIQUE INDEX IF NOT EXISTS idx_unique_pending_access_request_email
  ON public.community_access_requests (community_id, lower(email))
  WHERE status = 'pending';
