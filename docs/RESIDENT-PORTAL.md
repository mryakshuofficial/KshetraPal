# KshetraPal OS — Resident Experience, Network, Vehicles & Amenities

## 1. Resident & Family Portal (`/resident`, `/family`)

- **Resident Hub**: Aggregates assigned properties, family count, registered vehicles, open maintenance bills, open complaints, active visitors, upcoming amenity bookings, published notices, active polls, community events, notifications, and an activity feed.
- **Simplified Senior & Family Interface**: Toggleable `Simple Mode` renders large high-contrast action tiles suited for senior citizens and family members.
- **Household & Family Permissions**: `resident_households` and `family_members` track granular household capabilities (`can_approve_visitors`, `can_book_amenities`, `can_view_bills`, `can_raise_complaints`), emergency contacts, blood group consent, and alert preferences.

## 2. Consent-Based Community Professional Directory (`/directory`)

- Residents can opt into listing their occupation, profession, business name, skills, education, experience, and availability.
- **Privacy Enforcement**:
  - Personal phone numbers and emails are omitted from directory DTOs and neighbor views.
  - Non-consented (`consent_granted = false`) or `hidden` profiles are filtered out by `filterVisibleDirectoryProfiles()` and PostgreSQL RLS.
  - Contact requests flow privately via `professional_contact_requests`; future masked relay calls use `MaskedCallingProvider` (`configured: false` until integrated).

## 3. Vehicles, Parking & EV Charging (`/vehicles`)

- Supports multiple household vehicles (`car`, `bike`, `bicycle`, `ev`), assigned vs. guest parking availability, wrong-parking violation reports, slot transfer approval workflows, gate entry/exit logs, and EV charging queue reservations (`ev_charging_bookings`).
- **Privacy**: Resident views filter `vehicles` and `vehicle_entry_logs` strictly to own vehicles unless the actor holds security operator or operations admin privileges.

## 4. Amenities & Community Events (`/amenities`)

- Supports Clubhouse, Party Hall, Garden, Gym, Swimming Pool, Sports Facility, and Custom amenities.
- **Double-Booking Prevention**: Enforced both in `createAmenityBooking()` (`hasOverlappingTimeRange()`) and atomically in PostgreSQL via `prevent_amenity_double_booking` (`pg_advisory_xact_lock`).
- **Cancellation Rules**: `canCancelWithinNotice()` enforces configurable `cancellation_notice_hours` for non-admin members.
- **Community Events**: Supports event calendar, guest capacity waitlisting (`registered` vs `waitlisted`), volunteer roles, and estimated vs. actual expense tracking.
