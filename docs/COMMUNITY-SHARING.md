# KshetraPal OS — Community Sharing Modules

## 1. Lost & Found (`lost_found`)

- Supports both `lost` and `found` item reports with category, location, date context, and validated photo paths.
- **Claimant Privacy Protection**: Members submit `lost_found_claim` with a mandatory `verification_note` describing identifying marks/serials. RLS and server filtering ensure `verification_note` is readable **only** by the claimant, the item reporter/owner, and community moderators.
- **Status Lifecycle**: `active -> claimed` (claim approved) `-> completed` (physical handover confirmed).

## 2. Borrow From Neighbor (`borrow`)

- Supports household tools, ladders, wheelchairs, chairs, and event gear with configurable `maxDurationDays`.
- **Conflict Prevention**: Submitting a `borrow_request` validates start < end timestamps and rejects overlapping date windows against existing `approved` or `picked_up` bookings via `hasDateWindowOverlap()`.
- **Condition & Handover Ledger**: Owners approve requests, record `condition_before` at pickup confirmation (`picked_up`), and record `condition_after` upon return confirmation (`returned`) or flag a condition issue (`disputed`).

## 3. Local Services & Shops (`services`)

- Covers Plumber, Electrician, Carpenter, AC & Appliance Repair, Cleaning, and Local Shop directory entries.
- **Provider Verification**: Only authorized community moderators (`community.marketplace.moderate`) can mark `verifiedProvider = true`. Client-supplied verification flags are stripped on creation.
- **Verified Ratings**: Active members (excluding the listing owner) can submit a single upsertable `1–5` star review (`public.marketplace_provider_reviews`), aggregated into `averageRating` and `reviewCount`.

## 4. Group Buying (`group_buying`)

- Organizers configure target price, minimum quantity, maximum participants, and joining deadline.
- Enforces single-join per member, participant cap checks, and deadline enforcement before `group_buy_join`.
- Tracks active participant progress cleanly and keeps manual order status explicit (`collecting` / `order_placed`)—never fabricating online payment capture.

## 5. Carpooling (`carpooling`)

- Drivers publish pickup location, destination, departure date/time, and clamped seat count (`1–8`).
- Enforces available seat checks on join requests; approving a `carpool_join` decrements `availableSeats` (automatically setting `reserved` when full), and post-approval cancellation/rejection restores seats.
- Drivers/riders are protected behind in-app approval and `marketplace_reports` safety reporting.
