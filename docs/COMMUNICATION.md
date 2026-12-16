# KshetraPal OS — Communication, Notices & Polls

## 1. Digital Notice Board & Announcements

- Supports `general`, `maintenance`, `water_shutdown`, `electricity_alert`, `event`, `meeting`, and `emergency` categories with `normal`, `high`, and `emergency` priorities.
- Lifecycle states: `draft`, `scheduled`, `published` (and expiry timestamp `expires_at`).
- Draft and scheduled notices remain visible strictly to authorized communication managers (`community_owner`, `secretary`, `chairman`, `committee_member`); residents and guards view active `published` notices only.
- Target scoping (`all`, `buildings`, `roles`) and `notice_read_receipts` (`UNIQUE (notice_id, user_id)`) track acknowledgment cleanly.

## 2. Polls & Surveys

- Multi-option community polls (`community_polls` + `poll_votes`) with configurable `closes_at` timestamps and optional `eligible_roles` restrictions.
- **Single-Vote Enforcement**: `poll_votes` enforces `UNIQUE (poll_id, user_id)` at the database level; duplicate submissions return `CONFLICT`.
- **Governance Scope Notice**: Polls provide structured community polling and feedback collection only and are **not** certified or represented as legally binding statutory AGM voting.

## 3. Meeting Records & Notification Channels

- `community_meetings` stores scheduled date/time, location, meeting type, agenda, attendee lists, minutes, and action items.
- Email, WhatsApp, SMS, and voice-call dispatch are abstracted behind `NotificationChannelProvider` in `src/lib/integrations/providers.ts` and explicitly report `configured: false` until approved external providers are connected.
