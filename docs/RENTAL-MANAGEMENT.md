# KshetraPal OS — Property Rental Management

## 1. Separation of Rental Listing vs. Property Occupancy

A core design rule in KshetraPal OS is separating **marketplace rental availability** from **physical unit occupancy** (`public.properties.occupancy_status` & `ownership_status`):

- Posting or pausing a listing in the **Rentals** marketplace section never overwrites `properties.occupancy_status` silently (e.g., an owner preparing to rent out a unit currently occupied by a departing tenant can advertise upcoming availability).
- Non-moderator owners submitting a rental listing start in `pending_approval` status until an administrator approves publication (`community.marketplace.moderate`).

## 2. Features Implemented

- **Rental Listings (`rentals`)**: Monthly rent (`NUMERIC(12,2)`), security deposit, linked unit (`property_id` verified within the same `community_id`), furnishing tier (`unfurnished`, `semi_furnished`, `fully_furnished`), availability date, and photo attachment references.
- **Enquiries, Viewings & Applications**: Private `marketplace_interactions` supporting `rental_enquiry`, `rental_viewing` (preferred slot), and `rental_application`, visible strictly to the requester, property owner, and community admins.
- **Rental Agreements (`public.rental_agreements`)**:
  - Lease start/end date validation (`lease_end >= lease_start`).
  - Monthly rent & deposit tracking (`NUMERIC(12,2)`).
  - Optional tenant membership association (`tenant_membership_id`).
  - Explicit opt-in checkbox (`syncPropertyTenancy`) to transition the linked property to `occupied` / `rented` when a lease is finalized.
  - Automatic expiry reminder flagging (`isExpiringSoon` badge + days-remaining countdown based on `reminder_days_before`).
