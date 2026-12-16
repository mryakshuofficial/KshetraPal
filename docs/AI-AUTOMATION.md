# KshetraPal OS — Free-First AI & Automation Engine

> Powered by `src/lib/ai/local-adapter.ts`, `/api/c/[communitySlug]/ai`, and `/c/[communitySlug]/settings`.

## 1. Zero-Mandatory-Spend Architecture

- Supports local open-weight models via **Ollama** (`OLLAMA_BASE_URL`) when configured, falling back automatically to deterministic zero-dependency community rule engines when running offline or without paid API keys.

## 2. Capabilities

- **Complaint Triage & Duplicate Hints (`triage_complaint`)**: Analyzes resident text/voice transcripts to suggest category (`water`, `electricity`, `lift`, `plumbing`, etc.), urgency priority, department routing, and potential open duplicate tickets.
- **Notice Drafting (`draft_notice`)** & **Knowledge-Base FAQ (`ask_faq`)**: Drafts structured resident notices and answers natural-language queries across published notices and `community_all` vault documents.
- **Workflow Builder & Retry Engine (`automation_workflows` / `automation_executions`)**: Configures `trigger_event -> action_type` automations (bill reminders, complaint escalation, rental expiry, senior check-in alerts) with configurable `retry_limit` and execution audit records.
- **Transparent Analytics & Green Society Score (`computeGreenSocietyScore`)**: Calculates community KPIs and a 0–100 Green Society Score strictly from logged sustainability metrics (`solar`, `rainwater`, `waste`, `water_conservation`, `recycling`)—returning `"No data"` (`isDataSufficient: false`) whenever logs are empty.
