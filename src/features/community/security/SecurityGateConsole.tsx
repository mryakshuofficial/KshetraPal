"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  KeyRound,
  Package,
  QrCode,
  ShieldCheck,
  UserCheck,
  Users,
} from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { EmptyState } from "@/features/shared/components/EmptyState";
import { StatCard } from "@/features/shared/components/StatCard";
import type {
  DeliveryItem,
  DomesticHelpItem,
  GuestPassItem,
  SecurityIncidentItem,
  VisitorItem,
} from "@/types/operations";

interface SecurityGateConsoleProps {
  communitySlug: string;
  isSecurityOperator: boolean;
  visitors: VisitorItem[];
  guestPasses: GuestPassItem[];
  deliveries: DeliveryItem[];
  domesticHelp: DomesticHelpItem[];
  incidents: SecurityIncidentItem[];
  propertyOptions: Array<{ id: string; label: string }>;
}

type GateTab = "visitors" | "passes" | "deliveries" | "help" | "incidents";

export function SecurityGateConsole({
  communitySlug,
  isSecurityOperator,
  visitors,
  guestPasses,
  deliveries,
  domesticHelp,
  incidents,
  propertyOptions,
}: SecurityGateConsoleProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/security`;

  const [tab, setTab] = useState<GateTab>("visitors");
  const [search, setSearch] = useState("");
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );
  const [issuedPassToken, setIssuedPassToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // Visitor form
  const [visitorPropertyId, setVisitorPropertyId] = useState(propertyOptions[0]?.id ?? "");
  const [visitorType, setVisitorType] = useState<"pre_approved" | "walk_in">(
    isSecurityOperator ? "walk_in" : "pre_approved"
  );
  const [visitorName, setVisitorName] = useState("");
  const [visitorPhone, setVisitorPhone] = useState("");
  const [visitorPurpose, setVisitorPurpose] = useState("");
  const [vehicleNumber, setVehicleNumber] = useState("");

  // Guest pass form + verifier
  const [passPropertyId, setPassPropertyId] = useState(propertyOptions[0]?.id ?? "");
  const [passGuestName, setPassGuestName] = useState("");
  const [passMode, setPassMode] = useState<"single_use" | "multi_use">("single_use");
  const [passMaxUses, setPassMaxUses] = useState("3");
  const [passHours, setPassHours] = useState("24");
  const [scanToken, setScanToken] = useState("");

  // Delivery form
  const [delPropertyId, setDelPropertyId] = useState(propertyOptions[0]?.id ?? "");
  const [delType, setDelType] = useState<"food" | "courier" | "ecommerce" | "service">("courier");
  const [delVendor, setDelVendor] = useState("");
  const [delRef, setDelRef] = useState("");

  // Domestic help form
  const [helpName, setHelpName] = useState("");
  const [helpPhone, setHelpPhone] = useState("");
  const [helpCategory, setHelpCategory] = useState("Housekeeping");
  const [helpPropId, setHelpPropId] = useState("");

  // Incident form
  const [incTitle, setIncTitle] = useState("");
  const [incSeverity, setIncSeverity] = useState<"low" | "medium" | "high" | "critical">("medium");
  const [incDescription, setIncDescription] = useState("");

  const insideCount = visitors.filter((v) => v.status === "checked_in").length;
  const expectedCount = visitors.filter((v) => v.status === "expected").length;

  async function runAction<TData = Record<string, unknown>>(
    action: string,
    payload: Record<string, unknown>,
    successMsg: string,
    onSuccess?: (data: TData) => void
  ) {
    setBusy(true);
    setFeedback(null);
    const res = await postCommunityAction<TData>(endpoint, action, payload);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ tone: "error", message: res.message });
      return;
    }
    setFeedback({ tone: "success", message: successMsg });
    onSuccess?.(res.data);
    router.refresh();
  }

  const filteredVisitors = visitors.filter(
    (v) =>
      !search.trim() ||
      v.visitorName.toLowerCase().includes(search.toLowerCase()) ||
      v.purpose.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Visitor Entries" value={visitors.length} icon={Users} />
        <StatCard label="Expected Guests" value={expectedCount} icon={UserCheck} tone="brand" />
        <StatCard label="Currently Inside" value={insideCount} icon={ShieldCheck} tone="accent" />
        <StatCard
          label="Open Incidents"
          value={incidents.length}
          icon={AlertTriangle}
          tone="neutral"
        />
      </div>

      {feedback ? (
        <Alert
          tone={feedback.tone}
          title={feedback.tone === "success" ? "Gate Updated" : "Rejected"}
        >
          {feedback.message}
        </Alert>
      ) : null}

      {issuedPassToken ? (
        <Alert tone="success" title="One-Time QR Guest Pass Token (Copy Now)">
          <p className="font-mono text-xs break-all text-foreground">{issuedPassToken}</p>
          <p className="mt-1 text-[11px] text-muted">
            Only the SHA-256 hash is stored server-side. Share this token securely with your guest.
          </p>
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { id: "visitors", label: "Visitors", show: true },
            { id: "passes", label: "QR Guest Passes", show: true },
            { id: "deliveries", label: "Deliveries", show: true },
            { id: "help", label: "Domestic Help", show: isSecurityOperator },
            { id: "incidents", label: "Security Incidents", show: isSecurityOperator },
          ] as const
        )
          .filter((t) => t.show)
          .map((item) => (
            <Button
              key={item.id}
              size="sm"
              variant={tab === item.id ? "primary" : "secondary"}
              onClick={() => setTab(item.id)}
            >
              {item.label}
            </Button>
          ))}
      </div>

      {tab === "visitors" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold text-foreground">
              {isSecurityOperator ? "Log Walk-in / Expected Visitor" : "Pre-Approve Guest"}
            </h3>
            <Select
              label="Visiting Property"
              value={visitorPropertyId}
              onChange={(e) => setVisitorPropertyId(e.target.value)}
              options={propertyOptions.map((p) => ({ label: p.label, value: p.id }))}
            />
            {isSecurityOperator ? (
              <Select
                label="Entry Type"
                value={visitorType}
                onChange={(e) => setVisitorType(e.target.value as typeof visitorType)}
                options={[
                  { label: "Walk-in Visitor", value: "walk_in" },
                  { label: "Pre-Approved Guest", value: "pre_approved" },
                ]}
              />
            ) : null}
            <Input
              label="Visitor Name"
              value={visitorName}
              onChange={(e) => setVisitorName(e.target.value)}
            />
            <Input
              label="Phone (Optional)"
              value={visitorPhone}
              onChange={(e) => setVisitorPhone(e.target.value)}
            />
            <Input
              label="Purpose of Visit"
              value={visitorPurpose}
              onChange={(e) => setVisitorPurpose(e.target.value)}
              placeholder="Family visit / Appliance repair"
            />
            <Input
              label="Vehicle Number (Optional)"
              value={vehicleNumber}
              onChange={(e) => setVehicleNumber(e.target.value)}
            />
            <Button
              className="w-full"
              loading={busy}
              onClick={() =>
                runAction(
                  "create_visitor",
                  {
                    propertyId: visitorPropertyId,
                    visitorType,
                    visitorName,
                    visitorPhone,
                    purpose: visitorPurpose,
                    vehicleNumber,
                  },
                  "Visitor entry recorded.",
                  () => {
                    setVisitorName("");
                    setVisitorPhone("");
                    setVisitorPurpose("");
                    setVehicleNumber("");
                  }
                )
              }
            >
              Register Visitor
            </Button>
          </Card>

          <Card className="space-y-4 p-5 lg:col-span-2">
            <Input
              placeholder="Filter visitors by name or purpose..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            {filteredVisitors.length === 0 ? (
              <EmptyState
                icon={Users}
                title="No visitor records"
                description="Pre-approved guests and gate check-ins appear here."
              />
            ) : (
              <div className="divide-y divide-border text-xs">
                {filteredVisitors.map((v) => (
                  <div
                    key={v.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{v.visitorName}</span>
                        <Badge tone={v.status === "checked_in" ? "accent" : "neutral"}>
                          {v.status.replaceAll("_", " ")}
                        </Badge>
                        <Badge tone={v.approvalStatus === "approved" ? "success" : "neutral"}>
                          {v.approvalStatus}
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-muted">
                        {v.purpose} {v.vehicleNumber ? `• Vehicle ${v.vehicleNumber}` : ""}
                      </p>
                    </div>
                    <div className="flex gap-1.5">
                      {v.approvalStatus === "pending" ? (
                        <>
                          <Button
                            size="sm"
                            variant="primary"
                            loading={busy}
                            onClick={() =>
                              runAction(
                                "visitor_action",
                                { visitorId: v.id, action: "approve" },
                                "Visitor approved."
                              )
                            }
                          >
                            Approve
                          </Button>
                          <Button
                            size="sm"
                            variant="secondary"
                            loading={busy}
                            onClick={() =>
                              runAction(
                                "visitor_action",
                                { visitorId: v.id, action: "reject" },
                                "Visitor rejected."
                              )
                            }
                          >
                            Reject
                          </Button>
                        </>
                      ) : null}
                      {isSecurityOperator &&
                      v.status === "expected" &&
                      v.approvalStatus === "approved" ? (
                        <Button
                          size="sm"
                          variant="accent"
                          loading={busy}
                          onClick={() =>
                            runAction(
                              "visitor_action",
                              { visitorId: v.id, action: "check_in" },
                              "Visitor checked in at gate."
                            )
                          }
                        >
                          Check In
                        </Button>
                      ) : null}
                      {isSecurityOperator && v.status === "checked_in" ? (
                        <Button
                          size="sm"
                          variant="outline"
                          loading={busy}
                          onClick={() =>
                            runAction(
                              "visitor_action",
                              { visitorId: v.id, action: "check_out" },
                              "Visitor checked out."
                            )
                          }
                        >
                          Check Out
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {tab === "passes" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <div className="space-y-4">
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">
                Generate Cryptographic QR Pass
              </h3>
              <Select
                label="Property"
                value={passPropertyId}
                onChange={(e) => setPassPropertyId(e.target.value)}
                options={propertyOptions.map((p) => ({ label: p.label, value: p.id }))}
              />
              <Input
                label="Guest Name"
                value={passGuestName}
                onChange={(e) => setPassGuestName(e.target.value)}
              />
              <div className="grid grid-cols-2 gap-3">
                <Select
                  label="Pass Mode"
                  value={passMode}
                  onChange={(e) => setPassMode(e.target.value as typeof passMode)}
                  options={[
                    { label: "Single Use", value: "single_use" },
                    { label: "Reusable", value: "multi_use" },
                  ]}
                />
                <Input
                  label="Valid Hours"
                  type="number"
                  value={passHours}
                  onChange={(e) => setPassHours(e.target.value)}
                />
              </div>
              {passMode === "multi_use" ? (
                <Input
                  label="Max Allowed Scans"
                  type="number"
                  value={passMaxUses}
                  onChange={(e) => setPassMaxUses(e.target.value)}
                />
              ) : null}
              <Button
                className="w-full"
                loading={busy}
                onClick={() =>
                  runAction<{ id: string; rawToken: string }>(
                    "create_pass",
                    {
                      propertyId: passPropertyId,
                      guestName: passGuestName,
                      passMode,
                      maxUses: passMode === "single_use" ? 1 : Number(passMaxUses),
                      expiresInHours: Number(passHours),
                    },
                    "Guest pass issued.",
                    (resData) => {
                      setIssuedPassToken(resData.rawToken ?? null);
                      setPassGuestName("");
                    }
                  )
                }
              >
                <QrCode className="h-4 w-4" aria-hidden="true" />
                Issue Pass
              </Button>
            </Card>

            {isSecurityOperator ? (
              <Card className="space-y-3 p-5">
                <h3 className="text-sm font-semibold text-foreground">
                  Gate QR Token Verification
                </h3>
                <Input
                  label="Scanned Token"
                  value={scanToken}
                  onChange={(e) => setScanToken(e.target.value)}
                  placeholder="kp_gp_..."
                />
                <Button
                  variant="accent"
                  className="w-full"
                  loading={busy}
                  onClick={() =>
                    runAction<{ guestName: string; remainingUses: number }>(
                      "verify_pass",
                      { rawToken: scanToken },
                      "QR pass verified and entry recorded.",
                      () => setScanToken("")
                    )
                  }
                >
                  Verify &amp; Admit Guest
                </Button>
              </Card>
            ) : null}
          </div>

          <Card className="space-y-4 p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold text-foreground">Issued Guest Passes</h3>
            {guestPasses.length === 0 ? (
              <EmptyState
                icon={KeyRound}
                title="No guest passes issued"
                description="Generate single-use or time-boxed QR passes for expected visitors."
              />
            ) : (
              <div className="divide-y divide-border text-xs">
                {guestPasses.map((p) => (
                  <div
                    key={p.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-foreground">{p.guestName}</span>
                        <Badge tone={p.status === "active" ? "success" : "neutral"}>
                          {p.status}
                        </Badge>
                        <Badge tone="neutral">
                          {p.useCount}/{p.maxUses} uses
                        </Badge>
                      </div>
                      <p className="mt-0.5 text-muted">
                        Expires {new Date(p.expiresAt).toLocaleString()}
                      </p>
                    </div>
                    {p.status === "active" ? (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={busy}
                        onClick={() =>
                          runAction("revoke_pass", { passId: p.id }, "Guest pass revoked.")
                        }
                      >
                        Revoke
                      </Button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {tab === "deliveries" ? (
        <div className="grid gap-6 lg:grid-cols-3">
          {isSecurityOperator ? (
            <Card className="space-y-3 p-5">
              <h3 className="text-sm font-semibold text-foreground">Log Delivery Entry</h3>
              <Select
                label="Destination Unit"
                value={delPropertyId}
                onChange={(e) => setDelPropertyId(e.target.value)}
                options={propertyOptions.map((p) => ({ label: p.label, value: p.id }))}
              />
              <Select
                label="Delivery Type"
                value={delType}
                onChange={(e) => setDelType(e.target.value as typeof delType)}
                options={[
                  { label: "Courier / Parcel", value: "courier" },
                  { label: "Food Delivery", value: "food" },
                  { label: "E-Commerce", value: "ecommerce" },
                  { label: "Home Service", value: "service" },
                ]}
              />
              <Input
                label="Vendor / Carrier"
                value={delVendor}
                onChange={(e) => setDelVendor(e.target.value)}
                placeholder="BlueDart / Swiggy"
              />
              <Input
                label="Tracking / Order Ref (Optional)"
                value={delRef}
                onChange={(e) => setDelRef(e.target.value)}
              />
              <Button
                className="w-full"
                loading={busy}
                onClick={() =>
                  runAction(
                    "log_delivery",
                    {
                      propertyId: delPropertyId,
                      deliveryType: delType,
                      vendorName: delVendor,
                      trackingRef: delRef,
                    },
                    "Delivery entry logged.",
                    () => {
                      setDelVendor("");
                      setDelRef("");
                    }
                  )
                }
              >
                Check In Delivery
              </Button>
            </Card>
          ) : null}

          <Card
            className={
              isSecurityOperator ? "space-y-4 p-5 lg:col-span-2" : "space-y-4 p-5 lg:col-span-3"
            }
          >
            <h3 className="text-sm font-semibold text-foreground">Delivery Log</h3>
            {deliveries.length === 0 ? (
              <EmptyState
                icon={Package}
                title="No deliveries logged"
                description="Gate courier and food delivery check-ins appear here."
              />
            ) : (
              <div className="divide-y divide-border text-xs">
                {deliveries.map((d) => (
                  <div key={d.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-foreground">
                        {d.vendorName}{" "}
                        <span className="font-normal text-muted">({d.deliveryType})</span>
                      </p>
                      <p className="text-muted">
                        {d.trackingRef ? `Ref: ${d.trackingRef} • ` : ""}
                        Checked in {new Date(d.checkedInAt).toLocaleString()}
                      </p>
                    </div>
                    <Badge tone="brand">{d.status.replaceAll("_", " ")}</Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {tab === "help" && isSecurityOperator ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold text-foreground">Register Domestic Help</h3>
            <Input
              label="Full Name"
              value={helpName}
              onChange={(e) => setHelpName(e.target.value)}
            />
            <Input
              label="Phone (Optional)"
              value={helpPhone}
              onChange={(e) => setHelpPhone(e.target.value)}
            />
            <Input
              label="Service Category"
              value={helpCategory}
              onChange={(e) => setHelpCategory(e.target.value)}
            />
            <Select
              label="Authorized Unit (Optional)"
              value={helpPropId}
              onChange={(e) => setHelpPropId(e.target.value)}
              placeholder="Assign later"
              options={propertyOptions.map((p) => ({ label: p.label, value: p.id }))}
            />
            <Button
              className="w-full"
              loading={busy}
              onClick={() =>
                runAction(
                  "register_help",
                  {
                    fullName: helpName,
                    phone: helpPhone,
                    serviceCategory: helpCategory,
                    propertyId: helpPropId || null,
                  },
                  "Domestic help profile registered.",
                  () => {
                    setHelpName("");
                    setHelpPhone("");
                  }
                )
              }
            >
              Register Profile
            </Button>
          </Card>

          <Card className="space-y-4 p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold text-foreground">Registered Domestic Help</h3>
            {domesticHelp.length === 0 ? (
              <EmptyState
                icon={UserCheck}
                title="No domestic help profiles"
                description="Verified household staff details remain restricted to authorized security and admin staff."
              />
            ) : (
              <div className="divide-y divide-border text-xs">
                {domesticHelp.map((h) => (
                  <div key={h.id} className="flex items-center justify-between py-2.5">
                    <div>
                      <p className="font-semibold text-foreground">{h.fullName}</p>
                      <p className="text-muted">
                        {h.serviceCategory} {h.phone ? `• ${h.phone}` : ""}
                      </p>
                    </div>
                    <Badge tone={h.verificationStatus === "verified" ? "success" : "neutral"}>
                      {h.verificationStatus}
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      {tab === "incidents" && isSecurityOperator ? (
        <div className="grid gap-6 lg:grid-cols-3">
          <Card className="space-y-3 p-5">
            <h3 className="text-sm font-semibold text-foreground">Log Security Incident</h3>
            <Input
              label="Incident Title"
              value={incTitle}
              onChange={(e) => setIncTitle(e.target.value)}
            />
            <Select
              label="Severity"
              value={incSeverity}
              onChange={(e) => setIncSeverity(e.target.value as typeof incSeverity)}
              options={[
                { label: "Low", value: "low" },
                { label: "Medium", value: "medium" },
                { label: "High", value: "high" },
                { label: "Critical", value: "critical" },
              ]}
            />
            <Textarea
              label="Details"
              value={incDescription}
              onChange={(e) => setIncDescription(e.target.value)}
            />
            <Button
              className="w-full"
              loading={busy}
              onClick={() =>
                runAction(
                  "create_incident",
                  {
                    title: incTitle,
                    severity: incSeverity,
                    description: incDescription,
                  },
                  "Security incident recorded.",
                  () => {
                    setIncTitle("");
                    setIncDescription("");
                  }
                )
              }
            >
              Submit Incident
            </Button>
          </Card>

          <Card className="space-y-4 p-5 lg:col-span-2">
            <h3 className="text-sm font-semibold text-foreground">Gate Security Incidents</h3>
            {incidents.length === 0 ? (
              <EmptyState
                icon={AlertTriangle}
                title="No incidents logged"
                description="All recorded gate security events and escalations appear here."
              />
            ) : (
              <div className="divide-y divide-border text-xs">
                {incidents.map((i) => (
                  <div key={i.id} className="py-2.5">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-foreground">{i.title}</span>
                      <Badge
                        tone={
                          i.severity === "high" || i.severity === "critical" ? "accent" : "neutral"
                        }
                      >
                        {i.severity}
                      </Badge>
                    </div>
                    <p className="mt-1 text-muted">{i.description}</p>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : null}

      <Alert tone="info" title="Offline Gate & QR Hardware Readiness">
        QR verification runs server-side against SHA-256 token hashes. Hardware scanner input uses
        the <code>QrScannerAdapter</code> abstraction. Offline queued gate synchronization is
        prepared architecturally in documentation and is not claimed as active sync yet.
      </Alert>
    </div>
  );
}
