"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Bot, Download, Leaf, Palette, ShieldCheck, Sparkles, Workflow } from "lucide-react";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { postCommunityAction } from "@/features/community/shared/communityApi";
import { StatCard } from "@/features/shared/components/StatCard";
import { cn } from "@/lib/utils/cn";
import type {
  AutomationExecutionItem,
  AutomationWorkflowItem,
  CommunityInitiativeItem,
  PrivacyDataRequestItem,
  SustainabilityMetricItem,
} from "@/types/phase08-10";

interface SettingsGovernanceProps {
  communitySlug: string;
  canManageBranding: boolean;
  canManageAutomation: boolean;
  branding: {
    communityName: string;
    primaryColor: string;
    secondaryColor: string;
    accentColor: string;
    backgroundColor: string;
    logoUrl: string;
    faviconUrl: string;
    welcomeMessage: string;
    subdomainSlug: string;
    customDomain: string;
  };
  analytics: {
    totalProperties: number;
    occupiedProperties: number;
    openComplaints: number;
    resolvedComplaints: number;
    activeVisitorsToday: number;
    openSosCount: number;
  };
  greenScore: {
    scoreOutOf100: number;
    recordedEntriesCount: number;
    categoryCoverage: number;
    isDataSufficient: boolean;
  };
  sustainabilityMetrics: SustainabilityMetricItem[];
  initiatives: CommunityInitiativeItem[];
  workflows: AutomationWorkflowItem[];
  executions: AutomationExecutionItem[];
  privacyRequests: PrivacyDataRequestItem[];
  integrations: Array<{ key: string; label: string; mode: string; note: string }>;
}

type SettingsTab = "analytics" | "ai_automation" | "branding" | "privacy";

export function SettingsGovernanceConsole({
  communitySlug,
  canManageBranding,
  canManageAutomation,
  branding,
  analytics,
  greenScore,
  sustainabilityMetrics,
  initiatives,
  workflows,
  executions,
  privacyRequests,
  integrations,
}: SettingsGovernanceProps) {
  const router = useRouter();
  const endpoint = `/api/c/${communitySlug}/settings`;
  const aiEndpoint = `/api/c/${communitySlug}/ai`;

  const [tab, setTab] = useState<SettingsTab>("analytics");
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: "success" | "error"; message: string } | null>(
    null
  );

  // Sustainability & Initiatives
  const [sustCat, setSustCat] = useState("solar");
  const [sustLabel, setSustLabel] = useState("Rooftop Solar Output");
  const [sustVal, setSustVal] = useState("420");
  const [sustUnit, setSustUnit] = useState("kWh");
  const [initType, setInitType] = useState("volunteering");
  const [initTitle, setInitTitle] = useState("");
  const [initDesc, setInitDesc] = useState("");

  // AI Assistant & Automation
  const [faqQuery, setFaqQuery] = useState("");
  const [faqResult, setFaqResult] = useState<string | null>(null);
  const [wfName, setWfName] = useState("");
  const [wfTrigger, setWfTrigger] = useState("bill_due_reminder");
  const [wfAction, setWfAction] = useState("record_reminder_digest");

  // White-Label Branding
  const [commName, setCommName] = useState(branding.communityName);
  const [primaryColor, setPrimaryColor] = useState(branding.primaryColor);
  const [secondaryColor, setSecondaryColor] = useState(branding.secondaryColor);
  const [accentColor, setAccentColor] = useState(branding.accentColor);
  const [bgColor, setBgColor] = useState(branding.backgroundColor);
  const [welcomeMessage, setWelcomeMessage] = useState(branding.welcomeMessage);
  const [subdomainSlug, setSubdomainSlug] = useState(branding.subdomainSlug);

  // Privacy Requests
  const [privType, setPrivType] = useState<"export" | "correction" | "deletion">("correction");
  const [privDetails, setPrivDetails] = useState("");

  async function act(action: string, payload: Record<string, unknown>, okMsg: string) {
    setBusy(true);
    setFeedback(null);
    const res = await postCommunityAction(endpoint, action, payload);
    setBusy(false);
    if (!res.ok) {
      setFeedback({ tone: "error", message: res.message });
      return;
    }
    setFeedback({ tone: "success", message: okMsg });
    router.refresh();
  }

  async function handleAskAi(e: React.FormEvent) {
    e.preventDefault();
    setFaqResult(null);
    const res = await postCommunityAction<{ answer: string; matches: string[] }>(
      aiEndpoint,
      "ask_faq",
      { query: faqQuery }
    );
    if (res.ok) {
      setFaqResult(
        `${res.data.answer}${res.data.matches.length > 0 ? ` (${res.data.matches.join("; ")})` : ""}`
      );
    } else {
      setFaqResult(res.message);
    }
  }

  async function handleDownloadExport() {
    const res = await fetch(`${endpoint}?export=personal`, { credentials: "same-origin" });
    const json = await res.json();
    const blob = new Blob([JSON.stringify(json.data ?? {}, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `kshetrapal-${communitySlug}-personal-data.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <div className="space-y-1 border-b border-border pb-5">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">
          Settings, Analytics, Green Score &amp; Privacy
        </h1>
        <p className="text-sm text-muted">
          Operational metrics, sustainability tracking, free-first AI &amp; automation, community
          white-labeling, and personal data rights.
        </p>
      </div>

      {feedback ? (
        <Alert tone={feedback.tone} title={feedback.tone === "success" ? "Updated" : "Error"}>
          {feedback.message}
        </Alert>
      ) : null}

      <div className="flex flex-wrap gap-2 border-b border-border pb-3">
        {(
          [
            { key: "analytics", label: "Analytics & Green Score" },
            { key: "ai_automation", label: "AI & Automation" },
            ...(canManageBranding
              ? [{ key: "branding", label: "White-Label Branding" } as const]
              : []),
            { key: "privacy", label: "Privacy & Data Rights" },
          ] as const
        ).map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className={cn(
              "min-h-11 cursor-pointer rounded-md px-3.5 py-2 text-xs font-semibold",
              tab === t.key
                ? "bg-brand text-brand-foreground"
                : "border border-border bg-surface text-muted hover:text-foreground"
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "analytics" ? (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard
              label="Occupancy"
              value={`${analytics.occupiedProperties}/${analytics.totalProperties}`}
              helper="Occupied / total properties"
              icon={ShieldCheck}
            />
            <StatCard
              label="Complaints (Resolved/Open)"
              value={`${analytics.resolvedComplaints}/${analytics.openComplaints}`}
              helper="Live operational resolution"
              icon={Sparkles}
            />
            <StatCard
              label="Active Gate Visitors"
              value={analytics.activeVisitorsToday}
              helper={`${analytics.openSosCount} active SOS`}
              icon={Workflow}
              tone={analytics.openSosCount > 0 ? "accent" : "neutral"}
            />
            <StatCard
              label="Green Society Score"
              value={greenScore.isDataSufficient ? `${greenScore.scoreOutOf100}/100` : "No data"}
              helper={`${greenScore.categoryCoverage}/5 sustainability pillars logged`}
              icon={Leaf}
              tone="brand"
            />
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <Card className="space-y-4 p-5">
              <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                <Leaf className="h-4 w-4 text-brand" aria-hidden="true" />
                <span>Sustainability &amp; Green Tracking</span>
              </div>
              {canManageAutomation ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Category"
                    value={sustCat}
                    onChange={(e) => setSustCat(e.target.value)}
                    options={[
                      { label: "Solar Energy", value: "solar" },
                      { label: "Rainwater Harvesting", value: "rainwater" },
                      { label: "Waste Segregation", value: "waste" },
                      { label: "Water Conservation", value: "water_conservation" },
                      { label: "Recycling", value: "recycling" },
                    ]}
                  />
                  <Input
                    label="Metric Label"
                    value={sustLabel}
                    onChange={(e) => setSustLabel(e.target.value)}
                  />
                  <Input
                    label="Value"
                    type="number"
                    min={0}
                    value={sustVal}
                    onChange={(e) => setSustVal(e.target.value)}
                  />
                  <Input
                    label="Unit"
                    value={sustUnit}
                    onChange={(e) => setSustUnit(e.target.value)}
                  />
                  <Button
                    className="sm:col-span-2"
                    loading={busy}
                    onClick={() =>
                      act(
                        "record_sustainability",
                        {
                          category: sustCat,
                          metricLabel: sustLabel,
                          metricValue: Number(sustVal) || 0,
                          unit: sustUnit,
                        },
                        "Sustainability metric recorded."
                      )
                    }
                  >
                    Record Sustainability Metric
                  </Button>
                </div>
              ) : null}

              <div className="space-y-2 border-t border-border pt-3 text-xs">
                {sustainabilityMetrics.length === 0 ? (
                  <p className="text-muted">
                    No sustainability metrics logged yet. Authorized committee admins can record
                    solar, rainwater, waste, and conservation records here.
                  </p>
                ) : (
                  sustainabilityMetrics.slice(0, 5).map((m) => (
                    <div
                      key={m.id}
                      className="flex justify-between rounded border border-border p-2.5"
                    >
                      <span>
                        {m.metricLabel} ({m.category})
                      </span>
                      <span className="font-semibold tabular-nums">
                        {m.metricValue} {m.unit}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </Card>

            <Card className="space-y-4 p-5">
              <h2 className="text-sm font-semibold text-foreground">
                Community Volunteering, Senior Help &amp; Kids Initiatives
              </h2>
              <Select
                label="Initiative Type"
                value={initType}
                onChange={(e) => setInitType(e.target.value)}
                options={[
                  { label: "Community Volunteering", value: "volunteering" },
                  { label: "Senior Citizen Assistance", value: "senior_assistance" },
                  { label: "Kids Activities", value: "kids_activity" },
                  { label: "Skill Exchange", value: "skill_exchange" },
                  { label: "Eco Drive", value: "eco_drive" },
                ]}
              />
              <Input
                label="Initiative Title"
                value={initTitle}
                onChange={(e) => setInitTitle(e.target.value)}
                placeholder="Sunday E-Waste Collection & Kids Art"
              />
              <Textarea
                label="Description"
                value={initDesc}
                onChange={(e) => setInitDesc(e.target.value)}
              />
              <Button
                variant="secondary"
                loading={busy}
                onClick={() =>
                  act(
                    "create_initiative",
                    {
                      initiativeType: initType,
                      title: initTitle || "Community Drive",
                      description: initDesc || "Join neighbors cleanly.",
                      pointsReward: 20,
                    },
                    "Initiative published with transparent points reward."
                  )
                }
              >
                Publish Initiative
              </Button>
              <div className="space-y-2 border-t border-border pt-3 text-xs">
                {initiatives.slice(0, 4).map((i) => (
                  <div
                    key={i.id}
                    className="flex items-center justify-between rounded border border-border p-2.5"
                  >
                    <span>{i.title}</span>
                    <Badge tone="brand">+{i.pointsReward} pts</Badge>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      ) : null}

      {tab === "ai_automation" ? (
        <div className="grid gap-6 lg:grid-cols-12">
          <Card className="space-y-4 p-5 lg:col-span-5">
            <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
              <Bot className="h-4 w-4 text-brand" aria-hidden="true" />
              <span>Free-First Community AI &amp; Knowledge Search</span>
            </div>
            <form onSubmit={handleAskAi} className="space-y-3">
              <Input
                label="Ask Community Knowledge Base"
                placeholder="water, parking, bylaws, gate..."
                value={faqQuery}
                onChange={(e) => setFaqQuery(e.target.value)}
              />
              <Button type="submit" size="sm">
                Search Notices &amp; Docs
              </Button>
            </form>
            {faqResult ? (
              <Alert tone="info" title="Assistant Answer">
                {faqResult}
              </Alert>
            ) : null}

            <div className="space-y-2 border-t border-border pt-4 text-xs">
              <p className="font-semibold text-foreground">Configured Integrations Registry</p>
              {integrations.map((item) => (
                <div key={item.key} className="rounded border border-border p-2.5">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-foreground">{item.label}</span>
                    <Badge tone={item.mode === "unconfigured" ? "neutral" : "success"}>
                      {item.mode}
                    </Badge>
                  </div>
                  <p className="mt-1 text-muted">{item.note}</p>
                </div>
              ))}
            </div>
          </Card>

          <Card className="space-y-4 p-5 lg:col-span-7">
            <h2 className="text-sm font-semibold text-foreground">
              Automation Rules &amp; Retry Execution History
            </h2>
            {canManageAutomation ? (
              <div className="grid gap-3 sm:grid-cols-3">
                <Input
                  label="Workflow Name"
                  value={wfName}
                  onChange={(e) => setWfName(e.target.value)}
                  placeholder="Monthly Bill Reminder"
                />
                <Select
                  label="Trigger"
                  value={wfTrigger}
                  onChange={(e) => setWfTrigger(e.target.value)}
                  options={[
                    { label: "Bill Due Reminder", value: "bill_due_reminder" },
                    { label: "Complaint SLA Escalation", value: "complaint_sla_escalation" },
                    { label: "Rental Agreement Expiry", value: "rental_agreement_expiry" },
                    { label: "Senior Missed Check-in", value: "senior_missed_checkin" },
                  ]}
                />
                <Select
                  label="Action"
                  value={wfAction}
                  onChange={(e) => setWfAction(e.target.value)}
                  options={[
                    { label: "Create Notice Draft", value: "create_notice_draft" },
                    { label: "Record Reminder Digest", value: "record_reminder_digest" },
                    { label: "Escalate to Admin", value: "escalate_to_admin" },
                  ]}
                />
                <Button
                  className="sm:col-span-3"
                  loading={busy}
                  onClick={() =>
                    act(
                      "create_workflow",
                      {
                        name: wfName || "Automated Reminder",
                        triggerEvent: wfTrigger,
                        actionType: wfAction,
                        retryLimit: 2,
                      },
                      "Automation rule saved."
                    )
                  }
                >
                  Save Automation Workflow
                </Button>
              </div>
            ) : null}

            <div className="space-y-2 border-t border-border pt-3 text-xs">
              {workflows.map((w) => (
                <div
                  key={w.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-border p-3"
                >
                  <div>
                    <p className="font-semibold text-foreground">{w.name}</p>
                    <p className="text-muted">
                      {w.triggerEvent} -&gt; {w.actionType} (retries: {w.retryLimit})
                    </p>
                  </div>
                  {canManageAutomation ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      loading={busy}
                      onClick={() =>
                        act("run_workflow", { workflowId: w.id }, "Workflow executed and logged.")
                      }
                    >
                      Run Test
                    </Button>
                  ) : null}
                </div>
              ))}
              {executions.slice(0, 4).map((ex) => (
                <p key={ex.id} className="text-muted">
                  Run {ex.id.slice(0, 6)}: <Badge tone="success">{ex.status}</Badge> (
                  {ex.attemptCount} attempt)
                </p>
              ))}
            </div>
          </Card>
        </div>
      ) : null}

      {tab === "branding" && canManageBranding ? (
        <Card className="space-y-4 p-5">
          <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
            <Palette className="h-4 w-4 text-brand" aria-hidden="true" />
            <span>White-Label Portal Identity &amp; Subdomain Prep</span>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              label="Displayed Community Name"
              value={commName}
              onChange={(e) => setCommName(e.target.value)}
            />
            <Input
              label="Primary Color (#RRGGBB)"
              value={primaryColor}
              onChange={(e) => setPrimaryColor(e.target.value)}
            />
            <Input
              label="Accent Color (#RRGGBB)"
              value={accentColor}
              onChange={(e) => setAccentColor(e.target.value)}
            />
            <Input
              label="Secondary Color (#RRGGBB)"
              value={secondaryColor}
              onChange={(e) => setSecondaryColor(e.target.value)}
            />
            <Input
              label="Background Color (#RRGGBB)"
              value={bgColor}
              onChange={(e) => setBgColor(e.target.value)}
            />
            <Input
              label="Subdomain Slug (community.kshetrapal.example)"
              value={subdomainSlug}
              onChange={(e) => setSubdomainSlug(e.target.value)}
              placeholder={communitySlug}
            />
          </div>
          <Input
            label="Portal Welcome Message"
            value={welcomeMessage}
            onChange={(e) => setWelcomeMessage(e.target.value)}
          />
          <div
            className="rounded-lg border p-4 text-xs"
            style={{ backgroundColor: bgColor, borderColor: primaryColor }}
          >
            <p className="font-semibold" style={{ color: primaryColor }}>
              Live Theme Preview — {commName}
            </p>
            <span
              className="mt-2 inline-block rounded px-2.5 py-1 text-white"
              style={{ backgroundColor: accentColor }}
            >
              Accent Action Sample
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button
              loading={busy}
              onClick={() =>
                act(
                  "update_branding",
                  {
                    communityName: commName,
                    primaryColor,
                    secondaryColor,
                    accentColor,
                    backgroundColor: bgColor,
                    welcomeMessage,
                    subdomainSlug,
                  },
                  "White-label branding updated for this community portal."
                )
              }
            >
              Save Branding
            </Button>
            <Button
              variant="secondary"
              loading={busy}
              onClick={() =>
                act(
                  "update_branding",
                  {
                    communityName: commName,
                    primaryColor: "#173F35",
                    secondaryColor: "#D96B3B",
                    accentColor: "#D96B3B",
                    backgroundColor: "#F7F5EF",
                    resetDefaults: true,
                  },
                  "Reset community branding to KshetraPal defaults."
                )
              }
            >
              Reset Defaults
            </Button>
          </div>
        </Card>
      ) : null}

      {tab === "privacy" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="space-y-4 p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Personal Data Export &amp; Rights
            </h2>
            <p className="text-xs text-muted">
              Download your community profile, household preferences, vehicles, and consent logs at
              any time, or submit a data correction / deletion request.
            </p>
            <Button variant="secondary" onClick={handleDownloadExport}>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Download My Community Data (JSON)</span>
            </Button>

            <div className="space-y-3 border-t border-border pt-3">
              <Select
                label="Request Type"
                value={privType}
                onChange={(e) => setPrivType(e.target.value as typeof privType)}
                options={[
                  { label: "Data Correction", value: "correction" },
                  { label: "Data Deletion / Anonymization", value: "deletion" },
                  { label: "Formal Export Copy", value: "export" },
                ]}
              />
              <Textarea
                label="Details"
                placeholder="Describe which field to correct or delete..."
                value={privDetails}
                onChange={(e) => setPrivDetails(e.target.value)}
              />
              <Button
                loading={busy}
                onClick={() =>
                  act(
                    "submit_privacy_request",
                    { requestType: privType, details: privDetails || "Please review my request." },
                    "Privacy request recorded and logged cleanly."
                  )
                }
              >
                Submit Privacy Request
              </Button>
            </div>
          </Card>

          <Card className="space-y-3 p-5">
            <h2 className="text-sm font-semibold text-foreground">
              Privacy Requests Queue ({privacyRequests.length})
            </h2>
            {privacyRequests.map((r) => (
              <div key={r.id} className="space-y-2 rounded border border-border p-3 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-foreground uppercase">{r.requestType}</span>
                  <Badge tone={r.status === "completed" ? "success" : "accent"}>{r.status}</Badge>
                </div>
                <p className="text-muted">{r.details}</p>
                {canManageAutomation && r.status === "pending" ? (
                  <Button
                    size="sm"
                    onClick={() =>
                      act(
                        "resolve_privacy_request",
                        { requestId: r.id, status: "completed" },
                        "Privacy request resolved."
                      )
                    }
                  >
                    Mark Completed
                  </Button>
                ) : null}
              </div>
            ))}
          </Card>
        </div>
      ) : null}
    </div>
  );
}
