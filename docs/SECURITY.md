# KshetraPal OS — Security Architecture & Controls

Security is enforced across database, server, and edge layers—never via frontend checks alone.

## 1. Multi-Tenant Isolation & Cross-Tenant Prevention

- Client-provided `community_id`, `tenant_id`, or `role` values are never trusted for authorization.
- `getServerSessionSnapshot()` and `resolveAuthorizedCommunityPortal()` derive identity via `supabase.auth.getUser()` and verify active `community_memberships` on the server.
- Every tenant-owned table enforces PostgreSQL Row Level Security (`ENABLE ROW LEVEL SECURITY`) with `is_super_admin()`, `is_active_community_member(community_id)`, and `is_community_admin(community_id)` helper functions (`SET search_path = public, pg_temp`).

## 2. Privilege Escalation & Onboarding Protections

- **No Public Admin Signup**: `/register` creates standard accounts requiring email verification; `/create-community` is restricted to authenticated, email-verified accounts (`applicant_user_id = auth.uid()`) and enters `pending` review without auto-granting privileges; `/register?code=...` requires a valid admin-generated link.
- **Database Guard Trigger**: `trg_profiles_guard_privileges` blocks non-`service_role` modifications to `profiles.is_super_admin` and `profiles.status`.
- **SQL Role Constraints**: `community_memberships` and `community_invitations` enforce `CHECK (role_key <> 'super_admin')`; `community_registration_links` restricts default roles to `resident`, `tenant`, or `family_member`.
- **Cross-Tenant Property Integrity**: `trg_properties_verify_community` and `property.service.ts` verify that `sector_id`, `building_id`, `floor_id`, `owner_membership_id`, and `tenant_membership_id` all belong strictly to the active `community_id`.
- **Governance Safety**: Communities cannot be permanently deleted through ordinary dashboard actions; suspension requires confirmation, a reason, and writes an audit event.
- **Invitation Controls**: Tokens are stored as SHA-256 hashes (`token_hash`), checked for `status = 'pending'` and `expires_at > now()`, and activated only when the authenticated, email-verified user matches the invitation email.

## 3. Authentication, CSRF, Rate Limiting & OWASP Controls

- **PKCE OAuth & Recovery**: `/api/auth/callback` exchanges authorization codes server-side, verifies confirmed email status, sanitizes `next` redirects via `sanitizeRedirectPath()`, and never grants privileged roles from Google login alone.
- **CSRF Defense**: State-changing Route Handlers (`/api/auth/logout`, `/api/onboarding/*`, `/api/contact`) validate same-origin headers via `verifySameOrigin()`.
- **Rate Limiting**: Auth, onboarding, invitation activation, and contact Route Handlers apply `checkRateLimit()` (designed for Cloudflare KV / Durable Objects backing in production).
- **Security Headers**: `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy` are configured in `next.config.ts`.
- **Secrets & Logging Hygiene**: `SUPABASE_SERVICE_ROLE_KEY` is strictly server-only; `recordSecurityAuditLog()` never logs credentials or raw secrets.

## 4. Phase 05 Operational Security Controls

- **Financial Integrity**: `NUMERIC(14,2)` database storage and integer minor-unit calculations prevent float drift; `prevent_immutable_payment_mutation` trigger blocks silent edits/deletes on `bill_payments`; idempotency keys reject duplicate payment submissions; `record_bill_payment_atomic()` runs inside an atomic transaction.
- **Role-Scoped Operational Queries & RLS**:
  - Residents view only bills for their assigned properties and `resident_visible` updates on their complaints.
  - Staff query scope restricts complaints to `assigned_to_staff_id` matching the staff user.
  - Security guards are blocked from `finance` endpoints and payroll (`staff_salaries`).
  - Domestic help personal records remain hidden from arbitrary resident reads.
  - Committee members cannot read or write `staff_salaries`; salary ledger access is limited to `community_owner`, `treasurer`, and `secretary`.
- **Cryptographic Visitor Passes**: Raw QR guest pass strings (`kp_gp_*`) are returned once on creation and hashed with SHA-256 (`token_hash`) before storage; single-use, multi-use, expiry, and revocation checks are enforced server-side and logged in `qr_scan_events`.

## 5. Phase 06 Resident Privacy, Directory Consent & Booking Integrity

- **Family & Household Privacy**: `resident_households` and `family_members` restrict reads and updates to household members and authorized operations admins; granular family permission flags prevent unauthorized visitor or billing actions.
- **Consent-Controlled Professional Directory**: Neighbors without explicit `consent_granted = true` and non-`hidden` visibility are excluded both in PostgreSQL RLS and `filterVisibleDirectoryProfiles()`. Personal phone numbers and email addresses are never included in directory search DTOs; `MaskedCallingProvider` prepares future relay calling safely.
- **Private Vehicle Records**: Resident queries return only the signed-in member's own vehicles and vehicle gate entry logs while keeping shared guest/EV parking availability visible.
- **Atomic Amenity Overlap Protection**: `prevent_amenity_double_booking()` uses `pg_advisory_xact_lock` to prevent concurrent time-slot double-bookings alongside cancellation notice enforcement.
- **Marketplace & Resource Sharing Controls (Phase 07)**:
  - **Claimant & Applicant Privacy**: `marketplace_interactions` (`lost_found_claim` verification notes, `rental_application` details, borrow requests) and `rental_agreements` are restricted by PostgreSQL RLS and server DTOs to the requester/tenant, listing/property owner, and operations moderators.
  - **Contact Consent Protection**: Owner unit labels are revealed only when `contact_consent = true`; personal emails and phone numbers are never publicly exposed on marketplace cards.
  - **Moderator-Only Privilege Gates**: Approving `pending_approval` rental listings, marking `verifiedProvider = true` on local services, and removing flagged listings enforce `canModerateMarketplace` server-side.
  - **Borrow Conflict & Capacity Integrity**: Overlap detection prevents concurrent approved/picked-up borrow bookings; carpool join approval atomically updates `availableSeats`; group-buying enforces joining deadlines and participant caps.
  - **Safe Attachment Validation**: Image references reject path traversal (`..`), script schemes, and non-JPEG/PNG/WebP magic-byte signatures (`src/lib/security/upload-validation.ts`).
- **Safety, Staff Passport & Governance Controls (Phases 08–10)**:
  - **Medical & Child Privacy**: Blood donor listings enforce `consent_granted = true AND is_available = true` with zero public phone disclosure; child safety & gate exit records are strictly scoped to parent, gate guards, and operations admins.
  - **Cross-Community Passport Consent**: Staff passport lookups across societies return `403` unless the holder explicitly enables `external_share_consent`, logged to `sensitive_access_logs`.
  - **Document Isolation & Importer Safety**: Documents enforce `visibility` scopes (`community_all`, `committee_only`, `owner_only`, `restricted_private`) and validate `PDF/JPEG/PNG/WebP` magic bytes; CSV imports stage in preview (`import_batches`) prior to authorized commit with full batch rollback.
  - **White-Label & Subdomain Safety**: Subdomain host resolution rejects `localhost`, raw IP addresses, and reserved hosts while validating custom hex palettes against `#RRGGBB`.
