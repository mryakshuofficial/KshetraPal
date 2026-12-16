"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  ShieldAlert,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import {
  formatReadableLabel,
  getStatusBadgeTone,
} from "@/features/community/marketplace/marketplaceConfig";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { formatMoney } from "@/lib/utils/money";
import type {
  MarketplaceInteractionItem,
  MarketplaceReportItem,
  RentalAgreementItem,
} from "@/types/marketplace";

interface RequestsPanelProps {
  endpoint: string;
  myInteractions: MarketplaceInteractionItem[];
  incomingInteractions: MarketplaceInteractionItem[];
  onRefresh: (msg: string) => void;
}

export function MarketplaceRequestsPanel({
  endpoint,
  myInteractions,
  incomingInteractions,
  onRefresh,
}: RequestsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [conditionText, setConditionText] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  async function act(id: string, status: string, isReturn = false) {
    setError(null);
    setBusyId(id);
    const note = conditionText[id]?.trim();
    const payload: Record<string, unknown> = { interactionId: id, status };
    if (note) {
      if (isReturn) payload.conditionAfter = note;
      else payload.conditionBefore = note;
    }
    const res = await postCommunityAction(endpoint, "update_interaction", payload);
    setBusyId(null);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    onRefresh(`Updated request to ${formatReadableLabel(status)}.`);
  }

  const renderCard = (item: MarketplaceInteractionItem, isIncoming: boolean) => (
    <Card key={item.id} className="space-y-3 p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="text-sm font-semibold text-foreground">{item.listingTitle}</p>
          <p className="text-xs text-muted">
            {formatReadableLabel(item.interactionType)} ·{" "}
            {isIncoming ? `From ${item.requesterName}` : "Sent by you"}
            {item.quantity > 1 ? ` · Qty ${item.quantity}` : ""}
          </p>
        </div>
        <Badge tone={getStatusBadgeTone(item.status)}>{formatReadableLabel(item.status)}</Badge>
      </div>

      {item.requestedStart ? (
        <p className="text-xs text-muted">
          Window: {new Date(item.requestedStart).toLocaleString()}
          {item.requestedEnd ? ` -> ${new Date(item.requestedEnd).toLocaleString()}` : ""}
        </p>
      ) : null}

      {item.verificationNote ? (
        <p className="rounded bg-surface-subtle p-2.5 text-xs text-foreground">
          <span className="font-semibold">Private verification note: </span>
          {item.verificationNote}
        </p>
      ) : null}

      {item.message ? <p className="text-xs text-muted">{item.message}</p> : null}

      {item.conditionBefore || item.conditionAfter ? (
        <p className="text-xs text-muted">
          {item.conditionBefore ? `Pickup condition: ${item.conditionBefore}. ` : ""}
          {item.conditionAfter ? `Return condition: ${item.conditionAfter}.` : ""}
        </p>
      ) : null}

      {isIncoming &&
      (item.status === "pending" || item.status === "approved" || item.status === "picked_up") ? (
        <div className="space-y-2 border-t border-border pt-3">
          {item.section === "borrow" &&
          (item.status === "approved" || item.status === "picked_up") ? (
            <Input
              label={item.status === "approved" ? "Pickup Condition Note" : "Return Condition Note"}
              placeholder="e.g. Intact, battery 100%, clean"
              value={conditionText[item.id] ?? ""}
              onChange={(e) => setConditionText((prev) => ({ ...prev, [item.id]: e.target.value }))}
            />
          ) : null}
          <div className="flex flex-wrap gap-2">
            {item.status === "pending" ? (
              <>
                <Button
                  size="sm"
                  loading={busyId === item.id}
                  onClick={() => act(item.id, "approved")}
                >
                  Approve
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busyId === item.id}
                  onClick={() => act(item.id, "rejected")}
                >
                  Decline
                </Button>
              </>
            ) : null}
            {item.status === "approved" && item.section === "borrow" ? (
              <Button
                size="sm"
                loading={busyId === item.id}
                onClick={() => act(item.id, "picked_up")}
              >
                Confirm Pickup
              </Button>
            ) : null}
            {item.status === "picked_up" ? (
              <>
                <Button
                  size="sm"
                  loading={busyId === item.id}
                  onClick={() => act(item.id, "returned", true)}
                >
                  Confirm Return
                </Button>
                <Button
                  size="sm"
                  variant="accent"
                  loading={busyId === item.id}
                  onClick={() => act(item.id, "disputed", true)}
                >
                  Report Condition Issue
                </Button>
              </>
            ) : null}
            {item.status === "approved" && item.section === "lost_found" ? (
              <Button
                size="sm"
                loading={busyId === item.id}
                onClick={() => act(item.id, "completed")}
              >
                Confirm Item Handed Back
              </Button>
            ) : null}
          </div>
        </div>
      ) : !isIncoming && (item.status === "pending" || item.status === "approved") ? (
        <div className="border-t border-border pt-2">
          <Button
            size="sm"
            variant="ghost"
            loading={busyId === item.id}
            onClick={() => act(item.id, "cancelled")}
          >
            Cancel Request
          </Button>
        </div>
      ) : null}
    </Card>
  );

  return (
    <div className="space-y-6">
      {error ? (
        <Alert tone="error" title="Update failed">
          {error}
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            Incoming Owner / Moderator Requests ({incomingInteractions.length})
          </h2>
          {incomingInteractions.length === 0 ? (
            <EmptyState
              icon={ClipboardCheck}
              title="No incoming requests"
              description="Enquiries, borrow bookings, ride requests, and Lost & Found claims on your listings appear here."
            />
          ) : (
            incomingInteractions.map((i) => renderCard(i, true))
          )}
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-foreground">
            Requests You Submitted ({myInteractions.length})
          </h2>
          {myInteractions.length === 0 ? (
            <EmptyState
              icon={CheckCircle2}
              title="No outgoing requests yet"
              description="Submit an enquiry, borrow request, group order join, or ride request from Browse Listings."
            />
          ) : (
            myInteractions.map((i) => renderCard(i, false))
          )}
        </div>
      </div>
    </div>
  );
}

interface AgreementsPanelProps {
  endpoint: string;
  agreements: RentalAgreementItem[];
  propertyOptions: Array<{ id: string; label: string }>;
  memberOptions: Array<{ id: string; label: string }>;
  onRefresh: (msg: string) => void;
}

export function RentalAgreementsPanel({
  endpoint,
  agreements,
  propertyOptions,
  memberOptions,
  onRefresh,
}: AgreementsPanelProps) {
  const [propertyId, setPropertyId] = useState(propertyOptions[0]?.id ?? "");
  const [tenantMembershipId, setTenantMembershipId] = useState("");
  const [tenantName, setTenantName] = useState("");
  const [monthlyRent, setMonthlyRent] = useState("25000");
  const [securityDeposit, setSecurityDeposit] = useState("75000");
  const [leaseStart, setLeaseStart] = useState("");
  const [leaseEnd, setLeaseEnd] = useState("");
  const [syncPropertyTenancy, setSyncPropertyTenancy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await postCommunityAction(endpoint, "create_rental_agreement", {
      propertyId,
      tenantMembershipId: tenantMembershipId || undefined,
      tenantName,
      monthlyRent: Number(monthlyRent),
      securityDeposit: Number(securityDeposit) || 0,
      leaseStart,
      leaseEnd,
      reminderDaysBefore: 30,
      syncPropertyTenancy,
    });
    setBusy(false);
    if (!res.ok) {
      setError(res.message);
      return;
    }
    setTenantName("");
    onRefresh("Rental agreement recorded with automatic expiry tracking.");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <div className="space-y-3 lg:col-span-7">
        <h2 className="text-sm font-semibold text-foreground">
          Active &amp; Upcoming Expiry Agreements ({agreements.length})
        </h2>
        {agreements.length === 0 ? (
          <EmptyState
            icon={CalendarClock}
            title="No rental agreements recorded"
            description="Record verified owner-tenant agreements and receive expiry reminder flags."
          />
        ) : (
          agreements.map((ag) => (
            <Card key={ag.id} className="space-y-2 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-foreground">
                  Unit {ag.propertyNumber} · {ag.tenantName}
                </p>
                <div className="flex gap-1.5">
                  <Badge tone={getStatusBadgeTone(ag.status)}>
                    {formatReadableLabel(ag.status)}
                  </Badge>
                  {ag.isExpiringSoon ? (
                    <Badge tone="accent">Expires in {ag.daysUntilExpiry}d</Badge>
                  ) : null}
                </div>
              </div>
              <p className="text-xs text-muted">
                Rent: {formatMoney(ag.monthlyRent, ag.currency)}/mo · Deposit:{" "}
                {formatMoney(ag.securityDeposit, ag.currency)}
              </p>
              <p className="text-xs text-muted">
                Term: {ag.leaseStart} to {ag.leaseEnd}
              </p>
            </Card>
          ))
        )}
      </div>

      {propertyOptions.length > 0 ? (
        <Card className="h-fit space-y-4 p-5 lg:col-span-5">
          <h3 className="text-sm font-semibold text-foreground">Record Rental Agreement</h3>
          {error ? (
            <Alert tone="error" title="Could not save agreement">
              {error}
            </Alert>
          ) : null}
          <form onSubmit={handleCreate} className="space-y-3">
            <Select
              label="Property Unit"
              value={propertyId}
              onChange={(e) => setPropertyId(e.target.value)}
              options={propertyOptions.map((p) => ({ label: p.label, value: p.id }))}
            />
            {memberOptions.length > 0 ? (
              <Select
                label="Link Tenant Member (Optional)"
                value={tenantMembershipId}
                placeholder="External or not onboarded yet"
                onChange={(e) => setTenantMembershipId(e.target.value)}
                options={memberOptions.map((m) => ({ label: m.label, value: m.id }))}
              />
            ) : null}
            <Input
              label="Tenant Full Name"
              required
              value={tenantName}
              onChange={(e) => setTenantName(e.target.value)}
            />
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Monthly Rent"
                type="number"
                min={0}
                required
                value={monthlyRent}
                onChange={(e) => setMonthlyRent(e.target.value)}
              />
              <Input
                label="Security Deposit"
                type="number"
                min={0}
                value={securityDeposit}
                onChange={(e) => setSecurityDeposit(e.target.value)}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Lease Start"
                type="date"
                required
                value={leaseStart}
                onChange={(e) => setLeaseStart(e.target.value)}
              />
              <Input
                label="Lease End"
                type="date"
                required
                value={leaseEnd}
                onChange={(e) => setLeaseEnd(e.target.value)}
              />
            </div>
            <label className="flex cursor-pointer items-start gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={syncPropertyTenancy}
                onChange={(e) => setSyncPropertyTenancy(e.target.checked)}
                className="mt-0.5 h-4 w-4 accent-brand"
              />
              <span>Also mark linked property occupancy status as Occupied / Rented</span>
            </label>
            <Button type="submit" className="w-full" loading={busy}>
              Save Agreement
            </Button>
          </form>
        </Card>
      ) : null}
    </div>
  );
}

interface ReportsPanelProps {
  endpoint: string;
  canModerate: boolean;
  reports: MarketplaceReportItem[];
  onRefresh: (msg: string) => void;
}

export function MarketplaceReportsPanel({
  endpoint,
  canModerate,
  reports,
  onRefresh,
}: ReportsPanelProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notes, setNotes] = useState<Record<string, string>>({});

  async function resolve(reportId: string, status: string, removeListing: boolean) {
    setBusyId(reportId);
    await postCommunityAction(endpoint, "resolve_report", {
      reportId,
      status,
      moderatorNote: notes[reportId]?.trim() || `Marked ${status} by moderator.`,
      removeListing,
    });
    setBusyId(null);
    onRefresh("Moderation report updated.");
  }

  return reports.length === 0 ? (
    <EmptyState
      icon={ShieldAlert}
      title="No marketplace safety reports"
      description="Reported listings or carpool safety concerns appear here for community moderators."
    />
  ) : (
    <div className="space-y-3">
      {reports.map((r) => (
        <Card key={r.id} className="space-y-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <AlertTriangle className="h-4 w-4 text-accent" aria-hidden="true" />
              <span>{r.listingTitle}</span>
            </p>
            <Badge tone={getStatusBadgeTone(r.status)}>{formatReadableLabel(r.status)}</Badge>
          </div>
          <p className="text-xs font-medium text-foreground">Reason: {r.reason}</p>
          {r.details ? <p className="text-xs text-muted">{r.details}</p> : null}
          {r.moderatorNote ? (
            <p className="rounded bg-surface-subtle p-2 text-xs text-foreground">
              Moderator Note: {r.moderatorNote}
            </p>
          ) : null}
          {canModerate && (r.status === "open" || r.status === "under_review") ? (
            <div className="space-y-2 border-t border-border pt-2">
              <Input
                label="Moderator Resolution Note"
                placeholder="Action taken or finding..."
                value={notes[r.id] ?? ""}
                onChange={(e) => setNotes((prev) => ({ ...prev, [r.id]: e.target.value }))}
              />
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="accent"
                  loading={busyId === r.id}
                  onClick={() => resolve(r.id, "resolved", true)}
                >
                  Resolve &amp; Remove Listing
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={busyId === r.id}
                  onClick={() => resolve(r.id, "dismissed", false)}
                >
                  Dismiss Report
                </Button>
              </div>
            </div>
          ) : null}
        </Card>
      ))}
    </div>
  );
}
