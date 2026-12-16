# KshetraPal OS — Smart Security, Offline Gate PWA & Staff Passport

> Integrated directly inside `/c/[communitySlug]/security`, `/c/[communitySlug]/staff`, and `/c/[communitySlug]/vehicles` without adding sidebar clutter.

## 1. Offline-First Gate Security PWA (`/c/[communitySlug]/security`)

- **Service Worker (`public/sw-gate.js`)** caches the security gate route shell for intermittent connectivity.
- **Offline Event Queue (`GateOfflineSyncPanel.tsx`)** stores offline QR scans, vehicle entries, visitor check-ins, and patrol pings in `localStorage` and synchronizes them idempotently through `/api/c/[communitySlug]/security/advanced`.
- **Duplicate & Conflict Guards**: Unique constraint `(community_id, client_event_id)` on `gate_offline_sync_events` ignores duplicate replays safely and flags stale/skewed timestamps as conflicts.
- **Patrols & Shift Handovers**: Records security patrol checkpoint inspections and outgoing-to-incoming gate shift handovers cleanly.
- **Hardware Adapters (`src/lib/integrations/providers.ts`)**: `CctvCameraAdapter` and `AnprGateAdapter` define hardware boundaries and explicitly report `configured: false` until physical RTSP/ANPR hardware is attached.

## 2. Universal Staff Passport (`/c/[communitySlug]/staff`)

- Issues portable `KP-STF-*` passports with SHA-256 hashed QR tokens (`staff_passports`), police verification status, and employment history summary.
- **Consent-First Cross-Society Sharing**: `external_share_consent` defaults to `false` and can only be enabled by the passport holder (staff member). Cross-community lookups fail with `403` unless consent is granted, and every external verification writes an entry to `sensitive_access_logs`.
- **Correction & Dispute Workflow**: Supports `correction`, `dispute`, and `reference_verification` tickets via `staff_passport_disputes`.

## 3. Advanced EV Charging (`/c/[communitySlug]/vehicles`)

- Configures charging stations (`ev_charging_stations`) with kW capacity, per-kWh rate, and hourly idle fee.
- Priority queue ordering (`emergency` -> `resident_ev` -> `standard`).
- `calculateEvSessionCharges()` calculates energy + idle fees in integer minor units without automatically triggering unapproved financial charges.
