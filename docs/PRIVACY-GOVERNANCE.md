# KshetraPal OS — Privacy Governance & Data Rights

> Surface: `/c/[communitySlug]/family` and `/c/[communitySlug]/settings` (`Privacy & Data Rights` tab).

## 1. Purpose-Limited & Least-Privilege Data Controls

- **Medical & Blood Group Data**: Strictly opt-in (`blood_donor_profiles.consent_granted = true`) with one-tap consent withdrawal and zero direct phone disclosure.
- **Child Safety Privacy**: Child profiles and authorized guardian lists are restricted by PostgreSQL RLS strictly to the authorizing parent, gate security guards, and community operations admins.
- **Universal Staff Passports**: Cross-community lookup is blocked at the service layer and RLS unless `external_share_consent = true` is enabled by the staff holder.

## 2. Member Rights & Sensitive Access Auditing

- **Self-Service Personal Data Export**: Verified members can download their own scoped JSON export (`GET /api/c/[slug]/settings?export=personal`) covering profile, household privacy settings, vehicles, blood opt-in, and child records.
- **Correction & Deletion Requests (`privacy_data_requests`)**: Members submit auditable `export`, `correction`, or `deletion` tickets reviewed by authorized community admins.
- **Sensitive Access Audit Trail (`sensitive_access_logs`)**: Automatically logs actor, subject membership, data category (`medical_blood`, `child_safety`, `staff_passport`, `privacy_export`), purpose, and timestamp.
