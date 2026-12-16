# KshetraPal OS — Complaints & Service Management

## 1. Workflow & Categories

- **Categories**: `Water`, `Electricity`, `Lift`, `Plumbing`, `Parking`, `Cleaning`, `Security`, `Noise`, `Common facilities`, `Other`.
- **State Machine**:

```text
submitted -> under_review -> assigned -> in_progress -> resolved -> closed
```

- Controlled reopening (`closed` -> `under_review`) respects `allow_reopen` per ticket (`canTransitionComplaintStatus()`).
- Each complaint receives a structured ticket number (`CMP-YYYYMMDD-XXXX`) and optional property link.

## 2. Role Isolation & Visibility

- **Operations Admins** (`community_owner`, `secretary`, `chairman`, `committee_member`): Review tickets, assign staff (`assigned_to_staff_id`), transition statuses, post both `resident_visible` updates and `internal_only` notes.
- **Staff** (`staff`): Query scope filters strictly by `assigned_to_staff_id` matching the staff user's `community_staff` row; unassigned tickets or other staff members' private internal notes are hidden in both service queries and PostgreSQL RLS.
- **Residents / Tenants / Family Members**: Submit complaints, view only `resident_visible` timeline updates for their submitted/property tickets, and submit 1–5 resolution ratings & feedback once resolved or closed.

## 3. Attachments & Auditability

- `photo_paths` (`jsonb`) stores private object path references (verified safe storage paths) and all workflow transitions write `audit_logs` records (`community.complaints.created`, `community.complaints.updated`, `community.complaints.feedback`).
