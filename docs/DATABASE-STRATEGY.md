# KshetraPal OS — Database Strategy

> **Status:** Phase 02 identity, tenancy, and branding migrations authored in `supabase/migrations/`. Do not apply to production without verified Supabase credentials and explicit approval.

## 1. Core Principles

- **PostgreSQL as Enforcer**: Every tenant-scoped table enforces isolation in the database via Row Level Security (RLS), complementing application-layer checks.
- **Sequential Migrations Only**: All schema changes live in timestamped SQL files inside `supabase/migrations/`. Applied migrations are immutable.
- **Idempotent Seeds**: Static role/permission seeds and non-PII dev seeds stay idempotent (`ON CONFLICT DO NOTHING`).

## 2. Mandatory Table Conventions

Every community/tenant-scoped table in `public` includes:

- `id uuid PRIMARY KEY DEFAULT gen_random_uuid()`
- `community_id uuid NOT NULL REFERENCES public.communities(id) ON DELETE CASCADE`
- `created_at timestamptz NOT NULL DEFAULT now()`
- `updated_at timestamptz NOT NULL DEFAULT now()`

Additional rules:

- Enable RLS (`ALTER TABLE ... ENABLE ROW LEVEL SECURITY;`) in the **same migration** that creates the table.
- Add composite indexes led by `community_id` (e.g., `(community_id, status)`).
- Use `timestamptz` for all timestamps and `numeric` for financial amounts (never floating point).
- Pin `SET search_path = public, pg_temp` on every stored function or trigger.

## 3. Phase 02–04 Core Schema (`202612150001` – `202612150004`)

1. **Identity & RBAC**: `profiles` (1:1 with `auth.users`, anti-escalation trigger on `is_super_admin`), `roles` (12 initial roles), `permissions`, `role_permissions`.
2. **Communities, Branding & Modules**: `communities` (`slug`, `community_type`, `status`, `suspension_reason`, `property_hierarchy_mode`), `community_branding`, `community_modules`.
3. **Controlled Onboarding**: `community_creation_requests` (with `rejection_reason` and `created_community_id`), `community_registration_links`, `community_access_requests`, `community_invitations` (`token_hash`, `expires_at`, email-matched), `community_memberships`.
4. **Flexible Property Hierarchy**: `property_sectors`, `property_buildings`, `property_floors`, `properties` (with `trg_properties_verify_community` cross-tenant reference integrity trigger).
5. **Platform Config & Governance**: `platform_settings`, `audit_logs` (append-only security audit trail) + RLS helper functions (`is_super_admin`, `is_active_community_member`, `is_community_admin`).

## 4. Phase 05 Operations Schema (`202612160001` – `202612160003`)

1. **Finance & Billing**: `billing_configs`, `maintenance_bills`, `bill_payments` (immutable via `prevent_immutable_payment_mutation` trigger), `financial_adjustments`, `financial_transactions`, `community_budgets`, and atomic `record_bill_payment_atomic(...)` RPC (`FOR UPDATE` locking + idempotency deduplication).
2. **Complaints & Services**: `complaints`, `complaint_updates` (visibility-separated `resident_visible` vs `internal_only`), plus `is_finance_admin`, `is_operations_admin`, and `is_property_resident_member` SQL helpers.
3. **Visitors & Gate Security**: `visitors`, `guest_passes` (SHA-256 `token_hash`), `qr_scan_events`, `deliveries`, `domestic_help_profiles`, `domestic_help_assignments`, `domestic_help_logs`, `security_incidents`.
4. **Staff & Communication**: `community_staff`, `staff_attendance`, `staff_leave_requests`, `staff_tasks`, `staff_salaries` (restricted to finance/owner RLS), `community_notices`, `notice_read_receipts`, `community_polls`, `poll_votes` (`UNIQUE (poll_id, user_id)`), and `community_meetings`.

## 5. Phase 06 Resident Experience, Directory, Vehicles & Amenities (`202612160004`)

1. **Resident & Family**: `current_community_membership_id(target_community_id)` helper, `resident_households` (including `preferred_simple_mode`, `privacy_settings`, `notification_preferences`), and `family_members` (with per-member permission flags).
2. **Consent-Based Professional Directory**: `community_professional_profiles` (gated by `consent_granted` and `directory_visibility`) and `professional_contact_requests` (private requester-to-recipient inquiries).
3. **Vehicles & Parking**: `parking_slots`, `vehicles`, `parking_slot_transfers`, `parking_violations`, `vehicle_entry_logs`, and `ev_charging_bookings`.
4. **Amenities & Events**: `community_amenities`, `amenity_bookings` (guarded by `prevent_amenity_double_booking()` advisory-lock trigger), `community_events`, and `event_registrations`.

### Phase 07 Tables (Migration `202612160006`)

1. **Unified Marketplace**: `community_marketplace_listings` (`section`, `category`, `status`, `owner_membership_id`, `property_id`, `contact_consent`, `metadata`) and `marketplace_interactions` (with strict private RLS scoping for claimant proof, borrow date windows, group-buy joins, and carpool seat approvals).
2. **Rental Agreements**: `rental_agreements` (`property_id`, `owner_membership_id`, `tenant_membership_id`, `monthly_rent`, `security_deposit`, `lease_start`, `lease_end`, `reminder_days_before`) separated cleanly from `properties.occupancy_status`.
3. **Service Ratings & Moderation**: `marketplace_provider_reviews` (unique per reviewer/listing) and `marketplace_reports` (reporter + operations moderator visibility).

### Phases 08–10 Tables (Migrations `202612160007` & `202612160008`)

1. **Emergency & Family Safety**: `emergency_sos_alerts`, `blood_donor_profiles` (opt-in RLS), `blood_donation_requests`, `senior_safety_checkins`, `child_safety_profiles`, and `child_exit_requests` (parent/guard/admin RLS only).
2. **Offline Gate Sync, Staff Passport & EV Charging**: `gate_offline_sync_events` (`UNIQUE (community_id, client_event_id)`), `security_patrol_logs`, `gate_shift_handovers`, `staff_passports`, `staff_passport_disputes`, `ev_charging_stations`, plus extended `ev_charging_bookings`.
3. **Documents, Assets, AI, Sustainability & Privacy**: `community_documents`, `document_versions`, `community_assets`, `asset_maintenance_logs`, `import_batches`, `automation_workflows`, `automation_executions`, `sustainability_metrics`, `community_initiatives`, `privacy_data_requests`, `sensitive_access_logs`, and white-label columns on `community_branding`.
