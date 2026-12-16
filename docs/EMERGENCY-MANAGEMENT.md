# KshetraPal OS — Emergency & SOS Management

> Accessible via `/c/[communitySlug]/safety` (`src/services/safety-sos.service.ts` + `supabase/migrations/202612160007_phase08_emergency_security_passport_ev.sql`).

## Capabilities

- **One-Tap SOS Alerts**: Medical, Fire, Security, Lift Entrapment, and custom emergency triggers with property/unit location notes, security response tracking (`triggered -> acknowledged -> responding -> resolved | false_alarm`), and explicit disclosure that external emergency dispatch gateways (`112`/ambulance) are not automatically wired in this build.
- **Opt-In Blood Donor Directory**: Members control their consent (`consent_granted`) and availability (`is_available`) explicitly, withdraw consent at any time, and receive private donation requests without exposing personal phone numbers.
- **Community Medical Network**: Automatically surfaces verified doctors, nurses, and paramedics from the opted-in Neighbor Network.
- **Senior Citizen Safety**: Configurable daily `"I'm Okay"` check-in schedule with security desk escalation.
- **Kids Safety & Gate Verification**: Parent-authored child profiles with authorized guardian lists (strictly hidden from unauthorized peers) and parent-approved gate exit verifications logged in `sensitive_access_logs`.
