# KshetraPal OS — Community Marketplace & Resource Sharing

> Unified community-scoped marketplace at `/c/[communitySlug]/marketplace` backed by `src/services/marketplace.service.ts` and `supabase/migrations/202612160006_phase07_marketplace_and_sharing.sql`.

## 1. Unified Architecture

Rather than creating seven disjoint UI systems or disconnected menus, all seven neighbor commerce and sharing workflows share one consistent model (`public.community_marketplace_listings` + `public.marketplace_interactions`):

1. **Property Rentals (`rentals`)**
2. **Buy & Sell (`buy_sell`)**
3. **Local Services & Shop Directory (`services`)**
4. **Lost & Found (`lost_found`)**
5. **Borrow From Neighbor (`borrow`)**
6. **Group Buying (`group_buying`)**
7. **Carpooling (`carpooling`)**

## 2. Shared Capabilities & UX Flow

- **Browse, Search, Filter & Sort**: Filter by section chip, category, keyword search (matching title, description, pickup point, and destination), and price/recency sorting.
- **Progressive Disclosure**: Posting (`CreateListingDrawer`) and responding/moderating (`ListingDetailDrawer`) live inside Escape-dismissible slide-over drawers rather than crowding the main browse canvas.
- **Owner Contact Privacy**: Personal phone numbers and email addresses are never exposed publicly. Unit numbers are displayed only when `contact_consent = true`; default coordination flows privately via in-app requests.
- **Safety Reporting & Moderation**: Members can submit reports (`public.marketplace_reports`) on any listing or carpool ride. Operations moderators (`community_owner`, `secretary`, `chairman`, `committee_member`) can review reports, dismiss or resolve them, and remove non-compliant listings.

## 3. Implementation Status

- **Completed**: Multi-tenant RLS, all 7 listing sections, search/category/sort, privacy controls, moderation reports, service ratings, rental agreements & expiry flags, borrow conflict checks, carpool seat decrement, audit logging.
- **Partial / Prepared**: Photo paths validated by magic-byte/path sanitization helper (`src/lib/security/upload-validation.ts`); optional Supabase Storage bucket upload UI deferred cleanly without breaking metadata attachment paths.
- **Planned / Out of Scope**: Automated online escrow/payment gateway capture for buy-sell or group-buy orders (`organizerOrderStatus` explicitly tracks coordination outside automatic payments).
