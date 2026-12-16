# KshetraPal OS — Visitors & Gate Security

## 1. Modules

- **Visitor Management**: Supports resident `pre_approved` entries and gate `walk_in` entries with `pending` -> `approved` / `rejected` authorization and gate states (`expected`, `checked_in`, `checked_out`, `rejected`).
- **Cryptographic QR Guest Passes**:
  - Generates 192-bit random `kp_gp_*` tokens via `crypto.randomBytes(24)`.
  - Stores only the SHA-256 `token_hash` inside `guest_passes` (never the raw pass token).
  - Supports `single_use` or `multi_use` (`max_uses`) with explicit `expires_at` and server-side revocation (`revokeGuestPass()`).
  - Every gate verification writes a `qr_scan_events` record (`accepted`, `invalid`, `expired`, `revoked`, `exhausted`).
- **Deliveries**: Tracks `food`, `courier`, `ecommerce`, and `service` check-ins linked to verified community properties.
- **Domestic Help**: Maintains helper identity, service category, verification status, and authorized property assignments—visible strictly to authorized security/admin operators (never exposed broadly to arbitrary residents).
- **Security Incidents**: Logs gate incidents with severity (`low`, `medium`, `high`, `critical`).

## 2. Offline & Hardware Preparation

- `QrScannerAdapter` (`src/lib/integrations/providers.ts`) normalizes raw token or URL-encoded QR scanner strings (`?pass=kp_gp_...`).
- **Offline Gate Architecture Note**: All pass verification currently executes online against local/server PostgreSQL so single-use consumption and revocation remain authoritative. Offline queue synchronization and signed local token caches are documented extension points and are **not claimed as active** in Phase 05.
