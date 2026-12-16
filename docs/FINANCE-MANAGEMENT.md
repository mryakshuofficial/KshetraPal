# KshetraPal OS — Finance & Billing Management

## 1. Scope & Capabilities

- **Maintenance Billing Rules**: Configurable per community (`billing_configs`) supporting `fixed`, `per_sqft`, and `per_property_type` calculation modes alongside water, electricity, parking, other charges, due day, grace days, and fixed or percentage late fees.
- **Monthly Bill Generation**: Issues `maintenance_bills` rows per registered property with deterministic `NUMERIC(14,2)` totals (`computeMonthlyBillBreakdown()`).
- **Atomic Payments & Digital Receipts**: `recordManualBillPayment()` invokes `record_bill_payment_atomic(...)` PostgreSQL RPC with `FOR UPDATE` locking, idempotency key deduplication (`UNIQUE (community_id, idempotency_key)`), automatic `partial` / `paid` status rollups, and immutable `bill_payments` rows enforced by `prevent_immutable_payment_mutation` SQL trigger.
- **Traceable Adjustments**: Completed payments cannot be mutated; corrections create append-only `financial_adjustments` (`credit_note`, `debit_note`, `late_fee_waiver`, `correction`) and update bill balance + `audit_logs`.
- **Income, Expenses, Vendor Payouts & Budgets**: `financial_transactions` and `community_budgets` with approval workflow (`pending` -> `approved` / `rejected`) and client-side CSV ledger export.

## 2. Precision & Security

- All money arithmetic uses integer minor-unit calculations in `src/lib/utils/money.ts` and `NUMERIC(14,2)` in PostgreSQL—never IEEE-754 floating point. Currency is stored explicitly (`INR` default).
- **Access Control**:
  - `community_owner`, `treasurer` (plus platform `super_admin` if inspecting): Full financial management (`canManageFinance`).
  - `secretary`, `chairman`: Community financial overview read-only (`canViewCommunityFinance`).
  - `resident`, `tenant`, `family_member`, `committee_member`: Scoped strictly to bills & receipts for properties assigned to their `community_memberships` record.
  - `security_guard`, `staff`, `service_provider`: Blocked (`FORBIDDEN` / RLS denied).

## 3. Integration Boundaries

- Manual payment verification (UPI manual UTR, bank transfer, cash, cheque) is active now.
- `UpiPaymentProvider` and `PaymentGatewayProvider` in `src/lib/integrations/providers.ts` prepare merchant payment gateway integration points without enabling paid external processing or fabricating gateway settlements.
