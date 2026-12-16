"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  IndianRupee,
  Receipt,
  Search,
  Wallet,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { downloadCsvFile, postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { SlideOverDrawer } from "@/features/shared/components/SlideOverDrawer";
import { StatCard } from "@/features/shared/components/StatCard";
import { formatMoney } from "@/lib/utils/money";
import type { FinanceOverviewData, MaintenanceBillItem } from "@/types/operations";

interface FinanceConsoleProps {
  communitySlug: string;
  data: FinanceOverviewData;
}

type FinanceTab = "bills" | "transactions" | "budgets" | "config";

const BILL_STATUS_TONES: Record<string, "neutral" | "brand" | "accent" | "success"> = {
  paid: "success",
  partial: "accent",
  unpaid: "neutral",
  overdue: "accent",
};

export function FinanceConsole({ communitySlug, data }: FinanceConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/finance`;

  const [activeTab, setActiveTab] = useState<FinanceTab>("bills");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const [selectedBill, setSelectedBill] = useState<MaintenanceBillItem | null>(null);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );
  const [busyAction, setBusyAction] = useState<string | null>(null);

  // Billing configuration state
  const [rateMode, setRateMode] = useState(data.config?.defaultRateMode ?? "fixed");
  const [baseAmount, setBaseAmount] = useState(String(data.config?.baseMaintenanceAmount ?? 2500));
  const [ratePerSqft, setRatePerSqft] = useState(String(data.config?.ratePerSqft ?? 0));
  const [waterCharge, setWaterCharge] = useState(String(data.config?.waterCharge ?? 0));
  const [electricityCharge, setElectricityCharge] = useState(
    String(data.config?.electricityCharge ?? 0)
  );
  const [parkingCharge, setParkingCharge] = useState(String(data.config?.parkingCharge ?? 0));
  const [dueDay, setDueDay] = useState(String(data.config?.dueDay ?? 10));
  const [lateFeeType, setLateFeeType] = useState(data.config?.lateFeeType ?? "fixed");
  const [lateFeeValue, setLateFeeValue] = useState(String(data.config?.lateFeeValue ?? 0));
  const [graceDays, setGraceDays] = useState(String(data.config?.graceDays ?? 5));

  // Generate bills state
  const currentMonth = new Date().toISOString().slice(0, 7);
  const [billingMonth, setBillingMonth] = useState(currentMonth);

  // Manual payment form state (inside bill drawer)
  const [payAmount, setPayAmount] = useState("");
  const [payMethod, setPayMethod] = useState("upi_manual");
  const [payRef, setPayRef] = useState("");
  const [payNotes, setPayNotes] = useState("");

  // Adjustment form state (inside bill drawer)
  const [adjType, setAdjType] = useState("credit_note");
  const [adjAmount, setAdjAmount] = useState("");
  const [adjReason, setAdjReason] = useState("");

  // Transaction form state
  const [txType, setTxType] = useState<"income" | "expense" | "vendor_payment">("expense");
  const [txCategory, setTxCategory] = useState("Maintenance");
  const [txTitle, setTxTitle] = useState("");
  const [txVendor, setTxVendor] = useState("");
  const [txAmount, setTxAmount] = useState("");
  const [txDate, setTxDate] = useState(new Date().toISOString().slice(0, 10));
  const [txRef, setTxRef] = useState("");

  // Budget form state
  const [budgetYear, setBudgetYear] = useState("2026-27");
  const [budgetCategory, setBudgetCategory] = useState("Security & Gate");
  const [budgetAmount, setBudgetAmount] = useState("");

  const filteredBills = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.bills.filter((b) => {
      const matchesStatus = statusFilter === "all" || b.status === statusFilter;
      const matchesQuery =
        !q ||
        b.billNumber.toLowerCase().includes(q) ||
        b.propertyNumber.toLowerCase().includes(q) ||
        b.billingMonth.includes(q);
      return matchesStatus && matchesQuery;
    });
  }, [data.bills, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredBills.length / pageSize));
  const pagedBills = filteredBills.slice((page - 1) * pageSize, page * pageSize);

  const selectedBillPayments = useMemo(
    () => (selectedBill ? data.payments.filter((p) => p.billId === selectedBill.id) : []),
    [data.payments, selectedBill]
  );

  async function runAction(
    key: string,
    action: string,
    payload: Record<string, unknown>,
    successMsg: string,
    onSuccess?: () => void
  ) {
    setBusyAction(key);
    setFeedback(null);
    const res = await postCommunityAction(endpoint, action, payload);
    setBusyAction(null);
    if (!res.ok) {
      setFeedback({ tone: "error", message: res.message });
      return;
    }
    setFeedback({ tone: "success", message: successMsg });
    onSuccess?.();
    router.refresh();
  }

  function handleExportBillsCsv() {
    downloadCsvFile(
      `${communitySlug}-maintenance-bills.csv`,
      [
        "Bill Number",
        "Property",
        "Month",
        "Total",
        "Adjustments",
        "Paid",
        "Balance Due",
        "Due Date",
        "Status",
      ],
      filteredBills.map((b) => [
        b.billNumber,
        b.propertyNumber,
        b.billingMonth,
        b.totalAmount,
        b.adjustmentAmount,
        b.paidAmount,
        b.balanceDue,
        b.dueDate,
        b.status,
      ])
    );
  }

  return (
    <div className="space-y-6">
      {data.canViewCommunitySummary ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            label="Total Billed"
            value={formatMoney(data.summary.totalBilled, data.currency)}
            helper="Cumulative maintenance billed"
            icon={FileText}
          />
          <StatCard
            label="Total Collected"
            value={formatMoney(data.summary.totalCollected, data.currency)}
            helper="Verified manual & gateway receipts"
            icon={CheckCircle2}
          />
          <StatCard
            label="Outstanding Balance"
            value={formatMoney(data.summary.outstandingAmount, data.currency)}
            helper="Pending across open bills"
            icon={IndianRupee}
            tone="accent"
          />
          <StatCard
            label="Approved Expenses"
            value={formatMoney(data.summary.monthlyExpenses, data.currency)}
            helper="Approved expenses & vendor payouts"
            icon={Wallet}
            tone="neutral"
          />
        </div>
      ) : (
        <Alert tone="info" title="My Unit Billing Ledger">
          Viewing maintenance bills and verified payment receipts for your assigned properties only.
        </Alert>
      )}

      {feedback ? (
        <Alert
          tone={feedback.tone}
          title={feedback.tone === "success" ? "Updated" : "Action Failed"}
        >
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "bills", label: "Maintenance Bills", show: true },
              {
                id: "transactions",
                label: "Income & Expenses",
                show: data.canViewCommunitySummary,
              },
              { id: "budgets", label: "Budgets", show: data.canViewCommunitySummary },
              { id: "config", label: "Billing Rules", show: data.canManage },
            ] as const
          )
            .filter((t) => t.show)
            .map((tab) => (
              <Button
                key={tab.id}
                variant={activeTab === tab.id ? "primary" : "secondary"}
                size="sm"
                onClick={() => setActiveTab(tab.id)}
              >
                {tab.label}
              </Button>
            ))}
        </div>

        {activeTab === "bills" ? (
          <Button variant="outline" size="sm" onClick={handleExportBillsCsv}>
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export CSV
          </Button>
        ) : null}
      </div>

      {activeTab === "bills" ? (
        <div className="space-y-4">
          {data.canManage ? (
            <Card className="flex flex-wrap items-end justify-between gap-4 p-4">
              <div className="min-w-48 flex-1">
                <Input
                  label="Generate Monthly Bills (YYYY-MM)"
                  value={billingMonth}
                  onChange={(e) => setBillingMonth(e.target.value)}
                  placeholder="2026-12"
                />
              </div>
              <Button
                variant="accent"
                loading={busyAction === "generate_bills"}
                onClick={() =>
                  runAction(
                    "generate_bills",
                    "generate_bills",
                    { billingMonth },
                    `Generated maintenance bills for ${billingMonth}.`
                  )
                }
              >
                Generate Property Bills
              </Button>
            </Card>
          ) : null}

          <Card className="space-y-4 p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="relative sm:col-span-2">
                <Input
                  placeholder="Search by bill number, property unit, or YYYY-MM..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPage(1);
                  }}
                />
                <Search
                  className="pointer-events-none absolute right-3 top-3.5 h-4 w-4 text-muted"
                  aria-hidden="true"
                />
              </div>
              <Select
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                options={[
                  { label: "All Statuses", value: "all" },
                  { label: "Unpaid", value: "unpaid" },
                  { label: "Partial", value: "partial" },
                  { label: "Overdue", value: "overdue" },
                  { label: "Paid", value: "paid" },
                ]}
              />
            </div>

            {pagedBills.length === 0 ? (
              <EmptyState
                icon={Receipt}
                title="No maintenance bills match"
                description={
                  data.canManage
                    ? "Configure billing rules and generate monthly bills for registered properties."
                    : "Once bills are issued for your unit, they will appear here with downloadable payment receipts."
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-muted">
                    <tr>
                      <th className="py-2.5 pr-3 font-medium">Bill #</th>
                      <th className="py-2.5 pr-3 font-medium">Unit</th>
                      <th className="py-2.5 pr-3 font-medium">Month</th>
                      <th className="py-2.5 pr-3 font-medium">Total</th>
                      <th className="py-2.5 pr-3 font-medium">Paid</th>
                      <th className="py-2.5 pr-3 font-medium">Balance</th>
                      <th className="py-2.5 pr-3 font-medium">Status</th>
                      <th className="py-2.5 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {pagedBills.map((bill) => (
                      <tr key={bill.id} className="hover:bg-surface-subtle/50">
                        <td className="py-3 pr-3 font-medium text-foreground">{bill.billNumber}</td>
                        <td className="py-3 pr-3 text-foreground">{bill.propertyNumber}</td>
                        <td className="py-3 pr-3 text-muted">{bill.billingMonth}</td>
                        <td className="py-3 pr-3 tabular-nums">
                          {formatMoney(bill.totalAmount, bill.currency)}
                        </td>
                        <td className="py-3 pr-3 tabular-nums">
                          {formatMoney(bill.paidAmount, bill.currency)}
                        </td>
                        <td className="py-3 pr-3 font-semibold tabular-nums">
                          {formatMoney(bill.balanceDue, bill.currency)}
                        </td>
                        <td className="py-3 pr-3">
                          <Badge tone={BILL_STATUS_TONES[bill.status] ?? "neutral"}>
                            {bill.status}
                          </Badge>
                        </td>
                        <td className="py-3 text-right">
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              setSelectedBill(bill);
                              setPayAmount(String(bill.balanceDue > 0 ? bill.balanceDue : ""));
                            }}
                          >
                            {data.canManage ? "Manage / Pay" : "Receipts"}
                          </Button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {totalPages > 1 ? (
              <div className="flex items-center justify-between pt-2 text-xs text-muted">
                <span>
                  Page {page} of {totalPages}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page <= 1}
                    onClick={() => setPage((p) => p - 1)}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={page >= totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            ) : null}
          </Card>

          <Alert tone="info" title="UPI & Payment Gateway Readiness">
            Manual UPI, bank transfer, cheque, and cash verification are active via atomic receipts.
            Automated UPI/gateway webhooks are abstracted behind <code>UpiPaymentProvider</code> and{" "}
            <code>PaymentGatewayProvider</code> and are not yet connected to a live merchant
            gateway.
          </Alert>
        </div>
      ) : null}

      {activeTab === "transactions" && data.canViewCommunitySummary ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {data.canManage ? (
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Record Income / Expense</h3>
              <Select
                label="Entry Type"
                value={txType}
                onChange={(e) => setTxType(e.target.value as typeof txType)}
                options={[
                  { label: "Expense", value: "expense" },
                  { label: "Vendor Payment", value: "vendor_payment" },
                  { label: "Income", value: "income" },
                ]}
              />
              <Input
                label="Category"
                value={txCategory}
                onChange={(e) => setTxCategory(e.target.value)}
              />
              <Input
                label="Title"
                value={txTitle}
                onChange={(e) => setTxTitle(e.target.value)}
                placeholder="Diesel generator service"
              />
              <Input
                label="Vendor / Payee (Optional)"
                value={txVendor}
                onChange={(e) => setTxVendor(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <Input
                  label="Amount"
                  type="number"
                  step="0.01"
                  value={txAmount}
                  onChange={(e) => setTxAmount(e.target.value)}
                />
                <Input
                  label="Date"
                  type="date"
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                />
              </div>
              <Input label="Reference #" value={txRef} onChange={(e) => setTxRef(e.target.value)} />
              <Button
                className="w-full"
                loading={busyAction === "record_transaction"}
                onClick={() =>
                  runAction(
                    "record_transaction",
                    "record_transaction",
                    {
                      entryType: txType,
                      category: txCategory,
                      title: txTitle,
                      vendorName: txVendor,
                      amount: Number(txAmount),
                      transactionDate: txDate,
                      referenceNumber: txRef,
                    },
                    "Financial entry submitted for approval.",
                    () => {
                      setTxTitle("");
                      setTxAmount("");
                      setTxRef("");
                    }
                  )
                }
              >
                Submit Ledger Entry
              </Button>
            </Card>
          ) : null}

          <Card
            className={
              data.canManage ? "space-y-4 p-5 lg:col-span-2" : "space-y-4 p-5 lg:col-span-3"
            }
          >
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-foreground">Community Ledger</h3>
              <Button
                size="sm"
                variant="outline"
                onClick={() =>
                  downloadCsvFile(
                    `${communitySlug}-financial-ledger.csv`,
                    ["Date", "Type", "Category", "Title", "Vendor", "Amount", "Approval"],
                    data.transactions.map((t) => [
                      t.transactionDate,
                      t.entryType,
                      t.category,
                      t.title,
                      t.vendorName ?? "",
                      t.amount,
                      t.approvalStatus,
                    ])
                  )
                }
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Export Ledger
              </Button>
            </div>

            {data.transactions.length === 0 ? (
              <EmptyState
                icon={CreditCard}
                title="No ledger transactions recorded"
                description="Income entries, maintenance expenses, and vendor payouts will appear here."
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-border text-muted">
                    <tr>
                      <th className="py-2 pr-3 font-medium">Date</th>
                      <th className="py-2 pr-3 font-medium">Title</th>
                      <th className="py-2 pr-3 font-medium">Category</th>
                      <th className="py-2 pr-3 font-medium">Amount</th>
                      <th className="py-2 pr-3 font-medium">Approval</th>
                      {data.canManage ? (
                        <th className="py-2 text-right font-medium">Decision</th>
                      ) : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {data.transactions.map((t) => (
                      <tr key={t.id}>
                        <td className="py-2.5 pr-3 text-muted">{t.transactionDate}</td>
                        <td className="py-2.5 pr-3 font-medium text-foreground">
                          {t.title}
                          {t.vendorName ? (
                            <span className="block text-[11px] font-normal text-muted">
                              {t.vendorName}
                            </span>
                          ) : null}
                        </td>
                        <td className="py-2.5 pr-3 text-muted">{t.category}</td>
                        <td className="py-2.5 pr-3 tabular-nums">
                          {formatMoney(t.amount, t.currency)}
                        </td>
                        <td className="py-2.5 pr-3">
                          <Badge
                            tone={
                              t.approvalStatus === "approved"
                                ? "success"
                                : t.approvalStatus === "rejected"
                                  ? "accent"
                                  : "neutral"
                            }
                          >
                            {t.approvalStatus}
                          </Badge>
                        </td>
                        {data.canManage ? (
                          <td className="py-2.5 text-right">
                            {t.approvalStatus === "pending" ? (
                              <div className="flex justify-end gap-1.5">
                                <Button
                                  size="sm"
                                  variant="primary"
                                  loading={busyAction === `approve-${t.id}`}
                                  onClick={() =>
                                    runAction(
                                      `approve-${t.id}`,
                                      "approve_transaction",
                                      { transactionId: t.id, decision: "approved" },
                                      "Transaction approved."
                                    )
                                  }
                                >
                                  Approve
                                </Button>
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  loading={busyAction === `reject-${t.id}`}
                                  onClick={() =>
                                    runAction(
                                      `reject-${t.id}`,
                                      "approve_transaction",
                                      { transactionId: t.id, decision: "rejected" },
                                      "Transaction rejected."
                                    )
                                  }
                                >
                                  Reject
                                </Button>
                              </div>
                            ) : (
                              <span className="text-[11px] text-muted">Finalized</span>
                            )}
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {activeTab === "budgets" && data.canViewCommunitySummary ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {data.canManage ? (
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Set Annual Category Budget</h3>
              <Input
                label="Fiscal Year"
                value={budgetYear}
                onChange={(e) => setBudgetYear(e.target.value)}
              />
              <Input
                label="Category"
                value={budgetCategory}
                onChange={(e) => setBudgetCategory(e.target.value)}
              />
              <Input
                label="Allocated Amount"
                type="number"
                step="0.01"
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
              />
              <Button
                className="w-full"
                loading={busyAction === "save_budget"}
                onClick={() =>
                  runAction(
                    "save_budget",
                    "save_budget",
                    {
                      fiscalYear: budgetYear,
                      category: budgetCategory,
                      allocatedAmount: Number(budgetAmount),
                    },
                    "Budget allocation saved.",
                    () => setBudgetAmount("")
                  )
                }
              >
                Save Budget
              </Button>
            </Card>
          ) : null}
          <Card
            className={
              data.canManage ? "space-y-3 p-5 lg:col-span-2" : "space-y-3 p-5 lg:col-span-3"
            }
          >
            <h3 className="text-sm font-semibold text-foreground">Budget Allocations</h3>
            {data.budgets.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title="No budgets configured"
                description="Add fiscal year allocations by department or expense category."
              />
            ) : (
              <div className="divide-y divide-border">
                {data.budgets.map((b) => (
                  <div key={b.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-medium text-foreground">{b.category}</p>
                      <p className="text-xs text-muted">FY {b.fiscalYear}</p>
                    </div>
                    <p className="font-semibold tabular-nums text-foreground">
                      {formatMoney(b.allocatedAmount, data.currency)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {activeTab === "config" && data.canManage ? (
        <Card className="space-y-4 p-5">
          <h3 className="text-sm font-semibold text-foreground">
            Monthly Maintenance Billing Rules
          </h3>
          <div className="grid gap-4 sm:grid-cols-3">
            <Select
              label="Rate Mode"
              value={rateMode}
              onChange={(e) => setRateMode(e.target.value as typeof rateMode)}
              options={[
                { label: "Fixed per property", value: "fixed" },
                { label: "Per sq. ft. area", value: "per_sqft" },
                { label: "Per property type", value: "per_property_type" },
              ]}
            />
            <Input
              label="Base Maintenance"
              type="number"
              step="0.01"
              value={baseAmount}
              onChange={(e) => setBaseAmount(e.target.value)}
            />
            <Input
              label="Rate per Sq.ft"
              type="number"
              step="0.01"
              value={ratePerSqft}
              onChange={(e) => setRatePerSqft(e.target.value)}
            />
            <Input
              label="Water Charge"
              type="number"
              step="0.01"
              value={waterCharge}
              onChange={(e) => setWaterCharge(e.target.value)}
            />
            <Input
              label="Electricity Charge"
              type="number"
              step="0.01"
              value={electricityCharge}
              onChange={(e) => setElectricityCharge(e.target.value)}
            />
            <Input
              label="Parking Charge"
              type="number"
              step="0.01"
              value={parkingCharge}
              onChange={(e) => setParkingCharge(e.target.value)}
            />
            <Input
              label="Due Day of Month (1-28)"
              type="number"
              value={dueDay}
              onChange={(e) => setDueDay(e.target.value)}
            />
            <Select
              label="Late Fee Type"
              value={lateFeeType}
              onChange={(e) => setLateFeeType(e.target.value as typeof lateFeeType)}
              options={[
                { label: "Fixed fee", value: "fixed" },
                { label: "Percentage (%)", value: "percent" },
              ]}
            />
            <Input
              label="Late Fee Value"
              type="number"
              step="0.01"
              value={lateFeeValue}
              onChange={(e) => setLateFeeValue(e.target.value)}
            />
            <Input
              label="Grace Days"
              type="number"
              value={graceDays}
              onChange={(e) => setGraceDays(e.target.value)}
            />
          </div>
          <Button
            loading={busyAction === "save_config"}
            onClick={() =>
              runAction(
                "save_config",
                "save_config",
                {
                  currency: data.currency || "INR",
                  defaultRateMode: rateMode,
                  baseMaintenanceAmount: Number(baseAmount),
                  ratePerSqft: Number(ratePerSqft),
                  waterCharge: Number(waterCharge),
                  electricityCharge: Number(electricityCharge),
                  parkingCharge: Number(parkingCharge),
                  dueDay: Number(dueDay),
                  lateFeeType,
                  lateFeeValue: Number(lateFeeValue),
                  graceDays: Number(graceDays),
                },
                "Billing configuration updated."
              )
            }
          >
            Save Billing Rules
          </Button>
        </Card>
      ) : null}

      <SlideOverDrawer
        open={Boolean(selectedBill)}
        title={selectedBill ? `Bill ${selectedBill.billNumber}` : "Bill Details"}
        subtitle={
          selectedBill
            ? `Unit ${selectedBill.propertyNumber} • ${selectedBill.billingMonth} • Due ${selectedBill.dueDate}`
            : undefined
        }
        onClose={() => setSelectedBill(null)}
      >
        {selectedBill ? (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-border bg-surface-subtle p-4 text-xs">
              <div>
                <p className="text-muted">Billed Total</p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {formatMoney(selectedBill.totalAmount, selectedBill.currency)}
                </p>
              </div>
              <div>
                <p className="text-muted">Adjustments</p>
                <p className="mt-0.5 font-semibold text-foreground">
                  {formatMoney(selectedBill.adjustmentAmount, selectedBill.currency)}
                </p>
              </div>
              <div>
                <p className="text-muted">Paid So Far</p>
                <p className="mt-0.5 font-semibold text-success">
                  {formatMoney(selectedBill.paidAmount, selectedBill.currency)}
                </p>
              </div>
              <div>
                <p className="text-muted">Balance Due</p>
                <p className="mt-0.5 font-semibold text-accent">
                  {formatMoney(selectedBill.balanceDue, selectedBill.currency)}
                </p>
              </div>
            </div>

            {data.canManage ? (
              <div className="space-y-3 border-b border-border pb-5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Record Manual Payment
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <Input
                    label="Amount"
                    type="number"
                    step="0.01"
                    value={payAmount}
                    onChange={(e) => setPayAmount(e.target.value)}
                  />
                  <Select
                    label="Method"
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                    options={[
                      { label: "UPI (Manual Verification)", value: "upi_manual" },
                      { label: "Bank Transfer / NEFT", value: "bank_transfer" },
                      { label: "Cash", value: "cash" },
                      { label: "Cheque", value: "cheque" },
                    ]}
                  />
                </div>
                <Input
                  label="Transaction / UTR / Cheque Ref"
                  value={payRef}
                  onChange={(e) => setPayRef(e.target.value)}
                />
                <Input
                  label="Notes (Optional)"
                  value={payNotes}
                  onChange={(e) => setPayNotes(e.target.value)}
                />
                <Button
                  className="w-full"
                  loading={busyAction === "record_payment"}
                  onClick={() =>
                    runAction(
                      "record_payment",
                      "record_payment",
                      {
                        billId: selectedBill.id,
                        amount: Number(payAmount),
                        paymentMethod: payMethod,
                        referenceNumber: payRef,
                        idempotencyKey: `pay-${selectedBill.id}-${crypto.randomUUID()}`,
                        notes: payNotes,
                      },
                      "Payment recorded and digital receipt issued.",
                      () => {
                        setPayRef("");
                        setPayNotes("");
                        setSelectedBill(null);
                      }
                    )
                  }
                >
                  Record Verified Payment
                </Button>
              </div>
            ) : null}

            {data.canManage ? (
              <div className="space-y-3 border-b border-border pb-5">
                <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Traceable Ledger Adjustment
                </h4>
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Adjustment Type"
                    value={adjType}
                    onChange={(e) => setAdjType(e.target.value)}
                    options={[
                      { label: "Credit Note (-)", value: "credit_note" },
                      { label: "Late Fee Waiver (-)", value: "late_fee_waiver" },
                      { label: "Debit Note (+)", value: "debit_note" },
                      { label: "Correction", value: "correction" },
                    ]}
                  />
                  <Input
                    label="Amount (+/-)"
                    type="number"
                    step="0.01"
                    value={adjAmount}
                    onChange={(e) => setAdjAmount(e.target.value)}
                    placeholder="-250"
                  />
                </div>
                <Textarea
                  label="Audit Reason"
                  value={adjReason}
                  onChange={(e) => setAdjReason(e.target.value)}
                  placeholder="Required explanation for financial audit trail"
                />
                <Button
                  variant="outline"
                  className="w-full"
                  loading={busyAction === "create_adjustment"}
                  onClick={() =>
                    runAction(
                      "create_adjustment",
                      "create_adjustment",
                      {
                        billId: selectedBill.id,
                        adjustmentType: adjType,
                        amount: Number(adjAmount),
                        reason: adjReason,
                      },
                      "Traceable adjustment entry added.",
                      () => {
                        setAdjAmount("");
                        setAdjReason("");
                        setSelectedBill(null);
                      }
                    )
                  }
                >
                  Post Adjustment Entry
                </Button>
              </div>
            ) : null}

            <div className="space-y-2.5">
              <h4 className="text-xs font-semibold uppercase tracking-wide text-muted">
                Immutable Payment Receipts ({selectedBillPayments.length})
              </h4>
              {selectedBillPayments.length === 0 ? (
                <p className="text-xs text-muted">No payments posted against this bill yet.</p>
              ) : (
                <div className="space-y-2">
                  {selectedBillPayments.map((p) => (
                    <div
                      key={p.id}
                      className="rounded-md border border-border bg-surface p-3 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">{p.receiptNumber}</span>
                        <Badge tone="success">{formatMoney(p.amount, p.currency)}</Badge>
                      </div>
                      <p className="mt-1 text-muted">
                        Method: {p.paymentMethod}{" "}
                        {p.referenceNumber ? `• Ref: ${p.referenceNumber}` : ""}
                      </p>
                      <p className="text-[11px] text-muted">
                        Recorded {new Date(p.paidAt).toLocaleString()}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        ) : null}
      </SlideOverDrawer>
    </div>
  );
}
